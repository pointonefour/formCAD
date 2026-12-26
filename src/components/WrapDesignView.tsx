import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Type,
  Image as ImageIcon,
  Square,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  Plus,
  Sparkles,
  Box,
  Download,
  FileDown,
  FileCode2,
  FileText,
  RotateCcw,
  Circle,
  Lock,
  Unlock,
  Undo2,
  Redo2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Upload,
  Palette,
  LayoutTemplate,
  SlidersHorizontal,
  Layers,
  X,
  PlusCircle,
  QrCode,
  ScanBarcode,
  Link2,
  Unlink2,
  Pipette,
  GripVertical,
  ShieldAlert,
  Table2,
  ClipboardList,
  Info,
} from 'lucide-react';
import {
  BoxParams,
  WrapBarcodeFormat,
  WrapCodeMeta,
  WrapContentBlockKind,
  WrapDesignMap,
  WrapElement,
  WrapFillSpec,
  WrapImageAdjustments,
  WrapIngredientRow,
  WrapSurfaceDesign,
  WrapTargetId,
} from '../types/dieline';
import {
  buildSampleWrapDesign,
  getAvailableWrapTargets,
  getWrapTemplateLayout,
  getWrapWindowCutoutInSheet,
  renderWrapTextureToCanvas,
  WrapUvPanel,
} from '../engine/wrapUvEngine';
import {
  DEFAULT_IMAGE_ADJUSTMENTS,
  getAdjustedImageDataUrl,
  hasActiveImageAdjustments,
  normalizeImageAdjustments,
  recolorSvgDataUrl,
  sanitizeAndNormalizeSvg,
} from '../engine/imageAdjustments';
import { computeBagMetrics, computeGableMetrics, formatDim } from '../engine/presets';
import {
  CURATED_WRAP_FONTS,
  FIGMA_WRAP_TEMPLATES,
  loadLocalFontFile,
  WrapFontOption,
} from '../engine/wrapDesignLibrary';
import { generateWrapCodeSvg } from '../engine/wrapCodeGenerator';
import { computeContentBlockGeometry } from '../engine/wrapBlockGeometry';
import { getProgressiveFillDataUrl, resolveFillSpec, rgbToHex } from '../engine/wrapFillEngine';
import { WrapColorPicker, WrapSampleColorContext } from './WrapColorPicker';
import { CollapsiblePanel } from './ui/CollapsiblePanel';

interface WrapDesignViewProps {
  params: BoxParams;
  wrapDesigns: WrapDesignMap;
  activeTarget: WrapTargetId;
  onChangeTarget: (id: WrapTargetId) => void;
  onChangeWrapDesigns: React.Dispatch<React.SetStateAction<WrapDesignMap>>;
  onOpen3DPreview: () => void;
  onExportWrapPdf?: () => void;
}

const PAPER_SWATCHES = [
  { label: 'Coated White', hex: '#F8FAFC' },
  { label: 'Obsidian Black', hex: '#0F172A' },
  { label: 'Natural Kraft', hex: '#C8A27A' },
  { label: 'Warm Cream', hex: '#F3EFE6' },
  { label: 'Midnight Navy', hex: '#1E293B' },
  { label: 'Forest Green', hex: '#14532D' },
  { label: 'Burgundy', hex: '#7F1D1D' },
  { label: 'Slate Mist', hex: '#CBD5E1' },
];

const INK_SWATCHES = [
  '#0F172A',
  '#F8FAFC',
  '#D4AF37',
  '#DC2626',
  '#2563EB',
  '#16A34A',
  '#D97706',
];

const FONT_CATEGORIES: WrapFontOption['category'][] = [
  'Local Fonts',
  'Modern Sans',
  'Luxury Serif',
  'Display',
  'Script',
  'Monospace',
];

const EMPTY_WRAP_DESIGN: WrapSurfaceDesign = {
  paperColor: '#F8FAFC',
  paperFinish: 'matte',
  elements: [],
};

type DragMode =
  | {
      type: 'move';
      id: string;
      startWorldX: number;
      startWorldY: number;
      origX: number;
      origY: number;
    }
  | {
      type: 'resize';
      id: string;
      startWorldX: number;
      startWorldY: number;
      origW: number;
      origH: number;
      origFontSize: number;
      aspectLock: boolean;
    }
  | {
      type: 'rotate';
      id: string;
      cx: number;
      cy: number;
    }
  | {
      type: 'pan';
      clientX: number;
      clientY: number;
      vbX: number;
      vbY: number;
    };

export function WrapDesignView({
  params,
  wrapDesigns,
  activeTarget,
  onChangeTarget,
  onChangeWrapDesigns,
  onOpen3DPreview,
  onExportWrapPdf,
}: WrapDesignViewProps) {
  const availableTargets = useMemo(
    () => getAvailableWrapTargets(params.style),
    [params.style]
  );

  // Ensure activeTarget stays valid when user switches BoxStyle
  useEffect(() => {
    if (!availableTargets.some((t) => t.id === activeTarget)) {
      onChangeTarget(availableTargets[0].id);
    }
  }, [availableTargets, activeTarget, onChangeTarget]);

  const layout = useMemo(
    () => getWrapTemplateLayout(params, activeTarget),
    [params, activeTarget]
  );

  const design: WrapSurfaceDesign = wrapDesigns[activeTarget] ?? EMPTY_WRAP_DESIGN;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGuides, setShowGuides] = useState(true);
  const [showShadowZones, setShowShadowZones] = useState(true);
  const [snapGuide, setSnapGuide] = useState<{ x?: number; y?: number }>({});
  const [localFonts, setLocalFonts] = useState<WrapFontOption[]>([]);
  const [fontStatus, setFontStatus] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<WrapSurfaceDesign[]>([]);
  const [redoStack, setRedoStack] = useState<WrapSurfaceDesign[]>([]);
  const [dragLayerIdx, setDragLayerIdx] = useState<number | null>(null);
  const [dropLayerSlot, setDropLayerSlot] = useState<number | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'stock' | 'add' | 'templates' | 'edit' | 'layers'>('add');
  const [viewBox, setViewBox] = useState<{ x: number; y: number; w: number; h: number }>({
    x: -layout.sheetWidth * 0.65,
    y: -layout.sheetHeight * 0.65,
    w: layout.sheetWidth * 1.3,
    h: layout.sheetHeight * 1.3,
  });

  const openMobileTab = (tab: 'stock' | 'add' | 'templates' | 'edit' | 'layers') => {
    setMobileSheetOpen((prevOpen) => {
      if (prevOpen && mobileTab === tab) return false;
      setMobileTab(tab);
      return true;
    });
  };

  const closeSheetOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSheetOpen(false);
    }
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const txtInputRef = useRef<HTMLInputElement>(null);
  const layerListRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    vb: { x: number; y: number; w: number; h: number };
  } | null>(null);
  const lastContainerSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const previewImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [adjustedPreviewUrls, setAdjustedPreviewUrls] = useState<Record<string, string>>({});

  // Cross-browser wrap canvas color sampler state
  const [isSamplingColor, setIsSamplingColor] = useState(false);
  const [hoveredSampleHex, setHoveredSampleHex] = useState<string | null>(null);
  const sampleCallbackRef = useRef<((hex: string) => void) | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleReopenSheetRef = useRef(false);

  const renderSampleCanvas = () => {
    if (!sampleCanvasRef.current) {
      sampleCanvasRef.current = document.createElement('canvas');
    }
    renderWrapTextureToCanvas(
      sampleCanvasRef.current,
      layout,
      design,
      previewImgCacheRef.current,
      1024
    );
  };

  const startColorSample = (onPick: (hex: string) => void) => {
    sampleCallbackRef.current = onPick;
    setHoveredSampleHex(null);
    setIsSamplingColor(true);
    // On mobile phones, temporarily tuck the bottom sheet so the user can see and tap the artwork
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && mobileSheetOpen) {
      sampleReopenSheetRef.current = true;
      setMobileSheetOpen(false);
    } else {
      sampleReopenSheetRef.current = false;
    }

    renderSampleCanvas();

    const missingImages = design.elements.filter(
      (el) =>
        el.kind === 'image' &&
        el.imageDataUrl &&
        !previewImgCacheRef.current.get(el.imageDataUrl)?.complete
    );
    if (missingImages.length > 0) {
      Promise.all(
        missingImages.map(
          (el) =>
            new Promise<void>((resolve) => {
              const img = new window.Image();
              img.onload = () => {
                previewImgCacheRef.current.set(el.imageDataUrl!, img);
                resolve();
              };
              img.onerror = () => resolve();
              img.src = el.imageDataUrl!;
            })
        )
      ).then(() => {
        if (sampleCallbackRef.current) {
          renderSampleCanvas();
        }
      });
    }
  };

  const cancelColorSample = () => {
    sampleCallbackRef.current = null;
    setIsSamplingColor(false);
    setHoveredSampleHex(null);
    if (sampleReopenSheetRef.current) {
      sampleReopenSheetRef.current = false;
      setMobileSheetOpen(true);
    }
  };

  const commitColorSample = (hex: string) => {
    const cb = sampleCallbackRef.current;
    sampleCallbackRef.current = null;
    setIsSamplingColor(false);
    setHoveredSampleHex(null);
    if (sampleReopenSheetRef.current) {
      sampleReopenSheetRef.current = false;
      setMobileSheetOpen(true);
    }
    cb?.(hex);
  };

  const sampleColorAtWorld = (wx: number, wy: number): string => {
    const u = wx / Math.max(1, layout.sheetWidth) + 0.5;
    const v = wy / Math.max(1, layout.sheetHeight) + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      return '#2f2a22';
    }
    const canvas = sampleCanvasRef.current;
    if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
      return design.paperColor || '#F8FAFC';
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return design.paperColor || '#F8FAFC';
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(u * canvas.width)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(v * canvas.height)));
    const data = ctx.getImageData(px, py, 1, 1).data;
    return rgbToHex(data[0], data[1], data[2]);
  };

  const sampleContextValue = useMemo(
    () => ({
      isSampling: isSamplingColor,
      hoveredHex: hoveredSampleHex,
      startSample: startColorSample,
      cancelSample: cancelColorSample,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSamplingColor, hoveredSampleHex, layout, design, mobileSheetOpen]
  );

  const allFonts = useMemo(
    () => [...localFonts, ...CURATED_WRAP_FONTS],
    [localFonts]
  );

  const selectedEl = useMemo(
    () => design.elements.find((e) => e.id === selectedId) ?? null,
    [design.elements, selectedId]
  );

  // Sync pixel-accurate tonal preview URLs for images with adjustments on 2D artboard
  useEffect(() => {
    let cancelled = false;
    const adjustedImgs = design.elements.filter(
      (el) => el.kind === 'image' && el.imageDataUrl && hasActiveImageAdjustments(el.imageAdjustments)
    );
    if (adjustedImgs.length === 0) {
      setAdjustedPreviewUrls((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }

    const syncPreviews = async () => {
      const next: Record<string, string> = {};
      await Promise.all(
        adjustedImgs.map(async (el) => {
          const url = el.imageDataUrl!;
          let img = previewImgCacheRef.current.get(url);
          if (!img || !img.complete || img.naturalWidth <= 0) {
            img = await new Promise<HTMLImageElement | undefined>((resolve) => {
              const loader = new window.Image();
              loader.onload = () => {
                previewImgCacheRef.current.set(url, loader);
                resolve(loader);
              };
              loader.onerror = () => resolve(undefined);
              loader.src = url;
            });
          }
          if (img) {
            const graded = getAdjustedImageDataUrl(img, el.imageAdjustments);
            if (graded) next[el.id] = graded;
          }
        })
      );
      if (!cancelled) {
        setAdjustedPreviewUrls((prev) => {
          const prevKeys = Object.keys(prev);
          const nextKeys = Object.keys(next);
          if (
            prevKeys.length === nextKeys.length &&
            nextKeys.every((k) => prev[k] === next[k])
          ) {
            return prev;
          }
          return next;
        });
      }
    };

    void syncPreviews();
    return () => {
      cancelled = true;
    };
  }, [design.elements]);

  const fitToCanvas = () => {
    const el = containerRef.current;
    const cw = el?.clientWidth || 900;
    const ch = el?.clientHeight || 650;
    const pad = Math.max(24, layout.sheetWidth * 0.08);
    const targetW = layout.sheetWidth + pad * 2;
    const targetH = layout.sheetHeight + pad * 2;
    const aspectCanvas = cw / ch;
    const aspectSheet = targetW / targetH;
    let finalW = targetW;
    let finalH = targetH;
    if (aspectCanvas > aspectSheet) {
      finalW = targetH * aspectCanvas;
    } else {
      finalH = targetW / aspectCanvas;
    }
    setViewBox({
      x: -finalW / 2,
      y: -finalH / 2,
      w: finalW,
      h: finalH,
    });
  };

  useEffect(() => {
    fitToCanvas();
    setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTarget, params.style, layout.sheetWidth, layout.sheetHeight]);

  // Keep SVG viewBox aspect matched to container on mobile orientation / resize changes
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 20 || rect.height < 20) return;
      const prevSize = lastContainerSizeRef.current;
      lastContainerSizeRef.current = { w: rect.width, h: rect.height };
      if (prevSize.w === 0 || prevSize.h === 0) {
        fitToCanvas();
        return;
      }
      const nextAspect = rect.width / rect.height;
      setViewBox((prev) => {
        const cx = prev.x + prev.w / 2;
        const cy = prev.y + prev.h / 2;
        const nextH = prev.w / nextAspect;
        return {
          x: cx - prev.w / 2,
          y: cy - nextH / 2,
          w: prev.w,
          h: nextH,
        };
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.sheetWidth, layout.sheetHeight]);

  // Non-passive wheel listener for smooth zoom without console warnings
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      setViewBox((prev) => {
        const wx = prev.x + rx * prev.w;
        const wy = prev.y + ry * prev.h;
        const nextW = Math.min(4000, Math.max(40, prev.w * factor));
        const nextH = (nextW / prev.w) * prev.h;
        return {
          x: wx - rx * nextW,
          y: wy - ry * nextH,
          w: nextW,
          h: nextH,
        };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const updateDesign = (
    updater: (prev: WrapSurfaceDesign) => WrapSurfaceDesign,
    recordHistory = false
  ) => {
    if (recordHistory) {
      const snapshot = wrapDesigns[activeTarget] ?? EMPTY_WRAP_DESIGN;
      setUndoStack((u) => [...u.slice(-29), snapshot]);
      setRedoStack([]);
    }
    onChangeWrapDesigns((prev) => {
      const current = prev[activeTarget] ?? EMPTY_WRAP_DESIGN;
      return {
        ...prev,
        [activeTarget]: updater(current),
      };
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    const current = wrapDesigns[activeTarget] ?? EMPTY_WRAP_DESIGN;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((r) => [...r, current]);
    onChangeWrapDesigns((all) => ({ ...all, [activeTarget]: last }));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const current = wrapDesigns[activeTarget] ?? EMPTY_WRAP_DESIGN;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((u) => [...u, current]);
    onChangeWrapDesigns((all) => ({ ...all, [activeTarget]: next }));
  };

  const updateElement = (id: string, patch: Partial<WrapElement>) => {
    updateDesign((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    }));
  };

  // Keyboard shortcuts: Esc cancels sampling, Undo/Redo, Duplicate, Delete, Arrow Nudge
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSamplingColor) {
        e.preventDefault();
        cancelColorSample();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (!selectedId) return;
      const sel = design.elements.find((it) => it.id === selectedId);
      if (!sel) return;
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const dup: WrapElement = {
          ...sel,
          id: `el-${Date.now()}`,
          x: sel.x + 8,
          y: sel.y + 8,
          locked: false,
        };
        updateDesign((prev) => ({ ...prev, elements: [...prev.elements, dup] }), true);
        setSelectedId(dup.id);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !sel.locked) {
        e.preventDefault();
        updateDesign(
          (prev) => ({ ...prev, elements: prev.elements.filter((it) => it.id !== sel.id) }),
          true
        );
        setSelectedId(null);
        return;
      }
      if (!sel.locked && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        updateElement(sel.id, {
          x: Number((sel.x + dx).toFixed(2)),
          y: Number((sel.y + dy).toFixed(2)),
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Pick an upright primary panel so spawned graphics default to 0 deg orientation
  const heroPanel: WrapUvPanel =
    (params.style === 'rte' || params.style === 'bag' || params.style === 'gable'
      ? layout.panels.find((p) => p.role === 'front')
      : layout.panels.find((p) => p.role === 'top' && p.uprightRotation === 0) ??
        layout.panels.find((p) => p.role === 'front') ??
        layout.panels.find((p) => p.role === 'top')) ??
    layout.panels.find((p) => p.role === 'bottom') ??
    layout.panels[0];

  const handleAddText = (initialText = 'BRAND NAME') => {
    const targetPanel = heroPanel;
    const isLong = initialText.length > 26 || initialText.includes('\n');
    const newEl: WrapElement = {
      id: `txt-${Date.now()}`,
      kind: 'text',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: targetPanel ? Math.max(30, targetPanel.w * 0.72) : 80,
      height: 16,
      rotation: 0,
      opacity: 1,
      color:
        design.paperColor.toLowerCase() === '#0f172a' ||
        design.paperColor.toLowerCase() === '#1e293b' ||
        design.paperColor.toLowerCase() === '#14532d' ||
        design.paperColor.toLowerCase() === '#7f1d1d' ||
        design.paperColor.toLowerCase() === '#121210' ||
        design.paperColor.toLowerCase() === '#1c1f24' ||
        design.paperColor.toLowerCase() === '#1d2939'
          ? '#F8FAFC'
          : '#0F172A',
      text: initialText,
      fontSize: isLong
        ? Math.max(3, Math.min(8, (targetPanel?.w ?? 100) * 0.055))
        : Math.max(6, Math.min(16, (targetPanel?.w ?? 100) * 0.11)),
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: isLong ? '400' : '700',
      letterSpacing: isLong ? 0 : 1.0,
      textAlign: 'center',
      lineHeight: 1.25,
      textTransform: 'none',
      label: initialText.split('\n')[0].slice(0, 18) || 'Text Label',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
    closeSheetOnMobile();
  };

  const handleAddRect = () => {
    const targetPanel = heroPanel;
    const w = targetPanel ? Math.max(16, targetPanel.w * 0.55) : 50;
    const h = targetPanel ? Math.max(10, targetPanel.h * 0.22) : 20;
    const newEl: WrapElement = {
      id: `rect-${Date.now()}`,
      kind: 'rect',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: w,
      height: h,
      rotation: 0,
      opacity: 0.92,
      strokeOpacity: 1,
      color: '#D4AF37',
      borderRadius: 2,
      label: 'Rounded Rect',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
    closeSheetOnMobile();
  };

  const handleAddEllipse = () => {
    const targetPanel = heroPanel;
    const sz = targetPanel ? Math.max(14, Math.min(targetPanel.w, targetPanel.h) * 0.34) : 30;
    const newEl: WrapElement = {
      id: `ell-${Date.now()}`,
      kind: 'ellipse',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: sz,
      height: sz,
      linkDimensions: true,
      rotation: 0,
      opacity: 0.9,
      strokeOpacity: 1,
      color: '#5D4D38',
      label: 'Circle / Badge',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
    closeSheetOnMobile();
  };

  const handleAddLine = () => {
    const targetPanel = heroPanel;
    const w = targetPanel ? Math.max(20, targetPanel.w * 0.5) : 45;
    const newEl: WrapElement = {
      id: `line-${Date.now()}`,
      kind: 'line',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: w,
      height: 0.6,
      rotation: 0,
      opacity: 0.9,
      color: '#5D4D38',
      label: 'Divider Line',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
    closeSheetOnMobile();
  };

  const handleAddContentBlock = (blockKind: WrapContentBlockKind) => {
    const targetPanel =
      layout.panels.find((p) => p.role === 'back') ??
      layout.panels.find((p) => p.role === 'front') ??
      heroPanel;
    const pW = targetPanel?.w ?? 90;
    const pH = targetPanel?.h ?? 90;
    const w = Number(Math.max(30, Math.min(84, pW * 0.72)).toFixed(1));
    const h = Number(
      (blockKind === 'ingredients'
        ? Math.max(26, Math.min(pH * 0.76, w * 0.72))
        : Math.max(22, Math.min(pH * 0.68, w * 0.54))
      ).toFixed(1)
    );
    const defaultRows: WrapIngredientRow[] = [
      { id: 'ing-1', name: 'Spring Water', amount: '62%' },
      { id: 'ing-2', name: 'Botanical Extract', amount: '18%' },
      { id: 'ing-3', name: 'Organic Cane Sugar', amount: '12%' },
      { id: 'ing-4', name: 'Sea Salt & Citric Acid', amount: '8%' },
    ];
    const newEl: WrapElement = {
      id: `blk-${blockKind}-${Date.now()}`,
      kind: 'rect',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: w,
      height: h,
      rotation: 0,
      opacity: 0.96,
      strokeOpacity: 1,
      strokeWidth: 0.45,
      strokeColor: '#252019',
      color: '#FAF7F0',
      borderRadius: 1.5,
      contentBlock:
        blockKind === 'ingredients'
          ? {
              kind: 'ingredients',
              heading: 'INGREDIENTS',
              textColor: '#1E1A14',
              fontSize: 3.1,
              rows: defaultRows,
            }
          : blockKind === 'directions'
            ? {
                kind: 'directions',
                heading: 'DIRECTIONS FOR USE',
                textColor: '#1E1A14',
                fontSize: 3.1,
                bodyText:
                  '1. Shake gently before opening.\n2. Apply evenly across clean, dry surface.\n3. Store sealed in a cool place away from direct sun.',
              }
            : {
                kind: 'about',
                heading: 'ABOUT THIS PRODUCT',
                textColor: '#1E1A14',
                fontSize: 3.1,
                bodyText:
                  'Small-batch craft formulation developed for daily use. Packed in FSC-certified paperboard printed with low-VOC vegetable inks.',
              },
      label:
        blockKind === 'ingredients'
          ? 'Ingredients Table'
          : blockKind === 'directions'
            ? 'Directions Box'
            : 'About Box',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
    setMobileTab('edit');
    closeSheetOnMobile();
  };

  const handleAddCodeElement = (kind: 'qr' | 'barcode') => {
    const targetPanel = heroPanel;
    const payload =
      kind === 'qr'
        ? 'https://formacad.app'
        : (params.partNumber || 'FC-89012345').replace(/\s+/g, '-');
    const codeMeta: WrapCodeMeta = {
      kind,
      payload,
      format: kind === 'barcode' ? 'CODE128' : undefined,
      fgColor: '#0F172A',
      bgColor: '#FFFFFF',
    };
    const generated = generateWrapCodeSvg(codeMeta);
    const panelW = targetPanel?.w ?? 90;
    const panelH = targetPanel?.h ?? 90;
    const w =
      kind === 'qr'
        ? Math.max(14, Math.min(34, Math.min(panelW, panelH) * 0.42))
        : Math.max(22, Math.min(54, panelW * 0.56));
    const h = Number((w / generated.aspect).toFixed(1));

    const newEl: WrapElement = {
      id: `${kind}-${Date.now()}`,
      kind: 'image',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: Number(w.toFixed(1)),
      height: Math.max(8, h),
      rotation: 0,
      opacity: 1,
      color: codeMeta.fgColor,
      imageDataUrl: generated.dataUrl,
      imageAspect: generated.aspect,
      isSvg: true,
      svgOriginalUrl: generated.dataUrl,
      codeMeta,
      label: kind === 'qr' ? 'QR Code' : 'Barcode',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
    setMobileTab('edit');
    closeSheetOnMobile();
  };

  const handleUploadLocalFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const font = await loadLocalFontFile(file);
      setLocalFonts((prev) => [font, ...prev.filter((f) => f.value !== font.value)]);
      setFontStatus(`Loaded font: ${font.label}`);
      if (selectedEl && selectedEl.kind === 'text') {
        updateElement(selectedEl.id, { fontFamily: font.value });
      }
    } catch {
      setFontStatus('Could not load font. Use .ttf, .otf, .woff, or .woff2');
    }
  };

  const handleUploadTxtCopy = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = (await file.text()).trim();
      if (!text) return;
      handleAddText(text.slice(0, 400));
      setFontStatus(`Imported text from ${file.name}`);
    } catch {
      setFontStatus('Could not read text file');
    }
  };

  const alignSelectedToPanel = (mode: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => {
    if (!selectedEl || selectedEl.locked) return;
    const p = heroPanel ?? { x: -layout.sheetWidth / 2, y: -layout.sheetHeight / 2, w: layout.sheetWidth, h: layout.sheetHeight };
    const hw = selectedEl.kind === 'text' ? 0 : selectedEl.width / 2;
    const hh = selectedEl.kind === 'text' ? 0 : selectedEl.height / 2;
    const pad = 4;
    if (mode === 'left') updateElement(selectedEl.id, { x: Number((p.x + pad + hw).toFixed(2)) });
    if (mode === 'centerH') updateElement(selectedEl.id, { x: Number((p.x + p.w / 2).toFixed(2)) });
    if (mode === 'right') updateElement(selectedEl.id, { x: Number((p.x + p.w - pad - hw).toFixed(2)) });
    if (mode === 'top') updateElement(selectedEl.id, { y: Number((p.y + pad + hh).toFixed(2)) });
    if (mode === 'centerV') updateElement(selectedEl.id, { y: Number((p.y + p.h / 2).toFixed(2)) });
    if (mode === 'bottom') updateElement(selectedEl.id, { y: Number((p.y + p.h - pad - hh).toFixed(2)) });
  };

  const placeVectorOrRasterUrl = (
    dataUrl: string,
    rawName: string,
    opts?: { isSvg?: boolean; svgOriginalUrl?: string; knownAspect?: number }
  ) => {
    const img = new window.Image();
    img.onload = () => {
      const aspect =
        opts?.knownAspect ?? img.naturalWidth / Math.max(1, img.naturalHeight);
      const targetPanel = heroPanel;
      const maxSpan = targetPanel
        ? Math.min(targetPanel.w * 0.55, targetPanel.h * 0.55)
        : 60;
      const w = aspect >= 1 ? maxSpan : maxSpan * aspect;
      const h = aspect >= 1 ? maxSpan / aspect : maxSpan;
      const newEl: WrapElement = {
        id: `${opts?.isSvg ? 'svg' : 'img'}-${Date.now()}`,
        kind: 'image',
        x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
        y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
        width: Math.max(8, Number(w.toFixed(1))),
        height: Math.max(8, Number(h.toFixed(1))),
        rotation: 0,
        opacity: 1,
        color: '#0F172A',
        imageDataUrl: dataUrl,
        imageAspect: aspect,
        isSvg: opts?.isSvg,
        svgOriginalUrl: opts?.svgOriginalUrl,
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
        label: rawName.replace(/\.[^.]+$/, '').slice(0, 24) || (opts?.isSvg ? 'Vector SVG' : 'Logo Image'),
      };
      updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
      setSelectedId(newEl.id);
      closeSheetOnMobile();
    };
    img.src = dataUrl;
  };

  const handleUploadSvgFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      if (!rawText) return;
      const normalized = sanitizeAndNormalizeSvg(rawText);
      if (!normalized) return;
      placeVectorOrRasterUrl(normalized.dataUrl, file.name, {
        isSvg: true,
        svgOriginalUrl: normalized.dataUrl,
        knownAspect: normalized.aspect,
      });
    };
    reader.readAsText(file);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
      handleUploadSvgFile(file);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      placeVectorOrRasterUrl(dataUrl, file.name);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUploadSvg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    handleUploadSvgFile(file);
    e.target.value = '';
  };

  const handleApplySample = () => {
    const sample = buildSampleWrapDesign(params, layout);
    onChangeWrapDesigns((prev) => ({
      ...prev,
      [activeTarget]: sample,
    }));
    setSelectedId(sample.elements[sample.elements.length - 1]?.id ?? null);
    closeSheetOnMobile();
  };

  const handleExportUvPng = async () => {
    const offscreen = document.createElement('canvas');
    const imgCache = new Map<string, HTMLImageElement>();
    await Promise.all(
      design.elements
        .filter((el) => el.kind === 'image' && el.imageDataUrl)
        .map(
          (el) =>
            new Promise<void>((resolve) => {
              const img = new window.Image();
              img.onload = () => {
                imgCache.set(el.imageDataUrl!, img);
                resolve();
              };
              img.onerror = () => resolve();
              img.src = el.imageDataUrl!;
            })
        )
    );
    renderWrapTextureToCanvas(offscreen, layout, design, imgCache, 4096);
    offscreen.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${params.partNumber.toLowerCase()}-${activeTarget}-wrap-uv.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  const clientToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    return {
      x: viewBox.x + rx * viewBox.w,
      y: viewBox.y + ry * viewBox.h,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isSamplingColor) {
      const pt = clientToWorld(e.clientX, e.clientY);
      setHoveredSampleHex(sampleColorAtWorld(pt.x, pt.y));
      return;
    }

    const ptrs = activePointersRef.current;
    if (ptrs.has(e.pointerId)) {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom & pan anchored to finger midpoint
    if (ptrs.size >= 2) {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const pts = Array.from(ptrs.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      if (!pinchStateRef.current) {
        pinchStateRef.current = { dist: Math.max(10, dist), midX, midY, vb: viewBox };
        return;
      }
      const pinch = pinchStateRef.current;
      const scale = pinch.dist / Math.max(10, dist);
      const nextW = Math.min(4000, Math.max(40, pinch.vb.w * scale));
      const nextH = (nextW / pinch.vb.w) * pinch.vb.h;
      const startRx = (pinch.midX - rect.left) / rect.width;
      const startRy = (pinch.midY - rect.top) / rect.height;
      const anchorWx = pinch.vb.x + startRx * pinch.vb.w;
      const anchorWy = pinch.vb.y + startRy * pinch.vb.h;
      const curRx = (midX - rect.left) / rect.width;
      const curRy = (midY - rect.top) / rect.height;
      setViewBox({
        x: anchorWx - curRx * nextW,
        y: anchorWy - curRy * nextH,
        w: nextW,
        h: nextH,
      });
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.type === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const dxWorld = ((e.clientX - drag.clientX) / rect.width) * viewBox.w;
      const dyWorld = ((e.clientY - drag.clientY) / rect.height) * viewBox.h;
      setViewBox((prev) => ({
        ...prev,
        x: drag.vbX - dxWorld,
        y: drag.vbY - dyWorld,
      }));
      return;
    }

    const pt = clientToWorld(e.clientX, e.clientY);

    if (drag.type === 'move') {
      let nx = drag.origX + (pt.x - drag.startWorldX);
      let ny = drag.origY + (pt.y - drag.startWorldY);
      const el = design.elements.find((item) => item.id === drag.id);
      const elW = el ? (el.kind === 'text' ? Math.max(10, (el.text?.length || 4) * (el.fontSize ?? 10) * 0.55) : el.width) : 0;
      const elH = el ? (el.kind === 'text' ? (el.fontSize ?? 10) * 1.25 : el.height) : 0;
      const hw = elW / 2;
      const hh = elH / 2;
      const snapThresh = Math.max(2.0, viewBox.w * 0.022);

      const xTargets: number[] = [0];
      const yTargets: number[] = [0];

      for (const p of layout.panels) {
        xTargets.push(p.x, p.x + p.w / 2, p.x + p.w);
        yTargets.push(p.y, p.y + p.h / 2, p.y + p.h);
        if (p.advertInset > 0) {
          xTargets.push(p.x + p.advertInset, p.x + p.w - p.advertInset);
          yTargets.push(p.y + p.advertInset, p.y + p.h - p.advertInset);
        }
      }

      for (const other of design.elements) {
        if (other.id === drag.id || other.hidden) continue;
        xTargets.push(other.x);
        yTargets.push(other.y);
        if (other.kind !== 'text') {
          xTargets.push(other.x - other.width / 2, other.x + other.width / 2);
          yTargets.push(other.y - other.height / 2, other.y + other.height / 2);
        }
      }

      // Snap center or left/right edges to closest target on X
      let bestDx = Infinity;
      let snapX: number | undefined;
      for (const probeOffset of [0, -hw, hw]) {
        const probeX = nx + probeOffset;
        for (const t of xTargets) {
          const diff = t - probeX;
          if (Math.abs(diff) < snapThresh && Math.abs(diff) < Math.abs(bestDx)) {
            bestDx = diff;
            snapX = t;
          }
        }
      }
      if (snapX !== undefined) nx += bestDx;

      // Snap center or top/bottom edges to closest target on Y
      let bestDy = Infinity;
      let snapY: number | undefined;
      for (const probeOffset of [0, -hh, hh]) {
        const probeY = ny + probeOffset;
        for (const t of yTargets) {
          const diff = t - probeY;
          if (Math.abs(diff) < snapThresh && Math.abs(diff) < Math.abs(bestDy)) {
            bestDy = diff;
            snapY = t;
          }
        }
      }
      if (snapY !== undefined) ny += bestDy;

      setSnapGuide({ x: snapX, y: snapY });
      updateElement(drag.id, {
        x: Number(nx.toFixed(2)),
        y: Number(ny.toFixed(2)),
      });
    } else if (drag.type === 'resize') {
      const dx = pt.x - drag.startWorldX;
      const dy = pt.y - drag.startWorldY;
      const el = design.elements.find((item) => item.id === drag.id);
      if (!el) return;

      if (el.kind === 'text') {
        const scale = Math.max(0.25, 1 + (dx + dy) / 60);
        updateElement(drag.id, {
          fontSize: Number(Math.max(2, Math.min(80, drag.origFontSize * scale)).toFixed(1)),
        });
      } else {
        const nextW = Math.max(4, drag.origW + dx * 2);
        let nextH: number;
        if (el.linkDimensions && (el.kind === 'rect' || el.kind === 'ellipse')) {
          nextH = nextW;
        } else if (drag.aspectLock) {
          nextH = Math.max(4, nextW / Math.max(0.1, el.imageAspect ?? drag.origW / drag.origH));
        } else {
          nextH = Math.max(4, drag.origH + dy * 2);
        }
        updateElement(drag.id, {
          width: Number(nextW.toFixed(1)),
          height: Number(nextH.toFixed(1)),
        });
      }
    } else if (drag.type === 'rotate') {
      let deg = (Math.atan2(pt.y - drag.cy, pt.x - drag.cx) * 180) / Math.PI + 90;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      for (const snapAngle of [0, 45, 90, 135, 180, -45, -90, -135, -180]) {
        if (Math.abs(deg - snapAngle) < 6) {
          deg = snapAngle === -180 ? 180 : snapAngle;
          break;
        }
      }
      updateElement(drag.id, { rotation: Math.round(deg) });
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      activePointersRef.current.delete(e.pointerId);
      const remaining = activePointersRef.current;
      if (remaining.size === 1) {
        // Clean 2-finger -> 1-finger handoff into pan
        pinchStateRef.current = null;
        const [only] = Array.from(remaining.values());
        dragRef.current = {
          type: 'pan',
          clientX: only.x,
          clientY: only.y,
          vbX: viewBox.x,
          vbY: viewBox.y,
        };
        return;
      }
      if (remaining.size === 0) {
        pinchStateRef.current = null;
      }
    } else {
      activePointersRef.current.clear();
      pinchStateRef.current = null;
    }
    dragRef.current = null;
    setSnapGuide({});
  };

  const moveElementOrder = (id: string, dir: -1 | 1) => {
    updateDesign((prev) => {
      const idx = prev.elements.findIndex((e) => e.id === id);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.elements.length) return prev;
      const copy = [...prev.elements];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, elements: copy };
    });
  };

  const startLayerDrag = (displayIdx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setDragLayerIdx(displayIdx);
    setDropLayerSlot(displayIdx);

    const resolveSlot = (clientY: number) => {
      const container = layerListRef.current;
      if (!container) return displayIdx;
      const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-layer-row]'));
      for (let i = 0; i < rows.length; i++) {
        const rect = rows[i].getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) {
          return i;
        }
      }
      return rows.length;
    };

    const onMove = (ev: PointerEvent) => {
      setDropLayerSlot(resolveSlot(ev.clientY));
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const slot = resolveSlot(ev.clientY);
      setDragLayerIdx(null);
      setDropLayerSlot(null);

      const targetIdx = slot > displayIdx ? slot - 1 : slot;
      if (targetIdx !== displayIdx) {
        updateDesign((prev) => {
          const rev = [...prev.elements].reverse();
          if (displayIdx < 0 || displayIdx >= rev.length) return prev;
          const [moved] = rev.splice(displayIdx, 1);
          const clampedTarget = Math.max(0, Math.min(rev.length, targetIdx));
          rev.splice(clampedTarget, 0, moved);
          return { ...prev, elements: rev.reverse() };
        }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const zoomPercent = useMemo(() => {
    const cw = containerRef.current?.clientWidth || 900;
    return Math.round((cw / (viewBox.w * 3.7795)) * 100);
  }, [viewBox.w]);

  const strokePx = Math.max(0.3, viewBox.w * 0.0014);
  const clipId = `wrap-outline-clip-${activeTarget}`;

  const mobileTabs: Array<{
    id: 'stock' | 'add' | 'templates' | 'edit' | 'layers';
    label: string;
    icon: React.ReactNode;
    badge?: number | boolean;
  }> = [
    { id: 'stock', label: 'Stock', icon: <Palette className="w-4 h-4" /> },
    { id: 'add', label: 'Add', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" /> },
    {
      id: 'edit',
      label: 'Edit',
      icon: <SlidersHorizontal className="w-4 h-4" />,
      badge: Boolean(selectedEl),
    },
    {
      id: 'layers',
      label: 'Layers',
      icon: <Layers className="w-4 h-4" />,
      badge: design.elements.length > 0 ? design.elements.length : undefined,
    },
  ];

  const activeMobileTabMeta = mobileTabs.find((t) => t.id === mobileTab) ?? mobileTabs[1];

  return (
    <WrapSampleColorContext.Provider value={sampleContextValue}>
    <div className="flex-1 flex flex-col lg:flex-row gap-2 lg:gap-3 min-w-0 min-h-0 h-full overflow-hidden relative">
      {/* Mobile Bottom Sheet Backdrop */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#252019]/30 lg:hidden fc-backdrop-fade"
          onClick={() => setMobileSheetOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Design Bench Inspector — Left sidebar on lg+, focused slide-up bottom sheet on phones */}
      <aside
        className={`order-2 lg:order-1 fixed inset-x-0 bottom-0 z-50 w-full max-h-[68dvh] rounded-t-2xl border-t border-x border-[#c4b8a1] dark:border-[#3d4450] shadow-[0_-12px_36px_rgba(37,32,25,0.22)] pb-[env(safe-area-inset-bottom)] flex flex-col pdf-panel transition-transform duration-200 ease-out lg:static lg:inset-auto lg:z-auto lg:w-[344px] lg:max-h-none lg:shrink-0 lg:rounded-[6px] lg:border lg:shadow-none lg:pb-0 lg:translate-y-0 lg:pointer-events-auto lg:visible ${
          mobileSheetOpen
            ? 'translate-y-0 pointer-events-auto visible'
            : 'translate-y-full pointer-events-none invisible lg:pointer-events-auto lg:visible'
        }`}
      >
        {/* Mobile Sheet Grab Handle & Quick Tab Header */}
        <div className="lg:hidden shrink-0 px-3 pt-2 pb-2 border-b border-[#c4b8a1]/30 dark:border-[#323842] bg-[#ebe4d5]/95 dark:bg-[#262b33]/95 rounded-t-2xl">
          <div className="mx-auto w-10 h-1 rounded-full bg-[#c4b8a1] dark:bg-[#4a515e] mb-2" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {mobileTabs.map((t) => {
                const active = mobileTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMobileTab(t.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-[#faf6ed]'
                        : 'text-[#6b6152] dark:text-[#d8d4cc] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] hover:text-[#252019] dark:hover:text-white'
                    }`}
                  >
                    <span>{t.label}</span>
                    {typeof t.badge === 'number' && (
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          active ? 'text-[#e5dccb]' : 'text-[#8c806f]'
                        }`}
                      >
                        {t.badge}
                      </span>
                    )}
                    {t.badge === true && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          active ? 'bg-[#f4d58d] dark:bg-[#5c400e]' : 'bg-[#b7791f]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label={`Close ${activeMobileTabMeta.label} panel`}
              className="p-1.5 rounded-lg text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Inspector Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#c4b8a1]/22">
        {/* Target UV Sheet & Stock */}
        <div className={mobileTab === 'stock' ? '' : 'hidden lg:block'}>
        <CollapsiblePanel
          panelId="wrap.sheetStock"
          title="UV Sheet & Paper Stock"
          priority="high"
          autoReveal={mobileSheetOpen && mobileTab === 'stock'}
          summary={`${formatDim(layout.sheetWidth, params.unit, 0)}×${formatDim(layout.sheetHeight, params.unit, 0)} ${params.unit}`}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44]">
              {availableTargets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTarget(t.id)}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeTarget === t.id
                      ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs'
                      : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                  }`}
                >
                  {t.partCode}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <WrapColorPicker
                label="Wrap Paper Stock"
                color={design.paperColor}
                fill={design.paperFill}
                allowGradients={true}
                quickSwatches={PAPER_SWATCHES.map((s) => s.hex)}
                onChangeColor={(nextHex) =>
                  updateDesign((prev) => ({
                    ...prev,
                    paperColor: nextHex,
                    paperFill: prev.paperFill
                      ? { ...prev.paperFill, solidColor: nextHex }
                      : undefined,
                  }))
                }
                onChangeFill={(nextFill) =>
                  updateDesign((prev) => ({
                    ...prev,
                    paperColor: nextFill.solidColor || prev.paperColor,
                    paperFill: nextFill,
                  }))
                }
              />

              <div className="grid grid-cols-4 gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44]">
                {(['matte', 'satin', 'kraft', 'linen'] as const).map((fin) => (
                  <button
                    key={fin}
                    type="button"
                    onClick={() => updateDesign((prev) => ({ ...prev, paperFinish: fin }))}
                    className={`py-1 text-[11px] font-medium capitalize rounded-md cursor-pointer ${
                      design.paperFinish === fin
                        ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs'
                        : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                    }`}
                  >
                    {fin}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CollapsiblePanel>
        </div>

        {/* Add Elements */}
        <div className={mobileTab === 'add' ? '' : 'hidden lg:block'}>
        <CollapsiblePanel
          panelId="wrap.addArtwork"
          title="Place Artwork on UV"
          priority="high"
          autoReveal={mobileSheetOpen && mobileTab === 'add'}
          headerActions={
            <button
              type="button"
              onClick={handleApplySample}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4e402e] dark:text-[#f5f2ec] hover:text-[#252019] dark:hover:text-white cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Sample Brand</span>
            </button>
          }
        >
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => handleAddText()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <Type className="w-4 h-4 text-[#4e402e] dark:text-[#f5f2ec]" />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <ImageIcon className="w-4 h-4 text-[#4e402e] dark:text-[#f5f2ec]" />
              <span>Image</span>
            </button>
            <button
              type="button"
              onClick={() => svgInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <FileCode2 className="w-4 h-4 text-[#4e402e] dark:text-[#f5f2ec]" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={handleAddRect}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <Square className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              <span>Rect</span>
            </button>
            <button
              type="button"
              onClick={handleAddEllipse}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <Circle className="w-4 h-4 text-[#5d4d38] dark:text-[#f0c78c]" />
              <span>Circle</span>
            </button>
            <button
              type="button"
              onClick={handleAddLine}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <Minus className="w-4 h-4 text-[#5d4d38] dark:text-[#f0c78c]" />
              <span>Line</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddCodeElement('qr')}
              title="Generate scannable QR code for any URL or text"
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <QrCode className="w-4 h-4 text-[#252019] dark:text-white" />
              <span>QR</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddCodeElement('barcode')}
              title="Generate scannable Barcode (Code128 / EAN-13 / UPC)"
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
            >
              <ScanBarcode className="w-4 h-4 text-[#252019] dark:text-white" />
              <span>Barcode</span>
            </button>
          </div>
          <div className="mt-2 pt-2 border-t border-[#c4b8a1]/28">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-[#7a6f5f] dark:text-[#d0ccc4] mb-1.5">
              Packaging Containers
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => handleAddContentBlock('ingredients')}
                className="flex flex-col items-center justify-center gap-1 py-1.5 px-1 text-[10px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
              >
                <Table2 className="w-3.5 h-3.5 text-[#5d4d38] dark:text-[#f0c78c]" />
                <span>Ingredients</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddContentBlock('directions')}
                className="flex flex-col items-center justify-center gap-1 py-1.5 px-1 text-[10px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[#5d4d38] dark:text-[#f0c78c]" />
                <span>Directions</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddContentBlock('about')}
                className="flex flex-col items-center justify-center gap-1 py-1.5 px-1 text-[10px] font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg cursor-pointer transition-colors"
              >
                <Info className="w-3.5 h-3.5 text-[#5d4d38] dark:text-[#f0c78c]" />
                <span>About</span>
              </button>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#efe8db] dark:bg-[#262b33] hover:bg-[#e1d6c1] dark:hover:bg-[#343a44] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded-lg cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Local Font</span>
            </button>
            <button
              type="button"
              onClick={() => txtInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium text-[#332d24] dark:text-white bg-[#efe8db] dark:bg-[#262b33] hover:bg-[#e1d6c1] dark:hover:bg-[#343a44] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded-lg cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Import .TXT</span>
            </button>
          </div>
          {fontStatus && (
            <p className="mt-1.5 text-[11px] text-[#5d4d38] dark:text-[#f0c78c] font-medium">{fontStatus}</p>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            onChange={handleUploadImage}
            className="hidden"
          />
          <input
            ref={svgInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            onChange={handleUploadSvg}
            className="hidden"
          />
          <input
            ref={fontInputRef}
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            onChange={handleUploadLocalFont}
            className="hidden"
          />
          <input
            ref={txtInputRef}
            type="file"
            accept=".txt,text/plain"
            onChange={handleUploadTxtCopy}
            className="hidden"
          />
        </CollapsiblePanel>
        </div>

        {/* Figma-Inspired Packaging Design Templates */}
        <div className={mobileTab === 'templates' ? '' : 'hidden lg:block'}>
        <CollapsiblePanel
          panelId="wrap.figmaTemplates"
          title="Design Templates"
          priority="high"
          autoReveal={mobileSheetOpen && mobileTab === 'templates'}
          summary={`${FIGMA_WRAP_TEMPLATES.length}`}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {FIGMA_WRAP_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  if (!heroPanel) return;
                  const next = tpl.build(heroPanel, layout.sheetWidth, layout.sheetHeight);
                  updateDesign(() => next, true);
                  setSelectedId(null);
                  closeSheetOnMobile();
                }}
                className="group text-left rounded-lg border border-[#d6ccb8] dark:border-[#323842] hover:border-[#5d4d38] dark:hover:border-[#c99a5b] overflow-hidden bg-[#faf7f0] dark:bg-[#181a1d] cursor-pointer transition-all"
              >
                <div
                  className="h-11 px-2 flex flex-col justify-center relative"
                  style={{ backgroundColor: tpl.previewBg }}
                >
                  <span
                    className="w-6 h-1 rounded-full mb-1"
                    style={{ backgroundColor: tpl.previewAccent }}
                  />
                  <span
                    className="text-[10px] font-bold truncate leading-none"
                    style={{ color: tpl.previewText }}
                  >
                    {tpl.name}
                  </span>
                </div>
                <div className="px-2 py-1 flex items-center justify-between text-[10px] text-[#736858] dark:text-[#d4d0c8]">
                  <span className="truncate">{tpl.tag}</span>
                  <span className="uppercase font-mono">{tpl.paperFinish}</span>
                </div>
              </button>
            ))}
          </div>
        </CollapsiblePanel>
        </div>

        {/* Selected Element Properties */}
        <div className={mobileTab === 'edit' ? '' : 'hidden lg:block'}>
        {selectedEl ? (
          <CollapsiblePanel
            panelId="wrap.selectedElement"
            title={`Selected ${selectedEl.kind === 'text' ? 'Text' : selectedEl.kind === 'image' ? 'Logo / Image' : 'Shape'}`}
            priority="high"
            autoReveal={true}
            headerActions={
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => moveElementOrder(selectedEl.id, 1)}
                  title="Bring forward"
                  className="p-1 text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white rounded hover:bg-slate-200/70 dark:hover:bg-[#343a44]/85 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveElementOrder(selectedEl.id, -1)}
                  title="Send backward"
                  className="p-1 text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white rounded hover:bg-slate-200/70 dark:hover:bg-[#343a44]/85 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dup: WrapElement = {
                      ...selectedEl,
                      id: `el-${Date.now()}`,
                      x: selectedEl.x + 8,
                      y: selectedEl.y + 8,
                    };
                    updateDesign((prev) => ({
                      ...prev,
                      elements: [...prev.elements, dup],
                    }));
                    setSelectedId(dup.id);
                  }}
                  title="Duplicate"
                  className="p-1 text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white rounded hover:bg-slate-200/70 dark:hover:bg-[#343a44]/85 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateDesign((prev) => ({
                      ...prev,
                      elements: prev.elements.filter((e) => e.id !== selectedEl.id),
                    }));
                    setSelectedId(null);
                  }}
                  title="Delete element"
                  className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            }
          >
            <div className="space-y-3">

            {/* Snap to Box Face */}
            <div>
              <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0] block mb-1">
                Snap Center &amp; Orient to Panel
              </span>
              <div className="flex flex-wrap gap-1">
                {layout.panels.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      updateElement(selectedEl.id, {
                        x: Number((p.x + p.w / 2).toFixed(2)),
                        y: Number((p.y + p.h / 2).toFixed(2)),
                        rotation: p.uprightRotation,
                      })
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] hover:border-blue-500 hover:text-blue-700 rounded cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Figma Alignment Controls */}
            <div>
              <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0] block mb-1">
                Align to Hero Panel
              </span>
              <div className="grid grid-cols-6 gap-1">
                {(
                  [
                    { id: 'left' as const, label: 'L' },
                    { id: 'centerH' as const, label: 'CH' },
                    { id: 'right' as const, label: 'R' },
                    { id: 'top' as const, label: 'T' },
                    { id: 'centerV' as const, label: 'CV' },
                    { id: 'bottom' as const, label: 'B' },
                  ]
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => alignSelectedToPanel(a.id)}
                    title={`Align ${a.label}`}
                    className="py-1 text-[10px] font-mono font-semibold bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] hover:border-[#5d4d38] dark:hover:border-[#c99a5b] rounded cursor-pointer"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedEl.kind === 'text' && (
              <>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Text Copy (multi-line)</span>
                  <textarea
                    rows={2}
                    value={selectedEl.text ?? ''}
                    onChange={(e) =>
                      updateElement(selectedEl.id, {
                        text: e.target.value,
                        label: e.target.value.split('\n')[0].slice(0, 20) || 'Text',
                      })
                    }
                    className="mt-1 w-full p-2 text-xs text-[#252019] dark:text-white bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b] resize-y"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Font ({allFonts.length})</span>
                    <select
                      value={selectedEl.fontFamily ?? CURATED_WRAP_FONTS[0].value}
                      onChange={(e) =>
                        updateElement(selectedEl.id, { fontFamily: e.target.value })
                      }
                      style={{ fontFamily: selectedEl.fontFamily ?? CURATED_WRAP_FONTS[0].value }}
                      className="mt-1 w-full h-8 px-2 text-xs text-[#252019] dark:text-white bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                    >
                      {FONT_CATEGORIES.map((cat) => {
                        const group = allFonts.filter((f) => f.category === cat);
                        if (group.length === 0) return null;
                        return (
                          <optgroup key={cat} label={cat}>
                            {group.map((f) => (
                              <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                                {f.label}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Size (mm)</span>
                    <input
                      type="number"
                      min={2}
                      max={80}
                      step={0.5}
                      value={selectedEl.fontSize ?? 10}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v))
                          updateElement(selectedEl.id, { fontSize: Math.max(2, v) });
                      }}
                      className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Align</span>
                    <div className="mt-1 grid grid-cols-3 p-0.5 bg-[#ebe4d5] dark:bg-[#262b33] rounded">
                      {(['left', 'center', 'right'] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => updateElement(selectedEl.id, { textAlign: al })}
                          className={`py-1 flex items-center justify-center rounded cursor-pointer ${
                            (selectedEl.textAlign ?? 'center') === al
                              ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                              : 'text-[#544c40] dark:text-[#f0ede6]'
                          }`}
                        >
                          {al === 'left' ? (
                            <AlignLeft className="w-3.5 h-3.5" />
                          ) : al === 'center' ? (
                            <AlignCenter className="w-3.5 h-3.5" />
                          ) : (
                            <AlignRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Case</span>
                    <div className="mt-1 grid grid-cols-4 p-0.5 bg-[#ebe4d5] dark:bg-[#262b33] rounded text-[10px] font-mono">
                      {(
                        [
                          { id: 'none' as const, label: '–' },
                          { id: 'uppercase' as const, label: 'AA' },
                          { id: 'lowercase' as const, label: 'aa' },
                          { id: 'capitalize' as const, label: 'Ab' },
                        ]
                      ).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => updateElement(selectedEl.id, { textTransform: c.id })}
                          className={`py-1 rounded cursor-pointer ${
                            (selectedEl.textTransform ?? 'none') === c.id
                              ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs font-semibold'
                              : 'text-[#544c40] dark:text-[#f0ede6]'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Weight</span>
                    <select
                      value={selectedEl.fontWeight ?? '700'}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          fontWeight: e.target.value as '400' | '500' | '600' | '700',
                        })
                      }
                      className="mt-1 w-full h-8 px-1.5 text-[11px] text-[#252019] dark:text-white bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                    >
                      <option value="400">Regular</option>
                      <option value="500">Medium</option>
                      <option value="600">Semi</option>
                      <option value="700">Bold</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Track</span>
                    <input
                      type="number"
                      min={-1}
                      max={10}
                      step={0.2}
                      value={selectedEl.letterSpacing ?? 0}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) updateElement(selectedEl.id, { letterSpacing: v });
                      }}
                      className="mt-1 w-full h-8 px-1.5 text-[11px] font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Line H</span>
                    <input
                      type="number"
                      min={0.7}
                      max={3}
                      step={0.05}
                      value={selectedEl.lineHeight ?? 1.2}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) updateElement(selectedEl.id, { lineHeight: Math.max(0.7, v) });
                      }}
                      className="mt-1 w-full h-8 px-1.5 text-[11px] font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                    />
                  </label>
                </div>
              </>
            )}

            {(selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse') && (
              <div className="pt-1">
                {(selectedEl.strokeWidth ?? 0) <= 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedEl.id, {
                        strokeWidth: 0.8,
                        strokeColor: selectedEl.strokeColor ?? '#252019',
                        strokeOpacity: selectedEl.strokeOpacity ?? 1,
                      })
                    }
                    className="w-full h-8 px-3 rounded-lg border border-dashed border-[#c4b8a1] dark:border-[#3d4450] bg-[#f4efe4]/75 dark:bg-[#1f2329]/85 hover:bg-[#ebe4d5] dark:hover:bg-[#2e343d] text-xs font-semibold text-[#3d352a] dark:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Stroke</span>
                  </button>
                ) : (
                  <div className="space-y-2 p-2.5 rounded-lg bg-[#f4efe4]/70 dark:bg-[#1f2329]/85 border border-[#c4b8a1]/45 dark:border-[#3a404a]">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#3d352a] dark:text-white">Stroke</span>
                      <button
                        type="button"
                        onClick={() => updateElement(selectedEl.id, { strokeWidth: 0 })}
                        aria-label="Remove stroke"
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-[#9b2c2c] dark:text-[#ff9c9c] hover:text-[#7f1d1d] dark:hover:text-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                    <label className="block">
                      <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Stroke Width (mm)</span>
                      <input
                        type="number"
                        min={0.1}
                        max={12}
                        step={0.1}
                        value={selectedEl.strokeWidth ?? 0.8}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v)) {
                            updateElement(selectedEl.id, {
                              strokeWidth: Math.max(0.1, v),
                              strokeColor: selectedEl.strokeColor ?? '#252019',
                            });
                          }
                        }}
                        className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded"
                      />
                    </label>
                    <WrapColorPicker
                      label="Stroke Color"
                      compact
                      color={selectedEl.strokeColor ?? '#252019'}
                      quickSwatches={INK_SWATCHES}
                      onChangeColor={(hex) => updateElement(selectedEl.id, { strokeColor: hex })}
                    />
                    <label className="block pt-0.5">
                      <div className="flex items-center justify-between text-[11px] text-[#574e41] dark:text-[#ece8e0] mb-1">
                        <span>Stroke Opacity</span>
                        <span className="font-mono tabular-nums">
                          {Math.round((selectedEl.strokeOpacity ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedEl.strokeOpacity ?? 1}
                        onChange={(e) =>
                          updateElement(selectedEl.id, { strokeOpacity: parseFloat(e.target.value) })
                        }
                        className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {selectedEl.kind !== 'text' && (
              <div
                className={
                  selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse'
                    ? 'grid grid-cols-[1fr_auto_1fr] items-end gap-1.5'
                    : 'grid grid-cols-2 gap-2'
                }
              >
                <label className="block min-w-0">
                  <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Width (mm)</span>
                  <input
                    type="number"
                    min={2}
                    max={800}
                    step={1}
                    value={selectedEl.width}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isNaN(v)) return;
                      const w = Math.max(2, v);
                      if (selectedEl.kind === 'image' && selectedEl.imageAspect) {
                        updateElement(selectedEl.id, {
                          width: w,
                          height: Number((w / selectedEl.imageAspect).toFixed(1)),
                        });
                      } else if (
                        selectedEl.linkDimensions &&
                        (selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse')
                      ) {
                        updateElement(selectedEl.id, { width: w, height: w });
                      } else {
                        updateElement(selectedEl.id, { width: w });
                      }
                    }}
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                  />
                </label>

                {(selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse') && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextLinked = !selectedEl.linkDimensions;
                      updateElement(selectedEl.id, {
                        linkDimensions: nextLinked,
                        ...(nextLinked ? { height: selectedEl.width } : {}),
                      });
                    }}
                    aria-pressed={Boolean(selectedEl.linkDimensions)}
                    title={
                      selectedEl.linkDimensions
                        ? 'Unlink width and height'
                        : 'Equate width and height (1:1)'
                    }
                    aria-label={
                      selectedEl.linkDimensions
                        ? 'Unlink width and height'
                        : 'Equate width and height (1:1)'
                    }
                    className={`h-8 w-8 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer shrink-0 ${
                      selectedEl.linkDimensions
                        ? 'bg-[#5d4d38] dark:bg-[#8a6534] border-[#493c2b] text-white shadow-2xs'
                        : 'bg-[#f4efe4] dark:bg-[#1f2329] border-[#c4b8a1]/55 dark:border-[#3f4550] text-[#544c40] dark:text-[#f0ede6] hover:bg-[#e7dfd0] dark:hover:bg-[#2e343d]'
                    }`}
                  >
                    {selectedEl.linkDimensions ? (
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Unlink2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                <label className="block min-w-0">
                  <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Height (mm)</span>
                  <input
                    type="number"
                    min={2}
                    max={800}
                    step={1}
                    value={selectedEl.height}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isNaN(v)) return;
                      const h = Math.max(2, v);
                      if (selectedEl.kind === 'image' && selectedEl.imageAspect) {
                        updateElement(selectedEl.id, {
                          height: h,
                          width: Number((h * selectedEl.imageAspect).toFixed(1)),
                        });
                      } else if (
                        selectedEl.linkDimensions &&
                        (selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse')
                      ) {
                        updateElement(selectedEl.id, { width: h, height: h });
                      } else {
                        updateElement(selectedEl.id, { height: h });
                      }
                    }}
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                  />
                </label>
              </div>
            )}

            {selectedEl.kind !== 'image' && (
              <WrapColorPicker
                label={selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse' ? 'Fill' : 'Color'}
                color={selectedEl.color}
                fill={selectedEl.fill}
                allowGradients={selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse'}
                quickSwatches={INK_SWATCHES}
                onChangeColor={(nextHex) =>
                  updateDesign((prev) => ({
                    ...prev,
                    elements: prev.elements.map((el) =>
                      el.id === selectedEl.id
                        ? {
                            ...el,
                            color: nextHex,
                            fill: el.fill ? { ...el.fill, solidColor: nextHex } : undefined,
                          }
                        : el
                    ),
                  }))
                }
                onChangeFill={(nextFill) =>
                  updateDesign((prev) => ({
                    ...prev,
                    elements: prev.elements.map((el) =>
                      el.id === selectedEl.id
                        ? {
                            ...el,
                            color: nextFill.solidColor || el.color,
                            fill: nextFill,
                          }
                        : el
                    ),
                  }))
                }
              />
            )}

            {selectedEl.contentBlock && (() => {
              const cb = selectedEl.contentBlock;
              const updateBlock = (patch: Partial<typeof cb>) => {
                updateElement(selectedEl.id, {
                  contentBlock: { ...cb, ...patch },
                });
              };
              const rows = cb.rows ?? [];
              return (
                <div className="pt-2.5 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#4d453a] dark:text-[#f2f0ec]">
                      {cb.kind === 'ingredients'
                        ? 'Ingredients Table'
                        : cb.kind === 'directions'
                          ? 'Directions Container'
                          : 'About Container'}
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_74px] gap-1.5">
                    <label className="block">
                      <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Heading</span>
                      <input
                        type="text"
                        value={cb.heading}
                        onChange={(e) => updateBlock({ heading: e.target.value })}
                        className="mt-1 w-full h-8 px-2 text-xs text-[#252019] dark:text-white bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Size</span>
                      <input
                        type="number"
                        min={1.8}
                        max={12}
                        step={0.2}
                        value={cb.fontSize ?? 3.1}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v)) updateBlock({ fontSize: Math.max(1.8, v) });
                        }}
                        className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded"
                      />
                    </label>
                  </div>

                  <WrapColorPicker
                    label="Copy Color"
                    compact
                    color={cb.textColor}
                    quickSwatches={INK_SWATCHES}
                    onChangeColor={(hex) => updateBlock({ textColor: hex })}
                  />

                  {cb.kind === 'ingredients' ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Rows</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock({
                              rows: [
                                ...rows,
                                { id: `ing-${Date.now()}`, name: 'New Item', amount: '—' },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#5d4d38] dark:text-[#f0c78c] hover:text-[#252019] dark:hover:text-white cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Row</span>
                        </button>
                      </div>
                      <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                        {rows.map((row, ri) => (
                          <div key={row.id} className="grid grid-cols-[1fr_56px_auto] items-center gap-1">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => {
                                const nextRows = rows.map((r, idx) =>
                                  idx === ri ? { ...r, name: e.target.value } : r
                                );
                                updateBlock({ rows: nextRows });
                              }}
                              placeholder="Ingredient"
                              className="h-7 px-1.5 text-[11px] bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded min-w-0"
                            />
                            <input
                              type="text"
                              value={row.amount}
                              onChange={(e) => {
                                const nextRows = rows.map((r, idx) =>
                                  idx === ri ? { ...r, amount: e.target.value } : r
                                );
                                updateBlock({ rows: nextRows });
                              }}
                              placeholder="Amt"
                              className="h-7 px-1.5 text-[11px] font-mono bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded min-w-0 text-right"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateBlock({ rows: rows.filter((_, idx) => idx !== ri) })
                              }
                              aria-label="Delete row"
                              className="p-1 text-[#7a6f5f] dark:text-[#d0ccc4] hover:text-[#9b2c2c] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <label className="block">
                      <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Body Copy</span>
                      <textarea
                        rows={3}
                        value={cb.bodyText ?? ''}
                        onChange={(e) => updateBlock({ bodyText: e.target.value })}
                        className="mt-1 w-full px-2 py-1.5 text-xs bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b]"
                      />
                    </label>
                  )}
                </div>
              );
            })()}

            {selectedEl.codeMeta && (() => {
              const meta = selectedEl.codeMeta;
              const regenerateCode = (patch: Partial<WrapCodeMeta>) => {
                const nextMeta: WrapCodeMeta = { ...meta, ...patch };
                const gen = generateWrapCodeSvg(nextMeta);
                const nextHeight = Number((selectedEl.width / gen.aspect).toFixed(1));
                updateElement(selectedEl.id, {
                  codeMeta: nextMeta,
                  imageDataUrl: gen.dataUrl,
                  svgOriginalUrl: gen.dataUrl,
                  imageAspect: gen.aspect,
                  height: Math.max(6, nextHeight),
                  color: nextMeta.fgColor,
                  label:
                    nextMeta.kind === 'qr'
                      ? `QR · ${nextMeta.payload.slice(0, 14) || 'Link'}`
                      : `Barcode · ${gen.effectivePayload.slice(0, 14)}`,
                });
              };
              const livePreview = generateWrapCodeSvg(meta);
              return (
                <div className="pt-2.5 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#4d453a] dark:text-[#f2f0ec]">
                      {meta.kind === 'qr' ? 'QR Code Generator' : 'Barcode Generator'}
                    </span>
                    <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-[#ebe4d5] dark:bg-[#262b33] rounded-md text-[10px] font-medium">
                      {(['qr', 'barcode'] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() =>
                            regenerateCode({
                              kind: k,
                              format: k === 'barcode' ? meta.format ?? 'CODE128' : undefined,
                            })
                          }
                          className={`px-2 py-0.5 rounded uppercase cursor-pointer ${
                            meta.kind === k ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-2xs' : 'text-[#544c40] dark:text-[#f0ede6]'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Link / Text</span>
                    <input
                      type="text"
                      value={meta.payload}
                      placeholder={meta.kind === 'qr' ? 'https://example.com' : 'SKU-001234'}
                      onChange={(e) => regenerateCode({ payload: e.target.value })}
                      className="mt-1 w-full h-8 px-2 text-xs text-[#252019] dark:text-white bg-white dark:bg-[#1f2226] border border-[#c4b8a1]/55 dark:border-[#3f4550] rounded focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b]"
                    />
                  </label>

                  {meta.kind === 'barcode' && (
                    <label className="block">
                      <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Symbology</span>
                      <select
                        value={meta.format ?? 'CODE128'}
                        onChange={(e) =>
                          regenerateCode({ format: e.target.value as WrapBarcodeFormat })
                        }
                        className="mt-1 w-full h-8 px-2 text-xs text-[#252019] dark:text-white bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                      >
                        <option value="CODE128">Code 128 (Any text / SKU)</option>
                        <option value="EAN13">EAN-13 (12–13 digits)</option>
                        <option value="UPC">UPC-A (11–12 digits)</option>
                        <option value="CODE39">Code 39 (Alphanumeric)</option>
                      </select>
                    </label>
                  )}

                  {livePreview.warning && (
                    <p className="text-[10px] text-[#b45309] dark:text-[#fcd34d]">{livePreview.warning}</p>
                  )}

                  <div className="space-y-2">
                    <WrapColorPicker
                      label="Code Ink Color"
                      compact
                      color={meta.fgColor}
                      quickSwatches={['#0F172A', '#252019', '#1E293B', '#14532D', '#7F1D1D', '#F8FAFC']}
                      onChangeColor={(fg) => regenerateCode({ fgColor: fg })}
                    />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Backdrop</span>
                        <button
                          type="button"
                          onClick={() =>
                            regenerateCode({
                              bgColor: meta.bgColor === 'transparent' ? '#FFFFFF' : 'transparent',
                            })
                          }
                          className="text-[10px] font-medium text-[#5d4d38] dark:text-[#f0c78c] hover:underline cursor-pointer"
                        >
                          {meta.bgColor === 'transparent' ? 'Use Solid White' : 'Make Transparent'}
                        </button>
                      </div>
                      {meta.bgColor !== 'transparent' && (
                        <WrapColorPicker
                          compact
                          color={meta.bgColor}
                          quickSwatches={['#FFFFFF', '#F8FAFC', '#F3EFE6', '#0F172A']}
                          onChangeColor={(bg) => regenerateCode({ bgColor: bg })}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">X (mm)</span>
                <input
                  type="number"
                  step={1}
                  value={selectedEl.x}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { x: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Y (mm)</span>
                <input
                  type="number"
                  step={1}
                  value={selectedEl.y}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { y: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#574e41] dark:text-[#ece8e0]">Rot (°)</span>
                <input
                  type="number"
                  step={15}
                  value={selectedEl.rotation}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { rotation: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/38 dark:border-[#343a44] rounded"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] text-[#574e41] dark:text-[#ece8e0] mb-1">
                <span>
                  {selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse'
                    ? 'Fill Opacity'
                    : 'Opacity'}
                </span>
                <span className="font-mono tabular-nums">
                  {Math.round((selectedEl.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={selectedEl.opacity ?? 1}
                onChange={(e) =>
                  updateElement(selectedEl.id, { opacity: parseFloat(e.target.value) })
                }
                className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
              />
            </label>

            {selectedEl.kind === 'image' && (() => {
              const adj = normalizeImageAdjustments(selectedEl.imageAdjustments);
              const setAdj = (key: keyof WrapImageAdjustments, val: number) => {
                updateElement(selectedEl.id, {
                  imageAdjustments: { ...adj, [key]: val },
                });
              };
              const applySvgInk = (tintHex?: string) => {
                const orig = selectedEl.svgOriginalUrl ?? selectedEl.imageDataUrl;
                if (!orig) return;
                if (!tintHex) {
                  updateElement(selectedEl.id, {
                    imageDataUrl: orig,
                    svgTint: undefined,
                  });
                  return;
                }
                const recolored = recolorSvgDataUrl(orig, tintHex);
                if (recolored) {
                  updateElement(selectedEl.id, {
                    imageDataUrl: recolored.dataUrl,
                    svgTint: tintHex,
                  });
                }
              };
              const sliders: Array<{
                key: keyof WrapImageAdjustments;
                label: string;
                min: number;
                max: number;
                unit: string;
              }> = [
                { key: 'brightness', label: 'Brightness', min: -100, max: 100, unit: '' },
                { key: 'contrast', label: 'Contrast', min: -100, max: 100, unit: '' },
                { key: 'highlights', label: 'Highlights', min: -100, max: 100, unit: '' },
                { key: 'shadows', label: 'Shadows', min: -100, max: 100, unit: '' },
                { key: 'saturation', label: 'Saturation', min: -100, max: 100, unit: '' },
                { key: 'warmth', label: 'Warmth', min: -100, max: 100, unit: '' },
                { key: 'hueRotate', label: 'Hue', min: -180, max: 180, unit: '°' },
              ];
              return (
                <div className="pt-2.5 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
                  {selectedEl.isSvg && !selectedEl.codeMeta && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold text-[#4d453a] dark:text-[#f2f0ec]">
                          SVG Ink Color
                        </span>
                        {selectedEl.svgTint && (
                          <button
                            type="button"
                            onClick={() => applySvgInk(undefined)}
                            className="text-[10px] text-[#4e402e] dark:text-[#f5f2ec] hover:underline cursor-pointer"
                          >
                            Original
                          </button>
                        )}
                      </div>
                      <WrapColorPicker
                        compact
                        color={selectedEl.svgTint ?? '#0F172A'}
                        quickSwatches={INK_SWATCHES}
                        onChangeColor={(hex) => applySvgInk(hex)}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#4d453a] dark:text-[#f2f0ec]">
                      Image Adjustments
                    </span>
                    {hasActiveImageAdjustments(adj) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateElement(selectedEl.id, {
                            imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
                          })
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-[#4e402e] dark:text-[#f5f2ec] hover:text-[#252019] dark:hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {sliders.map((s) => (
                      <label key={s.key} className="block">
                        <div className="flex items-center justify-between text-[11px] text-[#574e41] dark:text-[#ece8e0]">
                          <span>{s.label}</span>
                          <span className="font-mono tabular-nums text-[10px]">
                            {adj[s.key] > 0 ? `+${adj[s.key]}` : adj[s.key]}
                            {s.unit}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          step={1}
                          value={adj[s.key]}
                          onChange={(e) => setAdj(s.key, parseInt(e.target.value, 10))}
                          className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer h-1.5"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              );
            })()}
            </div>
          </CollapsiblePanel>
        ) : (
          <div className="px-4 py-3 text-xs text-[#6b6152] dark:text-[#d8d4cc]">
            Click any element on the UV artboard to adjust copy, transform, or snap to a face.
          </div>
        )}
        </div>

        {/* Artwork Layers (Low Priority Dropdown) */}
        <div className={mobileTab === 'layers' ? '' : 'hidden lg:block'}>
        <CollapsiblePanel
          panelId="wrap.layers"
          title="Placed Artwork"
          priority="low"
          autoReveal={mobileSheetOpen && mobileTab === 'layers'}
          summary={`${design.elements.length}`}
          headerActions={
            design.elements.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  updateDesign((prev) => ({ ...prev, elements: [] }));
                  setSelectedId(null);
                }}
                className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] hover:text-red-600 cursor-pointer"
              >
                Clear All
              </button>
            ) : undefined
          }
        >
          {design.elements.length === 0 ? (
            <p className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
              No artwork placed on {layout.partCode} yet. Add text, upload a logo, or load a sample brand layout.
            </p>
          ) : (
            <div ref={layerListRef} className="space-y-1">
              {[...design.elements].reverse().map((el, displayIdx) => (
                <React.Fragment key={el.id}>
                  {dragLayerIdx !== null && dropLayerSlot === displayIdx && dragLayerIdx !== displayIdx && (
                    <div className="h-0.5 rounded-full bg-[#5d4d38] dark:bg-[#8a6534] mx-1" />
                  )}
                  <div
                    data-layer-row={displayIdx}
                    onClick={() => setSelectedId(el.id)}
                    className={`w-full px-1.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-1 cursor-pointer select-none transition-opacity ${
                      selectedId === el.id
                        ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                        : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                    } ${el.hidden ? 'opacity-50' : ''} ${dragLayerIdx === displayIdx ? 'opacity-45 ring-1 ring-[#5d4d38]' : ''}`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => startLayerDrag(displayIdx, e)}
                      aria-label="Drag to reorder layer"
                      title="Drag to reorder"
                      className="p-0.5 text-[#8a7d6a] dark:text-[#c8c4bc] hover:text-[#252019] dark:hover:text-white cursor-grab active:cursor-grabbing touch-none shrink-0"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </button>
                    <span className="truncate font-medium flex-1">
                      {el.kind === 'text' ? el.text?.split('\n')[0] : el.label || el.kind}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateElement(el.id, { locked: !el.locked });
                      }}
                      title={el.locked ? 'Unlock layer' : 'Lock layer'}
                      className="p-0.5 text-[#736858] dark:text-[#d4d0c8] hover:text-[#252019] dark:hover:text-white cursor-pointer"
                    >
                      {el.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-50" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateElement(el.id, { hidden: !el.hidden });
                      }}
                      title={el.hidden ? 'Show layer' : 'Hide layer'}
                      className="p-0.5 text-[#736858] dark:text-[#d4d0c8] hover:text-[#252019] dark:hover:text-white cursor-pointer"
                    >
                      {el.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 opacity-60" />}
                    </button>
                  </div>
                </React.Fragment>
              ))}
              {dragLayerIdx !== null && dropLayerSlot === design.elements.length && (
                <div className="h-0.5 rounded-full bg-[#5d4d38] dark:bg-[#8a6534] mx-1" />
              )}
            </div>
          )}
        </CollapsiblePanel>
        </div>
        </div>
      </aside>

      {/* Main UV Map Artboard Viewport — Hero first on phones! */}
      <div className="order-1 lg:order-2 flex-1 flex flex-col gap-1.5 lg:gap-2.5 min-w-0 min-h-0">
        {/* Toolbar */}
        <div className="pdf-mint-pill rounded-[14px] px-2 sm:px-3.5 py-1 sm:py-1.5 flex items-center justify-between gap-1.5 sm:gap-3 shrink-0 overflow-x-auto no-scrollbar mx-auto max-w-full w-full lg:w-auto">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="hidden sm:inline text-xs font-semibold text-[#252019] dark:text-white">
              {layout.title}
            </span>
            <span className="hidden sm:inline text-[#c4b8a1]/60 dark:text-[#8c929e]/75">·</span>
            <span className="text-[11px] sm:text-xs font-mono font-semibold sm:font-normal text-[#252019] dark:text-white sm:text-[#6b6152] tabular-nums">
              <span className="sm:hidden">{layout.partCode}</span>
              <span className="hidden sm:inline">UV Map ({layout.partCode})</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center border border-[#c4b8a1]/42 dark:border-[#383e48] rounded-lg bg-[#f4efe4]/90 dark:bg-[#1f2329]/92">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="p-1.5 text-[#4d453a] dark:text-[#f2f0ec] hover:text-[#252019] dark:hover:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
                className="p-1.5 text-[#4d453a] dark:text-[#f2f0ec] hover:text-[#252019] dark:hover:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] disabled:opacity-35 cursor-pointer border-l border-[#c4b8a1]/30 dark:border-[#323842]"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showGuides
                  ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/45 dark:border-[#c99a5b]/60 text-[#252019] dark:text-white'
                  : 'bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
              }`}
            >
              {showGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">UV Fold Guides</span>
              <span className="sm:hidden">Guides</span>
            </button>

            <button
              type="button"
              onClick={() => setShowShadowZones((v) => !v)}
              title="Highlight areas hidden after box assembly (turn-in flaps, dust flaps, glue tabs)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showShadowZones
                  ? 'bg-[#fef3c7]/90 dark:bg-[#422a0a]/92 border-[#b45309]/45 dark:border-[#d97706]/60 text-[#78350f] dark:text-[#fde68a]'
                  : 'bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Shadow Zones</span>
              <span className="sm:hidden">Shadow</span>
            </button>

            <div className="inline-flex items-center border border-[#c4b8a1]/42 dark:border-[#383e48] rounded-lg bg-[#f4efe4]/90 dark:bg-[#1f2329]/92">
              <button
                type="button"
                onClick={() =>
                  setViewBox((p) => ({
                    x: p.x - p.w * 0.125,
                    y: p.y - p.h * 0.125,
                    w: p.w * 1.25,
                    h: p.h * 1.25,
                  }))
                }
                className="p-1.5 text-[#4d453a] dark:text-[#f2f0ec] hover:text-[#252019] dark:hover:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] cursor-pointer"
                aria-label="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-[#383127] dark:text-white border-x border-[#c4b8a1]/30 dark:border-[#323842]">
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setViewBox((p) => ({
                    x: p.x + p.w * 0.1,
                    y: p.y + p.h * 0.1,
                    w: p.w * 0.8,
                    h: p.h * 0.8,
                  }))
                }
                className="p-1.5 text-[#4d453a] dark:text-[#f2f0ec] hover:text-[#252019] dark:hover:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] cursor-pointer"
                aria-label="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={fitToCanvas}
                className="p-1.5 text-[#4d453a] dark:text-[#f2f0ec] hover:text-[#252019] dark:hover:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border-l border-[#c4b8a1]/30 dark:border-[#323842] cursor-pointer"
                aria-label="Fit UV map"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportUvPng}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#383127] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/42 dark:border-[#383e48] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export UV PNG</span>
              <span className="md:hidden">PNG</span>
            </button>

            {onExportWrapPdf && (
              <button
                type="button"
                onClick={onExportWrapPdf}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-medium text-[#332d24] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 hover:bg-[#dcd2be] dark:hover:bg-[#343a44] border border-[#c4b8a1]/42 dark:border-[#383e48] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-[#4e402e] dark:text-[#f5f2ec]" />
                <span className="hidden md:inline">Export Print PDF</span>
                <span className="md:hidden">PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpen3DPreview}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs font-semibold text-white bg-[#5d4d38] dark:bg-[#8a6534] hover:bg-[#493c2b] dark:hover:bg-[#9f753e] rounded-lg cursor-pointer whitespace-nowrap shadow-xs transition-colors"
            >
              <Box className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Preview on 3D Box</span>
              <span className="sm:hidden">3D</span>
            </button>
          </div>
        </div>

        {/* Interactive UV SVG Artboard */}
        <div
          ref={containerRef}
          className="flex-1 min-h-0 relative overflow-hidden bg-[#2f2a22] rounded-xl lg:rounded-none select-none touch-none"
        >
          {isSamplingColor && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#faf7f0]/95 dark:bg-[#181a1d]/95 backdrop-blur-sm border border-[#5d4d38] dark:border-[#c99a5b] shadow-lg text-xs text-[#252019] dark:text-white">
              <Pipette className="w-3.5 h-3.5 text-[#5d4d38] dark:text-[#f0c78c]" aria-hidden="true" />
              <span className="font-semibold">Click wrap artwork to sample color</span>
              {hoveredSampleHex && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#ebe4d5] dark:bg-[#262b33]">
                  <span
                    className="w-3 h-3 rounded-sm border border-black/20 dark:border-white/25"
                    style={{ backgroundColor: hoveredSampleHex }}
                  />
                  {hoveredSampleHex}
                </span>
              )}
              <button
                type="button"
                onClick={cancelColorSample}
                className="ml-1 px-2 py-0.5 rounded-md bg-[#ebe4d5] dark:bg-[#262b33] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] text-[11px] font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
          <svg
            ref={svgRef}
            className={`w-full h-full block touch-none ${isSamplingColor ? 'cursor-crosshair' : 'fc-cursor-crosshair'}`}
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
            onPointerDownCapture={(e) => {
              if (!isSamplingColor) return;
              e.stopPropagation();
              e.preventDefault();
              const pt = clientToWorld(e.clientX, e.clientY);
              commitColorSample(sampleColorAtWorld(pt.x, pt.y));
            }}
            onPointerDown={(e) => {
              if (isSamplingColor) return;
              activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore if synthetic pointer
              }
              if (activePointersRef.current.size >= 2) {
                const pts = Array.from(activePointersRef.current.values());
                const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                pinchStateRef.current = {
                  dist: Math.max(10, dist),
                  midX: (pts[0].x + pts[1].x) / 2,
                  midY: (pts[0].y + pts[1].y) / 2,
                  vb: viewBox,
                };
                dragRef.current = null;
                return;
              }
              if (e.target === svgRef.current || (e.target as HTMLElement).dataset.bg === '1') {
                setSelectedId(null);
                dragRef.current = {
                  type: 'pan',
                  clientX: e.clientX,
                  clientY: e.clientY,
                  vbX: viewBox.x,
                  vbY: viewBox.y,
                };
              }
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            {(() => {
              const renderSvgFillDef = (
                defId: string,
                fillSpec: WrapFillSpec | undefined,
                fallbackColor: string
              ): { defNode: React.ReactNode; fillAttr: string } => {
                if (!fillSpec && fallbackColor === 'transparent') {
                  return { defNode: null, fillAttr: 'none' };
                }
                const resolved = resolveFillSpec(fillSpec, fallbackColor);
                if (resolved.mode === 'solid') {
                  return { defNode: null, fillAttr: resolved.solidColor };
                }
                if (resolved.mode === 'gradient') {
                  const sortedStops = [...(resolved.gradientStops ?? [])].sort(
                    (a, b) => a.offset - b.offset
                  );
                  if (resolved.gradientKind === 'radial') {
                    return {
                      fillAttr: `url(#${defId})`,
                      defNode: (
                        <radialGradient
                          key={defId}
                          id={defId}
                          gradientUnits="objectBoundingBox"
                          cx="50%"
                          cy="50%"
                          r="70%"
                        >
                          {sortedStops.map((s) => (
                            <stop
                              key={s.id}
                              offset={`${Math.round(s.offset * 100)}%`}
                              stopColor={s.color}
                            />
                          ))}
                        </radialGradient>
                      ),
                    };
                  }
                  const rad = (((resolved.gradientAngle ?? 135) - 90) * Math.PI) / 180;
                  const x1 = 50 - Math.cos(rad) * 50;
                  const y1 = 50 - Math.sin(rad) * 50;
                  const x2 = 50 + Math.cos(rad) * 50;
                  const y2 = 50 + Math.sin(rad) * 50;
                  return {
                    fillAttr: `url(#${defId})`,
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
                          <stop
                            key={s.id}
                            offset={`${Math.round(s.offset * 100)}%`}
                            stopColor={s.color}
                          />
                        ))}
                      </linearGradient>
                    ),
                  };
                }
                const progUrl = getProgressiveFillDataUrl(resolved, 160, 120);
                if (progUrl) {
                  return {
                    fillAttr: `url(#${defId})`,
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
                return { defNode: null, fillAttr: resolved.solidColor };
              };

              const stockSvgFill = renderSvgFillDef(
                `${clipId}-stock-fill`,
                design.paperFill,
                design.paperColor || '#F8FAFC'
              );
              const elSvgFills = new Map<string, { defNode: React.ReactNode; fillAttr: string }>();
              for (const el of design.elements) {
                if (el.kind === 'rect' || el.kind === 'ellipse') {
                  elSvgFills.set(
                    el.id,
                    renderSvgFillDef(`${clipId}-el-${el.id}`, el.fill, el.color)
                  );
                }
              }

              return (
                <>
                  <defs>
                    <clipPath id={clipId}>
                      <polygon
                        points={layout.wrapOutline.map(([x, y]) => `${x},${y}`).join(' ')}
                      />
                    </clipPath>
                    <pattern id="uv-linen" width="3" height="3" patternUnits="userSpaceOnUse">
                      <path
                        d="M 3 0 L 0 0 0 3"
                        fill="none"
                        stroke="rgba(148,163,184,0.16)"
                        strokeWidth={0.2}
                      />
                    </pattern>
                    <pattern
                      id="uv-shadow-zone"
                      width="4"
                      height="4"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(45)"
                    >
                      <rect width="4" height="4" fill="rgba(180,83,9,0.08)" />
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="4"
                        stroke="#B45309"
                        strokeOpacity="0.34"
                        strokeWidth="1.35"
                      />
                    </pattern>
                    {stockSvgFill.defNode}
                    {Array.from(elSvgFills.values()).map((entry) => entry.defNode)}
                  </defs>

                  {/* Bleed sheet shadow backdrop */}
                  <rect
                    data-bg="1"
                    x={-layout.sheetWidth / 2 - layout.bleed}
                    y={-layout.sheetHeight / 2 - layout.bleed}
                    width={layout.sheetWidth + layout.bleed * 2}
                    height={layout.sheetHeight + layout.bleed * 2}
                    fill="rgba(255,255,255,0.45)"
                    stroke="#DB2777"
                    strokeWidth={strokePx * 0.7}
                    strokeDasharray={`${strokePx * 2} ${strokePx * 2}`}
                  />

                  {/* Wrap paper base fill clipped to die-cut wrap outline */}
                  <g clipPath={`url(#${clipId})`}>
                    <rect
                      data-bg="1"
                      x={-layout.sheetWidth / 2}
                      y={-layout.sheetHeight / 2}
                      width={layout.sheetWidth}
                      height={layout.sheetHeight}
                      fill={stockSvgFill.fillAttr}
                    />
                    {design.paperFinish === 'linen' && (
                      <rect
                        data-bg="1"
                        x={-layout.sheetWidth / 2}
                        y={-layout.sheetHeight / 2}
                        width={layout.sheetWidth}
                        height={layout.sheetHeight}
                        fill="url(#uv-linen)"
                        pointerEvents="none"
                      />
                    )}

                    {/* User Design Elements */}
                    {design.elements.map((el) => {
                      if (el.hidden) return null;
                      const transform = `translate(${el.x} ${el.y}) rotate(${el.rotation || 0})`;
                      const startDrag = (e: React.PointerEvent) => {
                        if (activePointersRef.current.size >= 1) {
                          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                          if (activePointersRef.current.size >= 2) {
                            return;
                          }
                        } else {
                          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                        }
                        e.stopPropagation();
                        setSelectedId(el.id);
                        if (el.locked) return;
                        const pt = clientToWorld(e.clientX, e.clientY);
                        dragRef.current = {
                          type: 'move',
                          id: el.id,
                          startWorldX: pt.x,
                          startWorldY: pt.y,
                          origX: el.x,
                          origY: el.y,
                        };
                      };

                      if (el.kind === 'rect') {
                        const rectFillAttr = elSvgFills.get(el.id)?.fillAttr ?? (el.color === 'transparent' ? 'none' : el.color);
                        const blockGeo = el.contentBlock ? computeContentBlockGeometry(el) : null;
                        return (
                          <g
                            key={el.id}
                            transform={transform}
                            onPointerDown={startDrag}
                            className={el.locked ? 'cursor-default' : 'cursor-move'}
                          >
                            <rect
                              x={-el.width / 2}
                              y={-el.height / 2}
                              width={el.width}
                              height={el.height}
                              rx={el.borderRadius ?? 0}
                              fill={rectFillAttr}
                              fillOpacity={el.opacity ?? 1}
                              stroke={el.strokeWidth && el.strokeWidth > 0 ? el.strokeColor : undefined}
                              strokeWidth={el.strokeWidth && el.strokeWidth > 0 ? el.strokeWidth : undefined}
                              strokeOpacity={el.strokeWidth && el.strokeWidth > 0 ? (el.strokeOpacity ?? 1) : undefined}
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
                                    stroke={blockGeo.textColor}
                                    strokeOpacity={ln.opacity}
                                    strokeWidth={ln.strokeWidth}
                                  />
                                ))}
                                {blockGeo.texts.map((t, ti) => (
                                  <text
                                    key={`blk-tx-${ti}`}
                                    x={t.x}
                                    y={t.y}
                                    fill={blockGeo.textColor}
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
                        const ellFillAttr = elSvgFills.get(el.id)?.fillAttr ?? (el.color === 'transparent' ? 'none' : el.color);
                        return (
                          <g
                            key={el.id}
                            transform={transform}
                            onPointerDown={startDrag}
                            className={el.locked ? 'cursor-default' : 'cursor-move'}
                          >
                            <ellipse
                              cx={0}
                              cy={0}
                              rx={Math.max(0.5, el.width / 2)}
                              ry={Math.max(0.5, el.height / 2)}
                              fill={ellFillAttr}
                              fillOpacity={el.opacity ?? 1}
                              stroke={el.strokeWidth && el.strokeWidth > 0 ? el.strokeColor : undefined}
                              strokeWidth={el.strokeWidth && el.strokeWidth > 0 ? el.strokeWidth : undefined}
                              strokeOpacity={el.strokeWidth && el.strokeWidth > 0 ? (el.strokeOpacity ?? 1) : undefined}
                            />
                          </g>
                        );
                      }

                if (el.kind === 'line') {
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onPointerDown={startDrag}
                      className={el.locked ? 'cursor-default' : 'cursor-move'}
                    >
                      <line
                        x1={-el.width / 2}
                        y1={0}
                        x2={el.width / 2}
                        y2={0}
                        stroke="transparent"
                        strokeWidth={Math.max(6, (el.height || 0.6) * 4)}
                      />
                      <line
                        x1={-el.width / 2}
                        y1={0}
                        x2={el.width / 2}
                        y2={0}
                        stroke={el.color || '#0F172A'}
                        strokeWidth={Math.max(0.25, el.height || el.strokeWidth || 0.6)}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                }

                if (el.kind === 'image' && el.imageDataUrl) {
                  const displayHref = adjustedPreviewUrls[el.id] ?? el.imageDataUrl;
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onPointerDown={startDrag}
                      className={el.locked ? 'cursor-default' : 'cursor-move'}
                    >
                      <image
                        href={displayHref}
                        x={-el.width / 2}
                        y={-el.height / 2}
                        width={el.width}
                        height={el.height}
                        preserveAspectRatio="none"
                      />
                    </g>
                  );
                }

                if (el.kind === 'text') {
                  const raw =
                    el.textTransform === 'uppercase'
                      ? (el.text ?? '').toUpperCase()
                      : el.textTransform === 'lowercase'
                        ? (el.text ?? '').toLowerCase()
                        : el.textTransform === 'capitalize'
                          ? (el.text ?? '').replace(/\b\w/g, (ch) => ch.toUpperCase())
                          : (el.text ?? '');
                  const lines = raw.split('\n');
                  const fs = el.fontSize ?? 10;
                  const lh = fs * (el.lineHeight ?? 1.2);
                  const align = el.textAlign ?? 'center';
                  const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
                  const ax = align === 'left' ? -el.width / 2 : align === 'right' ? el.width / 2 : 0;
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onPointerDown={startDrag}
                      className={el.locked ? 'cursor-default' : 'cursor-move'}
                    >
                      <text
                        x={ax}
                        y={-((lines.length - 1) * lh) / 2}
                        fill={el.color}
                        fontSize={fs}
                        fontFamily={el.fontFamily ?? "'Plus Jakarta Sans', sans-serif"}
                        fontWeight={el.fontWeight ?? '700'}
                        letterSpacing={el.letterSpacing ?? 0}
                        textAnchor={anchor}
                        dominantBaseline="central"
                      >
                        {lines.map((lineStr, li) => (
                          <tspan key={li} x={ax} dy={li === 0 ? 0 : lh}>
                            {lineStr || ' '}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  );
                }

                  return null;
                })}
              </g>
              {showShadowZones && layout.shadowZones && layout.shadowZones.length > 0 && (
                <g clipPath={`url(#${clipId})`} pointerEvents="none">
                  {layout.shadowZones.map((zone) => {
                    const poly = zone.polygon;
                    const rect = zone.rect;
                    const cx = poly && poly.length > 0
                      ? poly.reduce((s, pt) => s + pt[0], 0) / poly.length
                      : (rect?.x ?? 0) + (rect?.w ?? 0) / 2;
                    const cy = poly && poly.length > 0
                      ? poly.reduce((s, pt) => s + pt[1], 0) / poly.length
                      : (rect?.y ?? 0) + (rect?.h ?? 0) / 2;
                    const zw = poly && poly.length > 0
                      ? Math.max(...poly.map((p) => p[0])) - Math.min(...poly.map((p) => p[0]))
                      : (rect?.w ?? 0);
                    const zh = poly && poly.length > 0
                      ? Math.max(...poly.map((p) => p[1])) - Math.min(...poly.map((p) => p[1]))
                      : (rect?.h ?? 0);
                    const showBadge = zw >= 16 && zh >= 7;
                    return (
                      <g key={zone.id}>
                        {poly && poly.length > 0 ? (
                          <polygon
                            points={poly.map(([px, py]) => `${px},${py}`).join(' ')}
                            fill="url(#uv-shadow-zone)"
                            stroke="#B45309"
                            strokeOpacity={0.38}
                            strokeWidth={strokePx * 0.65}
                            strokeDasharray={`${strokePx * 2} ${strokePx * 1.5}`}
                          />
                        ) : rect ? (
                          <rect
                            x={rect.x}
                            y={rect.y}
                            width={rect.w}
                            height={rect.h}
                            fill="url(#uv-shadow-zone)"
                            stroke="#B45309"
                            strokeOpacity={0.38}
                            strokeWidth={strokePx * 0.65}
                            strokeDasharray={`${strokePx * 2} ${strokePx * 1.5}`}
                          />
                        ) : null}
                        {showBadge && (
                          <text
                            x={cx}
                            y={cy}
                            fill="#92400E"
                            fillOpacity={0.78}
                            fontSize={Math.max(2.2, Math.min(3.8, Math.min(zw, zh) * 0.28))}
                            fontWeight="700"
                            fontFamily="'Plus Jakarta Sans', sans-serif"
                            textAnchor="middle"
                            dominantBaseline="central"
                            letterSpacing={0.4}
                          >
                            {zone.label ? `HIDDEN · ${zone.label.toUpperCase()}` : 'HIDDEN ON ASSEMBLY'}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}
            </>
              );
            })()}

            {/* UV Cut & Minimal Fold Guides Overlay */}
            {showGuides && (
              <g pointerEvents="none">
                <polygon
                  points={layout.wrapOutline.map(([x, y]) => `${x},${y}`).join(' ')}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth={strokePx * 1.1}
                />
                {layout.foldLines.map(([x1, y1, x2, y2], idx) => (
                  <line
                    key={`fl-${idx}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#2563EB"
                    strokeOpacity={0.22}
                    strokeWidth={strokePx * 0.5}
                    strokeDasharray={`${strokePx * 3} ${strokePx * 2.5}`}
                  />
                ))}
                {params.style === 'bag' && (() => {
                  const bm = computeBagMetrics(params);
                  const fCx = (bm.x1 + bm.x2) / 2;
                  const bCx = (bm.x3 + bm.x4) / 2;
                  const hs = bm.holeSpan / 2;
                  const holes: Array<[number, number]> = [
                    [fCx - hs, bm.yTopCrease - bm.holeDrop],
                    [fCx + hs, bm.yTopCrease - bm.holeDrop],
                    [fCx - hs, bm.yTopCrease + bm.holeDrop],
                    [fCx + hs, bm.yTopCrease + bm.holeDrop],
                    [bCx - hs, bm.yTopCrease - bm.holeDrop],
                    [bCx + hs, bm.yTopCrease - bm.holeDrop],
                    [bCx - hs, bm.yTopCrease + bm.holeDrop],
                    [bCx + hs, bm.yTopCrease + bm.holeDrop],
                  ];
                  return holes.map(([hx, hy], hi) => (
                    <circle
                      key={`bag-hole-${hi}`}
                      cx={hx}
                      cy={hy}
                      r={bm.holeR}
                      fill="#2f2a22"
                      fillOpacity={0.45}
                      stroke="#DC2626"
                      strokeWidth={strokePx * 0.85}
                    />
                  ));
                })()}
                {params.style === 'gable' && (() => {
                  const gm = computeGableMetrics(params);
                  const frontCx = (gm.x1 + gm.x2) / 2;
                  const backCx = (gm.x3 + gm.x4) / 2;
                  const rightCx = (gm.x2 + gm.x3) / 2;
                  const leftCx = (gm.x4 + gm.x5) / 2;
                  const holeY = gm.yRidgeTop - gm.handHoleCenterOffset;
                  const slotY = gm.yEavesTop - gm.triSlotDistFromEaves - gm.triSlotH / 2;
                  return (
                    <>
                      {[frontCx, backCx].map((hCx, idx) => (
                        <rect
                          key={`gable-hand-${idx}`}
                          x={hCx - gm.handHoleW / 2}
                          y={holeY - gm.handHoleH / 2}
                          width={gm.handHoleW}
                          height={gm.handHoleH}
                          rx={gm.handHoleR}
                          ry={gm.handHoleR}
                          fill="#2f2a22"
                          fillOpacity={0.45}
                          stroke="#DC2626"
                          strokeWidth={strokePx * 0.9}
                        />
                      ))}
                      {[rightCx, leftCx].map((sCx, idx) => (
                        <rect
                          key={`gable-slot-${idx}`}
                          x={sCx - gm.triSlotW / 2}
                          y={slotY}
                          width={gm.triSlotW}
                          height={gm.triSlotH}
                          fill="#2f2a22"
                          fillOpacity={0.55}
                          stroke="#DC2626"
                          strokeWidth={strokePx * 0.85}
                        />
                      ))}
                    </>
                  );
                })()}
                {(() => {
                  const winGuide = getWrapWindowCutoutInSheet(params, activeTarget, layout);
                  if (!winGuide) return null;
                  if (winGuide.shape === 'circle') {
                    return (
                      <circle
                        cx={winGuide.cx}
                        cy={winGuide.cy}
                        r={winGuide.r}
                        fill="#0f231b"
                        fillOpacity={0.34}
                        stroke="#DC2626"
                        strokeWidth={strokePx * 1.15}
                        strokeDasharray={`${strokePx * 3.5} ${strokePx * 2}`}
                      />
                    );
                  }
                  return (
                    <rect
                      x={winGuide.cx - winGuide.w / 2}
                      y={winGuide.cy - winGuide.h / 2}
                      width={winGuide.w}
                      height={winGuide.h}
                      rx={winGuide.cornerRadius}
                      ry={winGuide.cornerRadius}
                      fill="#0f231b"
                      fillOpacity={0.34}
                      stroke="#DC2626"
                      strokeWidth={strokePx * 1.15}
                      strokeDasharray={`${strokePx * 3.5} ${strokePx * 2}`}
                    />
                  );
                })()}
              </g>
            )}

            {/* Live Snap Alignment Guides */}
            {snapGuide.x !== undefined && (
              <line
                x1={snapGuide.x}
                y1={-layout.sheetHeight / 2}
                x2={snapGuide.x}
                y2={layout.sheetHeight / 2}
                stroke="#3B82F6"
                strokeWidth={strokePx * 0.9}
                strokeDasharray={`${strokePx * 2} ${strokePx * 2}`}
                pointerEvents="none"
              />
            )}
            {snapGuide.y !== undefined && (
              <line
                x1={-layout.sheetWidth / 2}
                y1={snapGuide.y}
                x2={layout.sheetWidth / 2}
                y2={snapGuide.y}
                stroke="#3B82F6"
                strokeWidth={strokePx * 0.9}
                strokeDasharray={`${strokePx * 2} ${strokePx * 2}`}
                pointerEvents="none"
              />
            )}

            {/* Active Element Selection Gizmo */}
            {selectedEl && (() => {
              const boxW =
                selectedEl.kind === 'text'
                  ? Math.max(
                      14,
                      (selectedEl.text?.length || 4) *
                        (selectedEl.fontSize ?? 10) *
                        0.68 +
                        4
                    )
                  : selectedEl.width;
              const boxH =
                selectedEl.kind === 'text'
                  ? (selectedEl.fontSize ?? 10) * 1.4
                  : selectedEl.height;
              const handleR = Math.max(2.2, strokePx * 3.8);
              const rotDist = boxH / 2 + handleR * 3;
              return (
                <g
                  transform={`translate(${selectedEl.x} ${selectedEl.y}) rotate(${
                    selectedEl.rotation || 0
                  })`}
                >
                  <rect
                    x={-boxW / 2}
                    y={-boxH / 2}
                    width={boxW}
                    height={boxH}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth={strokePx * 1.1}
                    pointerEvents="none"
                  />
                  {/* Rotation stalk + handle */}
                  <line
                    x1={0}
                    y1={-boxH / 2}
                    x2={0}
                    y2={-rotDist}
                    stroke="#2563EB"
                    strokeWidth={strokePx}
                    pointerEvents="none"
                  />
                  {/* Larger invisible touch target for rotate handle */}
                  <circle
                    cx={0}
                    cy={-rotDist}
                    r={handleR * 2.4}
                    fill="transparent"
                    className="cursor-grab"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      dragRef.current = {
                        type: 'rotate',
                        id: selectedEl.id,
                        cx: selectedEl.x,
                        cy: selectedEl.y,
                      };
                    }}
                  />
                  <circle
                    cx={0}
                    cy={-rotDist}
                    r={handleR}
                    fill="#FFFFFF"
                    stroke="#2563EB"
                    strokeWidth={strokePx * 1.2}
                    className="pointer-events-none"
                  />
                  {/* Larger invisible touch target for bottom-right resize handle */}
                  <circle
                    cx={boxW / 2}
                    cy={boxH / 2}
                    r={handleR * 2.4}
                    fill="transparent"
                    className="cursor-nwse-resize"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const pt = clientToWorld(e.clientX, e.clientY);
                      dragRef.current = {
                        type: 'resize',
                        id: selectedEl.id,
                        startWorldX: pt.x,
                        startWorldY: pt.y,
                        origW: selectedEl.width,
                        origH: selectedEl.height,
                        origFontSize: selectedEl.fontSize ?? 10,
                        aspectLock: selectedEl.kind === 'image' || Boolean(selectedEl.linkDimensions),
                      };
                    }}
                  />
                  {/* Bottom-right resize handle */}
                  <rect
                    x={boxW / 2 - handleR}
                    y={boxH / 2 - handleR}
                    width={handleR * 2}
                    height={handleR * 2}
                    fill="#2563EB"
                    stroke="#FFFFFF"
                    strokeWidth={strokePx * 0.8}
                    className="pointer-events-none"
                  />
                </g>
              );
            })()}
          </svg>

          {/* Bottom-left Legend Strip shifted clear of bottom hamburger menu */}
          <div className="hidden sm:flex absolute bottom-16 left-3 pdf-bottom-bar rounded-[5px] px-3 py-1.5 text-[11px] text-[#4d453a] dark:text-[#f2f0ec] items-center gap-3 pointer-events-none">
            <span>Amber: Wrap Cut</span>
            <span className="text-[#c4b8a1]/60 dark:text-[#8c929e]/75">·</span>
            <span>Blue: Fold Crease</span>
            <span className="text-[#c4b8a1]/60 dark:text-[#8c929e]/75">·</span>
            <span>Magenta: Print Bleed</span>
            {showShadowZones && (
              <>
                <span className="text-[#c4b8a1]/60 dark:text-[#8c929e]/75">·</span>
                <span className="text-[#92400e] dark:text-[#fde68a] font-medium">Hatched: Hidden After Assembly</span>
              </>
            )}
          </div>

          {/* Mobile Quick Floating Actions Pill when an element is selected */}
          {selectedEl && !mobileSheetOpen && (
            <div className="lg:hidden absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-[#faf7f0]/95 dark:bg-[#181a1d]/95 backdrop-blur-sm border border-[#c4b8a1] dark:border-[#3d4450] shadow-[0_8px_24px_rgba(37,32,25,0.28)]">
              <button
                type="button"
                onClick={() => openMobileTab('edit')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#5d4d38] dark:bg-[#8a6534] text-[#faf6ed] cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const dup: WrapElement = {
                    ...selectedEl,
                    id: `el-${Date.now()}`,
                    x: selectedEl.x + 8,
                    y: selectedEl.y + 8,
                    label: `${selectedEl.label || selectedEl.kind} copy`,
                  };
                  updateDesign((prev) => ({ ...prev, elements: [...prev.elements, dup] }), true);
                  setSelectedId(dup.id);
                }}
                aria-label="Duplicate selected element"
                className="p-1.5 rounded-full text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateElement(selectedEl.id, { locked: !selectedEl.locked })}
                aria-label={selectedEl.locked ? 'Unlock element' : 'Lock element'}
                className="p-1.5 rounded-full text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] cursor-pointer"
              >
                {selectedEl.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  updateDesign(
                    (prev) => ({
                      ...prev,
                      elements: prev.elements.filter((it) => it.id !== selectedEl.id),
                    }),
                    true
                  );
                  setSelectedId(null);
                }}
                aria-label="Delete selected element"
                className="p-1.5 rounded-full text-[#9b2c2c] dark:text-[#ff9c9c] hover:bg-[#fee2e2] dark:hover:bg-[#522020] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Thumb-Reachable Mobile Studio Bar (cleared above bottom hamburger menu) */}
        <nav
          aria-label="Wrap Studio tools"
          className="lg:hidden shrink-0 mb-14 grid grid-cols-5 gap-1 p-1 rounded-xl bg-[#ebe4d5]/95 dark:bg-[#262b33]/95 border border-[#c4b8a1] dark:border-[#3d4450] shadow-[0_2px_10px_rgba(37,32,25,0.08)]"
        >
          {mobileTabs.map((t) => {
            const active = mobileSheetOpen && mobileTab === t.id;
            const highlightEdit = t.id === 'edit' && Boolean(selectedEl) && !active;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openMobileTab(t.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-[#faf6ed] shadow-xs'
                    : highlightEdit
                      ? 'bg-[#dfd5c2] dark:bg-[#313742] text-[#252019] dark:text-white ring-1 ring-[#b7791f]/45'
                      : 'text-[#5b5246] dark:text-[#e8e5de] hover:bg-[#dcd2be]/70 dark:hover:bg-[#343a44]/80 hover:text-[#252019] dark:hover:text-white'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  {t.icon}
                  {typeof t.badge === 'number' && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full text-[9px] font-mono leading-[14px] text-center tabular-nums ${
                        active ? 'bg-[#faf6ed] dark:bg-[#181a1d] text-[#5d4d38] dark:text-[#f0c78c]' : 'bg-[#5d4d38] dark:bg-[#8a6534] text-[#faf6ed]'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                  {t.badge === true && (
                    <span
                      className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ${
                        active ? 'bg-[#f4d58d] dark:bg-[#5c400e]' : 'bg-[#b7791f]'
                      }`}
                    />
                  )}
                </span>
                <span className="truncate max-w-full leading-tight">{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
    </WrapSampleColorContext.Provider>
  );
}
