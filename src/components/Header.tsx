import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Download, RotateCcw, Search } from 'lucide-react';
import { PROJECT_LOGO_URL } from '../engine/projectFile';
import { WorkStage } from './StageDrawer';
import {
  useWindowBandGradient,
  WINDOW_BAND_PRESETS,
} from '../utils/windowBandGradient';

export type WorkspaceView =
  | 'home'
  | 'dieline'
  | 'wrap'
  | 'compartment'
  | 'assembly3d'
  | 'spec'
  | 'presets';

interface HeaderProps {
  activeView: WorkspaceView;
  activeStage: WorkStage | null;
  issueCount: number;
  projectName?: string;
  hasActiveProject?: boolean;
  isHome: boolean;
  isPhone?: boolean;
  onGoHome: () => void;
  onResumeProject?: () => void;
  onSelectStage: (stage: WorkStage) => void;
  onSelectView: (view: WorkspaceView) => void;
  onOpenCommand: () => void;
  onOpenExport: () => void;
}

const WORKBENCH_TABS: Array<{ id: WorkspaceView; label: string; shortcut?: string }> = [
  { id: 'dieline', label: '2D' },
  { id: 'assembly3d', label: '3D', shortcut: '4' },
  { id: 'wrap', label: 'Wrap', shortcut: '5' },
  { id: 'compartment', label: 'Inserts', shortcut: '6' },
  { id: 'spec', label: 'Spec' },
];

export function Header({
  activeView,
  activeStage,
  issueCount,
  hasActiveProject = false,
  isHome,
  isPhone = false,
  onGoHome,
  onResumeProject,
  onSelectStage,
  onSelectView,
  onOpenCommand,
  onOpenExport,
}: HeaderProps) {
  const showStageNav = !isHome;
  const { gradient: bandGrad, setGradient: setBandGrad, resetGradient: resetBandGrad } =
    useWindowBandGradient();
  const [gradOpen, setGradOpen] = useState(false);
  const gradRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gradOpen) return;
    const onDown = (e: MouseEvent) => {
      if (gradRef.current && !gradRef.current.contains(e.target as Node)) {
        setGradOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [gradOpen]);

  return (
    <div className="shrink-0 z-40">
      <header className="h-12 px-3 sm:px-5 fc-window-band border-b border-[#d6ccb8] flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: FormaCAD Logo + Wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 sm:gap-2.5 text-[15px] font-semibold tracking-[-0.02em] text-[#252019] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#5d4d38] transition-colors rounded-sm"
        >
          <img
            src={PROJECT_LOGO_URL}
            alt="FormaCAD"
            className="w-7 h-7 rounded-md object-cover border border-[#d6ccb8] shadow-2xs shrink-0"
          />
          <span>FormaCAD</span>
        </button>

        {/* Zone 2: Minimal Stage Switcher (Desktop/Tablet) */}
        <nav
          aria-label="Workflow stages"
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#544c40]"
        >
          {showStageNav && (
            <>
              {(
                [
                  { id: 'define' as const, label: 'Define' },
                  { id: 'engineer' as const, label: 'Engineer' },
                  {
                    id: 'check' as const,
                    label: issueCount > 0 ? `Check (${issueCount})` : 'Check',
                  },
                ]
              ).map((item) => {
                const active = activeView === 'dieline' && activeStage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectStage(item.id)}
                    aria-pressed={active}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                      active
                        ? 'text-[#252019] border-[#5d4d38] font-semibold'
                        : 'text-[#544c40] border-transparent hover:text-[#252019]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onOpenCommand}
                aria-label="Open command and intent bar"
                className="inline-flex items-center gap-1.5 text-[#736858] hover:text-[#252019] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Intent</span>
                <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#ebe4d5] text-[#544c40] border border-[#d6ccb8]/70">
                  ⌘K
                </kbd>
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Window Band Gradient + Mobile Intent trigger + Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <div ref={gradRef} className="relative">
            <button
              type="button"
              onClick={() => setGradOpen((v) => !v)}
              title="Customize shifting window band gradient (Color 1 & Color 2)"
              aria-label="Window band gradient colors"
              aria-expanded={gradOpen}
              className="h-8 px-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#d6ccb8] bg-[#faf7f0]/80 hover:bg-[#f0eadc] cursor-pointer transition-colors"
            >
              <span
                className="w-5 h-5 rounded-md border border-[#bdb097] shadow-2xs shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${bandGrad.color1} 0%, ${bandGrad.color2} 100%)`,
                }}
              />
            </button>

            {gradOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-lg border border-[#c4b8a1] bg-[#faf7f0] shadow-[0_14px_30px_-8px_rgba(37,32,25,0.28)] z-50 p-3 space-y-2.5 text-[11px] text-[#252019]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs">Window Band Gradient</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBandGrad({ color1: bandGrad.color2, color2: bandGrad.color1 })
                      }
                      title="Swap Color 1 & Color 2"
                      className="p-1 rounded border border-[#c4b8a1]/40 bg-[#f4efe4] hover:bg-[#dcd2be] text-[#4d453a] cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={resetBandGrad}
                      title="Reset to default gradient"
                      className="p-1 rounded border border-[#c4b8a1]/40 bg-[#f4efe4] hover:bg-[#dcd2be] text-[#4d453a] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div
                  className="h-3 w-full rounded-md border border-[#c4b8a1]/45"
                  style={{
                    background: `linear-gradient(90deg, ${bandGrad.color1} 0%, ${bandGrad.color2} 100%)`,
                  }}
                />

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-1.5 p-1.5 rounded border border-[#c4b8a1]/35 bg-[#f4efe4]/80 cursor-pointer">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-[#6b6152]">Color 1</span>
                      <span className="font-mono text-[10px] uppercase">{bandGrad.color1}</span>
                    </div>
                    <input
                      type="color"
                      aria-label="Window band gradient Color 1"
                      value={bandGrad.color1}
                      onChange={(e) => setBandGrad({ ...bandGrad, color1: e.target.value })}
                      className="w-6 h-5 rounded border border-[#c4b8a1]/40 bg-transparent cursor-pointer p-0 shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 p-1.5 rounded border border-[#c4b8a1]/35 bg-[#f4efe4]/80 cursor-pointer">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-[#6b6152]">Color 2</span>
                      <span className="font-mono text-[10px] uppercase">{bandGrad.color2}</span>
                    </div>
                    <input
                      type="color"
                      aria-label="Window band gradient Color 2"
                      value={bandGrad.color2}
                      onChange={(e) => setBandGrad({ ...bandGrad, color2: e.target.value })}
                      className="w-6 h-5 rounded border border-[#c4b8a1]/40 bg-transparent cursor-pointer p-0 shrink-0"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-[#c4b8a1]/25">
                  {WINDOW_BAND_PRESETS.map((p) => {
                    const active =
                      p.color1.toLowerCase() === bandGrad.color1.toLowerCase() &&
                      p.color2.toLowerCase() === bandGrad.color2.toLowerCase();
                    return (
                      <button
                        key={p.label}
                        type="button"
                        title={p.label}
                        onClick={() => setBandGrad({ color1: p.color1, color2: p.color2 })}
                        className={`h-5 rounded border cursor-pointer transition-transform ${
                          active
                            ? 'border-[#252019] ring-1 ring-[#5d4d38] scale-105'
                            : 'border-[#c4b8a1]/45 hover:scale-105'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${p.color1} 0%, ${p.color2} 100%)`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {!isHome ? (
            <>
              <button
                type="button"
                onClick={onOpenCommand}
                aria-label="Open command and intent bar"
                className="md:hidden h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#544c40] bg-[#ebe4d5]/80 hover:bg-[#ebe4d5] border border-[#d6ccb8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Intent</span>
              </button>
              <button
                type="button"
                onClick={onOpenExport}
                className="h-8 inline-flex items-center gap-1.5 px-3 sm:px-3.5 text-xs font-semibold text-[#fdfbf7] bg-[#5d4d38] hover:bg-[#493c2b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export</span>
              </button>
            </>
          ) : hasActiveProject && onResumeProject ? (
            <button
              type="button"
              onClick={onResumeProject}
              className="h-8 inline-flex items-center gap-1.5 px-3 sm:px-3.5 text-xs font-semibold text-[#fdfbf7] bg-[#5d4d38] hover:bg-[#493c2b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isPhone ? 'Resume' : 'Resume project'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-[#736858] whitespace-nowrap shrink-0 hidden sm:inline">
              SVG · DXF · PDF
            </span>
          )}
        </div>
      </header>

      {/* Secondary Workbench Navigation directly below the Stage/Intent bar */}
      {showStageNav && (
        <nav
          aria-label="Workbench views"
          className="h-9 px-2 sm:px-5 fc-window-band-subtle border-b border-[#d6ccb8] flex items-center justify-start md:justify-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar"
        >
          {/* Mobile-only Stage controls so Define/Engineer/Check are always one tap away */}
          <div className="flex md:hidden items-center gap-0.5 h-full shrink-0 pr-1.5 mr-1 border-r border-[#d6ccb8]">
            {(
              [
                { id: 'define' as const, label: 'Define' },
                { id: 'engineer' as const, label: 'Engineer' },
                {
                  id: 'check' as const,
                  label: issueCount > 0 ? `Check (${issueCount})` : 'Check',
                },
              ]
            ).map((item) => {
              const active = activeView === 'dieline' && activeStage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectStage(item.id)}
                  aria-pressed={active}
                  className={`h-full px-2.5 text-xs font-medium inline-flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#252019] font-semibold border-[#5d4d38] bg-[#faf7f0]/80'
                      : 'text-[#544c40] border-transparent hover:text-[#252019]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {WORKBENCH_TABS.map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectView(tab.id)}
                aria-current={active ? 'page' : undefined}
                title={tab.shortcut ? `${tab.label} (${tab.shortcut})` : tab.label}
                className={`relative h-full px-3 sm:px-3.5 text-xs font-medium inline-flex items-center transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#252019] font-semibold border-[#5d4d38] bg-[#faf7f0]/80'
                    : 'text-[#544c40] border-transparent hover:text-[#252019] hover:bg-[#ebe4d5]/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
