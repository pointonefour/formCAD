import { useEffect, useMemo, useState } from 'react';
import { Download, X, Copy, Check } from 'lucide-react';
import { BoxParams, GeneratedDieline, LayerName, WrapDesignMap } from '../types/dieline';
import { exportToDxf } from '../engine/dxfExporter';
import { exportToSvg } from '../engine/svgExporter';
import { exportToPdf, PdfDecodedImage } from '../engine/pdfExporter';
import { exportToGlb, exportToObj, Model3DScale } from '../engine/model3dExporter';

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
}

const ALL_LAYERS: Array<{ id: LayerName; label: string; desc: string }> = [
  { id: 'CUT', label: 'CUT (Red)', desc: 'Through-cut board perimeter & magnet/notch cutouts' },
  { id: 'CREASE', label: 'CREASE (Blue)', desc: 'Thickness-compensated fold & score axes' },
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
  const [scaleMode, setScaleMode] = useState<Model3DScale>('meters');
  const [selectedLayers, setSelectedLayers] = useState<Set<LayerName>>(
    () =>
      new Set<LayerName>([
        'CUT',
        'CREASE',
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

  const targetFold = useMemo(() => {
    if (foldPreset === 'current') return Math.max(0, Math.min(100, currentSimProgress));
    return Number(foldPreset);
  }, [foldPreset, currentSimProgress]);

  const effectiveLayers = useMemo(() => {
    if (drawingMode === 'cutting') {
      const cutOnly = new Set<LayerName>();
      if (selectedLayers.has('CUT')) cutOnly.add('CUT');
      if (selectedLayers.has('CREASE')) cutOnly.add('CREASE');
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

  const glbResult = useMemo(() => {
    if (!isOpen || format !== 'glb') return null;
    return exportToGlb(params, targetFold, scaleMode);
  }, [isOpen, format, params, targetFold, scaleMode]);

  const objResult = useMemo(() => {
    if (!isOpen || format !== 'obj') return null;
    return exportToObj(params, targetFold, scaleMode);
  }, [isOpen, format, params, targetFold, scaleMode]);

  if (!isOpen) return null;

  const toggleLayer = (id: LayerName) => {
    setSelectedLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const fileSlug =
    params.partNumber
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-|-$/g, '') || 'rigid-box-dieline';
  const compartmentSlug = selectedSingleCompartmentSheet
    ? selectedSingleCompartmentSheet.name
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-|-$/g, '') || 'compartment-body'
    : compartmentSheets && compartmentSheets.length > 1
      ? 'all-compartments-separated'
      : 'compartment-insert';
  const targetSuffix = exportTarget === 'compartment' ? compartmentSlug : params.style;
  const fileName = `${fileSlug}-${targetSuffix}-${
    is3D ? `fold${Math.round(targetFold)}` : drawingMode
  }.${format}`;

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
        ? `${glbResult.objectCount} objects · ${glbResult.triangleCount} tris · ${kbSize} KB`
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
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-md w-full max-w-3xl shadow-xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="export-modal-title" className="text-base font-bold text-slate-900">
              Export Production CAD &amp; 3D Model
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {is3D
                ? `Folded 3D assembly (${Math.round(targetFold)}% folded) · ${
                    scaleMode === 'meters' ? '1:1 Real Meters for Blender' : '1 unit = 1 mm'
                  }`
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
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded cursor-pointer"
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
                <span className="text-xs font-semibold text-slate-800 block mb-1.5">
                  2D CAD Source Sheet
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setExportTarget('box')}
                    className={`py-1.5 px-2 text-xs font-medium rounded-sm cursor-pointer ${
                      exportTarget === 'box'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Outer Box &amp; Wrap
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportTarget('compartment')}
                    className={`py-1.5 px-2 text-xs font-medium rounded-sm cursor-pointer ${
                      exportTarget === 'compartment'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {compartmentLabel}
                  </button>
                </div>

                {exportTarget === 'compartment' &&
                  compartmentSheets &&
                  compartmentSheets.length > 1 && (
                    <div className="mt-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-700 block">
                        Compartment Sheet Scope
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCompartmentSheetId('all')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-sm border transition-colors cursor-pointer ${
                            selectedCompartmentSheetId === 'all'
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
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
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-sm border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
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
              <span className="text-xs font-semibold text-slate-800 block">
                2D CAD &amp; Print Formats
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('pdf')}
                  className={`p-2.5 text-left rounded border transition-colors cursor-pointer ${
                    format === 'pdf'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">PDF 1:1</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Pure vector &amp; layers
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('dxf')}
                  className={`p-2.5 text-left rounded border transition-colors cursor-pointer ${
                    format === 'dxf'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">DXF R12</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Kongsberg, Zund, CAD
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('svg')}
                  className={`p-2.5 text-left rounded border transition-colors cursor-pointer ${
                    format === 'svg'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">SVG 1:1</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Illustrator &amp; Laser
                  </div>
                </button>
              </div>

              <span className="text-xs font-semibold text-slate-800 block pt-1">
                3D Folded Model (Blender)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('glb')}
                  className={`p-2.5 text-left rounded border transition-colors cursor-pointer ${
                    format === 'glb'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">GLB (Blender 3D)</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Grouped parts &amp; PBR board
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('obj')}
                  className={`p-2.5 text-left rounded border transition-colors cursor-pointer ${
                    format === 'obj'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">OBJ (Wavefront)</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Plain-text 3D mesh
                  </div>
                </button>
              </div>
            </div>

            {is3D ? (
              <>
                {/* Fold & Assembly State */}
                <div>
                  <span className="text-xs font-semibold text-slate-800 block mb-2">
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
                        className={`px-3 py-2 text-left rounded border flex items-center justify-between transition-colors cursor-pointer ${
                          foldPreset === opt.id
                            ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-xs font-semibold font-mono">{opt.label}</span>
                        <span className="text-[11px] text-slate-500 ml-2 truncate">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Blender Import Scale */}
                <div>
                  <span className="text-xs font-semibold text-slate-800 block mb-2">
                    Blender Import Scale
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setScaleMode('meters')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-sm cursor-pointer ${
                        scaleMode === 'meters'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Meters (1:1 Real Scale)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScaleMode('millimeters')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-sm cursor-pointer ${
                        scaleMode === 'millimeters'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Millimeters (1 unit = 1 mm)
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded p-2.5 leading-relaxed">
                    In Blender, open{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {format === 'glb'
                        ? 'File → Import → glTF 2.0 (.glb/.gltf)'
                        : 'File → Import → Wavefront (.obj)'}
                    </span>
                    . Grouped components (tray, lid, neck, glue flaps) and flat-shaded cardboard faces are preserved automatically.
                  </p>
                </div>
              </>
            ) : (
              <>
                {(format === 'pdf' || format === 'svg') && (
                  <div className="p-3 rounded border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeWrapArtwork}
                        onChange={(e) => setIncludeWrapArtwork(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <div>
                        <div className="font-semibold text-slate-900">
                          Include Wrap Print Artwork
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Exports wrap stock color, color bands, vector text, &amp; logos clipped cleanly inside the wrap cut for vendor printing.
                        </div>
                      </div>
                    </label>

                    {format === 'pdf' && (
                      <>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200">
                          <span className="font-semibold text-slate-800">Box Label Styling</span>
                          <span className="font-mono text-[11px] text-blue-700 tabular-nums">
                            {Math.round(pdfLabelScale * 100)}% size · {Math.round(pdfLabelOpacity * 100)}% opacity
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-[11px]">
                          <label className="block">
                            <span className="text-slate-600 block mb-1">Label Scale</span>
                            <input
                              type="range"
                              min={1.0}
                              max={2.4}
                              step={0.05}
                              value={pdfLabelScale}
                              onChange={(e) => setPdfLabelScale(parseFloat(e.target.value))}
                              className="w-full accent-blue-600 cursor-pointer"
                            />
                          </label>
                          <label className="block">
                            <span className="text-slate-600 block mb-1">Label Opacity</span>
                            <input
                              type="range"
                              min={0.2}
                              max={1.0}
                              step={0.05}
                              value={pdfLabelOpacity}
                              onChange={(e) => setPdfLabelOpacity(parseFloat(e.target.value))}
                              className="w-full accent-blue-600 cursor-pointer"
                            />
                          </label>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          All cut, crease, V-groove, wrap, bleed, and dimension colors are preserved as editable PDF vector paths &amp; OCG layers.
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* Output Purpose */}
                <div>
                  <span className="text-xs font-semibold text-slate-800 block mb-2">Drawing Scope</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setDrawingMode('technical')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-sm cursor-pointer ${
                        drawingMode === 'technical'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Technical Drawing Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawingMode('cutting')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-sm cursor-pointer ${
                        drawingMode === 'cutting'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Clean Cutting Plotter
                    </button>
                  </div>
                </div>

                {/* Layer Inclusion */}
                <div>
                  <span className="text-xs font-semibold text-slate-800 block mb-2">CAD Layers</span>
                  <div className="space-y-1.5 border border-slate-200 rounded p-3 bg-slate-50/60">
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
                            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                          />
                          <div>
                            <div className="font-mono font-medium text-slate-900">{layer.label}</div>
                            <div className="text-[11px] text-slate-500">{layer.desc}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right: File Inspection Preview */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-800">Output Inspection</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {inspectionMeta}
              </span>
            </div>
            <pre className="flex-1 min-h-[240px] max-h-[380px] p-3 bg-slate-900 text-slate-200 font-mono text-[11px] leading-relaxed rounded border border-slate-800 overflow-auto">
              {previewText.slice(0, 3500)}
              {previewText.length > 3500 ? '\n... (truncated preview)' : ''}
            </pre>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span className="truncate">{fileName}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-sans font-medium cursor-pointer shrink-0 ml-2"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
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
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download {format.toUpperCase()}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
