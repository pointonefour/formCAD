import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, X } from 'lucide-react';
import {
  BoxParams,
  CompartmentMeshState,
  CompartmentMode,
  DrawerCompartmentConfig,
  FoamDesignState,
  GeneratedDieline,
  LayerName,
  PaperCompartmentBody,
  Unit,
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
  resolveModel3DUnitScale,
} from '../engine/model3dExporter';
import { formatDim } from '../engine/presets';
import { sanitizeFileBaseName } from '../engine/projectFile';
import { loadInitialStudioSettings } from './StudioSceneControls';
import { CompartmentExportSheet, ExportFormat } from './ExportModal';
import { useAppSettings } from '../utils/appSettings';
import { saveBlobWithLocation } from '../utils/fileLocationManager';

export type ExportPresetId = 'print' | 'cutter' | 'cad' | '3d';

interface ExportDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  dieline: GeneratedDieline;
  params: BoxParams;
  initialPreset?: ExportPresetId;
  currentSimProgress?: number;
  wrapDesigns?: WrapDesignMap;
  compartmentDieline?: GeneratedDieline;
  compartmentSheets?: CompartmentExportSheet[];
  compartmentLabel?: string;
  initialTarget?: 'box' | 'compartment';
  compartmentMode?: CompartmentMode;
  paperBodies?: PaperCompartmentBody[];
  paperMesh?: CompartmentMeshState;
  foamState?: FoamDesignState;
  drawerCompartments?: DrawerCompartmentConfig[];
}

const ALL_LAYERS: LayerName[] = [
  'CUT',
  'CREASE',
  'FOLD',
  'V_GROOVE',
  'WRAP_CUT',
  'ADVERT_ZONE',
  'BLEED',
  'DIMENSIONS',
  'TITLE_BLOCK',
];

const CUTTER_LAYERS: LayerName[] = ['CUT', 'CREASE', 'FOLD', 'V_GROOVE', 'WRAP_CUT'];

const PRESET_DEFS: Array<{
  id: Exclude<ExportPresetId, '3d'>;
  title: string;
  meta: string;
  format: ExportFormat;
  bleedMm: number;
  drawingMode: 'technical' | 'cutting';
  layers: LayerName[];
}> = [
  {
    id: 'print',
    title: 'Print shop',
    meta: 'PDF · mm · Scale 1:1 · 3 mm bleed',
    format: 'pdf',
    bleedMm: 3,
    drawingMode: 'technical',
    layers: ALL_LAYERS,
  },
  {
    id: 'cutter',
    title: 'Cutter',
    meta: 'SVG · mm · Scale 1:1 · 0 mm bleed',
    format: 'svg',
    bleedMm: 0,
    drawingMode: 'cutting',
    layers: CUTTER_LAYERS,
  },
  {
    id: 'cad',
    title: 'CAD handoff',
    meta: 'DXF · mm · Scale 1:1 · all layers',
    format: 'dxf',
    bleedMm: 0,
    drawingMode: 'technical',
    layers: ALL_LAYERS,
  },
];

function buildDefaultBaseName(
  params: BoxParams,
  target: 'box' | 'compartment',
  includeDims = false
): string {
  const base = sanitizeFileBaseName(params.partName, 'Untitled Box');
  const dimsSuffix = includeDims
    ? `-${Math.round(params.length)}x${Math.round(params.width)}x${Math.round(params.height)}${params.unit}`
    : '';
  return target === 'compartment' ? `${base}${dimsSuffix} - Insert` : `${base}${dimsSuffix}`;
}

function formatExportFileName(baseName: string, format: ExportFormat, fallbackBase: string): string {
  const safe = sanitizeFileBaseName(baseName, fallbackBase);
  return `${safe}.${format}`;
}

async function triggerDownload(
  content: BlobPart,
  fileName: string,
  mime: string,
  prefix: string
): Promise<{ fileName: string; method: 'folder' | 'download'; folderName?: string }> {
  const blob = new Blob([content], { type: mime });
  return saveBlobWithLocation(blob, fileName, prefix);
}

export function ExportDrawer({
  isOpen,
  onClose,
  dieline,
  params,
  initialPreset = 'print',
  currentSimProgress = 100,
  wrapDesigns,
  compartmentDieline,
  compartmentSheets,
  compartmentLabel = 'Insert Dieline',
  initialTarget = 'box',
  compartmentMode = 'paper',
  paperBodies,
  paperMesh,
  foamState,
  drawerCompartments,
}: ExportDrawerProps) {
  const { settings } = useAppSettings();
  const [preset, setPreset] = useState<ExportPresetId>(initialPreset);
  const [format, setFormat] = useState<ExportFormat>(
    initialPreset === 'cutter' ? 'svg' : initialPreset === 'cad' ? 'dxf' : initialPreset === '3d' ? 'glb' : 'pdf'
  );
  const [exportUnit, setExportUnit] = useState<Unit>('mm');
  const [bleedMm, setBleedMm] = useState<number>(initialPreset === 'print' ? 3 : 0);
  const [drawingMode, setDrawingMode] = useState<'technical' | 'cutting'>(
    initialPreset === 'cutter' ? 'cutting' : 'technical'
  );
  const [exportTarget, setExportTarget] = useState<'box' | 'compartment'>(initialTarget);
  const [layers, setLayers] = useState<Set<LayerName>>(
    () => new Set(initialPreset === 'cutter' ? CUTTER_LAYERS : ALL_LAYERS)
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [includeWrapArtwork, setIncludeWrapArtwork] = useState(true);
  const [include3DInserts, setInclude3DInserts] = useState(true);
  const [scaleMode, setScaleMode] = useState<Model3DScale>('millimeters');
  const [customScaleFactor, setCustomScaleFactor] = useState<number>(0.1);
  const [glbAnimMode, setGlbAnimMode] = useState<GlbAnimationMode>('none');
  const [isDownloading, setIsDownloading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [customFileBase, setCustomFileBase] = useState<string>(() =>
    buildDefaultBaseName(params, initialTarget, settings.exportNamingIncludeDims)
  );
  const [hasCustomFileBase, setHasCustomFileBase] = useState(false);
  const [decodedImages, setDecodedImages] = useState<Map<string, PdfDecodedImage>>(() => new Map());

  useEffect(() => {
    if (!isOpen) return;
    setExportTarget(initialTarget);
    setCustomFileBase(
      buildDefaultBaseName(params, initialTarget, settings.exportNamingIncludeDims)
    );
    setHasCustomFileBase(false);
    setStatusMessage(null);
    if (initialPreset === '3d') {
      setPreset('3d');
      setFormat('glb');
      setCustomizeOpen(true);
    } else {
      const def = PRESET_DEFS.find((p) => p.id === initialPreset) ?? PRESET_DEFS[0];
      setPreset(def.id);
      setFormat(def.format);
      setExportUnit('mm');
      setBleedMm(def.bleedMm);
      setDrawingMode(def.drawingMode);
      setLayers(new Set(def.layers));
    }
  }, [isOpen, initialPreset, initialTarget, params]);

  // Escape closes drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Decode wrap images for PDF output when needed
  useEffect(() => {
    if (!isOpen || !wrapDesigns || format !== 'pdf') return;
    const urls = new Set<string>();
    for (const surface of Object.values(wrapDesigns)) {
      for (const el of surface.elements) {
        if (el.kind === 'image' && el.imageDataUrl) urls.add(el.imageDataUrl);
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
              const scale = Math.min(1, 900 / Math.max(1, img.naturalWidth, img.naturalHeight));
              const w = Math.max(1, Math.round(img.naturalWidth * scale));
              const h = Math.max(1, Math.round(img.naturalHeight * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (!ctx) return resolve(null);
              ctx.drawImage(img, 0, 0, w, h);
              const px = ctx.getImageData(0, 0, w, h).data;
              const rgbBytes = new Uint8Array(w * h * 3);
              const alphaBytes = new Uint8Array(w * h);
              let hasAlpha = false;
              for (let i = 0, j = 0; i < w * h; i++, j += 4) {
                rgbBytes[i * 3] = px[j];
                rgbBytes[i * 3 + 1] = px[j + 1];
                rgbBytes[i * 3 + 2] = px[j + 2];
                alphaBytes[i] = px[j + 3];
                if (px[j + 3] < 255) hasAlpha = true;
              }
              resolve([url, { width: w, height: h, rgbBytes, alphaBytes: hasAlpha ? alphaBytes : undefined }]);
            };
            img.onerror = () => resolve(null);
            img.src = url;
          })
      )
    ).then((entries) => {
      if (cancelled) return;
      const map = new Map<string, PdfDecodedImage>();
      for (const e of entries) if (e) map.set(e[0], e[1]);
      setDecodedImages(map);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, wrapDesigns, format]);

  const effectiveParams = useMemo<BoxParams>(
    () => ({ ...params, unit: exportUnit, bleed: bleedMm }),
    [params, exportUnit, bleedMm]
  );

  const activeDieline =
    exportTarget === 'compartment' && compartmentDieline ? compartmentDieline : dieline;

  const defaultBaseName = useMemo(
    () => buildDefaultBaseName(params, exportTarget, settings.exportNamingIncludeDims),
    [params, exportTarget, settings.exportNamingIncludeDims]
  );

  useEffect(() => {
    if (!hasCustomFileBase) {
      setCustomFileBase(defaultBaseName);
    }
  }, [defaultBaseName, hasCustomFileBase]);

  const outputFileName = useMemo(
    () => formatExportFileName(customFileBase, format, defaultBaseName),
    [customFileBase, format, defaultBaseName]
  );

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

  const applyPreset = (id: Exclude<ExportPresetId, '3d'>) => {
    const def = PRESET_DEFS.find((p) => p.id === id);
    if (!def) return;
    setPreset(def.id);
    setFormat(def.format);
    setExportUnit('mm');
    setBleedMm(def.bleedMm);
    setDrawingMode(def.drawingMode);
    setLayers(new Set(def.layers));
    setStatusMessage(null);
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    setStatusMessage(null);
    try {
      const includeTitleBlock = drawingMode === 'technical' && layers.has('TITLE_BLOCK');
      let savedResult: { fileName: string; method: 'folder' | 'download'; folderName?: string };
      if (format === 'svg') {
        const res = exportToSvg(activeDieline, {
          includedLayers: layers,
          unit: exportUnit,
          includeTitleBlock,
          wrapDesigns: includeWrapArtwork && exportTarget === 'box' ? wrapDesigns : undefined,
          includeWrapArtwork: includeWrapArtwork && exportTarget === 'box',
        });
        savedResult = await triggerDownload(
          res.content,
          outputFileName,
          'image/svg+xml;charset=utf-8',
          settings.fileNamePrefix
        );
      } else if (format === 'dxf') {
        const res = exportToDxf(activeDieline, {
          includedLayers: layers,
          unit: exportUnit,
          includeTitleBlock,
        });
        savedResult = await triggerDownload(
          res.content,
          outputFileName,
          'application/dxf;charset=utf-8',
          settings.fileNamePrefix
        );
      } else if (format === 'pdf') {
        const res = exportToPdf(activeDieline, {
          includedLayers: layers,
          unit: exportUnit,
          includeTitleBlock,
          wrapDesigns: includeWrapArtwork && exportTarget === 'box' ? wrapDesigns : undefined,
          includeWrapArtwork: includeWrapArtwork && exportTarget === 'box',
          decodedImages,
        });
        savedResult = await triggerDownload(
          res.buffer as BlobPart,
          outputFileName,
          'application/pdf',
          settings.fileNamePrefix
        );
      } else if (format === 'glb') {
        const studio = loadInitialStudioSettings();
        const surfaceSettings = {
          paperSheen: studio.paperSheen,
          printGloss: studio.printGloss,
          printRoughness: studio.printRoughness,
          printRelief: studio.printRelief,
          wrapResolution: studio.wrapResolution,
        };
        let prebakedWraps: Map<WrapTargetId, BakedWrapTextures> | undefined;
        let prebakedBoard: BakedBoardTextures | null = null;
        if (includeWrapArtwork && wrapDesigns) {
          prebakedWraps = await bakeWrapTexturesForGlb(
            params,
            wrapDesigns,
            surfaceSettings
          );
          prebakedBoard = await bakeBoardPbrTextures();
        }
        const res = exportToGlb(params, {
          simProgress: currentSimProgress,
          scaleMode,
          customScaleFactor,
          wrapDesigns,
          includeWrapArtwork,
          includeInserts: include3DInserts,
          inserts: insertExportData,
          surfaceSettings,
          prebakedWraps,
          prebakedBoard,
          animationMode: glbAnimMode,
        });
        savedResult = await triggerDownload(
          res.buffer as BlobPart,
          outputFileName,
          'model/gltf-binary',
          settings.fileNamePrefix
        );
      } else {
        const obj = exportToObj(params, {
          simProgress: currentSimProgress,
          scaleMode,
          customScaleFactor,
          wrapDesigns,
          includeWrapArtwork,
          includeInserts: include3DInserts,
          inserts: insertExportData,
        });
        savedResult = await triggerDownload(
          obj.content,
          outputFileName,
          'text/plain;charset=utf-8',
          settings.fileNamePrefix
        );
      }
      setStatusMessage(
        savedResult.method === 'folder' && savedResult.folderName
          ? `Saved ${savedResult.fileName} to "${savedResult.folderName}"`
          : `Downloaded ${savedResult.fileName}`
      );
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? `Export failed: ${err.message}` : 'Export failed. Please try again.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const is3D = format === 'glb' || format === 'obj';
  const sheetW = formatDim(activeDieline.bounds.width, exportUnit, exportUnit === 'in' ? 2 : 1);
  const sheetH = formatDim(activeDieline.bounds.height, exportUnit, exportUnit === 'in' ? 2 : 1);
  const modelScaleInfo = formatModel3DScaleSummary(scaleMode, customScaleFactor);
  const modelUnitFactor = resolveModel3DUnitScale(scaleMode, customScaleFactor);
  const fmtScaledUnit = (mm: number) => {
    const val = mm * modelUnitFactor;
    return val < 1 ? val.toFixed(3) : val < 10 ? val.toFixed(2) : val.toFixed(1);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-[#252019]/28 dark:bg-black/60 backdrop-blur-[1px] fc-backdrop-fade ${
        isOpen ? 'opacity-100 visible pointer-events-auto' : 'opacity-0 invisible pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!isOpen}
      aria-label="Export dieline"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{ transform: isOpen ? 'translateX(0)' : 'translateX(100%)' }}
        className="w-full max-w-[400px] h-full bg-[#faf7f0] dark:bg-[#181a1d] border-l border-[#d6ccb8] dark:border-[#2d3138] text-[#252019] dark:text-white shadow-2xl flex flex-col fc-slide-drawer"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#d6ccb8] dark:border-[#2d3138] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#252019] dark:text-white">Export</h2>
            <p className="text-xs text-[#736858] dark:text-[#d8d4cc] mt-0.5">
              Choose a target to set format, scale, and bleed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export drawer"
            className="p-2 rounded-lg text-[#736858] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-[#f0ece3] hover:bg-[#ebe4d5] dark:hover:bg-[#25292f] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Optional target selector when inserts exist */}
          {compartmentDieline && (
            <div className="grid grid-cols-2 p-0.5 bg-[#ebe4d5] dark:bg-[#25292f] rounded-lg">
              <button
                type="button"
                onClick={() => setExportTarget('box')}
                className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                  exportTarget === 'box'
                    ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                    : 'text-[#544c40] dark:text-[#d8d4cc]'
                }`}
              >
                Outer box
              </button>
              <button
                type="button"
                onClick={() => setExportTarget('compartment')}
                className={`py-2 text-xs font-medium rounded-md cursor-pointer truncate px-2 ${
                  exportTarget === 'compartment'
                    ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                    : 'text-[#544c40] dark:text-[#d8d4cc]'
                }`}
              >
                {compartmentSheets && compartmentSheets.length > 1
                  ? `Inserts (${compartmentSheets.length})`
                  : compartmentLabel}
              </button>
            </div>
          )}

          {/* 3 Production Target Presets */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">Target preset</span>
            <div className="space-y-2">
              {PRESET_DEFS.map((p) => {
                const active = preset === p.id && !is3D;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#5d4d38] dark:border-[#cfa268] bg-[#efe8db] dark:bg-[#23272e]'
                        : 'border-[#d6ccb8] dark:border-[#2d3138] bg-[#faf6ed] dark:bg-[#1f2226] hover:border-[#bdb097] dark:hover:border-[#3c414b]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#252019] dark:text-white">
                        {p.title}
                      </span>
                      <span className="text-xs font-mono uppercase font-medium text-[#544c40] dark:text-[#ece9e2]">
                        {p.format}
                      </span>
                    </div>
                    <div className="text-xs text-[#544c40] dark:text-[#d8d4cc] font-mono tabular-nums mt-1">
                      {p.meta}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pre-download Output Summary + Editable Export File Name */}
          <div className="rounded-xl border border-[#d6ccb8] dark:border-[#2d3138] bg-[#f3eee3] dark:bg-[#131518] p-4 space-y-3 text-xs">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#544c40] dark:text-[#ece9e2]">File name</span>
                {hasCustomFileBase && (
                  <button
                    type="button"
                    onClick={() => {
                      setHasCustomFileBase(false);
                      setCustomFileBase(defaultBaseName);
                    }}
                    className="text-[11px] font-medium text-[#5d4d38] dark:text-[#cfa268] hover:underline cursor-pointer"
                  >
                    Use project name
                  </button>
                )}
              </div>
              <div className="flex items-center bg-[#fdfbf7] dark:bg-[#1f2226] border border-[#cfc4ae] dark:border-[#3c414b] focus-within:border-[#5d4d38] dark:focus-within:border-[#cfa268] focus-within:ring-2 focus-within:ring-[#5d4d38]/15 dark:focus-within:ring-[#cfa268]/20 rounded-lg overflow-hidden">
                <input
                  type="text"
                  value={customFileBase}
                  onChange={(e) => {
                    setHasCustomFileBase(true);
                    setCustomFileBase(e.target.value);
                  }}
                  placeholder={defaultBaseName}
                  aria-label="Export file name"
                  className="flex-1 min-w-0 h-9 px-3 text-xs font-mono font-medium text-[#252019] dark:text-white bg-transparent focus:outline-none"
                />
                <span className="px-2.5 h-9 inline-flex items-center text-[11px] font-mono font-semibold uppercase text-[#544c40] dark:text-[#ece9e2] bg-[#ebe4d5] dark:bg-[#25292f] border-l border-[#d6ccb8] dark:border-[#3c414b] shrink-0">
                  .{format}
                </span>
              </div>
            </label>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#544c40] dark:text-[#d8d4cc]">Scale</span>
              <span
                className={`font-mono font-semibold tabular-nums px-2 py-0.5 rounded-md ${
                  !is3D || modelScaleInfo.isOneToOne
                    ? 'bg-[#e6dfd1] dark:bg-[#25292f] text-[#252019] dark:text-white'
                    : 'bg-[#fef3c7] dark:bg-[#422006] text-[#92400e] dark:text-[#fde68a]'
                }`}
              >
                {is3D ? modelScaleInfo.detailLabel : '1:1 · True physical size'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#544c40] dark:text-[#d8d4cc]">Dimensions</span>
              <span className="font-mono font-medium tabular-nums text-[#252019] dark:text-white text-right">
                {is3D
                  ? modelScaleInfo.isOneToOne
                    ? `${formatDim(params.length, exportUnit, 1)} × ${formatDim(params.width, exportUnit, 1)} × ${formatDim(params.height, exportUnit, 1)} ${exportUnit}`
                    : `${formatDim(params.length, 'mm', 1)} × ${formatDim(params.width, 'mm', 1)} × ${formatDim(params.height, 'mm', 1)} mm → ${fmtScaledUnit(params.length)} × ${fmtScaledUnit(params.width)} × ${fmtScaledUnit(params.height)} units`
                  : `${sheetW} × ${sheetH} ${exportUnit}`}
              </span>
            </div>
            {!is3D && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#544c40] dark:text-[#d8d4cc]">Bleed</span>
                <span className="font-mono font-medium tabular-nums text-[#252019] dark:text-white">
                  {bleedMm.toFixed(1)} mm
                </span>
              </div>
            )}
          </div>

          {/* Progressive Disclosure: Format, Layers & 3D Export */}
          <div className="pt-4 border-t border-[#d6ccb8] dark:border-[#2d3138]">
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              aria-expanded={customizeOpen}
              className="w-full flex items-center justify-between text-xs font-medium text-[#544c40] dark:text-[#ece9e2] hover:text-[#252019] dark:hover:text-[#f0ece3] cursor-pointer"
            >
              <span>Customize format & 3D export</span>
              {customizeOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>

            {customizeOpen && (
              <div className="mt-4 space-y-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">Format</span>
                  <div className="grid grid-cols-5 p-0.5 bg-[#ebe4d5] dark:bg-[#25292f] rounded-lg">
                    {(['pdf', 'svg', 'dxf', 'glb', 'obj'] as ExportFormat[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          setFormat(f);
                          if (f === 'glb' || f === 'obj') setPreset('3d');
                        }}
                        className={`py-1.5 text-xs font-mono uppercase font-medium rounded-md cursor-pointer ${
                          format === f
                            ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                            : 'text-[#544c40] dark:text-[#d8d4cc]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {!is3D ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">Units</span>
                        <div className="grid grid-cols-2 p-0.5 bg-[#ebe4d5] dark:bg-[#25292f] rounded-lg">
                          {(['mm', 'in'] as Unit[]).map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => setExportUnit(u)}
                              className={`py-1.5 text-xs font-mono rounded-md cursor-pointer ${
                                exportUnit === u
                                  ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs'
                                  : 'text-[#544c40] dark:text-[#d8d4cc]'
                              }`}
                            >
                              {u}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">Bleed (mm)</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.5}
                          value={bleedMm}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!Number.isNaN(v)) setBleedMm(Math.max(0, Math.min(10, v)));
                          }}
                          className="h-9 px-3 text-sm font-mono tabular-nums text-[#252019] dark:text-white bg-[#f3eee3] dark:bg-[#1f2226] border border-[#d6ccb8] dark:border-[#3c414b] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#cfa268]"
                        />
                      </label>
                    </div>

                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[#252019] dark:text-white font-medium">Include wrap artwork</span>
                      <input
                        type="checkbox"
                        checked={includeWrapArtwork}
                        onChange={(e) => setIncludeWrapArtwork(e.target.checked)}
                        className="w-4 h-4 accent-[#5d4d38] dark:accent-[#b5894f] cursor-pointer"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">
                        Layers ({layers.size}/{ALL_LAYERS.length})
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ALL_LAYERS.map((l) => {
                          const on = layers.has(l);
                          return (
                            <label
                              key={l}
                              className="flex items-center gap-2 text-xs text-[#544c40] dark:text-[#ece9e2] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() => {
                                  setLayers((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(l)) next.delete(l);
                                    else next.add(l);
                                    return next;
                                  });
                                }}
                                className="w-3.5 h-3.5 accent-[#5d4d38] dark:accent-[#b5894f] cursor-pointer"
                              />
                              <span className="font-mono text-[11px]">{l.replace('_', ' ')}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3.5">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">Export scale</span>
                      <div className="grid grid-cols-3 p-0.5 bg-[#ebe4d5] dark:bg-[#25292f] rounded-lg gap-0.5">
                        {(
                          [
                            { id: 'millimeters' as const, label: '1:1 (mm)' },
                            { id: 'meters' as const, label: '1:1000 (m)' },
                            { id: 'custom' as const, label: 'Custom' },
                          ]
                        ).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setScaleMode(s.id)}
                            className={`py-1.5 px-1 text-[11px] font-medium rounded-md cursor-pointer ${
                              scaleMode === s.id
                                ? 'bg-white dark:bg-[#1f2226] text-[#252019] dark:text-white shadow-xs font-semibold'
                                : 'text-[#544c40] dark:text-[#d8d4cc]'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-[#736858] dark:text-[#d8d4cc] leading-snug">
                        {scaleMode === 'millimeters'
                          ? 'True 1:1 CAD scale — 1 exported unit equals 1 mm.'
                          : scaleMode === 'meters'
                            ? 'Scaled down 1:1000 (0.001× smaller) — 1 exported unit equals 1 meter.'
                            : 'Multiplies every millimeter coordinate by your custom factor below.'}
                      </p>
                      {scaleMode === 'custom' && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <label className="flex-1 flex items-center gap-2">
                            <span className="text-[11px] text-[#544c40] dark:text-[#ece9e2] shrink-0">
                              Factor (×)
                            </span>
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
                              className="w-full h-8 px-2.5 text-xs font-mono tabular-nums text-[#252019] dark:text-white bg-[#f3eee3] dark:bg-[#1f2226] border border-[#d6ccb8] dark:border-[#3c414b] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#cfa268]"
                            />
                          </label>
                          <span className="text-[11px] font-mono font-medium text-[#5d4d38] dark:text-[#cfa268] shrink-0">
                            {modelScaleInfo.ratioLabel}
                          </span>
                        </div>
                      )}
                    </div>

                    {format === 'glb' && (
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-[#544c40] dark:text-[#ece9e2]">Fold animation</span>
                        <select
                          value={glbAnimMode}
                          onChange={(e) => setGlbAnimMode(e.target.value as GlbAnimationMode)}
                          className="h-9 px-3 text-xs font-medium text-[#252019] dark:text-white bg-[#f3eee3] dark:bg-[#1f2226] border border-[#d6ccb8] dark:border-[#3c414b] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#cfa268]"
                        >
                          <option value="none">Stationary</option>
                          <option value="unfold-fold">Unfold & Fold loop</option>
                          <option value="fold">Fold</option>
                          <option value="unfold">Unfold</option>
                        </select>
                      </label>
                    )}

                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[#252019] dark:text-white font-medium">
                        Include wrap artwork & PBR
                      </span>
                      <input
                        type="checkbox"
                        checked={includeWrapArtwork}
                        onChange={(e) => setIncludeWrapArtwork(e.target.checked)}
                        className="w-4 h-4 accent-[#5d4d38] dark:accent-[#b5894f] cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[#252019] dark:text-white font-medium">
                        Include compartment & foam inserts
                      </span>
                      <input
                        type="checkbox"
                        checked={include3DInserts}
                        onChange={(e) => setInclude3DInserts(e.target.checked)}
                        className="w-4 h-4 accent-[#5d4d38] dark:accent-[#b5894f] cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {statusMessage && (
            <p
              role="status"
              className={`text-xs px-3 py-2 rounded-lg ${
                statusMessage.startsWith('Export failed')
                  ? 'bg-[#fef2f2] dark:bg-[#3f1616] text-[#b91c1c] dark:text-[#fca5a5]'
                  : 'bg-[#f0fdf4] dark:bg-[#132f1e] text-[#15803d] dark:text-[#86efac]'
              }`}
            >
              {statusMessage}
            </p>
          )}
        </div>

        {/* Footer Primary Download CTA */}
        <div className="px-6 py-4 border-t border-[#d6ccb8] dark:border-[#2d3138] bg-[#faf6ed] dark:bg-[#131518]">
          <button
            type="button"
            disabled={isDownloading}
            onClick={handleDownload}
            className="w-full h-11 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white dark:text-[#111214] bg-[#5d4d38] dark:bg-[#b5894f] hover:bg-[#493c2b] dark:hover:bg-[#c89b5e] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isDownloading ? 'Preparing file...' : `Download ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
