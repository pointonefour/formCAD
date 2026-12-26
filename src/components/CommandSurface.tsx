import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Command,
  Download,
  Layers,
  Ruler,
  SlidersHorizontal,
  Undo2,
  X,
} from 'lucide-react';
import {
  AgentClarification,
  AgentCommandAction,
  EXAMPLE_INTENTS,
  ParamDiffItem,
} from '../agent/dielineAgent';

export interface ActiveProposal {
  summary: string;
  note?: string;
  diffs: ParamDiffItem[];
  compensationDelta?: string;
}

interface CommandSurfaceProps {
  isOpen: boolean;
  isInterpreting: boolean;
  proposal: ActiveProposal | null;
  clarification: AgentClarification | null;
  error: { error: string; suggestion: string } | null;
  canUndo: boolean;
  onClose: () => void;
  onSubmit: (prompt: string) => void;
  onApplyProposal: () => void;
  onCancelProposal: () => void;
  onAnswerClarification: (optionIndex: number) => void;
  onQuickAction: (action: AgentCommandAction) => void;
}

const QUICK_COMMANDS: Array<{
  label: string;
  hint: string;
  action: AgentCommandAction;
  icon: typeof Ruler;
}> = [
  { label: 'Export for cutter (SVG)', hint: '1:1 · 0 mm bleed', action: 'export:cutter', icon: Download },
  { label: 'Export for print shop (PDF)', hint: '1:1 · 3 mm bleed', action: 'export:print', icon: Download },
  { label: 'Export for CAD handoff (DXF)', hint: 'All engineering layers', action: 'export:cad', icon: Download },
  { label: 'Open Engineer stage', hint: '2', action: 'stage:engineer', icon: SlidersHorizontal },
  { label: 'Check folds & clearances', hint: '3', action: 'stage:check', icon: Check },
  { label: 'Toggle measure tool', hint: 'M', action: 'toggle:measure', icon: Ruler },
  { label: 'Open 3D fold preview', hint: '4', action: 'view:3d', icon: Layers },
];

export function CommandSurface({
  isOpen,
  isInterpreting,
  proposal,
  clarification,
  error,
  canUndo,
  onClose,
  onSubmit,
  onApplyProposal,
  onCancelProposal,
  onAnswerClarification,
  onQuickAction,
}: CommandSurfaceProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, proposal, clarification]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (proposal) onCancelProposal();
        else onClose();
      } else if (e.key === 'Enter' && proposal && !isInterpreting) {
        if (document.activeElement !== inputRef.current || !query.trim()) {
          e.preventDefault();
          onApplyProposal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, proposal, isInterpreting, query, onApplyProposal, onCancelProposal, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      if (proposal) onApplyProposal();
      return;
    }
    if (isInterpreting) return;
    onSubmit(query.trim());
    setQuery('');
  };

  return (
    <div
      className="fixed inset-x-0 top-14 z-50 flex justify-center px-3 sm:px-4 pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label="FormaCAD command and intent bar"
    >
      <div className="w-full max-w-xl studio-panel rounded-xl overflow-hidden pointer-events-auto animate-fade-up">
        {/* Top Command Input */}
        <form onSubmit={handleSubmit} className="relative flex items-center border-b border-[#d6ccb8] dark:border-[#2d3138]">
          {isInterpreting && (
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#efe8db] dark:bg-[#25292f] overflow-hidden">
              <div className="h-full w-1/2 bg-[#5d4d38] dark:bg-[#cfa268] animate-shimmer" />
            </div>
          )}
          <Command className="w-4 h-4 text-[#736858] dark:text-[#d4d0c8] ml-4 shrink-0" aria-hidden="true" />
          <label htmlFor="command-surface-input" className="sr-only">
            Describe a box change or run a command
          </label>
          <input
            id="command-surface-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe a change (e.g. 90×60×25 mm, 2 mm board) or command..."
            disabled={isInterpreting}
            className="w-full h-12 px-3 text-sm text-[#252019] dark:text-white placeholder:text-[#736858] dark:placeholder:text-[#7c7468] bg-transparent focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => {
              if (proposal) onCancelProposal();
              else onClose();
            }}
            aria-label="Dismiss command bar"
            className="mr-2 px-2 py-1 text-[11px] font-mono text-[#736858] dark:text-[#d4d0c8] hover:text-[#252019] dark:hover:text-[#f0ece3] hover:bg-[#ebe4d5] dark:hover:bg-[#2a2e35] rounded transition-colors cursor-pointer shrink-0"
          >
            Esc
          </button>
        </form>

        {/* Loading State */}
        {isInterpreting && (
          <div className="px-4 py-4 text-xs text-[#544c40] dark:text-[#ece9e2]" role="status">
            Interpreting intent and computing dieline diff...
          </div>
        )}

        {/* Proposal Diff Preview State */}
        {!isInterpreting && proposal && (
          <div className="p-4 space-y-3.5 bg-white dark:bg-[#181a1d]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#5d4d38] dark:text-[#cfa268]">Previewing on canvas</p>
                <h2 className="text-sm font-semibold text-[#252019] dark:text-white mt-0.5">{proposal.summary}</h2>
                {proposal.note && <p className="text-xs text-[#544c40] dark:text-[#ece9e2] mt-1">{proposal.note}</p>}
              </div>
              <button
                type="button"
                onClick={onCancelProposal}
                aria-label="Cancel preview"
                className="p-1 rounded-md text-[#736858] dark:text-[#d4d0c8] hover:text-[#252019] dark:hover:text-[#f0ece3] hover:bg-[#ebe4d5] dark:hover:bg-[#2a2e35] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border border-[#d6ccb8] dark:border-[#2d3138] rounded-lg divide-y divide-[#d6ccb8] dark:divide-[#2d3138] overflow-hidden">
              {proposal.diffs.map((d) => (
                <div
                  key={d.key}
                  className="px-3 py-2 flex items-center justify-between gap-3 text-xs bg-[#fbfbfa] dark:bg-[#1f2226]"
                >
                  <span className="text-[#544c40] dark:text-[#ece9e2] font-medium">{d.label}</span>
                  <span className="flex items-center gap-2 font-mono tabular-nums text-right">
                    <span className="text-[#736858] dark:text-[#d4d0c8] line-through">{d.before}</span>
                    <ArrowRight className="w-3 h-3 text-[#736858] dark:text-[#d4d0c8] shrink-0" aria-hidden="true" />
                    <span className="text-[#252019] dark:text-white font-semibold">{d.after}</span>
                  </span>
                </div>
              ))}
              {proposal.compensationDelta && (
                <div className="px-3 py-2 text-xs bg-[#efe8db] dark:bg-[#3a3225] text-[#493c2b] dark:text-[#f5deb8] font-mono tabular-nums">
                  {proposal.compensationDelta}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-0.5">
              <span className="text-[11px] text-[#736858] dark:text-[#d4d0c8]">
                Press <kbd className="font-mono px-1 py-0.5 rounded bg-[#ebe4d5] dark:bg-[#25292f] text-[#252019] dark:text-white">Enter</kbd> to apply ·{' '}
                <kbd className="font-mono px-1 py-0.5 rounded bg-[#ebe4d5] dark:bg-[#25292f] text-[#252019] dark:text-white">Esc</kbd> to revert
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancelProposal}
                  className="px-3 py-1.5 text-xs font-medium text-[#544c40] dark:text-[#ece9e2] hover:text-[#252019] dark:hover:text-[#f0ece3] bg-[#ebe4d5] dark:bg-[#23272e] hover:bg-[#e1d8c5] dark:hover:bg-[#2c313a] rounded-lg transition-colors cursor-pointer"
                >
                  Revert
                </button>
                <button
                  type="button"
                  onClick={onApplyProposal}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#5d4d38] hover:bg-[#493c2b] dark:bg-[#b5894f] dark:hover:bg-[#cfa268] dark:text-[#111214] rounded-lg transition-colors cursor-pointer"
                >
                  Apply changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Single Clarifying Question State */}
        {!isInterpreting && !proposal && clarification && (
          <div className="p-4 space-y-3 bg-white dark:bg-[#181a1d]">
            <div>
              <p className="text-sm font-semibold text-[#252019] dark:text-white">{clarification.question}</p>
              <p className="text-xs text-[#544c40] dark:text-[#ece9e2] mt-0.5">{clarification.reason}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {clarification.options.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onAnswerClarification(idx)}
                  className="text-left px-3 py-2.5 rounded-lg border border-[#d6ccb8] dark:border-[#2d3138] bg-[#f3eee3] dark:bg-[#1f2226] hover:border-[#5d4d38] dark:hover:border-[#cfa268] hover:bg-[#efe8db] dark:hover:bg-[#2a2e35] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold font-mono tabular-nums text-[#252019] dark:text-white">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-[#544c40] dark:text-[#ece9e2] mt-0.5">{opt.detail}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Designed Error State */}
        {!isInterpreting && !proposal && !clarification && error && (
          <div className="p-4 bg-[#fef2f2] dark:bg-[#3f1616] text-[#991b1b] dark:text-[#fca5a5] text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-medium">{error.error}</p>
              <p className="text-[#b91c1c]/85 dark:text-[#fca5a5]/85">{error.suggestion}</p>
            </div>
          </div>
        )}

        {/* Quiet Quick Commands & Example Intents when Idle */}
        {!isInterpreting && !proposal && !clarification && !error && (
          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#d6ccb8] dark:divide-[#2d3138]">
            <div className="p-2">
              <p className="px-2.5 py-1 text-[11px] font-medium text-[#736858] dark:text-[#d4d0c8]">Try an intent</p>
              {EXAMPLE_INTENTS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => onSubmit(ex)}
                  className="w-full px-2.5 py-2 text-left text-xs text-[#252019] dark:text-white hover:bg-[#f3eee3] dark:hover:bg-[#25292f] rounded-md transition-colors cursor-pointer truncate"
                >
                  “{ex}”
                </button>
              ))}
            </div>
            <div className="p-2">
              <p className="px-2.5 py-1 text-[11px] font-medium text-[#736858] dark:text-[#d4d0c8]">Quick actions</p>
              {QUICK_COMMANDS.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.action}
                    type="button"
                    onClick={() => {
                      onQuickAction(cmd.action);
                      onClose();
                    }}
                    className="w-full px-2.5 py-2 flex items-center justify-between gap-3 text-xs text-[#252019] dark:text-white hover:bg-[#f3eee3] dark:hover:bg-[#25292f] rounded-md transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#736858] dark:text-[#d4d0c8]" aria-hidden="true" />
                      <span>{cmd.label}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#736858] dark:text-[#d4d0c8]">{cmd.hint}</span>
                  </button>
                );
              })}
              {canUndo && (
                <button
                  type="button"
                  onClick={() => {
                    onQuickAction('undo');
                    onClose();
                  }}
                  className="w-full px-2.5 py-2 flex items-center justify-between gap-3 text-xs text-[#252019] dark:text-white hover:bg-[#f3eee3] dark:hover:bg-[#25292f] rounded-md transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Undo2 className="w-3.5 h-3.5 text-[#736858] dark:text-[#d4d0c8]" aria-hidden="true" />
                    <span>Undo last change</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#736858] dark:text-[#d4d0c8]">⌘Z</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
