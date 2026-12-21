import {
  CadDimension,
  GeneratedDieline,
  LayerName,
  WrapDesignMap,
  WrapPlacement,
} from '../types/dieline';
import { ExportOptions } from './dxfExporter';

const MM_TO_PT = 72 / 25.4; // 1 inch = 25.4 mm = 72 pt -> exact 1:1 physical scale

const PDF_LAYER_STYLE: Record<
  LayerName,
  { rgb: [number, number, number]; strokeWidthMm: number; dashMm?: number[]; label: string }
> = {
  CUT: { rgb: [0.863, 0.149, 0.149], strokeWidthMm: 0.35, label: 'CUT (Through Cut)' },
  CREASE: { rgb: [0.145, 0.388, 0.922], strokeWidthMm: 0.25, dashMm: [4, 2.5], label: 'CREASE (Fold Score)' },
  FOLD: { rgb: [0.486, 0.227, 0.929], strokeWidthMm: 0.24, dashMm: [2.2, 1.8], label: 'FOLD (Paper Fold Axis)' },
  V_GROOVE: { rgb: [0.031, 0.569, 0.698], strokeWidthMm: 0.22, dashMm: [5, 1.8, 1.2, 1.8], label: 'V_GROOVE (Milled Kerf)' },
  WRAP_CUT: { rgb: [0.851, 0.467, 0.024], strokeWidthMm: 0.30, label: 'WRAP_CUT (Overwrap Sheet)' },
  ADVERT_ZONE: { rgb: [0.086, 0.639, 0.290], strokeWidthMm: 0.25, dashMm: [3, 2], label: 'ADVERT_ZONE (Artwork Safe)' },
  BLEED: { rgb: [0.859, 0.153, 0.467], strokeWidthMm: 0.22, dashMm: [1.2, 2], label: 'BLEED (Print Margin)' },
  DIMENSIONS: { rgb: [0.278, 0.333, 0.412], strokeWidthMm: 0.18, label: 'DIMENSIONS (Callouts & Labels)' },
  TITLE_BLOCK: { rgb: [0.059, 0.090, 0.165], strokeWidthMm: 0.28, label: 'TITLE_BLOCK (Drawing Sheet)' },
};

const LAYER_ORDER: LayerName[] = [
  'TITLE_BLOCK',
  'BLEED',
  'WRAP_CUT',
  'ADVERT_ZONE',
  'V_GROOVE',
  'FOLD',
  'CREASE',
  'CUT',
  'DIMENSIONS',
];

function f(n: number): string {
  return Number.isFinite(n) ? n.toFixed(4) : '0';
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r || 0, g || 0, b || 0];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [
      Number.isFinite(r) ? r : 0,
      Number.isFinite(g) ? g : 0,
      Number.isFinite(b) ? b : 0,
    ];
  }
  return [0.06, 0.09, 0.16];
}

function pickWrapPdfFont(
  fontFamily?: string,
  fontWeight?: string
): { key: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6'; avgEm: number } {
  const fam = (fontFamily || '').toLowerCase();
  const isBold = fontWeight === '700' || fontWeight === '600';
  if (fam.includes('mono')) {
    return { key: isBold ? 'F6' : 'F1', avgEm: 0.6 };
  }
  if (fam.includes('serif') || fam.includes('georgia')) {
    return { key: isBold ? 'F5' : 'F4', avgEm: 0.51 };
  }
  return { key: isBold ? 'F3' : 'F2', avgEm: 0.54 };
}

/**
 * Encodes text for PDF WinAnsiEncoding single-byte strings so symbols like
 * `·` (0xB7), `×` (0xD7), `°` (0xB0), `Ø` (0xD8), `—` (0x97) render cleanly as vector glyphs.
 */
function toWinAnsiBytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = ch.charCodeAt(0);
    if (ch === '·') bytes.push(0xb7);
    else if (ch === '×') bytes.push(0xd7);
    else if (ch === '°') bytes.push(0xb0);
    else if (ch === 'Ø') bytes.push(0xd8);
    else if (ch === '—') bytes.push(0x97);
    else if (ch === '–') bytes.push(0x96);
    else if (ch === 'Δ') {
      bytes.push(0x64, 0x3d);
    } else if (code >= 0x20 && code <= 0xff) {
      bytes.push(code);
    } else {
      bytes.push(0x20);
    }
  }
  return bytes;
}

function pdfStringLiteral(str: string): string {
  const bytes = toWinAnsiBytes(str);
  let out = '(';
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) {
      out += '\\' + String.fromCharCode(b);
    } else if (b < 0x20 || b > 0x7e) {
      out += '\\' + b.toString(8).padStart(3, '0');
    } else {
      out += String.fromCharCode(b);
    }
  }
  out += ')';
  return out;
}

function stringToLatin1Bytes(str: string): Uint8Array {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i) & 0xff;
  }
  return arr;
}

export interface PdfDecodedImage {
  width: number;
  height: number;
  rgbBytes: Uint8Array;
  alphaBytes?: Uint8Array;
}

export interface PdfExportOptions extends ExportOptions {
  /** Multiplier for panel & dimension label font size (default 1.65) */
  labelScale?: number;
  /** Opacity for panel & dimension labels, 0..1 (default 0.5 = 50% opacity) */
  labelOpacity?: number;
  /** Embed user wrap artwork (paper color, color bands, vector text, logos) inside wrap outlines */
  includeWrapArtwork?: boolean;
  wrapDesigns?: WrapDesignMap;
  decodedImages?: Map<string, PdfDecodedImage>;
}

/**
 * Exports a 1:1 physical-scale vector PDF (all geometry, colors, dashes,
 * dimensions, typography, and wrap print artwork encoded as pure PDF paths, text, & XObjects).
 * Wrap creases render at minimal 22% visibility so print artwork stays clear, while box creases remain sharp.
 */
export function exportToPdf(
  dieline: GeneratedDieline,
  options: PdfExportOptions
): {
  buffer: Uint8Array;
  previewText: string;
  entityCount: number;
  pageWidthMm: number;
  pageHeightMm: number;
  byteLength: number;
} {
  const {
    includedLayers,
    includeTitleBlock,
    labelScale = 1.65,
    labelOpacity = 0.5,
    includeWrapArtwork = true,
    wrapDesigns,
    decodedImages,
  } = options;

  const activeBounds = includeTitleBlock ? dieline.sheetBounds : dieline.bounds;
  const padMm = includeTitleBlock ? 0 : 8;

  const vx = activeBounds.minX - padMm;
  const vy = activeBounds.minY - padMm;
  const vw = activeBounds.width + padMm * 2;
  const vh = activeBounds.height + padMm * 2;

  // PDF 1.4 limit is 14,400 pt per side (~5080 mm). Scale UserUnit automatically if gigantic.
  const rawWpt = vw * MM_TO_PT;
  const rawHpt = vh * MM_TO_PT;
  const maxRawPt = Math.max(rawWpt, rawHpt);
  const userUnit = maxRawPt > 14000 ? Math.ceil(maxRawPt / 14000) : 1;
  const ptScale = MM_TO_PT / userUnit;

  const pageW = vw * ptScale;
  const pageH = vh * ptScale;

  const toPdfX = (xMm: number) => (xMm - vx) * ptScale;
  const toPdfY = (yMm: number) => (vh - (yMm - vy)) * ptScale;
  const toPdfLen = (lenMm: number) => lenMm * ptScale;

  const groupedCmds: Record<LayerName, string[]> = {
    TITLE_BLOCK: [],
    BLEED: [],
    WRAP_CUT: [],
    ADVERT_ZONE: [],
    V_GROOVE: [],
    FOLD: [],
    CREASE: [],
    CUT: [],
    DIMENSIONS: [],
  };
  const wrapCreaseCmds: string[] = [];

  let entityCount = 0;

  const emitArcCommands = (
    cx: number,
    cy: number,
    r: number,
    startAngle: number,
    endAngle: number
  ): string => {
    const totalSweep = endAngle - startAngle;
    if (Math.abs(totalSweep) < 1e-5 || r <= 1e-5) return '';
    const segments = Math.max(1, Math.ceil(Math.abs(totalSweep) / (Math.PI / 2)));
    const segStep = totalSweep / segments;
    const cmds: string[] = [];

    const sx = cx + r * Math.cos(startAngle);
    const sy = cy + r * Math.sin(startAngle);
    cmds.push(`${f(toPdfX(sx))} ${f(toPdfY(sy))} m`);

    for (let i = 0; i < segments; i++) {
      const a0 = startAngle + i * segStep;
      const a1 = a0 + segStep;
      const k = (4 / 3) * Math.tan(segStep / 4);

      const p0x = cx + r * Math.cos(a0);
      const p0y = cy + r * Math.sin(a0);
      const p3x = cx + r * Math.cos(a1);
      const p3y = cy + r * Math.sin(a1);

      const p1x = p0x - k * r * Math.sin(a0);
      const p1y = p0y + k * r * Math.cos(a0);
      const p2x = p3x + k * r * Math.sin(a1);
      const p2y = p3y - k * r * Math.cos(a1);

      cmds.push(
        `${f(toPdfX(p1x))} ${f(toPdfY(p1y))} ${f(toPdfX(p2x))} ${f(toPdfY(p2y))} ${f(toPdfX(p3x))} ${f(toPdfY(p3y))} c`
      );
    }
    cmds.push('S');
    return cmds.join('\n');
  };

  const emitTextCommand = (
    xMm: number,
    yMm: number,
    text: string,
    sizeMm: number,
    rgb: [number, number, number],
    align: 'left' | 'center' | 'right',
    rotationDeg: number,
    gsName: string,
    fontKey: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' = 'F1',
    avgEm = 0.6,
    letterSpacingMm = 0
  ): string => {
    const fontSizePt = Math.max(2.0, toPdfLen(sizeMm));
    const cleanLen = toWinAnsiBytes(text).length;
    const charSpacePt = toPdfLen(letterSpacingMm);
    const textWidthPt =
      cleanLen * avgEm * fontSizePt + Math.max(0, cleanLen - 1) * charSpacePt;

    const anchorOffsetX =
      align === 'center' ? -textWidthPt / 2 : align === 'right' ? -textWidthPt : 0;
    const anchorOffsetY = -fontSizePt * 0.30;

    // SVG rotation is clockwise in Y-down; in PDF Y-up, CCW angle = -rotationDeg
    const rad = (-rotationDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    const cx = toPdfX(xMm);
    const cy = toPdfY(yMm);
    const tx = cx + anchorOffsetX * cosA - anchorOffsetY * sinA;
    const ty = cy + anchorOffsetX * sinA + anchorOffsetY * cosA;

    const tcLine = Math.abs(charSpacePt) > 0.01 ? `${f(charSpacePt)} Tc\n` : '0 Tc\n';

    return [
      'q',
      `/${gsName} gs`,
      `${f(rgb[0])} ${f(rgb[1])} ${f(rgb[2])} rg`,
      'BT',
      `/${fontKey} ${f(fontSizePt)} Tf`,
      tcLine + `${f(cosA)} ${f(sinA)} ${f(-sinA)} ${f(cosA)} ${f(tx)} ${f(ty)} Tm`,
      `${pdfStringLiteral(text)} Tj`,
      'ET',
      'Q',
    ].join('\n');
  };

  const emitDimensionCommands = (dim: CadDimension): string => {
    const dx = dim.x2 - dim.x1;
    const dy = dim.y2 - dim.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const sign = dim.offset >= 0 ? 1 : -1;

    const p1x = dim.x1 + nx * dim.offset;
    const p1y = dim.y1 + ny * dim.offset;
    const p2x = dim.x2 + nx * dim.offset;
    const p2y = dim.y2 + ny * dim.offset;

    const overhang = 2.0 * sign;
    const gap = 1.5 * sign;
    const aLen = 2.5;
    const aW = 0.85;

    const segs: Array<[number, number, number, number]> = [
      [dim.x1 + nx * gap, dim.y1 + ny * gap, p1x + nx * overhang, p1y + ny * overhang],
      [dim.x2 + nx * gap, dim.y2 + ny * gap, p2x + nx * overhang, p2y + ny * overhang],
      [p1x, p1y, p2x, p2y],
      [p1x + ux * aLen + nx * aW, p1y + uy * aLen + ny * aW, p1x, p1y],
      [p1x + ux * aLen - nx * aW, p1y + uy * aLen - ny * aW, p1x, p1y],
      [p2x - ux * aLen + nx * aW, p2y - uy * aLen + ny * aW, p2x, p2y],
      [p2x - ux * aLen - nx * aW, p2y - uy * aLen - ny * aW, p2x, p2y],
    ];

    const cmds = segs.map(
      ([x1, y1, x2, y2]) =>
        `${f(toPdfX(x1))} ${f(toPdfY(y1))} m ${f(toPdfX(x2))} ${f(toPdfY(y2))} l S`
    );

    const midX = (p1x + p2x) / 2 + nx * (dim.offset >= 0 ? 3.2 : -3.2);
    const midY = (p1y + p2y) / 2 + ny * (dim.offset >= 0 ? 3.2 : -3.2);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle > 90 || angle < -90) angle += 180;

    cmds.push(
      emitTextCommand(
        midX,
        midY,
        dim.label,
        2.8 * labelScale,
        PDF_LAYER_STYLE.DIMENSIONS.rgb,
        'center',
        angle,
        'GS_LABEL'
      )
    );

    return cmds.join('\n');
  };

  for (const e of dieline.entities) {
    if (e.layer === 'TITLE_BLOCK' && !includeTitleBlock) continue;
    if (!includedLayers.has(e.layer)) continue;

    if (e.kind === 'line') {
      const cmd = `${f(toPdfX(e.x1))} ${f(toPdfY(e.y1))} m ${f(toPdfX(e.x2))} ${f(toPdfY(e.y2))} l S`;
      if (e.isWrapCrease && e.layer === 'CREASE') {
        wrapCreaseCmds.push(cmd);
      } else {
        groupedCmds[e.layer].push(cmd);
      }
      entityCount++;
    } else if (e.kind === 'circle') {
      groupedCmds[e.layer].push(emitArcCommands(e.cx, e.cy, e.r, 0, Math.PI * 2));
      entityCount++;
    } else if (e.kind === 'arc') {
      const cmd = emitArcCommands(e.cx, e.cy, e.r, e.startAngle, e.endAngle);
      if (cmd) groupedCmds[e.layer].push(cmd);
      entityCount++;
    } else if (e.kind === 'text') {
      const isTitleBlock = e.layer === 'TITLE_BLOCK';
      const rgb: [number, number, number] = isTitleBlock
        ? [0.059, 0.090, 0.165]
        : e.layer === 'ADVERT_ZONE'
          ? [0.082, 0.502, 0.239]
          : [0.200, 0.255, 0.333];

      const effectiveSizeMm = isTitleBlock ? e.size * 1.15 : e.size * labelScale;
      const gsName = isTitleBlock ? 'GS_SOLID' : 'GS_LABEL';

      groupedCmds[e.layer].push(
        emitTextCommand(
          e.x,
          e.y,
          e.text,
          effectiveSizeMm,
          rgb,
          e.align ?? 'left',
          e.rotation ?? 0,
          gsName
        )
      );
      entityCount++;
    } else if (e.kind === 'dimension') {
      groupedCmds.DIMENSIONS.push(emitDimensionCommands(e));
      entityCount++;
    }
  }

  // Build Wrap Artwork vector + embedded image layer
  const wrapArtworkCmds: string[] = [];
  const alphaLevelsUsed = new Set<number>();
  const imageRegistry = new Map<string, { name: string; data: PdfDecodedImage }>();
  let imageCounter = 0;

  const emitRoundedRectPath = (hwPt: number, hhPt: number, rPt: number): string => {
    const r = Math.min(rPt, hwPt, hhPt);
    if (r <= 0.1) {
      return `${f(-hwPt)} ${f(-hhPt)} ${f(hwPt * 2)} ${f(hhPt * 2)} re`;
    }
    const k = 0.5522847498 * r;
    return [
      `${f(-hwPt + r)} ${f(-hhPt)} m`,
      `${f(hwPt - r)} ${f(-hhPt)} l`,
      `${f(hwPt - r + k)} ${f(-hhPt)} ${f(hwPt)} ${f(-hhPt + r - k)} ${f(hwPt)} ${f(-hhPt + r)} c`,
      `${f(hwPt)} ${f(hhPt - r)} l`,
      `${f(hwPt)} ${f(hhPt - r + k)} ${f(hwPt - r + k)} ${f(hhPt)} ${f(hwPt - r)} ${f(hhPt)} c`,
      `${f(-hwPt + r)} ${f(hhPt)} l`,
      `${f(-hwPt + r - k)} ${f(hhPt)} ${f(-hwPt)} ${f(hhPt - r + k)} ${f(-hwPt)} ${f(hhPt - r)} c`,
      `${f(-hwPt)} ${f(-hhPt + r)} l`,
      `${f(-hwPt)} ${f(-hhPt + r - k)} ${f(-hwPt + r - k)} ${f(-hhPt)} ${f(-hwPt + r)} ${f(-hhPt)} c`,
      'h',
    ].join('\n');
  };

  if (
    includeWrapArtwork &&
    wrapDesigns &&
    dieline.wrapPlacements.length > 0
  ) {
    const emitPlacementArtwork = (placement: WrapPlacement) => {
      const shouldInclude =
        placement.targetId === 'carton'
          ? includedLayers.has('CUT') || includedLayers.has('WRAP_CUT')
          : includedLayers.has('WRAP_CUT');
      if (!shouldInclude) return;
      const design = wrapDesigns[placement.targetId];
      if (!design || placement.outline.length < 3) return;
      if (
        placement.targetId === 'carton' &&
        design.elements.length === 0 &&
        (design.paperColor || '#F8FAFC').toLowerCase() === '#f8fafc' &&
        design.paperFinish === 'matte'
      ) {
        return;
      }

      const cmds: string[] = [];
      cmds.push('q');

      // Clip cleanly to the wrap die-cut contour
      const [x0, y0] = placement.outline[0];
      cmds.push(`${f(toPdfX(x0))} ${f(toPdfY(y0))} m`);
      for (let i = 1; i < placement.outline.length; i++) {
        const [px, py] = placement.outline[i];
        cmds.push(`${f(toPdfX(px))} ${f(toPdfY(py))} l`);
      }
      cmds.push('h W n');

      // Paper stock base fill
      const [pr, pg, pb] = hexToRgb(design.paperColor || '#F8FAFC');
      const rx = toPdfX(placement.centerX - placement.width / 2 - 2);
      const ry = toPdfY(placement.centerY + placement.height / 2 + 2);
      const rw = toPdfLen(placement.width + 4);
      const rh = toPdfLen(placement.height + 4);
      cmds.push('/GS_SOLID gs');
      cmds.push(`${f(pr)} ${f(pg)} ${f(pb)} rg`);
      cmds.push(`${f(rx)} ${f(ry)} ${f(rw)} ${f(rh)} re f`);

      // Artwork elements (vector bands, vector typography, rasterized/embedded logos)
      for (const el of design.elements) {
        const pct = Math.max(5, Math.min(100, Math.round((el.opacity ?? 1) * 100)));
        const gsName = pct === 100 ? 'GS_SOLID' : `GS_A${pct}`;
        if (pct !== 100) alphaLevelsUsed.add(pct);

        const absX = placement.centerX + el.x;
        const absY = placement.centerY + el.y;
        const rot = el.rotation || 0;
        const rad = (-rot * Math.PI) / 180;
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);

        if (el.kind === 'rect') {
          const [er, eg, eb] = hexToRgb(el.color || '#0F172A');
          const hwPt = toPdfLen(el.width) / 2;
          const hhPt = toPdfLen(el.height) / 2;
          const rPt = toPdfLen(el.borderRadius ?? 0);
          cmds.push('q');
          cmds.push(`/${gsName} gs`);
          cmds.push(`${f(er)} ${f(eg)} ${f(eb)} rg`);
          cmds.push(
            `${f(cosA)} ${f(sinA)} ${f(-sinA)} ${f(cosA)} ${f(toPdfX(absX))} ${f(toPdfY(absY))} cm`
          );
          cmds.push(emitRoundedRectPath(hwPt, hhPt, rPt));
          cmds.push('f');
          cmds.push('Q');
        } else if (el.kind === 'image' && el.imageDataUrl && decodedImages) {
          const decoded = decodedImages.get(el.imageDataUrl);
          if (!decoded) continue;
          let entry = imageRegistry.get(el.imageDataUrl);
          if (!entry) {
            entry = { name: `Im_${imageCounter++}`, data: decoded };
            imageRegistry.set(el.imageDataUrl, entry);
          }
          const wPt = toPdfLen(el.width);
          const hPt = toPdfLen(el.height);
          cmds.push('q');
          cmds.push(`/${gsName} gs`);
          cmds.push(
            `${f(cosA)} ${f(sinA)} ${f(-sinA)} ${f(cosA)} ${f(toPdfX(absX))} ${f(toPdfY(absY))} cm`
          );
          cmds.push(`${f(wPt)} 0 0 ${f(hPt)} ${f(-wPt / 2)} ${f(-hPt / 2)} cm`);
          cmds.push(`/${entry.name} Do`);
          cmds.push('Q');
        } else if (el.kind === 'text' && el.text) {
          const rgb = hexToRgb(el.color || '#0F172A');
          const { key, avgEm } = pickWrapPdfFont(el.fontFamily, el.fontWeight);
          cmds.push(
            emitTextCommand(
              absX,
              absY,
              el.text,
              el.fontSize ?? 10,
              rgb,
              'center',
              rot,
              gsName,
              key,
              avgEm,
              el.letterSpacing ?? 0
            )
          );
        }
      }

      cmds.push('Q');
      wrapArtworkCmds.push(cmds.join('\n'));
    };

    for (const p of dieline.wrapPlacements) {
      emitPlacementArtwork(p);
    }
  }

  // Build content stream with Optional Content (/OC) layer markers
  const activeLayers = LAYER_ORDER.filter(
    (l) => groupedCmds[l].length > 0 || (l === 'CREASE' && wrapCreaseCmds.length > 0)
  );
  const hasWrapArtworkLayer = wrapArtworkCmds.length > 0;
  const streamLines: string[] = [];

  if (hasWrapArtworkLayer) {
    streamLines.push('/OC /L_WRAP_ARTWORK BDC');
    streamLines.push(wrapArtworkCmds.join('\n'));
    streamLines.push('EMC');
  }

  for (const layer of activeLayers) {
    const st = PDF_LAYER_STYLE[layer];
    const lwPt = Math.max(0.2, toPdfLen(st.strokeWidthMm));
    const dashCmd = st.dashMm
      ? `[${st.dashMm.map((d) => f(toPdfLen(d))).join(' ')}] 0 d`
      : '[] 0 d';

    streamLines.push(`/OC /L_${layer} BDC`);
    if (groupedCmds[layer].length > 0) {
      streamLines.push('q');
      streamLines.push('/GS_SOLID gs');
      streamLines.push('1 J 1 j');
      streamLines.push(`${f(lwPt)} w`);
      streamLines.push(dashCmd);
      streamLines.push(`${f(st.rgb[0])} ${f(st.rgb[1])} ${f(st.rgb[2])} RG`);
      streamLines.push(groupedCmds[layer].join('\n'));
      streamLines.push('Q');
    }

    // Wrap crease & fold registration lines: minimal visibility (22% opacity, hairline dash) on wrap only
    if (layer === 'CREASE' && wrapCreaseCmds.length > 0) {
      const wrapCreaseLw = Math.max(0.14, toPdfLen(0.12));
      const wrapCreaseDash = `[${f(toPdfLen(2.5))} ${f(toPdfLen(2.5))}] 0 d`;
      streamLines.push('q');
      streamLines.push('/GS_WRAP_CREASE gs');
      streamLines.push('1 J 1 j');
      streamLines.push(`${f(wrapCreaseLw)} w`);
      streamLines.push(wrapCreaseDash);
      streamLines.push(`${f(st.rgb[0])} ${f(st.rgb[1])} ${f(st.rgb[2])} RG`);
      streamLines.push(wrapCreaseCmds.join('\n'));
      streamLines.push('Q');
    }
    streamLines.push('EMC');
  }

  const contentStr = streamLines.join('\n') + '\n';
  const contentBytes = stringToLatin1Bytes(contentStr);

  // Assemble PDF Objects using binary-safe chunk arrays
  // 1: Catalog
  // 2: Pages
  // 3: Page
  // 4..9: Standard Type 1 Fonts (/F1../F6)
  // 10: Content Stream
  // 11..: OCGs + Image XObjects (+ SMask XObjects)
  let nextObjId = 11;

  const ocgList: Array<{ propKey: string; id: number; label: string }> = [];
  if (hasWrapArtworkLayer) {
    ocgList.push({
      propKey: 'L_WRAP_ARTWORK',
      id: nextObjId++,
      label: 'WRAP_ARTWORK (Print Graphics)',
    });
  }
  for (const layer of activeLayers) {
    ocgList.push({
      propKey: `L_${layer}`,
      id: nextObjId++,
      label: PDF_LAYER_STYLE[layer].label,
    });
  }

  const imageObjRefs: Array<{ name: string; id: number }> = [];
  const imageObjects: Array<{ id: number; parts: Array<string | Uint8Array> }> = [];

  for (const { name, data } of imageRegistry.values()) {
    const imgId = nextObjId++;
    let smaskEntry = '';
    if (data.alphaBytes) {
      const smaskId = nextObjId++;
      smaskEntry = ` /SMask ${smaskId} 0 R`;
      imageObjects.push({
        id: smaskId,
        parts: [
          `<< /Type /XObject /Subtype /Image /Width ${data.width} /Height ${data.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${data.alphaBytes.length} >>\nstream\n`,
          data.alphaBytes,
          `\nendstream`,
        ],
      });
    }
    imageObjRefs.push({ name, id: imgId });
    imageObjects.push({
      id: imgId,
      parts: [
        `<< /Type /XObject /Subtype /Image /Width ${data.width} /Height ${data.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${smaskEntry} /Length ${data.rgbBytes.length} >>\nstream\n`,
        data.rgbBytes,
        `\nendstream`,
      ],
    });
  }

  const ocgArrayRefs = ocgList.map((o) => `${o.id} 0 R`).join(' ');
  const propertiesDictEntries = ocgList.map((o) => `/${o.propKey} ${o.id} 0 R`).join(' ');
  const xObjectDict =
    imageObjRefs.length > 0
      ? ` /XObject << ${imageObjRefs.map((r) => `/${r.name} ${r.id} 0 R`).join(' ')} >>`
      : '';

  const dynamicAlphaStates = Array.from(alphaLevelsUsed)
    .sort((a, b) => a - b)
    .map((pct) => `/GS_A${pct} << /Type /ExtGState /ca ${f(pct / 100)} /CA ${f(pct / 100)} >>`)
    .join(' ');

  const objects: Array<{ id: number; parts: Array<string | Uint8Array> }> = [
    {
      id: 1,
      parts: [
        `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [${ocgArrayRefs}] /D << /Name (CAD Layers) /Order [${ocgArrayRefs}] /ON [${ocgArrayRefs}] >> >> >>`,
      ],
    },
    {
      id: 2,
      parts: [`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`],
    },
    {
      id: 3,
      parts: [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pageW)} ${f(pageH)}]${
          userUnit > 1 ? ` /UserUnit ${userUnit}` : ''
        }` +
          ` /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R /F5 8 0 R /F6 9 0 R >>` +
          xObjectDict +
          ` /ExtGState << /GS_SOLID << /Type /ExtGState /ca 1.0 /CA 1.0 >> /GS_LABEL << /Type /ExtGState /ca ${f(
            labelOpacity
          )} /CA ${f(
            labelOpacity
          )} >> /GS_WRAP_CREASE << /Type /ExtGState /ca 0.22 /CA 0.22 >> ${dynamicAlphaStates} >>` +
          ` /Properties << ${propertiesDictEntries} >> >>` +
          ` /Contents 10 0 R >>`,
      ],
    },
    { id: 4, parts: [`<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>`] },
    { id: 5, parts: [`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`] },
    { id: 6, parts: [`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`] },
    { id: 7, parts: [`<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>`] },
    { id: 8, parts: [`<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>`] },
    { id: 9, parts: [`<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>`] },
    {
      id: 10,
      parts: [
        `<< /Length ${contentBytes.length} >>\nstream\n`,
        contentBytes,
        `endstream`,
      ],
    },
    ...ocgList.map((o) => ({
      id: o.id,
      parts: [`<< /Type /OCG /Name ${pdfStringLiteral(o.label)} >>`],
    })),
    ...imageObjects,
  ];

  objects.sort((a, b) => a.id - b.id);

  // Serialize binary-safe PDF buffer
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    totalBytes += bytes.length;
  };
  const pushStr = (s: string) => pushBytes(stringToLatin1Bytes(s));

  pushStr(`%PDF-1.5\n%\xE2\xE3\xCF\xD3\n`);
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets[obj.id] = totalBytes;
    pushStr(`${obj.id} 0 obj\n`);
    for (const part of obj.parts) {
      if (typeof part === 'string') pushStr(part);
      else pushBytes(part);
    }
    pushStr(`\nendobj\n`);
  }

  const xrefOffset = totalBytes;
  let xrefStr = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xrefStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  pushStr(xrefStr);

  const buffer = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, cursor);
    cursor += chunk.length;
  }

  const activeLayerLabels = [
    ...(hasWrapArtworkLayer ? ['WRAP_ARTWORK'] : []),
    ...activeLayers,
  ];

  const previewText = [
    `%PDF-1.5 (1:1 True-Scale Vector Packaging Dieline)`,
    `% Physical Sheet Size: ${vw.toFixed(2)} mm × ${vh.toFixed(2)} mm (${pageW.toFixed(2)} × ${pageH.toFixed(2)} pt${userUnit > 1 ? `, UserUnit ${userUnit}` : ''})`,
    `% Vector Geometry: ${entityCount} CAD entities · ${imageRegistry.size} embedded logo images`,
    `% Labelling: ${(labelScale * 100).toFixed(0)}% box labels @ ${Math.round(labelOpacity * 100)}% opacity · Wrap creases @ 22% visibility`,
    `% Active Vector Layers: ${activeLayerLabels.join(', ')}`,
    ``,
    `--- Vector Stream Excerpt ---`,
    contentStr.slice(0, 2600),
  ].join('\n');

  return {
    buffer,
    previewText,
    entityCount,
    pageWidthMm: vw,
    pageHeightMm: vh,
    byteLength: buffer.byteLength,
  };
}
