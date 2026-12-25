import { FormEvent, memo, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, ArrowUp, FolderOpen, X } from 'lucide-react';
import { AgentClarification, DielineAgentResponse, EXAMPLE_INTENTS } from '../agent/dielineAgent';
import {
  ProjectDocument,
  PROJECT_LOGO_URL,
  formatRelativeTime,
  getBoxStyleDisplayLabel,
} from '../engine/projectFile';
import { BUILTIN_PRESETS, formatDim } from '../engine/presets';
import { BoxParams, SavedPreset } from '../types/dieline';
import { FlatDielineSilhouette, TemplateLineArt } from './TemplateLineArt';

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

interface MarqueeBandConfig {
  id: string;
  direction: 'left' | 'right';
  durationSec: number;
  opacity: number;
  presets: SavedPreset[];
  itemHeight: number;
  itemWidth: number;
}

const MARQUEE_BANDS: MarqueeBandConfig[] = [
  {
    id: 'band-1',
    direction: 'right',
    durationSec: 68,
    opacity: 0.18,
    presets: [BUILTIN_PRESETS[0], BUILTIN_PRESETS[2], BUILTIN_PRESETS[4], BUILTIN_PRESETS[6]],
    itemHeight: 150,
    itemWidth: 230,
  },
  {
    id: 'band-2',
    direction: 'left',
    durationSec: 82,
    opacity: 0.145,
    presets: [BUILTIN_PRESETS[1], BUILTIN_PRESETS[5], BUILTIN_PRESETS[3], BUILTIN_PRESETS[7]],
    itemHeight: 168,
    itemWidth: 252,
  },
  {
    id: 'band-3',
    direction: 'right',
    durationSec: 74,
    opacity: 0.16,
    presets: [BUILTIN_PRESETS[6], BUILTIN_PRESETS[0], BUILTIN_PRESETS[7], BUILTIN_PRESETS[2]],
    itemHeight: 156,
    itemWidth: 236,
  },
  {
    id: 'band-4',
    direction: 'left',
    durationSec: 90,
    opacity: 0.135,
    presets: [BUILTIN_PRESETS[4], BUILTIN_PRESETS[3], BUILTIN_PRESETS[1], BUILTIN_PRESETS[5]],
    itemHeight: 146,
    itemWidth: 224,
  },
];

const SHORT_TEMPLATE_NAMES: Record<string, string> = {
  'preset-fragrance-tele': 'Lid & Base',
  'preset-watch-shoulder': 'Neck & Shoulder',
  'preset-tech-magnetic': 'Magnetic Clamshell',
  'preset-jewelry-drawer': 'Drawer & Sleeve',
  'preset-cosmetic-rte': 'Reverse Tuck',
  'preset-luxury-bag': 'Paper Bag',
  'preset-mailer-reft': 'Roll-End Mailer',
  'preset-bakery-gable': 'Gable Carry',
};

/**
 * Memoized ambient background layer so template hover animations never re-render the SVG silhouettes.
 */
const AmbientDielineBackdrop = memo(function AmbientDielineBackdrop() {
  const bandItems = useMemo(
    () =>
      MARQUEE_BANDS.map((band) => ({
        ...band,
        // Duplicate the sequence twice so translate3d(-50%) loops seamlessly with zero jump
        sequence: [...band.presets, ...band.presets, ...band.presets, ...band.presets],
      })),
    []
  );

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none flex flex-col justify-between py-4"
    >
      {bandItems.map((band) => (
        <div
          key={band.id}
          className="relative w-full overflow-hidden shrink-0"
          style={{ height: band.itemHeight, opacity: band.opacity }}
        >
          <div
            className={`flex items-center gap-16 w-max ${
              band.direction === 'left' ? 'fc-marquee-track-left' : 'fc-marquee-track-right'
            }`}
            style={
              {
                '--fc-marquee-duration': `${band.durationSec}s`,
              } as React.CSSProperties
            }
          >
            {band.sequence.map((preset, idx) => (
              <div
                key={`${band.id}-${preset.id}-${idx}`}
                className="shrink-0 flex items-center justify-center"
                style={{ width: band.itemWidth, height: band.itemHeight }}
              >
                <FlatDielineSilhouette params={preset.params} className="w-full h-full" />
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Soft paper vignette keeps center typography calm and high-contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(243,238,227,0.34) 0%, rgba(243,238,227,0.08) 60%, rgba(243,238,227,0.52) 100%)',
        }}
      />
    </div>
  );
});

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
  const [showSaved, setShowSaved] = useState(false);
  const [hoveredPresetId, setHoveredPresetId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isInterpreting) return;
    onSubmitIntent(prompt.trim());
  };

  const hasCurrentProject = Boolean(activeProject);
  const currentProjectName = currentParams.partName || activeProject?.params.partName || 'Untitled Box';

  return (
    <section
      className="relative flex-1 min-h-0 bg-[#f3eee3] overflow-y-auto overflow-x-hidden"
      aria-label="Welcome to FormaCAD"
    >
      {/* Layered horizontal looping template silhouettes */}
      <AmbientDielineBackdrop />

      <div className="relative z-10 min-h-full flex flex-col items-center justify-center px-5 sm:px-8 py-10 sm:py-12">
        <div className="w-full max-w-5xl space-y-8">
          {/* Calm resume banner for current working project */}
          {hasCurrentProject && (
            <div
              className="flex justify-center animate-welcome-in"
              style={{ animationDelay: '20ms' }}
            >
              <button
                type="button"
                onClick={onResumeProject}
                className="group inline-flex items-center gap-3 pl-4 pr-3 py-2 rounded-lg bg-[#faf7f0]/90 hover:bg-[#fdfbf7] border border-[#d6ccb8] hover:border-[#5d4d38]/60 text-xs text-[#252019] shadow-[0_6px_20px_-14px_rgba(37,32,25,0.22)] transition-all duration-200 cursor-pointer max-w-full"
              >
                <span className="text-[#736858] whitespace-nowrap shrink-0">Current project</span>
                <span className="text-[#c4b8a1]" aria-hidden="true">·</span>
                <span className="font-semibold truncate max-w-[180px] sm:max-w-[260px]">
                  {currentProjectName}
                </span>
                <span className="hidden sm:inline font-mono tabular-nums text-[#736858] whitespace-nowrap shrink-0">
                  {formatDim(currentParams.length, currentParams.unit, 0)}×
                  {formatDim(currentParams.width, currentParams.unit, 0)}×
                  {formatDim(currentParams.height, currentParams.unit, 0)} {currentParams.unit}
                </span>
                <span className="inline-flex items-center gap-1 pl-2 ml-0.5 border-l border-[#d6ccb8] font-semibold text-[#5d4d38] group-hover:text-[#252019] whitespace-nowrap shrink-0">
                  Continue
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>
          )}

          {/* Welcome Header */}
          <div className="max-w-2xl mx-auto space-y-3 text-center">
            <div
              className="animate-logo-settle flex justify-center"
              style={{ animationDelay: '70ms' }}
            >
              <img
                src={PROJECT_LOGO_URL}
                alt="FormaCAD"
                className="w-12 h-12 rounded-xl object-cover border border-[#d6ccb8] shadow-[0_8px_20px_-10px_rgba(37,32,25,0.26)]"
              />
            </div>

            <div
              className="space-y-2 animate-welcome-in"
              style={{ animationDelay: '130ms' }}
            >
              <h1
                className="text-[clamp(1.85rem,3.6vw,2.75rem)] font-semibold tracking-[-0.025em] leading-[1.12] text-[#252019]"
                style={{ textWrap: 'balance' }}
              >
                Welcome to FormaCAD
              </h1>
              <p className="text-sm sm:text-[15px] text-[#544c40] leading-relaxed">
                Start by describing your box below, or hover any template to preview how it folds.
              </p>
            </div>
          </div>

          {/* Single Intent Prompt Field */}
          <div
            className="w-full max-w-2xl mx-auto space-y-3 animate-welcome-in"
            style={{ animationDelay: '210ms' }}
          >
            <form onSubmit={handleSubmit} className="relative">
              <div className="relative flex items-center bg-[#fdfbf7]/95 border border-[#bdb097] focus-within:border-[#5d4d38] focus-within:ring-4 focus-within:ring-[#5d4d38]/10 rounded-xl shadow-[0_10px_28px_-18px_rgba(37,32,25,0.26)] transition-all overflow-hidden">
                {isInterpreting && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#efe8db] overflow-hidden"
                  >
                    <div className="h-full w-1/2 bg-[#5d4d38] animate-shimmer" />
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
                  placeholder="Describe dimensions, board stock, and fold style — e.g. 90×60×25 mm lid-and-base"
                  className="w-full h-13 sm:h-14 pl-5 pr-16 text-[14px] sm:text-[15px] text-[#252019] placeholder:text-[#736858] bg-transparent focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!prompt.trim() || isInterpreting}
                  aria-label="Generate dieline preview"
                  className="absolute right-2 w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#5d4d38] hover:bg-[#493c2b] disabled:bg-[#e1d8c5] disabled:text-[#736858] text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {isInterpreting && (
                <p className="mt-2.5 text-xs text-[#544c40] text-center" role="status">
                  Interpreting dimensions and fold rules...
                </p>
              )}
            </form>

            {/* Quick example intent triggers */}
            {!clarification && (
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[#736858]">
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
                    className="text-[#544c40] hover:text-[#252019] underline underline-offset-4 decoration-[#cbc0ab] hover:decoration-[#5d4d38] transition-colors cursor-pointer disabled:opacity-60 text-left"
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
                className="bg-[#fdfbf7] border border-[#cbc0ab] rounded-xl p-5 space-y-4 shadow-[0_8px_28px_-16px_rgba(37,32,25,0.16)] animate-fade-up"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#252019]">{clarification.question}</p>
                    <p className="text-xs text-[#544c40]">{clarification.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelClarification}
                    aria-label="Cancel question"
                    className="p-1.5 rounded-md text-[#736858] hover:text-[#252019] hover:bg-[#ebe4d5] cursor-pointer"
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
                      className="text-left px-3.5 py-2.5 rounded-lg border border-[#d6ccb8] bg-[#f3eee3] hover:border-[#5d4d38] hover:bg-[#efe8db] transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#252019]">
                        {opt.label}
                      </div>
                      <div className="text-xs text-[#544c40] mt-0.5">{opt.detail}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {agentError && !clarification && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 px-4 py-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-medium">{agentError.error}</p>
                    <p className="text-[#b91c1c]/85">{agentError.suggestion}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissError}
                  aria-label="Dismiss message"
                  className="p-1 rounded hover:bg-[#fee2e2] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {importError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-medium">{importError}</span>
                </div>
                <button
                  type="button"
                  onClick={onDismissImportError}
                  aria-label="Dismiss import error"
                  className="p-1 rounded hover:bg-[#fee2e2] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Square Template Showcase with Attention Expander & Hover Fold Animation */}
          <div
            className="space-y-3 animate-welcome-in"
            style={{ animationDelay: '300ms' }}
          >
            <div className="flex items-baseline justify-between gap-4 px-0.5">
              <h2 className="text-[13px] font-semibold text-[#252019]">
                Box Templates
              </h2>
              <p className="text-xs text-[#736858]">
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
                    onBlur={() => setHoveredPresetId((cur) => (cur === preset.id ? null : cur))}
                    style={{
                      transform: isHovered
                        ? 'scale(1.06) translate3d(0, -4px, 0)'
                        : anotherHovered
                          ? 'scale(0.955) translate3d(0, 0, 0)'
                          : 'scale(1) translate3d(0, 0, 0)',
                      opacity: anotherHovered ? 0.72 : 1,
                      transitionProperty: 'transform, opacity, border-color, box-shadow, background-color',
                      transitionDuration: '240ms',
                      transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    className={`group relative aspect-square rounded-xl border p-3 flex flex-col justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5d4d38] focus-visible:outline-offset-2 ${
                      isHovered
                        ? 'z-20 bg-[#fffdf8] border-[#5d4d38] shadow-[0_20px_38px_-16px_rgba(37,32,25,0.28)]'
                        : 'z-0 bg-[#faf7f0]/92 border-[#d6ccb8] shadow-[0_2px_10px_-6px_rgba(37,32,25,0.12)]'
                    }`}
                  >
                    {/* Pure orthographic CAD line-art canvas */}
                    <div className="flex-1 min-h-0 w-full flex items-center justify-center rounded-lg bg-[#fdfbf7] border border-[#ebe4d5] overflow-hidden p-2 pointer-events-none">
                      <TemplateLineArt
                        params={p}
                        playing={isHovered}
                        label={displayName}
                      />
                    </div>

                    {/* Clean unboxed template name & dimensions */}
                    <div className="pt-2.5 flex items-baseline justify-between gap-2 min-w-0">
                      <span className="text-[13px] font-semibold text-[#252019] truncate">
                        {displayName}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#736858] shrink-0">
                        {Math.round(p.length)}×{Math.round(p.width)}×{Math.round(p.height)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quiet secondary file links */}
          <div
            className="pt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#544c40] animate-welcome-in"
            style={{ animationDelay: '380ms' }}
          >
            <button
              type="button"
              onClick={onOpenJsonFile}
              className="inline-flex items-center gap-1.5 hover:text-[#252019] transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Open .json file
            </button>
            {sortedProjects.length > 0 && (
              <>
                <span className="text-[#bdb097]" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setShowSaved((v) => !v)}
                  className="hover:text-[#252019] transition-colors cursor-pointer"
                >
                  {showSaved ? 'Hide recent files' : `Recent files (${sortedProjects.length})`}
                </button>
              </>
            )}
            <span className="text-[#bdb097] hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-[#736858]">
              Press{' '}
              <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#e1d8c5] text-[#252019]">
                ⌘K
              </kbd>{' '}
              anytime
            </span>
          </div>

          {/* Expandable list of saved projects */}
          {showSaved && sortedProjects.length > 0 && (
            <div className="max-w-2xl mx-auto bg-[#faf7f0] border border-[#d6ccb8] rounded-xl divide-y divide-[#d6ccb8] overflow-hidden animate-fade-up">
              {sortedProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#f3eee3] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#252019] truncate">
                      {project.params.partName || 'Untitled Box'}
                    </div>
                    <div className="text-xs text-[#736858] mt-0.5 flex items-center gap-2">
                      <span>{getBoxStyleDisplayLabel(project.params.style)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDim(project.params.length, project.params.unit, 0)}×
                        {formatDim(project.params.width, project.params.unit, 0)}×
                        {formatDim(project.params.height, project.params.unit, 0)} {project.params.unit}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs text-[#736858] shrink-0">
                    {formatRelativeTime(project.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
