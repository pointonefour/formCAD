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
      ? 'sage-hud-surface border border-[#c4b8a1] dark:border-[#2d3138] rounded-[6px] overflow-hidden'
      : variant === 'card'
        ? 'pdf-panel border border-[#c4b8a1] dark:border-[#2d3138] rounded-[6px] overflow-hidden'
        : 'border-b border-[#c4b8a1]/25 dark:border-[#2d3138] last:border-b-0';

  const headerClasses =
    variant === 'section'
      ? `w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
          isOpen ? 'bg-[#dfd5c2]/55 dark:bg-[#22262c]' : 'bg-transparent hover:bg-[#dcd2be]/65 dark:hover:bg-[#22262c]/70'
        }`
      : `w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
          isOpen
            ? 'border-b border-[#c4b8a1]/28 dark:border-[#2d3138] bg-[#dfd5c2]/65 dark:bg-[#22262c]'
            : 'hover:bg-[#dcd2be]/65 dark:hover:bg-[#22262c]/70'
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
        className={`${headerClasses} cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d4d38]/60 dark:focus-visible:ring-[#cfa268]/60`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-[#252019] dark:text-white truncate">
            {title}
          </span>
          {summary && (
            <span className="text-[11px] font-mono text-[#6b6152] dark:text-[#d8d4cc] truncate tabular-nums">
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
            className={`p-1 rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d4d38] dark:focus-visible:ring-[#cfa268] ${
              isPinned
                ? 'bg-[#5d4d38] border-[#453929] text-[#faf6ed] dark:bg-[#b5894f] dark:border-[#cfa268]/50 dark:text-[#111214] shadow-2xs'
                : 'bg-[#efe9dc] dark:bg-[#23272e] border-[#c4b8a1]/35 dark:border-[#383d46] text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-[#f0ece3] hover:bg-[#dcd2be] dark:hover:bg-[#2c313a]'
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
            className={`p-1 rounded-md text-[#6b6152] dark:text-[#d8d4cc] transition-colors ${
              isPinned
                ? 'opacity-35 cursor-not-allowed'
                : 'hover:text-[#252019] dark:hover:text-[#f0ece3] hover:bg-[#dcd2be] dark:hover:bg-[#2c313a] cursor-pointer'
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

      <div
        aria-hidden={!isOpen}
        className={`grid fc-collapse-grid ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">
          <div
            className={
              bodyClassName ||
              (variant === 'section' ? 'px-4 pb-4 pt-3' : 'p-3.5')
            }
          >
            {children}
          </div>
        </div>
      </div>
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
      ? 'bg-[#5d4d38] border-[#453929] text-[#faf6ed] dark:bg-[#b5894f] dark:border-[#cfa268]/50 dark:text-[#111214]'
      : 'bg-[#e5dccb]/85 dark:bg-[#23272e] border-[#4d453a]/50 dark:border-[#383d46] text-[#252019] dark:text-white hover:bg-[#f4efe4] dark:hover:bg-[#2c313a]'
    : isOpen || isPinned
      ? 'bg-[#d6cab3] dark:bg-[#3a3225] border-[#4d453a]/65 dark:border-[#cfa268]/50 text-[#252019] dark:text-[#f5deb8]'
      : 'bg-[#efe9dc] dark:bg-[#23272e] border-[#c4b8a1]/40 dark:border-[#383d46] text-[#4d453a] dark:text-[#ece9e2] hover:bg-[#dcd2be] dark:hover:bg-[#2c313a] hover:border-[#c4b8a1]/70 dark:hover:border-[#4b515e]';

  return (
    <div ref={rootRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d4d38] dark:focus-visible:ring-[#cfa268] ${triggerClasses}`}
      >
        {icon}
        <span>{label}</span>
        {badge && (
          <span
            className={`font-mono text-[10px] tabular-nums ${
              onMintPill && (isOpen || isPinned) ? 'text-[#e5dccb] dark:text-[#111214]/80' : 'text-[#6b6152] dark:text-[#d8d4cc]'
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
            overWebGL ? 'sage-hud-surface border-[#c4b8a1] dark:border-[#2d3138]' : 'pdf-panel border-[#c4b8a1] dark:border-[#2d3138]'
          } shadow-[0_14px_30px_-8px_rgba(37,32,25,0.28)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65)] overflow-hidden text-[#252019] dark:text-white`}
        >
          <div className="px-3.5 py-2 border-b border-[#c4b8a1]/28 dark:border-[#2d3138] flex items-center justify-between gap-2 bg-[#dfd5c2]/75 dark:bg-[#22262c]">
            <span className="text-[11px] font-semibold text-[#252019] dark:text-white">{label}</span>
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
                  ? 'bg-[#5d4d38] border-[#453929] text-[#faf6ed] dark:bg-[#b5894f] dark:border-[#cfa268]/50 dark:text-[#111214]'
                  : 'bg-[#f4efe4] dark:bg-[#23272e] border-[#c4b8a1]/35 dark:border-[#383d46] text-[#6b6152] dark:text-[#d8d4cc] hover:text-[#252019] dark:hover:text-[#f0ece3] hover:bg-[#dcd2be] dark:hover:bg-[#2c313a]'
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
