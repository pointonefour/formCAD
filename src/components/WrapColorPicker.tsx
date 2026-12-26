import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Pipette, Plus, Spline, Trash2, X } from 'lucide-react';
import {
  WrapFillMode,
  WrapFillSpec,
  WrapGradientStop,
  WrapProgressivePoint,
} from '../types/dieline';
import {
  createDefaultGradientStops,
  createDefaultProgressivePoints,
  createHarmoniousAccent,
  fillToCssBackground,
  getSegmentBezierControls,
  hexToRgb,
  hsvToRgb,
  normalizeHex,
  renderProgressiveGradientToCanvas,
  resolveFillSpec,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
} from '../engine/wrapFillEngine';

export interface WrapSampleColorContextValue {
  isSampling: boolean;
  hoveredHex: string | null;
  startSample: (onPick: (hex: string) => void) => void;
  cancelSample: () => void;
}

export const WrapSampleColorContext = createContext<WrapSampleColorContextValue | null>(null);

interface WrapColorPickerProps {
  label?: string;
  /** Current solid hex fallback (always kept in sync) */
  color: string;
  /** Optional rich fill spec (solid / gradient / progressive) */
  fill?: WrapFillSpec;
  /** Enable Solid / Gradient / Progressive tabs (true for Stock & Rect/Ellipse shapes) */
  allowGradients?: boolean;
  /** Quick preset swatch hex strings */
  quickSwatches?: string[];
  onChangeColor: (nextHex: string) => void;
  onChangeFill?: (nextFill: WrapFillSpec) => void;
  compact?: boolean;
}

const WHEEL_SIZE = 164;

export function WrapColorPicker({
  label,
  color,
  fill,
  allowGradients = false,
  quickSwatches,
  onChangeColor,
  onChangeFill,
  compact = false,
}: WrapColorPickerProps) {
  const [open, setOpen] = useState(false);
  const resolved = useMemo(() => resolveFillSpec(fill, color), [fill, color]);
  const mode: WrapFillMode = allowGradients ? resolved.mode : 'solid';

  const [selectedStopId, setSelectedStopId] = useState<string>(
    () => resolved.gradientStops?.[0]?.id ?? 'stop-0'
  );
  const [selectedPointId, setSelectedPointId] = useState<string>(
    () => resolved.progressivePoints?.[0]?.id ?? 'pt-0'
  );

  const stops = useMemo(
    () => resolved.gradientStops ?? createDefaultGradientStops(resolved.solidColor),
    [resolved.gradientStops, resolved.solidColor]
  );
  const activeStop = stops.find((s) => s.id === selectedStopId) ?? stops[0];

  const progPoints = useMemo(
    () => resolved.progressivePoints ?? createDefaultProgressivePoints(resolved.solidColor),
    [resolved.progressivePoints, resolved.solidColor]
  );
  const activePoint = progPoints.find((p) => p.id === selectedPointId) ?? progPoints[0];

  // Which hex color is currently being edited by the Circular Color Wheel
  const activeHex = useMemo(() => {
    if (mode === 'gradient') return normalizeHex(activeStop?.color ?? color);
    if (mode === 'progressive') return normalizeHex(activePoint?.color ?? color);
    return normalizeHex(resolved.solidColor ?? color);
  }, [mode, activeStop, activePoint, resolved.solidColor, color]);

  // Keep HSV state smoothly tracked when sliding Hue/Sat near gray/black so Hue doesn't jump to 0
  const [hsvState, setHsvState] = useState<[number, number, number]>(() => {
    const [r, g, b] = hexToRgb(activeHex);
    return rgbToHsv(r, g, b);
  });

  useEffect(() => {
    const [r, g, b] = hexToRgb(activeHex);
    const [nh, ns, nv] = rgbToHsv(r, g, b);
    setHsvState(([oh, os]) => [
      ns > 0.02 ? nh : oh,
      nv > 0.02 ? ns : os,
      nv,
    ]);
  }, [activeHex]);

  const [hexDraft, setHexDraft] = useState(activeHex);
  useEffect(() => {
    setHexDraft(activeHex);
  }, [activeHex]);

  const sampleCtx = useContext(WrapSampleColorContext);
  const [awaitingHere, setAwaitingHere] = useState(false);

  useEffect(() => {
    if (!sampleCtx?.isSampling && awaitingHere) {
      setAwaitingHere(false);
    }
  }, [sampleCtx?.isSampling, awaitingHere]);

  const latestColorHandlerRef = useRef<(hex: string) => void>(() => {});

  const commitFill = (next: WrapFillSpec) => {
    if (onChangeFill) {
      onChangeFill(next);
      return;
    }
    if (next.mode === 'solid') {
      onChangeColor(next.solidColor);
    } else if (next.mode === 'gradient' && next.gradientStops?.[0]) {
      onChangeColor(next.gradientStops[0].color);
    } else if (next.mode === 'progressive' && next.progressivePoints?.[0]) {
      onChangeColor(next.progressivePoints[0].color);
    }
  };

  const handleWheelOrSliderColor = (nextHex: string) => {
    const clean = normalizeHex(nextHex, activeHex);
    if (!allowGradients || !onChangeFill || mode === 'solid') {
      if (allowGradients && onChangeFill) {
        onChangeFill({ ...resolved, mode: 'solid', solidColor: clean });
      } else {
        onChangeColor(clean);
      }
      return;
    }
    if (mode === 'gradient') {
      const targetId = activeStop?.id ?? stops[0]?.id;
      const nextStops = stops.map((s) => (s.id === targetId ? { ...s, color: clean } : s));
      commitFill({
        ...resolved,
        mode: 'gradient',
        gradientStops: nextStops,
        solidColor: nextStops[0]?.color ?? clean,
      });
      return;
    }
    // mode === 'progressive'
    const targetId = activePoint?.id ?? progPoints[0]?.id;
    const nextPts = progPoints.map((p) => (p.id === targetId ? { ...p, color: clean } : p));
    commitFill({
      ...resolved,
      mode: 'progressive',
      progressivePoints: nextPts,
      solidColor: nextPts[0]?.color ?? clean,
    });
  };
  latestColorHandlerRef.current = handleWheelOrSliderColor;

  const hasNativeEyeDropper =
    typeof window !== 'undefined' && 'EyeDropper' in window;
  const canSampleColor = Boolean(sampleCtx || hasNativeEyeDropper);
  const isSamplingThisPicker = Boolean(sampleCtx?.isSampling && awaitingHere);

  const handleSampleClick = async () => {
    if (sampleCtx) {
      if (isSamplingThisPicker) {
        setAwaitingHere(false);
        sampleCtx.cancelSample();
        return;
      }
      setAwaitingHere(true);
      sampleCtx.startSample((pickedHex) => {
        setAwaitingHere(false);
        latestColorHandlerRef.current(pickedHex);
      });
      return;
    }

    if (hasNativeEyeDropper) {
      try {
        const EyeDropperCtor = (
          window as unknown as {
            EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> };
          }
        ).EyeDropper;
        const result = await new EyeDropperCtor().open();
        if (result?.sRGBHex) {
          latestColorHandlerRef.current(result.sRGBHex);
        }
      } catch {
        // user cancelled native eyedropper
      }
    }
  };

  const handleSetMode = (nextMode: WrapFillMode) => {
    if (!allowGradients || !onChangeFill) return;
    if (nextMode === 'solid') {
      const base =
        mode === 'gradient'
          ? stops[0]?.color ?? resolved.solidColor
          : mode === 'progressive'
            ? progPoints[0]?.color ?? resolved.solidColor
            : resolved.solidColor;
      commitFill({ ...resolved, mode: 'solid', solidColor: normalizeHex(base) });
    } else if (nextMode === 'gradient') {
      const nextStops =
        resolved.gradientStops && resolved.gradientStops.length >= 2
          ? resolved.gradientStops
          : createDefaultGradientStops(resolved.solidColor);
      setSelectedStopId(nextStops[0].id);
      commitFill({
        ...resolved,
        mode: 'gradient',
        gradientKind: resolved.gradientKind ?? 'linear',
        gradientAngle: resolved.gradientAngle ?? 135,
        gradientStops: nextStops,
      });
    } else {
      const nextPts =
        resolved.progressivePoints && resolved.progressivePoints.length >= 2
          ? resolved.progressivePoints
          : createDefaultProgressivePoints(resolved.solidColor);
      setSelectedPointId(nextPts[0].id);
      commitFill({
        ...resolved,
        mode: 'progressive',
        progressivePoints: nextPts,
        progressiveSmoothness: resolved.progressiveSmoothness ?? 0.72,
      });
    }
  };

  // --- Draw HSV Color Wheel Canvas once ---
  const wheelCanvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!open) return;
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.round(WHEEL_SIZE * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(px, px);
    const data = img.data;
    const rMax = px * 0.5;
    for (let y = 0; y < px; y++) {
      for (let x = 0; x < px; x++) {
        const dx = x - rMax + 0.5;
        const dy = y - rMax + 0.5;
        const dist = Math.hypot(dx, dy);
        const idx = (y * px + x) * 4;
        if (dist > rMax) {
          data[idx + 3] = 0;
          continue;
        }
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (angle < 0) angle += 360;
        const sat = Math.min(1, dist / rMax);
        const [r, g, b] = hsvToRgb(angle, sat, 1);
        // Smooth outer rim antialiasing (1.5px feather)
        const edgeAlpha = dist > rMax - 1.5 ? Math.max(0, (rMax - dist) / 1.5) : 1;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = Math.round(edgeAlpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [open]);

  // --- Wheel & Value Slider Pointer Interactions ---
  const wheelWrapRef = useRef<HTMLDivElement>(null);
  const valSliderRef = useRef<HTMLDivElement>(null);
  const gradientBarRef = useRef<HTMLDivElement>(null);
  const splineBoxRef = useRef<HTMLDivElement>(null);
  const splinePreviewCanvasRef = useRef<HTMLCanvasElement>(null);

  const updateFromWheelPointer = (clientX: number, clientY: number) => {
    const el = wheelWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const r = rect.width * 0.5;
    const dx = clientX - (rect.left + r);
    const dy = clientY - (rect.top + r);
    let hue = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (hue < 0) hue += 360;
    const sat = Math.min(1, Math.hypot(dx, dy) / Math.max(1, r));
    const val = hsvState[2] < 0.06 ? 0.92 : hsvState[2];
    setHsvState([hue, sat, val]);
    const [nr, ng, nb] = hsvToRgb(hue, sat, val);
    handleWheelOrSliderColor(rgbToHex(nr, ng, nb));
  };

  const updateFromValSlider = (clientX: number) => {
    const el = valSliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const val = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const [h, s] = hsvState;
    setHsvState([h, s, val]);
    const [nr, ng, nb] = hsvToRgb(h, s, val);
    handleWheelOrSliderColor(rgbToHex(nr, ng, nb));
  };

  // Update progressive preview mesh canvas whenever progressive mode points change
  useEffect(() => {
    if (!open || mode !== 'progressive') return;
    const canvas = splinePreviewCanvasRef.current;
    if (!canvas) return;
    canvas.width = 144;
    canvas.height = 96;
    renderProgressiveGradientToCanvas(canvas, {
      ...resolved,
      mode: 'progressive',
      progressivePoints: progPoints,
    });
  }, [open, mode, resolved, progPoints]);

  // Readouts
  const [rgbR, rgbG, rgbB] = useMemo(() => hexToRgb(activeHex), [activeHex]);
  const [hslH, hslS, hslL] = useMemo(() => rgbToHsl(rgbR, rgbG, rgbB), [rgbR, rgbG, rgbB]);
  const fullBrightnessHex = useMemo(() => {
    const [fr, fg, fb] = hsvToRgb(hsvState[0], hsvState[1], 1);
    return rgbToHex(fr, fg, fb);
  }, [hsvState]);

  const wheelThumbAngle = (hsvState[0] * Math.PI) / 180;
  const wheelThumbRadius = Math.max(0, Math.min(1, hsvState[1])) * (WHEEL_SIZE * 0.5);
  const wheelThumbX = WHEEL_SIZE * 0.5 + Math.cos(wheelThumbAngle) * wheelThumbRadius;
  const wheelThumbY = WHEEL_SIZE * 0.5 + Math.sin(wheelThumbAngle) * wheelThumbRadius;

  // Build SVG path for the progressive Bezier spline preview (in 0..100 coordinates)
  const splineSvgPath = useMemo(() => {
    if (progPoints.length < 2) return '';
    let d = `M ${(progPoints[0].x * 100).toFixed(2)} ${(progPoints[0].y * 100).toFixed(2)}`;
    for (let i = 0; i < progPoints.length - 1; i++) {
      const seg = getSegmentBezierControls(progPoints, i);
      d += ` C ${(seg.c1x * 100).toFixed(2)} ${(seg.c1y * 100).toFixed(2)}, ${(seg.c2x * 100).toFixed(2)} ${(seg.c2y * 100).toFixed(2)}, ${(seg.p1x * 100).toFixed(2)} ${(seg.p1y * 100).toFixed(2)}`;
    }
    return d;
  }, [progPoints]);

  const triggerPreviewCss = useMemo(
    () => fillToCssBackground(allowGradients ? resolved : undefined, activeHex),
    [allowGradients, resolved, activeHex]
  );

  const summaryLabel = useMemo(() => {
    if (!allowGradients || mode === 'solid') return activeHex;
    if (mode === 'gradient') {
      return `${resolved.gradientKind === 'radial' ? 'Radial' : 'Linear'} · ${stops.length} stops`;
    }
    return `Progressive · ${progPoints.length} pts`;
  }, [allowGradients, mode, activeHex, resolved.gradientKind, stops.length, progPoints.length]);

  const activePointIdx = Math.max(0, progPoints.findIndex((p) => p.id === activePoint?.id));

  // Pre-compute Bezier handle positions for currently selected progressive control point
  const activePointHandles = useMemo(() => {
    if (!activePoint) return null;
    const prev = progPoints[Math.max(0, activePointIdx - 1)];
    const next = progPoints[Math.min(progPoints.length - 1, activePointIdx + 1)];
    const prevPrev = progPoints[Math.max(0, activePointIdx - 2)];
    const nextNext = progPoints[Math.min(progPoints.length - 1, activePointIdx + 2)];

    const inOffX = activePoint.hxIn ?? (activePointIdx > 0 ? -(next.x - prevPrev.x) * 0.22 : -0.12);
    const inOffY = activePoint.hyIn ?? (activePointIdx > 0 ? -(next.y - prevPrev.y) * 0.22 : 0);
    const outOffX = activePoint.hxOut ?? (activePointIdx < progPoints.length - 1 ? (nextNext.x - prev.x) * 0.22 : 0.12);
    const outOffY = activePoint.hyOut ?? (activePointIdx < progPoints.length - 1 ? (nextNext.y - prev.y) * 0.22 : 0);

    return {
      hasIn: activePointIdx > 0,
      hasOut: activePointIdx < progPoints.length - 1,
      inX: Math.max(0.02, Math.min(0.98, activePoint.x + inOffX)),
      inY: Math.max(0.02, Math.min(0.98, activePoint.y + inOffY)),
      outX: Math.max(0.02, Math.min(0.98, activePoint.x + outOffX)),
      outY: Math.max(0.02, Math.min(0.98, activePoint.y + outOffY)),
    };
  }, [activePoint, activePointIdx, progPoints]);

  return (
    <div className="space-y-2">
      {label && (
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#4d453a] dark:text-[#f2f0ec]">{label}</span>
          {allowGradients && mode !== 'solid' && (
            <span className="text-[10px] font-mono text-[#6b6152] dark:text-[#d8d4cc] uppercase">
              {mode}
            </span>
          )}
        </div>
      )}

      {/* Compact Dropdown Trigger Row (matches reference top #hex dropdown bar) */}
      <div
        className={`flex items-center gap-2 rounded-lg border bg-white dark:bg-[#1f2226] transition-colors ${
          open ? 'border-[#5d4d38] dark:border-[#c99a5b] ring-2 ring-[#5d4d38]/15' : 'border-[#c4b8a1]/55 dark:border-[#3f4550] hover:border-[#8e7f68] dark:hover:border-[#626b7a]'
        } ${compact ? 'h-8 px-2' : 'h-9 px-2.5'}`}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title="Open color wheel picker"
          className="w-5 h-5 rounded border border-black/15 dark:border-white/20 shrink-0 cursor-pointer shadow-2xs"
          style={{ background: triggerPreviewCss }}
        />

        {mode === 'solid' ? (
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => {
              const v = e.target.value;
              setHexDraft(v);
              if (/^#?[0-9a-fA-F]{6}$/.test(v.trim())) {
                handleWheelOrSliderColor(v);
              }
            }}
            onBlur={() => {
              const clean = normalizeHex(hexDraft, activeHex);
              setHexDraft(clean);
              if (clean !== activeHex) handleWheelOrSliderColor(clean);
            }}
            aria-label="Hex color code"
            className="flex-1 min-w-0 bg-transparent text-xs font-mono text-[#252019] dark:text-white focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex-1 min-w-0 text-left text-xs font-mono text-[#252019] dark:text-white truncate cursor-pointer"
          >
            {summaryLabel}
          </button>
        )}

        {canSampleColor && (
          <button
            type="button"
            onClick={handleSampleClick}
            title={isSamplingThisPicker ? 'Cancel color sampling' : 'Sample color from wrap sheet'}
            aria-label={isSamplingThisPicker ? 'Cancel color sampling' : 'Sample color from wrap sheet'}
            className={`w-6 h-6 inline-flex items-center justify-center rounded cursor-pointer shrink-0 transition-colors ${
              isSamplingThisPicker
                ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-white ring-2 ring-[#5d4d38]/30'
                : 'hover:bg-[#f3eee3] dark:hover:bg-[#262b33] text-[#544c40] dark:text-[#f0ede6]'
            }`}
          >
            {isSamplingThisPicker ? (
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Pipette className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Collapse color picker' : 'Expand color picker'}
          className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-[#f3eee3] dark:hover:bg-[#262b33] text-[#544c40] dark:text-[#f0ede6] cursor-pointer shrink-0"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Expanded Color Wheel + Gradient / Progressive Bezier Card */}
      {open && (
        <div className="rounded-2xl bg-white dark:bg-[#1f2226] border border-[#d1c6b2] shadow-[0_16px_38px_-14px_rgba(37,32,25,0.26)] p-3.5 space-y-3.5">
          {/* Fill Mode Selector (Solid / Normal Gradient / Progressive Bezier Spline) */}
          {allowGradients && onChangeFill && (
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f3eee3] dark:bg-[#141619] border border-[#d6ccb8] dark:border-[#323842]">
              {(
                [
                  { id: 'solid', label: 'Solid' },
                  { id: 'gradient', label: 'Gradient' },
                  { id: 'progressive', label: 'Progressive' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSetMode(tab.id)}
                  className={`py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                    mode === tab.id
                      ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                      : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Normal Gradient Editor */}
          {allowGradients && mode === 'gradient' && (
            <div className="space-y-2.5 pb-2.5 border-b border-[#ebe4d5] dark:border-[#2d3138]">
              <div className="flex items-center gap-1.5">
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#f3eee3] dark:bg-[#141619] rounded-lg border border-[#d6ccb8] dark:border-[#323842] flex-1">
                  {(['linear', 'radial'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => commitFill({ ...resolved, mode: 'gradient', gradientKind: k })}
                      className={`py-1 text-[11px] font-medium capitalize rounded-md cursor-pointer ${
                        (resolved.gradientKind ?? 'linear') === k
                          ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                          : 'text-[#6b6152] dark:text-[#d8d4cc]'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                {(resolved.gradientKind ?? 'linear') === 'linear' && (
                  <label className="flex items-center gap-1.5 text-[11px] font-mono text-[#4d453a] dark:text-[#f2f0ec] bg-[#f3eee3] dark:bg-[#141619] px-2 py-1 rounded-lg border border-[#d6ccb8] dark:border-[#323842]">
                    <span>Angle</span>
                    <input
                      type="number"
                      min={0}
                      max={360}
                      step={15}
                      value={resolved.gradientAngle ?? 135}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) {
                          commitFill({ ...resolved, mode: 'gradient', gradientAngle: v });
                        }
                      }}
                      className="w-11 bg-transparent text-right focus:outline-none tabular-nums"
                    />
                    <span>°</span>
                  </label>
                )}
              </div>

              {/* Multi-Stop Track */}
              <div>
                <div className="flex items-center justify-between text-[10px] text-[#6b6152] dark:text-[#d8d4cc] mb-1">
                  <span>Color Stops (click dot to edit)</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const nextId = `stop-${Date.now()}`;
                        const nextStops: WrapGradientStop[] = [
                          ...stops,
                          {
                            id: nextId,
                            offset: 0.5,
                            color: createHarmoniousAccent(activeHex, 45, 1.1, 0),
                          },
                        ];
                        setSelectedStopId(nextId);
                        commitFill({ ...resolved, mode: 'gradient', gradientStops: nextStops });
                      }}
                      className="inline-flex items-center gap-0.5 font-semibold text-[#5d4d38] dark:text-[#f0c78c] hover:text-[#252019] dark:hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Stop</span>
                    </button>
                    {stops.length > 2 && activeStop && (
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = stops.filter((s) => s.id !== activeStop.id);
                          setSelectedStopId(remaining[0].id);
                          commitFill({
                            ...resolved,
                            mode: 'gradient',
                            gradientStops: remaining,
                          });
                        }}
                        aria-label="Remove selected stop"
                        className="text-[#b91c1c] dark:text-[#ff9c9c] hover:text-[#7f1d1d] dark:hover:text-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  ref={gradientBarRef}
                  className="relative h-6 rounded-lg border border-black/15 dark:border-white/20 touch-none select-none cursor-pointer"
                  style={{
                    background: `linear-gradient(90deg, ${[...stops]
                      .sort((a, b) => a.offset - b.offset)
                      .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
                      .join(', ')})`,
                  }}
                >
                  {stops.map((st) => {
                    const selected = st.id === activeStop?.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedStopId(st.id);
                          const target = e.currentTarget;
                          target.setPointerCapture(e.pointerId);
                          const onMove = (ev: PointerEvent) => {
                            const bar = gradientBarRef.current;
                            if (!bar) return;
                            const rect = bar.getBoundingClientRect();
                            const off = Math.max(
                              0,
                              Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width))
                            );
                            const nextStops = stops.map((item) =>
                              item.id === st.id
                                ? { ...item, offset: Number(off.toFixed(2)) }
                                : item
                            );
                            commitFill({
                              ...resolved,
                              mode: 'gradient',
                              gradientStops: nextStops,
                            });
                          };
                          const onUp = () => {
                            window.removeEventListener('pointermove', onMove);
                            window.removeEventListener('pointerup', onUp);
                          };
                          window.addEventListener('pointermove', onMove);
                          window.addEventListener('pointerup', onUp);
                        }}
                        aria-label={`Gradient stop ${Math.round(st.offset * 100)}%`}
                        style={{
                          left: `${st.offset * 100}%`,
                          backgroundColor: st.color,
                        }}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white shadow cursor-grab active:cursor-grabbing ${
                          selected ? 'ring-2 ring-[#252019] scale-115 z-10' : 'ring-1 ring-black/40'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Progressive Bezier Spline Gradient Editor */}
          {allowGradients && mode === 'progressive' && (
            <div className="space-y-2.5 pb-2.5 border-b border-[#ebe4d5] dark:border-[#2d3138]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#574e41] dark:text-[#ece8e0]">
                  <Spline className="w-3 h-3 text-[#5d4d38] dark:text-[#f0c78c]" aria-hidden="true" />
                  <span>Bézier Spline Control Points</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextId = `pt-${Date.now()}`;
                      const last = progPoints[progPoints.length - 1];
                      const nextPt: WrapProgressivePoint = {
                        id: nextId,
                        x: Math.max(0.12, Math.min(0.88, last ? 1 - last.x * 0.45 : 0.68)),
                        y: Math.max(0.14, Math.min(0.86, last ? 1 - last.y * 0.5 : 0.72)),
                        color: createHarmoniousAccent(activeHex, 58, 1.15, -0.04),
                        weight: 1,
                      };
                      const nextPts = [...progPoints, nextPt];
                      setSelectedPointId(nextId);
                      commitFill({
                        ...resolved,
                        mode: 'progressive',
                        progressivePoints: nextPts,
                      });
                    }}
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#5d4d38] dark:text-[#f0c78c] hover:text-[#252019] dark:hover:text-white cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Point</span>
                  </button>
                  {progPoints.length > 2 && activePoint && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextPts = progPoints.filter((p) => p.id !== activePoint.id);
                        setSelectedPointId(nextPts[0].id);
                        commitFill({
                          ...resolved,
                          mode: 'progressive',
                          progressivePoints: nextPts,
                        });
                      }}
                      aria-label="Delete selected spline point"
                      className="text-[#b91c1c] dark:text-[#ff9c9c] hover:text-[#7f1d1d] dark:hover:text-red-200 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 2D Interactive Bezier Spline Gradient Surface */}
              <div
                ref={splineBoxRef}
                className="relative w-full h-36 rounded-xl border border-[#c4b8a1]/60 overflow-hidden touch-none select-none shadow-inner"
              >
                <canvas
                  ref={splinePreviewCanvasRef}
                  className="w-full h-full block pointer-events-none"
                />

                {/* Smooth Cubic Bezier Spline & Tangent Handles */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <path
                    d={splineSvgPath}
                    fill="none"
                    stroke="rgba(255,255,255,0.85)"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={splineSvgPath}
                    fill="none"
                    stroke="rgba(24,24,27,0.85)"
                    strokeWidth={1.25}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  {activePoint && activePointHandles?.hasIn && (
                    <line
                      x1={activePoint.x * 100}
                      y1={activePoint.y * 100}
                      x2={activePointHandles.inX * 100}
                      y2={activePointHandles.inY * 100}
                      stroke="rgba(255,255,255,0.9)"
                      strokeWidth={1}
                      strokeDasharray="2 2"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {activePoint && activePointHandles?.hasOut && (
                    <line
                      x1={activePoint.x * 100}
                      y1={activePoint.y * 100}
                      x2={activePointHandles.outX * 100}
                      y2={activePointHandles.outY * 100}
                      stroke="rgba(255,255,255,0.9)"
                      strokeWidth={1}
                      strokeDasharray="2 2"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>

                {/* Draggable Incoming / Outgoing Bezier Curve Handles for Selected Point */}
                {activePoint && activePointHandles?.hasIn && (
                  <button
                    type="button"
                    aria-label="Adjust incoming Bezier curve handle"
                    title="Drag to curve incoming Bezier tangent"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const startEl = e.currentTarget;
                      startEl.setPointerCapture(e.pointerId);
                      const onMove = (ev: PointerEvent) => {
                        const box = splineBoxRef.current;
                        if (!box) return;
                        const rect = box.getBoundingClientRect();
                        const nx = Math.max(0.02, Math.min(0.98, (ev.clientX - rect.left) / rect.width));
                        const ny = Math.max(0.02, Math.min(0.98, (ev.clientY - rect.top) / rect.height));
                        const nextPts = progPoints.map((pt) =>
                          pt.id === activePoint.id
                            ? { ...pt, hxIn: nx - pt.x, hyIn: ny - pt.y }
                            : pt
                        );
                        commitFill({
                          ...resolved,
                          mode: 'progressive',
                          progressivePoints: nextPts,
                        });
                      };
                      const onUp = () => {
                        window.removeEventListener('pointermove', onMove);
                        window.removeEventListener('pointerup', onUp);
                      };
                      window.addEventListener('pointermove', onMove);
                      window.addEventListener('pointerup', onUp);
                    }}
                    style={{
                      left: `${activePointHandles.inX * 100}%`,
                      top: `${activePointHandles.inY * 100}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-white dark:bg-[#1f2226] border border-[#252019] dark:border-white shadow cursor-grab active:cursor-grabbing z-10"
                  />
                )}

                {activePoint && activePointHandles?.hasOut && (
                  <button
                    type="button"
                    aria-label="Adjust outgoing Bezier curve handle"
                    title="Drag to curve outgoing Bezier tangent"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const startEl = e.currentTarget;
                      startEl.setPointerCapture(e.pointerId);
                      const onMove = (ev: PointerEvent) => {
                        const box = splineBoxRef.current;
                        if (!box) return;
                        const rect = box.getBoundingClientRect();
                        const nx = Math.max(0.02, Math.min(0.98, (ev.clientX - rect.left) / rect.width));
                        const ny = Math.max(0.02, Math.min(0.98, (ev.clientY - rect.top) / rect.height));
                        const nextPts = progPoints.map((pt) =>
                          pt.id === activePoint.id
                            ? { ...pt, hxOut: nx - pt.x, hyOut: ny - pt.y }
                            : pt
                        );
                        commitFill({
                          ...resolved,
                          mode: 'progressive',
                          progressivePoints: nextPts,
                        });
                      };
                      const onUp = () => {
                        window.removeEventListener('pointermove', onMove);
                        window.removeEventListener('pointerup', onUp);
                      };
                      window.addEventListener('pointermove', onMove);
                      window.addEventListener('pointerup', onUp);
                    }}
                    style={{
                      left: `${activePointHandles.outX * 100}%`,
                      top: `${activePointHandles.outY * 100}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-white dark:bg-[#1f2226] border border-[#252019] dark:border-white shadow cursor-grab active:cursor-grabbing z-10"
                  />
                )}

                {/* Draggable Colored Spline Control Points */}
                {progPoints.map((pt, idx) => {
                  const selected = pt.id === activePoint?.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedPointId(pt.id);
                        const startEl = e.currentTarget;
                        startEl.setPointerCapture(e.pointerId);
                        const onMove = (ev: PointerEvent) => {
                          const box = splineBoxRef.current;
                          if (!box) return;
                          const rect = box.getBoundingClientRect();
                          const nx = Math.max(0.03, Math.min(0.97, (ev.clientX - rect.left) / rect.width));
                          const ny = Math.max(0.04, Math.min(0.96, (ev.clientY - rect.top) / rect.height));
                          const nextPts = progPoints.map((item) =>
                            item.id === pt.id
                              ? { ...item, x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) }
                              : item
                          );
                          commitFill({
                            ...resolved,
                            mode: 'progressive',
                            progressivePoints: nextPts,
                          });
                        };
                        const onUp = () => {
                          window.removeEventListener('pointermove', onMove);
                          window.removeEventListener('pointerup', onUp);
                        };
                        window.addEventListener('pointermove', onMove);
                        window.addEventListener('pointerup', onUp);
                      }}
                      title={`Control point ${idx + 1}: drag to position, pick color below`}
                      aria-label={`Spline control point ${idx + 1}`}
                      style={{
                        left: `${pt.x * 100}%`,
                        top: `${pt.y * 100}%`,
                        backgroundColor: pt.color,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center shadow-md cursor-grab active:cursor-grabbing z-20 ${
                        selected ? 'ring-2 ring-[#252019] scale-115' : 'ring-1 ring-black/45'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Spline Point Readout & Diffusion Softness */}
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#574e41] dark:text-[#ece8e0]">
                <span className="font-mono">
                  Pt {activePointIdx + 1} · {Math.round((activePoint?.x ?? 0.5) * 100)}%,{' '}
                  {Math.round((activePoint?.y ?? 0.5) * 100)}%
                </span>
                <label className="flex items-center gap-1.5 flex-1 max-w-[140px]">
                  <span className="shrink-0">Blend</span>
                  <input
                    type="range"
                    min={0.25}
                    max={1.4}
                    step={0.05}
                    value={resolved.progressiveSmoothness ?? 0.72}
                    onChange={(e) =>
                      commitFill({
                        ...resolved,
                        mode: 'progressive',
                        progressiveSmoothness: parseFloat(e.target.value),
                      })
                    }
                    className="flex-1 accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Circular Color Wheel (matches reference image_da760700.png) */}
          <div className="flex flex-col items-center gap-3">
            <div
              ref={wheelWrapRef}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                updateFromWheelPointer(e.clientX, e.clientY);
                const onMove = (ev: PointerEvent) => updateFromWheelPointer(ev.clientX, ev.clientY);
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
              style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}
              className="relative rounded-full ring-1 ring-[#cfc4ae] shadow-xs touch-none select-none cursor-crosshair"
            >
              <canvas
                ref={wheelCanvasRef}
                style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}
                className="block rounded-full pointer-events-none"
              />
              {/* Wheel Picker Thumb */}
              <span
                aria-hidden="true"
                style={{
                  left: wheelThumbX,
                  top: wheelThumbY,
                  backgroundColor: activeHex,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white ring-1 ring-black/75 shadow pointer-events-none"
              />
            </div>

            {/* Horizontal Value / Brightness Bar */}
            <div
              ref={valSliderRef}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                updateFromValSlider(e.clientX);
                const onMove = (ev: PointerEvent) => updateFromValSlider(ev.clientX);
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
              style={{
                background: `linear-gradient(90deg, #000000 0%, ${fullBrightnessHex} 100%)`,
              }}
              className="relative w-full h-3.5 rounded-full border border-black/15 dark:border-white/20 touch-none select-none cursor-pointer"
            >
              <span
                aria-hidden="true"
                style={{
                  left: `${Math.max(0, Math.min(1, hsvState[2])) * 100}%`,
                  backgroundColor: activeHex,
                }}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white ring-1 ring-black/75 shadow pointer-events-none"
              />
            </div>
          </div>

          {/* Selected Color Readouts (hex / rgb / hsl matching reference) */}
          <div className="space-y-1 text-[11px] text-[#252019] dark:text-white pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-xs">
                {mode === 'gradient'
                  ? 'Selected Stop Color:'
                  : mode === 'progressive'
                    ? `Point ${activePointIdx + 1} Color:`
                    : 'Selected Color:'}
              </div>
              {canSampleColor && (
                <button
                  type="button"
                  onClick={handleSampleClick}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    isSamplingThisPicker
                      ? 'bg-[#5d4d38] dark:bg-[#8a6534] border-[#493c2b] text-white'
                      : 'bg-[#f3eee3] dark:bg-[#141619] border-[#d6ccb8] dark:border-[#323842] text-[#3d352a] dark:text-white hover:bg-[#e7dfd0] dark:hover:bg-[#2e343d]'
                  }`}
                >
                  {isSamplingThisPicker ? (
                    <>
                      <X className="w-3 h-3" aria-hidden="true" />
                      <span>Cancel</span>
                    </>
                  ) : (
                    <>
                      <Pipette className="w-3 h-3" aria-hidden="true" />
                      <span>Sample</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <div className="font-mono text-[#544c40] dark:text-[#f0ede6] space-y-0.5 tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="text-[#736858] dark:text-[#d4d0c8]">hex:</span>
                <input
                  type="text"
                  value={hexDraft}
                  onChange={(e) => {
                    const v = e.target.value;
                    setHexDraft(v);
                    if (/^#?[0-9a-fA-F]{6}$/.test(v.trim())) {
                      handleWheelOrSliderColor(v);
                    }
                  }}
                  onBlur={() => {
                    const clean = normalizeHex(hexDraft, activeHex);
                    setHexDraft(clean);
                    if (clean !== activeHex) handleWheelOrSliderColor(clean);
                  }}
                  className="bg-[#f3eee3] dark:bg-[#141619] px-1.5 py-0.5 rounded text-[#252019] dark:text-white w-20 focus:outline-none focus:ring-1 focus:ring-[#5d4d38]"
                />
              </div>
              <div>
                <span className="text-[#736858] dark:text-[#d4d0c8]">rgb:</span> rgb({rgbR}, {rgbG}, {rgbB})
              </div>
              <div>
                <span className="text-[#736858] dark:text-[#d4d0c8]">hsl:</span> hsl({hslH}, {hslS}%, {hslL}%)
              </div>
            </div>
          </div>

          {quickSwatches && quickSwatches.length > 0 && (
            <div className="pt-2 border-t border-[#ebe4d5] dark:border-[#2d3138] flex items-center gap-1.5 flex-wrap">
              {quickSwatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => handleWheelOrSliderColor(hex)}
                  aria-label={`Use swatch ${hex}`}
                  className={`w-5 h-5 rounded-md border cursor-pointer transition-transform ${
                    activeHex.toLowerCase() === hex.toLowerCase()
                      ? 'border-[#252019] dark:border-white ring-2 ring-[#5d4d38]/30 scale-105'
                      : 'border-[#c4b8a1]/50 dark:border-[#3f4550] hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
