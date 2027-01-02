import { FormEvent, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, ArrowUp, ChevronDown, Compass, FolderOpen, X } from 'lucide-react';
import { AgentClarification, DielineAgentResponse, EXAMPLE_INTENTS } from '../agent/dielineAgent';
import {
  ProjectDocument,
  formatRelativeTime,
  getBoxStyleDisplayLabel,
} from '../engine/projectFile';
import { BUILTIN_PRESETS, formatDim } from '../engine/presets';
import { BoxParams } from '../types/dieline';
import { TemplateLineArt } from './TemplateLineArt';
import { HomeAmbientBackdrop } from './HomeAmbientBackdrop';

interface EmptyIntentViewProps {
  projects: ProjectDocument[];
  activeProject: ProjectDocument | null;
  currentParams: BoxParams;
  importError: string | null;
  isInterpreting: boolean;
  clarification: AgentClarification | null;
  agentError: { error: string; suggestion: string } | null;
  onDismissImportError: () => void;
  onDismissError: () => void;
  onSubmitIntent: (prompt: string) => void;
  onAnswerClarification: (optionIndex: number) => void;
  onCancelClarification: () => void;
  onOpenJsonFile: () => void;
  onOpenProject: (id: string) => void;
  onResumeProject: () => void;
  onSelectTemplate: (params: BoxParams) => void;
  lastResponse?: DielineAgentResponse | null;
}

const SHORT_TEMPLATE_NAMES: Record<string, string> = {
  'preset-fragrance-tele': 'Lid & Base',
  'preset-watch-shoulder': 'Neck & Shoulder',
  'preset-tech-magnetic': 'Magnetic Clamshell',
  'preset-jewelry-drawer': 'Drawer & Sleeve',
  'preset-cosmetic-rte': 'Reverse Tuck',
  'preset-luxury-bag': 'Paper Bag',
  'preset-mailer-reft': 'Roll-End Mailer',
  'preset-bakery-gable': 'Gable Carry',
  'preset-shipping-rsc': 'RSC (0201)',
  'preset-retail-ste': 'Straight Tuck',
  'preset-retail-crashlock': 'Crash-Lock',
  'preset-cylinder-tube': 'Cylinder Tube',
  'preset-pillow-box': 'Pillow Box',
  'preset-polygon-hex': 'Hexagon Box',
  'preset-pizza-0426': 'Pizza (0426)',
};

export function EmptyIntentView({
  projects,
  activeProject,
  currentParams,
  importError,
  isInterpreting,
  clarification,
  agentError,
  onDismissImportError,
  onDismissError,
  onSubmitIntent,
  onAnswerClarification,
  onCancelClarification,
  onOpenJsonFile,
  onOpenProject,
  onResumeProject,
  onSelectTemplate,
}: EmptyIntentViewProps) {
  const [prompt, setPrompt] = useState('');
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [hoveredPresetId, setHoveredPresetId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const sortedProjects = useMemo(
    () =>
      [...projects].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    [projects]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isInterpreting) return;
    onSubmitIntent(prompt.trim());
  };

  return (
    <section className={`home-screen ${discoverOpen || clarification || agentError ? "home-expanded" : ""}`} aria-label="Welcome to Creaser">
      <HomeAmbientBackdrop />
      <div className="home-content">
        <div className="home-stack">
          <div className="home-title">
            <p>Welcome to</p>
            <h1>Creaser</h1>
          </div>

          {/* Single Intent Prompt Field */}
          <div className="home-prompt space-y-3">
            <form onSubmit={handleSubmit} className="relative">
              <div className="home-input">
                {isInterpreting && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#e2e9fa] dark:bg-[#262b33] overflow-hidden"
                  >
                    <div className="h-full w-1/2 bg-[#304bb6] dark:bg-[#344ec0] animate-shimmer" />
                  </div>
                )}
                <label htmlFor="empty-intent-input" className="sr-only">
                  Describe your box dieline
                </label>
                <input
                  id="empty-intent-input"
                  ref={inputRef}
                  type="text"
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    if (agentError) onDismissError();
                  }}
                  disabled={isInterpreting}
                  placeholder="Describe your box and dimensions"
                  className="home-input-field"
                />
                <button
                  type="submit"
                  disabled={!prompt.trim() || isInterpreting}
                  aria-label="Generate dieline preview"
                  className="home-submit"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {isInterpreting && (
                <p className="mt-2.5 text-xs text-[#43516a] dark:text-[#e8eef9] text-center" role="status">
                  Interpreting dimensions and fold rules...
                </p>
              )}
            </form>

            {/* Quick example intent triggers */}
            {!clarification && (
              <div className="home-examples">
                <span>Try:</span>
                {EXAMPLE_INTENTS.slice(0, 2).map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setPrompt(example);
                      onSubmitIntent(example);
                    }}
                    disabled={isInterpreting}
                    className="home-example"
                  >
                    “{example}”
                  </button>
                ))}
              </div>
            )}

            {/* Clarifying question */}
            {clarification && (
              <div
                role="region"
                aria-label="Clarifying question"
                className="bg-[#fbfcff] dark:bg-[#1b2439] border-[0.75px] border-[#b5c3de] dark:border-[#445471] rounded-lg p-5 space-y-4 shadow-[0_8px_28px_-16px_rgba(37,32,25,0.16)] animate-fade-up"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#182139] dark:text-white">{clarification.question}</p>
                    <p className="text-xs text-[#43516a] dark:text-[#e8eef9]">{clarification.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelClarification}
                    aria-label="Cancel question"
                    className="p-1.5 rounded-md text-[#596982] dark:text-[#c2cde1] hover:text-[#182139] dark:hover:text-white hover:bg-[#dce4f2] dark:hover:bg-[#2e343d] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {clarification.options.map((opt, idx) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onAnswerClarification(idx)}
                      className="text-left px-3.5 py-2.5 rounded-lg border border-[#cbd4e5] dark:border-[#34425d] bg-[#e9eef7] dark:bg-[#141a2b] hover:border-[#304bb6] dark:hover:border-[#91a5ff] hover:bg-[#e2e9fa] dark:hover:bg-[#2f3540] transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#182139] dark:text-white">
                        {opt.label}
                      </div>
                      <div className="text-xs text-[#43516a] dark:text-[#e8eef9] mt-0.5">{opt.detail}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {agentError && !clarification && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 px-4 py-3 rounded-lg bg-[#fef2f2] dark:bg-[#3f1616] border border-[#fecaca] dark:border-red-700/60 text-[#991b1b] dark:text-[#ffb3b3] text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-medium">{agentError.error}</p>
                    <p className="text-[#b91c1c]/85 dark:text-[#ff9c9c]/95">{agentError.suggestion}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissError}
                  aria-label="Dismiss message"
                  className="p-1 rounded hover:bg-[#fee2e2] dark:hover:bg-[#522020] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {importError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#fef2f2] dark:bg-[#3f1616] border border-[#fecaca] dark:border-red-700/60 text-[#991b1b] dark:text-[#ffb3b3] text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-medium">{importError}</span>
                </div>
                <button
                  type="button"
                  onClick={onDismissImportError}
                  aria-label="Dismiss import error"
                  className="p-1 rounded hover:bg-[#fee2e2] dark:hover:bg-[#522020] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Discover Projects Initiator & Expandable Panel */}
          <div
            className="home-discover space-y-4"
            style={{ animationDelay: '290ms' }}
          >
            {/* Header row: Discover moves smoothly from center to left edge when opened */}
            <div className="home-discover-bar">
              <div
                aria-hidden="true"
                className="min-w-0 transition-[flex-grow] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ flexGrow: discoverOpen ? 0 : 1 }}
              />

              <button
                type="button"
                onClick={() => setDiscoverOpen((v) => !v)}
                aria-expanded={discoverOpen}
                aria-controls="discover-projects-panel"
                className={`inline-flex items-center gap-2.5 h-10 px-4 rounded-lg border-[0.75px] text-xs font-semibold transition-all duration-300 cursor-pointer shrink-0 ${
                  discoverOpen
                    ? 'bg-[#f5f7fc] dark:bg-[#192136] border-[#304bb6]/55 dark:border-[#91a5ff]/75 text-[#182139] dark:text-white shadow-sm'
                    : 'bg-[#f5f7fc]/92 dark:bg-[#192136]/94 hover:bg-[#fbfcff] dark:hover:bg-[#28344d] border-[#cbd4e5] dark:border-[#34425d] hover:border-[#304bb6]/60 dark:hover:border-[#91a5ff]/80 text-[#182139] dark:text-white shadow-[0_6px_20px_-14px_rgba(37,32,25,0.22)]'
                }`}
              >
                <Compass className="w-4 h-4 text-[#304bb6] dark:text-[#c2ceff] shrink-0" aria-hidden="true" />
                <span>Discover Projects</span>
                <span className="text-[11px] font-mono font-normal text-[#596982] dark:text-[#c2cde1] hidden sm:inline">
                  {sortedProjects.length > 0 ? `${sortedProjects.length} recent · ` : ''}
                  {BUILTIN_PRESETS.length} templates
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#596982] dark:text-[#c2cde1] transition-transform duration-300 ${
                    discoverOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <div
                className="min-w-0 flex items-center justify-end gap-4 transition-[flex-grow] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ flexGrow: 1 }}
              >
                <div
                  className={`flex items-center gap-3 transition-opacity duration-300 ${
                    discoverOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none w-0 overflow-hidden'
                  }`}
                >
                  <button
                    type="button"
                    onClick={onOpenJsonFile}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#f5f7fc]/95 dark:bg-[#192136]/95 hover:bg-[#fbfcff] dark:hover:bg-[#28344d] border border-[#cbd4e5] dark:border-[#34425d] text-xs font-medium text-[#303e59] dark:text-[#f2f0ec] hover:text-[#182139] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open .json</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Collapsible Panel Content (fades in while header shifts left) */}
            <div
              id="discover-projects-panel"
              aria-hidden={!discoverOpen}
              className={`grid fc-collapse-grid ${
                discoverOpen
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden min-h-0">
                <div
                  className={`bg-[#f5f7fc]/92 dark:bg-[#192136]/94 backdrop-blur-xs border-[0.75px] border-[#cbd4e5] dark:border-[#34425d] rounded-xl p-4 sm:p-6 space-y-6 shadow-[0_14px_38px_-22px_rgba(37,32,25,0.22)] transition-[opacity,transform] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    discoverOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
                  }`}
                >
                  {/* Recent Projects List */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-[13px] font-semibold text-[#182139] dark:text-white">
                        Recent Projects
                      </h2>
                      <button
                        type="button"
                        onClick={onOpenJsonFile}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#304bb6] dark:text-[#c2ceff] hover:text-[#182139] dark:hover:text-white transition-colors cursor-pointer sm:hidden"
                      >
                        <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open .json</span>
                      </button>
                    </div>

                    {sortedProjects.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {sortedProjects.map((project) => {
                          const isPaused = activeProject?.id === project.id;
                          return (
                            <button
                              key={project.id}
                              type="button"
                              onClick={() =>
                                isPaused ? onResumeProject() : onOpenProject(project.id)
                              }
                              className={`group w-full px-3.5 py-3 rounded-lg border-[0.75px] text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                isPaused
                                  ? 'bg-[#e9eef9] dark:bg-[#1f2329] border-[#304bb6]/55 dark:border-[#91a5ff]/75 hover:bg-[#e2e9fa] dark:hover:bg-[#2f3540]'
                                  : 'bg-[#fbfcff] dark:bg-[#1b2439] border-[#cbd4e5] dark:border-[#34425d] hover:border-[#304bb6]/50 dark:hover:border-[#91a5ff]/70 hover:bg-[#e9eef9] dark:hover:bg-[#28344d]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-sm font-semibold text-[#182139] dark:text-white truncate">
                                    {project.params.partName || 'Untitled Box'}
                                  </span>
                                  {isPaused && (
                                    <span className="text-[10px] font-mono uppercase tracking-wide text-[#304bb6] dark:text-[#c2ceff] font-semibold shrink-0">
                                      Paused
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-[#596982] dark:text-[#c2cde1] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span>{getBoxStyleDisplayLabel(project.params.style)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {formatDim(project.params.length, project.params.unit, 0)}×
                                    {formatDim(project.params.width, project.params.unit, 0)}×
                                    {formatDim(project.params.height, project.params.unit, 0)}{' '}
                                    {project.params.unit}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] text-[#596982] dark:text-[#c2cde1] tabular-nums">
                                  {formatRelativeTime(project.updatedAt)}
                                </span>
                                <ArrowRight
                                  className="w-3.5 h-3.5 text-[#596982] dark:text-[#c2cde1] group-hover:text-[#182139] dark:group-hover:text-white group-hover:translate-x-0.5 transition-transform"
                                  aria-hidden="true"
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="px-4 py-3 rounded-xl border border-dashed border-[#cbd4e5] dark:border-[#34425d] text-xs text-[#596982] dark:text-[#c2cde1]">
                        No recent projects yet. Describe a box above or pick a template below to start.
                      </div>
                    )}
                  </div>

                  {/* Box Templates Square Grid (preserves hover fold animation + attention expander) */}
                  <div className="space-y-3 pt-2 border-t border-[#cbd4e5]/75">
                    <div className="flex items-baseline justify-between gap-4">
                      <h2 className="text-[13px] font-semibold text-[#182139] dark:text-white">
                        Box Templates
                      </h2>
                      <p className="text-xs text-[#596982] dark:text-[#c2cde1]">
                        Hover to preview fold motion · Click to start
                      </p>
                    </div>

                    <div
                      className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5"
                      onMouseLeave={() => setHoveredPresetId(null)}
                    >
                      {BUILTIN_PRESETS.map((preset) => {
                        const isHovered = hoveredPresetId === preset.id;
                        const anotherHovered = hoveredPresetId !== null && !isHovered;
                        const displayName = SHORT_TEMPLATE_NAMES[preset.id] ?? preset.name;
                        const p = preset.params;

                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => onSelectTemplate(preset.params)}
                            onMouseEnter={() => setHoveredPresetId(preset.id)}
                            onFocus={() => setHoveredPresetId(preset.id)}
                            onBlur={() =>
                              setHoveredPresetId((cur) => (cur === preset.id ? null : cur))
                            }
                            style={{
                              transform: isHovered
                                ? 'scale(1.06) translate3d(0, -4px, 0)'
                                : anotherHovered
                                  ? 'scale(0.955) translate3d(0, 0, 0)'
                                  : 'scale(1) translate3d(0, 0, 0)',
                              opacity: anotherHovered ? 0.72 : 1,
                              transitionProperty:
                                'transform, opacity, border-color, box-shadow, background-color',
                              transitionDuration: '240ms',
                              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                            }}
                            className={`group relative aspect-square rounded-lg border-[0.75px] p-3 flex flex-col justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#304bb6] focus-visible:outline-offset-2 ${
                              isHovered
                                ? 'z-20 bg-[#fffdf8] dark:bg-[#252930] border-[#304bb6] dark:border-[#91a5ff] shadow-[0_20px_38px_-16px_rgba(37,32,25,0.28)]'
                                : 'z-0 bg-[#fbfcff] dark:bg-[#1b2439] border-[#cbd4e5] dark:border-[#34425d] shadow-[0_2px_10px_-6px_rgba(37,32,25,0.12)]'
                            }`}
                          >
                            {/* Pure orthographic CAD line-art canvas */}
                            <div className="flex-1 min-h-0 w-full flex items-center justify-center rounded-md bg-[#edf2fb] border-[0.75px] border-[#dce4f2] overflow-hidden p-2 pointer-events-none">
                              <TemplateLineArt
                                params={p}
                                playing={isHovered}
                                label={displayName}
                              />
                            </div>

                            {/* Clean unboxed template name & dimensions */}
                            <div className="pt-2.5 flex items-baseline justify-between gap-2 min-w-0">
                              <span className="text-[13px] font-semibold text-[#182139] dark:text-white truncate">
                                {displayName}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums text-[#596982] dark:text-[#c2cde1] shrink-0">
                                {Math.round(p.length)}×{Math.round(p.width)}×{Math.round(p.height)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {!discoverOpen && (
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#596982] dark:text-[#c2cde1]">
                <button
                  type="button"
                  onClick={onOpenJsonFile}
                  className="inline-flex items-center gap-1.5 text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open .json file</span>
                </button>
                <span className="text-[#a8b6d0] dark:text-[#8c929e] hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline">
                  Press{' '}
                  <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#d4def1] dark:bg-[#2f3540] text-[#182139] dark:text-white">
                    ⌘K
                  </kbd>{' '}
                  anytime
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
