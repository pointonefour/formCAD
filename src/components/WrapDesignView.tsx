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
} from 'lucide-react';
import {
  BoxParams,
  WrapDesignMap,
  WrapElement,
  WrapImageAdjustments,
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
  const [snapGuide, setSnapGuide] = useState<{ x?: number; y?: number }>({});
  const [localFonts, setLocalFonts] = useState<WrapFontOption[]>([]);
  const [fontStatus, setFontStatus] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<WrapSurfaceDesign[]>([]);
  const [redoStack, setRedoStack] = useState<WrapSurfaceDesign[]>([]);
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

  // Keyboard shortcuts: Undo/Redo, Duplicate, Delete, Arrow Nudge
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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

  const heroPanel: WrapUvPanel =
    layout.panels.find((p) => p.role === 'top') ??
    layout.panels.find((p) => p.role === 'front') ??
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
      rotation: targetPanel?.uprightRotation ?? 0,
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
      rotation: targetPanel?.uprightRotation ?? 0,
      opacity: 0.92,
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
      rotation: targetPanel?.uprightRotation ?? 0,
      opacity: 0.9,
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
      rotation: targetPanel?.uprightRotation ?? 0,
      opacity: 0.9,
      color: '#5D4D38',
      label: 'Divider Line',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedId(newEl.id);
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
        rotation: targetPanel?.uprightRotation ?? 0,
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
      const snapThresh = viewBox.w * 0.012;
      let snapX: number | undefined;
      let snapY: number | undefined;

      for (const p of layout.panels) {
        const pcx = p.x + p.w / 2;
        const pcy = p.y + p.h / 2;
        if (Math.abs(nx - pcx) < snapThresh) {
          nx = pcx;
          snapX = pcx;
        }
        if (Math.abs(ny - pcy) < snapThresh) {
          ny = pcy;
          snapY = pcy;
        }
      }
      // Smart element-to-element center & edge alignment (Figma-style guides)
      for (const other of design.elements) {
        if (other.id === drag.id || other.hidden) continue;
        if (Math.abs(nx - other.x) < snapThresh) {
          nx = other.x;
          snapX = other.x;
        }
        if (Math.abs(ny - other.y) < snapThresh) {
          ny = other.y;
          snapY = other.y;
        }
      }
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
        const nextH = drag.aspectLock
          ? Math.max(4, nextW / Math.max(0.1, el.imageAspect ?? drag.origW / drag.origH))
          : Math.max(4, drag.origH + dy * 2);
        updateElement(drag.id, {
          width: Number(nextW.toFixed(1)),
          height: Number(nextH.toFixed(1)),
        });
      }
    } else if (drag.type === 'rotate') {
      let deg = (Math.atan2(pt.y - drag.cy, pt.x - drag.cx) * 180) / Math.PI + 90;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      for (const snapAngle of [0, 90, -90, 180, -180]) {
        if (Math.abs(deg - snapAngle) < 4) {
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
        className={`order-2 lg:order-1 fixed inset-x-0 bottom-0 z-50 w-full max-h-[68dvh] rounded-t-2xl border-t border-x border-[#c4b8a1] shadow-[0_-12px_36px_rgba(37,32,25,0.22)] pb-[env(safe-area-inset-bottom)] flex flex-col pdf-panel transition-transform duration-200 ease-out lg:static lg:inset-auto lg:z-auto lg:w-[344px] lg:max-h-none lg:shrink-0 lg:rounded-[6px] lg:border lg:shadow-none lg:pb-0 lg:translate-y-0 lg:pointer-events-auto lg:visible ${
          mobileSheetOpen
            ? 'translate-y-0 pointer-events-auto visible'
            : 'translate-y-full pointer-events-none invisible lg:pointer-events-auto lg:visible'
        }`}
      >
        {/* Mobile Sheet Grab Handle & Quick Tab Header */}
        <div className="lg:hidden shrink-0 px-3 pt-2 pb-2 border-b border-[#c4b8a1]/30 bg-[#ebe4d5]/95 rounded-t-2xl">
          <div className="mx-auto w-10 h-1 rounded-full bg-[#c4b8a1] mb-2" />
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
                        ? 'bg-[#5d4d38] text-[#faf6ed]'
                        : 'text-[#6b6152] hover:bg-[#dcd2be] hover:text-[#252019]'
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
                          active ? 'bg-[#f4d58d]' : 'bg-[#b7791f]'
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
              className="p-1.5 rounded-lg text-[#4d453a] hover:bg-[#dcd2be] shrink-0 cursor-pointer"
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
            <div className="flex flex-wrap gap-1 p-1 bg-[#dfd5c2] rounded-lg border border-[#c4b8a1]/38">
              {availableTargets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTarget(t.id)}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeTarget === t.id
                      ? 'bg-[#efe9dc] text-[#252019] shadow-xs'
                      : 'text-[#6b6152] hover:text-[#252019]'
                  }`}
                >
                  {t.partCode}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#4d453a]">Wrap Paper Stock</span>
                <span className="font-mono text-[11px] text-[#6b6152] uppercase">
                  {design.paperColor}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {PAPER_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => updateDesign((prev) => ({ ...prev, paperColor: sw.hex }))}
                    title={sw.label}
                    aria-label={sw.label}
                    className={`w-6 h-6 rounded-md border cursor-pointer transition-transform ${
                      design.paperColor.toLowerCase() === sw.hex.toLowerCase()
                        ? 'border-[#4d453a]/55 ring-2 ring-[#5d4d38]/30 scale-105'
                        : 'border-[#c4b8a1]/42'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
                <label className="inline-flex items-center gap-1 ml-1 text-[11px] text-[#4d453a] cursor-pointer">
                  <input
                    type="color"
                    value={design.paperColor}
                    onChange={(e) =>
                      updateDesign((prev) => ({ ...prev, paperColor: e.target.value }))
                    }
                    className="w-6 h-6 p-0 border border-[#c4b8a1]/42 rounded cursor-pointer bg-transparent"
                  />
                  <span>Custom</span>
                </label>
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 bg-[#dfd5c2] rounded-lg border border-[#c4b8a1]/38">
                {(['matte', 'satin', 'kraft', 'linen'] as const).map((fin) => (
                  <button
                    key={fin}
                    type="button"
                    onClick={() => updateDesign((prev) => ({ ...prev, paperFinish: fin }))}
                    className={`py-1 text-[11px] font-medium capitalize rounded-md cursor-pointer ${
                      design.paperFinish === fin
                        ? 'bg-[#efe9dc] text-[#252019] shadow-xs'
                        : 'text-[#6b6152] hover:text-[#252019]'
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
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4e402e] hover:text-[#252019] cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Sample Brand</span>
            </button>
          }
        >
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => handleAddText()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/38 rounded-lg cursor-pointer transition-colors"
            >
              <Type className="w-4 h-4 text-[#4e402e]" />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/38 rounded-lg cursor-pointer transition-colors"
            >
              <ImageIcon className="w-4 h-4 text-[#4e402e]" />
              <span>Image</span>
            </button>
            <button
              type="button"
              onClick={() => svgInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/38 rounded-lg cursor-pointer transition-colors"
            >
              <FileCode2 className="w-4 h-4 text-[#4e402e]" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={handleAddRect}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/38 rounded-lg cursor-pointer transition-colors"
            >
              <Square className="w-4 h-4 text-amber-600" />
              <span>Rect</span>
            </button>
            <button
              type="button"
              onClick={handleAddEllipse}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/38 rounded-lg cursor-pointer transition-colors"
            >
              <Circle className="w-4 h-4 text-[#5d4d38]" />
              <span>Circle</span>
            </button>
            <button
              type="button"
              onClick={handleAddLine}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/38 rounded-lg cursor-pointer transition-colors"
            >
              <Minus className="w-4 h-4 text-[#5d4d38]" />
              <span>Line</span>
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium text-[#332d24] bg-[#efe8db] hover:bg-[#e1d6c1] border border-[#c4b8a1]/45 rounded-lg cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Local Font</span>
            </button>
            <button
              type="button"
              onClick={() => txtInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium text-[#332d24] bg-[#efe8db] hover:bg-[#e1d6c1] border border-[#c4b8a1]/45 rounded-lg cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Import .TXT</span>
            </button>
          </div>
          {fontStatus && (
            <p className="mt-1.5 text-[11px] text-[#5d4d38] font-medium">{fontStatus}</p>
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
                className="group text-left rounded-lg border border-[#d6ccb8] hover:border-[#5d4d38] overflow-hidden bg-[#faf7f0] cursor-pointer transition-all"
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
                <div className="px-2 py-1 flex items-center justify-between text-[10px] text-[#736858]">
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
                  className="p-1 text-[#6b6152] hover:text-[#252019] rounded hover:bg-slate-200/70 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveElementOrder(selectedEl.id, -1)}
                  title="Send backward"
                  className="p-1 text-[#6b6152] hover:text-[#252019] rounded hover:bg-slate-200/70 cursor-pointer"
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
                  className="p-1 text-[#6b6152] hover:text-[#252019] rounded hover:bg-slate-200/70 cursor-pointer"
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
                  className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-[#f6dfdf] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            }
          >
            <div className="space-y-3">

            {/* Snap to Box Face */}
            <div>
              <span className="text-[11px] font-medium text-[#574e41] block mb-1">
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
                    className="px-2 py-1 text-[11px] font-medium bg-[#efe9dc] border border-[#c4b8a1]/38 hover:border-blue-500 hover:text-blue-700 rounded cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Figma Alignment Controls */}
            <div>
              <span className="text-[11px] font-medium text-[#574e41] block mb-1">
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
                    className="py-1 text-[10px] font-mono font-semibold bg-[#efe9dc] border border-[#c4b8a1]/38 hover:border-[#5d4d38] rounded cursor-pointer"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedEl.kind === 'text' && (
              <>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#574e41]">Text Copy (multi-line)</span>
                  <textarea
                    rows={2}
                    value={selectedEl.text ?? ''}
                    onChange={(e) =>
                      updateElement(selectedEl.id, {
                        text: e.target.value,
                        label: e.target.value.split('\n')[0].slice(0, 20) || 'Text',
                      })
                    }
                    className="mt-1 w-full p-2 text-xs text-[#252019] bg-[#efe9dc] border border-[#c4b8a1]/38 rounded focus:outline-none focus:border-[#5d4d38] resize-y"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41]">Font ({allFonts.length})</span>
                    <select
                      value={selectedEl.fontFamily ?? CURATED_WRAP_FONTS[0].value}
                      onChange={(e) =>
                        updateElement(selectedEl.id, { fontFamily: e.target.value })
                      }
                      style={{ fontFamily: selectedEl.fontFamily ?? CURATED_WRAP_FONTS[0].value }}
                      className="mt-1 w-full h-8 px-2 text-xs text-[#252019] bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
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
                    <span className="text-[11px] font-medium text-[#574e41]">Size (mm)</span>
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
                      className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="block">
                    <span className="text-[11px] font-medium text-[#574e41]">Align</span>
                    <div className="mt-1 grid grid-cols-3 p-0.5 bg-[#ebe4d5] rounded">
                      {(['left', 'center', 'right'] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => updateElement(selectedEl.id, { textAlign: al })}
                          className={`py-1 flex items-center justify-center rounded cursor-pointer ${
                            (selectedEl.textAlign ?? 'center') === al
                              ? 'bg-white text-[#252019] shadow-xs'
                              : 'text-[#544c40]'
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
                    <span className="text-[11px] font-medium text-[#574e41]">Case</span>
                    <div className="mt-1 grid grid-cols-4 p-0.5 bg-[#ebe4d5] rounded text-[10px] font-mono">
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
                              ? 'bg-white text-[#252019] shadow-xs font-semibold'
                              : 'text-[#544c40]'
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
                    <span className="text-[11px] font-medium text-[#574e41]">Weight</span>
                    <select
                      value={selectedEl.fontWeight ?? '700'}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          fontWeight: e.target.value as '400' | '500' | '600' | '700',
                        })
                      }
                      className="mt-1 w-full h-8 px-1.5 text-[11px] text-[#252019] bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                    >
                      <option value="400">Regular</option>
                      <option value="500">Medium</option>
                      <option value="600">Semi</option>
                      <option value="700">Bold</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41]">Track</span>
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
                      className="mt-1 w-full h-8 px-1.5 text-[11px] font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#574e41]">Line H</span>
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
                      className="mt-1 w-full h-8 px-1.5 text-[11px] font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                    />
                  </label>
                </div>
              </>
            )}

            {(selectedEl.kind === 'rect' || selectedEl.kind === 'ellipse') && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="text-[11px] font-medium text-[#574e41]">Border (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    step={0.2}
                    value={selectedEl.strokeWidth ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        updateElement(selectedEl.id, {
                          strokeWidth: Math.max(0, v),
                          strokeColor: selectedEl.strokeColor ?? '#252019',
                        });
                      }
                    }}
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#574e41]">Border Color</span>
                  <input
                    type="color"
                    value={selectedEl.strokeColor ?? '#252019'}
                    onChange={(e) => updateElement(selectedEl.id, { strokeColor: e.target.value })}
                    className="mt-1 w-full h-8 rounded border border-[#c4b8a1]/38 bg-[#efe9dc] cursor-pointer"
                  />
                </label>
              </div>
            )}

            {selectedEl.kind !== 'text' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-[#574e41]">Width (mm)</span>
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
                      } else {
                        updateElement(selectedEl.id, { width: w });
                      }
                    }}
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#574e41]">Height (mm)</span>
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
                      } else {
                        updateElement(selectedEl.id, { height: h });
                      }
                    }}
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                  />
                </label>
              </div>
            )}

            {selectedEl.kind !== 'image' && (
              <div>
                <span className="text-[11px] font-medium text-[#574e41] block mb-1">Color</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {INK_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateElement(selectedEl.id, { color: hex })}
                      className={`w-5 h-5 rounded border cursor-pointer ${
                        selectedEl.color.toLowerCase() === hex.toLowerCase()
                          ? 'border-blue-600 ring-2 ring-blue-600/30'
                          : 'border-[#c4b8a1]/40'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={selectedEl.color}
                    onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })}
                    className="w-6 h-5 p-0 border border-[#c4b8a1]/40 rounded cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[11px] font-medium text-[#574e41]">X (mm)</span>
                <input
                  type="number"
                  step={1}
                  value={selectedEl.x}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { x: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#574e41]">Y (mm)</span>
                <input
                  type="number"
                  step={1}
                  value={selectedEl.y}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { y: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#574e41]">Rot (°)</span>
                <input
                  type="number"
                  step={15}
                  value={selectedEl.rotation}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { rotation: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#efe9dc] border border-[#c4b8a1]/38 rounded"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] text-[#574e41] mb-1">
                <span>Opacity</span>
                <span className="font-mono tabular-nums">
                  {Math.round((selectedEl.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={selectedEl.opacity ?? 1}
                onChange={(e) =>
                  updateElement(selectedEl.id, { opacity: parseFloat(e.target.value) })
                }
                className="w-full accent-[#5d4d38] cursor-pointer"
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
                <div className="pt-2.5 border-t border-[#c4b8a1]/25 space-y-2.5">
                  {selectedEl.isSvg && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold text-[#4d453a]">
                          SVG Ink Color
                        </span>
                        {selectedEl.svgTint && (
                          <button
                            type="button"
                            onClick={() => applySvgInk(undefined)}
                            className="text-[10px] text-[#4e402e] hover:underline cursor-pointer"
                          >
                            Original
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {INK_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => applySvgInk(hex)}
                            className={`w-5 h-5 rounded border cursor-pointer ${
                              selectedEl.svgTint?.toLowerCase() === hex.toLowerCase()
                                ? 'border-blue-600 ring-2 ring-blue-600/30'
                                : 'border-[#c4b8a1]/40'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedEl.svgTint ?? '#0F172A'}
                          onChange={(e) => applySvgInk(e.target.value)}
                          className="w-6 h-5 p-0 border border-[#c4b8a1]/40 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#4d453a]">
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
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-[#4e402e] hover:text-[#252019] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {sliders.map((s) => (
                      <label key={s.key} className="block">
                        <div className="flex items-center justify-between text-[11px] text-[#574e41]">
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
                          className="w-full accent-[#5d4d38] cursor-pointer h-1.5"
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
          <div className="px-4 py-3 text-xs text-[#6b6152]">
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
                className="text-[11px] text-[#6b6152] hover:text-red-600 cursor-pointer"
              >
                Clear All
              </button>
            ) : undefined
          }
        >
          {design.elements.length === 0 ? (
            <p className="text-[11px] text-[#6b6152]">
              No artwork placed on {layout.partCode} yet. Add text, upload a logo, or load a sample brand layout.
            </p>
          ) : (
            <div className="space-y-1">
              {[...design.elements].reverse().map((el) => (
                <div
                  key={el.id}
                  onClick={() => setSelectedId(el.id)}
                  className={`w-full px-2 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-1.5 cursor-pointer ${
                    selectedId === el.id
                      ? 'bg-[#efe9dc] border-[#4d453a]/55 text-[#252019]'
                      : 'bg-[#f4efe4]/90 border-[#c4b8a1]/38 text-[#4d453a] hover:bg-[#dcd2be]'
                  } ${el.hidden ? 'opacity-50' : ''}`}
                >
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
                    className="p-0.5 text-[#736858] hover:text-[#252019] cursor-pointer"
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
                    className="p-0.5 text-[#736858] hover:text-[#252019] cursor-pointer"
                  >
                    {el.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 opacity-60" />}
                  </button>
                </div>
              ))}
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
            <span className="hidden sm:inline text-xs font-semibold text-[#252019]">
              {layout.title}
            </span>
            <span className="hidden sm:inline text-[#c4b8a1]/60">·</span>
            <span className="text-[11px] sm:text-xs font-mono font-semibold sm:font-normal text-[#252019] sm:text-[#6b6152] tabular-nums">
              <span className="sm:hidden">{layout.partCode}</span>
              <span className="hidden sm:inline">UV Map ({layout.partCode})</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center border border-[#c4b8a1]/42 rounded-lg bg-[#f4efe4]/90">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="p-1.5 text-[#4d453a] hover:text-[#252019] hover:bg-[#dcd2be] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
                className="p-1.5 text-[#4d453a] hover:text-[#252019] hover:bg-[#dcd2be] disabled:opacity-35 cursor-pointer border-l border-[#c4b8a1]/30"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showGuides
                  ? 'bg-[#efe9dc] border-[#4d453a]/45 text-[#252019]'
                  : 'bg-[#f4efe4]/88 border-[#c4b8a1]/38 text-[#4d453a] hover:bg-[#dcd2be]'
              }`}
            >
              {showGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">UV Fold Guides</span>
              <span className="sm:hidden">Guides</span>
            </button>

            <div className="inline-flex items-center border border-[#c4b8a1]/42 rounded-lg bg-[#f4efe4]/90">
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
                className="p-1.5 text-[#4d453a] hover:text-[#252019] hover:bg-[#dcd2be] cursor-pointer"
                aria-label="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-[#383127] border-x border-[#c4b8a1]/30">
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
                className="p-1.5 text-[#4d453a] hover:text-[#252019] hover:bg-[#dcd2be] cursor-pointer"
                aria-label="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={fitToCanvas}
                className="p-1.5 text-[#4d453a] hover:text-[#252019] hover:bg-[#dcd2be] border-l border-[#c4b8a1]/30 cursor-pointer"
                aria-label="Fit UV map"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportUvPng}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#383127] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/42 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export UV PNG</span>
              <span className="md:hidden">PNG</span>
            </button>

            {onExportWrapPdf && (
              <button
                type="button"
                onClick={onExportWrapPdf}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-medium text-[#332d24] bg-[#f4efe4]/90 hover:bg-[#dcd2be] border border-[#c4b8a1]/42 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-[#4e402e]" />
                <span className="hidden md:inline">Export Print PDF</span>
                <span className="md:hidden">PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpen3DPreview}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs font-semibold text-white bg-[#5d4d38] hover:bg-[#493c2b] rounded-lg cursor-pointer whitespace-nowrap shadow-xs transition-colors"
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
          <svg
            ref={svgRef}
            className="w-full h-full block fc-cursor-crosshair touch-none"
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
            onPointerDown={(e) => {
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
                fill={design.paperColor}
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
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onPointerDown={startDrag}
                      className={el.locked ? 'cursor-default' : 'cursor-move'}
                    >
                      <rect
                        x={-el.width / 2}
                        y={-el.height / 2}
                        width={el.width}
                        height={el.height}
                        rx={el.borderRadius ?? 0}
                        fill={el.color === 'transparent' ? 'none' : el.color}
                        stroke={el.strokeWidth && el.strokeWidth > 0 ? el.strokeColor : undefined}
                        strokeWidth={el.strokeWidth && el.strokeWidth > 0 ? el.strokeWidth : undefined}
                      />
                    </g>
                  );
                }

                if (el.kind === 'ellipse') {
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onPointerDown={startDrag}
                      className={el.locked ? 'cursor-default' : 'cursor-move'}
                    >
                      <ellipse
                        cx={0}
                        cy={0}
                        rx={Math.max(0.5, el.width / 2)}
                        ry={Math.max(0.5, el.height / 2)}
                        fill={el.color === 'transparent' ? 'none' : el.color}
                        stroke={el.strokeWidth && el.strokeWidth > 0 ? el.strokeColor : undefined}
                        strokeWidth={el.strokeWidth && el.strokeWidth > 0 ? el.strokeWidth : undefined}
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
                        aspectLock: selectedEl.kind === 'image',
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

          {/* Bottom-left Legend Strip (hidden on narrow phones so canvas stays clear) */}
          <div className="hidden sm:flex absolute bottom-3 left-3 pdf-bottom-bar rounded-[5px] px-3 py-1.5 text-[11px] text-[#4d453a] items-center gap-3 pointer-events-none">
            <span>Amber: Wrap Cut</span>
            <span className="text-[#c4b8a1]/60">·</span>
            <span>Blue: Fold Crease (Minimal)</span>
            <span className="text-[#c4b8a1]/60">·</span>
            <span>Magenta: Print Bleed</span>
          </div>

          {/* Mobile Quick Floating Actions Pill when an element is selected */}
          {selectedEl && !mobileSheetOpen && (
            <div className="lg:hidden absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-[#faf7f0]/95 backdrop-blur-sm border border-[#c4b8a1] shadow-[0_8px_24px_rgba(37,32,25,0.28)]">
              <button
                type="button"
                onClick={() => openMobileTab('edit')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#5d4d38] text-[#faf6ed] cursor-pointer whitespace-nowrap"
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
                className="p-1.5 rounded-full text-[#4d453a] hover:bg-[#dcd2be] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateElement(selectedEl.id, { locked: !selectedEl.locked })}
                aria-label={selectedEl.locked ? 'Unlock element' : 'Lock element'}
                className="p-1.5 rounded-full text-[#4d453a] hover:bg-[#dcd2be] cursor-pointer"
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
                className="p-1.5 rounded-full text-[#9b2c2c] hover:bg-[#fee2e2] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Thumb-Reachable Mobile Studio Bar */}
        <nav
          aria-label="Wrap Studio tools"
          className="lg:hidden shrink-0 grid grid-cols-5 gap-1 p-1 rounded-xl bg-[#ebe4d5]/95 border border-[#c4b8a1] shadow-[0_2px_10px_rgba(37,32,25,0.08)] pb-[max(0.25rem,env(safe-area-inset-bottom))]"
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
                    ? 'bg-[#5d4d38] text-[#faf6ed] shadow-xs'
                    : highlightEdit
                      ? 'bg-[#dfd5c2] text-[#252019] ring-1 ring-[#b7791f]/45'
                      : 'text-[#5b5246] hover:bg-[#dcd2be]/70 hover:text-[#252019]'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  {t.icon}
                  {typeof t.badge === 'number' && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full text-[9px] font-mono leading-[14px] text-center tabular-nums ${
                        active ? 'bg-[#faf6ed] text-[#5d4d38]' : 'bg-[#5d4d38] text-[#faf6ed]'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                  {t.badge === true && (
                    <span
                      className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ${
                        active ? 'bg-[#f4d58d]' : 'bg-[#b7791f]'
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
  );
}
