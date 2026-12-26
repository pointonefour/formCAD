import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Download,
  Moon,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { PROJECT_LOGO_URL } from '../engine/projectFile';
import { useAppSettings } from '../utils/appSettings';
import { WorkStage } from './StageDrawer';
import {
  applyWindowBandGradientToDom,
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
  onRenameProject?: (nextName: string) => void;
  onSaveProject?: () => void;
  onOpenSaveAs?: () => void;
  onSelectStage: (stage: WorkStage) => void;
  onOpenCommand: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

export function Header({
  activeView,
  activeStage,
  issueCount,
  projectName = '',
  hasActiveProject = false,
  isHome,
  isPhone = false,
  onGoHome,
  onResumeProject,
  onRenameProject,
  onSaveProject,
  onOpenSaveAs,
  onSelectStage,
  onOpenCommand,
  onOpenExport,
  onOpenSettings,
}: HeaderProps) {
  const showStageNav = !isHome;
  const { isDark, updateSettings } = useAppSettings();
  const { gradient: bandGrad, setGradient: setBandGrad, resetGradient: resetBandGrad } =
    useWindowBandGradient();
  const [gradOpen, setGradOpen] = useState(false);
  const gradRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyWindowBandGradientToDom(bandGrad, isDark);
  }, [bandGrad, isDark]);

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
      <header className="h-12 px-3 sm:px-5 fc-window-band border-b border-[#d6ccb8] dark:border-[#2d3138] flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: FormaCAD Logo + Inline Editable Project Name */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-[#252019] dark:text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-[#5d4d38] dark:hover:text-[#cfa268] transition-colors rounded-sm"
          >
            <img
              src={PROJECT_LOGO_URL}
              alt="FormaCAD"
              className="w-7 h-7 rounded-md object-cover border border-[#d6ccb8] dark:border-[#3c414b] shadow-2xs shrink-0"
            />
            <span className={showStageNav ? 'hidden sm:inline' : ''}>FormaCAD</span>
          </button>

          {showStageNav && onRenameProject && (
            <div className="flex items-center min-w-0 pl-2 sm:pl-3 border-l border-[#d6ccb8] dark:border-[#2d3138]">
              <input
                type="text"
                value={projectName}
                onChange={(e) => onRenameProject(e.target.value)}
                placeholder="Untitled Box"
                aria-label="Project name"
                title="Rename project (syncs saved .json and export file names)"
                className="w-28 sm:w-44 md:w-48 h-7 px-2 text-xs sm:text-[13px] font-semibold text-[#252019] dark:text-white bg-transparent hover:bg-[#faf7f0]/75 dark:hover:bg-[#1f2226]/80 focus:bg-[#fdfbf7] dark:focus:bg-[#1f2226] border border-transparent hover:border-[#cfc4ae] dark:hover:border-[#3c414b] focus:border-[#5d4d38] dark:focus:border-[#cfa268] rounded-md truncate focus:outline-none transition-colors"
              />
            </div>
          )}
        </div>

        {/* Zone 2: Minimal Stage Switcher (Desktop/Tablet) */}
        <nav
          aria-label="Workflow stages"
          className="hidden md:flex items-center gap-5 text-[13px] font-medium text-[#544c40] dark:text-[#ece9e2]"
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
                        ? 'text-[#252019] dark:text-white border-[#5d4d38] dark:border-[#cfa268] font-semibold'
                        : 'text-[#544c40] dark:text-[#ece9e2] border-transparent hover:text-[#252019] dark:hover:text-[#f0ece3]'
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
                className="inline-flex items-center gap-1.5 text-[#736858] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-[#f0ece3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Intent</span>
                <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#ebe4d5] dark:bg-[#25292f] text-[#544c40] dark:text-[#ece9e2] border border-[#d6ccb8]/70 dark:border-[#3c414b]">
                  ⌘K
                </kbd>
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Quick Theme + Window Band Gradient + Settings Menu + Workspace Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#d6ccb8] dark:border-[#2d3138] bg-[#faf7f0]/80 dark:bg-[#1f2226]/85 hover:bg-[#f0eadc] dark:hover:bg-[#2a2e35] text-[#544c40] dark:text-[#cfa268] cursor-pointer transition-colors"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <div ref={gradRef} className="relative">
            <button
              type="button"
              onClick={() => setGradOpen((v) => !v)}
              title="Customize shifting window band gradient (Color 1 & Color 2)"
              aria-label="Window band gradient colors"
              aria-expanded={gradOpen}
              className="h-8 px-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#d6ccb8] dark:border-[#2d3138] bg-[#faf7f0]/80 dark:bg-[#1f2226]/85 hover:bg-[#f0eadc] dark:hover:bg-[#2a2e35] cursor-pointer transition-colors"
            >
              <span
                className="w-5 h-5 rounded-md border border-[#bdb097] dark:border-[#3c414b] shadow-2xs shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${bandGrad.color1} 0%, ${bandGrad.color2} 100%)`,
                }}
              />
            </button>

            {gradOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-lg border border-[#c4b8a1] dark:border-[#2d3138] bg-[#faf7f0] dark:bg-[#181a1d] shadow-[0_14px_30px_-8px_rgba(37,32,25,0.28)] dark:shadow-[0_14px_30px_-8px_rgba(0,0,0,0.65)] z-50 p-3 space-y-2.5 text-[11px] text-[#252019] dark:text-white">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs">Window Band Gradient</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBandGrad({ color1: bandGrad.color2, color2: bandGrad.color1 })
                      }
                      title="Swap Color 1 & Color 2"
                      className="p-1 rounded border border-[#c4b8a1]/40 dark:border-[#2d3138] bg-[#f4efe4] dark:bg-[#1f2226] hover:bg-[#dcd2be] dark:hover:bg-[#2a2e35] text-[#4d453a] dark:text-[#ece9e2] cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={resetBandGrad}
                      title="Reset to default gradient"
                      className="p-1 rounded border border-[#c4b8a1]/40 dark:border-[#2d3138] bg-[#f4efe4] dark:bg-[#1f2226] hover:bg-[#dcd2be] dark:hover:bg-[#2a2e35] text-[#4d453a] dark:text-[#ece9e2] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div
                  className="h-3 w-full rounded-md border border-[#c4b8a1]/45 dark:border-[#2d3138]"
                  style={{
                    background: `linear-gradient(90deg, ${bandGrad.color1} 0%, ${bandGrad.color2} 100%)`,
                  }}
                />

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-1.5 p-1.5 rounded border border-[#c4b8a1]/35 dark:border-[#2d3138] bg-[#f4efe4]/80 dark:bg-[#1f2226] cursor-pointer">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-[#6b6152] dark:text-[#d8d4cc]">Color 1</span>
                      <span className="font-mono text-[10px] uppercase">{bandGrad.color1}</span>
                    </div>
                    <input
                      type="color"
                      aria-label="Window band gradient Color 1"
                      value={bandGrad.color1}
                      onChange={(e) => setBandGrad({ ...bandGrad, color1: e.target.value })}
                      className="w-6 h-5 rounded border border-[#c4b8a1]/40 dark:border-[#3c414b] bg-transparent cursor-pointer p-0 shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 p-1.5 rounded border border-[#c4b8a1]/35 dark:border-[#2d3138] bg-[#f4efe4]/80 dark:bg-[#1f2226] cursor-pointer">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-[#6b6152] dark:text-[#d8d4cc]">Color 2</span>
                      <span className="font-mono text-[10px] uppercase">{bandGrad.color2}</span>
                    </div>
                    <input
                      type="color"
                      aria-label="Window band gradient Color 2"
                      value={bandGrad.color2}
                      onChange={(e) => setBandGrad({ ...bandGrad, color2: e.target.value })}
                      className="w-6 h-5 rounded border border-[#c4b8a1]/40 dark:border-[#3c414b] bg-transparent cursor-pointer p-0 shrink-0"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-[#c4b8a1]/25 dark:border-[#2d3138]">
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
                            ? 'border-[#252019] dark:border-[#cfa268] ring-1 ring-[#5d4d38] dark:ring-[#cfa268] scale-105'
                            : 'border-[#c4b8a1]/45 dark:border-[#2d3138] hover:scale-105'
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

          <button
            type="button"
            onClick={onOpenSettings}
            title="Application Settings (Dark Mode, Graphics, Undo, Cache & Files)"
            aria-label="Application Settings"
            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#d6ccb8] dark:border-[#2d3138] bg-[#faf7f0]/80 dark:bg-[#1f2226]/85 hover:bg-[#f0eadc] dark:hover:bg-[#2a2e35] text-xs font-medium text-[#252019] dark:text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-[#5d4d38] dark:text-[#cfa268]" aria-hidden="true" />
            <span className={isHome ? 'inline' : 'hidden lg:inline'}>Settings</span>
          </button>

          {!isHome ? (
            <>
              <button
                type="button"
                onClick={onOpenCommand}
                aria-label="Open command and intent bar"
                className="md:hidden h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#544c40] dark:text-[#ece9e2] bg-[#ebe4d5]/80 dark:bg-[#25292f] hover:bg-[#ebe4d5] dark:hover:bg-[#2f343b] border border-[#d6ccb8] dark:border-[#3c414b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden xs:inline">Intent</span>
              </button>
              {onSaveProject && (
                <button
                  type="button"
                  onClick={onOpenSaveAs ?? onSaveProject}
                  title="Save project config (.json)"
                  aria-label="Save project config"
                  className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#252019] dark:text-white bg-[#faf7f0]/85 dark:bg-[#1f2226] hover:bg-[#f0eadc] dark:hover:bg-[#2a2e35] border border-[#d6ccb8] dark:border-[#2d3138] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#5d4d38] dark:text-[#cfa268]" aria-hidden="true" />
                  <span className="hidden sm:inline">Save</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenExport}
                className="h-8 inline-flex items-center gap-1.5 px-3 sm:px-3.5 text-xs font-semibold text-[#fdfbf7] dark:text-[#111214] bg-[#5d4d38] dark:bg-[#b5894f] hover:bg-[#493c2b] dark:hover:bg-[#c89b5e] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export</span>
              </button>
            </>
          ) : hasActiveProject && onResumeProject ? (
            <button
              type="button"
              onClick={onResumeProject}
              className="h-8 inline-flex items-center gap-1.5 px-3 sm:px-3.5 text-xs font-semibold text-[#fdfbf7] dark:text-[#111214] bg-[#5d4d38] dark:bg-[#b5894f] hover:bg-[#493c2b] dark:hover:bg-[#c89b5e] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isPhone ? 'Resume' : 'Resume project'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-[#736858] dark:text-[#d8d4cc] whitespace-nowrap shrink-0 hidden sm:inline">
              SVG · DXF · PDF
            </span>
          )}
        </div>
      </header>

      {/* Mobile-only Stage Strip on 2D view so Define/Engineer/Check remain one tap away */}
      {showStageNav && activeView === 'dieline' && (
        <div
          aria-label="Mobile workflow stages"
          className="md:hidden h-9 px-2 fc-window-band-subtle border-b border-[#d6ccb8] dark:border-[#2d3138] flex items-center justify-center gap-1"
        >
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
            const active = activeStage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectStage(item.id)}
                aria-pressed={active}
                className={`h-full px-3.5 text-xs font-medium inline-flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#252019] dark:text-white font-semibold border-[#5d4d38] dark:border-[#cfa268] bg-[#faf7f0]/80 dark:bg-[#1f2226]/80'
                    : 'text-[#544c40] dark:text-[#ece9e2] border-transparent hover:text-[#252019] dark:hover:text-[#f0ece3]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
