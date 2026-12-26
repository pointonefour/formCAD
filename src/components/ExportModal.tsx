import { useEffect, useMemo, useState } from 'react';
import { Download, X, Copy, Check } from 'lucide-react';
import {
  BoxParams,
  CompartmentMeshState,
  CompartmentMode,
  DrawerCompartmentConfig,
  FoamDesignState,
  GeneratedDieline,
  LayerName,
  PaperCompartmentBody,
  WrapDesignMap,
  WrapTargetId,
} from '../types/dieline';
import { exportToDxf } from '../engine/dxfExporter';
import { exportToSvg } from '../engine/svgExporter';
import { exportToPdf, PdfDecodedImage } from '../engine/pdfExporter';
import {
  BakedBoardTextures,
  BakedWrapTextures,
  bakeBoardPbrTextures,
  bakeWrapTexturesForGlb,
  exportToGlb,
  exportToObj,
  formatModel3DScaleSummary,
  GlbAnimationMode,
  InsertExportData,
  Model3DScale,
} from '../engine/model3dExporter';
import { getAvailableWrapTargets } from '../engine/wrapUvEngine';
import { sanitizeFileBaseName } from '../engine/projectFile';
import { loadInitialStudioSettings, WrapTextureRes } from './StudioSceneControls';
import { CollapsiblePanel } from './ui/CollapsiblePanel';

export type ExportFormat = 'pdf' | 'dxf' | 'svg' | 'glb' | 'obj';
type DrawingMode = 'technical' | 'cutting';
type FoldPreset = '100' | 'current' | '72' | '48' | '0';

export interface CompartmentExportSheet {
  id: string;
  name: string;
  colorHex: string;
  dieline: GeneratedDieline;
}

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  dieline: GeneratedDieline;
  params: BoxParams;
  initialFormat?: ExportFormat;
  currentSimProgress?: number;
  wrapDesigns?: WrapDesignMap;
  compartmentDieline?: GeneratedDieline;
  compartmentSheets?: CompartmentExportSheet[];
  activeCompartmentId?: string;
  compartmentLabel?: string;
  initialTarget?: 'box' | 'compartment';
  compartmentMode?: CompartmentMode;
  paperBodies?: PaperCompartmentBody[];
  paperMesh?: CompartmentMeshState;
  foamState?: FoamDesignState;
  drawerCompartments?: DrawerCompartmentConfig[];
}

const ALL_LAYERS: Array<{ id: LayerName; label: string; desc: string }> = [
  { id: 'CUT', label: 'CUT (Red)', desc: 'Through-cut board perimeter & magnet/notch cutouts' },
  { id: 'CREASE', label: 'CREASE (Blue)', desc: 'Thickness-compensated fold & score axes' },
  { id: 'FOLD', label: 'FOLD (Violet)', desc: 'Paper-craft gusset, tuck & flat-pack folding lines' },
  { id: 'V_GROOVE', label: 'V_GROOVE (Cyan)', desc: 'Milled V-groove kerf boundary lines' },
  { id: 'WRAP_CUT', label: 'WRAP_CUT (Amber)', desc: 'Overwrap paper contour & mitered turn-ins' },
  { id: 'ADVERT_ZONE', label: 'ADVERT_ZONE (Green)', desc: 'Printable artwork & advert safe margin on wrap sheet' },
  { id: 'BLEED', label: 'BLEED (Magenta)', desc: 'Artwork print bleed boundary' },
  { id: 'DIMENSIONS', label: 'DIMENSIONS', desc: 'Extension lines, arrows & tolerance callouts' },
  { id: 'TITLE_BLOCK', label: 'TITLE_BLOCK', desc: 'ISO/ANSI sheet border, material schedule & legend' },
];

export function ExportModal({
  isOpen,
  onClose,
  dieline,
  params,
  initialFormat = 'pdf',
  currentSimProgress = 100,
  wrapDesigns,
  compartmentDieline,
  compartmentSheets,
  activeCompartmentId,
  compartmentLabel = 'Compartment Insert',
  initialTarget = 'box',
  compartmentMode = 'paper',
  paperBodies,
  paperMesh,
  foamState,
  drawerCompartments,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [exportTarget, setExportTarget] = useState<'box' | 'compartment'>(initialTarget);
  const [selectedCompartmentSheetId, setSelectedCompartmentSheetId] = useState<string>('all');
  const [drawingMode, setDrawingMode] = useState<DrawingMode>('technical');
  const [pdfLabelScale, setPdfLabelScale] = useState<number>(1.65);
  const [pdfLabelOpacity, setPdfLabelOpacity] = useState<number>(0.5);
  const [includeWrapArtwork, setIncludeWrapArtwork] = useState<boolean>(true);
  const [decodedImages, setDecodedImages] = useState<Map<string, PdfDecodedImage>>(() => new Map());
  const [foldPreset, setFoldPreset] = useState<FoldPreset>('100');
  const [scaleMode, setScaleMode] = useState<Model3DScale>('millimeters');
  const [customScaleFactor, setCustomScaleFactor] = useState<number>(0.1);
  const [include3DWrapPbr, setInclude3DWrapPbr] = useState<boolean>(true);
  const [include3DInserts, setInclude3DInserts] = useState<boolean>(true);
  const [glbWrapRes, setGlbWrapRes] = useState<WrapTextureRes>(() => loadInitialStudioSettings().wrapResolution);
  const [glbAnimMode, setGlbAnimMode] = useState<GlbAnimationMode>('none');
  const [glbAnimDuration, setGlbAnimDuration] = useState<number>(4);
  const [bakedWraps, setBakedWraps] = useState<Map<WrapTargetId, BakedWrapTextures> | undefined>(undefined);
  const [bakedBoard, setBakedBoard] = useState<BakedBoardTextures | null>(null);
  const [isBaking3D, setIsBaking3D] = useState<boolean>(false);
  const [studioSurface, setStudioSurface] = useState(() => loadInitialStudioSettings());
  const [selectedLayers, setSelectedLayers] = useState<Set<LayerName>>(
    () =>
      new Set<LayerName>([
        'CUT',
        'CREASE',
        'FOLD',
        'V_GROOVE',
        'WRAP_CUT',
        'ADVERT_ZONE',
        'BLEED',
        'DIMENSIONS',
        'TITLE_BLOCK',
      ])
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen && initialFormat) {
      setFormat(initialFormat);
    }
    if (isOpen) {
      setExportTarget(initialTarget);
      setSelectedCompartmentSheetId('all');
      const latestStudio = loadInitialStudioSettings();
      setStudioSurface(latestStudio);
      setGlbWrapRes(latestStudio.wrapResolution);
    }
  }, [isOpen, initialFormat, initialTarget]);

  const selectedSingleCompartmentSheet = useMemo(() => {
    if (
      !compartmentSheets ||
      compartmentSheets.length === 0 ||
      selectedCompartmentSheetId === 'all'
    ) {
      return null;
    }
    return compartmentSheets.find((s) => s.id === selectedCompartmentSheetId) ?? null;
  }, [compartmentSheets, selectedCompartmentSheetId]);

  const active2DDieline =
    exportTarget === 'compartment'
      ? selectedSingleCompartmentSheet?.dieline ?? compartmentDieline ?? dieline
      : dieline;

  // Decode uploaded wrap logo images into raw RGB/Alpha buffers for 1:1 PDF Image XObjects
  useEffect(() => {
    if (!isOpen || !wrapDesigns) return;
    const urls = new Set<string>();
    for (const surface of Object.values(wrapDesigns)) {
      for (const el of surface.elements) {
        if (el.kind === 'image' && el.imageDataUrl) {
          urls.add(el.imageDataUrl);
        }
      }
    }
    if (urls.size === 0) return;

    let cancelled = false;
    Promise.all(
      Array.from(urls).map(
        (url) =>
          new Promise<[string, PdfDecodedImage] | null>((resolve) => {
            const img = new window.Image();
            img.onload = () => {
              const maxSide = 900;
              const scale = Math.min(1, maxSide / Math.max(1, img.naturalWidth, img.naturalHeight));
              const w = Math.max(1, Math.round(img.naturalWidth * scale));
              const h = Math.max(1, Math.round(img.naturalHeight * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                resolve(null);
                return;
              }
              ctx.clearRect(0, 0, w, h);
              ctx.drawImage(img, 0, 0, w, h);
              const px = ctx.getImageData(0, 0, w, h).data;
              const rgbBytes = new Uint8Array(w * h * 3);
              const alphaBytes = new Uint8Array(w * h);
              let hasAlpha = false;
              for (let i = 0, j = 0; i < w * h; i++, j += 4) {
                rgbBytes[i * 3] = px[j];
                rgbBytes[i * 3 + 1] = px[j + 1];
                rgbBytes[i * 3 + 2] = px[j + 2];
                const a = px[j + 3];
                alphaBytes[i] = a;
                if (a < 255) hasAlpha = true;
              }
              resolve([
                url,
                {
                  width: w,
                  height: h,
                  rgbBytes,
                  alphaBytes: hasAlpha ? alphaBytes : undefined,
                },
              ]);
            };
            img.onerror = () => resolve(null);
            img.src = url;
          })
      )
    ).then((entries) => {
      if (cancelled) return;
      const next = new Map<string, PdfDecodedImage>();
      for (const entry of entries) {
        if (entry) next.set(entry[0], entry[1]);
      }
      setDecodedImages(next);
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, wrapDesigns]);

  const is3D = format === 'glb' || format === 'obj';

  // Bake wrap artwork (with uploaded photos & image adjustments) + 3D Assembly surface PBR maps for GLB
  useEffect(() => {
    if (!isOpen || format !== 'glb' || !include3DWrapPbr) {
      setBakedWraps(undefined);
      setBakedBoard(null);
      setIsBaking3D(false);
      return;
    }

    let cancelled = false;
    setIsBaking3D(true);
    const surfaceSettings = {
      paperSheen: studioSurface.paperSheen,
      printGloss: studioSurface.printGloss,
      printRoughness: studioSurface.printRoughness,
      printRelief: studioSurface.printRelief,
      wrapResolution: glbWrapRes,
    };

    const wrapPromise = wrapDesigns
      ? bakeWrapTexturesForGlb(params, wrapDesigns, surfaceSettings)
      : Promise.resolve(new Map<WrapTargetId, BakedWrapTextures>());
    const boardPromise = bakeBoardPbrTextures();

    Promise.all([wrapPromise, boardPromise])
      .then(([wraps, board]) => {
        if (cancelled) return;
        setBakedWraps(wraps);
        setBakedBoard(board);
        setIsBaking3D(false);
      })
      .catch(() => {
        if (cancelled) return;
        setIsBaking3D(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, format, include3DWrapPbr, params, wrapDesigns, studioSurface, glbWrapRes]);

  const targetFold = useMemo(() => {
    if (foldPreset === 'current') return Math.max(0, Math.min(100, currentSimProgress));
    return Number(foldPreset);
  }, [foldPreset, currentSimProgress]);

  const effectiveLayers = useMemo(() => {
    if (drawingMode === 'cutting') {
      const cutOnly = new Set<LayerName>();
      if (selectedLayers.has('CUT')) cutOnly.add('CUT');
      if (selectedLayers.has('CREASE')) cutOnly.add('CREASE');
      if (selectedLayers.has('FOLD')) cutOnly.add('FOLD');
      if (selectedLayers.has('V_GROOVE')) cutOnly.add('V_GROOVE');
      if (selectedLayers.has('WRAP_CUT')) cutOnly.add('WRAP_CUT');
      return cutOnly;
    }
    return selectedLayers;
  }, [drawingMode, selectedLayers]);

  const vectorResult = useMemo(() => {
    if (!isOpen || is3D || format === 'pdf') return null;
    const opts = {
      includedLayers: effectiveLayers,
      unit: params.unit,
      includeTitleBlock: drawingMode === 'technical' && effectiveLayers.has('TITLE_BLOCK'),
    };
    return format === 'dxf'
      ? exportToDxf(active2DDieline, opts)
      : exportToSvg(active2DDieline, {
          ...opts,
          includeWrapArtwork: exportTarget === 'box' && includeWrapArtwork,
          wrapDesigns,
        });
  }, [
    isOpen,
    active2DDieline,
    exportTarget,
    effectiveLayers,
    format,
    drawingMode,
    params.unit,
    is3D,
    includeWrapArtwork,
    wrapDesigns,
  ]);

  const pdfResult = useMemo(() => {
    if (!isOpen || format !== 'pdf') return null;
    return exportToPdf(active2DDieline, {
      includedLayers: effectiveLayers,
      unit: params.unit,
      includeTitleBlock: drawingMode === 'technical' && effectiveLayers.has('TITLE_BLOCK'),
      labelScale: pdfLabelScale,
      labelOpacity: pdfLabelOpacity,
      includeWrapArtwork: exportTarget === 'box' && includeWrapArtwork,
      wrapDesigns,
      decodedImages,
    });
  }, [
    isOpen,
    active2DDieline,
    exportTarget,
    effectiveLayers,
    format,
    drawingMode,
    params.unit,
    pdfLabelScale,
    pdfLabelOpacity,
    includeWrapArtwork,
    wrapDesigns,
    decodedImages,
  ]);

  const insertExportData = useMemo<InsertExportData>(
    () => ({
      compartmentMode,
      paperBodies,
      paperMesh,
      foamState,
      drawerCompartments,
    }),
    [compartmentMode, paperBodies, paperMesh, foamState, drawerCompartments]
  );

  const insertSummaryText = useMemo(() => {
    if (params.style === 'drawer' && drawerCompartments && drawerCompartments.length > 0) {
      const parts = drawerCompartments.map((slot, i) =>
        slot.mode === 'foam'
          ? `D${i + 1}: Foam (${slot.foamState.cutouts.length} cutouts)`
          : `D${i + 1}: Paper (${slot.paperBodies.filter((b) => b.visible).length} bodies)`
      );
      return parts.join(' · ');
    }
    if (compartmentMode === 'foam' && foamState) {
      return `Foam cuboid (${foamState.cutouts.length} cutout${foamState.cutouts.length === 1 ? '' : 's'})`;
    }
    const visCount = paperBodies ? paperBodies.filter((b) => b.visible).length : paperMesh ? 1 : 0;
    return `Paper insert (${visCount} bod${visCount === 1 ? 'y' : 'ies'})`;
  }, [params.style, drawerCompartments, compartmentMode, foamState, paperBodies, paperMesh]);

  const glbResult = useMemo(() => {
    if (!isOpen || format !== 'glb') return null;
    return exportToGlb(params, {
      simProgress: targetFold,
      scaleMode,
      customScaleFactor,
      wrapDesigns,
      includeWrapArtwork: include3DWrapPbr,
      includeInserts: include3DInserts,
      inserts: insertExportData,
      surfaceSettings: {
        paperSheen: studioSurface.paperSheen,
        printGloss: studioSurface.printGloss,
        printRoughness: studioSurface.printRoughness,
        printRelief: studioSurface.printRelief,
        wrapResolution: glbWrapRes,
      },
      prebakedWraps: bakedWraps,
      prebakedBoard: bakedBoard,
      animationMode: glbAnimMode,
      animationDurationSec: glbAnimDuration,
      animationFps: 24,
    });
  }, [
    isOpen,
    format,
    params,
    targetFold,
    scaleMode,
    customScaleFactor,
    wrapDesigns,
    include3DWrapPbr,
    include3DInserts,
    insertExportData,
    studioSurface,
    glbWrapRes,
    bakedWraps,
    bakedBoard,
    glbAnimMode,
    glbAnimDuration,
  ]);

  const objResult = useMemo(() => {
    if (!isOpen || format !== 'obj') return null;
    return exportToObj(params, {
      simProgress: targetFold,
      scaleMode,
      customScaleFactor,
      wrapDesigns,
      includeWrapArtwork: include3DWrapPbr,
      includeInserts: include3DInserts,
      inserts: insertExportData,
    });
  }, [
    isOpen,
    format,
    params,
    targetFold,
    scaleMode,
    customScaleFactor,
    wrapDesigns,
    include3DWrapPbr,
    include3DInserts,
    insertExportData,
  ]);

  const wrapTargetSummaries = useMemo(() => {
    if (!wrapDesigns) return [];
    return getAvailableWrapTargets(params.style).map((t) => {
      const d = wrapDesigns[t.id];
      const photos = d ? d.elements.filter((e) => e.kind === 'image').length : 0;
      return { id: t.id, label: t.label, finish: d?.paperFinish ?? 'matte', photos };
    });
  }, [params.style, wrapDesigns]);

  if (!isOpen) return null;

  const toggleLayer = (id: LayerName) => {
    setSelectedLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const defaultFileBase = useMemo(() => {
    const base = sanitizeFileBaseName(params.partName, 'Untitled Box');
    if (exportTarget === 'compartment') {
      if (selectedSingleCompartmentSheet) {
        return `${base} - ${sanitizeFileBaseName(selectedSingleCompartmentSheet.name, 'Insert')}`;
      }
      return `${base} - Insert`;
    }
    return base;
  }, [params.partName, exportTarget, selectedSingleCompartmentSheet]);

  const [customFileBase, setCustomFileBase] = useState(defaultFileBase);
  const [hasCustomFileBase, setHasCustomFileBase] = useState(false);

  useEffect(() => {
    if (!hasCustomFileBase) {
      setCustomFileBase(defaultFileBase);
    }
  }, [defaultFileBase, hasCustomFileBase]);

  useEffect(() => {
    if (isOpen) {
      setHasCustomFileBase(false);
      setCustomFileBase(defaultFileBase);
    }
  }, [isOpen, defaultFileBase]);

  const fileName = `${sanitizeFileBaseName(customFileBase, defaultFileBase)}.${format}`;

  const previewText =
    format === 'pdf'
      ? pdfResult?.previewText ?? ''
      : format === 'glb'
        ? glbResult?.previewText ?? ''
        : format === 'obj'
          ? objResult?.content ?? ''
          : vectorResult?.content ?? '';

  const byteSize =
    format === 'pdf'
      ? pdfResult?.byteLength ?? 0
      : format === 'glb'
        ? glbResult?.byteLength ?? 0
        : new Blob([previewText]).size;
  const kbSize = (byteSize / 1024).toFixed(1);

  const inspectionMeta =
    format === 'pdf' && pdfResult
      ? `${pdfResult.pageWidthMm.toFixed(1)}×${pdfResult.pageHeightMm.toFixed(1)} mm · ${pdfResult.entityCount} vectors · ${kbSize} KB`
      : format === 'glb' && glbResult
        ? `${glbResult.objectCount} objects · ${glbResult.triangleCount} tris · ${
            isBaking3D ? 'baking PBR…' : `${kbSize} KB`
          }`
        : format === 'obj' && objResult
          ? `${objResult.objectCount} objects · ${objResult.triangleCount} tris · ${kbSize} KB`
          : `${vectorResult?.entityCount ?? 0} entities · ${kbSize} KB`;

  const handleDownload = () => {
    let blob: Blob;
    if (format === 'pdf' && pdfResult) {
      blob = new Blob([pdfResult.buffer.slice().buffer], {
        type: 'application/pdf',
      });
    } else if (format === 'glb' && glbResult) {
      blob = new Blob([glbResult.buffer.slice().buffer], {
        type: 'model/gltf-binary',
      });
    } else if (format === 'obj' && objResult) {
      blob = new Blob([objResult.content], {
        type: 'text/plain;charset=utf-8',
      });
    } else {
      const mime =
        format === 'svg'
          ? 'image/svg+xml;charset=utf-8'
          : 'application/dxf;charset=utf-8';
      blob = new Blob([vectorResult?.content ?? ''], { type: mime });
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some contexts; ignore silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2f2a22]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="pdf-panel border border-[#c4b8a1] dark:border-[#3d4450] ring-1 ring-[#c4b8a1]/35 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#c4b8a1]/38 dark:border-[#343a44] flex items-center justify-between">
          <div>
            <h2 id="export-modal-title" className="font-display text-base font-bold text-[#252019] dark:text-white">
              Export Production CAD &amp; 3D Model
            </h2>
            <p className="text-xs text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
              {is3D
                ? `Folded 3D assembly (${Math.round(targetFold)}% folded) · Scale ${formatModel3DScaleSummary(scaleMode, customScaleFactor).detailLabel}`
                : format === 'pdf'
                  ? `1:1 true-scale vector PDF (${pdfResult?.pageWidthMm.toFixed(1) ?? 0} × ${
                      pdfResult?.pageHeightMm.toFixed(1) ?? 0
                    } mm) · Layered vector colors`
                  : `1:1 physical scale (${
                      params.unit === 'mm' ? 'Millimeters' : 'Inches'
                    }) · Layered vector output`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white rounded-lg hover:bg-[#dcd2be]/80 dark:hover:bg-[#343a44]/85 cursor-pointer"
            aria-label="Close export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-4">
            {/* Export Source Target (Box vs Compartment) */}
            {compartmentDieline && !is3D && (
              <div>
                <span className="text-xs font-semibold text-[#332d24] dark:text-white block mb-1.5">
                  2D CAD Source Sheet
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44]">
                  <button
                    type="button"
                    onClick={() => setExportTarget('box')}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                      exportTarget === 'box'
                        ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs'
                        : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                    }`}
                  >
                    Outer Box &amp; Wrap
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportTarget('compartment')}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                      exportTarget === 'compartment'
                        ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs'
                        : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                    }`}
                  >
                    {compartmentLabel}
                  </button>
                </div>

                {exportTarget === 'compartment' &&
                  compartmentSheets &&
                  compartmentSheets.length > 1 && (
                    <div className="mt-2.5 p-2.5 bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg space-y-1.5">
                      <span className="text-[11px] font-semibold text-[#383127] dark:text-white block">
                        Compartment Sheet Scope
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCompartmentSheetId('all')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                            selectedCompartmentSheetId === 'all'
                              ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-white border-[#4d453a]/55 dark:border-[#c99a5b]/70'
                              : 'bg-[#efe9dc] dark:bg-[#23272e] text-[#4d453a] dark:text-[#f2f0ec] border-[#c4b8a1]/38 dark:border-[#343a44] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                          }`}
                        >
                          All Separated ({compartmentSheets.length})
                        </button>
                        {compartmentSheets.map((sheet) => {
                          const isSelected = selectedCompartmentSheetId === sheet.id;
                          const isActiveBody = activeCompartmentId === sheet.id;
                          return (
                            <button
                              key={sheet.id}
                              type="button"
                              onClick={() => setSelectedCompartmentSheetId(sheet.id)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-white border-[#4d453a]/55 dark:border-[#c99a5b]/70'
                                  : 'bg-[#efe9dc] dark:bg-[#23272e] text-[#4d453a] dark:text-[#f2f0ec] border-[#c4b8a1]/38 dark:border-[#343a44] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-[2px] border border-slate-900/25 shrink-0"
                                style={{ backgroundColor: sheet.colorHex }}
                              />
                              <span className="truncate max-w-[120px]">
                                {sheet.name}
                                {isActiveBody ? ' •' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* File Format */}
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-[#332d24] dark:text-white block">
                2D CAD &amp; Print Formats
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('pdf')}
                  className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                    format === 'pdf'
                      ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                      : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">PDF 1:1</div>
                  <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
                    Pure vector &amp; layers
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('dxf')}
                  className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                    format === 'dxf'
                      ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                      : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">DXF R12</div>
                  <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
                    Kongsberg, Zund, CAD
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('svg')}
                  className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                    format === 'svg'
                      ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                      : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">SVG 1:1</div>
                  <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
                    Illustrator &amp; Laser
                  </div>
                </button>
              </div>

              <span className="text-xs font-semibold text-[#332d24] dark:text-white block pt-1">
                3D Folded Model (Blender)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('glb')}
                  className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                    format === 'glb'
                      ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                      : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">GLB (Blender 3D)</div>
                  <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
                    Grouped parts &amp; PBR board
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('obj')}
                  className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                    format === 'obj'
                      ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                      : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">OBJ (Wavefront)</div>
                  <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
                    Plain-text 3D mesh
                  </div>
                </button>
              </div>
            </div>

            {is3D ? (
              <>
                {/* Wrap Artwork, Photos & Surface Finish PBR */}
                <div className="p-3 rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44] bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 space-y-2.5">
                  <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={include3DWrapPbr}
                      onChange={(e) => setInclude3DWrapPbr(e.target.checked)}
                      className="mt-0.5 rounded border-[#c4b8a1]/42 dark:border-[#383e48] accent-[#5d4d38] dark:accent-[#c99a5b]"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-[#252019] dark:text-white">
                        Include Wrap Artwork, Photos &amp; Surface PBR
                      </div>
                      <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
                        {format === 'glb'
                          ? 'Embeds wrap colors, edited photos, text, paper finish (normal + roughness), clearcoat gloss, ink relief, and paper sheen.'
                          : 'Exports UV coordinates (vt) and material slots (usemtl) matching wrap surfaces.'}
                      </div>
                    </div>
                  </label>

                  {include3DWrapPbr && format === 'glb' && (
                    <>
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
                        <span className="font-medium text-[#4d453a] dark:text-[#f2f0ec]">Texture Resolution</span>
                        <div className="flex gap-1">
                          {([2048, 4096] as WrapTextureRes[]).map((res) => (
                            <button
                              key={res}
                              type="button"
                              onClick={() => setGlbWrapRes(res)}
                              className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold border cursor-pointer ${
                                glbWrapRes === res
                                  ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-white border-[#453929] dark:border-[#b5894f]'
                                  : 'bg-[#efe9dc] dark:bg-[#23272e] text-[#4d453a] dark:text-[#f2f0ec] border-[#c4b8a1]/38 dark:border-[#343a44] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                              }`}
                            >
                              {res}px
                            </button>
                          ))}
                        </div>
                      </div>
                      {wrapTargetSummaries.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[#4e402e] dark:text-[#f5f2ec]">
                          {wrapTargetSummaries.map((wt) => (
                            <span
                              key={wt.id}
                              className="px-1.5 py-0.5 rounded bg-[#d9e9d3] dark:bg-[#1d3124] border border-[#c4b8a1]/25 dark:border-[#2d323b]"
                            >
                              {wt.id}: {wt.finish}
                              {wt.photos > 0 ? ` · ${wt.photos} photo${wt.photos > 1 ? 's' : ''}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="text-[10px] text-[#6b6152] dark:text-[#d8d4cc] font-mono">
                        3D Assembly Surface: Sheen {studioSurface.paperSheen.toFixed(2)} · Gloss{' '}
                        {studioSurface.printGloss.toFixed(2)} · Rough{' '}
                        {studioSurface.printRoughness.toFixed(2)} · Relief{' '}
                        {studioSurface.printRelief.toFixed(2)}
                        {isBaking3D ? ' · Baking textures…' : ''}
                      </div>
                    </>
                  )}

                  <label className="flex items-start gap-2.5 text-xs cursor-pointer pt-2 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
                    <input
                      type="checkbox"
                      checked={include3DInserts}
                      onChange={(e) => setInclude3DInserts(e.target.checked)}
                      className="mt-0.5 rounded border-[#c4b8a1]/42 dark:border-[#383e48] accent-[#5d4d38] dark:accent-[#c99a5b]"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-[#252019] dark:text-white">
                        Include Compartment &amp; Foam Inserts
                      </div>
                      <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] font-mono">
                        {insertSummaryText}
                        {format === 'glb' && glbAnimMode !== 'none' ? ' · animated with tray/drawer' : ''}
                      </div>
                    </div>
                  </label>
                </div>

                {/* Blender Animation (GLB only) */}
                {format === 'glb' && (
                  <div className="p-3 rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44] bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 space-y-2">
                    <span className="text-xs font-semibold text-[#332d24] dark:text-white block">
                      Blender Fold / Unfold Animation
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'Static Pose' },
                          { id: 'unfold-fold', label: 'Unfold → Fold Loop' },
                          { id: 'fold', label: 'Fold (0→100%)' },
                          { id: 'unfold', label: 'Unfold (100→0%)' },
                        ] as Array<{ id: GlbAnimationMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setGlbAnimMode(opt.id)}
                          className={`px-2 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer transition-colors ${
                            glbAnimMode === opt.id
                              ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-white border-[#453929] dark:border-[#b5894f]'
                              : 'bg-[#efe9dc] dark:bg-[#23272e] text-[#4d453a] dark:text-[#f2f0ec] border-[#c4b8a1]/38 dark:border-[#343a44] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {glbAnimMode !== 'none' && (
                      <label className="block pt-1">
                        <div className="flex items-center justify-between text-[11px] text-[#4d453a] dark:text-[#f2f0ec] mb-1">
                          <span>Duration (24 fps timeline)</span>
                          <span className="font-mono font-semibold text-[#252019] dark:text-white">
                            {glbAnimDuration.toFixed(1)}s ({Math.round(glbAnimDuration * 24)} frames)
                          </span>
                        </div>
                        <input
                          type="range"
                          min={2}
                          max={10}
                          step={0.5}
                          value={glbAnimDuration}
                          onChange={(e) => setGlbAnimDuration(parseFloat(e.target.value))}
                          className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
                        />
                      </label>
                    )}
                  </div>
                )}

                {/* Fold & Assembly State (used for Static Pose / OBJ) */}
                {(format !== 'glb' || glbAnimMode === 'none') && (
                  <div>
                    <span className="text-xs font-semibold text-[#332d24] dark:text-white block mb-2">
                      Fold &amp; Assembly State
                    </span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {(
                        [
                          { id: '100', label: '100% Assembled', desc: 'Closed production box ready for rendering' },
                          {
                            id: 'current',
                            label: `Current 3D Sim (${Math.round(currentSimProgress)}%)`,
                            desc: 'Matches active slider position in 3D Assembly',
                          },
                          { id: '72', label: '72% Flaps Tucked', desc: 'Glue flaps seated, lid hovering / open' },
                          { id: '48', label: '48% Walls 90°', desc: 'Side walls folded upright before flap tuck' },
                          { id: '0', label: '0% Flat Sheet', desc: 'Unfolded milled board blanks with thickness' },
                        ] as Array<{ id: FoldPreset; label: string; desc: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFoldPreset(opt.id)}
                          className={`px-3 py-2 text-left rounded-lg border flex items-center justify-between transition-colors cursor-pointer ${
                            foldPreset === opt.id
                              ? 'bg-[#efe9dc] dark:bg-[#23272e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                              : 'bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border-[#c4b8a1]/38 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                          }`}
                        >
                          <span className="text-xs font-semibold font-mono">{opt.label}</span>
                          <span className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] ml-2 truncate">{opt.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Export Scale */}
                <div>
                  <span className="text-xs font-semibold text-[#332d24] dark:text-white block mb-2">
                    Export Scale
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44]">
                    <button
                      type="button"
                      onClick={() => setScaleMode('millimeters')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                        scaleMode === 'millimeters'
                          ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs font-semibold'
                          : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                      }`}
                    >
                      1:1 (mm)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScaleMode('meters')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                        scaleMode === 'meters'
                          ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs font-semibold'
                          : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                      }`}
                    >
                      1:1000 (m)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScaleMode('custom')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                        scaleMode === 'custom'
                          ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs font-semibold'
                          : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                  {scaleMode === 'custom' && (
                    <div className="mt-2 flex items-center gap-2">
                      <label className="flex-1 flex items-center gap-2 text-xs text-[#4d453a] dark:text-[#f2f0ec]">
                        <span>Factor (×)</span>
                        <input
                          type="number"
                          min={0.0001}
                          max={1000}
                          step={0.01}
                          value={customScaleFactor}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!Number.isNaN(v) && v > 0) setCustomScaleFactor(Math.min(1000, v));
                          }}
                          className="w-full h-8 px-2.5 text-xs font-mono tabular-nums text-[#252019] dark:text-white bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1] dark:border-[#3d4450] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b]"
                        />
                      </label>
                      <span className="text-[11px] font-mono font-semibold text-[#5d4d38] dark:text-[#f0c78c] shrink-0">
                        {formatModel3DScaleSummary(scaleMode, customScaleFactor).ratioLabel}
                      </span>
                    </div>
                  )}
                  <p className="mt-2 text-[11px] text-[#4d453a] dark:text-[#f2f0ec] bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 border border-[#c4b8a1]/38 dark:border-[#343a44] rounded-lg p-2.5 leading-relaxed">
                    <span className="font-mono font-semibold text-[#252019] dark:text-white">
                      {formatModel3DScaleSummary(scaleMode, customScaleFactor).detailLabel}
                    </span>
                    .{' '}
                    {format === 'glb'
                      ? 'Embedded photos, Principled BSDF sheen/clearcoat/normal maps, window film, and fold animation keyframes are included.'
                      : 'Grouped components and UV coordinates are preserved automatically.'}
                  </p>
                </div>
              </>
            ) : (
              <>
                {(format === 'pdf' || format === 'svg') && (
                  <div className="p-3 rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44] bg-[#f4efe4]/88 dark:bg-[#1f2329]/90 space-y-2.5">
                    <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeWrapArtwork}
                        onChange={(e) => setIncludeWrapArtwork(e.target.checked)}
                        className="mt-0.5 rounded border-[#c4b8a1]/42 dark:border-[#383e48] accent-[#5d4d38] dark:accent-[#c99a5b]"
                      />
                      <div>
                        <div className="font-semibold text-[#252019] dark:text-white">
                          Include Wrap Print Artwork
                        </div>
                        <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
                          Exports wrap stock color, color bands, vector text, &amp; logos clipped cleanly inside the wrap cut for vendor printing.
                        </div>
                      </div>
                    </label>

                    {format === 'pdf' && (
                      <>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
                          <span className="font-semibold text-[#332d24] dark:text-white">Box Label Styling</span>
                          <span className="font-mono text-[11px] text-[#4e402e] dark:text-[#f5f2ec] tabular-nums">
                            {Math.round(pdfLabelScale * 100)}% size · {Math.round(pdfLabelOpacity * 100)}% opacity
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-[11px]">
                          <label className="block">
                            <span className="text-[#4d453a] dark:text-[#f2f0ec] block mb-1">Label Scale</span>
                            <input
                              type="range"
                              min={1.0}
                              max={2.4}
                              step={0.05}
                              value={pdfLabelScale}
                              onChange={(e) => setPdfLabelScale(parseFloat(e.target.value))}
                              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[#4d453a] dark:text-[#f2f0ec] block mb-1">Label Opacity</span>
                            <input
                              type="range"
                              min={0.2}
                              max={1.0}
                              step={0.05}
                              value={pdfLabelOpacity}
                              onChange={(e) => setPdfLabelOpacity(parseFloat(e.target.value))}
                              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
                            />
                          </label>
                        </div>
                        <p className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
                          All cut, crease, V-groove, wrap, bleed, and dimension colors are preserved as editable PDF vector paths &amp; OCG layers.
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* Output Purpose */}
                <div>
                  <span className="text-xs font-semibold text-[#332d24] dark:text-white block mb-2">Drawing Scope</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/38 dark:border-[#343a44]">
                    <button
                      type="button"
                      onClick={() => setDrawingMode('technical')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                        drawingMode === 'technical'
                          ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs'
                          : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                      }`}
                    >
                      Technical Drawing Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawingMode('cutting')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer ${
                        drawingMode === 'cutting'
                          ? 'bg-[#efe9dc] dark:bg-[#23272e] text-[#252019] dark:text-white shadow-xs'
                          : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                      }`}
                    >
                      Clean Cutting Plotter
                    </button>
                  </div>
                </div>

                {/* Layer Inclusion (Low Priority Collapsible + Pin) */}
                <CollapsiblePanel
                  panelId="export.layers"
                  title="CAD Layers"
                  priority="low"
                  variant="card"
                  summary={`${effectiveLayers.size}/${ALL_LAYERS.length} active`}
                >
                  <div className="space-y-1.5">
                    {ALL_LAYERS.map((layer) => {
                      const disabled =
                        drawingMode === 'cutting' &&
                        (layer.id === 'DIMENSIONS' ||
                          layer.id === 'TITLE_BLOCK' ||
                          layer.id === 'BLEED');
                      const checked = !disabled && selectedLayers.has(layer.id);
                      return (
                        <label
                          key={layer.id}
                          className={`flex items-start gap-2.5 text-xs ${
                            disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleLayer(layer.id)}
                            className="mt-0.5 rounded border-[#c4b8a1]/42 dark:border-[#383e48] accent-[#5d4d38] dark:accent-[#c99a5b]"
                          />
                          <div>
                            <div className="font-mono font-medium text-[#252019] dark:text-white">{layer.label}</div>
                            <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">{layer.desc}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </CollapsiblePanel>
              </>
            )}
          </div>

          {/* Right: File Inspection Preview */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#332d24] dark:text-white">Output Inspection</span>
              <span className="font-mono text-[11px] text-[#6b6152] dark:text-[#d8d4cc] tabular-nums">
                {inspectionMeta}
              </span>
            </div>
            <pre className="flex-1 min-h-[240px] max-h-[380px] p-3 bg-[#13221c] text-[#cde8d2] font-mono text-[11px] leading-relaxed rounded-lg border border-[#c4b8a1]/30 dark:border-[#323842] overflow-auto">
              {previewText.slice(0, 3500)}
              {previewText.length > 3500 ? '\n... (truncated preview)' : ''}
            </pre>
            <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
              <div className="flex-1 min-w-0 flex items-center bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1]/50 dark:border-[#3f4550] focus-within:border-[#5d4d38] dark:focus-within:border-[#c99a5b] rounded-md overflow-hidden">
                <input
                  type="text"
                  value={customFileBase}
                  onChange={(e) => {
                    setHasCustomFileBase(true);
                    setCustomFileBase(e.target.value);
                  }}
                  placeholder={defaultFileBase}
                  aria-label="Export file name"
                  className="flex-1 min-w-0 h-7 px-2 text-[11px] font-mono text-[#252019] dark:text-white bg-transparent focus:outline-none"
                />
                <span className="px-2 h-7 inline-flex items-center text-[10px] font-mono font-semibold uppercase text-[#544c40] dark:text-[#f0ede6] bg-[#e5dccb] dark:bg-[#2d333d] border-l border-[#c4b8a1]/45 dark:border-[#3a404a] shrink-0">
                  .{format}
                </span>
              </div>
              {hasCustomFileBase && (
                <button
                  type="button"
                  onClick={() => {
                    setHasCustomFileBase(false);
                    setCustomFileBase(defaultFileBase);
                  }}
                  className="text-[11px] font-medium text-[#5d4d38] dark:text-[#f0c78c] hover:underline cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[#383127] dark:text-white hover:text-[#252019] dark:hover:text-white font-sans font-medium cursor-pointer shrink-0 ml-1"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#4e402e] dark:text-[#f5f2ec]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copied
                    ? 'Copied'
                    : format === 'glb'
                      ? 'Copy Manifest'
                      : format === 'pdf'
                        ? 'Copy Stream'
                        : 'Copy Raw'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#c4b8a1]/38 dark:border-[#343a44] bg-[#efe9dc]/90 dark:bg-[#23272e]/92 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#383127] dark:text-white bg-[#f4efe4]/90 dark:bg-[#1f2329]/92 border border-[#c4b8a1]/42 dark:border-[#383e48] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] rounded-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={format === 'glb' && isBaking3D}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#5d4d38] dark:bg-[#8a6534] hover:bg-[#493c2b] dark:hover:bg-[#9f753e] disabled:opacity-60 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {format === 'glb' && isBaking3D
                ? 'Baking PBR Textures…'
                : `Download ${format.toUpperCase()}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
