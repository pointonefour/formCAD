import React, { useEffect, useState } from 'react';
import { ChevronDown, Pin } from 'lucide-react';

const PANEL_PREFS_STORAGE_KEY = 'formacad_panel_prefs_v1';

interface StoredPanelPref {
  pinned?: boolean;
  open?: boolean;
}

function readAllPanelPrefs(): Record<string, StoredPanelPref> {
  try {
    const raw = localStorage.getItem(PANEL_PREFS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredPanelPref>) : {};
  } catch {
    return {};
  }
}

function writePanelPref(panelId: string, pref: StoredPanelPref) {
  try {
    const all = readAllPanelPrefs();
    all[panelId] = pref;
    localStorage.setItem(PANEL_PREFS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function usePanelState(panelId: string, defaultOpen: boolean) {
  const [state, setState] = useState<{ open: boolean; pinned: boolean }>(() => {
    const saved = readAllPanelPrefs()[panelId];
    const pinned = Boolean(saved?.pinned);
    const open = pinned ? true : saved?.open ?? defaultOpen;
    return { open, pinned };
  });

  const toggleOpen = () => {
    setState((prev) => {
      if (prev.pinned) {
        return prev;
      }
      const nextOpen = !prev.open;
      writePanelPref(panelId, { pinned: false, open: nextOpen });
      return { open: nextOpen, pinned: false };
    });
  };

  const setOpen = (nextOpen: boolean) => {
    setState((prev) => {
      if ((prev.pinned && !nextOpen) || prev.open === nextOpen) return prev;
      writePanelPref(panelId, { pinned: prev.pinned, open: nextOpen });
      return { ...prev, open: nextOpen };
    });
  };

  const togglePin = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setState((prev) => {
      const nextPinned = !prev.pinned;
      const nextOpen = nextPinned ? true : prev.open;
      writePanelPref(panelId, { pinned: nextPinned, open: nextOpen });
      return { open: nextOpen, pinned: nextPinned };
    });
  };

  return {
    isOpen: state.pinned || state.open,
    isPinned: state.pinned,
    toggleOpen,
    setOpen,
    togglePin,
  };
}

export interface CollapsiblePanelProps {
  panelId: string;
  title: string;
  priority?: 'high' | 'low';
  defaultOpen?: boolean;
  /** When true, auto-expands contextual panels when activated (still collapsible when unpinned). */
  autoReveal?: boolean;
  summary?: React.ReactNode;
  headerActions?: React.ReactNode;
  variant?: 'section' | 'card' | 'hud';
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export function CollapsiblePanel({
  panelId,
  title,
  priority = 'high',
  defaultOpen,
  autoReveal = false,
  summary,
  headerActions,
  variant = 'section',
  className = '',
  bodyClassName = '',
  children,
}: CollapsiblePanelProps) {
  const resolvedDefault = defaultOpen ?? priority === 'high';
  const { isOpen, isPinned, toggleOpen, setOpen, togglePin } = usePanelState(
    panelId,
    resolvedDefault
  );

  useEffect(() => {
    if (autoReveal && !isOpen) {
      setOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoReveal]);

  const containerClasses =
    variant === 'hud'
      ? 'sage-hud-surface border border-[#478433] rounded-[6px] overflow-hidden'
      : variant === 'card'
        ? 'pdf-panel border border-[#478433] rounded-[6px] overflow-hidden'
        : 'border-b border-[#478433]/25 last:border-b-0';

  const headerClasses =
    variant === 'section'
      ? `w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
          isOpen ? 'bg-[#cde0c4]/55' : 'bg-transparent hover:bg-[#c9dfc0]/65'
        }`
      : `w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
          isOpen
            ? 'border-b border-[#478433]/28 bg-[#cde0c4]/65'
            : 'hover:bg-[#c9dfc0]/65'
        }`;

  return (
    <section className={`${containerClasses} ${className}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleOpen();
          }
        }}
        aria-expanded={isOpen}
        className={`${headerClasses} cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b614e]/60`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-[#162a18] truncate">
            {title}
          </span>
          {summary && (
            <span className="text-[11px] font-mono text-[#48664d] truncate tabular-nums">
              {summary}
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {headerActions}

          <button
            type="button"
            onClick={togglePin}
            aria-pressed={isPinned}
            title={
              isPinned
                ? 'Pinned open — click to unpin panel'
                : 'Pin panel so it always stays open'
            }
            className={`p-1 rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b614e] ${
              isPinned
                ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee] shadow-2xs'
                : 'bg-[#e6f0e1] border-[#478433]/35 text-[#48664d] hover:text-[#162a18] hover:bg-[#c9dfc0]'
            }`}
          >
            <Pin className={`w-3 h-3 transition-transform ${isPinned ? 'rotate-0' : 'rotate-45'}`} />
          </button>

          <button
            type="button"
            onClick={toggleOpen}
            disabled={isPinned}
            title={
              isPinned
                ? 'Panel is pinned open'
                : isOpen
                  ? 'Collapse panel'
                  : 'Expand panel'
            }
            className={`p-1 rounded-md text-[#48664d] transition-colors ${
              isPinned
                ? 'opacity-35 cursor-not-allowed'
                : 'hover:text-[#162a18] hover:bg-[#c9dfc0] cursor-pointer'
            }`}
            aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          className={
            bodyClassName ||
            (variant === 'section' ? 'px-4 pb-4 pt-3' : 'p-3.5')
          }
        >
          {children}
        </div>
      )}
    </section>
  );
}

export interface PinnableDropdownProps {
  panelId: string;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  align?: 'left' | 'right';
  overWebGL?: boolean;
  onMintPill?: boolean;
  defaultOpen?: boolean;
  widthClass?: string;
  children: React.ReactNode;
}

export function PinnableDropdown({
  panelId,
  label,
  icon,
  badge,
  align = 'right',
  overWebGL = false,
  onMintPill = false,
  defaultOpen = false,
  widthClass = 'w-72',
  children,
}: PinnableDropdownProps) {
  const { isOpen, isPinned, toggleOpen, setOpen, togglePin } = usePanelState(
    panelId,
    defaultOpen
  );
  const rootRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || isPinned) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isPinned]);

  const triggerClasses = onMintPill
    ? isOpen || isPinned
      ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee]'
      : 'bg-[#d8e8d1]/85 border-[#2d4a32]/50 text-[#162a18] hover:bg-[#ecf4e7]'
    : isOpen || isPinned
      ? 'bg-[#b2ea95] border-[#2d4a32]/65 text-[#162a18]'
      : 'bg-[#e6f0e1] border-[#478433]/40 text-[#2d4a32] hover:bg-[#c9dfc0] hover:border-[#478433]/70';

  return (
    <div ref={rootRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b614e] ${triggerClasses}`}
      >
        {icon}
        <span>{label}</span>
        {badge && (
          <span
            className={`font-mono text-[10px] tabular-nums ${
              onMintPill && (isOpen || isPinned) ? 'text-[#d8e8d1]' : 'text-[#48664d]'
            }`}
          >
            {badge}
          </span>
        )}
        {isPinned && <Pin className="w-3 h-3" aria-hidden="true" />}
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute top-full mt-2 z-50 ${
            align === 'left' ? 'left-0' : 'right-0'
          } ${widthClass} rounded-[6px] border ${
            overWebGL ? 'sage-hud-surface border-[#478433]' : 'pdf-panel border-[#478433]'
          } shadow-[0_14px_30px_-8px_rgba(16,44,29,0.28)] overflow-hidden text-[#162a18]`}
        >
          <div className="px-3.5 py-2 border-b border-[#478433]/28 flex items-center justify-between gap-2 bg-[#cde0c4]/75">
            <span className="text-[11px] font-semibold text-[#162a18]">{label}</span>
            <button
              type="button"
              onClick={togglePin}
              aria-pressed={isPinned}
              title={
                isPinned
                  ? 'Pinned open — click to unpin'
                  : 'Pin dropdown so it stays open'
              }
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                isPinned
                  ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee]'
                  : 'bg-[#ecf4e7] border-[#478433]/35 text-[#48664d] hover:text-[#162a18] hover:bg-[#c9dfc0]'
              }`}
            >
              <Pin className={`w-2.5 h-2.5 ${isPinned ? 'rotate-0' : 'rotate-45'}`} />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
          </div>
          <div className="p-3">{children}</div>
        </div>
      )}
    </div>
  );
}
