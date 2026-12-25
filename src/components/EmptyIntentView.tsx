import { FormEvent, useRef, useState } from 'react';
import { AlertCircle, ArrowUp, FolderOpen, X } from 'lucide-react';
import { AgentClarification, DielineAgentResponse, EXAMPLE_INTENTS } from '../agent/dielineAgent';
import { ProjectDocument, PROJECT_LOGO_URL, formatRelativeTime, getBoxStyleDisplayLabel } from '../engine/projectFile';
import { formatDim } from '../engine/presets';

interface EmptyIntentViewProps {
  projects: ProjectDocument[];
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
  lastResponse?: DielineAgentResponse | null;
}

export function EmptyIntentView({
  projects,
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
}: EmptyIntentViewProps) {
  const [prompt, setPrompt] = useState('');
  const [showSaved, setShowSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isInterpreting) return;
    onSubmitIntent(prompt.trim());
  };

  return (
    <section
      className="flex-1 min-h-0 flex flex-col items-center justify-center px-6 py-12 bg-[#f3eee3] overflow-y-auto"
      aria-label="Start a new box dieline"
    >
      <div className="w-full max-w-2xl space-y-8 animate-fade-up">
        <div className="space-y-3 text-center">
          <img
            src={PROJECT_LOGO_URL}
            alt="FormaCAD"
            className="w-12 h-12 rounded-xl object-cover border border-[#d6ccb8] shadow-xs mx-auto mb-1"
          />
          <h1
            className="text-[clamp(1.75rem,3.4vw,2.6rem)] font-semibold tracking-[-0.025em] leading-[1.15] text-[#252019]"
            style={{ textWrap: 'balance' }}
          >
            What box are you cutting today?
          </h1>
          <p className="text-sm text-[#544c40]">
            Describe dimensions, board stock, and fold style. Preview the dieline before anything applies.
          </p>
        </div>

        {/* Single Intent Prompt Field */}
        <form onSubmit={handleSubmit} className="relative">
          <div className="relative flex items-center bg-white border border-[#bdb097] focus-within:border-[#5d4d38] focus-within:ring-4 focus-within:ring-[#5d4d38]/10 rounded-xl shadow-[0_6px_24px_-16px_rgba(37,32,25,0.22)] transition-all overflow-hidden">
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
              autoFocus
              placeholder="e.g. 90×60×25 mm lid-and-base box for a 2 mm board"
              className="w-full h-14 pl-5 pr-16 text-[15px] text-[#252019] placeholder:text-[#736858] bg-transparent focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || isInterpreting}
              aria-label="Generate dieline preview"
              className="absolute right-2.5 w-10 h-10 rounded-lg bg-[#5d4d38] hover:bg-[#493c2b] disabled:bg-[#e1d8c5] disabled:text-[#736858] text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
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

        {/* Single Clarifying Question (at most one, only when production-critical) */}
        {clarification && (
          <div
            role="region"
            aria-label="Clarifying question"
            className="bg-white border border-[#cbc0ab] rounded-xl p-5 space-y-4 shadow-[0_8px_28px_-16px_rgba(37,32,25,0.16)] animate-fade-up"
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

        {/* Designed Agent Error State */}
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

        {/* Exactly Two Example Intents */}
        {!clarification && (
          <div className="space-y-2.5">
            <p className="text-xs text-[#736858] text-center">Try an example</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EXAMPLE_INTENTS.slice(0, 2).map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setPrompt(example);
                    onSubmitIntent(example);
                  }}
                  disabled={isInterpreting}
                  className="text-left px-4 py-3 rounded-lg bg-white border border-[#d6ccb8] hover:border-[#5d4d38]/60 hover:bg-[#efe8db]/50 text-sm text-[#252019] leading-snug transition-colors cursor-pointer disabled:opacity-60"
                >
                  “{example}”
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quiet secondary file links — never a catalog grid */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#544c40]">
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
            Press <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#e1d8c5] text-[#252019]">⌘K</kbd> anytime
          </span>
        </div>

        {/* Optional expandable list of saved files (only on explicit user click) */}
        {showSaved && sortedProjects.length > 0 && (
          <div className="bg-white border border-[#d6ccb8] rounded-xl divide-y divide-[#d6ccb8] overflow-hidden animate-fade-up">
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
    </section>
  );
}
