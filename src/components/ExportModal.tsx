import { useMemo, useState } from 'react';
import { Download, X, Copy, Check } from 'lucide-react';
import { BoxParams, GeneratedDieline, LayerName } from '../types/dieline';
import { exportToDxf } from '../engine/dxfExporter';
import { exportToSvg } from '../engine/svgExporter';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  dieline: GeneratedDieline;
  params: BoxParams;
}

type ExportFormat = 'dxf' | 'svg';
type DrawingMode = 'technical' | 'cutting';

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

export function ExportModal({ isOpen, onClose, dieline, params }: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('dxf');
  const [drawingMode, setDrawingMode] = useState<DrawingMode>('technical');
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

  const exportResult = useMemo(() => {
    const opts = {
      includedLayers: effectiveLayers,
      unit: params.unit,
      includeTitleBlock: drawingMode === 'technical' && effectiveLayers.has('TITLE_BLOCK'),
    };
    return format === 'dxf' ? exportToDxf(dieline, opts) : exportToSvg(dieline, opts);
  }, [dieline, effectiveLayers, format, drawingMode, params.unit]);

  if (!isOpen) return null;

  const toggleLayer = (id: LayerName) => {
    setSelectedLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const fileSlug = params.partNumber
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-|-$/g, '') || 'rigid-box-dieline';
  const fileName = `${fileSlug}-${params.style}-${drawingMode}.${format}`;

  const handleDownload = () => {
    const mime = format === 'svg' ? 'image/svg+xml;charset=utf-8' : 'application/dxf;charset=utf-8';
    const blob = new Blob([exportResult.content], { type: mime });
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
      await navigator.clipboard.writeText(exportResult.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some contexts; ignore silently
    }
  };

  const byteSize = new Blob([exportResult.content]).size;
  const kbSize = (byteSize / 1024).toFixed(1);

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
              Export Production CAD File
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              1:1 physical scale ({params.unit === 'mm' ? 'Millimeters' : 'Inches'}) · Layered vector output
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
            {/* File Format */}
            <div>
              <span className="text-xs font-semibold text-slate-800 block mb-2">File Format</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('dxf')}
                  className={`p-3 text-left rounded border transition-colors cursor-pointer ${
                    format === 'dxf'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">DXF (AutoCAD R12)</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    For Kongsberg, Zund, AutoCAD, Rhino &amp; ArtiosCAD
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('svg')}
                  className={`p-3 text-left rounded border transition-colors cursor-pointer ${
                    format === 'svg'
                      ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">SVG (1:1 Vector)</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    For Illustrator, Inkscape, CorelDRAW &amp; Laser
                  </div>
                </button>
              </div>
            </div>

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
                    (layer.id === 'DIMENSIONS' || layer.id === 'TITLE_BLOCK' || layer.id === 'BLEED');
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
          </div>

          {/* Right: File Inspection Preview */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-800">Output Inspection</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {exportResult.entityCount} entities · {kbSize} KB
              </span>
            </div>
            <pre className="flex-1 min-h-[240px] max-h-[340px] p-3 bg-slate-900 text-slate-200 font-mono text-[11px] leading-relaxed rounded border border-slate-800 overflow-auto">
              {exportResult.content.slice(0, 3500)}
              {exportResult.content.length > 3500 ? '\n... (truncated preview)' : ''}
            </pre>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span className="truncate">{fileName}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-sans font-medium cursor-pointer shrink-0 ml-2"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Raw'}</span>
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
