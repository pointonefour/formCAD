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
  RotateCcw,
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

const FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans, sans-serif' },
  { label: 'Editorial Serif', value: 'Georgia, serif' },
  { label: 'JetBrains Mono', value: 'JetBrains Mono, monospace' },
  { label: 'Clean Sans', value: 'system-ui, sans-serif' },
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
  const [viewBox, setViewBox] = useState<{ x: number; y: number; w: number; h: number }>({
    x: -layout.sheetWidth * 0.65,
    y: -layout.sheetHeight * 0.65,
    w: layout.sheetWidth * 1.3,
    h: layout.sheetHeight * 1.3,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragMode | null>(null);
  const previewImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [adjustedPreviewUrls, setAdjustedPreviewUrls] = useState<Record<string, string>>({});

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

  const updateDesign = (updater: (prev: WrapSurfaceDesign) => WrapSurfaceDesign) => {
    onChangeWrapDesigns((prev) => ({
      ...prev,
      [activeTarget]: updater(prev[activeTarget] ?? EMPTY_WRAP_DESIGN),
    }));
  };

  const updateElement = (id: string, patch: Partial<WrapElement>) => {
    updateDesign((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    }));
  };

  const heroPanel: WrapUvPanel =
    layout.panels.find((p) => p.role === 'top') ??
    layout.panels.find((p) => p.role === 'front') ??
    layout.panels[0];

  const handleAddText = () => {
    const targetPanel = heroPanel;
    const newEl: WrapElement = {
      id: `txt-${Date.now()}`,
      kind: 'text',
      x: targetPanel ? targetPanel.x + targetPanel.w / 2 : 0,
      y: targetPanel ? targetPanel.y + targetPanel.h / 2 : 0,
      width: targetPanel ? Math.max(30, targetPanel.w * 0.7) : 80,
      height: 16,
      rotation: targetPanel?.uprightRotation ?? 0,
      opacity: 1,
      color:
        design.paperColor.toLowerCase() === '#0f172a' ||
        design.paperColor.toLowerCase() === '#1e293b' ||
        design.paperColor.toLowerCase() === '#14532d' ||
        design.paperColor.toLowerCase() === '#7f1d1d'
          ? '#F8FAFC'
          : '#0F172A',
      text: 'BRAND NAME',
      fontSize: Math.max(6, Math.min(16, (targetPanel?.w ?? 100) * 0.11)),
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      fontWeight: '700',
      letterSpacing: 1.0,
      label: 'Text Label',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
    setSelectedId(newEl.id);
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
      opacity: 0.9,
      color: '#D4AF37',
      borderRadius: 0,
      label: 'Accent Band',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
    setSelectedId(newEl.id);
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

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    setViewBox((prev) => {
      const nextW = Math.min(4000, Math.max(40, prev.w * factor));
      const nextH = (nextW / prev.w) * prev.h;
      const rx = (wx - prev.x) / prev.w;
      const ry = (wy - prev.y) / prev.h;
      return {
        x: wx - rx * nextW,
        y: wy - ry * nextH,
        w: nextW,
        h: nextH,
      };
    });
  };

  const handlePointerMove = (e: React.MouseEvent) => {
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

  const handlePointerUp = () => {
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

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 min-w-0 min-h-0 lg:h-full overflow-hidden">
      {/* Left Design Bench Inspector */}
      <aside className="w-full lg:w-[344px] shrink-0 pdf-panel border border-[#478433] rounded-[6px] overflow-y-auto divide-y divide-[#478433]/22">
        {/* Target UV Sheet & Stock */}
        <CollapsiblePanel
          panelId="wrap.sheetStock"
          title="UV Sheet & Paper Stock"
          priority="high"
          summary={`${formatDim(layout.sheetWidth, params.unit, 0)}×${formatDim(layout.sheetHeight, params.unit, 0)} ${params.unit}`}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1 p-1 bg-[#cde0c4] rounded-lg border border-[#478433]/38">
              {availableTargets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTarget(t.id)}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeTarget === t.id
                      ? 'bg-[#e6f0e1] text-[#162a18] shadow-xs'
                      : 'text-[#48664d] hover:text-[#162a18]'
                  }`}
                >
                  {t.partCode}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#2d4a32]">Wrap Paper Stock</span>
                <span className="font-mono text-[11px] text-[#48664d] uppercase">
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
                        ? 'border-[#2d4a32]/55 ring-2 ring-[#2b614e]/30 scale-105'
                        : 'border-[#478433]/42'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
                <label className="inline-flex items-center gap-1 ml-1 text-[11px] text-[#2d4a32] cursor-pointer">
                  <input
                    type="color"
                    value={design.paperColor}
                    onChange={(e) =>
                      updateDesign((prev) => ({ ...prev, paperColor: e.target.value }))
                    }
                    className="w-6 h-6 p-0 border border-[#478433]/42 rounded cursor-pointer bg-transparent"
                  />
                  <span>Custom</span>
                </label>
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 bg-[#cde0c4] rounded-lg border border-[#478433]/38">
                {(['matte', 'satin', 'kraft', 'linen'] as const).map((fin) => (
                  <button
                    key={fin}
                    type="button"
                    onClick={() => updateDesign((prev) => ({ ...prev, paperFinish: fin }))}
                    className={`py-1 text-[11px] font-medium capitalize rounded-md cursor-pointer ${
                      design.paperFinish === fin
                        ? 'bg-[#e6f0e1] text-[#162a18] shadow-xs'
                        : 'text-[#48664d] hover:text-[#162a18]'
                    }`}
                  >
                    {fin}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CollapsiblePanel>

        {/* Add Elements */}
        <CollapsiblePanel
          panelId="wrap.addArtwork"
          title="Place Artwork on UV"
          priority="high"
          headerActions={
            <button
              type="button"
              onClick={handleApplySample}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#235443] hover:text-[#162a18] cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Sample Brand</span>
            </button>
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAddText}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-[#1e3521] bg-[#ecf4e7]/90 hover:bg-[#c9dfc0] border border-[#478433]/38 rounded-lg cursor-pointer transition-colors"
            >
              <Type className="w-4 h-4 text-[#235443]" />
              <span>Add Text</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-[#1e3521] bg-[#ecf4e7]/90 hover:bg-[#c9dfc0] border border-[#478433]/38 rounded-lg cursor-pointer transition-colors"
            >
              <ImageIcon className="w-4 h-4 text-[#235443]" />
              <span>Logo / Img</span>
            </button>
            <button
              type="button"
              onClick={() => svgInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-[#1e3521] bg-[#ecf4e7]/90 hover:bg-[#c9dfc0] border border-[#478433]/38 rounded-lg cursor-pointer transition-colors"
            >
              <FileCode2 className="w-4 h-4 text-[#235443]" />
              <span>Import SVG</span>
            </button>
            <button
              type="button"
              onClick={handleAddRect}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-[#1e3521] bg-[#ecf4e7]/90 hover:bg-[#c9dfc0] border border-[#478433]/38 rounded-lg cursor-pointer transition-colors"
            >
              <Square className="w-4 h-4 text-amber-600" />
              <span>Color Band</span>
            </button>
          </div>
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
        </CollapsiblePanel>

        {/* Selected Element Properties */}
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
                  className="p-1 text-[#48664d] hover:text-[#162a18] rounded hover:bg-slate-200/70 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveElementOrder(selectedEl.id, -1)}
                  title="Send backward"
                  className="p-1 text-[#48664d] hover:text-[#162a18] rounded hover:bg-slate-200/70 cursor-pointer"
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
                  className="p-1 text-[#48664d] hover:text-[#162a18] rounded hover:bg-slate-200/70 cursor-pointer"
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
              <span className="text-[11px] font-medium text-[#39573f] block mb-1">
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
                    className="px-2 py-1 text-[11px] font-medium bg-[#e6f0e1] border border-[#478433]/38 hover:border-blue-500 hover:text-blue-700 rounded cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedEl.kind === 'text' && (
              <>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#39573f]">Text Copy</span>
                  <input
                    type="text"
                    value={selectedEl.text ?? ''}
                    onChange={(e) =>
                      updateElement(selectedEl.id, {
                        text: e.target.value,
                        label: e.target.value.slice(0, 20) || 'Text',
                      })
                    }
                    className="mt-1 w-full h-8 px-2.5 text-xs text-[#162a18] bg-[#e6f0e1] border border-[#478433]/38 rounded focus:outline-none focus:border-blue-600"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#39573f]">Font</span>
                    <select
                      value={selectedEl.fontFamily ?? FONT_OPTIONS[0].value}
                      onChange={(e) =>
                        updateElement(selectedEl.id, { fontFamily: e.target.value })
                      }
                      className="mt-1 w-full h-8 px-2 text-xs text-[#162a18] bg-[#e6f0e1] border border-[#478433]/38 rounded"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#39573f]">Size (mm)</span>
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
                      className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#39573f]">Weight</span>
                    <select
                      value={selectedEl.fontWeight ?? '700'}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          fontWeight: e.target.value as '400' | '600' | '700',
                        })
                      }
                      className="mt-1 w-full h-8 px-2 text-xs text-[#162a18] bg-[#e6f0e1] border border-[#478433]/38 rounded"
                    >
                      <option value="400">Regular</option>
                      <option value="600">SemiBold</option>
                      <option value="700">Bold</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#39573f]">Tracking (mm)</span>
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
                      className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                    />
                  </label>
                </div>
              </>
            )}

            {selectedEl.kind !== 'text' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-[#39573f]">Width (mm)</span>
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
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#39573f]">Height (mm)</span>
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
                    className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                  />
                </label>
              </div>
            )}

            {selectedEl.kind !== 'image' && (
              <div>
                <span className="text-[11px] font-medium text-[#39573f] block mb-1">Color</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {INK_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateElement(selectedEl.id, { color: hex })}
                      className={`w-5 h-5 rounded border cursor-pointer ${
                        selectedEl.color.toLowerCase() === hex.toLowerCase()
                          ? 'border-blue-600 ring-2 ring-blue-600/30'
                          : 'border-[#478433]/40'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={selectedEl.color}
                    onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })}
                    className="w-6 h-5 p-0 border border-[#478433]/40 rounded cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[11px] font-medium text-[#39573f]">X (mm)</span>
                <input
                  type="number"
                  step={1}
                  value={selectedEl.x}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { x: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#39573f]">Y (mm)</span>
                <input
                  type="number"
                  step={1}
                  value={selectedEl.y}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { y: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#39573f]">Rot (°)</span>
                <input
                  type="number"
                  step={15}
                  value={selectedEl.rotation}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateElement(selectedEl.id, { rotation: v });
                  }}
                  className="mt-1 w-full h-8 px-2 text-xs font-mono tabular-nums bg-[#e6f0e1] border border-[#478433]/38 rounded"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] text-[#39573f] mb-1">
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
                className="w-full accent-[#2b614e] cursor-pointer"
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
                <div className="pt-2.5 border-t border-[#478433]/25 space-y-2.5">
                  {selectedEl.isSvg && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold text-[#2d4a32]">
                          SVG Ink Color
                        </span>
                        {selectedEl.svgTint && (
                          <button
                            type="button"
                            onClick={() => applySvgInk(undefined)}
                            className="text-[10px] text-[#235443] hover:underline cursor-pointer"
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
                                : 'border-[#478433]/40'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedEl.svgTint ?? '#0F172A'}
                          onChange={(e) => applySvgInk(e.target.value)}
                          className="w-6 h-5 p-0 border border-[#478433]/40 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#2d4a32]">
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
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-[#235443] hover:text-[#162a18] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {sliders.map((s) => (
                      <label key={s.key} className="block">
                        <div className="flex items-center justify-between text-[11px] text-[#39573f]">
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
                          className="w-full accent-[#2b614e] cursor-pointer h-1.5"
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
          <div className="px-4 py-3 text-xs text-[#48664d]">
            Click any element on the UV artboard to adjust copy, transform, or snap to a face.
          </div>
        )}

        {/* Artwork Layers (Low Priority Dropdown) */}
        <CollapsiblePanel
          panelId="wrap.layers"
          title="Placed Artwork"
          priority="low"
          summary={`${design.elements.length}`}
          headerActions={
            design.elements.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  updateDesign((prev) => ({ ...prev, elements: [] }));
                  setSelectedId(null);
                }}
                className="text-[11px] text-[#557359] hover:text-red-600 cursor-pointer"
              >
                Clear All
              </button>
            ) : undefined
          }
        >
          {design.elements.length === 0 ? (
            <p className="text-[11px] text-[#48664d]">
              No artwork placed on {layout.partCode} yet. Add text, upload a logo, or load a sample brand layout.
            </p>
          ) : (
            <div className="space-y-1">
              {[...design.elements].reverse().map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setSelectedId(el.id)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between cursor-pointer ${
                    selectedId === el.id
                      ? 'bg-[#e6f0e1] border-[#2d4a32]/55 text-[#162a18]'
                      : 'bg-[#ecf4e7]/90 border-[#478433]/38 text-[#2d4a32] hover:bg-[#c9dfc0]'
                  }`}
                >
                  <span className="truncate font-medium">
                    {el.kind === 'text' ? el.text : el.label || el.kind}
                  </span>
                  <span className="font-mono text-[10px] text-[#557359] uppercase ml-2 shrink-0">
                    {el.kind}
                  </span>
                </button>
              ))}
            </div>
          )}
        </CollapsiblePanel>
      </aside>

      {/* Main UV Map Artboard Viewport */}
      <div className="flex-1 flex flex-col gap-2.5 min-w-0 min-h-0">
        {/* Toolbar */}
        <div className="pdf-mint-pill rounded-[14px] px-3.5 py-1.5 flex items-center justify-between gap-3 shrink-0 overflow-x-auto mx-auto max-w-full">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-[#162a18]">
              {layout.title}
            </span>
            <span className="text-[#478433]/60">·</span>
            <span className="text-xs font-mono text-[#48664d] tabular-nums">
              UV Map ({layout.partCode})
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showGuides
                  ? 'bg-[#e6f0e1] border-[#2d4a32]/45 text-[#162a18]'
                  : 'bg-[#ecf4e7]/88 border-[#478433]/38 text-[#2d4a32] hover:bg-[#c9dfc0]'
              }`}
            >
              {showGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>UV Fold Guides</span>
            </button>

            <div className="inline-flex items-center border border-[#478433]/42 rounded-lg bg-[#ecf4e7]/90">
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
                className="p-1.5 text-[#2d4a32] hover:text-[#162a18] hover:bg-[#c9dfc0] cursor-pointer"
                aria-label="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-[#243d28] border-x border-[#478433]/30">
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
                className="p-1.5 text-[#2d4a32] hover:text-[#162a18] hover:bg-[#c9dfc0] cursor-pointer"
                aria-label="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={fitToCanvas}
                className="p-1.5 text-[#2d4a32] hover:text-[#162a18] hover:bg-[#c9dfc0] border-l border-[#478433]/30 cursor-pointer"
                aria-label="Fit UV map"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportUvPng}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#243d28] bg-[#ecf4e7]/90 hover:bg-[#c9dfc0] border border-[#478433]/42 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export UV PNG</span>
            </button>

            {onExportWrapPdf && (
              <button
                type="button"
                onClick={onExportWrapPdf}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#1e3521] bg-[#ecf4e7]/90 hover:bg-[#c9dfc0] border border-[#478433]/42 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-[#235443]" />
                <span>Export Print PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpen3DPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-[#2b614e] hover:bg-[#225040] rounded-lg cursor-pointer whitespace-nowrap shadow-xs transition-colors"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Preview on 3D Box</span>
            </button>
          </div>
        </div>

        {/* Interactive UV SVG Artboard */}
        <div
          ref={containerRef}
          className="flex-1 relative overflow-hidden bg-[#172821] select-none"
        >
          <svg
            ref={svgRef}
            className="w-full h-full block cursor-crosshair"
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
            onWheel={handleWheel}
            onMouseDown={(e) => {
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
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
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
                const transform = `translate(${el.x} ${el.y}) rotate(${el.rotation || 0})`;
                if (el.kind === 'rect') {
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                        const pt = clientToWorld(e.clientX, e.clientY);
                        dragRef.current = {
                          type: 'move',
                          id: el.id,
                          startWorldX: pt.x,
                          startWorldY: pt.y,
                          origX: el.x,
                          origY: el.y,
                        };
                      }}
                      className="cursor-move"
                    >
                      <rect
                        x={-el.width / 2}
                        y={-el.height / 2}
                        width={el.width}
                        height={el.height}
                        rx={el.borderRadius ?? 0}
                        fill={el.color}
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
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                        const pt = clientToWorld(e.clientX, e.clientY);
                        dragRef.current = {
                          type: 'move',
                          id: el.id,
                          startWorldX: pt.x,
                          startWorldY: pt.y,
                          origX: el.x,
                          origY: el.y,
                        };
                      }}
                      className="cursor-move"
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
                  return (
                    <g
                      key={el.id}
                      transform={transform}
                      opacity={el.opacity ?? 1}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                        const pt = clientToWorld(e.clientX, e.clientY);
                        dragRef.current = {
                          type: 'move',
                          id: el.id,
                          startWorldX: pt.x,
                          startWorldY: pt.y,
                          origX: el.x,
                          origY: el.y,
                        };
                      }}
                      className="cursor-move"
                    >
                      <text
                        x={0}
                        y={0}
                        fill={el.color}
                        fontSize={el.fontSize ?? 10}
                        fontFamily={el.fontFamily ?? 'Plus Jakarta Sans, sans-serif'}
                        fontWeight={el.fontWeight ?? '700'}
                        letterSpacing={el.letterSpacing ?? 0}
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        {el.text}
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
                      fill="#172821"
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
                          fill="#172821"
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
                          fill="#172821"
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
                  <circle
                    cx={0}
                    cy={-rotDist}
                    r={handleR}
                    fill="#FFFFFF"
                    stroke="#2563EB"
                    strokeWidth={strokePx * 1.2}
                    className="cursor-grab"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      dragRef.current = {
                        type: 'rotate',
                        id: selectedEl.id,
                        cx: selectedEl.x,
                        cy: selectedEl.y,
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
                    className="cursor-nwse-resize"
                    onMouseDown={(e) => {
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
                </g>
              );
            })()}
          </svg>

          {/* Bottom-left Legend Strip */}
          <div className="absolute bottom-3 left-3 pdf-bottom-bar rounded-[5px] px-3 py-1.5 text-[11px] text-[#2d4a32] flex items-center gap-3 pointer-events-none">
            <span>Amber: Wrap Cut</span>
            <span className="text-[#478433]/60">·</span>
            <span>Blue: Fold Crease (Minimal)</span>
            <span className="text-[#478433]/60">·</span>
            <span>Magenta: Print Bleed</span>
          </div>
        </div>
      </div>
    </div>
  );
}
