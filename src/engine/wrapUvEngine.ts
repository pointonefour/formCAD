import {
  BoxParams,
  WrapElement,
  WrapSurfaceDesign,
  WrapTargetId,
} from '../types/dieline';
import { getAdjustedImageCanvas, hasActiveImageAdjustments } from './imageAdjustments';
import {
  computeBagMetrics,
  computeCrashLockMetrics,
  computeCylinderMetrics,
  computeGableMetrics,
  computePanelWindowCutout,
  computePillowMetrics,
  computePizzaMetrics,
  computeReftMetrics,
  computeRscMetrics,
  computeRteMetrics,
  computeSteMetrics,
  getDefaultWindowPanel,
} from './presets';
import { computeContentBlockGeometry } from './wrapBlockGeometry';
import {
  createCanvasPaintFromSpec,
  fillCurrentPathWithSpec,
  resolveFillSpec,
  strokeCurrentPathWithSpec,
} from './wrapFillEngine';
import { WrapTemplateLayout } from './wrapUvLayout';

export * from './wrapUvLayout';


/**
 * Renders the WrapSurfaceDesign UV map to an offscreen/target HTML5 Canvas
 * where (0, 0) top-left -> (-sheetWidth/2, -sheetHeight/2) and
 * (canvas.width, canvas.height) bottom-right -> (+sheetWidth/2, +sheetHeight/2).
 */
export function renderWrapTextureToCanvas(
  canvas: HTMLCanvasElement,
  layout: WrapTemplateLayout,
  design: WrapSurfaceDesign,
  imageMap: Map<string, HTMLImageElement>,
  maxResolution = 2048
): void {
  const aspect = layout.sheetWidth / Math.max(1, layout.sheetHeight);
  let pxW: number;
  let pxH: number;
  if (aspect >= 1) {
    pxW = maxResolution;
    pxH = Math.max(64, Math.round(maxResolution / aspect));
  } else {
    pxH = maxResolution;
    pxW = Math.max(64, Math.round(maxResolution * aspect));
  }

  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const pxPerMm = pxW / layout.sheetWidth;

  // Base wrap paper fill (supports solid, normal gradient, and progressive Bezier spline)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, pxW, pxH);
  fillCurrentPathWithSpec(ctx, design.paperFill, design.paperColor || '#F8FAFC', 0, 0, pxW, pxH);

  // Subtle physical paper finish texture
  if (design.paperFinish === 'kraft') {
    const fleckCount = Math.min(2600, Math.round((layout.sheetWidth * layout.sheetHeight) / 35));
    for (let i = 0; i < fleckCount; i++) {
      const rx = (((i * 7919 + 104729) % 99991) / 99991) * pxW;
      const ry = (((i * 15485863 + 224737) % 99989) / 99989) * pxH;
      const dark = i % 3 !== 0;
      const alpha = dark ? 0.028 : 0.022;
      ctx.fillStyle = dark ? `rgba(74, 48, 22, ${alpha})` : `rgba(218, 194, 158, ${alpha})`;
      const lenPx = Math.max(1, pxPerMm * (0.25 + (i % 5) * 0.14));
      const thickPx = Math.max(0.75, pxPerMm * 0.14);
      if (i % 4 === 0) {
        ctx.fillRect(rx, ry, thickPx, lenPx);
      } else {
        ctx.fillRect(rx, ry, lenPx, thickPx);
      }
    }
  } else if (design.paperFinish === 'linen') {
    const pitch = Math.max(3, pxPerMm * 0.52);
    const dashLen = pitch * 0.72;
    ctx.lineWidth = Math.max(0.75, pitch * 0.28);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
    ctx.beginPath();
    for (let row = 0, y = 0; y < pxH; y += pitch, row++) {
      const shift = (row % 2) * pitch;
      for (let x = shift; x < pxW; x += pitch * 2) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + dashLen, y);
      }
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.026)';
    ctx.beginPath();
    for (let col = 0, x = 0; x < pxW; x += pitch, col++) {
      const shift = (col % 2) * pitch;
      for (let y = shift; y < pxH; y += pitch * 2) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dashLen);
      }
    }
    ctx.stroke();
  }

  // Transform to centered mm coordinates
  ctx.translate(pxW / 2, pxH / 2);
  ctx.scale(pxPerMm, pxPerMm);

  const applyTextTransform = (str: string, mode?: WrapElement['textTransform']) => {
    if (mode === 'uppercase') return str.toUpperCase();
    if (mode === 'lowercase') return str.toLowerCase();
    if (mode === 'capitalize') {
      return str.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
    return str;
  };

  for (const el of design.elements) {
    if (el.hidden) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    ctx.translate(el.x, el.y);
    ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
    if (el.flipX || el.flipY) {
      ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    }

    if (el.kind === 'rect') {
      const hw = el.width / 2;
      const hh = el.height / 2;
      const r = el.borderRadius ?? 0;
      const traceRectPath = () => {
        ctx.beginPath();
        if (r > 0) {
          const rr = Math.min(r, hw, hh);
          ctx.moveTo(-hw + rr, -hh);
          ctx.lineTo(hw - rr, -hh);
          ctx.quadraticCurveTo(hw, -hh, hw, -hh + rr);
          ctx.lineTo(hw, hh - rr);
          ctx.quadraticCurveTo(hw, hh, hw - rr, hh);
          ctx.lineTo(-hw + rr, hh);
          ctx.quadraticCurveTo(-hw, hh, -hw, hh - rr);
          ctx.lineTo(-hw, -hh + rr);
          ctx.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
          ctx.closePath();
        } else {
          ctx.rect(-hw, -hh, el.width, el.height);
        }
      };

      if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
        traceRectPath();
        fillCurrentPathWithSpec(
          ctx,
          el.fill,
          el.color,
          -hw,
          -hh,
          el.width,
          el.height
        );
        ctx.restore();
      }
      if (
        el.strokeWidth &&
        el.strokeWidth > 0 &&
        (el.strokeFill || el.strokeColor)
      ) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.strokeOpacity ?? 1));
        traceRectPath();
        ctx.lineWidth = el.strokeWidth;
        const pad = el.strokeWidth * 0.5;
        strokeCurrentPathWithSpec(
          ctx,
          el.strokeFill,
          el.strokeColor || '#252019',
          -hw - pad,
          -hh - pad,
          el.width + el.strokeWidth,
          el.height + el.strokeWidth
        );
        ctx.restore();
      }
      if (el.contentBlock) {
        const blockGeo = computeContentBlockGeometry(el);
        if (blockGeo) {
          const textFill = el.contentBlock.textFill;
          ctx.save();
          ctx.globalAlpha = 1;
          for (const ln of blockGeo.lines) {
            ctx.save();
            ctx.globalAlpha = ln.opacity;
            ctx.lineWidth = ln.strokeWidth;
            ctx.beginPath();
            ctx.moveTo(ln.x1, ln.y1);
            ctx.lineTo(ln.x2, ln.y2);
            strokeCurrentPathWithSpec(
              ctx,
              textFill,
              blockGeo.textColor,
              -hw,
              -hh,
              el.width,
              el.height
            );
            ctx.restore();
          }
          ctx.scale(1 / pxPerMm, 1 / pxPerMm);
          const blockPaint = createCanvasPaintFromSpec(
            ctx,
            textFill,
            blockGeo.textColor,
            -hw * pxPerMm,
            -hh * pxPerMm,
            el.width * pxPerMm,
            el.height * pxPerMm
          );
          for (const t of blockGeo.texts) {
            ctx.save();
            ctx.globalAlpha = t.opacity ?? 1;
            ctx.fillStyle = blockPaint ?? blockGeo.textColor;
            ctx.font = `${t.fontWeight} ${Math.max(3, t.fontSize * pxPerMm).toFixed(2)}px ${t.fontFamily}`;
            ctx.textAlign = t.align;
            ctx.textBaseline = 'middle';
            ctx.fillText(t.text, t.x * pxPerMm, t.y * pxPerMm);
            ctx.restore();
          }
          ctx.restore();
        }
      }
    } else if (el.kind === 'ellipse') {
      const rx = Math.max(0.5, el.width / 2);
      const ry = Math.max(0.5, el.height / 2);
      if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        fillCurrentPathWithSpec(
          ctx,
          el.fill,
          el.color,
          -rx,
          -ry,
          rx * 2,
          ry * 2
        );
        ctx.restore();
      }
      if (
        el.strokeWidth &&
        el.strokeWidth > 0 &&
        (el.strokeFill || el.strokeColor)
      ) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.strokeOpacity ?? 1));
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.lineWidth = el.strokeWidth;
        const pad = el.strokeWidth * 0.5;
        strokeCurrentPathWithSpec(
          ctx,
          el.strokeFill,
          el.strokeColor || '#252019',
          -rx - pad,
          -ry - pad,
          rx * 2 + el.strokeWidth,
          ry * 2 + el.strokeWidth
        );
        ctx.restore();
      }
    } else if (el.kind === 'line') {
      const lw = Math.max(0.25, el.height || el.strokeWidth || 0.6);
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-el.width / 2, 0);
      ctx.lineTo(el.width / 2, 0);
      strokeCurrentPathWithSpec(
        ctx,
        el.fill,
        el.color || '#0F172A',
        -el.width / 2,
        -lw / 2,
        el.width,
        lw
      );
    } else if (el.kind === 'image' && el.imageDataUrl) {
      const img = imageMap.get(el.imageDataUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const source = hasActiveImageAdjustments(el.imageAdjustments)
          ? getAdjustedImageCanvas(img, el.imageAdjustments) ?? img
          : img;
        ctx.drawImage(source, -el.width / 2, -el.height / 2, el.width, el.height);
      }
    } else if (el.kind === 'text' && el.text) {
      ctx.scale(1 / pxPerMm, 1 / pxPerMm);
      const fontSizeMm = Math.max(1.5, el.fontSize ?? 10);
      const fontSizePx = Math.max(4, fontSizeMm * pxPerMm);
      const weight = el.fontWeight ?? '600';
      const family = el.fontFamily ?? 'Plus Jakarta Sans, sans-serif';
      const align = el.textAlign ?? 'center';
      const lh = fontSizePx * (el.lineHeight ?? 1.2);
      const transformed = applyTextTransform(el.text, el.textTransform);
      const lines = transformed.split('\n');
      const totalH = (lines.length - 1) * lh;
      const boxH = Math.max(fontSizePx * 1.15, (lines.length - 1) * lh + fontSizePx);
      const boxW = Math.max(fontSizePx, el.width * pxPerMm);
      const anchorX =
        align === 'left'
          ? -(el.width / 2) * pxPerMm
          : align === 'right'
            ? (el.width / 2) * pxPerMm
            : 0;
      const textPaint = createCanvasPaintFromSpec(
        ctx,
        el.fill,
        el.color || '#0F172A',
        -boxW / 2,
        -boxH / 2,
        boxW,
        boxH
      );
      ctx.fillStyle = textPaint ?? (el.color || '#0F172A');
      ctx.font = `${weight} ${fontSizePx.toFixed(2)}px ${family}`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';

      const spacingPx = (el.letterSpacing ?? 0) * pxPerMm;
      lines.forEach((lineStr, li) => {
        const yOff = -totalH / 2 + li * lh;
        if (Math.abs(spacingPx) > 0.25) {
          const chars = Array.from(lineStr);
          const widths = chars.map((c) => ctx.measureText(c).width);
          const totalW =
            widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
          let cursor =
            align === 'left' ? anchorX : align === 'right' ? anchorX - totalW : -totalW / 2;
          ctx.textAlign = 'center';
          for (let i = 0; i < chars.length; i++) {
            ctx.fillText(chars[i], cursor + widths[i] / 2, yOff);
            cursor += widths[i] + spacingPx;
          }
          ctx.textAlign = align;
        } else {
          ctx.fillText(lineStr, anchorX, yOff);
        }
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

const imageSilhouetteMaskCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getAlphaSilhouetteCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth <= 0) return null;
  const cached = imageSilhouetteMaskCache.get(img);
  if (cached) return cached;

  const maxSpan = 1024;
  const scale = Math.min(1, maxSpan / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const mctx = mask.getContext('2d');
  if (!mctx) return null;

  mctx.drawImage(img, 0, 0, w, h);
  mctx.globalCompositeOperation = 'source-in';
  mctx.fillStyle = '#ffffff';
  mctx.fillRect(0, 0, w, h);
  mctx.globalCompositeOperation = 'source-over';
  imageSilhouetteMaskCache.set(img, mask);
  return mask;
}

/**
 * Renders a grayscale coverage mask of printed ink elements (images, logos, SVGs, text, bands)
 * on UV channel 0 so 3D PBR shaders give printed areas a plasticy low-roughness clearcoat
 * and subtle raised relief while leaving bare paper natural and fibrous.
 */
export function renderWrapPrintMaskToCanvas(
  canvas: HTMLCanvasElement,
  layout: WrapTemplateLayout,
  design: WrapSurfaceDesign,
  imageMap: Map<string, HTMLImageElement>,
  maxResolution = 1024
): void {
  const aspect = layout.sheetWidth / Math.max(1, layout.sheetHeight);
  let pxW: number;
  let pxH: number;
  if (aspect >= 1) {
    pxW = maxResolution;
    pxH = Math.max(64, Math.round(maxResolution / aspect));
  } else {
    pxH = maxResolution;
    pxW = Math.max(64, Math.round(maxResolution * aspect));
  }

  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, pxW, pxH);

  if (design.elements.length === 0) {
    ctx.restore();
    return;
  }

  const pxPerMm = pxW / layout.sheetWidth;
  ctx.translate(pxW / 2, pxH / 2);
  ctx.scale(pxPerMm, pxPerMm);

  for (const el of design.elements) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    ctx.translate(el.x, el.y);
    ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
    if (el.flipX || el.flipY) {
      ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    }

    if (el.hidden) {
      ctx.restore();
      continue;
    }
    if (el.kind === 'rect') {
      ctx.fillStyle = '#ffffff';
      const r = el.borderRadius ?? 0;
      if (r > 0) {
        const hw = el.width / 2;
        const hh = el.height / 2;
        const rr = Math.min(r, hw, hh);
        ctx.beginPath();
        ctx.moveTo(-hw + rr, -hh);
        ctx.lineTo(hw - rr, -hh);
        ctx.quadraticCurveTo(hw, -hh, hw, -hh + rr);
        ctx.lineTo(hw, hh - rr);
        ctx.quadraticCurveTo(hw, hh, hw - rr, hh);
        ctx.lineTo(-hw + rr, hh);
        ctx.quadraticCurveTo(-hw, hh, -hw, hh - rr);
        ctx.lineTo(-hw, -hh + rr);
        ctx.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
        ctx.closePath();
        ctx.fill();
      } else if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.fillRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
      if (el.strokeWidth && el.strokeWidth > 0 && (el.strokeFill || el.strokeColor)) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = el.strokeWidth;
        ctx.strokeRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
    } else if (el.kind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.5, el.width / 2), Math.max(0.5, el.height / 2), 0, 0, Math.PI * 2);
      if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      if (el.strokeWidth && el.strokeWidth > 0 && (el.strokeFill || el.strokeColor)) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = el.strokeWidth;
        ctx.stroke();
      }
    } else if (el.kind === 'line') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.25, el.height || el.strokeWidth || 0.6);
      ctx.beginPath();
      ctx.moveTo(-el.width / 2, 0);
      ctx.lineTo(el.width / 2, 0);
      ctx.stroke();
    } else if (el.kind === 'image' && el.imageDataUrl) {
      const img = imageMap.get(el.imageDataUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        const silhouette = getAlphaSilhouetteCanvas(img);
        if (silhouette) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(silhouette, -el.width / 2, -el.height / 2, el.width, el.height);
        }
      }
    } else if (el.kind === 'text' && el.text) {
      ctx.scale(1 / pxPerMm, 1 / pxPerMm);
      const fontSizeMm = Math.max(1.5, el.fontSize ?? 10);
      const fontSizePx = Math.max(4, fontSizeMm * pxPerMm);
      const weight = el.fontWeight ?? '600';
      const family = el.fontFamily ?? 'Plus Jakarta Sans, sans-serif';
      const lines = el.text.split('\n');
      const lh = fontSizePx * (el.lineHeight ?? 1.2);
      const totalH = (lines.length - 1) * lh;
      ctx.fillStyle = '#ffffff';
      ctx.font = `${weight} ${fontSizePx.toFixed(2)}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const spacingPx = (el.letterSpacing ?? 0) * pxPerMm;
      lines.forEach((lineStr, li) => {
        const yOff = -totalH / 2 + li * lh;
        if (Math.abs(spacingPx) > 0.25) {
          const chars = Array.from(lineStr);
          const widths = chars.map((c) => ctx.measureText(c).width);
          const totalW =
            widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
          let cursor = -totalW / 2;
          for (let i = 0; i < chars.length; i++) {
            ctx.fillText(chars[i], cursor + widths[i] / 2, yOff);
            cursor += widths[i] + spacingPx;
          }
        } else {
          ctx.fillText(lineStr, 0, yOff);
        }
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

export function hasCustomWrapDesign(
  design: WrapSurfaceDesign | undefined,
  defaultColor: string
): boolean {
  if (!design) return false;
  const resolvedFill = resolveFillSpec(design.paperFill, design.paperColor);
  return (
    design.elements.length > 0 ||
    resolvedFill.mode !== 'solid' ||
    design.paperColor.toLowerCase() !== defaultColor.toLowerCase() ||
    design.paperFinish !== 'matte'
  );
}

export interface WrapWindowCutoutGuide {
  shape: 'rect' | 'circle';
  cx: number;
  cy: number;
  w: number;
  h: number;
  r: number;
  cornerRadius: number;
}

/**
 * Returns the preview window cutout position and dimensions in sheet coordinates
 * (centered at 0,0) for Wrap Studio overlay visualization.
 */
export function getWrapWindowCutoutInSheet(
  params: BoxParams,
  targetId: WrapTargetId,
  layout: WrapTemplateLayout
): WrapWindowCutoutGuide | null {
  if (!params.windowEnabled) return null;

  const activePanel =
    params.style === 'bag'
      ? 'front'
      : params.windowPanel ?? getDefaultWindowPanel(params.style);

  let panelCx = 0;
  let panelCy = 0;
  let panelW = 0;
  let panelH = 0;
  let rotate90 = false;

  if (
    params.style === 'reft' ||
    params.style === 'rte' ||
    params.style === 'ste' ||
    params.style === 'crashlock' ||
    params.style === 'rsc' ||
    params.style === 'gable' ||
    params.style === 'pizza'
  ) {
    if (targetId !== 'carton') return null;
    if (params.style === 'pizza') {
      const m = computePizzaMetrics(params);
      const yLidTop = -m.totalBlankH / 2 + m.frontFlapH;
      panelCx = 0;
      panelCy = yLidTop + m.lidW / 2;
      panelW = m.L;
      panelH = m.lidW;
    } else if (params.style === 'gable') {
      const m = computeGableMetrics(params);
      if (activePanel === 'top') {
        panelCx = (m.x1 + m.x2) / 2;
        panelCy = (m.yRidgeTop + m.yEavesTop) / 2;
        panelW = m.ridgeW;
        panelH = m.gableSlant;
      } else {
        panelCx = (m.x1 + m.x2) / 2;
        panelCy = (m.yEavesTop + m.yBotCrease) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    } else if (params.style === 'reft') {
      const m = computeReftMetrics(params);
      if (activePanel === 'top') {
        panelCx = m.xBaseLeft + m.baseW / 2;
        panelCy = m.yLidEnd + m.lidDepth / 2;
        panelW = m.baseW;
        panelH = m.lidDepth;
      } else {
        panelCx = m.xBaseLeft + m.baseW / 2;
        panelCy = m.yBaseBot + m.wallH / 2;
        panelW = m.baseW;
        panelH = m.wallH;
      }
    } else if (params.style === 'rsc') {
      const m = computeRscMetrics(params);
      if (activePanel === 'top') {
        panelCx = (m.x2 + m.x3) / 2;
        panelCy = (m.yTopEdge + m.y0) / 2;
        panelW = m.pMain - m.slotW;
        panelH = m.flapH;
      } else {
        panelCx = (m.x2 + m.x3) / 2;
        panelCy = (m.y0 + m.y1) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    } else if (params.style === 'ste') {
      const m = computeSteMetrics(params);
      if (activePanel === 'top') {
        panelCx = (m.x4 + m.x5) / 2;
        panelCy = (m.yTopCover + m.y0) / 2;
        panelW = m.pMain;
        panelH = m.tuckCoverH;
      } else {
        panelCx = (m.x2 + m.x3) / 2;
        panelCy = (m.y0 + m.y1) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    } else if (params.style === 'crashlock') {
      const m = computeCrashLockMetrics(params);
      if (activePanel === 'top') {
        panelCx = m.hangTabEnabled ? (m.x2 + m.x3) / 2 : (m.x4 + m.x5) / 2;
        panelCy = (m.yTopCover + m.y0) / 2;
        panelW = m.pMain;
        panelH = m.tuckCoverH;
      } else {
        panelCx = (m.x2 + m.x3) / 2;
        panelCy = (m.y0 + m.y1) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    } else {
      const m = computeRteMetrics(params);
      if (activePanel === 'top') {
        panelCx = (m.x4 + m.x5) / 2;
        panelCy = (m.yTopCover + m.y0) / 2;
        panelW = m.pMain;
        panelH = m.tuckCoverH;
      } else {
        panelCx = (m.x2 + m.x3) / 2;
        panelCy = (m.y0 + m.y1) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    }
  } else if (params.style === 'bag') {
    if (targetId !== 'bag') return null;
    const m = computeBagMetrics(params);
    const bodySpanH = m.bodyH - m.cuffH * 0.25;
    panelCx = (m.x1 + m.x2) / 2;
    panelCy = m.yTopCrease + m.cuffH * 0.25 + bodySpanH / 2;
    panelW = m.pFront;
    panelH = bodySpanH;
  } else if (params.style === 'telescoping' || params.style === 'shoulder') {
    if (targetId !== 'lid') return null;
    const p = layout.panels.find((item) => item.role === (activePanel === 'top' ? 'top' : 'front'));
    if (!p) return null;
    panelCx = p.x + p.w / 2;
    panelCy = p.y + p.h / 2;
    panelW = p.w;
    panelH = p.h;
  } else if (params.style === 'magnetic') {
    if (targetId !== 'case') return null;
    const p = layout.panels.find((item) => item.role === (activePanel === 'top' ? 'top' : 'spine'));
    if (!p) return null;
    panelCx = p.x + p.w / 2;
    panelCy = p.y + p.h / 2;
    panelW = p.w;
    panelH = p.h;
  } else if (params.style === 'cylinder') {
    if (targetId !== 'base' || activePanel !== 'front') return null;
    const m = computeCylinderMetrics(params);
    panelCx = -m.circBase * 0.25;
    panelCy = 0;
    panelW = m.circBase;
    panelH = m.bodyH;
  } else if (params.style === 'pillow') {
    if (targetId !== 'carton') return null;
    const m = computePillowMetrics(params);
    panelCx = -m.totalBlankW / 2 + m.glueLap + m.panelW / 2;
    panelCy = 0;
    panelW = m.panelW * 0.85;
    panelH = Math.max(18, m.bodyL - m.arcSag * 2.2);
  } else if (params.style === 'drawer') {
    if (targetId !== 'sleeve') return null;
    const p = layout.panels.find((item) => item.role === (activePanel === 'top' ? 'top' : 'right'));
    if (!p) return null;
    panelCx = p.x + p.w / 2;
    panelCy = p.y + p.h / 2;
    panelW = p.w;
    panelH = p.h;
  }

  if (panelW <= 0 || panelH <= 0) return null;
  const cutout = computePanelWindowCutout(params, panelW, panelH);
  if (!cutout) return null;

  const cx = rotate90 ? panelCx + cutout.offsetY : panelCx + cutout.offsetX;
  const cy = rotate90 ? panelCy - cutout.offsetX : panelCy + cutout.offsetY;
  const w = rotate90 ? cutout.width : cutout.length;
  const h = rotate90 ? cutout.length : cutout.width;

  return {
    shape: cutout.shape,
    cx,
    cy,
    w,
    h,
    r: cutout.r,
    cornerRadius: cutout.cornerRadius,
  };
}

