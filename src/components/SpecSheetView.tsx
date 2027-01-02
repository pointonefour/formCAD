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
  { name: 'Standard Greyboard', size: '787 × 1092', w: 787, h: 1092 },
  { name: 'Large Format Board', size: '889 × 1194', w: 889, h: 1194 },
  { name: 'Euro Mill Sheet', size: '1000 × 1400', w: 1000, h: 1400 },
];

/**
 * Trim verbose engineering note sentences into terse scannable fragments
 * while preserving the original full note on hover via `title`.
 */
function condenseEngineeringNote(note: string): string {
  const cleaned = note.trim();
  if (!cleaned) return '—';
  return cleaned
    .replace(/\bDouble-crease gap\s*/gi, 'Gap ')
    .replace(/\bV-groove kerf\s*/gi, 'Kerf ')
    .replace(/\bwith\s+/gi, '· ')
    .replace(/\band\s+/gi, '· ')
    .replace(/;\s*/g, ' · ')
    .replace(/,\s*/g, ' · ')
    .replace(/mm\b/g, '')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\.$/, '')
    .trim();
}

export function SpecSheetView({ dieline, params, onDeleteProject }: SpecSheetViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showFormulas, setShowFormulas] = useState(false);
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
      orientation: fitRotated > fitNormal ? 'Rotated 90°' : 'Standard grain',
      yieldPct: Math.min(99.9, yieldPct),
    };
  };

  const isSheetOrCarton =
    params.style === 'rte' ||
    params.style === 'ste' ||
    params.style === 'crashlock' ||
    params.style === 'rsc' ||
    params.style === 'bag' ||
    params.style === 'reft' ||
    params.style === 'gable' ||
    params.style === 'pillow' ||
    params.style === 'polygon' ||
    params.style === 'pizza';

  const styleLabel =
    params.style === 'rte'
      ? params.rteBottomSeal === 'glued'
        ? 'Top Tuck + Glued Bottom Carton'
        : 'Reverse Tuck End (RTE)'
      : params.style === 'reft'
        ? (params.reftLockType ?? 'tabs') === 'cherry'
          ? 'Roll-End Front Tuck · Cherry Locks'
          : 'Roll-End Front Tuck (FEFCO 0427)'
        : params.style === 'gable'
          ? 'Folding Gable Carry Box'
          : params.style === 'bag'
            ? 'Gusseted Paper Bag'
            : params.style === 'cylinder'
              ? 'Round / Cylinder Rigid Tube'
              : params.style === 'pillow'
                ? 'Curved Pillow Gift Box'
                : params.style === 'polygon'
                  ? params.polygonSides === 8
                    ? 'Octagon Folding Box'
                    : 'Hexagon Folding Box'
                  : params.style === 'pizza'
                    ? 'Flat Hinged Pizza Box (FEFCO 0426)'
                    : `${params.style.toUpperCase()} Rigid Box`;

  const cardPitchLabel =
    params.style === 'rte' ||
    params.style === 'bag' ||
    params.style === 'reft' ||
    params.style === 'gable' ||
    params.style === 'pillow' ||
    params.style === 'polygon' ||
    params.style === 'pizza'
      ? 'Crease Pitch'
      : comp.method === 'v-groove'
        ? 'V-Groove Kerf'
        : 'Crease Gap';

  const cardPitchValue = isSheetOrCarton
    ? comp.boardThickness
    : comp.method === 'v-groove'
      ? comp.vGrooveKerf
      : comp.doubleCreaseGap;

  const cardPitchFormula =
    params.style === 'bag'
      ? 'Panel = Inner + 1T · 45° gusset'
      : params.style === 'rsc'
        ? 'FEFCO 0201 · Panel = Inner + 1T'
        : params.style === 'ste'
          ? 'Both covers on back panel'
          : params.style === 'crashlock'
            ? '45° diagonal auto-lock creases'
            : params.style === 'reft'
              ? `Bridge = ${formatDim(comp.boardThickness * 3 + 0.4, unit, 2)}${unit} (3T + 0.4)`
              : params.style === 'gable'
                ? 'Panel = Inner + 1T · 45° base'
                : params.style === 'cylinder'
                  ? 'Circumference = π × OD'
                  : params.style === 'pillow'
                    ? 'Arc creases · curved folding carton'
                    : params.style === 'polygon'
                      ? `${params.polygonSides === 8 ? '8' : '6'}-sided prism · equal faces`
                      : params.style === 'pizza'
                        ? 'FEFCO 0426 · hinged lid & lock wings'
                        : params.style === 'rte'
                          ? 'Panel = Inner + 1T · Body = H + 2T'
                          : comp.method === 'v-groove'
                            ? '2·(T − web)·tan(θ/2)'
                            : 'Δ = 1.0 × T';

  const cardBendLabel =
    !isSheetOrCarton && comp.method === 'v-groove' ? 'Cut Depth' : 'Bend Allowance';

  const cardBendValue =
    !isSheetOrCarton && comp.method === 'v-groove' ? comp.vGrooveDepth : comp.bendAllowance;

  const cardBendFormula =
    !isSheetOrCarton && comp.method === 'v-groove'
      ? `Web ${formatDim(params.vGrooveWeb, unit, 2)}${unit} retained`
      : `(π/2) × K(${params.kFactor}) × T`;

  const cardOffsetLabel =
    params.style === 'bag'
      ? 'Top Cuff'
      : params.style === 'rsc'
        ? 'Flap Height'
        : params.style === 'crashlock'
          ? 'Hang Flap'
          : params.style === 'gable'
            ? 'Peak Rise'
            : params.style === 'cylinder'
              ? 'Diameter'
              : params.style === 'pillow'
                ? 'End Arc'
                : params.style === 'polygon'
                  ? 'Sides'
                  : params.style === 'pizza'
                    ? 'Lock Ears'
                    : params.style === 'reft'
                      ? 'Lock Slots'
                      : params.style === 'rte' || params.style === 'ste'
                        ? 'Tongue Relief'
                        : 'Fit Offset';

  const cardOffsetValue =
    params.style === 'bag'
      ? params.wrapTurnIn
      : params.style === 'rsc'
        ? (params.width + comp.boardThickness) / 2
        : params.style === 'crashlock'
          ? params.crashlockHangTab !== false
            ? (params.crashlockHangTabHeight ?? 28)
            : 0
          : params.style === 'gable'
            ? (params.gablePeakHeight ?? Math.round(Math.max(24, Math.min(params.width * 0.52, 65))))
            : params.style === 'cylinder'
              ? Math.min(params.length, params.width)
              : params.style === 'polygon'
                ? (params.polygonSides === 8 ? 8 : 6)
                : params.style === 'reft'
                  ? Math.max(2.0, comp.boardThickness * 3 + 0.4)
                  : params.style === 'rte' || params.style === 'ste'
                    ? Math.max(1.0, comp.boardThickness * 2.5)
                    : params.style === 'magnetic'
                      ? comp.hingeGutter
                      : comp.lidInnerOffset;

  const cardOffsetFormula =
    params.style === 'bag'
      ? `Ø${formatDim((params.bagHandleHoleRadius ?? 4) * 2, unit, 1)}${unit} × 8 holes`
      : params.style === 'rsc'
        ? 'Equal major / minor flaps (W/2)'
        : params.style === 'crashlock'
          ? params.crashlockHangTab !== false
            ? `${params.crashlockHangSlotShape === 'euro' ? 'Euro slot' : 'Round hole'} · auto-lock`
            : 'Hang tab off · tuck top'
          : params.style === 'gable'
            ? 'Carry ears + lock slits'
            : params.style === 'cylinder'
              ? `Radius ${formatDim(Math.min(params.length, params.width) / 2, unit, 1)}${unit} · telescoping lid`
              : params.style === 'pillow'
                ? 'Thumb-notch curved closures'
                : params.style === 'polygon'
                  ? `${params.polygonSides === 8 ? 'Octagon' : 'Hexagon'} radial flaps`
                  : params.style === 'pizza'
                    ? 'Tuck wings + front lock tab'
                    : params.style === 'reft'
                      ? (params.reftLockType ?? 'tabs') === 'cherry'
                        ? '4 base · 2 cherry slots'
                        : '4 base · 2 front slots'
                      : params.style === 'rte' || params.style === 'ste'
                        ? '2.5T tongue inset + slits'
                        : params.style === 'magnetic'
                          ? 'Gutter = 2T + 0.6mm'
                          : 'T + Wrap + Clear';

  const sectionTitleClass =
    'text-lg font-bold tracking-tight text-[#182139] dark:text-white truncate';
  const colHeaderClass =
    'py-2.5 px-3 text-[10px] uppercase tracking-[0.14em] text-[#53627b] dark:text-[#b7b1a6] font-medium whitespace-nowrap';

  return (
    <div
      data-silhouette-region="sheet"
      className="flex-1 bg-transparent min-h-0 lg:h-full overflow-y-auto p-6 lg:p-8 pb-24 lg:pb-24"
    >
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header block with orthographic line-drawing preview */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[#b7c3d9]/45 dark:border-[#303d56]">
          <div className="flex-1 min-w-0 space-y-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#53627b] dark:text-[#b7b1a6] font-medium">
                <span className="font-mono">{params.partNumber}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{styleLabel}</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-[#182139] dark:text-white mt-1.5 tracking-tight">
                {params.partName}
              </h1>
              <p className="text-xs text-[#53627b] dark:text-[#b7b1a6] mt-1">{params.materialLabel}</p>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#53627b] dark:text-[#b7b1a6] font-medium">
                  Cavity ({unit})
                </div>
                <div className="font-mono font-bold text-base tabular-nums text-[#182139] dark:text-white mt-0.5">
                  {formatDim(params.length, unit, 1)} × {formatDim(params.width, unit, 1)} ×{' '}
                  {formatDim(params.height, unit, 1)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#53627b] dark:text-[#b7b1a6] font-medium">
                  Caliper ({unit})
                </div>
                <div className="font-mono font-bold text-base tabular-nums text-[#182139] dark:text-white mt-0.5">
                  {formatDim(params.boardThickness, unit, 2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#53627b] dark:text-[#b7b1a6] font-medium">
                  Wrap ({unit})
                </div>
                <div className="font-mono font-normal text-base tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                  {formatDim(params.wrapThickness, unit, 2)}
                </div>
              </div>
            </div>
          </div>

          <BoxLineDrawingPreview params={params} />
        </div>

        {/* 01. Material Thickness & Crease Compensation */}
        <CollapsiblePanel
          panelId="spec.formulas"
          title="01. Material & Crease Compensation"
          titleClassName={sectionTitleClass}
          priority="high"
          variant="card"
          summary={`T ${formatDim(comp.boardThickness, unit, 2)} · ${comp.method}`}
          headerActions={
            <button
              type="button"
              onClick={() => setShowFormulas((v) => !v)}
              aria-pressed={showFormulas}
              className={`px-2 py-1 text-[10px] uppercase tracking-[0.12em] font-medium rounded border transition-colors cursor-pointer ${
                showFormulas
                  ? 'bg-[#304bb6] border-[#26397e] text-[#f3f6fc] dark:bg-[#7189ed] dark:border-[#a5b5ff]/60 dark:text-[#0e1424]'
                  : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/45 dark:border-[#383d46] text-[#43516a] dark:text-[#c4cee2] hover:text-[#182139] dark:hover:text-white'
              }`}
            >
              {showFormulas ? 'Hide formulas' : 'Formulas'}
            </button>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#b7c3d9]/25 dark:bg-[#303d56] border border-[#b7c3d9]/35 dark:border-[#303d56] rounded-lg overflow-hidden">
            {[
              {
                label: 'Board Caliper',
                value: formatDim(comp.boardThickness, unit, 2),
                formula: 'Outer = Inner + 2T',
                accent: false,
              },
              {
                label: cardPitchLabel,
                value: formatDim(cardPitchValue, unit, 2),
                formula: cardPitchFormula,
                accent: true,
              },
              {
                label: cardBendLabel,
                value: formatDim(cardBendValue, unit, 2),
                formula: cardBendFormula,
                accent: false,
              },
              {
                label: cardOffsetLabel,
                value: formatDim(cardOffsetValue, unit, 2),
                formula: cardOffsetFormula,
                accent: false,
              },
            ].map((item) => (
              <div
                key={item.label}
                title={item.formula}
                className="bg-[#f5f7fc] dark:bg-[#1a1d21] p-4"
              >
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#53627b] dark:text-[#b7b1a6] font-medium">
                  {item.label} ({unit})
                </div>
                <div
                  className={`font-mono font-bold text-xl tabular-nums mt-1.5 ${
                    item.accent
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-[#182139] dark:text-white'
                  }`}
                >
                  {item.value}
                </div>
                {showFormulas && (
                  <div className="text-xs font-mono text-[#53627b] dark:text-[#b7b1a6] leading-snug mt-1.5">
                    {item.formula}
                  </div>
                )}
              </div>
            ))}
          </div>
        </CollapsiblePanel>

        {/* 02. Component Cut Sheet */}
        <CollapsiblePanel
          panelId="spec.bom"
          title="02. Component Cut Sheet"
          titleClassName={sectionTitleClass}
          priority="high"
          variant="card"
          summary={`${dieline.components.length} parts · ${unit}`}
        >
          <div className="bg-[#f5f7fc] dark:bg-[#1a1d21] border border-[#b7c3d9]/35 dark:border-[#303d56] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#b7c3d9]/30 dark:border-[#303d56] bg-[#dce4f2]/70 dark:bg-[#23272e]">
                  <th className={colHeaderClass} title="Part code identifier">
                    Part
                  </th>
                  <th className={colHeaderClass} title="Component name">
                    Name
                  </th>
                  <th
                    className={`${colHeaderClass} text-right`}
                    title={`Assembled outer dimensions L × W × H (${unit})`}
                  >
                    Outer
                  </th>
                  <th
                    className={`${colHeaderClass} text-right`}
                    title={`Flat board blank width × height (${unit})`}
                  >
                    Flat Blank
                  </th>
                  <th
                    className={`${colHeaderClass} text-right`}
                    title={`Overwrap sheet dimensions (${unit})`}
                  >
                    Wrap
                  </th>
                  <th
                    className={`${colHeaderClass} text-right`}
                    title={`Total die-cut / crease rule length (${unit})`}
                  >
                    Cut / Crease
                  </th>
                  <th className={colHeaderClass} title="Key tolerances and fold specifications">
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#b7c3d9]/22 dark:divide-[#303d56]">
                {dieline.components.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-[#dce4f2]/45 dark:hover:bg-[#263149]/75 transition-colors"
                  >
                    <td className="py-3.5 px-3 font-mono font-bold text-base tabular-nums text-[#182139] dark:text-white whitespace-nowrap">
                      {c.code}
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-[#43516a] dark:text-[#dcd6cb] whitespace-nowrap">
                      {c.name}
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold text-base tabular-nums text-right text-[#182139] dark:text-white whitespace-nowrap">
                      {formatDim(c.outerDimensions.l, unit, 1)} × {formatDim(c.outerDimensions.w, unit, 1)} ×{' '}
                      {formatDim(c.outerDimensions.h, unit, 1)}
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold text-base tabular-nums text-right text-[#182139] dark:text-white whitespace-nowrap">
                      {formatDim(c.flatBlankWidth, unit, 1)} × {formatDim(c.flatBlankHeight, unit, 1)}
                    </td>
                    <td className="py-3.5 px-3 font-mono font-normal text-sm tabular-nums text-right text-amber-700 dark:text-amber-400 whitespace-nowrap">
                      {c.wrapSheetWidth && c.wrapSheetHeight
                        ? `${formatDim(c.wrapSheetWidth, unit, 1)} × ${formatDim(c.wrapSheetHeight, unit, 1)}`
                        : '—'}
                    </td>
                    <td className="py-3.5 px-3 font-mono font-normal text-sm tabular-nums text-right text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {formatDim(c.cutLengthMm, unit, 0)} / {formatDim(c.creaseLengthMm, unit, 0)}
                    </td>
                    <td
                      title={c.notes}
                      className="py-3.5 px-3 text-xs font-normal text-[#53627b] dark:text-[#b7b1a6] leading-snug max-w-[28ch]"
                    >
                      {condenseEngineeringNote(c.notes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[#53627b] dark:text-[#b7b1a6] mt-2.5 leading-snug">
            All dimensions in {unit}. Hover any note for full wording.
          </p>
        </CollapsiblePanel>

        {/* 03. Sheet Yield Estimate */}
        <CollapsiblePanel
          panelId="spec.yield"
          title={`03. ${
            params.style === 'bag'
              ? 'Paper Bag'
              : params.style === 'rte' || params.style === 'ste' || params.style === 'crashlock' || params.style === 'pillow' || params.style === 'polygon'
                ? 'Carton'
                : params.style === 'gable'
                  ? 'Gable Carton'
                  : params.style === 'cylinder'
                    ? 'Rigid Tube'
                    : params.style === 'reft' || params.style === 'rsc' || params.style === 'pizza'
                      ? 'Corrugated'
                      : 'Mill Sheet'
          } Yield`}
          titleClassName={sectionTitleClass}
          priority="low"
          variant="card"
          summary={`${MILL_SHEETS.length} stocks · 8 mm gutter`}
        >
          {dieline.components[0] && (
            <div className="bg-[#f5f7fc] dark:bg-[#1a1d21] border border-[#b7c3d9]/35 dark:border-[#303d56] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#b7c3d9]/30 dark:border-[#303d56] bg-[#dce4f2]/70 dark:bg-[#23272e]">
                    <th className={colHeaderClass}>Stock</th>
                    <th className={`${colHeaderClass} text-right`} title="Sheet size in millimetres">
                      Sheet (mm)
                    </th>
                    <th className={`${colHeaderClass} text-right`} title="Nested blanks per mill sheet">
                      Blanks
                    </th>
                    <th className={colHeaderClass}>Grain</th>
                    <th className={`${colHeaderClass} text-right`} title="Material surface yield percentage">
                      Yield
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#b7c3d9]/22 dark:divide-[#303d56]">
                  {MILL_SHEETS.map((ms) => {
                    const res = computeNesting(
                      ms.w,
                      ms.h,
                      dieline.components[0].flatBlankWidth,
                      dieline.components[0].flatBlankHeight
                    );
                    return (
                      <tr
                        key={ms.name}
                        className="hover:bg-[#dce4f2]/45 dark:hover:bg-[#263149]/75 transition-colors"
                      >
                        <td className="py-3 px-3 text-xs font-medium text-[#182139] dark:text-white whitespace-nowrap">
                          {ms.name}
                        </td>
                        <td className="py-3 px-3 font-mono font-normal text-sm tabular-nums text-right text-[#43516a] dark:text-[#dcd6cb] whitespace-nowrap">
                          {ms.size}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-base tabular-nums text-right text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          {res.ups} up
                        </td>
                        <td className="py-3 px-3 text-xs text-[#53627b] dark:text-[#b7b1a6] whitespace-nowrap">
                          {res.orientation}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-base tabular-nums text-right text-[#182139] dark:text-white whitespace-nowrap">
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
          <div className="pt-5 border-t border-[#b7c3d9]/45 dark:border-[#303d56] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#182139] dark:text-white">Remove project</div>
              <p className="text-xs text-[#53627b] dark:text-[#b7b1a6] mt-0.5 truncate">
                Delete “{params.partName || 'Untitled Box'}” from this workspace.
              </p>
            </div>
            {confirmDelete ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 px-3.5 text-xs font-medium rounded-lg bg-[#dce4f2] dark:bg-[#23272e] hover:bg-[#c7d2e8] dark:hover:bg-[#2c313a] text-[#182139] dark:text-white cursor-pointer transition-colors"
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
