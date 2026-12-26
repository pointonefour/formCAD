import {
  CadDimension,
  GeneratedDieline,
  LayerName,
  WrapDesignMap,
  WrapFillSpec,
} from '../types/dieline';
import { ExportOptions } from './dxfExporter';
import { computeContentBlockGeometry } from './wrapBlockGeometry';
import { getProgressiveFillDataUrl, resolveFillSpec } from './wrapFillEngine';

export interface SvgExportOptions extends ExportOptions {
  includeWrapArtwork?: boolean;
  wrapDesigns?: WrapDesignMap;
}

const SVG_LAYER_STYLE: Record<
  LayerName,
  { stroke: string; strokeWidth: number; dasharray?: string }
> = {
  CUT: { stroke: '#DC2626', strokeWidth: 0.35 },
  CREASE: { stroke: '#2563EB', strokeWidth: 0.25, dasharray: '4 2.5' },
  FOLD: { stroke: '#7C3AED', strokeWidth: 0.24, dasharray: '2.2 1.8' },
  V_GROOVE: { stroke: '#0891B2', strokeWidth: 0.22, dasharray: '5 1.8 1.2 1.8' },
  WRAP_CUT: { stroke: '#D97706', strokeWidth: 0.3 },
  ADVERT_ZONE: { stroke: '#16A34A', strokeWidth: 0.25, dasharray: '3 2' },
  BLEED: { stroke: '#DB2777', strokeWidth: 0.22, dasharray: '1.2 2' },
  DIMENSIONS: { stroke: '#475569', strokeWidth: 0.18 },
  TITLE_BLOCK: { stroke: '#0F172A', strokeWidth: 0.28 },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(3) : '0';
}

function renderDimensionSvg(dim: CadDimension): string {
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

  const midX = (p1x + p2x) / 2 + nx * (dim.offset >= 0 ? 2.5 : -2.5);
  const midY = (p1y + p2y) / 2 + ny * (dim.offset >= 0 ? 2.5 : -2.5);
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle > 90 || angle < -90) angle += 180;

  return [
    `<line x1="${fmt(dim.x1 + nx * gap)}" y1="${fmt(dim.y1 + ny * gap)}" x2="${fmt(p1x + nx * overhang)}" y2="${fmt(p1y + ny * overhang)}" />`,
    `<line x1="${fmt(dim.x2 + nx * gap)}" y1="${fmt(dim.y2 + ny * gap)}" x2="${fmt(p2x + nx * overhang)}" y2="${fmt(p2y + ny * overhang)}" />`,
    `<line x1="${fmt(p1x)}" y1="${fmt(p1y)}" x2="${fmt(p2x)}" y2="${fmt(p2y)}" />`,
    `<polyline points="${fmt(p1x + ux * aLen + nx * aW)},${fmt(p1y + uy * aLen + ny * aW)} ${fmt(p1x)},${fmt(p1y)} ${fmt(p1x + ux * aLen - nx * aW)},${fmt(p1y + uy * aLen - ny * aW)}" fill="none" />`,
    `<polyline points="${fmt(p2x - ux * aLen + nx * aW)},${fmt(p2y - uy * aLen + ny * aW)} ${fmt(p2x)},${fmt(p2y)} ${fmt(p2x - ux * aLen - nx * aW)},${fmt(p2y - uy * aLen - ny * aW)}" fill="none" />`,
    `<text x="${fmt(midX)}" y="${fmt(midY)}" font-family="JetBrains Mono, monospace" font-size="2.8" fill="#334155" stroke="none" text-anchor="middle" dominant-baseline="central" transform="rotate(${fmt(angle)} ${fmt(midX)} ${fmt(midY)})">${escapeXml(dim.label)}</text>`,
  ].join('\n    ');
}

export function exportToSvg(
  dieline: GeneratedDieline,
  options: SvgExportOptions
): {
  content: string;
  entityCount: number;
} {
  const {
    includedLayers,
    unit,
    includeTitleBlock,
    includeWrapArtwork = true,
    wrapDesigns,
  } = options;
  const activeBounds = includeTitleBlock ? dieline.sheetBounds : dieline.bounds;
  const pad = includeTitleBlock ? 0 : 8;

  const vx = activeBounds.minX - pad;
  const vy = activeBounds.minY - pad;
  const vw = activeBounds.width + pad * 2;
  const vh = activeBounds.height + pad * 2;

  const physW = unit === 'in' ? `${(vw / 25.4).toFixed(4)}in` : `${vw.toFixed(3)}mm`;
  const physH = unit === 'in' ? `${(vh / 25.4).toFixed(4)}in` : `${vh.toFixed(3)}mm`;

  const grouped: Record<LayerName, string[]> = {
    BLEED: [],
    WRAP_CUT: [],
    ADVERT_ZONE: [],
    V_GROOVE: [],
    FOLD: [],
    CREASE: [],
    CUT: [],
    DIMENSIONS: [],
    TITLE_BLOCK: [],
  };

  let entityCount = 0;

  for (const e of dieline.entities) {
    if (e.layer === 'TITLE_BLOCK' && !includeTitleBlock) continue;
    if (!includedLayers.has(e.layer)) continue;

    if (e.kind === 'line') {
      if (e.isWrapCrease && e.layer === 'CREASE') {
        grouped.CREASE.push(
          `<line x1="${fmt(e.x1)}" y1="${fmt(e.y1)}" x2="${fmt(e.x2)}" y2="${fmt(e.y2)}" stroke-opacity="0.22" stroke-width="0.14" stroke-dasharray="2.5 2.5" />`
        );
      } else {
        grouped[e.layer].push(
          `<line x1="${fmt(e.x1)}" y1="${fmt(e.y1)}" x2="${fmt(e.x2)}" y2="${fmt(e.y2)}" />`
        );
      }
      entityCount++;
    } else if (e.kind === 'circle') {
      grouped[e.layer].push(
        `<circle cx="${fmt(e.cx)}" cy="${fmt(e.cy)}" r="${fmt(e.r)}" />`
      );
      entityCount++;
    } else if (e.kind === 'arc') {
      const x1 = e.cx + e.r * Math.cos(e.startAngle);
      const y1 = e.cy + e.r * Math.sin(e.startAngle);
      const x2 = e.cx + e.r * Math.cos(e.endAngle);
      const y2 = e.cy + e.r * Math.sin(e.endAngle);
      const sweepDiff = Math.abs(e.endAngle - e.startAngle);
      const largeArc = sweepDiff > Math.PI ? 1 : 0;
      const sweep = e.endAngle > e.startAngle ? 1 : 0;
      grouped[e.layer].push(
        `<path d="M ${fmt(x1)} ${fmt(y1)} A ${fmt(e.r)} ${fmt(e.r)} 0 ${largeArc} ${sweep} ${fmt(x2)} ${fmt(y2)}" />`
      );
      entityCount++;
    } else if (e.kind === 'text') {
      const anchor = e.align === 'center' ? 'middle' : e.align === 'right' ? 'end' : 'start';
      const fill =
        e.layer === 'TITLE_BLOCK'
          ? '#0F172A'
          : e.layer === 'ADVERT_ZONE'
            ? '#15803D'
            : '#334155';
      const rotAttr = e.rotation ? ` transform="rotate(${fmt(e.rotation)} ${fmt(e.x)} ${fmt(e.y)})"` : '';
      grouped[e.layer].push(
        `<text x="${fmt(e.x)}" y="${fmt(e.y)}" font-family="JetBrains Mono, monospace" font-size="${fmt(e.size)}" fill="${fill}" stroke="none" text-anchor="${anchor}" dominant-baseline="central"${rotAttr}>${escapeXml(e.text)}</text>`
      );
      entityCount++;
    } else if (e.kind === 'dimension') {
      grouped.DIMENSIONS.push(renderDimensionSvg(e));
      entityCount++;
    }
  }

  // Optional Wrap Artwork Layer clipped inside each wrap sheet
  const clipDefs: string[] = [];
  const artworkGroups: string[] = [];

  if (
    includeWrapArtwork &&
    wrapDesigns &&
    dieline.wrapPlacements.length > 0
  ) {
    dieline.wrapPlacements.forEach((placement, idx) => {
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
      const clipId = `wrap-art-clip-${idx}`;
      const ptsStr = placement.outline.map(([px, py]) => `${fmt(px)},${fmt(py)}`).join(' ');
      clipDefs.push(`    <clipPath id="${clipId}"><polygon points="${ptsStr}" /></clipPath>`);

      const pushSvgFillDef = (
        defId: string,
        fillSpec: WrapFillSpec | undefined,
        fallbackColor: string
      ): { fillAttr: string; patternImageHref?: string } => {
        if (!fillSpec && fallbackColor === 'transparent') return { fillAttr: 'none' };
        const resolved = resolveFillSpec(fillSpec, fallbackColor);
        if (resolved.mode === 'solid') {
          return { fillAttr: escapeXml(resolved.solidColor) };
        }
        if (resolved.mode === 'gradient') {
          const stops = [...(resolved.gradientStops ?? [])]
            .sort((a, b) => a.offset - b.offset)
            .map(
              (s) =>
                `<stop offset="${Math.round(s.offset * 100)}%" stop-color="${escapeXml(s.color)}" />`
            )
            .join('');
          if (resolved.gradientKind === 'radial') {
            clipDefs.push(`    <radialGradient id="${defId}" gradientUnits="objectBoundingBox" cx="50%" cy="50%" r="70%">${stops}</radialGradient>`);
          } else {
            const rad = (((resolved.gradientAngle ?? 135) - 90) * Math.PI) / 180;
            const x1 = 50 - Math.cos(rad) * 50;
            const y1 = 50 - Math.sin(rad) * 50;
            const x2 = 50 + Math.cos(rad) * 50;
            const y2 = 50 + Math.sin(rad) * 50;
            clipDefs.push(
              `    <linearGradient id="${defId}" gradientUnits="objectBoundingBox" x1="${fmt(x1)}%" y1="${fmt(y1)}%" x2="${fmt(
                x2
              )}%" y2="${fmt(y2)}%">${stops}</linearGradient>`
            );
          }
          return { fillAttr: `url(#${defId})` };
        }
        const href = getProgressiveFillDataUrl(resolved, 160, 120);
        if (href) {
          return { fillAttr: `url(#${defId})`, patternImageHref: href };
        }
        return { fillAttr: escapeXml(resolved.solidColor) };
      };

      const stockFill = pushSvgFillDef(
        `wrap-stock-fill-${idx}`,
        design.paperFill,
        design.paperColor || '#F8FAFC'
      );
      if (stockFill.patternImageHref) {
        clipDefs.push(
          `    <pattern id="wrap-stock-fill-${idx}" patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="${escapeXml(
            stockFill.patternImageHref
          )}" width="1" height="1" preserveAspectRatio="none" /></pattern>`
        );
      }

      const inner: string[] = [
        `    <rect x="${fmt(placement.centerX - placement.width / 2 - 2)}" y="${fmt(
          placement.centerY - placement.height / 2 - 2
        )}" width="${fmt(placement.width + 4)}" height="${fmt(
          placement.height + 4
        )}" fill="${stockFill.fillAttr}" />`,
      ];

      design.elements.forEach((el, elIdx) => {
        if (el.hidden) return;
        const absX = placement.centerX + el.x;
        const absY = placement.centerY + el.y;
        const tf = `translate(${fmt(absX)} ${fmt(absY)}) rotate(${fmt(el.rotation || 0)})`;
        const op = el.opacity ?? 1;

        if (el.kind === 'rect') {
          const elFill = pushSvgFillDef(`wrap-el-fill-${idx}-${elIdx}`, el.fill, el.color);
          if (elFill.patternImageHref) {
            clipDefs.push(
              `    <pattern id="wrap-el-fill-${idx}-${elIdx}" patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="${escapeXml(
                elFill.patternImageHref
              )}" width="1" height="1" preserveAspectRatio="none" /></pattern>`
            );
          }
          const strokeAttrs =
            el.strokeWidth && el.strokeWidth > 0
              ? ` stroke="${escapeXml(el.strokeColor || '#252019')}" stroke-width="${fmt(el.strokeWidth)}" stroke-opacity="${fmt(el.strokeOpacity ?? 1)}"`
              : '';
          inner.push(
            `    <rect x="${fmt(-el.width / 2)}" y="${fmt(-el.height / 2)}" width="${fmt(
              el.width
            )}" height="${fmt(el.height)}" rx="${fmt(el.borderRadius ?? 0)}" fill="${
              elFill.fillAttr
            }" fill-opacity="${fmt(op)}"${strokeAttrs} transform="${tf}" />`
          );
          if (el.contentBlock) {
            const blockGeo = computeContentBlockGeometry(el);
            if (blockGeo) {
              const blockInner: string[] = [];
              for (const ln of blockGeo.lines) {
                blockInner.push(
                  `      <line x1="${fmt(ln.x1)}" y1="${fmt(ln.y1)}" x2="${fmt(ln.x2)}" y2="${fmt(ln.y2)}" stroke="${escapeXml(blockGeo.textColor)}" stroke-opacity="${fmt(ln.opacity)}" stroke-width="${fmt(ln.strokeWidth)}" />`
                );
              }
              for (const t of blockGeo.texts) {
                const anchor = t.align === 'right' ? 'end' : 'start';
                const ls = t.letterSpacing ? ` letter-spacing="${fmt(t.letterSpacing)}"` : '';
                blockInner.push(
                  `      <text x="${fmt(t.x)}" y="${fmt(t.y)}" font-family="${escapeXml(t.fontFamily)}" font-size="${fmt(t.fontSize)}" font-weight="${t.fontWeight}"${ls} fill="${escapeXml(blockGeo.textColor)}" fill-opacity="${fmt(t.opacity ?? 1)}" text-anchor="${anchor}" dominant-baseline="central">${escapeXml(t.text)}</text>`
                );
              }
              inner.push(`    <g transform="${tf}">\n${blockInner.join('\n')}\n    </g>`);
            }
          }
        } else if (el.kind === 'ellipse') {
          const elFill = pushSvgFillDef(`wrap-el-fill-${idx}-${elIdx}`, el.fill, el.color);
          if (elFill.patternImageHref) {
            clipDefs.push(
              `    <pattern id="wrap-el-fill-${idx}-${elIdx}" patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="${escapeXml(
                elFill.patternImageHref
              )}" width="1" height="1" preserveAspectRatio="none" /></pattern>`
            );
          }
          const strokeAttrs =
            el.strokeWidth && el.strokeWidth > 0
              ? ` stroke="${escapeXml(el.strokeColor || '#252019')}" stroke-width="${fmt(el.strokeWidth)}" stroke-opacity="${fmt(el.strokeOpacity ?? 1)}"`
              : '';
          inner.push(
            `    <ellipse cx="0" cy="0" rx="${fmt(Math.max(0.5, el.width / 2))}" ry="${fmt(
              Math.max(0.5, el.height / 2)
            )}" fill="${elFill.fillAttr}" fill-opacity="${fmt(op)}"${strokeAttrs} transform="${tf}" />`
          );
        } else if (el.kind === 'line') {
          inner.push(
            `    <line x1="${fmt(-el.width / 2)}" y1="0" x2="${fmt(el.width / 2)}" y2="0" stroke="${escapeXml(
              el.color || '#0F172A'
            )}" stroke-width="${fmt(Math.max(0.25, el.height || el.strokeWidth || 0.6))}" stroke-linecap="round" opacity="${fmt(op)}" transform="${tf}" />`
          );
        } else if (el.kind === 'image' && el.imageDataUrl) {
          inner.push(
            `    <image href="${escapeXml(el.imageDataUrl)}" x="${fmt(-el.width / 2)}" y="${fmt(
              -el.height / 2
            )}" width="${fmt(el.width)}" height="${fmt(
              el.height
            )}" opacity="${fmt(op)}" preserveAspectRatio="none" transform="${tf}" />`
          );
        } else if (el.kind === 'text' && el.text) {
          inner.push(
            `    <text x="0" y="0" font-family="${escapeXml(
              el.fontFamily ?? 'Plus Jakarta Sans, sans-serif'
            )}" font-size="${fmt(el.fontSize ?? 10)}" font-weight="${
              el.fontWeight ?? '700'
            }" letter-spacing="${fmt(el.letterSpacing ?? 0)}" fill="${escapeXml(
              el.color
            )}" fill-opacity="${fmt(op)}" text-anchor="middle" dominant-baseline="central" transform="${tf}">${escapeXml(
              el.text
            )}</text>`
          );
        }
      });

      artworkGroups.push(`  <g id="WRAP_ARTWORK_${placement.targetId}" clip-path="url(#${clipId})">\n${inner.join('\n')}\n  </g>`);
    });
  }

  const layerOrder: LayerName[] = [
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

  const groupsXml = layerOrder
    .filter((layer) => grouped[layer].length > 0)
    .map((layer) => {
      const st = SVG_LAYER_STYLE[layer];
      const dash = st.dasharray ? ` stroke-dasharray="${st.dasharray}"` : '';
      return `  <g id="${layer}" fill="none" stroke="${st.stroke}" stroke-width="${st.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dash}>\n    ${grouped[layer].join('\n    ')}\n  </g>`;
    })
    .join('\n');

  const content = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${physW}" height="${physH}" viewBox="${fmt(vx)} ${fmt(vy)} ${fmt(vw)} ${fmt(vh)}">`,
    `  <title>${escapeXml(dieline.components.map((c) => c.code).join(' + '))} Rigid Box Dieline (1:1 Scale)</title>`,
    ...(clipDefs.length > 0 ? [`  <defs>`, ...clipDefs, `  </defs>`] : []),
    ...artworkGroups,
    groupsXml,
    `</svg>`,
  ].join('\n');

  return { content, entityCount };
}
