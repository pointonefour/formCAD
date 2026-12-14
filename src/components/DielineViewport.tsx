import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, Grid, Moon, Sun, Info } from 'lucide-react';
import {
  BoxParams,
  CadDimension,
  GeneratedDieline,
  LayerName,
  WrapDesignMap,
} from '../types/dieline';
import { formatDim } from '../engine/presets';
import { createDefaultWrapDesigns, hasCustomWrapDesign } from '../engine/wrapUvEngine';

interface DielineViewportProps {
  dieline: GeneratedDieline;
  params: BoxParams;
  visibleLayers: Set<LayerName>;
  onToggleLayer: (layer: LayerName) => void;
  wrapDesigns?: WrapDesignMap;
}

const LAYER_META: Array<{ id: LayerName; label: string; colorClass: string; strokeLight: string; strokeDark: string }> = [
  { id: 'CUT', label: 'Cut', colorClass: 'bg-red-600', strokeLight: '#DC2626', strokeDark: '#F87171' },
  { id: 'CREASE', label: 'Crease', colorClass: 'bg-blue-600', strokeLight: '#2563EB', strokeDark: '#60A5FA' },
  { id: 'V_GROOVE', label: 'V-Groove', colorClass: 'bg-cyan-600', strokeLight: '#0891B2', strokeDark: '#22D3EE' },
  { id: 'WRAP_CUT', label: 'Wrap', colorClass: 'bg-amber-600', strokeLight: '#D97706', strokeDark: '#FBBF24' },
  { id: 'ADVERT_ZONE', label: 'Advert Zone', colorClass: 'bg-emerald-600', strokeLight: '#16A34A', strokeDark: '#4ADE80' },
  { id: 'BLEED', label: 'Bleed', colorClass: 'bg-pink-600', strokeLight: '#DB2777', strokeDark: '#F472B6' },
  { id: 'DIMENSIONS', label: 'Dims', colorClass: 'bg-slate-600', strokeLight: '#475569', strokeDark: '#94A3B8' },
  { id: 'TITLE_BLOCK', label: 'Title Block', colorClass: 'bg-slate-900', strokeLight: '#0F172A', strokeDark: '#CBD5E1' },
];

export function DielineViewport({
  dieline,
  params,
  visibleLayers,
  onToggleLayer,
  wrapDesigns,
}: DielineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [darkCanvas, setDarkCanvas] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showCrossSection, setShowCrossSection] = useState(true);
  const cursorXRef = useRef<HTMLSpanElement>(null);
  const cursorYRef = useRef<HTMLSpanElement>(null);
  const defaultWrapDesigns = useMemo(() => createDefaultWrapDesigns(), []);

  const activeBounds = visibleLayers.has('TITLE_BLOCK') ? dieline.sheetBounds : dieline.bounds;

  // ViewBox camera state in CAD mm coordinates
  const [viewBox, setViewBox] = useState<{ x: number; y: number; w: number; h: number }>({
    x: activeBounds.minX - 20,
    y: activeBounds.minY - 20,
    w: activeBounds.width + 40,
    h: activeBounds.height + 40,
  });

  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; vbX: number; vbY: number } | null>(null);

  const fitToViewport = () => {
    const el = containerRef.current;
    const cw = el?.clientWidth || 1000;
    const ch = el?.clientHeight || 700;
    const pad = 24;
    const targetW = activeBounds.width + pad * 2;
    const targetH = activeBounds.height + pad * 2;
    const aspectCanvas = cw / ch;
    const aspectDrawing = targetW / targetH;

    let finalW = targetW;
    let finalH = targetH;
    if (aspectCanvas > aspectDrawing) {
      finalW = targetH * aspectCanvas;
    } else {
      finalH = targetW / aspectCanvas;
    }

    const cx = activeBounds.minX + activeBounds.width / 2;
    const cy = activeBounds.minY + activeBounds.height / 2;
    setViewBox({
      x: cx - finalW / 2,
      y: cy - finalH / 2,
      w: finalW,
      h: finalH,
    });
  };

  // Refit whenever style or sheet dimensions change significantly
  useEffect(() => {
    fitToViewport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    params.style,
    params.length,
    params.width,
    params.height,
    params.includeWrap,
    visibleLayers.has('TITLE_BLOCK'),
    dieline.components.length,
  ]);

  const zoomBy = (factor: number, anchorX?: number, anchorY?: number) => {
    setViewBox((prev) => {
      const nextW = Math.min(8000, Math.max(40, prev.w * factor));
      const nextH = (nextW / prev.w) * prev.h;
      const ax = anchorX ?? prev.x + prev.w / 2;
      const ay = anchorY ?? prev.y + prev.h / 2;
      const rx = (ax - prev.x) / prev.w;
      const ry = (ay - prev.y) / prev.h;
      return {
        x: ax - rx * nextW,
        y: ay - ry * nextH,
        w: nextW,
        h: nextH,
      };
    });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const worldX = viewBox.x + relX * viewBox.w;
    const worldY = viewBox.y + relY * viewBox.h;
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    zoomBy(factor, worldX, worldY);
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      vbX: viewBox.x,
      vbY: viewBox.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const cx = viewBox.x + relX * viewBox.w - activeBounds.minX;
    const cy = viewBox.y + relY * viewBox.h - activeBounds.minY;
    if (cursorXRef.current) cursorXRef.current.textContent = formatDim(cx, params.unit, 1);
    if (cursorYRef.current) cursorYRef.current.textContent = formatDim(cy, params.unit, 1);

    if (isPanning && panStartRef.current) {
      const start = panStartRef.current;
      const dxPx = e.clientX - start.clientX;
      const dyPx = e.clientY - start.clientY;
      const dxWorld = (dxPx / rect.width) * viewBox.w;
      const dyWorld = (dyPx / rect.height) * viewBox.h;
      setViewBox((prev) => ({
        ...prev,
        x: start.vbX - dxWorld,
        y: start.vbY - dyWorld,
      }));
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  // Scale-invariant stroke width for crisp screen rendering regardless of zoom
  const baseStroke = useMemo(() => Math.max(0.35, viewBox.w * 0.0014), [viewBox.w]);

  const zoomPercent = useMemo(() => {
    const cw = containerRef.current?.clientWidth || 1000;
    // 96 dpi => ~3.78 px/mm
    return Math.round((cw / (viewBox.w * 3.7795)) * 100);
  }, [viewBox.w]);

  const totals = useMemo(() => {
    const totalCut = dieline.components.reduce((acc, c) => acc + c.cutLengthMm, 0);
    const totalCrease = dieline.components.reduce((acc, c) => acc + c.creaseLengthMm, 0);
    const totalArea = dieline.components.reduce((acc, c) => acc + c.areaSqM, 0);
    return { totalCut, totalCrease, totalArea };
  }, [dieline.components]);

  const strokeColorFor = (layer: LayerName) => {
    const meta = LAYER_META.find((m) => m.id === layer);
    return darkCanvas ? meta?.strokeDark ?? '#E2E8F0' : meta?.strokeLight ?? '#0F172A';
  };

  const dashFor = (layer: LayerName) => {
    if (layer === 'CREASE') return `${baseStroke * 5} ${baseStroke * 3}`;
    if (layer === 'V_GROOVE') return `${baseStroke * 6} ${baseStroke * 2} ${baseStroke * 1.5} ${baseStroke * 2}`;
    if (layer === 'ADVERT_ZONE') return `${baseStroke * 4} ${baseStroke * 2.5}`;
    if (layer === 'BLEED') return `${baseStroke * 1.5} ${baseStroke * 2.5}`;
    return undefined;
  };

  const renderDim = (dim: CadDimension, idx: number) => {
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
    const aLen = 2.4;
    const aW = 0.8;

    const midX = (p1x + p2x) / 2 + nx * (dim.offset >= 0 ? 2.6 : -2.6);
    const midY = (p1y + p2y) / 2 + ny * (dim.offset >= 0 ? 2.6 : -2.6);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle > 90 || angle < -90) angle += 180;

    const col = strokeColorFor('DIMENSIONS');

    return (
      <g key={`dim-${idx}`} stroke={col} strokeWidth={baseStroke * 0.65} fill="none">
        <line x1={dim.x1 + nx * gap} y1={dim.y1 + ny * gap} x2={p1x + nx * overhang} y2={p1y + ny * overhang} />
        <line x1={dim.x2 + nx * gap} y1={dim.y2 + ny * gap} x2={p2x + nx * overhang} y2={p2y + ny * overhang} />
        <line x1={p1x} y1={p1y} x2={p2x} y2={p2y} />
        <polyline
          points={`${p1x + ux * aLen + nx * aW},${p1y + uy * aLen + ny * aW} ${p1x},${p1y} ${p1x + ux * aLen - nx * aW},${p1y + uy * aLen - ny * aW}`}
        />
        <polyline
          points={`${p2x - ux * aLen + nx * aW},${p2y - uy * aLen + ny * aW} ${p2x},${p2y} ${p2x - ux * aLen - nx * aW},${p2y - uy * aLen - ny * aW}`}
        />
        <text
          x={midX}
          y={midY}
          fill={darkCanvas ? '#CBD5E1' : '#334155'}
          stroke="none"
          fontFamily="JetBrains Mono, monospace"
          fontSize={2.8}
          textAnchor="middle"
          dominantBaseline="central"
          transform={`rotate(${angle} ${midX} ${midY})`}
        >
          {dim.label}
        </text>
      </g>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-slate-100 h-[calc(100vh-3.5rem)]">
      {/* Top Canvas Control Toolbar */}
      <div className="h-11 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          {LAYER_META.map((layer) => {
            const active = visibleLayers.has(layer.id);
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onToggleLayer(layer.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-xs ${active ? layer.colorClass : 'bg-slate-300'}`}
                  aria-hidden="true"
                />
                <span>{layer.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-2 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-600 tabular-nums">
            <span>
              X: <span ref={cursorXRef}>0.0</span>
            </span>
            <span>
              Y: <span ref={cursorYRef}>0.0</span>
            </span>
            <span className="text-slate-400">{params.unit}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowCrossSection((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
              showCrossSection
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
            title="Toggle material thickness & crease cross-section diagram"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fold Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`p-1.5 rounded border transition-colors cursor-pointer ${
              showGrid
                ? 'bg-slate-100 border-slate-300 text-slate-900'
                : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
            }`}
            title="Toggle drafting grid"
            aria-label="Toggle drafting grid"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setDarkCanvas((d) => !d)}
            className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            title={darkCanvas ? 'Switch to Technical Sheet Light' : 'Switch to CAD Dark'}
            aria-label="Toggle canvas theme"
          >
            {darkCanvas ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <div className="inline-flex items-center border border-slate-200 rounded bg-white">
            <button
              type="button"
              onClick={() => zoomBy(1.25)}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-700 border-x border-slate-200">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(0.8)}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={fitToViewport}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 border-l border-slate-200 cursor-pointer"
              title="Fit drawing to screen"
              aria-label="Fit drawing to screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive CAD Canvas */}
      <div
        ref={containerRef}
        className={`relative flex-1 overflow-hidden ${
          darkCanvas ? 'bg-[#0B1120]' : 'bg-[#F1F5F9]'
        }`}
      >
        <svg
          className={`w-full h-full block ${isPanning ? 'cursor-grabbing' : 'cursor-crosshair'}`}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <defs>
            <pattern id="cad-grid-minor" width="10" height="10" patternUnits="userSpaceOnUse">
              <path
                d="M 10 0 L 0 0 0 10"
                fill="none"
                stroke={darkCanvas ? '#1E293B' : '#E2E8F0'}
                strokeWidth={baseStroke * 0.4}
              />
            </pattern>
            <pattern id="cad-grid-major" width="50" height="50" patternUnits="userSpaceOnUse">
              <rect width="50" height="50" fill="url(#cad-grid-minor)" />
              <path
                d="M 50 0 L 0 0 0 50"
                fill="none"
                stroke={darkCanvas ? '#334155' : '#CBD5E1'}
                strokeWidth={baseStroke * 0.65}
              />
            </pattern>
            {wrapDesigns &&
              dieline.wrapPlacements.map((p, idx) => {
                const showArtwork =
                  p.targetId === 'carton'
                    ? visibleLayers.has('CUT') || visibleLayers.has('WRAP_CUT')
                    : visibleLayers.has('WRAP_CUT');
                if (!showArtwork) return null;
                return (
                  <clipPath key={`clip-${p.targetId}-${idx}`} id={`cad-wrap-clip-${idx}`}>
                    <polygon points={p.outline.map(([px, py]) => `${px},${py}`).join(' ')} />
                  </clipPath>
                );
              })}
          </defs>

          {/* Technical Paper Sheet backing */}
          <rect
            x={activeBounds.minX}
            y={activeBounds.minY}
            width={activeBounds.width}
            height={activeBounds.height}
            fill={darkCanvas ? '#0F172A' : '#FFFFFF'}
            stroke={darkCanvas ? '#334155' : '#CBD5E1'}
            strokeWidth={baseStroke * 0.8}
          />

          {showGrid && (
            <rect
              x={activeBounds.minX}
              y={activeBounds.minY}
              width={activeBounds.width}
              height={activeBounds.height}
              fill="url(#cad-grid-major)"
              pointerEvents="none"
            />
          )}

          {/* Wrap / Carton Print Artwork Preview inside die-cut contours */}
          {wrapDesigns &&
            dieline.wrapPlacements.map((p, idx) => {
              const showArtwork =
                p.targetId === 'carton'
                  ? visibleLayers.has('CUT') || visibleLayers.has('WRAP_CUT')
                  : visibleLayers.has('WRAP_CUT');
              if (!showArtwork) return null;
              const design = wrapDesigns[p.targetId];
              const defaultColor = defaultWrapDesigns[p.targetId]?.paperColor ?? '#F8FAFC';
              if (!design || !hasCustomWrapDesign(design, defaultColor)) {
                return null;
              }
              return (
                <g
                  key={`wrap-art-${p.targetId}-${idx}`}
                  clipPath={`url(#cad-wrap-clip-${idx})`}
                  pointerEvents="none"
                >
                  <rect
                    x={p.centerX - p.width / 2 - 2}
                    y={p.centerY - p.height / 2 - 2}
                    width={p.width + 4}
                    height={p.height + 4}
                    fill={design.paperColor || '#F8FAFC'}
                  />
                  {design.elements.map((el) => {
                    const tf = `translate(${p.centerX + el.x} ${p.centerY + el.y}) rotate(${
                      el.rotation || 0
                    })`;
                    if (el.kind === 'rect') {
                      return (
                        <rect
                          key={el.id}
                          x={-el.width / 2}
                          y={-el.height / 2}
                          width={el.width}
                          height={el.height}
                          rx={el.borderRadius ?? 0}
                          fill={el.color}
                          fillOpacity={el.opacity ?? 1}
                          transform={tf}
                        />
                      );
                    }
                    if (el.kind === 'image' && el.imageDataUrl) {
                      return (
                        <image
                          key={el.id}
                          href={el.imageDataUrl}
                          x={-el.width / 2}
                          y={-el.height / 2}
                          width={el.width}
                          height={el.height}
                          opacity={el.opacity ?? 1}
                          preserveAspectRatio="none"
                          transform={tf}
                        />
                      );
                    }
                    if (el.kind === 'text' && el.text) {
                      return (
                        <text
                          key={el.id}
                          x={0}
                          y={0}
                          fill={el.color}
                          fillOpacity={el.opacity ?? 1}
                          fontSize={el.fontSize ?? 10}
                          fontFamily={el.fontFamily ?? 'Plus Jakarta Sans, sans-serif'}
                          fontWeight={el.fontWeight ?? '700'}
                          letterSpacing={el.letterSpacing ?? 0}
                          textAnchor="middle"
                          dominantBaseline="central"
                          transform={tf}
                        >
                          {el.text}
                        </text>
                      );
                    }
                    return null;
                  })}
                </g>
              );
            })}

          {/* Render CAD Entities */}
          {dieline.entities.map((e, idx) => {
            if (!visibleLayers.has(e.layer)) return null;
            const col = strokeColorFor(e.layer);
            const isWrapLine = e.kind === 'line' && Boolean(e.isWrapCrease);
            const dash = isWrapLine
              ? `${baseStroke * 3} ${baseStroke * 2.5}`
              : dashFor(e.layer);
            const sw = isWrapLine
              ? baseStroke * 0.5
              : e.layer === 'CUT' || e.layer === 'WRAP_CUT'
                ? baseStroke * 1.15
                : e.layer === 'TITLE_BLOCK'
                  ? baseStroke * 0.9
                  : baseStroke * 0.8;

            if (e.kind === 'line') {
              return (
                <line
                  key={idx}
                  x1={e.x1}
                  y1={e.y1}
                  x2={e.x2}
                  y2={e.y2}
                  stroke={col}
                  strokeOpacity={isWrapLine ? 0.22 : 1}
                  strokeWidth={sw}
                  strokeDasharray={dash}
                  strokeLinecap="round"
                />
              );
            }
            if (e.kind === 'circle') {
              return (
                <circle
                  key={idx}
                  cx={e.cx}
                  cy={e.cy}
                  r={e.r}
                  fill="none"
                  stroke={col}
                  strokeWidth={sw}
                  strokeDasharray={dash}
                />
              );
            }
            if (e.kind === 'arc') {
              const x1 = e.cx + e.r * Math.cos(e.startAngle);
              const y1 = e.cy + e.r * Math.sin(e.startAngle);
              const x2 = e.cx + e.r * Math.cos(e.endAngle);
              const y2 = e.cy + e.r * Math.sin(e.endAngle);
              const largeArc = Math.abs(e.endAngle - e.startAngle) > Math.PI ? 1 : 0;
              const sweep = e.endAngle > e.startAngle ? 1 : 0;
              return (
                <path
                  key={idx}
                  d={`M ${x1} ${y1} A ${e.r} ${e.r} 0 ${largeArc} ${sweep} ${x2} ${y2}`}
                  fill="none"
                  stroke={col}
                  strokeWidth={sw}
                />
              );
            }
            if (e.kind === 'text') {
              const anchor = e.align === 'center' ? 'middle' : e.align === 'right' ? 'end' : 'start';
              const textFill =
                e.layer === 'ADVERT_ZONE'
                  ? darkCanvas
                    ? '#4ADE80'
                    : '#15803D'
                  : darkCanvas
                    ? '#CBD5E1'
                    : e.layer === 'TITLE_BLOCK'
                      ? '#0F172A'
                      : '#334155';
              return (
                <text
                  key={idx}
                  x={e.x}
                  y={e.y}
                  fill={textFill}
                  fontFamily="JetBrains Mono, monospace"
                  fontSize={e.size}
                  textAnchor={anchor}
                  dominantBaseline="central"
                  transform={e.rotation ? `rotate(${e.rotation} ${e.x} ${e.y})` : undefined}
                >
                  {e.text}
                </text>
              );
            }
            if (e.kind === 'dimension') {
              return renderDim(e, idx);
            }
            return null;
          })}
        </svg>

        {/* Live Fold & Thickness Compensation Cross-Section Inset */}
        {showCrossSection && (
          <div
            className={`absolute top-3 right-3 w-72 rounded-md border p-3 shadow-sm ${
              darkCanvas
                ? 'bg-slate-900/95 border-slate-700 text-slate-100'
                : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold">
                {params.creaseMethod === 'v-groove'
                  ? '90° V-Groove Cross-Section'
                  : 'Double-Crease Compensation'}
              </span>
              <span className="font-mono text-[11px] text-blue-600 font-medium tabular-nums">
                T={formatDim(params.boardThickness, params.unit, 2)}
                {params.unit}
              </span>
            </div>

            <svg viewBox="0 0 240 84" className="w-full h-20 block">
              {params.creaseMethod === 'v-groove' ? (
                <>
                  {/* Greyboard slab with milled V-notch */}
                  <polygon
                    points="12,18 96,18 120,46 144,18 228,18 228,54 12,54"
                    fill={darkCanvas ? '#1E293B' : '#E2E8F0'}
                    stroke={darkCanvas ? '#64748B' : '#475569'}
                    strokeWidth="1.2"
                  />
                  {/* Remaining web indicator */}
                  <line x1="120" y1="46" x2="120" y2="54" stroke="#0891B2" strokeWidth="1.5" strokeDasharray="2 1.5" />
                  {/* Kerf span arrow */}
                  <line x1="96" y1="12" x2="144" y2="12" stroke="#0891B2" strokeWidth="1.2" />
                  <line x1="96" y1="8" x2="96" y2="18" stroke="#0891B2" strokeWidth="0.9" />
                  <line x1="144" y1="8" x2="144" y2="18" stroke="#0891B2" strokeWidth="0.9" />
                  <text x="120" y="9" textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono" fill="#0891B2">
                    KERF {formatDim(dieline.compensationSummary.vGrooveKerf, params.unit, 2)}{params.unit}
                  </text>
                  <text x="20" y="70" fontSize="8" fontFamily="JetBrains Mono" fill={darkCanvas ? '#94A3B8' : '#475569'}>
                    DEPTH: {formatDim(dieline.compensationSummary.vGrooveDepth, params.unit, 2)}{params.unit} · WEB: {formatDim(params.vGrooveWeb, params.unit, 2)}{params.unit}
                  </text>
                </>
              ) : (
                <>
                  {/* Double-crease heavy board cross-section */}
                  <path
                    d="M 12,24 L 92,24 Q 98,30 104,24 L 136,24 Q 142,30 148,24 L 228,24 L 228,52 L 12,52 Z"
                    fill={darkCanvas ? '#1E293B' : '#E2E8F0'}
                    stroke={darkCanvas ? '#64748B' : '#475569'}
                    strokeWidth="1.2"
                  />
                  <line x1="98" y1="14" x2="98" y2="56" stroke="#2563EB" strokeWidth="1.2" strokeDasharray="3 2" />
                  <line x1="142" y1="14" x2="142" y2="56" stroke="#2563EB" strokeWidth="1.2" strokeDasharray="3 2" />
                  <line x1="98" y1="12" x2="142" y2="12" stroke="#2563EB" strokeWidth="1.2" />
                  <text x="120" y="9" textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono" fill="#2563EB">
                    GAP Δ = {formatDim(dieline.compensationSummary.doubleCreaseGap, params.unit, 2)}{params.unit}
                  </text>
                  <text x="20" y="70" fontSize="8" fontFamily="JetBrains Mono" fill={darkCanvas ? '#94A3B8' : '#475569'}>
                    K={params.kFactor.toFixed(2)} · 90° BA={formatDim(dieline.compensationSummary.bendAllowance, params.unit, 2)}{params.unit}
                  </text>
                </>
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Bottom Engineering Readout Bar */}
      <div className="bg-white border-t border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-6 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-slate-500 mr-2">Parts</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {dieline.components.map((c) => c.code).join(' · ')}
            </span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">Primary Blank</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {dieline.components[0]
                ? `${formatDim(dieline.components[0].flatBlankWidth, params.unit, 1)} × ${formatDim(dieline.components[0].flatBlankHeight, params.unit, 1)} ${params.unit}`
                : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">Cut Length</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatDim(totals.totalCut, params.unit, 1)} {params.unit}
            </span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">Crease / Groove</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatDim(totals.totalCrease, params.unit, 1)} {params.unit}
            </span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">Net Board Area</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {totals.totalArea.toFixed(4)} m²
            </span>
          </div>
        </div>
        <div className="text-[11px] text-slate-500 hidden md:block">
          Drag to pan · Scroll to zoom · 1:1 true physical coordinates
        </div>
      </div>
    </div>
  );
}
