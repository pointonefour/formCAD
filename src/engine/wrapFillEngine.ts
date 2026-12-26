import {
  WrapFillSpec,
  WrapGradientStop,
  WrapProgressivePoint,
} from '../types/dieline';

export function normalizeHex(input: string, fallback = '#252019'): string {
  const raw = (input || '').trim();
  if (!raw) return fallback;
  const clean = raw.startsWith('#') ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean[0] +
      clean[0] +
      clean[1] +
      clean[1] +
      clean[2] +
      clean[2]
    ).toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex, '#252019').slice(1);
  return [
    parseInt(norm.slice(0, 2), 16),
    parseInt(norm.slice(2, 4), 16),
    parseInt(norm.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

/** Convert RGB [0..255] to HSV: h in [0..360), s in [0..1], v in [0..1] */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 1e-6) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max <= 1e-6 ? 0 : d / max;
  return [h, s, max];
}

/** Convert HSV (h in [0..360), s in [0..1], v in [0..1]) to RGB [0..255] */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(1, s));
  const vv = Math.max(0, Math.min(1, v));
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hh < 60) [rp, gp, bp] = [c, x, 0];
  else if (hh < 120) [rp, gp, bp] = [x, c, 0];
  else if (hh < 180) [rp, gp, bp] = [0, c, x];
  else if (hh < 240) [rp, gp, bp] = [0, x, c];
  else if (hh < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return [
    Math.round((rp + m) * 255),
    Math.round((gp + m) * 255),
    Math.round((bp + m) * 255),
  ];
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 1e-6) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d) + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function createHarmoniousAccent(hex: string, hueShiftDeg: number, satMul = 1.05, valShift = 0): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, v] = rgbToHsv(r, g, b);
  const nextS = s < 0.08 ? 0.28 : Math.min(0.92, s * satMul);
  const nextV = Math.max(0.22, Math.min(0.96, v + valShift));
  const [nr, ng, nb] = hsvToRgb(h + hueShiftDeg, nextS, nextV);
  return rgbToHex(nr, ng, nb);
}

export function createDefaultGradientStops(primaryColor: string): WrapGradientStop[] {
  const base = normalizeHex(primaryColor, '#F8FAFC');
  return [
    { id: 'stop-0', offset: 0, color: base },
    { id: 'stop-1', offset: 1, color: createHarmoniousAccent(base, 32, 1.15, -0.14) },
  ];
}

export function createDefaultProgressivePoints(primaryColor: string): WrapProgressivePoint[] {
  const base = normalizeHex(primaryColor, '#F8FAFC');
  return [
    {
      id: 'pt-0',
      x: 0.16,
      y: 0.24,
      hxOut: 0.16,
      hyOut: 0.26,
      color: base,
      weight: 1,
    },
    {
      id: 'pt-1',
      x: 0.52,
      y: 0.62,
      hxIn: -0.14,
      hyIn: 0.02,
      hxOut: 0.15,
      hyOut: -0.02,
      color: createHarmoniousAccent(base, 42, 1.25, -0.08),
      weight: 1,
    },
    {
      id: 'pt-2',
      x: 0.85,
      y: 0.26,
      hxIn: -0.14,
      hyIn: 0.22,
      color: createHarmoniousAccent(base, 148, 1.15, -0.16),
      weight: 1,
    },
  ];
}

export function resolveFillSpec(fill: WrapFillSpec | undefined, fallbackColor: string): WrapFillSpec {
  const solid = normalizeHex(fill?.solidColor ?? fallbackColor, '#F8FAFC');
  return {
    mode: fill?.mode ?? 'solid',
    solidColor: solid,
    gradientKind: fill?.gradientKind ?? 'linear',
    gradientAngle: fill?.gradientAngle ?? 135,
    gradientStops:
      fill?.gradientStops && fill.gradientStops.length >= 2
        ? fill.gradientStops
        : createDefaultGradientStops(solid),
    progressivePoints:
      fill?.progressivePoints && fill.progressivePoints.length >= 2
        ? fill.progressivePoints
        : createDefaultProgressivePoints(solid),
    progressiveSmoothness: fill?.progressiveSmoothness ?? 0.72,
  };
}

export function fillToCssBackground(fill: WrapFillSpec | undefined, fallbackColor: string): string {
  const resolved = resolveFillSpec(fill, fallbackColor);
  if (resolved.mode === 'solid') {
    return resolved.solidColor;
  }
  if (resolved.mode === 'gradient') {
    const stops = [...(resolved.gradientStops ?? [])]
      .sort((a, b) => a.offset - b.offset)
      .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
      .join(', ');
    if (resolved.gradientKind === 'radial') {
      return `radial-gradient(circle at 50% 50%, ${stops})`;
    }
    return `linear-gradient(${resolved.gradientAngle ?? 135}deg, ${stops})`;
  }
  const url = getProgressiveFillDataUrl(resolved, 96, 64);
  return url ? `url("${url}") center / cover no-repeat` : resolved.solidColor;
}

export interface SplineSamplePoint {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  weight: number;
}

export function getSegmentBezierControls(
  pts: WrapProgressivePoint[],
  segIdx: number
): { p0x: number; p0y: number; c1x: number; c1y: number; c2x: number; c2y: number; p1x: number; p1y: number } {
  const p0 = pts[segIdx];
  const p1 = pts[segIdx + 1];
  const prev = pts[Math.max(0, segIdx - 1)];
  const next = pts[Math.min(pts.length - 1, segIdx + 2)];

  // Smooth Catmull-Rom fallback if explicit Bezier handle offsets aren't set
  const defaultHxOut = (p1.x - prev.x) * 0.22;
  const defaultHyOut = (p1.y - prev.y) * 0.22;
  const defaultHxIn = -(next.x - p0.x) * 0.22;
  const defaultHyIn = -(next.y - p0.y) * 0.22;

  return {
    p0x: p0.x,
    p0y: p0.y,
    c1x: p0.x + (p0.hxOut ?? defaultHxOut),
    c1y: p0.y + (p0.hyOut ?? defaultHyOut),
    c2x: p1.x + (p1.hxIn ?? defaultHxIn),
    c2y: p1.y + (p1.hyIn ?? defaultHyIn),
    p1x: p1.x,
    p1y: p1.y,
  };
}

/** Sample smooth points + colors along the piecewise cubic Bezier spline */
export function sampleProgressiveSpline(
  rawPoints: WrapProgressivePoint[],
  samplesPerSegment = 14
): SplineSamplePoint[] {
  const pts = rawPoints.length >= 2 ? rawPoints : createDefaultProgressivePoints('#F8FAFC');
  const rgbs = pts.map((p) => hexToRgb(p.color));
  const out: SplineSamplePoint[] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const seg = getSegmentBezierControls(pts, i);
    const [r0, g0, b0] = rgbs[i];
    const [r1, g1, b1] = rgbs[i + 1];
    const w0 = pts[i].weight ?? 1;
    const w1 = pts[i + 1].weight ?? 1;

    const steps = samplesPerSegment;
    const startStep = i === 0 ? 0 : 1;
    for (let s = startStep; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      const x =
        mt2 * mt * seg.p0x +
        3 * mt2 * t * seg.c1x +
        3 * mt * t2 * seg.c2x +
        t2 * t * seg.p1x;
      const y =
        mt2 * mt * seg.p0y +
        3 * mt2 * t * seg.c1y +
        3 * mt * t2 * seg.c2y +
        t2 * t * seg.p1y;
      // Smoothstep color blend along Bezier segment
      const ct = t * t * (3 - 2 * t);
      out.push({
        x,
        y,
        r: r0 + (r1 - r0) * ct,
        g: g0 + (g1 - g0) * ct,
        b: b0 + (b1 - b0) * ct,
        weight: w0 + (w1 - w0) * ct,
      });
    }
  }
  return out;
}

const progressiveCanvasCache = new Map<string, HTMLCanvasElement>();
const progressiveDataUrlCache = new Map<string, string>();
const MAX_PROGRESSIVE_CACHE = 48;

function getProgressiveKey(fill: WrapFillSpec, w: number, h: number): string {
  const pts = (fill.progressivePoints ?? [])
    .map((p) =>
      [
        p.x.toFixed(3),
        p.y.toFixed(3),
        (p.hxIn ?? 0).toFixed(3),
        (p.hyIn ?? 0).toFixed(3),
        (p.hxOut ?? 0).toFixed(3),
        (p.hyOut ?? 0).toFixed(3),
        normalizeHex(p.color),
        (p.weight ?? 1).toFixed(2),
      ].join(',')
    )
    .join('|');
  return `${w}x${h}:${(fill.progressiveSmoothness ?? 0.72).toFixed(2)}:${pts}`;
}

export function renderProgressiveGradientToCanvas(
  canvas: HTMLCanvasElement,
  fill: WrapFillSpec
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = Math.max(8, canvas.width);
  const h = Math.max(8, canvas.height);
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const pts =
    fill.progressivePoints && fill.progressivePoints.length >= 2
      ? fill.progressivePoints
      : createDefaultProgressivePoints(fill.solidColor);
  const samples = sampleProgressiveSpline(pts, 12);
  const smoothness = Math.max(0.2, Math.min(1.8, fill.progressiveSmoothness ?? 0.72));
  // Softening epsilon scales smoothness so higher values diffuse gracefully over corners
  const eps = 0.015 + smoothness * smoothness * 0.09;

  for (let py = 0; py < h; py++) {
    const ny = (py + 0.5) / h;
    for (let px = 0; px < w; px++) {
      const nx = (px + 0.5) / w;
      let wSum = 0;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      for (let k = 0; k < samples.length; k++) {
        const sp = samples[k];
        const dx = nx - sp.x;
        const dy = ny - sp.y;
        const d2 = dx * dx + dy * dy + eps;
        // Inverse-square-plus-power IDW creates continuous, organic color washes along the Bezier spine
        const weight = sp.weight / (d2 * d2);
        wSum += weight;
        rSum += sp.r * weight;
        gSum += sp.g * weight;
        bSum += sp.b * weight;
      }
      const idx = (py * w + px) * 4;
      if (wSum > 0) {
        data[idx] = Math.min(255, Math.max(0, Math.round(rSum / wSum)));
        data[idx + 1] = Math.min(255, Math.max(0, Math.round(gSum / wSum)));
        data[idx + 2] = Math.min(255, Math.max(0, Math.round(bSum / wSum)));
      }
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function getProgressiveFillCanvas(
  fill: WrapFillSpec,
  w = 128,
  h = 128
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = getProgressiveKey(fill, w, h);
  const hit = progressiveCanvasCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  renderProgressiveGradientToCanvas(canvas, fill);

  if (progressiveCanvasCache.size >= MAX_PROGRESSIVE_CACHE) {
    const firstKey = progressiveCanvasCache.keys().next().value;
    if (firstKey !== undefined) progressiveCanvasCache.delete(firstKey);
  }
  progressiveCanvasCache.set(key, canvas);
  return canvas;
}

export function getProgressiveFillDataUrl(
  fill: WrapFillSpec,
  w = 128,
  h = 128
): string | null {
  if (typeof document === 'undefined') return null;
  const key = getProgressiveKey(fill, w, h);
  const hit = progressiveDataUrlCache.get(key);
  if (hit) return hit;

  const canvas = getProgressiveFillCanvas(fill, w, h);
  if (!canvas) return null;
  const url = canvas.toDataURL('image/png');
  if (progressiveDataUrlCache.size >= MAX_PROGRESSIVE_CACHE) {
    const firstKey = progressiveDataUrlCache.keys().next().value;
    if (firstKey !== undefined) progressiveDataUrlCache.delete(firstKey);
  }
  progressiveDataUrlCache.set(key, url);
  return url;
}

/**
 * Applies solid, linear/radial normal gradient, or progressive Bezier spline gradient
 * inside the ALREADY-DEFINED current path (after ctx.beginPath()) on the target Canvas 2D context.
 */
export function fillCurrentPathWithSpec(
  ctx: CanvasRenderingContext2D,
  fill: WrapFillSpec | undefined,
  fallbackColor: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  if (!fill && fallbackColor === 'transparent') return;
  const resolved = resolveFillSpec(fill, fallbackColor);

  if (resolved.mode === 'solid') {
    if (fallbackColor === 'transparent' && !fill) return;
    ctx.fillStyle = resolved.solidColor;
    ctx.fill();
    return;
  }

  if (resolved.mode === 'gradient') {
    const stops = [...(resolved.gradientStops ?? [])].sort((a, b) => a.offset - b.offset);
    let grad: CanvasGradient;
    if (resolved.gradientKind === 'radial') {
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const r = Math.max(1, Math.hypot(w, h) * 0.5);
      grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    } else {
      const rad = (((resolved.gradientAngle ?? 135) - 90) * Math.PI) / 180;
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const halfSpan = Math.max(1, (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) * 0.5);
      const dx = Math.cos(rad) * halfSpan;
      const dy = Math.sin(rad) * halfSpan;
      grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    }
    for (const s of stops) {
      grad.addColorStop(Math.max(0, Math.min(1, s.offset)), normalizeHex(s.color));
    }
    ctx.fillStyle = grad;
    ctx.fill();
    return;
  }

  // Progressive Bezier Spline Gradient
  const aspect = Math.max(0.25, Math.min(4, w / Math.max(1, h)));
  const texW = aspect >= 1 ? 144 : Math.max(48, Math.round(144 * aspect));
  const texH = aspect >= 1 ? Math.max(48, Math.round(144 / aspect)) : 144;
  const meshCanvas = getProgressiveFillCanvas(resolved, texW, texH);
  if (!meshCanvas) {
    ctx.fillStyle = resolved.solidColor;
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(meshCanvas, x, y, w, h);
  ctx.restore();
}
