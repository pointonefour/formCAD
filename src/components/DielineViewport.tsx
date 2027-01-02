import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Grid,
  Layers,
  Maximize2,
  Minus,
  Moon,
  Move,
  Plus,
  Ruler,
  Sun,
  Tag,
} from 'lucide-react';
import {
  BoxParams,
  CadDimension,
  GeneratedDieline,
  LayerName,
  WrapDesignMap,
  WrapFillSpec,
} from '../types/dieline';
import { formatDim } from '../engine/presets';
import { createDefaultWrapDesigns, hasCustomWrapDesign } from '../engine/wrapUvEngine';
import { computeContentBlockGeometry } from '../engine/wrapBlockGeometry';
import { getProgressiveFillDataUrl, resolveFillSpec } from '../engine/wrapFillEngine';
import { DielineIssue, DielineValidationResult } from '../engine/dielineValidator';
import { WorkStage } from './StageDrawer';

export type CanvasStudioShortcut = 'dieline' | 'assembly3d' | 'wrap' | 'compartment' | 'spec';

interface DielineViewportProps {
  dieline: GeneratedDieline;
  params: BoxParams;
  validation: DielineValidationResult;
  visibleLayers: Set<LayerName>;
  showCreaseAnnotations: boolean;
  showPanelLabels: boolean;
  measureActive: boolean;
  showGrid: boolean;
  isPreviewing?: boolean;
  focusedIssueId?: string | null;
  thicknessJustChanged?: boolean;
  fitSignal?: number;
  onToggleLayer: (layer: LayerName) => void;
  onToggleCreaseAnnotations: () => void;
  onTogglePanelLabels: () => void;
  onToggleMeasure: () => void;
  onToggleGrid: () => void;
  onOpenEngineer: () => void;
  onInspectIssue: (issue: DielineIssue) => void;
  onApplyInvalidFix: (patch: Partial<BoxParams>) => void;
  onUpdateParams?: (patch: Partial<BoxParams>, recordUndo?: boolean) => void;
  show3DPreview?: boolean;
  onToggle3DPreview?: () => void;
  activeStage?: WorkStage | null;
  onSelectStage?: (stage: WorkStage) => void;
  onSwitchStudio?: (view: CanvasStudioShortcut) => void;
  wrapDesigns?: WrapDesignMap;
  readOnlyPhone?: boolean;
}

const LAYER_META: Array<{
  id: LayerName;
  label: string;
  dot: string;
  strokeLight: string;
  strokeDark: string;
}> = [
  { id: 'CUT', label: 'Cut', dot: 'bg-[#dc2626]', strokeLight: '#dc2626', strokeDark: '#f87171' },
  { id: 'CREASE', label: 'Crease', dot: 'bg-[#1d4ed8]', strokeLight: '#1d4ed8', strokeDark: '#60a5fa' },
  { id: 'FOLD', label: 'Fold', dot: 'bg-[#2563eb]', strokeLight: '#2563eb', strokeDark: '#93c5fd' },
  { id: 'V_GROOVE', label: 'V-Groove', dot: 'bg-[#1e40af]', strokeLight: '#1e40af', strokeDark: '#93c5fd' },
  { id: 'WRAP_CUT', label: 'Wrap', dot: 'bg-[#b91c1c]', strokeLight: '#b91c1c', strokeDark: '#fca5a5' },
  { id: 'ADVERT_ZONE', label: 'Safe Zone', dot: 'bg-[#16a34a]', strokeLight: '#15803d', strokeDark: '#4ade80' },
  { id: 'BLEED', label: 'Bleed', dot: 'bg-[#22c55e]', strokeLight: '#16a34a', strokeDark: '#86efac' },
  { id: 'DIMENSIONS', label: 'Dimensions', dot: 'bg-[#1d4ed8]', strokeLight: '#1d4ed8', strokeDark: '#60a5fa' },
  { id: 'TITLE_BLOCK', label: 'Title Block', dot: 'bg-[#1e3a8a]', strokeLight: '#1e3a8a', strokeDark: '#93c5fd' },
];

export function DielineViewport({
  dieline,
  params,
  validation,
  visibleLayers,
  showCreaseAnnotations,
  showPanelLabels,
  measureActive,
  showGrid,
  isPreviewing = false,
  focusedIssueId = null,
  thicknessJustChanged = false,
  fitSignal = 0,
  onToggleLayer,
  onToggleCreaseAnnotations,
  onTogglePanelLabels,
  onToggleMeasure,
  onToggleGrid,
  onOpenEngineer,
  onInspectIssue,
  onApplyInvalidFix,
  onUpdateParams,
  show3DPreview = true,
  onToggle3DPreview,
  activeStage = null,
  onSelectStage,
  wrapDesigns,
  readOnlyPhone = false,
}: DielineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [darkCanvas, setDarkCanvas] = useState(false);
  const [layersMenuOpen, setLayersMenuOpen] = useState(false);
  const [showGizmos, setShowGizmos] = useState(true);
  const [hoveredGizmoId, setHoveredGizmoId] = useState<string | null>(null);
  const [activeGizmoId, setActiveGizmoId] = useState<string | null>(null);
  const isDraggingGizmoRef = useRef(false);
  const gizmoDragRef = useRef<{
    id: string;
    kind:
      | 'dim-length'
      | 'dim-width'
      | 'dim-height'
      | 'win-move'
      | 'win-len-e'
      | 'win-len-w'
      | 'win-wid-n'
      | 'win-wid-s'
      | 'win-corner-se'
      | 'win-radius-e'
      | 'win-radius-n'
      | 'rsc-handle-move'
      | 'rsc-handle-w-e'
      | 'rsc-handle-w-w'
      | 'rsc-handle-h-n'
      | 'rsc-handle-h-s'
      | 'rsc-corner-move'
      | 'rsc-corner-w-w'
      | 'rsc-corner-h-n';
    startX: number;
    startY: number;
    startParam: number;
    startWinLen: number;
    startWinWid: number;
    startWinOffX: number;
    startWinOffY: number;
    maxWinLen: number;
    maxWinWid: number;
    maxOffX: number;
    maxOffY: number;
    minOffX?: number;
    minOffY?: number;
    sign: 1 | -1;
    scale: 1 | 2;
    min: number;
    max: number;
    didRecordUndo: boolean;
  } | null>(null);
  const [measurePts, setMeasurePts] = useState<Array<{ x: number; y: number }>>([]);
  const [measureHover, setMeasureHover] = useState<{ x: number; y: number } | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [snapTarget, setSnapTarget] = useState<{
    x: number;
    y: number;
    kind: 'vertex' | 'midpoint' | 'edge' | 'face';
  } | null>(null);
  const [hoveredIssueId, setHoveredIssueId] = useState<string | null>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);

  const defaultWrapDesigns = useMemo(() => createDefaultWrapDesigns(), []);
  const activeBounds = visibleLayers.has('TITLE_BLOCK') ? dieline.sheetBounds : dieline.bounds;

  const [viewBox, setViewBox] = useState<{ x: number; y: number; w: number; h: number }>({
    x: activeBounds.minX - 40,
    y: activeBounds.minY - 40,
    w: activeBounds.width + 80,
    h: activeBounds.height + 80,
  });

  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; vbX: number; vbY: number; vbW: number; vbH: number } | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    vb: { x: number; y: number; w: number; h: number };
  } | null>(null);
  const viewBoxRef = useRef(viewBox);
  viewBoxRef.current = viewBox;

  const fitToViewport = useCallback(() => {
    const el = containerRef.current;
    const cw = el?.clientWidth || 1200;
    const ch = el?.clientHeight || 760;
    const padX = Math.max(28, activeBounds.width * 0.14);
    const padY = Math.max(36, activeBounds.height * 0.22);
    const targetW = activeBounds.width + padX * 2;
    const targetH = activeBounds.height + padY * 2;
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
    setViewBox({ x: cx - finalW / 2, y: cy - finalH / 2, w: finalW, h: finalH });
  }, [activeBounds.minX, activeBounds.minY, activeBounds.width, activeBounds.height]);

  useEffect(() => {
    if (isDraggingGizmoRef.current) return;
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
    fitSignal,
  ]);

  // Preserve user zoom & center when mobile browser bars / split panes resize; only fit on initial mount
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w < 40 || h < 40) return;
      const prev = lastSizeRef.current;
      if (Math.abs(w - prev.w) <= 2 && Math.abs(h - prev.h) <= 2) {
        return;
      }
      lastSizeRef.current = { w, h };
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (prev.w === 0 || prev.h === 0) {
          fitToViewport();
        } else {
          // Keep current zoom scale & center instead of snapping back to fit
          setViewBox((vb) => {
            const cx = vb.x + vb.w / 2;
            const cy = vb.y + vb.h / 2;
            const nextH = (vb.w * h) / w;
            return { x: cx - vb.w / 2, y: cy - nextH / 2, w: vb.w, h: nextH };
          });
        }
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [fitToViewport]);

  // Clear measure points and snap target when measure mode exits
  useEffect(() => {
    if (!measureActive) {
      setMeasurePts([]);
      setMeasureHover(null);
      setSnapTarget(null);
    }
  }, [measureActive]);

  useEffect(() => {
    if (!snapEnabled) setSnapTarget(null);
  }, [snapEnabled]);

  // Precompute snap targets once per dieline / layer change for fast O(n) pointer snapping
  const snapIndex = useMemo(() => {
    const vertices: Array<{ x: number; y: number }> = [];
    const midpoints: Array<{ x: number; y: number }> = [];
    const faceCenters: Array<{ x: number; y: number }> = [];
    const segments: Array<{ x1: number; y1: number; x2: number; y2: number; lenSq: number }> = [];
    const seenVerts = new Set<string>();

    const addVertex = (x: number, y: number) => {
      const k = `${Math.round(x * 10)},${Math.round(y * 10)}`;
      if (seenVerts.has(k)) return;
      seenVerts.add(k);
      vertices.push({ x, y });
    };

    const snapLayers = new Set<LayerName>(['CUT', 'CREASE', 'FOLD', 'V_GROOVE', 'WRAP_CUT']);

    for (const e of dieline.entities) {
      if (!visibleLayers.has(e.layer)) continue;
      if (e.kind === 'text' && e.layer !== 'TITLE_BLOCK') {
        faceCenters.push({ x: e.x, y: e.y });
        continue;
      }
      if (!snapLayers.has(e.layer)) continue;

      if (e.kind === 'line') {
        addVertex(e.x1, e.y1);
        addVertex(e.x2, e.y2);
        const dx = e.x2 - e.x1;
        const dy = e.y2 - e.y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq > 1e-4) {
          segments.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, lenSq });
          midpoints.push({ x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 });
        }
      } else if (e.kind === 'circle') {
        faceCenters.push({ x: e.cx, y: e.cy });
        addVertex(e.cx + e.r, e.cy);
        addVertex(e.cx - e.r, e.cy);
        addVertex(e.cx, e.cy + e.r);
        addVertex(e.cx, e.cy - e.r);
      } else if (e.kind === 'arc') {
        addVertex(e.cx, e.cy);
        addVertex(e.cx + e.r * Math.cos(e.startAngle), e.cy + e.r * Math.sin(e.startAngle));
        addVertex(e.cx + e.r * Math.cos(e.endAngle), e.cy + e.r * Math.sin(e.endAngle));
        const midAngle = (e.startAngle + e.endAngle) / 2;
        midpoints.push({
          x: e.cx + e.r * Math.cos(midAngle),
          y: e.cy + e.r * Math.sin(midAngle),
        });
      }
    }

    for (const p of dieline.wrapPlacements) {
      faceCenters.push({ x: p.centerX, y: p.centerY });
    }

    // Sheet bounding box corners & center
    addVertex(activeBounds.minX, activeBounds.minY);
    addVertex(activeBounds.minX + activeBounds.width, activeBounds.minY);
    addVertex(activeBounds.minX + activeBounds.width, activeBounds.minY + activeBounds.height);
    addVertex(activeBounds.minX, activeBounds.minY + activeBounds.height);
    faceCenters.push({
      x: activeBounds.minX + activeBounds.width / 2,
      y: activeBounds.minY + activeBounds.height / 2,
    });

    return { vertices, midpoints, faceCenters, segments };
  }, [dieline.entities, dieline.wrapPlacements, visibleLayers, activeBounds]);

  const findSnapPoint = useCallback(
    (pt: { x: number; y: number }): { x: number; y: number; kind: 'vertex' | 'midpoint' | 'edge' | 'face' } | null => {
      if (!snapEnabled) return null;
      const radius = viewBox.w * 0.018;
      const vSqLimit = radius * radius;
      const mSqLimit = (radius * 0.9) * (radius * 0.9);
      const eSqLimit = (radius * 0.8) * (radius * 0.8);

      // 1. Vertex priority
      let bestVert: { x: number; y: number } | null = null;
      let bestVertSq = vSqLimit;
      for (const v of snapIndex.vertices) {
        const dSq = (v.x - pt.x) ** 2 + (v.y - pt.y) ** 2;
        if (dSq < bestVertSq) {
          bestVertSq = dSq;
          bestVert = v;
        }
      }
      if (bestVert) return { ...bestVert, kind: 'vertex' };

      // 2. Midpoint / Face Center priority
      let bestMF: { x: number; y: number; kind: 'midpoint' | 'face' } | null = null;
      let bestMFSq = mSqLimit;
      for (const m of snapIndex.midpoints) {
        const dSq = (m.x - pt.x) ** 2 + (m.y - pt.y) ** 2;
        if (dSq < bestMFSq) {
          bestMFSq = dSq;
          bestMF = { ...m, kind: 'midpoint' };
        }
      }
      for (const f of snapIndex.faceCenters) {
        const dSq = (f.x - pt.x) ** 2 + (f.y - pt.y) ** 2;
        if (dSq < bestMFSq) {
          bestMFSq = dSq;
          bestMF = { ...f, kind: 'face' };
        }
      }
      if (bestMF) return bestMF;

      // 3. Edge perpendicular projection
      let bestEdge: { x: number; y: number } | null = null;
      let bestEdgeSq = eSqLimit;
      for (const s of snapIndex.segments) {
        const t = Math.max(
          0,
          Math.min(1, ((pt.x - s.x1) * (s.x2 - s.x1) + (pt.y - s.y1) * (s.y2 - s.y1)) / s.lenSq)
        );
        const px = s.x1 + t * (s.x2 - s.x1);
        const py = s.y1 + t * (s.y2 - s.y1);
        const dSq = (px - pt.x) ** 2 + (py - pt.y) ** 2;
        if (dSq < bestEdgeSq) {
          bestEdgeSq = dSq;
          bestEdge = { x: px, y: py };
        }
      }
      if (bestEdge) return { ...bestEdge, kind: 'edge' };

      return null;
    },
    [snapEnabled, snapIndex, viewBox.w]
  );

  const zoomBy = useCallback((factor: number, anchorX?: number, anchorY?: number) => {
    setViewBox((prev) => {
      const nextW = Math.min(9000, Math.max(35, prev.w * factor));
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
  }, []);

  const toWorldPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    return {
      x: viewBox.x + relX * viewBox.w,
      y: viewBox.y + relY * viewBox.h,
    };
  };

  // Non-passive native wheel listener so trackpad pinch & wheel never hijack page zoom/scroll
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const vb = viewBoxRef.current;
      const relX = (e.clientX - rect.left) / rect.width;
      const relY = (e.clientY - rect.top) / rect.height;
      const ptX = vb.x + relX * vb.w;
      const ptY = vb.y + relY * vb.h;
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      zoomBy(factor, ptX, ptY);
    };
    svg.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onNativeWheel);
  }, [zoomBy]);

  const beginPinchIfReady = () => {
    if (activePointersRef.current.size !== 2) return;
    const pts = Array.from(activePointersRef.current.values());
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const dist = Math.max(8, Math.hypot(dx, dy));
    const midX = (pts[0].x + pts[1].x) * 0.5;
    const midY = (pts[0].y + pts[1].y) * 0.5;
    pinchStartRef.current = {
      dist,
      midX,
      midY,
      vb: { ...viewBoxRef.current },
    };
    // Cancel any active single-finger pan or gizmo drag so fingers never fight each other
    panStartRef.current = null;
    setIsPanning(false);
    if (gizmoDragRef.current) {
      gizmoDragRef.current = null;
      isDraggingGizmoRef.current = false;
      setActiveGizmoId(null);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointers
    }

    // Two-finger pinch-to-zoom takes immediate priority over measure/pan/gizmo
    if (activePointersRef.current.size === 2) {
      e.preventDefault();
      beginPinchIfReady();
      return;
    }
    if (activePointersRef.current.size > 2) return;

    if (measureActive && !readOnlyPhone) {
      const rawPt = toWorldPoint(e.clientX, e.clientY);
      const snapped = findSnapPoint(rawPt);
      const pt = snapped ? { x: snapped.x, y: snapped.y } : rawPt;
      setMeasurePts((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
      setMeasureHover(null);
      return;
    }

    const vb = viewBoxRef.current;
    setIsPanning(true);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      vbX: vb.x,
      vbY: vb.y,
      vbW: vb.w,
      vbH: vb.h,
    };
  };

  const beginGizmoDrag = (
    e: React.PointerEvent<SVGGElement>,
    spec: Omit<NonNullable<typeof gizmoDragRef.current>, 'startX' | 'startY' | 'didRecordUndo'>
  ) => {
    if (e.button !== 0 || !onUpdateParams || readOnlyPhone) return;
    e.stopPropagation();
    e.preventDefault();
    const pt = toWorldPoint(e.clientX, e.clientY);
    svgRef.current?.setPointerCapture(e.pointerId);
    isDraggingGizmoRef.current = true;
    gizmoDragRef.current = {
      ...spec,
      startX: pt.x,
      startY: pt.y,
      didRecordUndo: false,
    };
    setActiveGizmoId(spec.id);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Anchored two-finger pinch zoom + simultaneous pan (zero oscillation, fixed start snapshot)
    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const start = pinchStartRef.current;
      const scale = start.dist / dist;
      const nextW = Math.min(9000, Math.max(35, start.vb.w * scale));
      const nextH = (nextW / start.vb.w) * start.vb.h;

      const startMidRelX = (start.midX - rect.left) / rect.width;
      const startMidRelY = (start.midY - rect.top) / rect.height;
      const worldAnchorX = start.vb.x + startMidRelX * start.vb.w;
      const worldAnchorY = start.vb.y + startMidRelY * start.vb.h;

      const curMidRelX = (midX - rect.left) / rect.width;
      const curMidRelY = (midY - rect.top) / rect.height;

      setViewBox({
        x: worldAnchorX - curMidRelX * nextW,
        y: worldAnchorY - curMidRelY * nextH,
        w: nextW,
        h: nextH,
      });
      return;
    }

    const rawPt = toWorldPoint(e.clientX, e.clientY);
    let activePt = rawPt;

    // Active 2D Gizmo Dragging (updates params, StageDrawer, and 3D preview live)
    const drag = gizmoDragRef.current;
    if (drag && onUpdateParams) {
      const dx = rawPt.x - drag.startX;
      const dy = rawPt.y - drag.startY;
      const snapStep = e.shiftKey ? 5 : 0.5;
      const roundVal = (v: number) => Math.round(v / snapStep) * snapStep;
      const recordUndo = !drag.didRecordUndo;
      drag.didRecordUndo = true;

      if (drag.kind === 'dim-length') {
        const delta = drag.id === 'length-y' ? dy : dx;
        const next = Math.max(drag.min, Math.min(drag.max, roundVal(drag.startParam + delta * drag.sign * drag.scale)));
        onUpdateParams({ length: next }, recordUndo);
      } else if (drag.kind === 'dim-width') {
        const delta = drag.id === 'width-x' ? dx : dy;
        const next = Math.max(drag.min, Math.min(drag.max, roundVal(drag.startParam + delta * drag.sign * drag.scale)));
        onUpdateParams({ width: next }, recordUndo);
      } else if (drag.kind === 'dim-height') {
        const delta = drag.id === 'height-x' ? dx : dy;
        const next = Math.max(drag.min, Math.min(drag.max, roundVal(drag.startParam + delta * drag.sign * drag.scale)));
        onUpdateParams({ height: next }, recordUndo);
      } else if (drag.kind === 'win-move') {
        const offX = Math.max(-drag.maxOffX, Math.min(drag.maxOffX, roundVal(drag.startWinOffX + dx)));
        const offY = Math.max(-drag.maxOffY, Math.min(drag.maxOffY, roundVal(drag.startWinOffY + dy)));
        onUpdateParams({ windowOffsetX: offX, windowOffsetY: offY }, recordUndo);
      } else if (drag.kind === 'win-len-e' || drag.kind === 'win-len-w') {
        const s = drag.kind === 'win-len-e' ? 1 : -1;
        const nextLen = Math.max(6, Math.min(drag.maxWinLen, roundVal(drag.startWinLen + dx * s * 2)));
        onUpdateParams({ windowLength: nextLen }, recordUndo);
      } else if (drag.kind === 'win-wid-s' || drag.kind === 'win-wid-n') {
        const s = drag.kind === 'win-wid-s' ? 1 : -1;
        const nextWid = Math.max(6, Math.min(drag.maxWinWid, roundVal(drag.startWinWid + dy * s * 2)));
        onUpdateParams({ windowWidth: nextWid }, recordUndo);
      } else if (drag.kind === 'win-corner-se') {
        const nextLen = Math.max(6, Math.min(drag.maxWinLen, roundVal(drag.startWinLen + dx * 2)));
        const nextWid = Math.max(6, Math.min(drag.maxWinWid, roundVal(drag.startWinWid + dy * 2)));
        onUpdateParams({ windowLength: nextLen, windowWidth: nextWid }, recordUndo);
      } else if (drag.kind === 'win-radius-e' || drag.kind === 'win-radius-n') {
        const delta = drag.kind === 'win-radius-e' ? dx : -dy;
        const maxDia = Math.min(drag.maxWinLen, drag.maxWinWid);
        const nextDia = Math.max(6, Math.min(maxDia, roundVal(drag.startWinLen + delta * 2)));
        onUpdateParams({ windowLength: nextDia, windowWidth: nextDia }, recordUndo);
      } else if (drag.kind === 'rsc-handle-move') {
        const minY = drag.minOffY ?? -drag.maxOffY;
        const nextOffY = Math.max(minY, Math.min(drag.maxOffY, roundVal(drag.startWinOffY + dy)));
        onUpdateParams({ rscHandleOffsetY: nextOffY }, recordUndo);
      } else if (drag.kind === 'rsc-handle-w-e' || drag.kind === 'rsc-handle-w-w') {
        const s = drag.kind === 'rsc-handle-w-e' ? 1 : -1;
        const nextW = Math.max(20, Math.min(drag.maxWinLen, roundVal(drag.startWinLen + dx * s * 2)));
        onUpdateParams({ rscHandleWidth: nextW }, recordUndo);
      } else if (drag.kind === 'rsc-handle-h-n' || drag.kind === 'rsc-handle-h-s') {
        const s = drag.kind === 'rsc-handle-h-s' ? 1 : -1;
        const nextH = Math.max(10, Math.min(drag.maxWinWid, roundVal(drag.startWinWid + dy * s * 2)));
        onUpdateParams({ rscHandleHeight: nextH }, recordUndo);
      } else if (drag.kind === 'rsc-corner-move') {
        const minX = drag.minOffX ?? 0;
        const minY = drag.minOffY ?? 0;
        // Front-right corner anchor: dragging left increases insetX, dragging up increases insetY
        const nextInsetX = Math.max(minX, Math.min(drag.maxOffX, roundVal(drag.startWinOffX - dx)));
        const nextInsetY = Math.max(minY, Math.min(drag.maxOffY, roundVal(drag.startWinOffY - dy)));
        onUpdateParams({ rscCornerSlotInsetX: nextInsetX, rscCornerSlotInsetY: nextInsetY }, recordUndo);
      } else if (drag.kind === 'rsc-corner-w-w') {
        const nextW = Math.max(14, Math.min(drag.maxWinLen, roundVal(drag.startWinLen - dx * 2)));
        onUpdateParams({ rscCornerSlotWidth: nextW }, recordUndo);
      } else if (drag.kind === 'rsc-corner-h-n') {
        const nextH = Math.max(8, Math.min(drag.maxWinWid, roundVal(drag.startWinWid - dy * 2)));
        onUpdateParams({ rscCornerSlotHeight: nextH }, recordUndo);
      }

      if (cursorRef.current) {
        const relX = formatDim(rawPt.x - activeBounds.minX, params.unit, 1);
        const relY = formatDim(rawPt.y - activeBounds.minY, params.unit, 1);
        cursorRef.current.textContent = `${relX}, ${relY} ${params.unit}`;
      }
      return;
    }

    if (measureActive && !readOnlyPhone) {
      const snapped = findSnapPoint(rawPt);
      if (snapped) activePt = { x: snapped.x, y: snapped.y };
      setSnapTarget((prev) => {
        if (!prev && !snapped) return prev;
        if (
          prev &&
          snapped &&
          prev.kind === snapped.kind &&
          Math.abs(prev.x - snapped.x) < 1e-3 &&
          Math.abs(prev.y - snapped.y) < 1e-3
        ) {
          return prev;
        }
        return snapped;
      });
      if (measurePts.length === 1) {
        setMeasureHover(activePt);
      }
    }

    if (cursorRef.current) {
      const relX = formatDim(activePt.x - activeBounds.minX, params.unit, 1);
      const relY = formatDim(activePt.y - activeBounds.minY, params.unit, 1);
      cursorRef.current.textContent = `${relX}, ${relY} ${params.unit}`;
    }

    if (isPanning && panStartRef.current) {
      const start = panStartRef.current;
      const dxWorld = ((e.clientX - start.clientX) / rect.width) * start.vbW;
      const dyWorld = ((e.clientY - start.clientY) / rect.height) * start.vbH;
      setViewBox((prev) => ({
        ...prev,
        x: start.vbX - dxWorld,
        y: start.vbY - dyWorld,
      }));
    }
  };

  const handlePointerLeave = () => {
    if (measureActive) {
      setSnapTarget(null);
      if (measurePts.length === 1) setMeasureHover(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }

    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (gizmoDragRef.current && activePointersRef.current.size === 0) {
      gizmoDragRef.current = null;
      isDraggingGizmoRef.current = false;
      setActiveGizmoId(null);
      return;
    }

    // Smooth 2→1 finger handoff so lifting one finger never causes a jump
    if (activePointersRef.current.size === 1) {
      const [rem] = Array.from(activePointersRef.current.values());
      const vb = viewBoxRef.current;
      setIsPanning(true);
      panStartRef.current = {
        clientX: rem.x,
        clientY: rem.y,
        vbX: vb.x,
        vbY: vb.y,
        vbW: vb.w,
        vbH: vb.h,
      };
      return;
    }

    if (isPanning || panStartRef.current) {
      setIsPanning(false);
      panStartRef.current = null;
    }
  };

  const handleCanvasKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const step = (e.shiftKey ? 0.2 : 0.08) * viewBox.w;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setViewBox((prev) => ({ ...prev, x: prev.x - step }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setViewBox((prev) => ({ ...prev, x: prev.x + step }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setViewBox((prev) => ({ ...prev, y: prev.y - step }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setViewBox((prev) => ({ ...prev, y: prev.y + step }));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomBy(0.8);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomBy(1.25);
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      fitToViewport();
    }
  };

  const baseStroke = useMemo(() => Math.max(0.32, viewBox.w * 0.00145), [viewBox.w]);

  const zoomPercent = useMemo(() => {
    const cw = containerRef.current?.clientWidth || 1200;
    return Math.round((cw / (viewBox.w * 3.7795)) * 100);
  }, [viewBox.w]);

  const strokeColorFor = (layer: LayerName) => {
    const meta = LAYER_META.find((m) => m.id === layer);
    if (isPreviewing && layer === 'CUT') return '#1d4ed8';
    return darkCanvas ? meta?.strokeDark ?? '#93c5fd' : meta?.strokeLight ?? '#dc2626';
  };

  const dashFor = (layer: LayerName) => {
    if (isPreviewing && layer === 'CUT') return `${baseStroke * 5} ${baseStroke * 2.5}`;
    if (layer === 'CREASE') return `${baseStroke * 5} ${baseStroke * 3}`;
    if (layer === 'FOLD') return `${baseStroke * 2.4} ${baseStroke * 1.8}`;
    if (layer === 'V_GROOVE') return `${baseStroke * 6} ${baseStroke * 2} ${baseStroke * 1.4} ${baseStroke * 2}`;
    if (layer === 'ADVERT_ZONE') return `${baseStroke * 4} ${baseStroke * 2.5}`;
    if (layer === 'BLEED') return `${baseStroke * 1.6} ${baseStroke * 2.4}`;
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
    const aW = 0.75;

    const midX = (p1x + p2x) / 2 + nx * (dim.offset >= 0 ? 2.6 : -2.6);
    const midY = (p1y + p2y) / 2 + ny * (dim.offset >= 0 ? 2.6 : -2.6);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle > 90 || angle < -90) angle += 180;

    const col = strokeColorFor('DIMENSIONS');

    return (
      <g key={`dim-${idx}`} stroke={col} strokeWidth={baseStroke * 0.62} fill="none">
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
          fill={darkCanvas ? '#cbd5e1' : '#4a5056'}
          stroke="none"
          fontFamily="IBM Plex Mono, monospace"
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

  const activeMeasureEnd = measurePts[1] ?? measureHover;
  const measureDxMm =
    measurePts[0] && activeMeasureEnd ? Math.abs(activeMeasureEnd.x - measurePts[0].x) : null;
  const measureDyMm =
    measurePts[0] && activeMeasureEnd ? Math.abs(activeMeasureEnd.y - measurePts[0].y) : null;
  const measureDistMm =
    measurePts[0] && activeMeasureEnd
      ? Math.hypot(activeMeasureEnd.x - measurePts[0].x, activeMeasureEnd.y - measurePts[0].y)
      : null;

  const comp = dieline.compensationSummary;
  const u = params.unit;
  const activeIssueId = hoveredIssueId ?? focusedIssueId;
  const badgeScale = Math.max(1.2, viewBox.w / 460);

  // Memoize embedded wrap artwork so hover/snap/measure updates never re-map images or text
  const wrapArtworkLayer = useMemo(() => {
    if (!wrapDesigns) return null;

    const renderFillDef = (
      defId: string,
      fillSpec: WrapFillSpec | undefined,
      fallbackColor: string,
      userSpaceBounds?: { x: number; y: number; w: number; h: number }
    ): { defNode: React.ReactNode; paintAttr: string } => {
      if (!fillSpec && fallbackColor === 'transparent') {
        return { defNode: null, paintAttr: 'none' };
      }
      const resolved = resolveFillSpec(fillSpec, fallbackColor);
      if (resolved.mode === 'solid') {
        return { defNode: null, paintAttr: resolved.solidColor };
      }
      if (resolved.mode === 'gradient') {
        const sortedStops = [...(resolved.gradientStops ?? [])].sort(
          (a, b) => a.offset - b.offset
        );
        if (resolved.gradientKind === 'radial') {
          if (userSpaceBounds) {
            const cx = userSpaceBounds.x + userSpaceBounds.w * 0.5;
            const cy = userSpaceBounds.y + userSpaceBounds.h * 0.5;
            const r = Math.max(0.5, Math.hypot(userSpaceBounds.w, userSpaceBounds.h) * 0.5);
            return {
              paintAttr: `url(#${defId})`,
              defNode: (
                <radialGradient key={defId} id={defId} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={r}>
                  {sortedStops.map((s) => (
                    <stop key={s.id} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} />
                  ))}
                </radialGradient>
              ),
            };
          }
          return {
            paintAttr: `url(#${defId})`,
            defNode: (
              <radialGradient key={defId} id={defId} gradientUnits="objectBoundingBox" cx="50%" cy="50%" r="70%">
                {sortedStops.map((s) => (
                  <stop key={s.id} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} />
                ))}
              </radialGradient>
            ),
          };
        }
        const rad = (((resolved.gradientAngle ?? 135) - 90) * Math.PI) / 180;
        if (userSpaceBounds) {
          const cx = userSpaceBounds.x + userSpaceBounds.w * 0.5;
          const cy = userSpaceBounds.y + userSpaceBounds.h * 0.5;
          const halfSpan = Math.max(
            0.5,
            (Math.abs(userSpaceBounds.w * Math.cos(rad)) +
              Math.abs(userSpaceBounds.h * Math.sin(rad))) *
              0.5
          );
          const dx = Math.cos(rad) * halfSpan;
          const dy = Math.sin(rad) * halfSpan;
          return {
            paintAttr: `url(#${defId})`,
            defNode: (
              <linearGradient
                key={defId}
                id={defId}
                gradientUnits="userSpaceOnUse"
                x1={cx - dx}
                y1={cy - dy}
                x2={cx + dx}
                y2={cy + dy}
              >
                {sortedStops.map((s) => (
                  <stop key={s.id} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} />
                ))}
              </linearGradient>
            ),
          };
        }
        const x1 = 50 - Math.cos(rad) * 50;
        const y1 = 50 - Math.sin(rad) * 50;
        const x2 = 50 + Math.cos(rad) * 50;
        const y2 = 50 + Math.sin(rad) * 50;
        return {
          paintAttr: `url(#${defId})`,
          defNode: (
            <linearGradient
              key={defId}
              id={defId}
              gradientUnits="objectBoundingBox"
              x1={`${x1}%`}
              y1={`${y1}%`}
              x2={`${x2}%`}
              y2={`${y2}%`}
            >
              {sortedStops.map((s) => (
                <stop key={s.id} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} />
              ))}
            </linearGradient>
          ),
        };
      }
      const progUrl = getProgressiveFillDataUrl(resolved, 160, 120);
      if (progUrl) {
        if (userSpaceBounds) {
          const bw = Math.max(0.5, userSpaceBounds.w);
          const bh = Math.max(0.5, userSpaceBounds.h);
          return {
            paintAttr: `url(#${defId})`,
            defNode: (
              <pattern
                key={defId}
                id={defId}
                patternUnits="userSpaceOnUse"
                x={userSpaceBounds.x}
                y={userSpaceBounds.y}
                width={bw}
                height={bh}
              >
                <image href={progUrl} width={bw} height={bh} preserveAspectRatio="none" />
              </pattern>
            ),
          };
        }
        return {
          paintAttr: `url(#${defId})`,
          defNode: (
            <pattern
              key={defId}
              id={defId}
              patternUnits="objectBoundingBox"
              patternContentUnits="objectBoundingBox"
              width="1"
              height="1"
            >
              <image href={progUrl} width="1" height="1" preserveAspectRatio="none" />
            </pattern>
          ),
        };
      }
      return { defNode: null, paintAttr: resolved.solidColor };
    };

    return dieline.wrapPlacements.map((p, idx) => {
      const showArtwork =
        p.targetId === 'carton'
          ? visibleLayers.has('CUT') || visibleLayers.has('WRAP_CUT')
          : visibleLayers.has('WRAP_CUT');
      if (!showArtwork) return null;
      const design = wrapDesigns[p.targetId];
      const defaultColor = defaultWrapDesigns[p.targetId]?.paperColor ?? '#f8fafc';
      if (!design || !hasCustomWrapDesign(design, defaultColor)) return null;

      const localDefs: React.ReactNode[] = [];
      const stockDef = renderFillDef(
        `cad-wrap-stock-${idx}`,
        design.paperFill,
        design.paperColor || '#f8fafc'
      );
      if (stockDef.defNode) localDefs.push(stockDef.defNode);

      const renderedEls = design.elements.map((el) => {
        if (el.hidden) return null;
        const flipScale = el.flipX || el.flipY ? ` scale(${el.flipX ? -1 : 1} ${el.flipY ? -1 : 1})` : '';
        const tf = `translate(${p.centerX + el.x} ${p.centerY + el.y}) rotate(${el.rotation || 0})${flipScale}`;
        if (el.kind === 'rect') {
          const fillRes = renderFillDef(`cad-wrap-el-${idx}-${el.id}`, el.fill, el.color);
          if (fillRes.defNode) localDefs.push(fillRes.defNode);
          let strokeAttr: string | undefined;
          if (el.strokeWidth && el.strokeWidth > 0 && (el.strokeFill || el.strokeColor)) {
            const pad = el.strokeWidth * 0.5;
            const stRes = renderFillDef(
              `cad-wrap-st-${idx}-${el.id}`,
              el.strokeFill,
              el.strokeColor || '#182139',
              {
                x: -el.width / 2 - pad,
                y: -el.height / 2 - pad,
                w: el.width + el.strokeWidth,
                h: el.height + el.strokeWidth,
              }
            );
            if (stRes.defNode) localDefs.push(stRes.defNode);
            strokeAttr = stRes.paintAttr;
          }
          const blockGeo = el.contentBlock ? computeContentBlockGeometry(el) : null;
          let blockPaintAttr = blockGeo?.textColor;
          if (blockGeo && el.contentBlock?.textFill) {
            const blkRes = renderFillDef(
              `cad-wrap-blk-${idx}-${el.id}`,
              el.contentBlock.textFill,
              blockGeo.textColor,
              {
                x: -el.width / 2,
                y: -el.height / 2,
                w: el.width,
                h: el.height,
              }
            );
            if (blkRes.defNode) localDefs.push(blkRes.defNode);
            blockPaintAttr = blkRes.paintAttr;
          }
          return (
            <g key={el.id} transform={tf}>
              <rect
                x={-el.width / 2}
                y={-el.height / 2}
                width={el.width}
                height={el.height}
                rx={el.borderRadius ?? 0}
                fill={fillRes.paintAttr}
                stroke={strokeAttr}
                strokeWidth={el.strokeWidth && el.strokeWidth > 0 ? el.strokeWidth : undefined}
                strokeOpacity={el.strokeWidth && el.strokeWidth > 0 ? (el.strokeOpacity ?? 1) : undefined}
                fillOpacity={el.opacity ?? 1}
              />
              {blockGeo && (
                <g pointerEvents="none">
                  {blockGeo.lines.map((ln, li) => (
                    <line
                      key={`blk-ln-${li}`}
                      x1={ln.x1}
                      y1={ln.y1}
                      x2={ln.x2}
                      y2={ln.y2}
                      stroke={blockPaintAttr}
                      strokeOpacity={ln.opacity}
                      strokeWidth={ln.strokeWidth}
                    />
                  ))}
                  {blockGeo.texts.map((t, ti) => (
                    <text
                      key={`blk-tx-${ti}`}
                      x={t.x}
                      y={t.y}
                      fill={blockPaintAttr}
                      fillOpacity={t.opacity ?? 1}
                      fontSize={t.fontSize}
                      fontWeight={t.fontWeight}
                      fontFamily={t.fontFamily}
                      letterSpacing={t.letterSpacing ?? 0}
                      textAnchor={t.align === 'right' ? 'end' : 'start'}
                      dominantBaseline="central"
                    >
                      {t.text}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        }
        if (el.kind === 'ellipse') {
          const fillRes = renderFillDef(`cad-wrap-el-${idx}-${el.id}`, el.fill, el.color);
          if (fillRes.defNode) localDefs.push(fillRes.defNode);
          let strokeAttr: string | undefined;
          if (el.strokeWidth && el.strokeWidth > 0 && (el.strokeFill || el.strokeColor)) {
            const pad = el.strokeWidth * 0.5;
            const stRes = renderFillDef(
              `cad-wrap-st-${idx}-${el.id}`,
              el.strokeFill,
              el.strokeColor || '#182139',
              {
                x: -el.width / 2 - pad,
                y: -el.height / 2 - pad,
                w: el.width + el.strokeWidth,
                h: el.height + el.strokeWidth,
              }
            );
            if (stRes.defNode) localDefs.push(stRes.defNode);
            strokeAttr = stRes.paintAttr;
          }
          return (
            <ellipse
              key={el.id}
              cx={0}
              cy={0}
              rx={Math.max(0.5, el.width / 2)}
              ry={Math.max(0.5, el.height / 2)}
              fill={fillRes.paintAttr}
              stroke={strokeAttr}
              strokeWidth={el.strokeWidth && el.strokeWidth > 0 ? el.strokeWidth : undefined}
              strokeOpacity={el.strokeWidth && el.strokeWidth > 0 ? (el.strokeOpacity ?? 1) : undefined}
              fillOpacity={el.opacity ?? 1}
              transform={tf}
            />
          );
        }
        if (el.kind === 'line') {
          const lw = Math.max(0.25, el.height || el.strokeWidth || 0.6);
          const lnRes = renderFillDef(
            `cad-wrap-ln-${idx}-${el.id}`,
            el.fill,
            el.color || '#0F172A',
            { x: -el.width / 2, y: -lw / 2, w: el.width, h: lw }
          );
          if (lnRes.defNode) localDefs.push(lnRes.defNode);
          return (
            <line
              key={el.id}
              x1={-el.width / 2}
              y1={0}
              x2={el.width / 2}
              y2={0}
              stroke={lnRes.paintAttr}
              strokeWidth={lw}
              strokeLinecap="round"
              opacity={el.opacity ?? 1}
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
          const raw =
            el.textTransform === 'uppercase'
              ? el.text.toUpperCase()
              : el.textTransform === 'lowercase'
                ? el.text.toLowerCase()
                : el.textTransform === 'capitalize'
                  ? el.text.replace(/\b\w/g, (ch) => ch.toUpperCase())
                  : el.text;
          const lines = raw.split('\n');
          const fs = el.fontSize ?? 10;
          const lh = fs * (el.lineHeight ?? 1.2);
          const boxH = Math.max(fs * 1.15, (lines.length - 1) * lh + fs);
          const boxW = Math.max(fs, el.width);
          const txRes = renderFillDef(
            `cad-wrap-tx-${idx}-${el.id}`,
            el.fill,
            el.color || '#0F172A',
            { x: -boxW / 2, y: -boxH / 2, w: boxW, h: boxH }
          );
          if (txRes.defNode) localDefs.push(txRes.defNode);
          const align = el.textAlign ?? 'center';
          const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
          const ax = align === 'left' ? -el.width / 2 : align === 'right' ? el.width / 2 : 0;
          return (
            <text
              key={el.id}
              x={ax}
              y={-((lines.length - 1) * lh) / 2}
              fill={txRes.paintAttr}
              fillOpacity={el.opacity ?? 1}
              fontSize={fs}
              fontFamily={el.fontFamily ?? 'IBM Plex Sans, sans-serif'}
              fontWeight={el.fontWeight ?? '700'}
              letterSpacing={el.letterSpacing ?? 0}
              textAnchor={anchor}
              dominantBaseline="central"
              transform={tf}
            >
              {lines.map((lineStr, li) => (
                <tspan key={li} x={ax} dy={li === 0 ? 0 : lh}>
                  {lineStr || ' '}
                </tspan>
              ))}
            </text>
          );
        }
        return null;
      });

      return (
        <g key={`wrap-art-${p.targetId}-${idx}`} clipPath={`url(#cad-wrap-clip-${idx})`} pointerEvents="none">
          {localDefs.length > 0 && <defs>{localDefs}</defs>}
          <rect
            x={p.centerX - p.width / 2 - 2}
            y={p.centerY - p.height / 2 - 2}
            width={p.width + 4}
            height={p.height + 4}
            fill={stockDef.paintAttr}
          />
          {renderedEls}
        </g>
      );
    });
  }, [wrapDesigns, dieline.wrapPlacements, visibleLayers, defaultWrapDesigns]);

  // Subtle red/blue/green drafting zone fills on the white 2D sheet (exact closed outlines)
  const dielineZonesLayer = useMemo(() => {
    const buildLayerClosedPath = (layer: LayerName): string => {
      if (!visibleLayers.has(layer)) return '';
      type Seg = {
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        r?: number;
        largeArc?: number;
        sweep?: number;
      };
      const segs: Seg[] = [];
      const circles: Array<{ cx: number; cy: number; r: number }> = [];

      for (const e of dieline.entities) {
        if (e.layer !== layer) continue;
        if (e.kind === 'line') {
          if (Math.hypot(e.x2 - e.x1, e.y2 - e.y1) > 1e-4) {
            segs.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 });
          }
        } else if (e.kind === 'arc') {
          const x1 = e.cx + e.r * Math.cos(e.startAngle);
          const y1 = e.cy + e.r * Math.sin(e.startAngle);
          const x2 = e.cx + e.r * Math.cos(e.endAngle);
          const y2 = e.cy + e.r * Math.sin(e.endAngle);
          if (Math.hypot(x2 - x1, y2 - y1) > 1e-4) {
            segs.push({
              x1,
              y1,
              x2,
              y2,
              r: e.r,
              largeArc: Math.abs(e.endAngle - e.startAngle) > Math.PI ? 1 : 0,
              sweep: e.endAngle > e.startAngle ? 1 : 0,
            });
          }
        } else if (e.kind === 'circle' && e.r > 1e-4) {
          circles.push({ cx: e.cx, cy: e.cy, r: e.r });
        }
      }

      const used = new Array<boolean>(segs.length).fill(false);
      const tol = 0.25;
      const parts: string[] = [];

      for (let i = 0; i < segs.length; i++) {
        if (used[i]) continue;
        used[i] = true;
        const first = segs[i];
        const startX = first.x1;
        const startY = first.y1;
        let curX = first.x2;
        let curY = first.y2;
        let d = `M ${startX} ${startY}`;
        d += first.r != null
          ? ` A ${first.r} ${first.r} 0 ${first.largeArc} ${first.sweep} ${first.x2} ${first.y2}`
          : ` L ${first.x2} ${first.y2}`;

        let closed = Math.hypot(curX - startX, curY - startY) <= tol;
        while (!closed) {
          let bestIdx = -1;
          let bestRev = false;
          let bestDist = tol;
          for (let j = 0; j < segs.length; j++) {
            if (used[j]) continue;
            const s = segs[j];
            const dStart = Math.hypot(s.x1 - curX, s.y1 - curY);
            if (dStart < bestDist) {
              bestDist = dStart;
              bestIdx = j;
              bestRev = false;
            }
            const dEnd = Math.hypot(s.x2 - curX, s.y2 - curY);
            if (dEnd < bestDist) {
              bestDist = dEnd;
              bestIdx = j;
              bestRev = true;
            }
          }
          if (bestIdx === -1) break;
          used[bestIdx] = true;
          const next = segs[bestIdx];
          if (!bestRev) {
            d += next.r != null
              ? ` A ${next.r} ${next.r} 0 ${next.largeArc} ${next.sweep} ${next.x2} ${next.y2}`
              : ` L ${next.x2} ${next.y2}`;
            curX = next.x2;
            curY = next.y2;
          } else {
            d += next.r != null
              ? ` A ${next.r} ${next.r} 0 ${next.largeArc} ${next.sweep ? 0 : 1} ${next.x1} ${next.y1}`
              : ` L ${next.x1} ${next.y1}`;
            curX = next.x1;
            curY = next.y1;
          }
          if (Math.hypot(curX - startX, curY - startY) <= tol) {
            closed = true;
          }
        }
        // Only fill genuinely closed contours so open/nonrectangular partial lines never shade outside
        if (closed) {
          parts.push(`${d} Z`);
        }
      }

      for (const c of circles) {
        parts.push(
          `M ${c.cx - c.r} ${c.cy} A ${c.r} ${c.r} 0 1 0 ${c.cx + c.r} ${c.cy} A ${c.r} ${c.r} 0 1 0 ${c.cx - c.r} ${c.cy} Z`
        );
      }

      return parts.join(' ');
    };

    const bleedPath = buildLayerClosedPath('BLEED');
    const safePath = buildLayerClosedPath('ADVERT_ZONE');
    const showCutTint = visibleLayers.has('CUT') || visibleLayers.has('WRAP_CUT');
    const showPanelTint = visibleLayers.has('CREASE') || visibleLayers.has('FOLD');

    return (
      <g pointerEvents="none">
        {bleedPath && (
          <path
            d={bleedPath}
            fillRule="evenodd"
            fill={darkCanvas ? '#22c55e' : '#16a34a'}
            fillOpacity={darkCanvas ? 0.08 : 0.045}
          />
        )}
        {safePath && (
          <path
            d={safePath}
            fillRule="evenodd"
            fill={darkCanvas ? '#4ade80' : '#16a34a'}
            fillOpacity={darkCanvas ? 0.11 : 0.065}
          />
        )}
        {dieline.wrapPlacements.map((p, idx) => {
          const pts = p.outline.map(([px, py]) => `${px},${py}`).join(' ');
          return (
            <polygon
              key={`zone-poly-${p.targetId}-${idx}`}
              points={pts}
              fill={
                showCutTint && p.targetId !== 'carton'
                  ? darkCanvas ? '#ef4444' : '#dc2626'
                  : showPanelTint
                    ? darkCanvas ? '#3b82f6' : '#1d4ed8'
                    : 'none'
              }
              fillOpacity={darkCanvas ? 0.06 : 0.03}
            />
          );
        })}
      </g>
    );
  }, [dieline.entities, dieline.wrapPlacements, visibleLayers, darkCanvas]);

  // Memoize primary CAD dieline entities so snap & hover state updates stay 60fps
  const cadEntitiesLayer = useMemo(() => {
    return dieline.entities.map((e, idx) => {
      if (!visibleLayers.has(e.layer)) return null;
      if (e.kind === 'text' && e.layer !== 'TITLE_BLOCK' && !showPanelLabels) return null;
      const col = strokeColorFor(e.layer);
      const isWrapLine = e.kind === 'line' && Boolean(e.isWrapCrease);
      const dash = isWrapLine ? `${baseStroke * 3} ${baseStroke * 2.5}` : dashFor(e.layer);
      const sw = isWrapLine
        ? baseStroke * 0.5
        : e.layer === 'CUT' || e.layer === 'WRAP_CUT'
          ? baseStroke * 1.15
          : e.layer === 'TITLE_BLOCK'
            ? baseStroke * 0.85
            : baseStroke * 0.82;

      if (e.kind === 'line') {
        return (
          <line
            key={idx}
            x1={e.x1}
            y1={e.y1}
            x2={e.x2}
            y2={e.y2}
            stroke={col}
            strokeOpacity={isWrapLine ? 0.25 : 1}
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
        return (
          <text
            key={idx}
            x={e.x}
            y={e.y}
            fill={darkCanvas ? '#93c5fd' : '#1e40af'}
            fontFamily="IBM Plex Mono, monospace"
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
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dieline.entities, visibleLayers, showPanelLabels, darkCanvas, isPreviewing, baseStroke]);

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 min-w-0 min-h-0 h-full overflow-hidden select-none touch-none ${
        darkCanvas ? 'bg-[#0f172a]' : 'bg-[#e9eef7] dark:bg-[#141a2b]'
      } ${isPreviewing ? 'ring-2 ring-inset ring-[#304bb6]/60' : ''}`}
    >
      {/* Hero Full-Viewport SVG Canvas */}
      <svg
        ref={svgRef}
        tabIndex={0}
        role="img"
        aria-label={`Interactive dieline for ${params.partName}, ${formatDim(params.length, u, 0)} by ${formatDim(params.width, u, 0)} by ${formatDim(params.height, u, 0)} ${u}. Use arrow keys to pan, plus and minus to zoom, F to fit.`}
        className={`w-full h-full block touch-none focus:outline-none ${
          measureActive && !readOnlyPhone
            ? 'fc-cursor-crosshair'
            : isPanning
              ? 'fc-cursor-grabbing'
              : 'fc-cursor-grab'
        }`}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleCanvasKeyDown}
      >
        <defs>
          <pattern id="fc-grid-minor" width="10" height="10" patternUnits="userSpaceOnUse">
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke={darkCanvas ? '#24304a' : '#eef2f6'}
              strokeWidth={baseStroke * 0.4}
            />
          </pattern>
          <pattern id="fc-grid-major" width="50" height="50" patternUnits="userSpaceOnUse">
            <rect width="50" height="50" fill="url(#fc-grid-minor)" />
            <path
              d="M 50 0 L 0 0 0 50"
              fill="none"
              stroke={darkCanvas ? '#33415c' : '#dce4ee'}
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

        {/* Sheet paper backdrop — pure white sheet on 2D bench */}
        <rect
          x={activeBounds.minX}
          y={activeBounds.minY}
          width={activeBounds.width}
          height={activeBounds.height}
          fill={darkCanvas ? '#111827' : '#ffffff'}
          stroke={darkCanvas ? '#334155' : '#cbd5e1'}
          strokeWidth={baseStroke * 0.75}
        />

        {showGrid && (
          <rect
            x={activeBounds.minX}
            y={activeBounds.minY}
            width={activeBounds.width}
            height={activeBounds.height}
            fill="url(#fc-grid-major)"
            pointerEvents="none"
          />
        )}

        {/* Red / Blue / Green drafting zones */}
        {dielineZonesLayer}

        {/* Embedded Wrap Artwork (memoized) */}
        {wrapArtworkLayer}

        {/* Primary CAD Dieline Entities (memoized) */}
        {cadEntitiesLayer}

        {/* Inline Crease Compensation Annotations on Actual Fold Axes */}
        {showCreaseAnnotations &&
          !validation.isInvalidGeometry &&
          validation.creaseAnnotations.map((ann) => {
            const boxW = Math.max(54, ann.label.length * 4.4) * badgeScale * 0.55;
            const boxH = 14 * badgeScale * 0.55;
            const fontSize = 5.4 * badgeScale * 0.55;
            const offsetY = ann.orientation === 'h' ? -boxH * 1.15 : 0;
            const offsetX = ann.orientation === 'v' ? boxW * 0.62 : 0;
            return (
              <g
                key={ann.id}
                pointerEvents="none"
                className={thicknessJustChanged ? 'animate-crease-pulse' : undefined}
              >
                <line
                  x1={ann.x}
                  y1={ann.y}
                  x2={ann.x + offsetX}
                  y2={ann.y + offsetY}
                  stroke="#1d4ed8"
                  strokeWidth={baseStroke * 0.85}
                />
                <circle
                  cx={ann.x}
                  cy={ann.y}
                  r={baseStroke * 2.2}
                  fill="#1d4ed8"
                />
                <rect
                  x={ann.x + offsetX - boxW / 2}
                  y={ann.y + offsetY - boxH / 2}
                  width={boxW}
                  height={boxH}
                  rx={boxH * 0.25}
                  fill={darkCanvas ? '#101d3b' : '#eff4ff'}
                  stroke="#1d4ed8"
                  strokeWidth={baseStroke * 0.65}
                />
                <text
                  x={ann.x + offsetX}
                  y={ann.y + offsetY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={darkCanvas ? '#bfdbfe' : '#1e40af'}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize={fontSize}
                  fontWeight={600}
                >
                  {ann.label}
                </text>
              </g>
            );
          })}

        {/* Inline Structural Warnings Directly on Geometry */}
        {!validation.isInvalidGeometry &&
          validation.issues.map((issue) => {
            const isErr = issue.severity === 'error';
            const stroke = isErr ? '#dc2626' : '#15803d';
            const fillBg = isErr ? '#fef2f2' : '#f0fdf4';
            const r = 7.5 * badgeScale * 0.55;
            const isActive = activeIssueId === issue.id;
            const calloutW = Math.min(200, Math.max(96, issue.title.length * 4.2)) * badgeScale * 0.55;
            const calloutH = 16 * badgeScale * 0.55;
            return (
              <g
                key={issue.id}
                role="button"
                tabIndex={0}
                aria-label={`${isErr ? 'Error' : 'Warning'}: ${issue.title}. Press Enter to inspect and fix.`}
                onClick={(e) => {
                  e.stopPropagation();
                  onInspectIssue(issue);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onInspectIssue(issue);
                  }
                }}
                onMouseEnter={() => setHoveredIssueId(issue.id)}
                onMouseLeave={() => setHoveredIssueId(null)}
                onFocus={() => setHoveredIssueId(issue.id)}
                onBlur={() => setHoveredIssueId(null)}
                className="cursor-pointer focus:outline-none"
              >
                <circle
                  cx={issue.anchorX}
                  cy={issue.anchorY}
                  r={r * (isActive ? 1.45 : 1.25)}
                  fill={stroke}
                  fillOpacity={0.14}
                />
                <circle
                  cx={issue.anchorX}
                  cy={issue.anchorY}
                  r={r}
                  fill={fillBg}
                  stroke={stroke}
                  strokeWidth={baseStroke * 1.15}
                />
                <text
                  x={issue.anchorX}
                  y={issue.anchorY + r * 0.06}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={stroke}
                  fontFamily="IBM Plex Sans, sans-serif"
                  fontSize={r * 1.3}
                  fontWeight={700}
                >
                  !
                </text>
                {isActive && (
                  <g pointerEvents="none">
                    <rect
                      x={issue.anchorX - calloutW / 2}
                      y={issue.anchorY - r - calloutH - baseStroke * 2}
                      width={calloutW}
                      height={calloutH}
                      rx={calloutH * 0.25}
                      fill={darkCanvas ? '#181c20' : '#ffffff'}
                      stroke={stroke}
                      strokeWidth={baseStroke * 0.8}
                    />
                    <text
                      x={issue.anchorX}
                      y={issue.anchorY - r - calloutH / 2 - baseStroke * 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={darkCanvas ? '#f4f4f5' : '#111315'}
                      fontFamily="IBM Plex Sans, sans-serif"
                      fontSize={calloutH * 0.44}
                      fontWeight={600}
                    >
                      {issue.title}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

        {/* Point-to-point Measure Tool Overlay */}
        {measureActive && measurePts[0] && (
          <g pointerEvents="none">
            <circle cx={measurePts[0].x} cy={measurePts[0].y} r={baseStroke * 2.8} fill="#1d4ed8" />
            {activeMeasureEnd && (
              <>
                <line
                  x1={measurePts[0].x}
                  y1={measurePts[0].y}
                  x2={activeMeasureEnd.x}
                  y2={activeMeasureEnd.y}
                  stroke="#1d4ed8"
                  strokeWidth={baseStroke * 1.1}
                  strokeDasharray={`${baseStroke * 3} ${baseStroke * 2}`}
                />
                <circle cx={activeMeasureEnd.x} cy={activeMeasureEnd.y} r={baseStroke * 2.8} fill="#1d4ed8" />
                {measureDistMm !== null && (() => {
                  const midX = (measurePts[0].x + activeMeasureEnd.x) / 2;
                  const midY = (measurePts[0].y + activeMeasureEnd.y) / 2;
                  const label = `${formatDim(measureDistMm, u, 1)} ${u}  (ΔX ${formatDim(measureDxMm ?? 0, u, 1)}, ΔY ${formatDim(measureDyMm ?? 0, u, 1)})`;
                  const pillW = Math.max(54, label.length * 3.55) * badgeScale * 0.55;
                  const pillH = 14.5 * badgeScale * 0.55;
                  return (
                    <g>
                      <rect
                        x={midX - pillW / 2}
                        y={midY - pillH - baseStroke * 2.2}
                        width={pillW}
                        height={pillH}
                        rx={3.5 * badgeScale * 0.55}
                        fill="#1d4ed8"
                      />
                      <text
                        x={midX}
                        y={midY - pillH / 2 - baseStroke * 2.2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#ffffff"
                        fontFamily="IBM Plex Mono, monospace"
                        fontSize={5.2 * badgeScale * 0.55}
                        fontWeight={600}
                      >
                        {label}
                      </text>
                    </g>
                  );
                })()}
              </>
            )}
          </g>
        )}

        {/* High-Contrast Snap Indicator Reticle (Vertex / Midpoint / Face Center / Edge) */}
        {measureActive && snapEnabled && snapTarget && !readOnlyPhone && (() => {
          const r = 4.2 * badgeScale * 0.55;
          const sw = baseStroke * 1.3;
          const label =
            snapTarget.kind === 'vertex'
              ? 'Vertex'
              : snapTarget.kind === 'midpoint'
                ? 'Mid'
                : snapTarget.kind === 'face'
                  ? 'Center'
                  : 'Edge';
          const tagW = Math.max(24, label.length * 4.3 + 8) * badgeScale * 0.5;
          const tagH = 11 * badgeScale * 0.5;
          const tagY = snapTarget.y - r - tagH - baseStroke * 1.5;
          return (
            <g pointerEvents="none">
              {snapTarget.kind === 'vertex' && (
                <rect
                  x={snapTarget.x - r}
                  y={snapTarget.y - r}
                  width={r * 2}
                  height={r * 2}
                  fill="#fbfcff"
                  stroke="#304bb6"
                  strokeWidth={sw}
                />
              )}
              {snapTarget.kind === 'midpoint' && (
                <polygon
                  points={`${snapTarget.x},${snapTarget.y - r * 1.2} ${snapTarget.x + r * 1.2},${snapTarget.y} ${snapTarget.x},${snapTarget.y + r * 1.2} ${snapTarget.x - r * 1.2},${snapTarget.y}`}
                  fill="#fbfcff"
                  stroke="#304bb6"
                  strokeWidth={sw}
                />
              )}
              {snapTarget.kind === 'face' && (
                <>
                  <circle
                    cx={snapTarget.x}
                    cy={snapTarget.y}
                    r={r * 1.05}
                    fill="#fbfcff"
                    stroke="#304bb6"
                    strokeWidth={sw}
                  />
                  <line
                    x1={snapTarget.x - r * 0.6}
                    y1={snapTarget.y}
                    x2={snapTarget.x + r * 0.6}
                    y2={snapTarget.y}
                    stroke="#304bb6"
                    strokeWidth={sw * 0.85}
                  />
                  <line
                    x1={snapTarget.x}
                    y1={snapTarget.y - r * 0.6}
                    x2={snapTarget.x}
                    y2={snapTarget.y + r * 0.6}
                    stroke="#304bb6"
                    strokeWidth={sw * 0.85}
                  />
                </>
              )}
              {snapTarget.kind === 'edge' && (
                <>
                  <line
                    x1={snapTarget.x - r * 0.9}
                    y1={snapTarget.y - r * 0.9}
                    x2={snapTarget.x + r * 0.9}
                    y2={snapTarget.y + r * 0.9}
                    stroke="#304bb6"
                    strokeWidth={sw}
                  />
                  <line
                    x1={snapTarget.x + r * 0.9}
                    y1={snapTarget.y - r * 0.9}
                    x2={snapTarget.x - r * 0.9}
                    y2={snapTarget.y + r * 0.9}
                    stroke="#304bb6"
                    strokeWidth={sw}
                  />
                </>
              )}
              <rect
                x={snapTarget.x - tagW / 2}
                y={tagY}
                width={tagW}
                height={tagH}
                rx={tagH * 0.28}
                fill="#182139"
                fillOpacity={0.92}
              />
              <text
                x={snapTarget.x}
                y={tagY + tagH / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fbfcff"
                fontFamily="IBM Plex Mono, monospace"
                fontSize={4.8 * badgeScale * 0.5}
                fontWeight={600}
              >
                {label}
              </text>
            </g>
          );
        })()}
        {/* Interactive 2D Direct-Manipulation Gizmos (Package L/W/H & Die-Cut Window) */}
        {showGizmos &&
          !measureActive &&
          !readOnlyPhone &&
          !validation.isInvalidGeometry &&
          onUpdateParams &&
          dieline.gizmos && (() => {
            const gScale = badgeScale * 0.55;
            const handleR = 5.4 * gScale;
            const win = params.windowEnabled ? dieline.gizmos.window : undefined;
            const winDragging = activeGizmoId?.startsWith('win-');

            return (
              <g aria-label="Interactive dimension gizmos">
                {/* Package L / W / H Edge Handles */}
                {dieline.gizmos.dimensions.map((d) => {
                  const gizmoId = `${d.id}-${d.axis}`;
                  const isActive = activeGizmoId === gizmoId;
                  const isHovered = hoveredGizmoId === gizmoId;
                  const hot = isActive || isHovered;
                  const strokeCol = hot ? '#dc2626' : '#1d4ed8';
                  const currentVal =
                    d.id === 'length'
                      ? params.length
                      : d.id === 'width'
                        ? params.width
                        : params.height;
                  const dragKind =
                    d.id === 'length'
                      ? 'dim-length'
                      : d.id === 'width'
                        ? 'dim-width'
                        : 'dim-height';
                  const cursorType = d.axis === 'x' ? 'ew-resize' : 'ns-resize';
                  const pillW = Math.max(40, `${d.label} ${formatDim(currentVal, u, 1)} ${u}`.length * 3.7) * gScale;
                  const pillH = 12 * gScale;
                  const midX = (d.x1 + d.x2) / 2;
                  const midY = (d.y1 + d.y2) / 2;
                  const labelX = d.axis === 'x' ? d.x2 + d.sign * (pillW * 0.5 + handleR + 3 * gScale) : d.x2;
                  const labelY = d.axis === 'y' ? d.y2 + d.sign * (pillH * 0.5 + handleR + 3 * gScale) : d.y2;

                  return (
                    <g key={gizmoId} opacity={activeGizmoId && !isActive ? 0.35 : 1}>
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={d.x2}
                        y2={d.y2}
                        stroke={strokeCol}
                        strokeWidth={hot ? baseStroke * 1.45 : baseStroke * 0.9}
                        strokeOpacity={hot ? 0.85 : 0.38}
                        strokeDasharray={hot ? undefined : `${baseStroke * 3} ${baseStroke * 2.5}`}
                        pointerEvents="none"
                      />
                      {/* Small fixed anchor dot */}
                      <circle
                        cx={d.x1}
                        cy={d.y1}
                        r={handleR * 0.42}
                        fill={strokeCol}
                        fillOpacity={hot ? 0.9 : 0.45}
                        pointerEvents="none"
                      />
                      {/* Live value readout near mid-line when hot */}
                      {hot && (
                        <g pointerEvents="none">
                          <rect
                            x={midX - pillW / 2}
                            y={midY - pillH / 2}
                            width={pillW}
                            height={pillH}
                            rx={pillH * 0.35}
                            fill="#182139"
                            fillOpacity={0.94}
                          />
                          <text
                            x={midX}
                            y={midY}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#fbfcff"
                            fontFamily="IBM Plex Mono, monospace"
                            fontSize={5.2 * gScale}
                            fontWeight={600}
                          >
                            {`${d.label} ${formatDim(currentVal, u, 1)} ${u}`}
                          </text>
                        </g>
                      )}
                      {/* Draggable handle */}
                      <g
                        data-cursor={cursorType}
                        onPointerDown={(e) =>
                          beginGizmoDrag(e, {
                            id: gizmoId,
                            kind: dragKind,
                            startParam: currentVal,
                            startWinLen: 0,
                            startWinWid: 0,
                            startWinOffX: 0,
                            startWinOffY: 0,
                            maxWinLen: 0,
                            maxWinWid: 0,
                            maxOffX: 0,
                            maxOffY: 0,
                            sign: d.sign,
                            scale: d.scale,
                            min: d.min,
                            max: d.max,
                          })
                        }
                        onPointerEnter={() => setHoveredGizmoId(gizmoId)}
                        onPointerLeave={() => setHoveredGizmoId((prev) => (prev === gizmoId ? null : prev))}
                      >
                        {/* Generous invisible hit area */}
                        <circle cx={d.x2} cy={d.y2} r={handleR * 2.1} fill="transparent" />
                        <circle
                          cx={d.x2}
                          cy={d.y2}
                          r={hot ? handleR * 1.18 : handleR}
                          fill={hot ? '#b45309' : '#fbfcff'}
                          stroke={strokeCol}
                          strokeWidth={baseStroke * 1.25}
                        />
                        <text
                          x={d.x2}
                          y={d.y2}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={hot ? '#fbfcff' : '#182139'}
                          fontFamily="IBM Plex Sans, sans-serif"
                          fontSize={handleR * 1.05}
                          fontWeight={700}
                          pointerEvents="none"
                        >
                          {d.label}
                        </text>
                        {!hot && (
                          <text
                            x={labelX}
                            y={labelY}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={darkCanvas ? '#cbd4e5' : '#304bb6'}
                            fillOpacity={0.78}
                            fontFamily="IBM Plex Mono, monospace"
                            fontSize={4.2 * gScale}
                            fontWeight={600}
                            pointerEvents="none"
                          >
                            {formatDim(currentVal, u, 0)}
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}

                {/* Die-Cut Window Move & Resize Gizmo (Rectangular & Circular) */}
                {win && (
                  <g>
                    {/* Panel safe-zone reference frame while hovering or dragging window */}
                    {(winDragging || hoveredGizmoId?.startsWith('win-')) && (
                      <rect
                        x={win.panelCx - win.panelW / 2}
                        y={win.panelCy - win.panelH / 2}
                        width={win.panelW}
                        height={win.panelH}
                        fill="none"
                        stroke="#dc2626"
                        strokeOpacity={0.5}
                        strokeWidth={baseStroke * 0.9}
                        strokeDasharray={`${baseStroke * 4} ${baseStroke * 3}`}
                        pointerEvents="none"
                      />
                    )}

                    {/* Active Window Live Readout Badge */}
                    {(winDragging || hoveredGizmoId?.startsWith('win-')) && (() => {
                      const text =
                        activeGizmoId === 'win-move'
                          ? `POS ${(params.windowOffsetX ?? 0) >= 0 ? '+' : ''}${formatDim(params.windowOffsetX ?? 0, u, 1)}, ${(params.windowOffsetY ?? 0) >= 0 ? '+' : ''}${formatDim(params.windowOffsetY ?? 0, u, 1)} ${u}`
                          : win.shape === 'circle'
                            ? `Ø ${formatDim(win.radius * 2, u, 1)} ${u}`
                            : `${formatDim(win.length, u, 1)} × ${formatDim(win.width, u, 1)} ${u}`;
                      const w = Math.max(46, text.length * 3.7) * gScale;
                      const h = 12 * gScale;
                      const by = win.cy - win.width / 2 - h - handleR * 1.4;
                      return (
                        <g pointerEvents="none">
                          <rect
                            x={win.cx - w / 2}
                            y={by}
                            width={w}
                            height={h}
                            rx={h * 0.35}
                            fill="#182139"
                            fillOpacity={0.94}
                          />
                          <text
                            x={win.cx}
                            y={by + h / 2}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#fbfcff"
                            fontFamily="IBM Plex Mono, monospace"
                            fontSize={5.0 * gScale}
                            fontWeight={600}
                          >
                            {text}
                          </text>
                        </g>
                      );
                    })()}

                    {/* Center Move Handle */}
                    <g
                      data-cursor="move"
                      onPointerDown={(e) =>
                        beginGizmoDrag(e, {
                          id: 'win-move',
                          kind: 'win-move',
                          startParam: 0,
                          startWinLen: win.length,
                          startWinWid: win.width,
                          startWinOffX: params.windowOffsetX ?? 0,
                          startWinOffY: params.windowOffsetY ?? 0,
                          maxWinLen: win.maxLength,
                          maxWinWid: win.maxWidth,
                          maxOffX: win.maxOffX,
                          maxOffY: win.maxOffY,
                          sign: 1,
                          scale: 1,
                          min: 0,
                          max: 0,
                        })
                      }
                      onPointerEnter={() => setHoveredGizmoId('win-move')}
                      onPointerLeave={() => setHoveredGizmoId((prev) => (prev === 'win-move' ? null : prev))}
                    >
                      <circle cx={win.cx} cy={win.cy} r={handleR * 2.1} fill="transparent" />
                      <circle
                        cx={win.cx}
                        cy={win.cy}
                        r={handleR * (activeGizmoId === 'win-move' || hoveredGizmoId === 'win-move' ? 1.2 : 0.95)}
                        fill={activeGizmoId === 'win-move' || hoveredGizmoId === 'win-move' ? '#b45309' : '#fbfcff'}
                        stroke="#dc2626"
                        strokeWidth={baseStroke * 1.2}
                      />
                      <path
                        d={`M ${win.cx - handleR * 0.45} ${win.cy} H ${win.cx + handleR * 0.45} M ${win.cx} ${win.cy - handleR * 0.45} V ${win.cy + handleR * 0.45}`}
                        stroke={activeGizmoId === 'win-move' || hoveredGizmoId === 'win-move' ? '#fbfcff' : '#b45309'}
                        strokeWidth={baseStroke * 1.05}
                        strokeLinecap="round"
                        pointerEvents="none"
                      />
                    </g>

                    {/* Resize Handles — Circular vs Rectangular */}
                    {win.shape === 'circle' ? (
                      <>
                        {([
                          { id: 'win-radius-e', kind: 'win-radius-e' as const, x: win.cx + win.radius, y: win.cy, cursor: 'ew-resize' },
                          { id: 'win-radius-n', kind: 'win-radius-n' as const, x: win.cx, y: win.cy - win.radius, cursor: 'ns-resize' },
                        ]).map((h) => {
                          const hot = activeGizmoId === h.id || hoveredGizmoId === h.id;
                          return (
                            <g
                              key={h.id}
                              data-cursor={h.cursor}
                              onPointerDown={(e) =>
                                beginGizmoDrag(e, {
                                  id: h.id,
                                  kind: h.kind,
                                  startParam: 0,
                                  startWinLen: win.radius * 2,
                                  startWinWid: win.radius * 2,
                                  startWinOffX: params.windowOffsetX ?? 0,
                                  startWinOffY: params.windowOffsetY ?? 0,
                                  maxWinLen: win.maxLength,
                                  maxWinWid: win.maxWidth,
                                  maxOffX: win.maxOffX,
                                  maxOffY: win.maxOffY,
                                  sign: 1,
                                  scale: 2,
                                  min: 6,
                                  max: Math.min(win.maxLength, win.maxWidth),
                                })
                              }
                              onPointerEnter={() => setHoveredGizmoId(h.id)}
                              onPointerLeave={() => setHoveredGizmoId((prev) => (prev === h.id ? null : prev))}
                            >
                              <circle cx={h.x} cy={h.y} r={handleR * 1.9} fill="transparent" />
                              <circle
                                cx={h.x}
                                cy={h.y}
                                r={handleR * (hot ? 0.95 : 0.72)}
                                fill={hot ? '#b45309' : '#fbfcff'}
                                stroke="#dc2626"
                                strokeWidth={baseStroke * 1.15}
                              />
                            </g>
                          );
                        })}
                      </>
                    ) : (
                      <>
                        {([
                          { id: 'win-len-e', kind: 'win-len-e' as const, x: win.cx + win.length / 2, y: win.cy, cursor: 'ew-resize', corner: false },
                          { id: 'win-len-w', kind: 'win-len-w' as const, x: win.cx - win.length / 2, y: win.cy, cursor: 'ew-resize', corner: false },
                          { id: 'win-wid-n', kind: 'win-wid-n' as const, x: win.cx, y: win.cy - win.width / 2, cursor: 'ns-resize', corner: false },
                          { id: 'win-wid-s', kind: 'win-wid-s' as const, x: win.cx, y: win.cy + win.width / 2, cursor: 'ns-resize', corner: false },
                          { id: 'win-corner-se', kind: 'win-corner-se' as const, x: win.cx + win.length / 2, y: win.cy + win.width / 2, cursor: 'nwse-resize', corner: true },
                        ]).map((h) => {
                          const hot = activeGizmoId === h.id || hoveredGizmoId === h.id;
                          const s = handleR * (hot ? 1.55 : 1.25);
                          return (
                            <g
                              key={h.id}
                              data-cursor={h.cursor}
                              onPointerDown={(e) =>
                                beginGizmoDrag(e, {
                                  id: h.id,
                                  kind: h.kind,
                                  startParam: 0,
                                  startWinLen: win.length,
                                  startWinWid: win.width,
                                  startWinOffX: params.windowOffsetX ?? 0,
                                  startWinOffY: params.windowOffsetY ?? 0,
                                  maxWinLen: win.maxLength,
                                  maxWinWid: win.maxWidth,
                                  maxOffX: win.maxOffX,
                                  maxOffY: win.maxOffY,
                                  sign: 1,
                                  scale: 2,
                                  min: 6,
                                  max: win.maxLength,
                                })
                              }
                              onPointerEnter={() => setHoveredGizmoId(h.id)}
                              onPointerLeave={() => setHoveredGizmoId((prev) => (prev === h.id ? null : prev))}
                            >
                              <circle cx={h.x} cy={h.y} r={handleR * 1.9} fill="transparent" />
                              {h.corner ? (
                                <rect
                                  x={h.x - s / 2}
                                  y={h.y - s / 2}
                                  width={s}
                                  height={s}
                                  rx={s * 0.22}
                                  fill={hot ? '#b45309' : '#fbfcff'}
                                  stroke="#dc2626"
                                  strokeWidth={baseStroke * 1.2}
                                />
                              ) : (
                                <circle
                                  cx={h.x}
                                  cy={h.y}
                                  r={handleR * (hot ? 0.92 : 0.7)}
                                  fill={hot ? '#b45309' : '#fbfcff'}
                                  stroke="#dc2626"
                                  strokeWidth={baseStroke * 1.15}
                                />
                              )}
                            </g>
                          );
                        })}
                      </>
                    )}
                  </g>
                )}

                {/* FEFCO 0201 (RSC) Side Hand-Hold Slot Gizmo */}
                {dieline.gizmos.rscHandles && (() => {
                  const rh = dieline.gizmos.rscHandles;
                  const rhDragging = activeGizmoId?.startsWith('rsc-handle-');
                  const rhHovered = hoveredGizmoId?.startsWith('rsc-handle-');
                  const showInfo = rhDragging || rhHovered;
                  return (
                    <g opacity={activeGizmoId && !rhDragging ? 0.35 : 1}>
                      {showInfo && (
                        <rect
                          x={rh.panelCx - rh.panelW / 2}
                          y={rh.panelCy - rh.panelH / 2}
                          width={rh.panelW}
                          height={rh.panelH}
                          fill="none"
                          stroke="#dc2626"
                          strokeOpacity={0.5}
                          strokeWidth={baseStroke * 0.9}
                          strokeDasharray={`${baseStroke * 4} ${baseStroke * 3}`}
                          pointerEvents="none"
                        />
                      )}
                      {showInfo && (() => {
                        const text =
                          activeGizmoId === 'rsc-handle-move'
                            ? `HANDLE Y ${rh.offsetY >= 0 ? '+' : ''}${formatDim(rh.offsetY, u, 1)} ${u}`
                            : `HANDLE ${formatDim(rh.width, u, 1)} × ${formatDim(rh.height, u, 1)} ${u}`;
                        const pw = Math.max(54, text.length * 3.65) * gScale;
                        const ph = 12 * gScale;
                        const by = rh.cy - rh.height / 2 - ph - handleR * 1.3;
                        return (
                          <g pointerEvents="none">
                            <rect
                              x={rh.cx - pw / 2}
                              y={by}
                              width={pw}
                              height={ph}
                              rx={ph * 0.35}
                              fill="#182139"
                              fillOpacity={0.94}
                            />
                            <text
                              x={rh.cx}
                              y={by + ph / 2}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#fbfcff"
                              fontFamily="IBM Plex Mono, monospace"
                              fontSize={4.8 * gScale}
                              fontWeight={600}
                            >
                              {text}
                            </text>
                          </g>
                        );
                      })()}
                      {/* Vertical Position Move Handle */}
                      <g
                        data-cursor="ns-resize"
                        onPointerDown={(e) =>
                          beginGizmoDrag(e, {
                            id: 'rsc-handle-move',
                            kind: 'rsc-handle-move',
                            startParam: 0,
                            startWinLen: rh.width,
                            startWinWid: rh.height,
                            startWinOffX: 0,
                            startWinOffY: rh.offsetY,
                            maxWinLen: rh.maxWidth,
                            maxWinWid: rh.maxHeight,
                            maxOffX: 0,
                            maxOffY: rh.maxOffsetY,
                            minOffY: rh.minOffsetY,
                            sign: 1,
                            scale: 1,
                            min: rh.minOffsetY,
                            max: rh.maxOffsetY,
                          })
                        }
                        onPointerEnter={() => setHoveredGizmoId('rsc-handle-move')}
                        onPointerLeave={() => setHoveredGizmoId((prev) => (prev === 'rsc-handle-move' ? null : prev))}
                      >
                        <circle cx={rh.cx} cy={rh.cy} r={handleR * 2.0} fill="transparent" />
                        <circle
                          cx={rh.cx}
                          cy={rh.cy}
                          r={handleR * (activeGizmoId === 'rsc-handle-move' || hoveredGizmoId === 'rsc-handle-move' ? 1.15 : 0.86)}
                          fill={activeGizmoId === 'rsc-handle-move' || hoveredGizmoId === 'rsc-handle-move' ? '#b45309' : '#fbfcff'}
                          stroke="#dc2626"
                          strokeWidth={baseStroke * 1.15}
                        />
                        <path
                          d={`M ${rh.cx} ${rh.cy - handleR * 0.44} V ${rh.cy + handleR * 0.44} M ${rh.cx - handleR * 0.25} ${rh.cy - handleR * 0.22} L ${rh.cx} ${rh.cy - handleR * 0.44} L ${rh.cx + handleR * 0.25} ${rh.cy - handleR * 0.22} M ${rh.cx - handleR * 0.25} ${rh.cy + handleR * 0.22} L ${rh.cx} ${rh.cy + handleR * 0.44} L ${rh.cx + handleR * 0.25} ${rh.cy + handleR * 0.22}`}
                          fill="none"
                          stroke={activeGizmoId === 'rsc-handle-move' || hoveredGizmoId === 'rsc-handle-move' ? '#fbfcff' : '#b45309'}
                          strokeWidth={baseStroke * 0.95}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          pointerEvents="none"
                        />
                      </g>
                      {/* Width & Height Resize Handles */}
                      {([
                        { id: 'rsc-handle-w-e', kind: 'rsc-handle-w-e' as const, x: rh.cx + rh.width / 2, y: rh.cy, cursor: 'ew-resize' },
                        { id: 'rsc-handle-w-w', kind: 'rsc-handle-w-w' as const, x: rh.cx - rh.width / 2, y: rh.cy, cursor: 'ew-resize' },
                        { id: 'rsc-handle-h-n', kind: 'rsc-handle-h-n' as const, x: rh.cx, y: rh.cy - rh.height / 2, cursor: 'ns-resize' },
                        { id: 'rsc-handle-h-s', kind: 'rsc-handle-h-s' as const, x: rh.cx, y: rh.cy + rh.height / 2, cursor: 'ns-resize' },
                      ]).map((h) => {
                        const hot = activeGizmoId === h.id || hoveredGizmoId === h.id;
                        return (
                          <g
                            key={h.id}
                            data-cursor={h.cursor}
                            onPointerDown={(e) =>
                              beginGizmoDrag(e, {
                                id: h.id,
                                kind: h.kind,
                                startParam: 0,
                                startWinLen: rh.width,
                                startWinWid: rh.height,
                                startWinOffX: 0,
                                startWinOffY: rh.offsetY,
                                maxWinLen: rh.maxWidth,
                                maxWinWid: rh.maxHeight,
                                maxOffX: 0,
                                maxOffY: rh.maxOffsetY,
                                minOffY: rh.minOffsetY,
                                sign: 1,
                                scale: 2,
                                min: 10,
                                max: rh.maxWidth,
                              })
                            }
                            onPointerEnter={() => setHoveredGizmoId(h.id)}
                            onPointerLeave={() => setHoveredGizmoId((prev) => (prev === h.id ? null : prev))}
                          >
                            <circle cx={h.x} cy={h.y} r={handleR * 1.8} fill="transparent" />
                            <circle
                              cx={h.x}
                              cy={h.y}
                              r={handleR * (hot ? 0.88 : 0.62)}
                              fill={hot ? '#b45309' : '#fbfcff'}
                              stroke="#dc2626"
                              strokeWidth={baseStroke * 1.1}
                            />
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}

                {/* FEFCO 0201 (RSC) Long-Face Bottom Corner Slot Gizmo */}
                {dieline.gizmos.rscCornerSlots && (() => {
                  const cs = dieline.gizmos.rscCornerSlots;
                  const csDragging = activeGizmoId?.startsWith('rsc-corner-');
                  const csHovered = hoveredGizmoId?.startsWith('rsc-corner-');
                  const showInfo = csDragging || csHovered;
                  return (
                    <g opacity={activeGizmoId && !csDragging ? 0.35 : 1}>
                      {showInfo && (
                        <rect
                          x={cs.panelCx - cs.panelW / 2}
                          y={cs.panelCy - cs.panelH / 2}
                          width={cs.panelW}
                          height={cs.panelH}
                          fill="none"
                          stroke="#dc2626"
                          strokeOpacity={0.45}
                          strokeWidth={baseStroke * 0.9}
                          strokeDasharray={`${baseStroke * 4} ${baseStroke * 3}`}
                          pointerEvents="none"
                        />
                      )}
                      {showInfo && (() => {
                        const text =
                          activeGizmoId === 'rsc-corner-move'
                            ? `INSET ${formatDim(cs.insetX, u, 1)}, ${formatDim(cs.insetY, u, 1)} ${u}`
                            : `SLOT ${formatDim(cs.width, u, 1)} × ${formatDim(cs.height, u, 1)} ${u}`;
                        const pw = Math.max(54, text.length * 3.65) * gScale;
                        const ph = 12 * gScale;
                        const by = cs.cy - cs.height / 2 - ph - handleR * 1.3;
                        return (
                          <g pointerEvents="none">
                            <rect
                              x={cs.cx - pw / 2}
                              y={by}
                              width={pw}
                              height={ph}
                              rx={ph * 0.35}
                              fill="#182139"
                              fillOpacity={0.94}
                            />
                            <text
                              x={cs.cx}
                              y={by + ph / 2}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#fbfcff"
                              fontFamily="IBM Plex Mono, monospace"
                              fontSize={4.8 * gScale}
                              fontWeight={600}
                            >
                              {text}
                            </text>
                          </g>
                        );
                      })()}
                      {/* Corner Slot Move Handle */}
                      <g
                        data-cursor="move"
                        onPointerDown={(e) =>
                          beginGizmoDrag(e, {
                            id: 'rsc-corner-move',
                            kind: 'rsc-corner-move',
                            startParam: 0,
                            startWinLen: cs.width,
                            startWinWid: cs.height,
                            startWinOffX: cs.insetX,
                            startWinOffY: cs.insetY,
                            maxWinLen: cs.maxWidth,
                            maxWinWid: cs.maxHeight,
                            minOffX: cs.minInsetX,
                            maxOffX: cs.maxInsetX,
                            minOffY: cs.minInsetY,
                            maxOffY: cs.maxInsetY,
                            sign: 1,
                            scale: 1,
                            min: 0,
                            max: 0,
                          })
                        }
                        onPointerEnter={() => setHoveredGizmoId('rsc-corner-move')}
                        onPointerLeave={() => setHoveredGizmoId((prev) => (prev === 'rsc-corner-move' ? null : prev))}
                      >
                        <circle cx={cs.cx} cy={cs.cy} r={handleR * 1.9} fill="transparent" />
                        <circle
                          cx={cs.cx}
                          cy={cs.cy}
                          r={handleR * (activeGizmoId === 'rsc-corner-move' || hoveredGizmoId === 'rsc-corner-move' ? 1.12 : 0.78)}
                          fill={activeGizmoId === 'rsc-corner-move' || hoveredGizmoId === 'rsc-corner-move' ? '#b45309' : '#fbfcff'}
                          stroke="#dc2626"
                          strokeWidth={baseStroke * 1.1}
                        />
                        <path
                          d={`M ${cs.cx - handleR * 0.34} ${cs.cy} H ${cs.cx + handleR * 0.34} M ${cs.cx} ${cs.cy - handleR * 0.34} V ${cs.cy + handleR * 0.34}`}
                          stroke={activeGizmoId === 'rsc-corner-move' || hoveredGizmoId === 'rsc-corner-move' ? '#fbfcff' : '#b45309'}
                          strokeWidth={baseStroke * 0.95}
                          strokeLinecap="round"
                          pointerEvents="none"
                        />
                      </g>
                      {/* Width & Height Resize Handles */}
                      {([
                        { id: 'rsc-corner-w-w', kind: 'rsc-corner-w-w' as const, x: cs.cx - cs.width / 2, y: cs.cy, cursor: 'ew-resize' },
                        { id: 'rsc-corner-h-n', kind: 'rsc-corner-h-n' as const, x: cs.cx, y: cs.cy - cs.height / 2, cursor: 'ns-resize' },
                      ]).map((h) => {
                        const hot = activeGizmoId === h.id || hoveredGizmoId === h.id;
                        return (
                          <g
                            key={h.id}
                            data-cursor={h.cursor}
                            onPointerDown={(e) =>
                              beginGizmoDrag(e, {
                                id: h.id,
                                kind: h.kind,
                                startParam: 0,
                                startWinLen: cs.width,
                                startWinWid: cs.height,
                                startWinOffX: cs.insetX,
                                startWinOffY: cs.insetY,
                                maxWinLen: cs.maxWidth,
                                maxWinWid: cs.maxHeight,
                                minOffX: cs.minInsetX,
                                maxOffX: cs.maxInsetX,
                                minOffY: cs.minInsetY,
                                maxOffY: cs.maxInsetY,
                                sign: 1,
                                scale: 2,
                                min: 8,
                                max: cs.maxWidth,
                              })
                            }
                            onPointerEnter={() => setHoveredGizmoId(h.id)}
                            onPointerLeave={() => setHoveredGizmoId((prev) => (prev === h.id ? null : prev))}
                          >
                            <circle cx={h.x} cy={h.y} r={handleR * 1.7} fill="transparent" />
                            <circle
                              cx={h.x}
                              cy={h.y}
                              r={handleR * (hot ? 0.85 : 0.58)}
                              fill={hot ? '#b45309' : '#fbfcff'}
                              stroke="#dc2626"
                              strokeWidth={baseStroke * 1.1}
                            />
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}
              </g>
            );
          })()}
      </svg>

      {/* Top Feature Dock + Left-Side 3D Preview & Trust Readouts */}
      <div className="absolute top-3 left-3 right-3 flex flex-col items-start gap-2 pointer-events-none z-20">
        {/* Main Feature Toolbar at Top */}
        <div className="relative max-w-full pointer-events-auto">
          <div className="studio-dock rounded-xl px-1.5 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {!readOnlyPhone && (
              <>
                <button
                  type="button"
                  onClick={() => setShowGizmos((v) => !v)}
                  title="Toggle drag gizmos for L/W/H and die-cut window"
                  aria-pressed={showGizmos}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    showGizmos
                      ? 'bg-[#e2e9fa] dark:bg-[#262b33] text-[#182139] dark:text-white font-semibold'
                      : 'text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Gizmos</span>
                </button>

                <button
                  type="button"
                  onClick={onTogglePanelLabels}
                  title="Toggle panel labels (L)"
                  aria-pressed={showPanelLabels}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    showPanelLabels
                      ? 'bg-[#e2e9fa] dark:bg-[#262b33] text-[#182139] dark:text-white font-semibold'
                      : 'text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Labels</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleCreaseAnnotations}
                  title="Toggle crease compensation annotations (C)"
                  aria-pressed={showCreaseAnnotations}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    showCreaseAnnotations
                      ? 'bg-[#e2e9fa] dark:bg-[#262b33] text-[#182139] dark:text-white font-semibold'
                      : 'text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[11px] font-semibold">Δ</span>
                  <span className="hidden sm:inline">Crease</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMeasure}
                  title="Measure distance (M)"
                  aria-pressed={measureActive}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    measureActive
                      ? 'bg-[#304bb6] dark:bg-[#344ec0] text-[#fbfcff]'
                      : 'text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Measure</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLayersMenuOpen((v) => !v)}
                  aria-expanded={layersMenuOpen}
                  title="Toggle CAD layers"
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    layersMenuOpen
                      ? 'bg-[#dce4f2] dark:bg-[#262b33] text-[#182139] dark:text-white'
                      : 'text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Layers</span>
                </button>

                <span className="w-px h-5 bg-[#cbd4e5] dark:bg-[#343a44] mx-0.5 shrink-0" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              onClick={onToggleGrid}
              title="Toggle grid (G)"
              aria-label="Toggle grid"
              aria-pressed={showGrid}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors cursor-pointer ${
                showGrid ? 'bg-[#dce4f2] dark:bg-[#262b33] text-[#182139] dark:text-white' : 'text-[#596982] dark:text-[#c2cde1] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setDarkCanvas((d) => !d)}
              title={darkCanvas ? 'Light drafting sheet' : 'Dark CAD sheet'}
              aria-label="Toggle canvas appearance"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white shrink-0 transition-colors cursor-pointer"
            >
              {darkCanvas ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>

            <span className="w-px h-5 bg-[#cbd4e5] dark:bg-[#343a44] mx-0.5 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => zoomBy(1.25)}
              aria-label="Zoom out"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white shrink-0 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="px-1.5 text-xs font-mono font-medium tabular-nums text-[#182139] dark:text-white shrink-0">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(0.8)}
              aria-label="Zoom in"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={fitToViewport}
              title="Fit to screen (F)"
              aria-label="Fit dieline to screen"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Layers popover drops downward below the top toolbar */}
          {layersMenuOpen && !readOnlyPhone && (
            <div className="absolute top-full left-0 mt-2 w-52 studio-panel rounded-xl p-1.5 space-y-0.5 z-30">
              {LAYER_META.map((layer) => {
                const active = visibleLayers.has(layer.id);
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onToggleLayer(layer.id)}
                    className="w-full px-2.5 py-2 rounded-md flex items-center justify-between text-xs hover:bg-[#e9eef7] dark:hover:bg-[#262b33] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${active ? layer.dot : 'bg-[#b5c3de] dark:bg-[#3a414e]'}`} />
                      <span className={active ? 'text-[#182139] dark:text-white font-medium' : 'text-[#596982] dark:text-[#c2cde1]'}>
                        {layer.label}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-[#596982] dark:text-[#c2cde1]">
                      {active ? 'On' : 'Off'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Row directly below top toolbar: Define / Engineer / Check + 3D Preview + Trust pill */}
        <div className="flex flex-wrap items-center gap-2 pointer-events-none">
          {!readOnlyPhone && onSelectStage && (
            <div
              role="group"
              aria-label="Workflow stages"
              className="pointer-events-auto studio-dock rounded-xl p-1 flex items-center gap-0.5"
            >
              {(
                [
                  { id: 'define' as const, label: 'Define' },
                  { id: 'engineer' as const, label: 'Engineer' },
                  {
                    id: 'check' as const,
                    label:
                      validation.issues.length > 0
                        ? `Check (${validation.issues.length})`
                        : 'Check',
                  },
                ]
              ).map((item) => {
                const active = activeStage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectStage(item.id)}
                    aria-pressed={active}
                    className={`h-7 px-2.5 text-xs rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#304bb6] dark:bg-[#7189ed] text-white dark:text-[#0e1424] font-semibold shadow-2xs'
                        : 'text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] hover:text-[#182139] dark:hover:text-white font-medium'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          {!readOnlyPhone && onToggle3DPreview && (
            <button
              type="button"
              onClick={onToggle3DPreview}
              aria-pressed={show3DPreview}
              title={show3DPreview ? 'Hide side-by-side 3D preview' : 'Show side-by-side 3D preview'}
              style={{
                background:
                  'linear-gradient(135deg, var(--fc-band-2, #e4ebe0) 0%, var(--fc-band-2-deep, #cfdac9) 100%)',
                borderColor: 'var(--fc-band-2-border, #8fa389)',
                color: 'var(--fc-band-2-ink, #1e201c)',
              }}
              className={`pointer-events-auto h-9 px-3 inline-flex items-center gap-2 text-xs font-semibold rounded-xl border shadow-[0_8px_20px_-10px_rgba(37,32,25,0.32)] transition-[filter,transform] hover:brightness-95 active:scale-[0.98] cursor-pointer ${
                show3DPreview ? 'ring-2 ring-[#182139]/25' : ''
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>3D Preview</span>
              <span
                className={`w-1.5 h-1.5 rounded-full transition-opacity ${
                  show3DPreview ? 'bg-current opacity-95' : 'bg-current opacity-35'
                }`}
                aria-hidden="true"
              />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenEngineer}
            disabled={readOnlyPhone}
            className={`pointer-events-auto studio-dock rounded-lg px-3 py-1.5 text-left transition-all ${
              readOnlyPhone ? 'cursor-default' : 'cursor-pointer hover:border-[#304bb6] dark:hover:border-[#91a5ff]'
            } ${thicknessJustChanged ? 'ring-2 ring-[#304bb6]/35 border-[#304bb6] dark:border-[#91a5ff]' : ''}`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
              <span className="font-mono font-semibold text-[#182139] dark:text-white">
                {formatDim(params.boardThickness, u, 2)} {u}
              </span>
              <span className="text-[#a8b6d0] dark:text-[#8c929e]" aria-hidden="true">·</span>
              <span className="text-[#43516a] dark:text-[#e8eef9]">
                {comp.method === 'v-groove'
                  ? `V-groove kerf ${formatDim(comp.vGrooveKerf, u, 2)} ${u}`
                  : `Double-crease Δ ${formatDim(comp.doubleCreaseGap, u, 2)} ${u}`}
              </span>
              {validation.issues.length > 0 && (
                <>
                  <span className="text-[#a8b6d0] dark:text-[#8c929e]" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#15803d] dark:text-[#86efac] font-medium">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    {validation.issues.length} {validation.issues.length === 1 ? 'check' : 'checks'}
                  </span>
                </>
              )}
            </div>
          </button>

          {isPreviewing && (
            <div className="px-3 py-1 rounded-md bg-[#304bb6] dark:bg-[#344ec0] text-[#fbfcff] text-xs font-medium shadow-sm">
              Previewing proposed change
            </div>
          )}
        </div>

        {measureActive && !readOnlyPhone && (
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-md bg-[#e2e9fa] dark:bg-[#262b33] border border-[#b7c3d9] dark:border-[#383e48] text-[#263b94] dark:text-[#edf2fb] text-xs font-medium shadow-xs">
            <span>
              {measurePts.length === 0
                ? 'Click first point to measure'
                : measurePts.length === 1
                  ? 'Click second point'
                  : 'Click again to restart · Esc to exit'}
            </span>
            <span className="w-px h-3.5 bg-[#b5c3de] dark:bg-[#3a414e]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setSnapEnabled((v) => !v)}
              aria-pressed={snapEnabled}
              title="Toggle vertex, edge, midpoint, and face center snapping"
              className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                snapEnabled
                  ? 'bg-[#304bb6] dark:bg-[#344ec0] text-[#fbfcff]'
                  : 'bg-[#d2dcf0] dark:bg-[#2d333d] text-[#43516a] dark:text-[#e8eef9] hover:bg-[#b7c3d9] dark:hover:bg-[#3b424f]'
              }`}
            >
              Snap {snapEnabled ? 'On' : 'Off'}
            </button>
          </div>
        )}
      </div>

      {/* Designed Invalid Geometry Overlay */}
      {validation.isInvalidGeometry && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-[#e9eef7]/85 dark:bg-[#141a2b]/88 backdrop-blur-xs">
          <div className="max-w-sm w-full studio-panel rounded-xl p-6 text-center space-y-4">
            <div className="w-10 h-10 rounded-full bg-[#fef2f2] dark:bg-[#3f1616] text-[#b91c1c] dark:text-[#ff9c9c] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-[#182139] dark:text-white">Invalid dieline geometry</h2>
              <p className="text-xs text-[#43516a] dark:text-[#e8eef9] leading-relaxed">{validation.invalidReason}</p>
            </div>
            {validation.invalidFixPatch && validation.invalidFixLabel && (
              <button
                type="button"
                onClick={() => onApplyInvalidFix(validation.invalidFixPatch!)}
                className="px-4 py-2 text-xs font-semibold text-[#fbfcff] bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] rounded-lg transition-colors cursor-pointer"
              >
                {validation.invalidFixLabel}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quiet Coordinate Readout (Desktop) */}
      {!readOnlyPhone && (
        <div className="hidden lg:flex absolute bottom-4 left-4 items-center gap-2 text-[11px] font-mono tabular-nums text-[#596982] dark:text-[#c2cde1] pointer-events-none">
          <span ref={cursorRef}>0.0, 0.0 {u}</span>
          <span aria-hidden="true">·</span>
          <span>
            {formatDim(dieline.bounds.width, u, 1)} × {formatDim(dieline.bounds.height, u, 1)} {u} sheet
          </span>
        </div>
      )}
    </div>
  );
}
