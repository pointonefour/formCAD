import { ArrowRight, Download, Search } from 'lucide-react';
import { PROJECT_LOGO_URL } from '../engine/projectFile';
import { WorkStage } from './StageDrawer';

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

        {/* Zone 3: Mobile Intent trigger + Single Primary Action (Export) */}
        <div className="flex items-center gap-2 shrink-0">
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
