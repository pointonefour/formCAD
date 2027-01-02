import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Trash2,
  X,
} from 'lucide-react';
import {
  BoxParams,
  BoxStyle,
  CreaseMethod,
  GeneratedDieline,
  PartScope,
  Unit,
} from '../types/dieline';
import {
  BAG_GRADES,
  BOARD_GRADES,
  CARTON_GRADES,
  MAILER_GRADES,
  computePillowMetrics,
  formatDim,
  fromUnit,
  getDefaultWindowPanel,
  getEffectiveWindowPanelSize,
  toUnit,
} from '../engine/presets';
import { DielineIssue } from '../engine/dielineValidator';

export type WorkStage = 'define' | 'engineer' | 'check';

interface StageDrawerProps {
  stage: WorkStage | null;
  params: BoxParams;
  scope: PartScope;
  dieline: GeneratedDieline;
  issues: DielineIssue[];
  focusedIssueId: string | null;
  onSelectStage: (stage: WorkStage | null) => void;
  onChangeParams: (next: BoxParams) => void;
  onChangeScope: (scope: PartScope) => void;
  onFocusIssue: (issueId: string) => void;
  onOpenExport: () => void;
  onDeleteProject?: () => void;
  embedded?: boolean;
}

const STYLE_OPTIONS: Array<{ id: BoxStyle; label: string; note: string }> = [
  { id: 'telescoping', label: 'Lid & Base', note: '2-piece telescoping' },
  { id: 'shoulder', label: 'Shoulder / Neck', note: 'Collar reveal' },
  { id: 'magnetic', label: 'Magnetic Clamshell', note: 'Hinged spine' },
  { id: 'drawer', label: 'Drawer & Sleeve', note: 'Slide tray' },
  { id: 'rte', label: 'Reverse Tuck (RTE)', note: 'Folding carton' },
  { id: 'ste', label: 'Straight Tuck (STE)', note: 'Same-side tuck' },
  { id: 'crashlock', label: 'Crash-Lock Bottom', note: 'Auto-lock + hang tab' },
  { id: 'rsc', label: 'RSC Shipping (0201)', note: 'Regular slotted' },
  { id: 'reft', label: 'Roll-End Mailer', note: 'E-flute / shipping' },
  { id: 'gable', label: 'Gable Carry', note: 'Handle box' },
  { id: 'bag', label: 'Paper Bag', note: 'Gusseted tote' },
  { id: 'cylinder', label: 'Cylinder Tube', note: 'Round telescoping' },
  { id: 'pillow', label: 'Pillow Box', note: 'Curved end tuck' },
  { id: 'polygon', label: 'Hexagon / Octagon', note: '6 or 8 sided' },
  { id: 'pizza', label: 'Pizza Box (0426)', note: 'Flat hinged lid' },
];

interface NumberInputProps {
  label: string;
  valueMm: number;
  unit: Unit;
  minMm: number;
  maxMm: number;
  stepMm?: number;
  decimals?: number;
  disabled?: boolean;
  onChangeMm: (mm: number) => void;
}

function NumberInput({
  label,
  valueMm,
  unit,
  minMm,
  maxMm,
  stepMm = 1,
  decimals,
  disabled = false,
  onChangeMm,
}: NumberInputProps) {
  const dec = decimals ?? (unit === 'in' ? 3 : 1);
  const fmt = (mm: number) => String(Number(toUnit(mm, unit).toFixed(dec)));
  const [draft, setDraft] = useState(() => fmt(valueMm));
  const [focused, setFocused] = useState(false);

  const commit = () => {
    const parsed = parseFloat(draft);
    if (Number.isNaN(parsed)) {
      setDraft(fmt(valueMm));
      return;
    }
    const clamped = Math.min(maxMm, Math.max(minMm, fromUnit(parsed, unit)));
    onChangeMm(clamped);
    setDraft(fmt(clamped));
  };

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9] flex items-center justify-between">
        <span>{label}</span>
        <span className="font-mono text-[11px] text-[#596982] dark:text-[#c2cde1]">{unit}</span>
      </span>
      <input
        type="number"
        value={focused ? draft : fmt(valueMm)}
        step={unit === 'in' ? Number((stepMm / 25.4).toFixed(3)) : stepMm}
        disabled={disabled}
        onFocus={(e) => {
          setDraft(fmt(valueMm));
          setFocused(true);
          e.target.select();
        }}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          const parsed = parseFloat(raw);
          if (!Number.isNaN(parsed)) {
            const mm = fromUnit(parsed, unit);
            if (mm >= minMm && mm <= maxMm) onChangeMm(mm);
          }
        }}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="w-full h-10 px-3 text-sm font-mono tabular-nums font-medium text-[#182139] dark:text-white bg-[#e9eef7] dark:bg-[#141a2b] border border-[#cbd4e5] dark:border-[#34425d] rounded-lg focus:bg-white dark:focus:bg-[#262b33] focus:border-[#304bb6] dark:focus:border-[#91a5ff] focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
      />
    </label>
  );
}

export function StageDrawer({
  stage,
  params,
  scope,
  dieline,
  issues,
  focusedIssueId,
  onSelectStage,
  onChangeParams,
  onChangeScope,
  onFocusIssue,
  onOpenExport,
  onDeleteProject,
  embedded = false,
}: StageDrawerProps) {
  const [defineAdvanced, setDefineAdvanced] = useState(false);
  const [engineerAdvanced, setEngineerAdvanced] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const lastStageRef = useRef<WorkStage>('define');
  if (stage !== null) {
    lastStageRef.current = stage;
  }
  const isOpen = stage !== null;
  const displayStage = stage ?? lastStageRef.current;

  const update = <K extends keyof BoxParams>(key: K, val: BoxParams[K]) => {
    onChangeParams({ ...params, [key]: val });
  };

  const isCarton =
    params.style === 'rte' ||
    params.style === 'ste' ||
    params.style === 'crashlock' ||
    params.style === 'gable' ||
    params.style === 'pillow' ||
    params.style === 'polygon';
  const isBag = params.style === 'bag';
  const isMailer = params.style === 'reft' || params.style === 'rsc' || params.style === 'pizza';
  const isSheetStock = isCarton || isBag || isMailer;
  const activeGrades = isBag
    ? BAG_GRADES
    : isCarton
      ? CARTON_GRADES
      : isMailer
        ? MAILER_GRADES
        : BOARD_GRADES;

  const handleSelectStyle = (nextStyle: BoxStyle) => {
    onChangeScope('all');
    if (nextStyle === 'bag' && params.style !== 'bag') {
      onChangeParams({
        ...params,
        style: 'bag',
        boardThickness: params.boardThickness > 1.2 ? 0.35 : Math.max(0.15, params.boardThickness),
        wrapTurnIn: params.wrapTurnIn < 20 ? 42 : params.wrapTurnIn,
        creaseMethod: 'double-crease',
        includeWrap: true,
        windowPanel: 'front',
      });
    } else if (nextStyle === 'rte' && params.style !== 'rte') {
      onChangeParams({
        ...params,
        style: 'rte',
        boardThickness: params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness),
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'ste' && params.style !== 'ste') {
      onChangeParams({
        ...params,
        style: 'ste',
        boardThickness: params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness),
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'crashlock' && params.style !== 'crashlock') {
      onChangeParams({
        ...params,
        style: 'crashlock',
        crashlockHangTab: params.crashlockHangTab ?? true,
        crashlockHangTabHeight: params.crashlockHangTabHeight ?? 28,
        crashlockHangSlotShape: params.crashlockHangSlotShape ?? 'round',
        boardThickness: params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness),
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'rsc' && params.style !== 'rsc') {
      onChangeParams({
        ...params,
        style: 'rsc',
        boardThickness:
          params.boardThickness < 1.0 || params.boardThickness > 5.0 ? 3.0 : params.boardThickness,
        glueFlapLength: params.glueFlapLength < 20 ? 32 : params.glueFlapLength,
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'reft' && params.style !== 'reft') {
      onChangeParams({
        ...params,
        style: 'reft',
        boardThickness:
          params.boardThickness < 0.4 || params.boardThickness > 3.2 ? 1.5 : params.boardThickness,
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'gable' && params.style !== 'gable') {
      onChangeParams({
        ...params,
        style: 'gable',
        boardThickness: params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness),
        creaseMethod: 'double-crease',
        includeWrap: false,
        windowPanel: 'front',
      });
    } else if (nextStyle === 'cylinder' && params.style !== 'cylinder') {
      onChangeParams({
        ...params,
        style: 'cylinder',
        length: Math.max(40, params.length),
        width: Math.max(40, params.length),
        height: Math.max(40, params.height),
        lidHeight: Math.max(25, Math.min(params.height, params.lidHeight || 50)),
        boardThickness: params.boardThickness < 1.0 ? 2.0 : params.boardThickness,
        creaseMethod: 'double-crease',
        includeWrap: true,
      });
    } else if (nextStyle === 'pillow' && params.style !== 'pillow') {
      onChangeParams({
        ...params,
        style: 'pillow',
        boardThickness: params.boardThickness >= 0.9 ? 0.4 : Math.max(0.25, params.boardThickness),
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'polygon' && params.style !== 'polygon') {
      onChangeParams({
        ...params,
        style: 'polygon',
        polygonSides: params.polygonSides ?? 6,
        width: params.length,
        boardThickness: params.boardThickness >= 0.9 ? 0.45 : Math.max(0.25, params.boardThickness),
        creaseMethod: 'double-crease',
        includeWrap: false,
      });
    } else if (nextStyle === 'pizza' && params.style !== 'pizza') {
      onChangeParams({
        ...params,
        style: 'pizza',
        boardThickness:
          params.boardThickness < 0.8 || params.boardThickness > 4.0 ? 1.5 : params.boardThickness,
        creaseMethod: 'double-crease',
        includeWrap: false,
        windowPanel: 'top',
      });
    } else if (!['rte', 'ste', 'crashlock', 'rsc', 'bag', 'reft', 'gable', 'pillow', 'polygon', 'pizza'].includes(nextStyle) && isSheetStock) {
      onChangeParams({
        ...params,
        style: nextStyle,
        boardThickness: params.boardThickness < 0.8 ? 2.0 : params.boardThickness,
        includeWrap: true,
      });
    } else {
      update('style', nextStyle);
    }
  };

  const scopeOptions: Array<{ id: PartScope; label: string }> =
    params.style === 'telescoping'
      ? [
          { id: 'all', label: 'All' },
          { id: 'primary', label: 'Base' },
          { id: 'secondary', label: 'Lid' },
        ]
      : params.style === 'shoulder'
        ? [
            { id: 'all', label: 'All' },
            { id: 'primary', label: 'Base' },
            { id: 'secondary', label: 'Lid' },
            { id: 'tertiary', label: 'Neck' },
          ]
        : params.style === 'magnetic'
          ? [
              { id: 'all', label: 'All' },
              { id: 'primary', label: 'Tray' },
              { id: 'secondary', label: 'Case' },
            ]
          : params.style === 'drawer'
            ? [
                { id: 'all', label: 'All' },
                { id: 'primary', label: 'Drawer' },
                { id: 'secondary', label: 'Sleeve' },
              ]
            : [];

  const comp = dieline.compensationSummary;
  const u = params.unit;
  const winBounds = getEffectiveWindowPanelSize(params);

  return (
    <aside
      aria-label={`${displayStage} controls`}
      aria-hidden={!isOpen}
      style={
        embedded
          ? {
              transform: isOpen ? 'translateX(0)' : 'translateX(16px)',
            }
          : {
              transform: isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
            }
      }
      className={
        embedded
          ? `w-[336px] shrink-0 h-full bg-transparent border-l border-[#cbd4e5]/80 dark:border-[#34425d] flex flex-col overflow-hidden fc-slide-drawer ${
              isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`
          : `fixed inset-x-0 bottom-0 w-full max-h-[74dvh] pb-[env(safe-area-inset-bottom)] z-50 studio-panel rounded-t-2xl border-b-0 flex flex-col overflow-hidden fc-slide-drawer ${
              isOpen ? 'opacity-100 visible pointer-events-auto' : 'opacity-0 invisible pointer-events-none'
            }`
      }
    >
      {!embedded && (
        <div className="pt-2 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[#cbd4e5] dark:bg-[#343a44]" />
        </div>
      )}
      {/* Stage Switcher Header */}
      <div className="px-4 py-3 border-b border-[#cbd4e5] dark:border-[#34425d] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg" role="tablist">
          {(
            [
              { id: 'define' as const, label: 'Define' },
              { id: 'engineer' as const, label: 'Engineer' },
              {
                id: 'check' as const,
                label: issues.length > 0 ? `Check (${issues.length})` : 'Check',
              },
            ]
          ).map((tab) => {
            const active = displayStage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectStage(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                    : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onSelectStage(null)}
          aria-label="Close panel"
          className="p-1.5 rounded-lg text-[#596982] dark:text-[#c2cde1] hover:text-[#182139] dark:hover:text-white hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Stage Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {displayStage === 'define' && (
          <>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#182139] dark:text-white">Dimensions & structure</h2>
              <p className="text-xs text-[#596982] dark:text-[#c2cde1]">Internal usable cavity measurements.</p>
            </div>

            {/* Project name right up front so saving & exports follow it */}
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Project name</span>
              <input
                type="text"
                value={params.partName}
                onChange={(e) => update('partName', e.target.value)}
                placeholder="Untitled Box"
                className="h-9 px-3 text-sm font-medium text-[#182139] dark:text-white bg-[#e9eef7] dark:bg-[#141a2b] border border-[#cbd4e5] dark:border-[#34425d] rounded-lg focus:bg-white dark:focus:bg-[#262b33] focus:border-[#304bb6] dark:focus:border-[#91a5ff] focus:outline-none"
              />
            </label>

            {/* Unit toggle */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Units</span>
              <div className="inline-flex p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                {(['mm', 'in'] as Unit[]).map((unitOpt) => (
                  <button
                    key={unitOpt}
                    type="button"
                    onClick={() => update('unit', unitOpt)}
                    className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                      params.unit === unitOpt
                        ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                        : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                    }`}
                  >
                    {unitOpt}
                  </button>
                ))}
              </div>
            </div>

            {/* 3 core dimensions */}
            <div className="grid grid-cols-3 gap-2.5">
              <NumberInput
                label="Length"
                valueMm={params.length}
                unit={u}
                minMm={20}
                maxMm={1200}
                stepMm={5}
                onChangeMm={(v) => update('length', v)}
              />
              <NumberInput
                label="Width"
                valueMm={params.width}
                unit={u}
                minMm={20}
                maxMm={1200}
                stepMm={5}
                onChangeMm={(v) => update('width', v)}
              />
              <NumberInput
                label="Height"
                valueMm={params.height}
                unit={u}
                minMm={10}
                maxMm={500}
                stepMm={5}
                onChangeMm={(v) => update('height', v)}
              />
            </div>

            {/* Style selector — compact select to avoid Pacdora card grids */}
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Box style</span>
              <select
                value={params.style}
                onChange={(e) => handleSelectStyle(e.target.value as BoxStyle)}
                className="w-full h-10 px-3 text-sm font-medium text-[#182139] dark:text-white bg-[#e9eef7] dark:bg-[#141a2b] border border-[#cbd4e5] dark:border-[#34425d] rounded-lg focus:bg-white dark:focus:bg-[#262b33] focus:border-[#304bb6] dark:focus:border-[#91a5ff] focus:outline-none"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} — {opt.note}
                  </option>
                ))}
              </select>
            </label>

            {/* Primary style-specific value (keeps total visible controls around 5-7) */}
            {(params.style === 'telescoping' || params.style === 'shoulder') && (
              <div className="grid grid-cols-2 gap-2.5">
                <NumberInput
                  label="Lid depth"
                  valueMm={params.lidHeight}
                  unit={u}
                  minMm={12}
                  maxMm={250}
                  stepMm={2}
                  onChangeMm={(v) => update('lidHeight', v)}
                />
                {params.style === 'shoulder' ? (
                  <NumberInput
                    label="Neck reveal"
                    valueMm={params.shoulderReveal}
                    unit={u}
                    minMm={4}
                    maxMm={60}
                    stepMm={1}
                    onChangeMm={(v) => update('shoulderReveal', v)}
                  />
                ) : (
                  <NumberInput
                    label="Fit clearance"
                    valueMm={params.fitClearance}
                    unit={u}
                    minMm={0.1}
                    maxMm={3}
                    stepMm={0.1}
                    decimals={u === 'in' ? 3 : 2}
                    onChangeMm={(v) => update('fitClearance', v)}
                  />
                )}
              </div>
            )}

            {params.style === 'magnetic' && (
              <NumberInput
                label="Magnetic flap"
                valueMm={params.magneticFlap}
                unit={u}
                minMm={22}
                maxMm={120}
                stepMm={2}
                onChangeMm={(v) => update('magneticFlap', v)}
              />
            )}

            {params.style === 'drawer' && (
              <div className="grid grid-cols-2 gap-2.5">
                <NumberInput
                  label="Drawers"
                  valueMm={params.drawerCount ?? 1}
                  unit="mm"
                  minMm={1}
                  maxMm={6}
                  stepMm={1}
                  decimals={0}
                  onChangeMm={(v) => update('drawerCount', Math.round(v))}
                />
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Layout</span>
                  <div className="grid grid-cols-2 p-0.5 h-10 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                    {(['vertical', 'horizontal'] as const).map((layout) => (
                      <button
                        key={layout}
                        type="button"
                        onClick={() => update('drawerLayout', layout)}
                        className={`text-xs font-medium rounded-md cursor-pointer ${
                          (params.drawerLayout ?? 'vertical') === layout
                            ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                            : 'text-[#43516a] dark:text-[#e8eef9]'
                        }`}
                      >
                        {layout === 'vertical' ? 'Stack' : 'Side'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {params.style === 'rte' && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Bottom closure</span>
                <div className="grid grid-cols-2 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                  {[
                    { id: 'tuck' as const, label: 'Tuck end' },
                    { id: 'glued' as const, label: 'Glued seal' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('rteBottomSeal', opt.id)}
                      className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                        (params.rteBottomSeal ?? 'tuck') === opt.id
                          ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                          : 'text-[#43516a] dark:text-[#e8eef9]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {params.style === 'reft' && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Front lock style</span>
                <div className="grid grid-cols-2 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                  {[
                    { id: 'tabs' as const, label: 'Lock tabs' },
                    { id: 'cherry' as const, label: 'Cherry locks' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('reftLockType', opt.id)}
                      className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                        (params.reftLockType ?? 'tabs') === opt.id
                          ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                          : 'text-[#43516a] dark:text-[#e8eef9]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {params.style === 'polygon' && (
              <div className="flex flex-col gap-2 p-3 rounded-lg bg-[#dce4f2]/55 dark:bg-[#23272e] border border-[#cbd4e5] dark:border-[#34425d]">
                <span className="text-xs font-medium text-[#182139] dark:text-white">
                  Polygon sides
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                  {([6, 8] as const).map((sides) => (
                    <button
                      key={sides}
                      type="button"
                      onClick={() => update('polygonSides', sides)}
                      className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                        (params.polygonSides ?? 6) === sides
                          ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                          : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                      }`}
                    >
                      {sides === 6 ? '6 Sides (Hex)' : '8 Sides (Oct)'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {params.style === 'pillow' && (() => {
              const pm = computePillowMetrics(params);
              const curR = Math.round(pm.arcR);
              return (
                <div className="flex flex-col gap-2.5 p-3 rounded-lg bg-[#dce4f2]/55 dark:bg-[#23272e] border border-[#cbd4e5] dark:border-[#34425d]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#182139] dark:text-white">End arc radius</span>
                    <span className="font-mono text-[11px] text-[#43516a] dark:text-[#e8eef9] tabular-nums">
                      R {formatDim(curR, params.unit, 0)} {params.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={pm.minArcR}
                    max={pm.maxArcR}
                    step={1}
                    value={Math.max(pm.minArcR, Math.min(pm.maxArcR, curR))}
                    onChange={(e) => update('pillowArcRadius', Number(e.target.value))}
                    className="w-full accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <NumberInput
                      label="Arc radius (R)"
                      valueMm={curR}
                      unit={params.unit}
                      minMm={pm.minArcR}
                      maxMm={pm.maxArcR}
                      stepMm={1}
                      onChangeMm={(v) => update('pillowArcRadius', v)}
                    />
                    <NumberInput
                      label="Thumb notch"
                      valueMm={pm.notchR}
                      unit={params.unit}
                      minMm={0}
                      maxMm={14}
                      stepMm={0.5}
                      onChangeMm={(v) => update('thumbNotchRadius', v)}
                    />
                  </div>
                </div>
              );
            })()}

            {params.style === 'pizza' && (
              <div className="flex flex-col gap-2.5 p-3 rounded-lg bg-[#dce4f2]/55 dark:bg-[#23272e] border border-[#cbd4e5] dark:border-[#34425d]">
                <span className="text-xs font-medium text-[#182139] dark:text-white">
                  Pizza box style
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                  {(
                    [
                      { id: 'standard' as const, label: 'Standard 0426' },
                      { id: 'self-locking' as const, label: 'Self-Locking' },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('pizzaVariant', opt.id)}
                      className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                        (params.pizzaVariant ?? 'standard') === opt.id
                          ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                          : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between gap-2 cursor-pointer pt-1">
                  <span className="text-xs font-medium text-[#182139] dark:text-white">
                    Rear steam vent holes (×2)
                  </span>
                  <input
                    type="checkbox"
                    checked={params.pizzaVentHoles !== false}
                    onChange={(e) => update('pizzaVentHoles', e.target.checked)}
                    className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                  />
                </label>
              </div>
            )}

            {params.style === 'cylinder' && (
              <div className="p-2.5 rounded-lg bg-[#dce4f2]/55 dark:bg-[#23272e] border border-[#cbd4e5] dark:border-[#34425d] text-[11px] text-[#303e59] dark:text-[#e8eef9]">
                Round tube diameter: <span className="font-mono font-semibold">{Math.round(Math.min(params.length, params.width) * 10) / 10} mm</span> (radius{' '}
                <span className="font-mono font-semibold">{Math.round((Math.min(params.length, params.width) / 2) * 10) / 10} mm</span>). Length &amp; Width control outer diameter.
              </div>
            )}

            {params.style === 'rsc' && (
              <div className="flex flex-col gap-3 p-3 rounded-lg bg-[#dce4f2]/55 dark:bg-[#23272e] border border-[#cbd4e5] dark:border-[#34425d]">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-medium text-[#182139] dark:text-white">
                    Two-hand carry slots (short sides)
                  </span>
                  <input
                    type="checkbox"
                    checked={params.rscHandHoldsEnabled !== false}
                    onChange={(e) => update('rscHandHoldsEnabled', e.target.checked)}
                    className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                  />
                </label>
                {params.rscHandHoldsEnabled !== false && (
                  <div className="grid grid-cols-3 gap-2">
                    <NumberInput
                      label="Width"
                      valueMm={params.rscHandleWidth ?? Math.min(72, Math.round(params.width * 0.36))}
                      unit={params.unit}
                      minMm={20}
                      maxMm={Math.max(20, params.width - 16)}
                      stepMm={1}
                      onChangeMm={(v) => update('rscHandleWidth', v)}
                    />
                    <NumberInput
                      label="Height"
                      valueMm={params.rscHandleHeight ?? Math.min(24, Math.round(params.height * 0.14))}
                      unit={params.unit}
                      minMm={10}
                      maxMm={Math.max(10, Math.min(54, params.height - 16))}
                      stepMm={1}
                      onChangeMm={(v) => update('rscHandleHeight', v)}
                    />
                    <NumberInput
                      label="Offset Y"
                      valueMm={params.rscHandleOffsetY ?? Math.round(-params.height * 0.14)}
                      unit={params.unit}
                      minMm={-Math.round(params.height * 0.4)}
                      maxMm={Math.round(params.height * 0.4)}
                      stepMm={1}
                      onChangeMm={(v) => update('rscHandleOffsetY', v)}
                    />
                  </div>
                )}
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-medium text-[#182139] dark:text-white">
                    Top inner flap carry slots
                  </span>
                  <input
                    type="checkbox"
                    checked={params.rscFlapHandlesEnabled !== false}
                    onChange={(e) => update('rscFlapHandlesEnabled', e.target.checked)}
                    className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                  />
                </label>
                <div className="pt-2 border-t border-[#cbd4e5]/70 dark:border-[#34425d] flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-medium text-[#182139] dark:text-white">
                      Bottom corner slots (long faces)
                    </span>
                    <input
                      type="checkbox"
                      checked={params.rscCornerSlotsEnabled !== false}
                      onChange={(e) => update('rscCornerSlotsEnabled', e.target.checked)}
                      className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                    />
                  </label>
                  {params.rscCornerSlotsEnabled !== false && (
                    <div className="grid grid-cols-2 gap-2">
                      <NumberInput
                        label="Slot width"
                        valueMm={params.rscCornerSlotWidth ?? Math.min(34, Math.round(params.length * 0.12))}
                        unit={params.unit}
                        minMm={14}
                        maxMm={Math.max(14, Math.min(100, Math.round(params.length * 0.34)))}
                        stepMm={1}
                        onChangeMm={(v) => update('rscCornerSlotWidth', v)}
                      />
                      <NumberInput
                        label="Slot height"
                        valueMm={params.rscCornerSlotHeight ?? Math.min(14, Math.round(params.height * 0.09))}
                        unit={params.unit}
                        minMm={8}
                        maxMm={Math.max(8, Math.min(44, Math.round(params.height * 0.28)))}
                        stepMm={1}
                        onChangeMm={(v) => update('rscCornerSlotHeight', v)}
                      />
                      <NumberInput
                        label="Inset X"
                        valueMm={params.rscCornerSlotInsetX ?? 35}
                        unit={params.unit}
                        minMm={12}
                        maxMm={Math.max(12, Math.round(params.length * 0.45))}
                        stepMm={1}
                        onChangeMm={(v) => update('rscCornerSlotInsetX', v)}
                      />
                      <NumberInput
                        label="Inset Y"
                        valueMm={params.rscCornerSlotInsetY ?? 25}
                        unit={params.unit}
                        minMm={10}
                        maxMm={Math.max(10, Math.round(params.height * 0.85))}
                        stepMm={1}
                        onChangeMm={(v) => update('rscCornerSlotInsetY', v)}
                      />
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[#53627b] dark:text-[#a8b0bc] leading-snug">
                  Drag the amber slot gizmos directly on the 2D dieline to resize or reposition.
                </p>
              </div>
            )}

            {params.style === 'crashlock' && (
              <div className="flex flex-col gap-3 p-3 rounded-lg bg-[#dce4f2]/55 dark:bg-[#23272e] border border-[#cbd4e5] dark:border-[#34425d]">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-medium text-[#182139] dark:text-white">
                    Hanging slot flap (peg display)
                  </span>
                  <input
                    type="checkbox"
                    checked={params.crashlockHangTab !== false}
                    onChange={(e) => update('crashlockHangTab', e.target.checked)}
                    className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                  />
                </label>
                {params.crashlockHangTab !== false && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">
                        Slot cutout shape
                      </span>
                      <div className="grid grid-cols-2 p-0.5 bg-[#c7d2e8] dark:bg-[#181b20] rounded-lg">
                        {[
                          { id: 'round' as const, label: 'Round hole' },
                          { id: 'euro' as const, label: 'Euro slot' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => update('crashlockHangSlotShape', opt.id)}
                            className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                              (params.crashlockHangSlotShape ?? 'round') === opt.id
                                ? 'bg-white dark:bg-[#2a2f38] text-[#182139] dark:text-white shadow-xs'
                                : 'text-[#43516a] dark:text-[#c4cee2] hover:text-[#182139] dark:hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <NumberInput
                      label="Hanging flap height"
                      valueMm={params.crashlockHangTabHeight ?? 28}
                      unit={params.unit}
                      minMm={18}
                      maxMm={65}
                      stepMm={1}
                      onChangeMm={(v) => update('crashlockHangTabHeight', v)}
                    />
                  </>
                )}
              </div>
            )}

            {/* Progressive disclosure: Advanced Define options */}
            <div className="pt-4 border-t border-[#cbd4e5] dark:border-[#34425d]">
              <button
                type="button"
                onClick={() => setDefineAdvanced((v) => !v)}
                aria-expanded={defineAdvanced}
                className="w-full flex items-center justify-between text-xs font-medium text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white cursor-pointer"
              >
                <span>Advanced</span>
                {defineAdvanced ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>

              {defineAdvanced && (
                <div className="mt-4 space-y-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Drawing number</span>
                    <input
                      type="text"
                      value={params.partNumber}
                      onChange={(e) => update('partNumber', e.target.value)}
                      className="h-9 px-3 text-sm font-mono text-[#182139] dark:text-white bg-[#e9eef7] dark:bg-[#141a2b] border border-[#cbd4e5] dark:border-[#34425d] rounded-lg focus:bg-white dark:focus:bg-[#262b33] focus:border-[#304bb6] dark:focus:border-[#91a5ff] focus:outline-none"
                    />
                  </label>

                  {scopeOptions.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Sheet scope</span>
                      <div className="flex gap-1 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                        {scopeOptions.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeScope(opt.id)}
                            className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                              scope === opt.id ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs' : 'text-[#43516a] dark:text-[#e8eef9]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Die-cut window full controls (shape, target panel, size, X/Y position, film) */}
                  <div className="space-y-3 pt-2 border-t border-[#cbd4e5] dark:border-[#34425d]">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-xs font-medium text-[#182139] dark:text-white">Die-cut window</span>
                      <input
                        type="checkbox"
                        checked={Boolean(params.windowEnabled)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            const panel = params.windowPanel ?? getDefaultWindowPanel(params.style);
                            const nextB = getEffectiveWindowPanelSize({ ...params, windowPanel: panel });
                            const mrg = Math.min(5, nextB.panelW * 0.18, nextB.panelH * 0.18);
                            const mL = Math.max(8, nextB.panelW - mrg * 2);
                            const mW = Math.max(8, nextB.panelH - mrg * 2);
                            onChangeParams({
                              ...params,
                              windowEnabled: true,
                              windowPanel: panel,
                              windowShape: params.windowShape ?? 'rect',
                              windowLength: Math.min(mL, Math.max(8, params.windowLength ?? Math.round(mL * 0.55))),
                              windowWidth: Math.min(mW, Math.max(8, params.windowWidth ?? Math.round(mW * 0.55))),
                              windowOffsetX: params.windowOffsetX ?? 0,
                              windowOffsetY: params.windowOffsetY ?? 0,
                              windowFilm: params.windowFilm !== false,
                            });
                          } else {
                            update('windowEnabled', false);
                          }
                        }}
                        className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                      />
                    </label>
                    {params.windowEnabled && (() => {
                      const winEffMargin = Math.min(5, winBounds.panelW * 0.18, winBounds.panelH * 0.18);
                      const winMaxL = Math.max(6, winBounds.panelW - winEffMargin * 2);
                      const winMaxW = Math.max(6, winBounds.panelH - winEffMargin * 2);
                      const activeWinShape = params.windowShape ?? 'rect';
                      const curWinL = Math.min(winMaxL, Math.max(6, params.windowLength ?? Math.round(winMaxL * 0.55)));
                      const curWinW = Math.min(winMaxW, Math.max(6, params.windowWidth ?? Math.round(winMaxW * 0.55)));
                      const winCircleDia = Math.min(curWinL, curWinW, winMaxL, winMaxW);
                      const winSpanX = activeWinShape === 'circle' ? winCircleDia : curWinL;
                      const winSpanY = activeWinShape === 'circle' ? winCircleDia : curWinW;
                      const winMaxOffX = Math.max(0, (winMaxL - winSpanX) / 2);
                      const winMaxOffY = Math.max(0, (winMaxW - winSpanY) / 2);
                      return (
                        <div className="space-y-3">
                          <div className={`grid ${isBag ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                            <div className="space-y-1">
                              <span className="text-[11px] font-medium text-[#43516a] dark:text-[#e8eef9] block">Shape</span>
                              <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                                {(
                                  [
                                    { id: 'rect' as const, label: 'Rect' },
                                    { id: 'circle' as const, label: 'Circle' },
                                  ]
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => update('windowShape', opt.id)}
                                    className={`py-1 text-xs font-medium rounded-md cursor-pointer ${
                                      activeWinShape === opt.id
                                        ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                                        : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {!isBag && (
                              <div className="space-y-1">
                                <span className="text-[11px] font-medium text-[#43516a] dark:text-[#e8eef9] block">Panel</span>
                                <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                                  {(
                                    [
                                      {
                                        id: 'top' as const,
                                        label:
                                          params.style === 'drawer'
                                            ? 'Sleeve'
                                            : params.style === 'gable'
                                              ? 'Roof'
                                              : 'Top',
                                      },
                                      {
                                        id: 'front' as const,
                                        label: params.style === 'drawer' ? 'Side' : 'Front',
                                      },
                                    ]
                                  ).map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => update('windowPanel', opt.id)}
                                      className={`py-1 text-xs font-medium rounded-md cursor-pointer ${
                                        winBounds.panel === opt.id
                                          ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                                          : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <NumberInput
                              label={activeWinShape === 'circle' ? 'Diameter' : 'Window L'}
                              valueMm={activeWinShape === 'circle' ? winCircleDia : curWinL}
                              unit={u}
                              minMm={6}
                              maxMm={activeWinShape === 'circle' ? Math.min(winMaxL, winMaxW) : winMaxL}
                              stepMm={2}
                              onChangeMm={(v) => {
                                if (activeWinShape === 'circle') {
                                  onChangeParams({ ...params, windowLength: v, windowWidth: v });
                                } else {
                                  update('windowLength', v);
                                }
                              }}
                            />
                            <NumberInput
                              label={activeWinShape === 'circle' ? 'Width / Ø' : 'Window W'}
                              valueMm={activeWinShape === 'circle' ? winCircleDia : curWinW}
                              unit={u}
                              minMm={6}
                              maxMm={activeWinShape === 'circle' ? Math.min(winMaxL, winMaxW) : winMaxW}
                              stepMm={2}
                              onChangeMm={(v) => {
                                if (activeWinShape === 'circle') {
                                  onChangeParams({ ...params, windowLength: v, windowWidth: v });
                                } else {
                                  update('windowWidth', v);
                                }
                              }}
                            />
                            <NumberInput
                              label="Pos X"
                              valueMm={Math.max(-winMaxOffX, Math.min(winMaxOffX, params.windowOffsetX ?? 0))}
                              unit={u}
                              minMm={-winMaxOffX}
                              maxMm={winMaxOffX}
                              stepMm={1}
                              disabled={winMaxOffX < 0.5}
                              onChangeMm={(v) => update('windowOffsetX', v)}
                            />
                            <NumberInput
                              label="Pos Y"
                              valueMm={Math.max(-winMaxOffY, Math.min(winMaxOffY, params.windowOffsetY ?? 0))}
                              unit={u}
                              minMm={-winMaxOffY}
                              maxMm={winMaxOffY}
                              stepMm={1}
                              disabled={winMaxOffY < 0.5}
                              onChangeMm={(v) => update('windowOffsetY', v)}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs text-[#43516a] dark:text-[#e8eef9] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={params.windowFilm !== false}
                                onChange={(e) => update('windowFilm', e.target.checked)}
                                className="w-3.5 h-3.5 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                              />
                              <span>Clear PET film</span>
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
                              className="text-xs font-medium text-[#304bb6] dark:text-[#c2ceff] hover:underline cursor-pointer"
                            >
                              Center
                            </button>
                          </div>

                          <div className="text-[11px] font-mono text-[#596982] dark:text-[#c2cde1] bg-[#dce4f2]/70 dark:bg-[#252a32]/85 border border-[#cbd4e5] dark:border-[#34425d] rounded-md px-2.5 py-1.5 tabular-nums">
                            Max cutout: {formatDim(winMaxL, u, 1)} × {formatDim(winMaxW, u, 1)} {u}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Destructive delete tucked safely inside Advanced + 2-step confirmation */}
                  {onDeleteProject && (
                    <div className="pt-3 border-t border-[#cbd4e5] dark:border-[#34425d]">
                      {confirmDelete ? (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#b91c1c] dark:text-[#ff9c9c] font-medium">Remove this box?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              className="px-2.5 py-1 rounded bg-[#dce4f2] dark:bg-[#262b33] text-[#43516a] dark:text-[#e8eef9] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDelete(false);
                                onDeleteProject();
                              }}
                              className="px-2.5 py-1 rounded bg-[#b91c1c] text-white font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#596982] dark:text-[#c2cde1] hover:text-[#b91c1c] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete project
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {displayStage === 'engineer' && (
          <>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#182139] dark:text-white">Board & crease engineering</h2>
              <p className="text-xs text-[#596982] dark:text-[#c2cde1]">
                Compensation updates live on every fold line.
              </p>
            </div>

            {/* Prominent Crease Compensation Readout (Trust Signal) */}
            <div className="rounded-lg bg-[#e2e9fa] dark:bg-[#262b33] border border-[#b7c3d9] dark:border-[#383e48] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#263b94] dark:text-[#edf2fb]">
                  {comp.method === 'v-groove' ? 'V-groove kerf' : 'Double-crease gap'}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#3d3122] dark:text-white">
                  {formatDim(
                    comp.method === 'v-groove' ? comp.vGrooveKerf : comp.doubleCreaseGap,
                    u,
                    2
                  )}{' '}
                  {u}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#263b94]/90 dark:text-[#edf2fb]/90">
                <span>{comp.method === 'v-groove' ? 'Cut depth' : '90° bend allowance'}</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatDim(
                    comp.method === 'v-groove' ? comp.vGrooveDepth : comp.bendAllowance,
                    u,
                    2
                  )}{' '}
                  {u}
                </span>
              </div>
            </div>

            {/* Stock Grade */}
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Stock grade</span>
              <select
                value={
                  activeGrades.some((g) => Math.abs(g.thickness - params.boardThickness) < 0.01)
                    ? String(params.boardThickness)
                    : 'custom'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') return;
                  const t = parseFloat(val);
                  const grade = activeGrades.find((g) => g.thickness === t);
                  onChangeParams({
                    ...params,
                    boardThickness: t,
                    vGrooveWeb: Math.min(params.vGrooveWeb, Math.max(0.15, t * 0.25)),
                    materialLabel: grade?.label ?? params.materialLabel,
                  });
                }}
                className="w-full h-10 px-3 text-sm font-medium text-[#182139] dark:text-white bg-[#e9eef7] dark:bg-[#141a2b] border border-[#cbd4e5] dark:border-[#34425d] rounded-lg focus:bg-white dark:focus:bg-[#262b33] focus:border-[#304bb6] dark:focus:border-[#91a5ff] focus:outline-none"
              >
                {activeGrades.map((g) => (
                  <option key={g.thickness} value={String(g.thickness)}>
                    {g.label}
                  </option>
                ))}
                <option value="custom">
                  Custom ({formatDim(params.boardThickness, u, 2)} {u})
                </option>
              </select>
            </label>

            {/* Board Thickness Slider + Exact Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#43516a] dark:text-[#e8eef9]">Board thickness</span>
                <span className="font-mono font-semibold tabular-nums text-[#182139] dark:text-white">
                  {formatDim(params.boardThickness, u, 2)} {u}
                </span>
              </div>
              <input
                type="range"
                min={isBag ? 0.15 : isCarton ? 0.25 : 0.4}
                max={isBag ? 1.5 : isCarton ? 0.9 : 4.0}
                step={isSheetStock ? 0.05 : 0.1}
                value={params.boardThickness}
                onChange={(e) => {
                  const nextT = parseFloat(e.target.value);
                  onChangeParams({
                    ...params,
                    boardThickness: nextT,
                    vGrooveWeb: Math.min(params.vGrooveWeb, Math.max(0.15, nextT - 0.2)),
                  });
                }}
                className="w-full accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                aria-label="Board thickness"
              />
            </div>

            {/* Fold method */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Fold method</span>
              <div className="grid grid-cols-2 p-0.5 bg-[#dce4f2] dark:bg-[#262b33] rounded-lg">
                {(
                  [
                    { id: 'v-groove', label: 'V-groove' },
                    { id: 'double-crease', label: 'Double-crease' },
                  ] as Array<{ id: CreaseMethod; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => update('creaseMethod', m.id)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      params.creaseMethod === m.id
                        ? 'bg-white dark:bg-[#202a40] text-[#182139] dark:text-white shadow-xs'
                        : 'text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Glue Flaps */}
            <div className="space-y-3 pt-2 border-t border-[#cbd4e5] dark:border-[#34425d]">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-medium text-[#182139] dark:text-white">Include glue flaps</span>
                <input
                  type="checkbox"
                  checked={params.includeGlueFlaps !== false}
                  onChange={(e) => update('includeGlueFlaps', e.target.checked)}
                  className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                />
              </label>
              {params.includeGlueFlaps !== false && (
                <NumberInput
                  label="Glue flap length"
                  valueMm={params.glueFlapLength}
                  unit={u}
                  minMm={4}
                  maxMm={80}
                  stepMm={1}
                  onChangeMm={(v) => update('glueFlapLength', v)}
                />
              )}
            </div>

            {/* Advanced Engineering Values */}
            <div className="pt-4 border-t border-[#cbd4e5] dark:border-[#34425d]">
              <button
                type="button"
                onClick={() => setEngineerAdvanced((v) => !v)}
                aria-expanded={engineerAdvanced}
                className="w-full flex items-center justify-between text-xs font-medium text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white cursor-pointer"
              >
                <span>Advanced</span>
                {engineerAdvanced ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>

              {engineerAdvanced && (
                <div className="mt-4 space-y-4">
                  {params.creaseMethod === 'v-groove' ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-[#43516a] dark:text-[#e8eef9]">Groove angle</span>
                        <select
                          value={params.vGrooveAngle}
                          onChange={(e) => update('vGrooveAngle', parseFloat(e.target.value))}
                          className="h-10 px-2.5 text-sm font-mono text-[#182139] dark:text-white bg-[#e9eef7] dark:bg-[#141a2b] border border-[#cbd4e5] dark:border-[#34425d] rounded-lg focus:outline-none focus:border-[#304bb6] dark:focus:border-[#91a5ff]"
                        >
                          <option value={90}>90°</option>
                          <option value={100}>100°</option>
                          <option value={120}>120°</option>
                        </select>
                      </label>
                      <NumberInput
                        label="Outer web"
                        valueMm={params.vGrooveWeb}
                        unit={u}
                        minMm={0.1}
                        maxMm={Math.max(0.25, params.boardThickness - 0.15)}
                        stepMm={0.05}
                        decimals={u === 'in' ? 3 : 2}
                        onChangeMm={(v) => update('vGrooveWeb', v)}
                      />
                    </div>
                  ) : (
                    <NumberInput
                      label="K-factor"
                      valueMm={params.kFactor}
                      unit="mm"
                      minMm={0.25}
                      maxMm={0.65}
                      stepMm={0.05}
                      decimals={2}
                      onChangeMm={(v) => update('kFactor', v)}
                    />
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <NumberInput
                      label="Fit clearance"
                      valueMm={params.fitClearance}
                      unit={u}
                      minMm={0.1}
                      maxMm={3}
                      stepMm={0.1}
                      decimals={u === 'in' ? 3 : 2}
                      onChangeMm={(v) => update('fitClearance', v)}
                    />
                    <NumberInput
                      label="Print bleed"
                      valueMm={params.bleed}
                      unit={u}
                      minMm={0}
                      maxMm={10}
                      stepMm={0.5}
                      onChangeMm={(v) => update('bleed', v)}
                    />
                  </div>

                  {!isSheetStock && (
                    <div className="space-y-3 pt-2 border-t border-[#cbd4e5] dark:border-[#34425d]">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-medium text-[#182139] dark:text-white">Include wrap sheet</span>
                        <input
                          type="checkbox"
                          checked={params.includeWrap}
                          onChange={(e) => update('includeWrap', e.target.checked)}
                          className="w-4 h-4 accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                        />
                      </label>
                      {params.includeWrap && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <NumberInput
                            label="Wrap thickness"
                            valueMm={params.wrapThickness}
                            unit={u}
                            minMm={0.05}
                            maxMm={1}
                            stepMm={0.05}
                            decimals={u === 'in' ? 3 : 2}
                            onChangeMm={(v) => update('wrapThickness', v)}
                          />
                          <NumberInput
                            label="Turn-in"
                            valueMm={params.wrapTurnIn}
                            unit={u}
                            minMm={8}
                            maxMm={35}
                            stepMm={1}
                            onChangeMm={(v) => update('wrapTurnIn', v)}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {displayStage === 'check' && (
          <>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#182139] dark:text-white">Production check</h2>
              <p className="text-xs text-[#596982] dark:text-[#c2cde1]">
                Each warning maps to a marker directly on the dieline.
              </p>
            </div>

            {issues.length === 0 ? (
              <div className="rounded-lg bg-[#f0fdf4] dark:bg-[#132f1e] border border-[#bbf7d0] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#15803d] dark:text-[#86efac]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Ready for production</span>
                </div>
                <p className="text-xs text-[#166534] dark:text-[#86efac] leading-relaxed">
                  Fold clearances, flap lengths, crease method, and bleed margins pass checks for{' '}
                  <span className="font-mono tabular-nums">
                    {formatDim(params.boardThickness, u, 2)} {u}
                  </span>{' '}
                  stock.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {issues.map((issue) => {
                  const isFocused = focusedIssueId === issue.id;
                  const isErr = issue.severity === 'error';
                  return (
                    <div
                      key={issue.id}
                      className={`rounded-lg border p-3.5 space-y-2 transition-colors ${
                        isErr
                          ? isFocused
                            ? 'bg-[#fef2f2] dark:bg-[#3f1616] border-[#b91c1c]'
                            : 'bg-[#fef2f2]/60 dark:bg-[#3f1616]/75 border-[#fecaca] dark:border-red-700/60'
                          : isFocused
                            ? 'bg-[#fffbeb] dark:bg-[#3d2a0d] border-[#b45309] dark:border-[#d97706]'
                            : 'bg-[#fffbeb]/60 dark:bg-[#33230c]/75 border-[#fde68a] dark:border-[#b45309]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onFocusIssue(issue.id)}
                        className="w-full text-left flex items-start gap-2.5 cursor-pointer"
                      >
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${isErr ? 'text-[#b91c1c] dark:text-[#ff9c9c]' : 'text-[#b45309] dark:text-[#fcd34d]'}`}
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[#182139] dark:text-white">{issue.title}</div>
                          <div className="text-xs text-[#43516a] dark:text-[#e8eef9] leading-relaxed">{issue.detail}</div>
                        </div>
                      </button>
                      {issue.fixLabel && issue.fixPatch && (
                        <div className="pl-6">
                          <button
                            type="button"
                            onClick={() => onChangeParams({ ...params, ...issue.fixPatch })}
                            className="px-2.5 py-1 text-xs font-medium rounded-md bg-white dark:bg-[#202a40] border border-[#b5c3de] dark:border-[#445471] text-[#182139] dark:text-white hover:border-[#304bb6] dark:hover:border-[#91a5ff] hover:text-[#304bb6] dark:hover:text-[#c2ceff] transition-colors cursor-pointer"
                          >
                            {issue.fixLabel}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Compact sheet summary */}
            <div className="pt-4 border-t border-[#cbd4e5] dark:border-[#34425d] space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[#43516a] dark:text-[#e8eef9]">
                <span>Sheet size</span>
                <span className="font-mono font-medium tabular-nums text-[#182139] dark:text-white">
                  {formatDim(dieline.bounds.width, u, 1)} × {formatDim(dieline.bounds.height, u, 1)} {u}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#43516a] dark:text-[#e8eef9]">
                <span>Cut rule</span>
                <span className="font-mono font-medium tabular-nums text-[#182139] dark:text-white">
                  {formatDim(
                    dieline.components.reduce((acc, c) => acc + c.cutLengthMm, 0),
                    u,
                    0
                  )}{' '}
                  {u}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#43516a] dark:text-[#e8eef9]">
                <span>Crease / groove</span>
                <span className="font-mono font-medium tabular-nums text-[#182139] dark:text-white">
                  {formatDim(
                    dieline.components.reduce((acc, c) => acc + c.creaseLengthMm, 0),
                    u,
                    0
                  )}{' '}
                  {u}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Stage Footer Action */}
      <div className="px-5 py-3.5 border-t border-[#cbd4e5] dark:border-[#34425d] bg-[#f3f6fc] dark:bg-[#192136] flex items-center justify-between gap-2 shrink-0">
        {displayStage === 'define' ? (
          <button
            type="button"
            onClick={() => onSelectStage('engineer')}
            className="w-full py-2 text-xs font-medium text-[#182139] dark:text-white bg-white dark:bg-[#202a40] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] border border-[#b5c3de] dark:border-[#445471] rounded-lg transition-colors cursor-pointer"
          >
            Continue to Engineer
          </button>
        ) : displayStage === 'engineer' ? (
          <button
            type="button"
            onClick={() => onSelectStage('check')}
            className="w-full py-2 text-xs font-medium text-[#182139] dark:text-white bg-white dark:bg-[#202a40] hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] border border-[#b5c3de] dark:border-[#445471] rounded-lg transition-colors cursor-pointer"
          >
            Run fold check
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenExport}
            className="w-full py-2 text-xs font-semibold text-white bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] rounded-lg transition-colors cursor-pointer"
          >
            Open Export
          </button>
        )}
      </div>
    </aside>
  );
}
