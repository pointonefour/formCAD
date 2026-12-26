import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { BoxParams, GeneratedDieline } from '../types/dieline';
import { formatDim } from '../engine/presets';
import { CollapsiblePanel } from './ui/CollapsiblePanel';
import { BoxLineDrawingPreview } from './BoxLineDrawingPreview';

interface SpecSheetViewProps {
  dieline: GeneratedDieline;
  params: BoxParams;
  onDeleteProject?: () => void;
}

const MILL_SHEETS = [
  { name: 'Standard Greyboard Sheet (787 × 1092 mm)', w: 787, h: 1092 },
  { name: 'Large Format Board (889 × 1194 mm)', w: 889, h: 1194 },
  { name: 'Euro Mill Sheet (1000 × 1400 mm)', w: 1000, h: 1400 },
];

export function SpecSheetView({ dieline, params, onDeleteProject }: SpecSheetViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const unit = params.unit;
  const comp = dieline.compensationSummary;

  const computeNesting = (sheetW: number, sheetH: number, blankW: number, blankH: number) => {
    const gap = 8; // 8mm die-cut stripping gutter
    const fitNormal =
      Math.floor((sheetW - 20) / (blankW + gap)) * Math.floor((sheetH - 20) / (blankH + gap));
    const fitRotated =
      Math.floor((sheetW - 20) / (blankH + gap)) * Math.floor((sheetH - 20) / (blankW + gap));
    const best = Math.max(fitNormal, fitRotated);
    const yieldPct = ((best * blankW * blankH) / (sheetW * sheetH)) * 100;
    return {
      ups: best,
      orientation: fitRotated > fitNormal ? 'Rotated 90°' : 'Grain Standard',
      yieldPct: Math.min(99.9, yieldPct),
    };
  };

  return (
    <div className="flex-1 pdf-panel border border-[#c4b8a1] dark:border-[#2d3138] rounded-[6px] min-h-0 lg:h-full overflow-y-auto p-6 lg:p-8 pb-24 lg:pb-24">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header block with orthographic line-drawing preview */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-5 border-b border-[#c4b8a1]/38 dark:border-[#2d3138]">
          <div className="flex-1 min-w-0 space-y-3">
            <div>
              <div className="text-xs font-mono text-[#6b6152] dark:text-[#d8d4cc]">
                {params.partNumber} ·{' '}
                {params.style === 'rte'
                  ? params.rteBottomSeal === 'glued'
                    ? 'TOP TUCK + GLUED BOTTOM FOLDING CARTON'
                    : 'REVERSE TUCK END (RTE) FOLDING CARTON'
                  : params.style === 'reft'
                    ? (params.reftLockType ?? 'tabs') === 'cherry'
                      ? 'ROLL-END FRONT TUCK + CHERRY LOCKS (FEFCO 0427)'
                      : 'ROLL-END FRONT TUCK (FEFCO 0427) MAILER'
                    : params.style === 'gable'
                      ? 'FOLDING GABLE CARRY BOX · CRASH-LOCK BASE'
                      : params.style === 'bag'
                        ? 'GUSSETED PAPER BAG CONSTRUCTION'
                        : `${params.style.toUpperCase()} RIGID CONSTRUCTION`}
              </div>
              <h1 className="font-display text-2xl font-bold text-[#252019] dark:text-white mt-1 tracking-tight">
                {params.partName}
              </h1>
              <p className="text-sm text-[#4d453a] dark:text-[#ece9e2] mt-1">{params.materialLabel}</p>
            </div>
            <div className="font-mono text-xs text-[#4d453a] dark:text-[#ece9e2] tabular-nums space-y-1">
              <div>
                INTERNAL CAVITY: {formatDim(params.length, unit, 1)} × {formatDim(params.width, unit, 1)} ×{' '}
                {formatDim(params.height, unit, 1)} {unit}
              </div>
              <div>
                CALIPER T: {formatDim(params.boardThickness, unit, 2)} {unit} · WRAP:{' '}
                {formatDim(params.wrapThickness, unit, 2)} {unit}
              </div>
            </div>
          </div>

          <BoxLineDrawingPreview params={params} />
        </div>

        {/* 01. Material Thickness & Crease Compensation Formulas */}
        <CollapsiblePanel
          panelId="spec.formulas"
          title="01. Material Thickness & Crease Compensation Formulas"
          priority="high"
          variant="card"
          summary={`T=${formatDim(comp.boardThickness, unit, 2)}${unit} · ${comp.method}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-px bg-[#c4b8a1]/25 dark:bg-[#2d3138] border border-[#c4b8a1]/38 dark:border-[#2d3138] rounded-lg overflow-hidden">
            <div className="bg-[#f4efe4]/92 dark:bg-[#1f2226] p-4">
              <div className="text-xs text-[#6b6152] dark:text-[#d8d4cc]">Board Caliper (T)</div>
              <div className="text-xl font-mono font-semibold text-[#252019] dark:text-white tabular-nums mt-1">
                {formatDim(comp.boardThickness, unit, 2)}{' '}
                <span className="text-xs font-normal text-[#6b6152] dark:text-[#d8d4cc]">{unit}</span>
              </div>
              <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-1">
                Outer dim = Inner + 2T
              </div>
            </div>
            <div className="bg-[#f4efe4]/92 dark:bg-[#1f2226] p-4">
              <div className="text-xs text-[#6b6152] dark:text-[#d8d4cc]">
                {params.style === 'rte' ||
                params.style === 'bag' ||
                params.style === 'reft' ||
                params.style === 'gable'
                  ? 'Crease-to-Crease Pitch'
                  : comp.method === 'v-groove'
                    ? 'V-Groove Kerf Width'
                    : 'Double-Crease Gap'}
              </div>
              <div className="text-xl font-mono font-semibold text-[#4e402e] dark:text-[#cfa268] tabular-nums mt-1">
                {formatDim(
                  params.style === 'rte' ||
                    params.style === 'bag' ||
                    params.style === 'reft' ||
                    params.style === 'gable'
                    ? comp.boardThickness
                    : comp.method === 'v-groove'
                      ? comp.vGrooveKerf
                      : comp.doubleCreaseGap,
                  unit,
                  2
                )}{' '}
                <span className="text-xs font-normal text-[#6b6152] dark:text-[#d8d4cc]">{unit}</span>
              </div>
              <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-1 font-mono">
                {params.style === 'bag'
                  ? 'Panel = Inner + 1T · Flat-Pack & 45° Gusset'
                  : params.style === 'reft'
                    ? `Roll Bridge = ${formatDim(comp.boardThickness * 3 + 0.4, unit, 2)}${unit} · 3T + 0.4mm Cavity`
                    : params.style === 'gable'
                      ? 'Panel = Inner + 1T · 45° Crash-Lock Base'
                      : params.style === 'rte'
                        ? 'Panel = Inner + 1T · Body = H + 2T'
                        : comp.method === 'v-groove'
                          ? '2·(T−web)·tan(θ/2)'
                          : 'Δ = 1.0 × T'}
              </div>
            </div>
            <div className="bg-[#f4efe4]/92 dark:bg-[#1f2226] p-4">
              <div className="text-xs text-[#6b6152] dark:text-[#d8d4cc]">
                {params.style === 'rte' ||
                params.style === 'bag' ||
                params.style === 'reft' ||
                params.style === 'gable'
                  ? '90° Fold Bend Allowance'
                  : comp.method === 'v-groove'
                    ? 'Milled Cut Depth'
                    : '90° Bend Allowance'}
              </div>
              <div className="text-xl font-mono font-semibold text-[#252019] dark:text-white tabular-nums mt-1">
                {formatDim(
                  params.style !== 'rte' &&
                    params.style !== 'bag' &&
                    params.style !== 'reft' &&
                    params.style !== 'gable' &&
                    comp.method === 'v-groove'
                    ? comp.vGrooveDepth
                    : comp.bendAllowance,
                  unit,
                  2
                )}{' '}
                <span className="text-xs font-normal text-[#6b6152] dark:text-[#d8d4cc]">{unit}</span>
              </div>
              <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-1 font-mono">
                {params.style !== 'rte' &&
                params.style !== 'bag' &&
                params.style !== 'reft' &&
                params.style !== 'gable' &&
                comp.method === 'v-groove'
                  ? `Web ${formatDim(params.vGrooveWeb, unit, 2)}${unit} retained`
                  : `(π/2) × K(${params.kFactor}) × T`}
              </div>
            </div>
            <div className="bg-[#f4efe4]/92 dark:bg-[#1f2226] p-4">
              <div className="text-xs text-[#6b6152] dark:text-[#d8d4cc]">
                {params.style === 'bag'
                  ? 'Top Cuff & Handle Holes'
                  : params.style === 'gable'
                    ? 'Gable Peak Rise'
                    : params.style === 'reft'
                      ? (params.reftLockType ?? 'tabs') === 'cherry'
                        ? 'Base & Cherry Lock Slots'
                        : 'Base & Front Lock Slots'
                      : params.style === 'rte'
                        ? 'Tongue Side Relief'
                        : 'Telescoping / Hinge Offset'}
              </div>
              <div className="text-xl font-mono font-semibold text-[#252019] dark:text-white tabular-nums mt-1">
                {formatDim(
                  params.style === 'bag'
                    ? params.wrapTurnIn
                    : params.style === 'gable'
                      ? params.gablePeakHeight ?? Math.round(Math.max(24, Math.min(params.width * 0.52, 65)))
                      : params.style === 'reft'
                        ? Math.max(2.0, comp.boardThickness * 3 + 0.4)
                        : params.style === 'rte'
                          ? Math.max(1.0, comp.boardThickness * 2.5)
                          : params.style === 'magnetic'
                            ? comp.hingeGutter
                            : comp.lidInnerOffset,
                  unit,
                  2
                )}{' '}
                <span className="text-xs font-normal text-[#6b6152] dark:text-[#d8d4cc]">{unit}</span>
              </div>
              <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-1 font-mono">
                {params.style === 'bag'
                  ? `Ø${formatDim((params.bagHandleHoleRadius ?? 4) * 2, unit, 1)}${unit} × 8 punched holes`
                  : params.style === 'gable'
                    ? 'Notched carry ears + end-wall lock slits'
                    : params.style === 'reft'
                      ? (params.reftLockType ?? 'tabs') === 'cherry'
                        ? '4 base slots · 2 side cherry-lock slots'
                        : '4 base slots · 2 front lock slots'
                      : params.style === 'rte'
                        ? '2.5T tongue inset + lock slits'
                        : params.style === 'magnetic'
                          ? 'Gutter = 2T + 0.6mm'
                          : params.style === 'telescoping'
                            ? 'T + Wrap + Clear (+2T flap axis)'
                            : 'T + Wrap + Clear (+2T flaps)'}
              </div>
            </div>
          </div>
        </CollapsiblePanel>

        {/* 02. Component BOM & Blank Dimensions Table */}
        <CollapsiblePanel
          panelId="spec.bom"
          title="02. Component Cut Sheet & Blank Schedule"
          priority="high"
          variant="card"
          summary={`${dieline.components.length} components`}
        >
          <div className="bg-[#f4efe4]/92 dark:bg-[#1f2226] border border-[#c4b8a1]/38 dark:border-[#2d3138] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#c4b8a1]/25 dark:border-[#2d3138] bg-[#dfd5c2] dark:bg-[#25292f] text-[#4d453a] dark:text-[#ece9e2]">
                  <th className="py-2.5 px-3 font-semibold">Part Code</th>
                  <th className="py-2.5 px-3 font-semibold">Component</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Assembled Outer ({unit})</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Flat Board Blank ({unit})</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Wrap Sheet ({unit})</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Cut / Crease ({unit})</th>
                  <th className="py-2.5 px-3 font-semibold">Engineering Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c4b8a1]/22 dark:divide-[#2d3138]">
                {dieline.components.map((c) => (
                  <tr key={c.id} className="hover:bg-[#dcebd5] dark:hover:bg-[#25292f]/80">
                    <td className="py-3 px-3 font-mono font-semibold text-[#252019] dark:text-white whitespace-nowrap">
                      {c.code}
                    </td>
                    <td className="py-3 px-3 text-[#383127] dark:text-[#dcd6cb] whitespace-nowrap">{c.name}</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-[#383127] dark:text-[#dcd6cb] whitespace-nowrap">
                      {formatDim(c.outerDimensions.l, unit, 1)} × {formatDim(c.outerDimensions.w, unit, 1)} ×{' '}
                      {formatDim(c.outerDimensions.h, unit, 1)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right font-semibold text-[#252019] dark:text-white whitespace-nowrap">
                      {formatDim(c.flatBlankWidth, unit, 1)} × {formatDim(c.flatBlankHeight, unit, 1)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-[#7b5812] dark:text-[#cfa268] whitespace-nowrap">
                      {c.wrapSheetWidth && c.wrapSheetHeight
                        ? `${formatDim(c.wrapSheetWidth, unit, 1)} × ${formatDim(c.wrapSheetHeight, unit, 1)}`
                        : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-[#4d453a] dark:text-[#ece9e2] whitespace-nowrap">
                      {formatDim(c.cutLengthMm, unit, 0)} / {formatDim(c.creaseLengthMm, unit, 0)}
                    </td>
                    <td className="py-3 px-3 text-[#4d453a] dark:text-[#ece9e2]">{c.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CollapsiblePanel>

        {/* 03. Mill Sheet Nesting & Yield Estimate (Low Priority Collapsible) */}
        <CollapsiblePanel
          panelId="spec.yield"
          title={`03. ${
            params.style === 'bag'
              ? 'Paper Bag Sheet'
              : params.style === 'rte'
                ? 'Carton Sheet'
                : params.style === 'gable'
                  ? 'Gable Box Carton Sheet'
                  : params.style === 'reft'
                    ? 'Mailer Board Sheet'
                    : 'Greyboard Mill Sheet'
          } Yield Estimate`}
          priority="low"
          variant="card"
          summary={`${MILL_SHEETS.length} sheet stocks`}
        >
          {dieline.components[0] && (
            <div className="bg-[#f4efe4]/92 dark:bg-[#1f2226] border border-[#c4b8a1]/38 dark:border-[#2d3138] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#c4b8a1]/25 dark:border-[#2d3138] bg-[#dfd5c2] dark:bg-[#25292f] text-[#4d453a] dark:text-[#ece9e2]">
                    <th className="py-2.5 px-3 font-semibold">Mill Sheet Stock</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Sheet Size (mm)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Blanks / Sheet</th>
                    <th className="py-2.5 px-3 font-semibold">Optimal Grain</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Material Yield</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4b8a1]/22 dark:divide-[#2d3138]">
                  {MILL_SHEETS.map((ms) => {
                    const res = computeNesting(
                      ms.w,
                      ms.h,
                      dieline.components[0].flatBlankWidth,
                      dieline.components[0].flatBlankHeight
                    );
                    return (
                      <tr key={ms.name} className="hover:bg-[#dcebd5] dark:hover:bg-[#25292f]/80">
                        <td className="py-2.5 px-3 font-medium text-[#252019] dark:text-white">{ms.name}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[#4d453a] dark:text-[#ece9e2]">
                          {ms.w} × {ms.h}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold text-[#4e402e] dark:text-[#cfa268]">
                          {res.ups} up
                        </td>
                        <td className="py-2.5 px-3 text-[#4d453a] dark:text-[#ece9e2]">{res.orientation}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[#252019] dark:text-white">
                          {res.yieldPct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CollapsiblePanel>

        {/* Bottom Project Management: Delete Project */}
        {onDeleteProject && (
          <div className="pt-4 border-t border-[#c4b8a1]/45 dark:border-[#2d3138] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#252019] dark:text-white">Remove project</div>
              <p className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5 truncate">
                Permanently delete “{params.partName || 'Untitled Box'}” from this workspace.
              </p>
            </div>
            {confirmDelete ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 px-3.5 text-xs font-medium rounded-lg bg-[#ebe4d5] dark:bg-[#23272e] hover:bg-[#dfd5c2] dark:hover:bg-[#2c313a] text-[#252019] dark:text-white cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    onDeleteProject();
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Confirm Delete</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-[#b91c1c]/35 dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#3f1616] hover:bg-[#fee2e2] dark:hover:bg-[#521c1c] text-[#b91c1c] dark:text-[#fca5a5] cursor-pointer transition-colors shrink-0 self-start sm:self-auto"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete Project</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
