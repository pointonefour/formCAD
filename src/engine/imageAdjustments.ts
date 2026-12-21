import { WrapImageAdjustments } from '../types/dieline';

export const DEFAULT_IMAGE_ADJUSTMENTS: WrapImageAdjustments = {
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  warmth: 0,
  hueRotate: 0,
};

export function normalizeImageAdjustments(
  adj?: Partial<WrapImageAdjustments>
): WrapImageAdjustments {
  return {
    brightness: adj?.brightness ?? 0,
    contrast: adj?.contrast ?? 0,
    highlights: adj?.highlights ?? 0,
    shadows: adj?.shadows ?? 0,
    saturation: adj?.saturation ?? 0,
    warmth: adj?.warmth ?? 0,
    hueRotate: adj?.hueRotate ?? 0,
  };
}

export function hasActiveImageAdjustments(
  adj?: Partial<WrapImageAdjustments>
): boolean {
  if (!adj) return false;
  return (
    Math.abs(adj.brightness ?? 0) > 0.01 ||
    Math.abs(adj.contrast ?? 0) > 0.01 ||
    Math.abs(adj.highlights ?? 0) > 0.01 ||
    Math.abs(adj.shadows ?? 0) > 0.01 ||
    Math.abs(adj.saturation ?? 0) > 0.01 ||
    Math.abs(adj.warmth ?? 0) > 0.01 ||
    Math.abs(adj.hueRotate ?? 0) > 0.01
  );
}

export function adjustmentKey(adj?: Partial<WrapImageAdjustments>): string {
  const n = normalizeImageAdjustments(adj);
  return `${n.brightness}|${n.contrast}|${n.highlights}|${n.shadows}|${n.saturation}|${n.warmth}|${n.hueRotate}`;
}

function parseLengthPx(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const num = parseFloat(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (trimmed.endsWith('mm')) return num * 3.779527559;
  if (trimmed.endsWith('cm')) return num * 37.79527559;
  if (trimmed.endsWith('in')) return num * 96;
  if (trimmed.endsWith('pt')) return num * 1.3333333;
  return num;
}

function stripUnsafeSvgNodes(root: Element): void {
  const forbidden = root.querySelectorAll('script, foreignObject, iframe, object, embed');
  forbidden.forEach((n) => n.remove());

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let cur: Node | null = walker.currentNode;
  while (cur) {
    const el = cur as Element;
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if (
        (name === 'href' || name === 'xlink:href' || name === 'src') &&
        (val.startsWith('javascript:') || val.startsWith('data:text/html'))
      ) {
        el.removeAttribute(attr.name);
      }
    }
    cur = walker.nextNode();
  }
}

function applySvgTint(root: Element, tintColor: string): void {
  const shapeTags = new Set([
    'path',
    'rect',
    'circle',
    'ellipse',
    'polygon',
    'polyline',
    'line',
    'text',
    'tspan',
  ]);
  const all = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const el of all) {
    const tag = el.tagName.toLowerCase();
    const fill = el.getAttribute('fill');
    const stroke = el.getAttribute('stroke');
    if (fill && fill.trim().toLowerCase() !== 'none' && !fill.includes('url(')) {
      el.setAttribute('fill', tintColor);
    } else if (!fill && el !== root && shapeTags.has(tag) && (!stroke || stroke === 'none')) {
      el.setAttribute('fill', tintColor);
    }
    if (stroke && stroke.trim().toLowerCase() !== 'none' && !stroke.includes('url(')) {
      el.setAttribute('stroke', tintColor);
    }
    const stopColor = el.getAttribute('stop-color');
    if (stopColor && stopColor.trim().toLowerCase() !== 'none') {
      el.setAttribute('stop-color', tintColor);
    }
    const style = el.getAttribute('style');
    if (style) {
      const updated = style
        .replace(/fill\s*:\s*(?!none\b|url\()[^;]+/gi, `fill:${tintColor}`)
        .replace(/stroke\s*:\s*(?!none\b|url\()[^;]+/gi, `stroke:${tintColor}`);
      el.setAttribute('style', updated);
    }
  }
}

function encodeSvgDataUrl(svgText: string): string {
  const bytes = new TextEncoder().encode(svgText);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

function decodeSvgDataUrl(dataUrl: string): string | null {
  if (!dataUrl.startsWith('data:image/svg+xml')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const meta = dataUrl.slice(0, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  try {
    if (meta.includes(';base64')) {
      const bin = atob(payload);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(payload);
  } catch {
    return null;
  }
}

/**
 * Sanitizes an imported SVG string, normalizes its viewBox and high-res pixel bounds
 * (up to 1024px) so <canvas> / WebGL rasterization stays razor-sharp, and optionally applies ink tint.
 */
export function sanitizeAndNormalizeSvg(
  rawSvgText: string,
  tintColor?: string
): { dataUrl: string; aspect: number } | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvgText, 'image/svg+xml');
  const parserErr = doc.querySelector('parsererror');
  const svg = doc.documentElement;
  if (parserErr || !svg || svg.tagName.toLowerCase() !== 'svg') {
    return null;
  }

  stripUnsafeSvgNodes(svg);

  let vbX = 0;
  let vbY = 0;
  let vbW = 0;
  let vbH = 0;
  const vbRaw = svg.getAttribute('viewBox');
  if (vbRaw) {
    const parts = vbRaw
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
      [vbX, vbY, vbW, vbH] = parts;
    }
  }

  const attrW = parseLengthPx(svg.getAttribute('width'));
  const attrH = parseLengthPx(svg.getAttribute('height'));
  if (vbW <= 0 || vbH <= 0) {
    vbW = attrW && attrW > 0 ? attrW : 256;
    vbH = attrH && attrH > 0 ? attrH : 256;
    svg.setAttribute('viewBox', `${vbX} ${vbY} ${vbW} ${vbH}`);
  }

  const aspect = Math.max(0.05, Math.min(20, vbW / vbH));
  const maxRasterPx = 1024;
  const outW = aspect >= 1 ? maxRasterPx : Math.max(64, Math.round(maxRasterPx * aspect));
  const outH = aspect >= 1 ? Math.max(64, Math.round(maxRasterPx / aspect)) : maxRasterPx;

  svg.setAttribute('width', String(outW));
  svg.setAttribute('height', String(outH));
  if (!svg.getAttribute('xmlns')) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  if (!svg.getAttribute('preserveAspectRatio')) {
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }

  if (tintColor) {
    applySvgTint(svg, tintColor);
  }

  const serialized = new XMLSerializer().serializeToString(svg);
  return {
    dataUrl: encodeSvgDataUrl(serialized),
    aspect,
  };
}

export function recolorSvgDataUrl(
  originalSvgDataUrl: string,
  tintColor?: string
): { dataUrl: string; aspect: number } | null {
  const raw = decodeSvgDataUrl(originalSvgDataUrl);
  if (!raw) return null;
  return sanitizeAndNormalizeSvg(raw, tintColor);
}

interface CacheEntry {
  canvas: HTMLCanvasElement;
  dataUrl: string | null;
}

const adjustedCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 48;

function setCache(key: string, entry: CacheEntry): void {
  if (adjustedCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = adjustedCache.keys().next().value;
    if (oldest) adjustedCache.delete(oldest);
  }
  adjustedCache.set(key, entry);
}

/**
 * Produces a pixel-accurate color-graded offscreen canvas for an HTMLImageElement
 * matching Brightness, Contrast, Highlights, Shadows, Saturation, Warmth, and Hue.
 */
export function getAdjustedImageCanvas(
  img: HTMLImageElement,
  adj?: Partial<WrapImageAdjustments>
): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;
  const n = normalizeImageAdjustments(adj);
  const key = `${img.src.slice(0, 128)}_${img.src.length}|${adjustmentKey(n)}`;
  const cached = adjustedCache.get(key);
  if (cached) return cached.canvas;

  const maxDim = 2048;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  if (hasActiveImageAdjustments(n)) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    const brightOffset = (n.brightness / 100) * 128;
    const cVal = n.contrast * 2.55;
    const contrastFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));
    const satFactor = 1 + n.saturation / 100;
    const highlightsAmt = (n.highlights / 100) * 0.65;
    const shadowsAmt = (n.shadows / 100) * 0.65;
    const warmthShift = (n.warmth / 100) * 38;

    const hueRad = (n.hueRotate * Math.PI) / 180;
    const cosH = Math.cos(hueRad);
    const sinH = Math.sin(hueRad);
    const hasHue = Math.abs(n.hueRotate) > 0.01;
    // Standard SVG/CSS feColorMatrix hueRotate coefficients
    const m00 = 0.213 + cosH * 0.787 - sinH * 0.213;
    const m01 = 0.715 - cosH * 0.715 - sinH * 0.715;
    const m02 = 0.072 - cosH * 0.072 + sinH * 0.928;
    const m10 = 0.213 - cosH * 0.213 + sinH * 0.143;
    const m11 = 0.715 + cosH * 0.285 + sinH * 0.14;
    const m12 = 0.072 - cosH * 0.072 - sinH * 0.283;
    const m20 = 0.213 - cosH * 0.213 - sinH * 0.787;
    const m21 = 0.715 - cosH * 0.715 + sinH * 0.715;
    const m22 = 0.072 + cosH * 0.928 + sinH * 0.072;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // 1. Brightness & Contrast
      if (brightOffset !== 0) {
        r += brightOffset;
        g += brightOffset;
        b += brightOffset;
      }
      if (n.contrast !== 0) {
        r = contrastFactor * (r - 128) + 128;
        g = contrastFactor * (g - 128) + 128;
        b = contrastFactor * (b - 128) + 128;
      }

      // 2. Shadows & Highlights recovery / boost
      if (highlightsAmt !== 0 || shadowsAmt !== 0) {
        const lum = Math.max(0, Math.min(1, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
        const shadowWeight = Math.pow(1 - lum, 2);
        const highWeight = Math.pow(lum, 2);
        const delta = (shadowsAmt * shadowWeight + highlightsAmt * highWeight) * 145;
        r += delta;
        g += delta;
        b += delta;
      }

      // 3. Saturation
      if (n.saturation !== 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = luma + (r - luma) * satFactor;
        g = luma + (g - luma) * satFactor;
        b = luma + (b - luma) * satFactor;
      }

      // 4. Warmth (white-balance R/B split)
      if (warmthShift !== 0) {
        r += warmthShift;
        g += warmthShift * 0.14;
        b -= warmthShift;
      }

      // 5. Hue Rotation
      if (hasHue) {
        const nr = r * m00 + g * m01 + b * m02;
        const ng = r * m10 + g * m11 + b * m12;
        const nb = r * m20 + g * m21 + b * m22;
        r = nr;
        g = ng;
        b = nb;
      }

      data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }

    ctx.putImageData(imgData, 0, 0);
  }

  setCache(key, { canvas, dataUrl: null });
  return canvas;
}

export function getAdjustedImageDataUrl(
  img: HTMLImageElement,
  adj?: Partial<WrapImageAdjustments>
): string | null {
  if (!hasActiveImageAdjustments(adj)) return img.src;
  const n = normalizeImageAdjustments(adj);
  const key = `${img.src.slice(0, 128)}_${img.src.length}|${adjustmentKey(n)}`;
  const existing = adjustedCache.get(key);
  if (existing?.dataUrl) return existing.dataUrl;
  const canvas = getAdjustedImageCanvas(img, n);
  if (!canvas) return null;
  const dataUrl = canvas.toDataURL('image/png');
  setCache(key, { canvas, dataUrl });
  return dataUrl;
}
