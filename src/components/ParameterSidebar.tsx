import { useEffect, useState } from 'react';
import { BoxParams, BoxStyle, CreaseMethod, PartScope, Unit } from '../types/dieline';
import { BOARD_GRADES, CARTON_GRADES, formatDim, fromUnit, toUnit } from '../engine/presets';

interface ParameterSidebarProps {
  params: BoxParams;
  scope: PartScope;
  onChangeParams: (next: BoxParams) => void;
  onChangeScope: (scope: PartScope) => void;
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
  { id: 'rte', label: 'Reverse Tuck (RTE)', subtitle: 'Folding carton · 0.35–0.65mm board', fullWidth: true },
];

interface NumericFieldProps {
  label: string;
  valueMm: number;
  unit: Unit;
  minMm: number;
  maxMm: number;
  stepMm?: number;
  decimals?: number;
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
  onChangeMm,
}: NumericFieldProps) {
  const dec = decimals ?? (unit === 'in' ? 3 : 2);
  const formatVal = (mm: number) => String(Number(toUnit(mm, unit).toFixed(dec)));

  const [draft, setDraft] = useState<string>(() => formatVal(valueMm));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatVal(valueMm));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueMm, unit, isFocused]);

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
      <span className="text-xs font-medium text-slate-600 flex items-center justify-between">
        <span>{label}</span>
        <span className="font-mono text-[11px] text-slate-400">{unit}</span>
      </span>
      <input
        type="number"
        value={draft}
        step={step}
        onFocus={(e) => {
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
        className="w-full h-9 px-2.5 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
      />
    </label>
  );
}

export function ParameterSidebar({
  params,
  scope,
  onChangeParams,
  onChangeScope,
  computedSummary,
}: ParameterSidebarProps) {
  const update = <K extends keyof BoxParams>(key: K, val: BoxParams[K]) => {
    onChangeParams({ ...params, [key]: val });
  };

  const isCarton = params.style === 'rte';
  const activeGrades = isCarton ? CARTON_GRADES : BOARD_GRADES;

  const scopeOptions: Array<{ id: PartScope; label: string }> =
    params.style === 'rte'
      ? [{ id: 'all', label: 'Full Carton Sheet' }]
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

  return (
    <aside className="w-full lg:w-[348px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:h-[calc(100vh-3.5rem)] overflow-y-auto">
      {/* Section 1: Rigid Box Style & Units */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold tracking-wide text-slate-900">
            Box Architecture
          </h2>
          <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200">
            {(['mm', 'in'] as Unit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => update('unit', u)}
                className={`px-2.5 py-0.5 text-xs font-mono font-medium rounded-sm transition-colors cursor-pointer ${
                  params.unit === u
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {BOX_STYLES.map((st) => {
            const active = params.style === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  onChangeScope('all');
                  if (st.id === 'rte' && params.style !== 'rte') {
                    const nextT = params.boardThickness >= 0.9 ? 0.45 : params.boardThickness;
                    onChangeParams({
                      ...params,
                      style: 'rte',
                      boardThickness: nextT,
                      creaseMethod: 'double-crease',
                      includeWrap: false,
                      materialLabel: '350gsm FBB Folding Carton (0.45mm) · Direct Print',
                    });
                  } else if (st.id !== 'rte' && params.style === 'rte') {
                    const nextT = params.boardThickness < 0.8 ? 2.0 : params.boardThickness;
                    onChangeParams({
                      ...params,
                      style: st.id,
                      boardThickness: nextT,
                      includeWrap: true,
                      materialLabel: '1200gsm Greyboard (2.0mm) + 157gsm Coated Art Wrap',
                    });
                  } else {
                    update('style', st.id);
                  }
                }}
                className={`${st.fullWidth ? 'col-span-2 ' : ''}text-left px-3 py-2 rounded border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold leading-tight">{st.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate">{st.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Component Sheet Scope */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/60">
        <div className="text-xs font-semibold text-slate-700 mb-2">Drawing Sheet Scope</div>
        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded border border-slate-200">
          {scopeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeScope(opt.id)}
              className={`flex-1 px-2 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                scope === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section 3: Internal Cavity Dimensions */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-900">Internal Cavity Dimensions</h2>
          <span className="text-[11px] text-slate-500">Usable interior</span>
        </div>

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
          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-100">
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
          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-100">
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
          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-100">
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
        )}

        {params.style === 'rte' && (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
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
                <span className="text-[11px] font-medium text-slate-600 block mb-1">
                  Bottom Closure
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded">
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
                        className={`py-1 text-[11px] font-medium rounded-sm transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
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
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5 leading-snug">
                Converts the bottom tuck flap into a tapered glue flap (no lock slits) so the carton opens only from the top tuck lid.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Section 4: Material Thickness & Automatic Crease Engine */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-900">
            Material &amp; Auto-Crease
          </h2>
          <span className="font-mono text-[11px] text-blue-600 font-medium tabular-nums">
            T = {formatDim(params.boardThickness, params.unit, 2)} {params.unit}
          </span>
        </div>

        <label className="block mb-3">
          <span className="text-xs font-medium text-slate-600 block mb-1">
            {isCarton ? 'Folding Carton Paperboard Grade' : 'Rigid Greyboard Grade'}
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
                    ? isCarton
                      ? `${grade.label} · Direct Print`
                      : `${grade.label} + Coated Art Wrap`
                    : params.materialLabel,
                });
              }
            }}
            className="w-full h-9 px-2.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
          >
            {activeGrades.map((g) => (
              <option key={g.thickness} value={String(g.thickness)}>
                {g.label}
              </option>
            ))}
            <option value="custom">Custom Caliper ({formatDim(params.boardThickness, params.unit, 2)} {params.unit})</option>
          </select>
        </label>

        <div className="mb-3">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
            <span>{isCarton ? 'Carton Caliper (T)' : 'Board Thickness (T)'}</span>
            <span className="font-mono tabular-nums text-slate-900 font-medium">
              {formatDim(params.boardThickness, params.unit, 2)} {params.unit}
            </span>
          </div>
          <input
            type="range"
            min={isCarton ? 0.25 : 0.8}
            max={isCarton ? 0.9 : 4.0}
            step={isCarton ? 0.05 : 0.1}
            value={params.boardThickness}
            onChange={(e) => update('boardThickness', parseFloat(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {isCarton ? (
          <div className="mb-3 p-2.5 bg-slate-50 border border-slate-200 rounded text-xs">
            <div className="font-medium text-slate-800">Steel-Rule Die Creasing</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Direct single-sheet carton fold rules (V-groove not used on paperboard).
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3">
              <span className="text-xs font-medium text-slate-600 block mb-1.5">
                Crease / Milling Method
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded border border-slate-200">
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
                    className={`py-1.5 px-2 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                      params.creaseMethod === m.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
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
                  <span className="text-xs font-medium text-slate-600">Groove Angle</span>
                  <select
                    value={params.vGrooveAngle}
                    onChange={(e) => update('vGrooveAngle', parseFloat(e.target.value))}
                    className="h-9 px-2 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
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
                  <span className="text-xs font-medium text-slate-600">K-Factor</span>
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
                    className="h-9 px-2.5 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                  />
                </label>
                <div className="flex flex-col justify-center px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded">
                  <span className="text-[11px] text-slate-500">Score Gap Δ</span>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatDim(computedSummary.doubleCreaseGap, params.unit, 2)} {params.unit}
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        {/* Glue Flap Extent Control */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <NumericField
              label="Glue Flap Extent"
              valueMm={params.glueFlapLength}
              unit={params.unit}
              minMm={4}
              maxMm={80}
              stepMm={1}
              decimals={params.unit === 'in' ? 3 : 1}
              onChangeMm={(v) => update('glueFlapLength', v)}
            />
            <div className="pb-2">
              <input
                type="range"
                min={4}
                max={60}
                step={0.5}
                value={Math.min(60, params.glueFlapLength)}
                onChange={(e) => update('glueFlapLength', parseFloat(e.target.value))}
                aria-label="Glue flap extent slider"
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Live Automatic Crease Formula Readout */}
        <div className="mt-3 p-2.5 bg-slate-50 border border-slate-200 rounded text-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span>{params.creaseMethod === 'v-groove' ? 'V-Groove Kerf Width' : '90° Bend Allowance'}</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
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
          <div className="flex items-center justify-between text-slate-600 mt-1">
            <span>{params.creaseMethod === 'v-groove' ? 'Milled Cut Depth' : 'Wall Outer Offset'}</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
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
      </div>

      {/* Section 5: Overwrap & Tolerances (or Carton Print Bleed) */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-900">
            {isCarton ? 'Carton Print & Bleed' : 'Overwrap & Bleed'}
          </h2>
          {!isCarton && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={params.includeWrap}
                onChange={(e) => update('includeWrap', e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Include Wrap Sheet</span>
            </label>
          )}
        </div>

        {isCarton ? (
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
            <div className="text-[11px] text-slate-500 leading-snug">
              Graphics print directly on the carton sheet in Wrap Studio.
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
      </div>

      {/* Section 6: Drawing Metadata */}
      <div className="p-4 space-y-2.5">
        <h2 className="text-xs font-semibold text-slate-900">Drawing Title Block</h2>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">Project / Part Name</span>
          <input
            type="text"
            value={params.partName}
            onChange={(e) => update('partName', e.target.value)}
            className="mt-1 w-full h-8 px-2.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">Drawing Number</span>
          <input
            type="text"
            value={params.partNumber}
            onChange={(e) => update('partNumber', e.target.value)}
            className="mt-1 w-full h-8 px-2.5 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </label>
      </div>
    </aside>
  );
}
