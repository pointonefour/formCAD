import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, Grid, Moon, Sun, Layers } from 'lucide-react';
import {
  BoxParams,
  CadDimension,
  GeneratedDieline,
  LayerName,
  WrapDesignMap,
} from '../types/dieline';
import { formatDim } from '../engine/presets';
import { createDefaultWrapDesigns, hasCustomWrapDesign } from '../engine/wrapUvEngine';
import { CollapsiblePanel, PinnableDropdown } from './ui/CollapsiblePanel';

interface DielineViewportProps {
  dieline: GeneratedDieline;
  params: BoxParams;
  visibleLayers: Set<LayerName>;
  onToggleLayer: (layer: LayerName) => void;
  wrapDesigns?: WrapDesignMap;
}

const LAYER_META: Array<{ id: LayerName; label: string; colorClass: string; strokeLight: string; strokeDark: string; primary?: boolean }> = [
  { id: 'CUT', label: 'Cut', colorClass: 'bg-red-600', strokeLight: '#DC2626', strokeDark: '#F87171', primary: true },
  { id: 'CREASE', label: 'Crease', colorClass: 'bg-blue-600', strokeLight: '#2563EB', strokeDark: '#60A5FA', primary: true },
  { id: 'FOLD', label: 'Fold', colorClass: 'bg-violet-600', strokeLight: '#7C3AED', strokeDark: '#A78BFA', primary: true },
  { id: 'V_GROOVE', label: 'V-Groove', colorClass: 'bg-cyan-600', strokeLight: '#0891B2', strokeDark: '#22D3EE', primary: true },
  { id: 'WRAP_CUT', label: 'Wrap', colorClass: 'bg-amber-600', strokeLight: '#D97706', strokeDark: '#FBBF24', primary: true },
  { id: 'ADVERT_ZONE', label: 'Advert Zone', colorClass: 'bg-emerald-600', strokeLight: '#16A34A', strokeDark: '#4ADE80' },
  { id: 'BLEED', label: 'Bleed', colorClass: 'bg-pink-600', strokeLight: '#DB2777', strokeDark: '#F472B6' },
  { id: 'DIMENSIONS', label: 'Dims', colorClass: 'bg-slate-600', strokeLight: '#475569', strokeDark: '#94A3B8' },
  { id: 'TITLE_BLOCK', label: 'Title Block', colorClass: 'bg-[#5c7265]', strokeLight: '#16211B', strokeDark: '#CBD5E1' },
];

export function DielineViewport({
  dieline,
  params,
  visibleLayers,
  onToggleLayer,
  wrapDesigns,
}: DielineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [darkCanvas, setDarkCanvas] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const cursorXRef = useRef<HTMLSpanElement>(null);
  const cursorYRef = useRef<HTMLSpanElement>(null);
  const defaultWrapDesigns = useMemo(() => createDefaultWrapDesigns(), []);

  const activeBounds = visibleLayers.has('TITLE_BLOCK') ? dieline.sheetBounds : dieline.bounds;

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

  const baseStroke = useMemo(() => Math.max(0.35, viewBox.w * 0.0014), [viewBox.w]);

  const zoomPercent = useMemo(() => {
    const cw = containerRef.current?.clientWidth || 1000;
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
    return darkCanvas ? meta?.strokeDark ?? '#E2E8F0' : meta?.strokeLight ?? '#16211B';
  };

  const dashFor = (layer: LayerName) => {
    if (layer === 'CREASE') return `${baseStroke * 5} ${baseStroke * 3}`;
    if (layer === 'FOLD') return `${baseStroke * 2.4} ${baseStroke * 1.9}`;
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
    <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0 lg:h-full">
      {/* Upper Row: Center Open Canvas (with Floating Mint Pill) + Right Floating Inspector Panel */}
      <div className="flex-1 flex flex-col xl:flex-row gap-3 min-w-0 min-h-0">
        {/* Center Stage over vertical sage-to-teal gradient */}
        <div className="flex-1 flex flex-col gap-2.5 min-w-0 min-h-[420px] lg:min-h-0">
          {/* Top-center Floating Mint Pill Toolbar */}
          <div className="flex items-center justify-center shrink-0 z-20">
            <div className="pdf-mint-pill rounded-[14px] px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-1.5 max-w-full">
              {LAYER_META.filter((l) => l.primary).map((layer) => {
                const active = visibleLayers.has(layer.id);
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onToggleLayer(layer.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee]'
                        : 'bg-[#d8e8d1]/75 border-[#2d4a32]/35 text-[#2d4a32] hover:bg-[#ecf4e7] hover:text-[#162a18]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-xs ${active ? layer.colorClass : 'bg-[#7d997b]'}`}
                      aria-hidden="true"
                    />
                    <span>{layer.label}</span>
                  </button>
                );
              })}

              <PinnableDropdown
                panelId="dieline.layers"
                label="Layers"
                icon={<Layers className="w-3.5 h-3.5" />}
                badge={`${visibleLayers.size}/${LAYER_META.length}`}
                align="right"
                onMintPill={true}
                widthClass="w-64"
              >
                <div className="grid grid-cols-2 gap-1.5">
                  {LAYER_META.map((layer) => {
                    const active = visibleLayers.has(layer.id);
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => onToggleLayer(layer.id)}
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors text-left cursor-pointer ${
                          active
                            ? 'bg-[#b2ea95] border-[#2d4a32]/55 text-[#162a18]'
                            : 'bg-[#e6f0e1] border-[#478433]/30 text-[#48664d] hover:bg-[#c9dfc0]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-xs shrink-0 ${active ? layer.colorClass : 'bg-[#94ab92]'}`}
                        />
                        <span className="truncate">{layer.label}</span>
                      </button>
                    );
                  })}
                </div>
              </PinnableDropdown>

              <span className="w-px h-4 bg-[#2d4a32]/30 mx-0.5 hidden sm:inline-block" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  showGrid
                    ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee]'
                    : 'bg-[#d8e8d1]/75 border-[#2d4a32]/35 text-[#2d4a32] hover:bg-[#ecf4e7]'
                }`}
                title="Toggle drafting grid"
                aria-label="Toggle drafting grid"
              >
                <Grid className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setDarkCanvas((d) => !d)}
                className="p-1.5 rounded-lg border border-[#2d4a32]/35 bg-[#d8e8d1]/75 text-[#2d4a32] hover:bg-[#ecf4e7] hover:text-[#162a18] transition-colors cursor-pointer"
                title={darkCanvas ? 'Switch to Light Paper Sheet' : 'Switch to Dark CAD Sheet'}
                aria-label="Toggle canvas theme"
              >
                {darkCanvas ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              <div className="inline-flex items-center border border-[#2d4a32]/40 rounded-lg bg-[#d8e8d1]/85 overflow-hidden">
                <button
                  type="button"
                  onClick={() => zoomBy(1.25)}
                  className="p-1.5 text-[#2d4a32] hover:text-[#162a18] hover:bg-[#ecf4e7] cursor-pointer"
                  title="Zoom out"
                  aria-label="Zoom out"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11px] font-mono font-semibold tabular-nums text-[#162a18] border-x border-[#2d4a32]/25">
                  {zoomPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => zoomBy(0.8)}
                  className="p-1.5 text-[#2d4a32] hover:text-[#162a18] hover:bg-[#ecf4e7] cursor-pointer"
                  title="Zoom in"
                  aria-label="Zoom in"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={fitToViewport}
                  className="p-1.5 text-[#2d4a32] hover:text-[#162a18] hover:bg-[#ecf4e7] border-l border-[#2d4a32]/25 cursor-pointer"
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
            className={`relative flex-1 rounded-[6px] border border-[#478433]/80 shadow-[0_6px_20px_-8px_rgba(14,42,27,0.32)] overflow-hidden ${
              darkCanvas ? 'bg-[#172821]' : 'bg-[#edf3ea]'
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
                stroke={darkCanvas ? '#1B2822' : '#DFE7E0'}
                strokeWidth={baseStroke * 0.4}
              />
            </pattern>
            <pattern id="cad-grid-major" width="50" height="50" patternUnits="userSpaceOnUse">
              <rect width="50" height="50" fill="url(#cad-grid-minor)" />
              <path
                d="M 50 0 L 0 0 0 50"
                fill="none"
                stroke={darkCanvas ? '#2A3C33' : '#C9D6CB'}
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

          <rect
            x={activeBounds.minX}
            y={activeBounds.minY}
            width={activeBounds.width}
            height={activeBounds.height}
            fill={darkCanvas ? '#141E1A' : '#FFFFFF'}
            stroke={darkCanvas ? '#2A3C33' : '#C6D4C8'}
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
                      ? '#16211B'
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

            {/* Quiet Coordinate Readout Chip in Canvas Corner */}
            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2 px-2.5 py-1 bg-[#d8e8d1]/92 border border-[#478433]/60 rounded-md font-mono text-[11px] text-[#2d4a32] tabular-nums pointer-events-none shadow-2xs">
              <span>
                X <span ref={cursorXRef} className="text-[#162a18] font-semibold">0.0</span>
              </span>
              <span className="text-[#478433]/50">·</span>
              <span>
                Y <span ref={cursorYRef} className="text-[#162a18] font-semibold">0.0</span>
              </span>
              <span className="text-[#48664d]">{params.unit}</span>
            </div>
          </div>
        </div>

        {/* Right Floating Parchment-Sage Inspector Panel (matches PDF right sidebar column) */}
        <aside className="hidden xl:flex xl:w-[268px] shrink-0 pdf-panel border rounded-[6px] flex-col min-h-0 h-full overflow-y-auto">
          <CollapsiblePanel
            panelId="dieline.foldProfile"
            title={
              params.creaseMethod === 'v-groove'
                ? '90° V-Groove Profile'
                : 'Double-Crease Profile'
            }
            priority="high"
            summary={`T=${formatDim(params.boardThickness, params.unit, 2)}${params.unit}`}
          >
            <svg viewBox="0 0 240 84" className="w-full h-24 block rounded-md bg-[#ecf4e7] border border-[#478433]/30 p-1">
              {params.creaseMethod === 'v-groove' ? (
                <>
                  <polygon
                    points="12,18 96,18 120,46 144,18 228,18 228,54 12,54"
                    fill="#d8e8d1"
                    stroke="#2d4a32"
                    strokeWidth="1.2"
                  />
                  <line x1="120" y1="46" x2="120" y2="54" stroke="#0e7490" strokeWidth="1.5" strokeDasharray="2 1.5" />
                  <line x1="96" y1="12" x2="144" y2="12" stroke="#0e7490" strokeWidth="1.2" />
                  <line x1="96" y1="8" x2="96" y2="18" stroke="#0e7490" strokeWidth="0.9" />
                  <line x1="144" y1="8" x2="144" y2="18" stroke="#0e7490" strokeWidth="0.9" />
                  <text x="120" y="9" textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono" fill="#0e7490">
                    KERF {formatDim(dieline.compensationSummary.vGrooveKerf, params.unit, 2)}{params.unit}
                  </text>
                  <text x="120" y="70" textAnchor="middle" fontSize="7.6" fontFamily="JetBrains Mono" fill="#2d4a32">
                    DEPTH: {formatDim(dieline.compensationSummary.vGrooveDepth, params.unit, 2)}{params.unit} · WEB: {formatDim(params.vGrooveWeb, params.unit, 2)}{params.unit}
                  </text>
                </>
              ) : (
                <>
                  <path
                    d="M 12,24 L 92,24 Q 98,30 104,24 L 136,24 Q 142,30 148,24 L 228,24 L 228,52 L 12,52 Z"
                    fill="#d8e8d1"
                    stroke="#2d4a32"
                    strokeWidth="1.2"
                  />
                  <line x1="98" y1="14" x2="98" y2="56" stroke="#1d4ed8" strokeWidth="1.2" strokeDasharray="3 2" />
                  <line x1="142" y1="14" x2="142" y2="56" stroke="#1d4ed8" strokeWidth="1.2" strokeDasharray="3 2" />
                  <line x1="98" y1="12" x2="142" y2="12" stroke="#1d4ed8" strokeWidth="1.2" />
                  <text x="120" y="9" textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono" fill="#1d4ed8">
                    GAP Δ = {formatDim(dieline.compensationSummary.doubleCreaseGap, params.unit, 2)}{params.unit}
                  </text>
                  <text x="120" y="70" textAnchor="middle" fontSize="7.6" fontFamily="JetBrains Mono" fill="#2d4a32">
                    K={params.kFactor.toFixed(2)} · 90° BA={formatDim(dieline.compensationSummary.bendAllowance, params.unit, 2)}{params.unit}
                  </text>
                </>
              )}
            </svg>
          </CollapsiblePanel>

          <CollapsiblePanel
            panelId="dieline.partsList"
            title="Sheet Components"
            priority="high"
            summary={`${dieline.components.length}`}
          >
            <div className="space-y-2">
              {dieline.components.map((comp) => (
                <div
                  key={comp.code}
                  className="p-2.5 rounded-md bg-[#ecf4e7] border border-[#478433]/30 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#162a18] truncate">{comp.name}</span>
                    <span className="font-mono text-[10px] text-[#48664d] shrink-0">{comp.code}</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#2d4a32] tabular-nums">
                    {formatDim(comp.flatBlankWidth, params.unit, 1)} × {formatDim(comp.flatBlankHeight, params.unit, 1)} {params.unit}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#48664d] tabular-nums">
                    Cut {formatDim(comp.cutLengthMm, params.unit, 0)}{params.unit} · Crease {formatDim(comp.creaseLengthMm, params.unit, 0)}{params.unit} · {comp.areaSqM.toFixed(3)} m²
                  </div>
                </div>
              ))}
            </div>
          </CollapsiblePanel>

          <CollapsiblePanel
            panelId="dieline.totals"
            title="Production Totals"
            priority="low"
            defaultOpen={true}
            summary={`${totals.totalArea.toFixed(3)} m²`}
          >
            <dl className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs tabular-nums">
              <dt className="text-[#48664d]">Cut Rule</dt>
              <dd className="text-right font-mono font-semibold text-[#162a18]">
                {formatDim(totals.totalCut, params.unit, 1)} {params.unit}
              </dd>
              <dt className="text-[#48664d]">Crease / Groove</dt>
              <dd className="text-right font-mono font-semibold text-[#162a18]">
                {formatDim(totals.totalCrease, params.unit, 1)} {params.unit}
              </dd>
              <dt className="text-[#48664d]">Net Board Area</dt>
              <dd className="text-right font-mono font-semibold text-[#162a18]">
                {totals.totalArea.toFixed(4)} m²
              </dd>
              <dt className="text-[#48664d]">Glue Flaps</dt>
              <dd className="text-right font-medium text-[#162a18]">
                {params.includeGlueFlaps !== false ? 'Included' : 'Omitted'}
              </dd>
            </dl>
          </CollapsiblePanel>
        </aside>
      </div>

      {/* Slim Floating Bottom Bar (matches PDF #adcea1 strip) */}
      <div className="pdf-bottom-bar rounded-[5px] px-4 py-1.5 flex flex-wrap items-center justify-between gap-4 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <span className="text-[#2d4a32] mr-1.5">Parts</span>
            <span className="font-mono font-semibold text-[#162a18] tabular-nums">
              {dieline.components.map((c) => c.code).join(' · ')}
            </span>
          </div>
          <div>
            <span className="text-[#2d4a32] mr-1.5">Primary Blank</span>
            <span className="font-mono font-semibold text-[#162a18] tabular-nums">
              {dieline.components[0]
                ? `${formatDim(dieline.components[0].flatBlankWidth, params.unit, 1)} × ${formatDim(dieline.components[0].flatBlankHeight, params.unit, 1)} ${params.unit}`
                : '—'}
            </span>
          </div>
          <div className="hidden sm:block">
            <span className="text-[#2d4a32] mr-1.5">Cut Length</span>
            <span className="font-mono font-semibold text-[#162a18] tabular-nums">
              {formatDim(totals.totalCut, params.unit, 1)} {params.unit}
            </span>
          </div>
          <div className="hidden md:block">
            <span className="text-[#2d4a32] mr-1.5">Crease / Groove</span>
            <span className="font-mono font-semibold text-[#162a18] tabular-nums">
              {formatDim(totals.totalCrease, params.unit, 1)} {params.unit}
            </span>
          </div>
          <div className="hidden lg:block">
            <span className="text-[#2d4a32] mr-1.5">Net Area</span>
            <span className="font-mono font-semibold text-[#162a18] tabular-nums">
              {totals.totalArea.toFixed(4)} m²
            </span>
          </div>
        </div>
        <div className="text-[11px] text-[#2d4a32] hidden md:block">
          Drag to pan · Scroll to zoom · 1:1 physical coordinates
        </div>
      </div>
    </div>
  );
}
