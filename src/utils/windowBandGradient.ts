import { useEffect, useState } from 'react';

export interface WindowBandGradient {
  color1: string;
  color2: string;
}

export const WINDOW_BAND_STORAGE_KEY = 'formacad_window_band_gradient_v1';

export const DEFAULT_WINDOW_BAND_GRADIENT: WindowBandGradient = {
  color1: '#fbf8f2',
  color2: '#e4ebe0',
};

export const WINDOW_BAND_PRESETS: Array<{ label: string; color1: string; color2: string }> = [
  { label: 'Warm Parchment', color1: '#fbf8f2', color2: '#e4ebe0' },
  { label: 'Cardboard Cream', color1: '#faf4e8', color2: '#e6d8c3' },
  { label: 'Sage Studio', color1: '#f3f7f0', color2: '#d8e3d2' },
  { label: 'Mist Blue', color1: '#f4f7fb', color2: '#dce4ef' },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [Number.isFinite(r) ? r : 245, Number.isFinite(g) ? g : 240, Number.isFinite(b) ? b : 230];
  }
  if (clean.length !== 6) return [245, 240, 230];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [Number.isFinite(r) ? r : 245, Number.isFinite(g) ? g : 240, Number.isFinite(b) ? b : 230];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function rgbToRgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha})`;
}

export function loadWindowBandGradient(): WindowBandGradient {
  try {
    const raw = window.localStorage.getItem(WINDOW_BAND_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WindowBandGradient>;
      if (typeof parsed.color1 === 'string' && typeof parsed.color2 === 'string') {
        return { color1: parsed.color1, color2: parsed.color2 };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_WINDOW_BAND_GRADIENT };
}

export function saveWindowBandGradient(next: WindowBandGradient): void {
  try {
    window.localStorage.setItem(WINDOW_BAND_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function applyWindowBandGradientToDom(
  grad: WindowBandGradient,
  isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
): void {
  if (typeof document === 'undefined') return;
  let c1 = parseHexRgb(grad.color1);
  let c2 = parseHexRgb(grad.color2);

  if (isDark) {
    const luma1 = (0.299 * c1[0] + 0.587 * c1[1] + 0.114 * c1[2]) / 255;
    const luma2 = (0.299 * c2[0] + 0.587 * c2[1] + 0.114 * c2[2]) / 255;
    // Remap light parchment defaults smoothly into obsidian slate surfaces while preserving hue tint
    if (luma1 > 0.55) {
      c1 = mixRgb([22, 25, 30], c1, 0.12);
    }
    if (luma2 > 0.55) {
      c2 = mixRgb([30, 35, 42], c2, 0.14);
    }
  }

  const mid = mixRgb(c1, c2, 0.5);
  const sub1 = mixRgb(c1, c2, 0.18);
  const sub2 = mixRgb(c1, c2, 0.85);

  const luma2 = (0.299 * c2[0] + 0.587 * c2[1] + 0.114 * c2[2]) / 255;
  const deepTarget: [number, number, number] = luma2 > 0.5 ? [42, 52, 38] : [250, 247, 240];
  const deep2 = mixRgb(c2, deepTarget, luma2 > 0.5 ? 0.14 : 0.16);
  const border2 = mixRgb(c2, deepTarget, luma2 > 0.5 ? 0.34 : 0.36);
  const ink2 = luma2 > 0.54 ? '#1e201c' : '#f0ece3';

  const root = document.documentElement.style;
  root.setProperty('--fc-band-1', rgbToHex(c1[0], c1[1], c1[2]));
  root.setProperty('--fc-band-mid', rgbToHex(mid[0], mid[1], mid[2]));
  root.setProperty('--fc-band-2', rgbToHex(c2[0], c2[1], c2[2]));
  root.setProperty('--fc-band-2-deep', rgbToHex(deep2[0], deep2[1], deep2[2]));
  root.setProperty('--fc-band-2-border', rgbToHex(border2[0], border2[1], border2[2]));
  root.setProperty('--fc-band-2-ink', ink2);
  root.setProperty('--fc-band-sub-1', rgbToHex(sub1[0], sub1[1], sub1[2]));
  root.setProperty('--fc-band-sub-2', rgbToHex(sub2[0], sub2[1], sub2[2]));
  root.setProperty('--fc-band-pill-1', rgbToRgba(c1, isDark ? 0.94 : 0.96));
  root.setProperty('--fc-band-pill-mid', rgbToRgba(mid, isDark ? 0.94 : 0.95));
  root.setProperty('--fc-band-pill-2', rgbToRgba(c2, isDark ? 0.94 : 0.96));
}

export function useWindowBandGradient() {
  const [gradient, setGradientState] = useState<WindowBandGradient>(() => loadWindowBandGradient());

  useEffect(() => {
    applyWindowBandGradientToDom(gradient);
    saveWindowBandGradient(gradient);
  }, [gradient]);

  const setGradient = (next: WindowBandGradient) => {
    setGradientState(next);
  };

  const resetGradient = () => {
    setGradientState({ ...DEFAULT_WINDOW_BAND_GRADIENT });
  };

  return { gradient, setGradient, resetGradient };
}
