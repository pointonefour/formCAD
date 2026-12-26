import { useState } from 'react';
import { Save, SaveAll } from 'lucide-react';
import { BoxParams, BoxStyle, CreaseMethod, PartScope, Unit } from '../types/dieline';
import {
  BAG_GRADES,
  BOARD_GRADES,
  CARTON_GRADES,
  MAILER_GRADES,
  computeGableMetrics,
  formatDim,
  fromUnit,
  getDefaultWindowPanel,
  getEffectiveWindowPanelSize,
  toUnit,
} from '../engine/presets';
import { PROJECT_LOGO_URL } from '../engine/projectFile';
import { CollapsiblePanel } from './ui/CollapsiblePanel';

interface ParameterSidebarProps {
  params: BoxParams;
  scope: PartScope;
  onChangeParams: (next: BoxParams) => void;
  onChangeScope: (scope: PartScope) => void;
  fileName?: string;
  isDirty?: boolean;
  onSaveProject?: () => void;
  onSaveProjectAs?: () => void;
  computedSummary: {
    vGrooveKerf: number;
    vGrooveDepth: number;
    doubleCreaseGap: number;
    bendAllowance: number;
    hingeGutter: number;
    lidInnerOffset: number;
  };
}

const BOX_STYLES: Array<{ id: BoxStyle; label: string; subtitle: string; fullWidth?: boolean }> = [
  { id: 'telescoping', label: 'Telescoping', subtitle: '2-piece lid & base' },
  { id: 'shoulder', label: 'Neck / Shoulder', subtitle: 'Flush collar reveal' },
  { id: 'magnetic', label: 'Magnetic Book', subtitle: 'Hinged spine flap' },
  { id: 'drawer', label: 'Drawer Sleeve', subtitle: 'Slide tray & sleeve' },
  { id: 'rte', label: 'Reverse Tuck (RTE)', subtitle: 'Folding carton · 0.35–0.65mm' },
  { id: 'bag', label: 'Paper Bag', subtitle: 'Gusseted tote · Cord handles' },
  {
    id: 'reft',
    label: 'Roll-End Front Tuck',
    subtitle: 'Mailer · Tabs or Cherry Locks',
  },
  {
    id: 'gable',
    label: 'Gable Box',
    subtitle: 'Handle carry · Bakery & gift',
  },
];

const BAG_CORD_SWATCHES = ['#7c2d12', '#1c1917', '#d4af37', '#f5f2eb', '#1e3a5f', '#453929'];

interface NumericFieldProps {
  label: string;
  valueMm: number;
  unit: Unit;
  minMm: number;
  maxMm: number;
  stepMm?: number;
  decimals?: number;
  disabled?: boolean;
  onChangeMm: (nextMm: number) => void;
}

function NumericField({
  label,
  valueMm,
  unit,
  minMm,
  maxMm,
  stepMm = 1,
  decimals,
  disabled = false,
  onChangeMm,
}: NumericFieldProps) {
  const dec = decimals ?? (unit === 'in' ? 3 : 2);
  const formatVal = (mm: number) => String(Number(toUnit(mm, unit).toFixed(dec)));

  const [draft, setDraft] = useState<string>(() => formatVal(valueMm));
  const [isFocused, setIsFocused] = useState(false);

  const step = unit === 'in' ? Number((stepMm / 25.4).toFixed(3)) : stepMm;

  const commitDraft = () => {
    const parsed = parseFloat(draft);
    if (Number.isNaN(parsed)) {
      setDraft(formatVal(valueMm));
      return;
    }
    const clampedMm = Math.min(maxMm, Math.max(minMm, fromUnit(parsed, unit)));
    onChangeMm(clampedMm);
    setDraft(formatVal(clampedMm));
  };

  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec] flex items-center justify-between">
        <span>{label}</span>
        <span className="font-mono text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">{unit}</span>
      </span>
      <input
        type="number"
        value={isFocused ? draft : formatVal(valueMm)}
        step={step}
        onFocus={(e) => {
          setDraft(formatVal(valueMm));
          setIsFocused(true);
          e.target.select();
        }}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          const parsed = parseFloat(next);
          if (!Number.isNaN(parsed)) {
            const mm = fromUnit(parsed, unit);
            if (mm >= minMm && mm <= maxMm) {
              onChangeMm(mm);
            }
          }
        }}
        onBlur={() => {
          setIsFocused(false);
          commitDraft();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        disabled={disabled}
        className={`w-full h-9 px-2.5 text-sm font-mono tabular-nums text-[#252019] dark:text-white bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg focus:outline-none focus:bg-[#f8f4ec] dark:focus:bg-[#262b33] focus:border-[#5d4d38] dark:focus:border-[#c99a5b] transition-colors ${
          disabled ? 'opacity-45 cursor-not-allowed' : ''
        }`}
      />
    </label>
  );
}

export function ParameterSidebar({
  params,
  scope,
  onChangeParams,
  onChangeScope,
  fileName,
  isDirty = false,
  onSaveProject,
  onSaveProjectAs,
  computedSummary,
}: ParameterSidebarProps) {
  const update = <K extends keyof BoxParams>(key: K, val: BoxParams[K]) => {
    onChangeParams({ ...params, [key]: val });
  };

  const isCarton = params.style === 'rte' || params.style === 'gable';
  const isBag = params.style === 'bag';
  const isMailer = params.style === 'reft';
  const isSheetStock = isCarton || isBag || isMailer;
  const activeGrades = isBag
    ? BAG_GRADES
    : isCarton
      ? CARTON_GRADES
      : isMailer
        ? MAILER_GRADES
        : BOARD_GRADES;

  const scopeOptions: Array<{ id: PartScope; label: string }> =
    params.style === 'bag'
      ? [{ id: 'all', label: 'Full Bag Sheet' }]
      : params.style === 'rte'
        ? [{ id: 'all', label: 'Full Carton Sheet' }]
        : params.style === 'gable'
          ? [{ id: 'all', label: 'Full Gable Sheet' }]
          : params.style === 'reft'
            ? [{ id: 'all', label: 'Full Mailer Sheet' }]
          : params.style === 'telescoping'
            ? [
                { id: 'all', label: 'All Parts' },
                { id: 'primary', label: 'Base Tray' },
                { id: 'secondary', label: 'Lid' },
              ]
            : params.style === 'shoulder'
              ? [
                  { id: 'all', label: 'All Parts' },
                  { id: 'primary', label: 'Base' },
                  { id: 'secondary', label: 'Lid' },
                  { id: 'tertiary', label: 'Neck' },
                ]
              : params.style === 'magnetic'
                ? [
                    { id: 'all', label: 'All Parts' },
                    { id: 'primary', label: 'Inner Tray' },
                    { id: 'secondary', label: 'Book Case' },
                  ]
                : [
                    { id: 'all', label: 'All Parts' },
                    { id: 'primary', label: 'Drawer' },
                    { id: 'secondary', label: 'Sleeve' },
                  ];

  const activeStyleLabel =
    BOX_STYLES.find((s) => s.id === params.style)?.label ?? params.style;

  const windowBounds = getEffectiveWindowPanelSize(params);
  const winEffMargin = Math.min(5, windowBounds.panelW * 0.18, windowBounds.panelH * 0.18);
  const winMaxL = Math.max(6, windowBounds.panelW - winEffMargin * 2);
  const winMaxW = Math.max(6, windowBounds.panelH - winEffMargin * 2);
  const activeWinShape = params.windowShape ?? 'rect';
  const curWinL = Math.min(winMaxL, Math.max(6, params.windowLength ?? Math.round(winMaxL * 0.55)));
  const curWinW = Math.min(winMaxW, Math.max(6, params.windowWidth ?? Math.round(winMaxW * 0.55)));
  const winCircleDia = Math.min(curWinL, curWinW, winMaxL, winMaxW);
  const winSpanX = activeWinShape === 'circle' ? winCircleDia : curWinL;
  const winSpanY = activeWinShape === 'circle' ? winCircleDia : curWinW;
  const winMaxOffX = Math.max(0, (windowBounds.panelW - winSpanX) / 2 - winEffMargin);
  const winMaxOffY = Math.max(0, (windowBounds.panelH - winSpanY) / 2 - winEffMargin);

  return (
    <aside className="w-full lg:w-[316px] xl:w-[336px] shrink-0 pdf-panel border rounded-[6px] flex flex-col min-h-0 lg:h-full overflow-y-auto">
      {/* Top Project Header: Status, Part Name, Drawing Number, .json Save Actions */}
      <div className="p-3 bg-[#dfeeda]/95 dark:bg-[#1c2320]/95 border-b border-[#c4b8a1]/35 dark:border-[#343a44] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={PROJECT_LOGO_URL}
              alt="FormaCAD .json config"
              className="w-6 h-6 rounded-[4px] object-cover border border-[#c4b8a1]/55 dark:border-[#3f4550] shrink-0"
            />
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                isDirty
                  ? 'bg-[#f8eadc] dark:bg-[#3f2814] text-[#874316] dark:text-[#ffd3a8] border-[#c47a43]/45'
                  : 'bg-[#e8dfd0] dark:bg-[#2b3039] text-[#1f4d26] dark:text-[#a8f0bc] border-[#c4b8a1]/40 dark:border-[#383e48]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isDirty ? 'bg-[#b35c20]' : 'bg-[#2e7c38]'
                }`}
                aria-hidden="true"
              />
              {isDirty ? 'Unsaved' : 'Saved'}
            </span>
          </div>

          {(onSaveProject || onSaveProjectAs) && (
            <div className="flex items-center gap-1 shrink-0">
              {onSaveProject && (
                <button
                  type="button"
                  onClick={onSaveProject}
                  title="Save project (.json)"
                  className="h-6 px-2 rounded-[5px] inline-flex items-center gap-1 text-[10px] font-semibold text-[#faf6ed] bg-[#5d4d38] dark:bg-[#8a6534] hover:bg-[#493c2b] dark:hover:bg-[#9f753e] border border-[#453929] dark:border-[#b5894f] transition-colors cursor-pointer"
                >
                  <Save className="w-3 h-3" aria-hidden="true" />
                  Save
                </button>
              )}
              {onSaveProjectAs && (
                <button
                  type="button"
                  onClick={onSaveProjectAs}
                  title="Save project as new .json file"
                  className="h-6 px-1.5 rounded-[5px] inline-flex items-center gap-1 text-[10px] font-semibold text-[#252019] dark:text-white bg-[#f3ede1] dark:bg-[#1f2329] hover:bg-[#e8dfd0] dark:hover:bg-[#2e343d] border border-[#c4b8a1]/40 dark:border-[#383e48] transition-colors cursor-pointer"
                >
                  <SaveAll className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5d5446] dark:text-[#e5e2dc]">
              Project / Part Name
            </span>
            <input
              type="text"
              value={params.partName}
              onChange={(e) => update('partName', e.target.value)}
              placeholder="Untitled Box"
              className="mt-1 w-full h-8 px-2.5 text-xs font-semibold text-[#252019] dark:text-white bg-[#f8f4ec] dark:bg-[#23272e] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded-md focus:outline-none focus:bg-white dark:focus:bg-[#2a303a] focus:border-[#5d4d38] dark:focus:border-[#c99a5b] transition-colors"
            />
          </label>

          <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
            <label className="block min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5d5446] dark:text-[#e5e2dc]">
                Drawing Number
              </span>
              <input
                type="text"
                value={params.partNumber}
                onChange={(e) => update('partNumber', e.target.value)}
                placeholder="FC-RB-101"
                className="mt-1 w-full h-7 px-2.5 text-xs font-mono font-medium text-[#252019] dark:text-white bg-[#f8f4ec] dark:bg-[#23272e] border border-[#c4b8a1]/45 dark:border-[#3a404a] rounded-md focus:outline-none focus:bg-white dark:focus:bg-[#2a303a] focus:border-[#5d4d38] dark:focus:border-[#c99a5b] transition-colors"
              />
            </label>
            {fileName && (
              <span
                title={fileName}
                className="h-7 px-2 inline-flex items-center max-w-[120px] truncate rounded-md bg-[#cde2c2]/75 dark:bg-[#1d3326]/85 border border-[#c4b8a1]/30 dark:border-[#323842] text-[10px] font-mono text-[#4d453a] dark:text-[#f2f0ec]"
              >
                {fileName}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* High Priority: Box Architecture & Units */}
      <CollapsiblePanel
        panelId="sidebar.architecture"
        title="Box Architecture"
        priority="high"
        summary={activeStyleLabel}
        headerActions={
          <div className="inline-flex p-0.5 bg-[#dfd5c2] dark:bg-[#313742] rounded-md border border-[#c4b8a1]/40 dark:border-[#383e48]">
            {(['mm', 'in'] as Unit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => update('unit', u)}
                className={`px-2 py-0.5 text-[11px] font-mono font-medium rounded-sm transition-colors cursor-pointer ${
                  params.unit === u
                    ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                    : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {BOX_STYLES.map((st) => {
            const active = params.style === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  onChangeScope('all');
                  if (st.id === 'bag' && params.style !== 'bag') {
                    const nextT = params.boardThickness > 1.2 ? 0.35 : Math.max(0.15, params.boardThickness);
                    onChangeParams({
                      ...params,
                      style: 'bag',
                      windowPanel: 'front',
                      boardThickness: nextT,
                      wrapTurnIn: params.wrapTurnIn < 20 ? 42 : params.wrapTurnIn,
                      glueFlapLength: Math.max(16, Math.min(35, params.glueFlapLength || 24)),
                      creaseMethod: 'double-crease',
                      includeWrap: true,
                      bagHandleDrop: params.bagHandleDrop ?? 22,
                      bagHandleSpacing: params.bagHandleSpacing ?? Math.min(110, Math.round(params.length * 0.4)),
                      bagHandleHoleRadius: params.bagHandleHoleRadius ?? 3.0,
                      bagBottomOverlap: params.bagBottomOverlap ?? 20,
                      bagHandleColor: params.bagHandleColor ?? '#7c2d12',
                      materialLabel: '270gsm Coated Kraft Paper (0.35mm) + Twisted Cord Handles',
                    });
                  } else if (st.id === 'rte' && params.style !== 'rte') {
                    const nextT = params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness);
                    onChangeParams({
                      ...params,
                      style: 'rte',
                      windowPanel: params.windowPanel ?? 'front',
                      boardThickness: nextT,
                      wrapTurnIn: Math.min(35, params.wrapTurnIn),
                      creaseMethod: 'double-crease',
                      includeWrap: false,
                      materialLabel: '350gsm FBB Folding Carton (0.45mm) · Direct Print',
                    });
                  } else if (st.id === 'reft' && params.style !== 'reft') {
                    const nextT =
                      params.boardThickness < 0.4 || params.boardThickness > 3.2
                        ? 1.5
                        : params.boardThickness;
                    onChangeParams({
                      ...params,
                      style: 'reft',
                      windowPanel: params.windowPanel ?? 'top',
                      boardThickness: nextT,
                      wrapTurnIn: Math.min(35, params.wrapTurnIn),
                      creaseMethod: 'double-crease',
                      includeWrap: false,
                      materialLabel: '1.5mm E-Flute Corrugated Board · Direct Print',
                    });
                  } else if (st.id === 'gable' && params.style !== 'gable') {
                    const nextT =
                      params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness);
                    onChangeParams({
                      ...params,
                      style: 'gable',
                      gablePeakHeight:
                        params.gablePeakHeight ??
                        Math.round(Math.max(24, Math.min(params.width * 0.52, 65))),
                      gableHandleHeight: params.gableHandleHeight ?? 52,
                      gableHandleHoleWidth: params.gableHandleHoleWidth ?? 92,
                      gableHandleHoleHeight: params.gableHandleHoleHeight ?? 24,
                      windowPanel: 'front',
                      boardThickness: nextT,
                      wrapTurnIn: Math.min(35, params.wrapTurnIn),
                      creaseMethod: 'double-crease',
                      includeWrap: false,
                      materialLabel: '350gsm FBB Folding Carton (0.45mm) + Clear PET Window',
                    });
                  } else if (
                    st.id !== 'rte' &&
                    st.id !== 'bag' &&
                    st.id !== 'reft' &&
                    st.id !== 'gable' &&
                    isSheetStock
                  ) {
                    const nextT = params.boardThickness < 0.8 ? 2.0 : params.boardThickness;
                    onChangeParams({
                      ...params,
                      style: st.id,
                      boardThickness: nextT,
                      wrapTurnIn: Math.min(35, params.wrapTurnIn),
                      includeWrap: true,
                      materialLabel: '1200gsm Greyboard (2.0mm) + 157gsm Coated Art Wrap',
                    });
                  } else {
                    update('style', st.id);
                  }
                }}
                className={`${st.fullWidth ? 'col-span-2 ' : ''}text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d4d38] ${
                  active
                    ? 'bg-[#d6cab3] dark:bg-[#3a414e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white'
                    : 'bg-[#efe9dc] dark:bg-[#23272e] border-[#c4b8a1]/40 dark:border-[#383e48] text-[#4d453a] dark:text-[#f2f0ec] hover:border-[#c4b8a1]/75 hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
                }`}
              >
                <div className="text-xs font-semibold leading-tight">{st.label}</div>
                <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5 truncate">{st.subtitle}</div>
              </button>
            );
          })}
        </div>

        {scopeOptions.length > 1 && (
          <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
            <div className="text-[11px] font-medium text-[#6b6152] dark:text-[#d8d4cc] mb-1.5">Drawing Sheet Scope</div>
            <div className="flex flex-wrap gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/40 dark:border-[#383e48]">
              {scopeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeScope(opt.id)}
                  className={`flex-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    scope === opt.id
                      ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                      : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-[#6b6152] dark:text-[#d8d4cc]">Glue Flaps</div>
              <div className="text-[10px] text-[#6b6152] dark:text-[#d8d4cc]">
                {params.includeGlueFlaps !== false ? 'Included on dieline & 3D' : 'Omitted on dieline & 3D'}
              </div>
            </div>
            <div
              className="grid grid-cols-2 p-0.5 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/40 dark:border-[#383e48] shrink-0"
              role="group"
              aria-label="Include glue flaps"
            >
              <button
                type="button"
                aria-pressed={params.includeGlueFlaps !== false}
                onClick={() => update('includeGlueFlaps', true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  params.includeGlueFlaps !== false
                    ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-[#faf6ed] shadow-xs'
                    : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                }`}
              >
                On
              </button>
              <button
                type="button"
                aria-pressed={params.includeGlueFlaps === false}
                onClick={() => update('includeGlueFlaps', false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  params.includeGlueFlaps === false
                    ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                    : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                }`}
              >
                Off
              </button>
            </div>
          </div>
        </div>
      </CollapsiblePanel>

      {/* High Priority: Internal Cavity Dimensions */}
      <CollapsiblePanel
        panelId="sidebar.dimensions"
        title="Internal Cavity"
        priority="high"
        summary={`${formatDim(params.length, params.unit, 0)}×${formatDim(
          params.width,
          params.unit,
          0
        )}×${formatDim(params.height, params.unit, 0)} ${params.unit}`}
      >
        <div className="grid grid-cols-3 gap-2.5">
          <NumericField
            label="Length (L)"
            valueMm={params.length}
            unit={params.unit}
            minMm={20}
            maxMm={1200}
            stepMm={5}
            onChangeMm={(v) => update('length', v)}
          />
          <NumericField
            label="Width (W)"
            valueMm={params.width}
            unit={params.unit}
            minMm={20}
            maxMm={1200}
            stepMm={5}
            onChangeMm={(v) => update('width', v)}
          />
          <NumericField
            label="Height (H)"
            valueMm={params.height}
            unit={params.unit}
            minMm={10}
            maxMm={500}
            stepMm={5}
            onChangeMm={(v) => update('height', v)}
          />
        </div>

        {(params.style === 'telescoping' || params.style === 'shoulder') && (
          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
            <NumericField
              label="Lid Depth"
              valueMm={params.lidHeight}
              unit={params.unit}
              minMm={12}
              maxMm={250}
              stepMm={2}
              onChangeMm={(v) => update('lidHeight', v)}
            />
            {params.style === 'shoulder' ? (
              <NumericField
                label="Neck Reveal"
                valueMm={params.shoulderReveal}
                unit={params.unit}
                minMm={4}
                maxMm={60}
                stepMm={1}
                onChangeMm={(v) => update('shoulderReveal', v)}
              />
            ) : (
              <NumericField
                label="Fit Clearance"
                valueMm={params.fitClearance}
                unit={params.unit}
                minMm={0.1}
                maxMm={3.0}
                stepMm={0.1}
                decimals={params.unit === 'in' ? 3 : 2}
                onChangeMm={(v) => update('fitClearance', v)}
              />
            )}
          </div>
        )}

        {params.style === 'magnetic' && (
          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
            <NumericField
              label="Magnetic Flap"
              valueMm={params.magneticFlap}
              unit={params.unit}
              minMm={22}
              maxMm={120}
              stepMm={2}
              onChangeMm={(v) => update('magneticFlap', v)}
            />
            <NumericField
              label="Fit Clearance"
              valueMm={params.fitClearance}
              unit={params.unit}
              minMm={0.1}
              maxMm={3.0}
              stepMm={0.1}
              decimals={params.unit === 'in' ? 3 : 2}
              onChangeMm={(v) => update('fitClearance', v)}
            />
          </div>
        )}

        {params.style === 'drawer' && (
          <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div>
                <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                  Drawers / Sleeve
                </span>
                <div className="flex items-center h-9 rounded-lg border border-[#c4b8a1]/40 dark:border-[#383e48] bg-[#f4efe4] dark:bg-[#1f2329] overflow-hidden">
                  <button
                    type="button"
                    aria-label="Decrease drawers per sleeve"
                    disabled={(params.drawerCount ?? 1) <= 1}
                    onClick={() =>
                      update('drawerCount', Math.max(1, (params.drawerCount ?? 1) - 1))
                    }
                    className="w-8 h-full flex items-center justify-center text-sm font-semibold text-[#252019] dark:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer border-r border-[#c4b8a1]/40 dark:border-[#383e48]"
                  >
                    −
                  </button>
                  <span className="flex-1 text-center font-mono text-sm font-semibold tabular-nums text-[#252019] dark:text-white">
                    {params.drawerCount ?? 1}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase drawers per sleeve"
                    disabled={(params.drawerCount ?? 1) >= 6}
                    onClick={() =>
                      update('drawerCount', Math.min(6, (params.drawerCount ?? 1) + 1))
                    }
                    className="w-8 h-full flex items-center justify-center text-sm font-semibold text-[#252019] dark:text-white hover:bg-[#dcd2be] dark:hover:bg-[#343a44] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer border-l border-[#c4b8a1]/40 dark:border-[#383e48]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                  Drawer Layout
                </span>
                <div className="grid grid-cols-2 gap-0.5 p-0.5 h-9 bg-[#dfd5c2] dark:bg-[#313742] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                  {(
                    [
                      { id: 'vertical' as const, label: 'Stacked' },
                      { id: 'horizontal' as const, label: 'Side' },
                    ]
                  ).map((opt) => {
                    const active = (params.drawerLayout ?? 'vertical') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('drawerLayout', opt.id)}
                        className={`text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                            : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <NumericField
                label="Thumb Notch R"
                valueMm={params.thumbNotchRadius}
                unit={params.unit}
                minMm={0}
                maxMm={25}
                stepMm={1}
                onChangeMm={(v) => update('thumbNotchRadius', v)}
              />
              <NumericField
                label="Slide Clearance"
                valueMm={params.fitClearance}
                unit={params.unit}
                minMm={0.2}
                maxMm={3.0}
                stepMm={0.1}
                decimals={params.unit === 'in' ? 3 : 2}
                onChangeMm={(v) => update('fitClearance', v)}
              />
            </div>

            {(params.drawerCount ?? 1) > 1 && (
              <p className="text-[11px] text-[#4d453a] dark:text-[#f2f0ec] bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg px-2.5 py-1.5 leading-snug">
                {params.drawerCount} drawers share one sleeve with {(params.drawerCount ?? 1) - 1} internal divider{(params.drawerCount ?? 1) - 1 > 1 ? 's' : ''}. Configure each drawer&apos;s paper or foam insert in Insert Studio.
              </p>
            )}
          </div>
        )}

        {params.style === 'rte' && (
          <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <NumericField
                label="Thumb Notch R"
                valueMm={params.thumbNotchRadius}
                unit={params.unit}
                minMm={0}
                maxMm={20}
                stepMm={1}
                onChangeMm={(v) => update('thumbNotchRadius', v)}
              />
              <div>
                <span className="text-[11px] font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                  Bottom Closure
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#dfd5c2] dark:bg-[#313742] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                  {[
                    { id: 'tuck' as const, label: 'Tuck End' },
                    { id: 'glued' as const, label: 'Glued Seal' },
                  ].map((opt) => {
                    const active = (params.rteBottomSeal ?? 'tuck') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('rteBottomSeal', opt.id)}
                        className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                            : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            {(params.rteBottomSeal ?? 'tuck') === 'glued' && (
              <p className="text-[11px] text-[#6c4f13] dark:text-[#ffe08a] bg-[#f5ecd1] dark:bg-[#3c2d0f] border border-[#b89543]/55 rounded-lg px-2.5 py-1.5 leading-snug">
                Converts the bottom tuck flap into a tapered glue flap (no lock slits) so the carton opens only from the top tuck lid.
              </p>
            )}
          </div>
        )}

        {params.style === 'reft' && (
          <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
            <div>
              <span className="text-[11px] font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                Front Tuck Lock Style
              </span>
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#dfd5c2] dark:bg-[#313742] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                {[
                  { id: 'tabs' as const, label: '2 Front Lock Tabs' },
                  { id: 'cherry' as const, label: 'Cherry Locks' },
                ].map((opt) => {
                  const active = (params.reftLockType ?? 'tabs') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('reftLockType', opt.id)}
                      className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                          : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-[11px] text-[#4d453a] dark:text-[#f2f0ec] bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg px-2.5 py-1.5 leading-snug">
              {(params.reftLockType ?? 'tabs') === 'cherry'
                ? 'Curved side cherry-lock ears on the front tuck panel fold 90° inward into vertical front-wall lock slots.'
                : 'Two locking tabs on the bottom edge of the front tuck panel fold 90° inward into horizontal front-wall slots.'}
            </p>
          </div>
        )}

        {params.style === 'gable' && (() => {
          const gm = computeGableMetrics(params);
          return (
            <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5 items-end">
                <NumericField
                  label="Gable Peak Height"
                  valueMm={
                    params.gablePeakHeight ??
                    Math.round(Math.max(24, Math.min(params.width * 0.52, 65)))
                  }
                  unit={params.unit}
                  minMm={18}
                  maxMm={Math.min(130, Math.max(48, Math.round(params.width * 1.1)))}
                  stepMm={2}
                  onChangeMm={(v) => update('gablePeakHeight', v)}
                />
                <NumericField
                  label="Handle Height"
                  valueMm={Math.round(gm.handleH * 10) / 10}
                  unit={params.unit}
                  minMm={26}
                  maxMm={90}
                  stepMm={2}
                  onChangeMm={(v) => update('gableHandleHeight', v)}
                />
                <NumericField
                  label="Grip Opening W"
                  valueMm={Math.round(gm.handHoleW * 10) / 10}
                  unit={params.unit}
                  minMm={18}
                  maxMm={gm.maxHandHoleW}
                  stepMm={2}
                  onChangeMm={(v) => update('gableHandleHoleWidth', v)}
                />
                <NumericField
                  label="Grip Opening H"
                  valueMm={Math.round(gm.handHoleH * 10) / 10}
                  unit={params.unit}
                  minMm={10}
                  maxMm={gm.maxHandHoleH}
                  stepMm={1}
                  onChangeMm={(v) => update('gableHandleHoleHeight', v)}
                />
              </div>
              <p className="text-[11px] text-[#4d453a] dark:text-[#f2f0ec] bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg px-2.5 py-1.5 leading-snug">
                Ergonomic grip: {formatDim(gm.handHoleW, params.unit, 0)} × {formatDim(gm.handHoleH, params.unit, 0)} {params.unit} opening · {formatDim(gm.handleTopStrap, params.unit, 1)} {params.unit} top carry strap. End triangles and lock slits auto-adjust to fit.
              </p>
            </div>
          );
        })()}

        {params.style === 'bag' && (
          <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <NumericField
                label="Top Cuff Depth"
                valueMm={params.wrapTurnIn}
                unit={params.unit}
                minMm={18}
                maxMm={80}
                stepMm={2}
                onChangeMm={(v) => update('wrapTurnIn', v)}
              />
              <NumericField
                label="Bottom Overlap"
                valueMm={params.bagBottomOverlap ?? 20}
                unit={params.unit}
                minMm={10}
                maxMm={50}
                stepMm={1}
                onChangeMm={(v) => update('bagBottomOverlap', v)}
              />
              <NumericField
                label="Handle Drop"
                valueMm={params.bagHandleDrop ?? 22}
                unit={params.unit}
                minMm={10}
                maxMm={Math.max(18, params.wrapTurnIn - 4)}
                stepMm={1}
                onChangeMm={(v) => update('bagHandleDrop', v)}
              />
              <NumericField
                label="Handle Spacing"
                valueMm={params.bagHandleSpacing ?? 110}
                unit={params.unit}
                minMm={30}
                maxMm={Math.max(50, params.length - 30)}
                stepMm={5}
                onChangeMm={(v) => update('bagHandleSpacing', v)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-end">
              <NumericField
                label="Hole Radius"
                valueMm={params.bagHandleHoleRadius ?? 3}
                unit={params.unit}
                minMm={1.5}
                maxMm={8}
                stepMm={0.5}
                decimals={params.unit === 'in' ? 3 : 1}
                onChangeMm={(v) => update('bagHandleHoleRadius', v)}
              />
              <div>
                <span className="text-[11px] font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                  Cord Color
                </span>
                <div className="flex items-center gap-1 h-9 px-1.5 bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                  {BAG_CORD_SWATCHES.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      title={sw}
                      onClick={() => update('bagHandleColor', sw)}
                      className={`w-4 h-4 rounded-full border cursor-pointer shrink-0 ${
                        (params.bagHandleColor ?? '#7c2d12').toLowerCase() === sw.toLowerCase()
                          ? 'border-[#252019] dark:border-white ring-1 ring-[#5d4d38] scale-110'
                          : 'border-[#c4b8a1]/45 dark:border-[#3a404a] hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Paper bag handle cord color"
                    value={params.bagHandleColor ?? '#7c2d12'}
                    onChange={(e) => update('bagHandleColor', e.target.value)}
                    className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer p-0 ml-auto shrink-0"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </CollapsiblePanel>

      {/* Medium Priority: Optional Preview Window Cutout */}
      <CollapsiblePanel
        panelId="sidebar.windowCutout"
        title="Preview Window Cutout"
        priority="high"
        summary={
          params.windowEnabled
            ? activeWinShape === 'circle'
              ? `Circle Ø${formatDim(winCircleDia, params.unit, 0)} ${params.unit}`
              : `${formatDim(curWinL, params.unit, 0)}×${formatDim(curWinW, params.unit, 0)} ${params.unit}`
            : 'Off'
        }
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec]">Die-Cut Window</div>
            <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
              {params.windowEnabled ? 'Punched into CAD, Wrap & 3D' : 'Solid opaque panel'}
            </div>
          </div>
          <div
            className="grid grid-cols-2 p-0.5 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/40 dark:border-[#383e48] shrink-0"
            role="group"
            aria-label="Enable preview window cutout"
          >
            <button
              type="button"
              aria-pressed={!params.windowEnabled}
              onClick={() => update('windowEnabled', false)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                !params.windowEnabled
                  ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                  : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
              }`}
            >
              Off
            </button>
            <button
              type="button"
              aria-pressed={Boolean(params.windowEnabled)}
              onClick={() => {
                const targetPanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
                const nextB = getEffectiveWindowPanelSize({ ...params, windowPanel: targetPanel });
                const mrg = Math.min(5, nextB.panelW * 0.18, nextB.panelH * 0.18);
                const mL = Math.max(8, nextB.panelW - mrg * 2);
                const mW = Math.max(8, nextB.panelH - mrg * 2);
                onChangeParams({
                  ...params,
                  windowEnabled: true,
                  windowPanel: targetPanel,
                  windowShape: params.windowShape ?? 'rect',
                  windowLength: Math.min(mL, Math.max(8, params.windowLength ?? Math.round(mL * 0.55))),
                  windowWidth: Math.min(mW, Math.max(8, params.windowWidth ?? Math.round(mW * 0.55))),
                  windowOffsetX: params.windowOffsetX ?? 0,
                  windowOffsetY: params.windowOffsetY ?? 0,
                  windowFilm: params.windowFilm !== false,
                });
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                params.windowEnabled
                  ? 'bg-[#5d4d38] dark:bg-[#8a6534] text-[#faf6ed] shadow-xs'
                  : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
              }`}
            >
              On
            </button>
          </div>
        </div>

        {params.windowEnabled && (
          <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b] space-y-2.5">
            <div className={`grid ${isBag ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
              <div>
                <span className="text-[11px] font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                  Window Shape
                </span>
                <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-[#dfd5c2] dark:bg-[#313742] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                  {(
                    [
                      { id: 'rect' as const, label: 'Rect' },
                      { id: 'circle' as const, label: 'Circle' },
                    ]
                  ).map((opt) => {
                    const active = activeWinShape === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('windowShape', opt.id)}
                        className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                            : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!isBag && (
                <div>
                  <span className="text-[11px] font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
                    Target Panel
                  </span>
                  <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-[#dfd5c2] dark:bg-[#313742] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                    {(
                      [
                        {
                          id: 'top' as const,
                          label:
                            params.style === 'drawer'
                              ? 'Sleeve Top'
                              : params.style === 'gable'
                                ? 'Roof Slope'
                                : 'Top Lid',
                        },
                        {
                          id: 'front' as const,
                          label: params.style === 'drawer' ? 'Side Wall' : 'Front',
                        },
                      ]
                    ).map((opt) => {
                      const active = windowBounds.panel === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onChangeParams({
                              ...params,
                              windowPanel: opt.id,
                            })
                          }
                          className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                              : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <NumericField
                label={activeWinShape === 'circle' ? 'Length / Ø' : 'Window Length'}
                valueMm={activeWinShape === 'circle' ? winCircleDia : curWinL}
                unit={params.unit}
                minMm={6}
                maxMm={activeWinShape === 'circle' ? Math.min(winMaxL, winMaxW) : winMaxL}
                stepMm={2}
                decimals={params.unit === 'in' ? 3 : 1}
                onChangeMm={(v) => {
                  if (activeWinShape === 'circle') {
                    onChangeParams({ ...params, windowLength: v, windowWidth: v });
                  } else {
                    update('windowLength', v);
                  }
                }}
              />
              <NumericField
                label={activeWinShape === 'circle' ? 'Width / Ø' : 'Window Width'}
                valueMm={activeWinShape === 'circle' ? winCircleDia : curWinW}
                unit={params.unit}
                minMm={6}
                maxMm={activeWinShape === 'circle' ? Math.min(winMaxL, winMaxW) : winMaxW}
                stepMm={2}
                decimals={params.unit === 'in' ? 3 : 1}
                onChangeMm={(v) => {
                  if (activeWinShape === 'circle') {
                    onChangeParams({ ...params, windowLength: v, windowWidth: v });
                  } else {
                    update('windowWidth', v);
                  }
                }}
              />
              <NumericField
                label="Pos X Offset"
                valueMm={Math.max(-winMaxOffX, Math.min(winMaxOffX, params.windowOffsetX ?? 0))}
                unit={params.unit}
                minMm={-winMaxOffX}
                maxMm={winMaxOffX}
                stepMm={1}
                decimals={params.unit === 'in' ? 3 : 1}
                disabled={winMaxOffX < 0.5}
                onChangeMm={(v) => update('windowOffsetX', v)}
              />
              <NumericField
                label="Pos Y Offset"
                valueMm={Math.max(-winMaxOffY, Math.min(winMaxOffY, params.windowOffsetY ?? 0))}
                unit={params.unit}
                minMm={-winMaxOffY}
                maxMm={winMaxOffY}
                stepMm={1}
                decimals={params.unit === 'in' ? 3 : 1}
                disabled={winMaxOffY < 0.5}
                onChangeMm={(v) => update('windowOffsetY', v)}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex items-center gap-2 text-xs text-[#4d453a] dark:text-[#f2f0ec] cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.windowFilm !== false}
                  onChange={(e) => update('windowFilm', e.target.checked)}
                  className="rounded border-[#c4b8a1]/50 dark:border-[#3f4550] accent-[#5d4d38] dark:accent-[#c99a5b]"
                />
                <span>Clear PET Window Film</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  onChangeParams({
                    ...params,
                    windowOffsetX: 0,
                    windowOffsetY: 0,
                  })
                }
                className="text-[11px] font-medium text-[#5d4d38] dark:text-[#f0c78c] hover:underline cursor-pointer"
              >
                Center
              </button>
            </div>

            <div className="text-[10px] font-mono text-[#6b6152] dark:text-[#d8d4cc] bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/30 dark:border-[#323842] rounded-md px-2 py-1 tabular-nums">
              Max cutout on panel: {formatDim(winMaxL, params.unit, 1)} × {formatDim(winMaxW, params.unit, 1)} {params.unit}
            </div>
          </div>
        )}
      </CollapsiblePanel>

      {/* Low Priority: Material Thickness & Auto-Crease */}
      <CollapsiblePanel
        panelId="sidebar.material"
        title="Material & Auto-Crease"
        priority="low"
        summary={`T=${formatDim(params.boardThickness, params.unit, 2)} ${params.unit}`}
      >
        <label className="block mb-3">
          <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1">
            {isBag
              ? 'Paper Bag Stock Weight / Caliper'
              : isCarton
                ? 'Folding Carton Paperboard Grade'
                : isMailer
                  ? 'Corrugated / Mailer Board Grade'
                  : 'Rigid Greyboard Grade'}
          </span>
          <select
            value={
              activeGrades.some((g) => Math.abs(g.thickness - params.boardThickness) < 0.01)
                ? String(params.boardThickness)
                : 'custom'
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v !== 'custom') {
                const t = parseFloat(v);
                const grade = activeGrades.find((g) => g.thickness === t);
                onChangeParams({
                  ...params,
                  boardThickness: t,
                  materialLabel: grade
                    ? isBag
                      ? `${grade.label} + Twisted Cord Handles`
                      : isCarton || isMailer
                        ? `${grade.label} · Direct Print`
                        : `${grade.label} + Coated Art Wrap`
                    : params.materialLabel,
                });
              }
            }}
            className="w-full h-9 px-2.5 text-xs font-medium text-[#252019] dark:text-white bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b]"
          >
            {activeGrades.map((g) => (
              <option key={g.thickness} value={String(g.thickness)}>
                {g.label}
              </option>
            ))}
            <option value="custom">
              Custom Caliper ({formatDim(params.boardThickness, params.unit, 2)} {params.unit})
            </option>
          </select>
        </label>

        <div className="mb-3">
          <div className="flex items-center justify-between text-xs text-[#4d453a] dark:text-[#f2f0ec] mb-1">
            <span>
              {isBag
                ? 'Paper Stock Caliper (T)'
                : isCarton
                  ? 'Carton Caliper (T)'
                  : isMailer
                    ? 'Mailer Board Caliper (T)'
                    : 'Board Thickness (T)'}
            </span>
            <span className="font-mono tabular-nums text-[#252019] dark:text-white font-medium">
              {formatDim(params.boardThickness, params.unit, 2)} {params.unit}
            </span>
          </div>
          <input
            type="range"
            min={isBag ? 0.15 : isCarton ? 0.25 : isMailer ? 0.4 : 0.8}
            max={isBag ? 1.5 : isCarton ? 0.9 : isMailer ? 3.5 : 4.0}
            step={isSheetStock ? 0.05 : 0.1}
            value={params.boardThickness}
            onChange={(e) => update('boardThickness', parseFloat(e.target.value))}
            className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
          />
        </div>

        {isSheetStock ? (
          <div className="mb-3 p-2.5 bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg text-xs">
            <div className="font-medium text-[#252019] dark:text-white">Steel-Rule Die Creasing</div>
            <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] mt-0.5">
              {isBag
                ? 'Variable-thickness bag stock with 45° bottom gusset V-creases and top cuff fold.'
                : isMailer
                  ? 'Single-sheet corrugated/heavy mailer fold rules with double-wall roll-end lock allowances.'
                  : 'Direct single-sheet carton fold rules (V-groove not used on paperboard).'}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3">
              <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec] block mb-1.5">
                Crease / Milling Method
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#dfd5c2] dark:bg-[#313742] rounded-lg border border-[#c4b8a1]/40 dark:border-[#383e48]">
                {(
                  [
                    { id: 'v-groove', label: '90° V-Groove' },
                    { id: 'double-crease', label: 'Double-Crease' },
                  ] as Array<{ id: CreaseMethod; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => update('creaseMethod', m.id)}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      params.creaseMethod === m.id
                        ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white shadow-xs'
                        : 'text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {params.creaseMethod === 'v-groove' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec]">Groove Angle</span>
                  <select
                    value={params.vGrooveAngle}
                    onChange={(e) => update('vGrooveAngle', parseFloat(e.target.value))}
                    className="h-9 px-2 text-xs font-mono text-[#252019] dark:text-white bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b]"
                  >
                    <option value={90}>90° (Standard)</option>
                    <option value={100}>100° (Soft Wrap)</option>
                    <option value={120}>120° (Thick Foil)</option>
                  </select>
                </label>
                <NumericField
                  label="Outer Web"
                  valueMm={params.vGrooveWeb}
                  unit={params.unit}
                  minMm={0.15}
                  maxMm={Math.max(0.25, params.boardThickness - 0.3)}
                  stepMm={0.05}
                  decimals={params.unit === 'in' ? 3 : 2}
                  onChangeMm={(v) => update('vGrooveWeb', v)}
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4d453a] dark:text-[#f2f0ec]">K-Factor</span>
                  <input
                    type="number"
                    min={0.25}
                    max={0.65}
                    step={0.05}
                    value={params.kFactor}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) update('kFactor', Math.min(0.65, Math.max(0.25, v)));
                    }}
                    className="h-9 px-2.5 text-sm font-mono tabular-nums text-[#252019] dark:text-white bg-[#f4efe4] dark:bg-[#1f2329] border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg focus:outline-none focus:border-[#5d4d38] dark:focus:border-[#c99a5b]"
                  />
                </label>
                <div className="flex flex-col justify-center px-2.5 py-1.5 bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg">
                  <span className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">Score Gap Δ</span>
                  <span className="font-mono text-xs font-semibold text-[#252019] dark:text-white tabular-nums">
                    {formatDim(computedSummary.doubleCreaseGap, params.unit, 2)} {params.unit}
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        <div className="mt-3 pt-3 border-t border-[#c4b8a1]/25 dark:border-[#2d323b]">
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <NumericField
              label="Glue Flap Extent"
              valueMm={params.glueFlapLength}
              unit={params.unit}
              minMm={4}
              maxMm={80}
              stepMm={1}
              decimals={params.unit === 'in' ? 3 : 1}
              disabled={params.includeGlueFlaps === false}
              onChangeMm={(v) => update('glueFlapLength', v)}
            />
            <div className="pb-2">
              <input
                type="range"
                min={4}
                max={60}
                step={0.5}
                disabled={params.includeGlueFlaps === false}
                value={Math.min(60, params.glueFlapLength)}
                onChange={(e) => update('glueFlapLength', parseFloat(e.target.value))}
                aria-label="Glue flap extent slider"
                className={`w-full accent-[#5d4d38] dark:accent-[#c99a5b] ${
                  params.includeGlueFlaps === false ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                }`}
              />
            </div>
          </div>
          {params.includeGlueFlaps === false && (
            <div className="mt-1.5 text-[11px] text-[#6b6152] dark:text-[#d8d4cc]">
              Glue flaps are disabled in Box Architecture.
            </div>
          )}
        </div>

        <div className="mt-3 p-2.5 bg-[#efe9dc]/90 dark:bg-[#23272e]/92 border border-[#c4b8a1]/40 dark:border-[#383e48] rounded-lg text-xs">
          <div className="flex items-center justify-between text-[#4d453a] dark:text-[#f2f0ec]">
            <span>{params.creaseMethod === 'v-groove' ? 'V-Groove Kerf Width' : '90° Bend Allowance'}</span>
            <span className="font-mono font-semibold text-[#252019] dark:text-white tabular-nums">
              {formatDim(
                params.creaseMethod === 'v-groove'
                  ? computedSummary.vGrooveKerf
                  : computedSummary.bendAllowance,
                params.unit,
                2
              )}{' '}
              {params.unit}
            </span>
          </div>
          <div className="flex items-center justify-between text-[#4d453a] dark:text-[#f2f0ec] mt-1">
            <span>{params.creaseMethod === 'v-groove' ? 'Milled Cut Depth' : 'Wall Outer Offset'}</span>
            <span className="font-mono font-semibold text-[#252019] dark:text-white tabular-nums">
              {formatDim(
                params.creaseMethod === 'v-groove'
                  ? computedSummary.vGrooveDepth
                  : params.boardThickness,
                params.unit,
                2
              )}{' '}
              {params.unit}
            </span>
          </div>
        </div>
      </CollapsiblePanel>

      {/* Low Priority: Overwrap & Bleed */}
      <CollapsiblePanel
        panelId="sidebar.overwrap"
        title={
          isBag
            ? 'Bag Print & Bleed'
            : isCarton
              ? 'Carton Print & Bleed'
              : isMailer
                ? 'Mailer Print & Bleed'
                : 'Overwrap & Bleed'
        }
        priority="low"
        summary={
          isSheetStock
            ? `Bleed ${formatDim(params.bleed, params.unit, 1)}`
            : params.includeWrap
              ? `Wrap ${formatDim(params.wrapThickness, params.unit, 2)} · Bleed ${formatDim(params.bleed, params.unit, 1)}`
              : 'No wrap'
        }
      >
        {!isSheetStock && (
          <label className="inline-flex items-center gap-2 text-xs text-[#4d453a] dark:text-[#f2f0ec] mb-3 cursor-pointer">
            <input
              type="checkbox"
              checked={params.includeWrap}
              onChange={(e) => update('includeWrap', e.target.checked)}
              className="rounded border-[#c4b8a1]/50 dark:border-[#3f4550] accent-[#5d4d38] dark:accent-[#c99a5b]"
            />
            <span>Include Wrap Sheet</span>
          </label>
        )}

        {isSheetStock ? (
          <div className="grid grid-cols-2 gap-2.5 items-center">
            <NumericField
              label="Print Bleed"
              valueMm={params.bleed}
              unit={params.unit}
              minMm={0}
              maxMm={10}
              stepMm={0.5}
              decimals={params.unit === 'in' ? 3 : 1}
              onChangeMm={(v) => update('bleed', v)}
            />
            <div className="text-[11px] text-[#6b6152] dark:text-[#d8d4cc] leading-snug">
              Graphics print directly on the {isBag ? 'bag' : isMailer ? 'mailer' : 'carton'} sheet in Wrap Studio.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <NumericField
              label="Wrap T"
              valueMm={params.wrapThickness}
              unit={params.unit}
              minMm={0.05}
              maxMm={1.0}
              stepMm={0.05}
              decimals={params.unit === 'in' ? 3 : 2}
              onChangeMm={(v) => update('wrapThickness', v)}
            />
            <NumericField
              label="Turn-In"
              valueMm={params.wrapTurnIn}
              unit={params.unit}
              minMm={8}
              maxMm={35}
              stepMm={1}
              onChangeMm={(v) => update('wrapTurnIn', v)}
            />
            <NumericField
              label="Bleed"
              valueMm={params.bleed}
              unit={params.unit}
              minMm={0}
              maxMm={10}
              stepMm={0.5}
              decimals={params.unit === 'in' ? 3 : 1}
              onChangeMm={(v) => update('bleed', v)}
            />
          </div>
        )}
      </CollapsiblePanel>
    </aside>
  );
}
