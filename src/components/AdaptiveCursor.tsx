import { useEffect, useRef } from 'react';

type CursorKind =
  | 'arrow'
  | 'pointer'
  | 'crosshair'
  | 'move'
  | 'ew-resize'
  | 'ns-resize'
  | 'nwse-resize'
  | 'grab'
  | 'grabbing'
  | 'text';

const RGBA_RE = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i;
const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function parseColor(raw: string | null | undefined): [number, number, number, number] | null {
  if (!raw || raw === 'transparent' || raw === 'none') return null;
  const rgba = RGBA_RE.exec(raw);
  if (rgba) {
    const a = rgba[4] !== undefined ? parseFloat(rgba[4]) : 1;
    if (!Number.isFinite(a) || a < 0.08) return null;
    return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), a];
  }
  const hex = HEX_RE.exec(raw.trim());
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return [
        parseInt(h[0] + h[0], 16),
        parseInt(h[1] + h[1], 16),
        parseInt(h[2] + h[2], 16),
        1,
      ];
    }
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      1,
    ];
  }
  return null;
}

function sampleEffectiveBg(x: number, y: number, skipEl: HTMLElement | null): [number, number, number] {
  const els = document.elementsFromPoint(x, y);
  for (const el of els) {
    if (skipEl && (el === skipEl || skipEl.contains(el))) continue;
    const tag = el.tagName.toLowerCase();
    const cs = window.getComputedStyle(el);

    // SVG strokes/fills right beneath the pointer take priority when non-transparent
    if (
      tag === 'line' ||
      tag === 'path' ||
      tag === 'polyline' ||
      tag === 'polygon' ||
      tag === 'circle' ||
      tag === 'ellipse' ||
      tag === 'rect' ||
      tag === 'text'
    ) {
      const fill = parseColor(cs.fill);
      if (fill && fill[3] >= 0.45) return [fill[0], fill[1], fill[2]];
      const stroke = parseColor(cs.stroke);
      if (stroke && stroke[3] >= 0.45 && tag !== 'rect') return [stroke[0], stroke[1], stroke[2]];
      continue;
    }

    const bg = parseColor(cs.backgroundColor);
    if (bg && bg[3] >= 0.4) {
      return [bg[0], bg[1], bg[2]];
    }
  }
  // Fallback to active canvas tone
  return document.documentElement.classList.contains('dark') ? [17, 18, 20] : [243, 238, 227];
}

function pickCursorColors(r: number, g: number, b: number): { fg: string; halo: string } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  // Grey / neutral surfaces: noticeably vivid red cursor
  if (chroma < 30 && luma >= 42 && luma <= 212) {
    return { fg: '#ef4444', halo: '#ffffff' };
  }

  // True RGB inversion
  const ir = Math.round(255 - r);
  const ig = Math.round(255 - g);
  const ib = Math.round(255 - b);

  // If inverted color still lands close to the background (e.g. muted taupe / slate grey), snap to vivid red
  const dist = Math.hypot(ir - r, ig - g, ib - b);
  if (dist < 135) {
    return { fg: '#ef4444', halo: luma > 130 ? '#18181b' : '#ffffff' };
  }

  const invLuma = 0.2126 * ir + 0.7152 * ig + 0.0722 * ib;
  return {
    fg: `rgb(${ir}, ${ig}, ${ib})`,
    halo: invLuma > 130 ? 'rgba(20, 18, 15, 0.85)' : 'rgba(255, 255, 255, 0.9)',
  };
}

function detectCursorKind(target: EventTarget | null): CursorKind {
  if (!(target instanceof Element)) return 'arrow';
  const explicit = target.closest('[data-cursor]')?.getAttribute('data-cursor');
  if (
    explicit === 'arrow' ||
    explicit === 'pointer' ||
    explicit === 'crosshair' ||
    explicit === 'move' ||
    explicit === 'ew-resize' ||
    explicit === 'ns-resize' ||
    explicit === 'nwse-resize' ||
    explicit === 'grab' ||
    explicit === 'grabbing' ||
    explicit === 'text'
  ) {
    return explicit;
  }

  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea') {
    const type = (target as HTMLInputElement).type;
    if (type !== 'range' && type !== 'checkbox' && type !== 'radio' && type !== 'color') {
      return 'text';
    }
  }
  if (target.closest('button, a, select, summary, [role="button"], input[type="range"], input[type="checkbox"]')) {
    return 'pointer';
  }
  if (target.closest('.fc-cursor-crosshair')) return 'crosshair';
  if (target.closest('.fc-cursor-grabbing')) return 'grabbing';
  if (target.closest('.fc-cursor-grab')) return 'grab';
  return 'arrow';
}

const HOTSPOT: Record<CursorKind, [number, number]> = {
  arrow: [3, 2],
  pointer: [6, 2],
  crosshair: [12, 12],
  move: [12, 12],
  'ew-resize': [12, 12],
  'ns-resize': [12, 12],
  'nwse-resize': [12, 12],
  grab: [12, 12],
  grabbing: [12, 12],
  text: [12, 12],
};

function renderCursorMarkup(kind: CursorKind, fg: string, halo: string): string {
  switch (kind) {
    case 'crosshair':
      return `<path d="M12 2v7M12 15v7M2 12h7M15 12h7" stroke="${halo}" stroke-width="3.6" stroke-linecap="round"/><path d="M12 2v7M12 15v7M2 12h7M15 12h7" stroke="${fg}" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.1" fill="${fg}" stroke="${halo}" stroke-width="1"/>`;
    case 'ew-resize':
      return `<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" fill="none" stroke="${halo}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'ns-resize':
      return `<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" fill="none" stroke="${halo}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'nwse-resize':
      return `<path d="M5 5l14 14M10 5H5v5M14 19h5v-5" fill="none" stroke="${halo}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 5l14 14M10 5H5v5M14 19h5v-5" fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'move':
      return `<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" fill="none" stroke="${halo}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'text':
      return `<path d="M8 4h8M8 20h8M12 4v16" fill="none" stroke="${halo}" stroke-width="3.6" stroke-linecap="round"/><path d="M8 4h8M8 20h8M12 4v16" fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round"/>`;
    case 'grab':
      return `<circle cx="12" cy="12" r="6" fill="none" stroke="${halo}" stroke-width="3.5"/><circle cx="12" cy="12" r="6" fill="none" stroke="${fg}" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="${fg}"/>`;
    case 'grabbing':
      return `<circle cx="12" cy="12" r="5" fill="${fg}" stroke="${halo}" stroke-width="2"/>`;
    case 'pointer':
      return `<path d="M6 2l13 10.5-5.8.8 3.2 6.8-2.6 1.2-3.2-6.8-4.6 4.2z" fill="${fg}" stroke="${halo}" stroke-width="1.7" stroke-linejoin="round"/>`;
    case 'arrow':
    default:
      return `<path d="M3 2l13.5 11.2-5.9.9 3 6.3-2.5 1.2-3-6.3L3 19.8z" fill="${fg}" stroke="${halo}" stroke-width="1.6" stroke-linejoin="round"/>`;
  }
}

export function AdaptiveCursor({ enabled = true }: { enabled?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('fc-adaptive-cursor-active');
      return;
    }
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const el = rootRef.current;
    const svg = svgRef.current;
    if (!el || !svg) return;

    document.documentElement.classList.add('fc-adaptive-cursor-active');

    let rafId = 0;
    let lastX = -100;
    let lastY = -100;
    let lastTarget: EventTarget | null = null;
    let lastKey = '';
    let isPressed = false;
    let isVisible = false;

    const update = () => {
      rafId = 0;
      if (!isVisible) return;
      const [r, g, b] = sampleEffectiveBg(lastX, lastY, el);
      const { fg, halo } = pickCursorColors(r, g, b);
      let kind = detectCursorKind(lastTarget);
      if (isPressed && kind === 'grab') kind = 'grabbing';

      const [hx, hy] = HOTSPOT[kind];
      el.style.transform = `translate3d(${lastX - hx}px, ${lastY - hy}px, 0)`;

      const key = `${kind}|${fg}|${halo}`;
      if (key !== lastKey) {
        lastKey = key;
        svg.innerHTML = renderCursorMarkup(kind, fg, halo);
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      lastX = e.clientX;
      lastY = e.clientY;
      lastTarget = e.target;
      if (!isVisible) {
        isVisible = true;
        el.style.opacity = '1';
      }
      schedule();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      isPressed = true;
      lastTarget = e.target;
      schedule();
    };

    const onUp = () => {
      isPressed = false;
      schedule();
    };

    const onLeave = () => {
      isVisible = false;
      el.style.opacity = '0';
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('fc-adaptive-cursor-active');
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="fixed top-0 left-0 pointer-events-none z-[99999] will-change-transform"
      style={{ opacity: 0, width: 24, height: 24 }}
    >
      <svg ref={svgRef} width={24} height={24} viewBox="0 0 24 24" className="block overflow-visible" />
    </div>
  );
}
