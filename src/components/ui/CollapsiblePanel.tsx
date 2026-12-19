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
        // Pinned panels remain open until unpinned
        return prev;
      }
      const nextOpen = !prev.open;
      writePanelPref(panelId, { pinned: false, open: nextOpen });
      return { open: nextOpen, pinned: false };
    });
  };

  const setOpen = (nextOpen: boolean) => {
    setState((prev) => {
      if (prev.pinned && !nextOpen) return prev;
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

  // Auto-open contextual panels when their condition activates (without overriding pin)
  useEffect(() => {
    if (autoReveal && !isOpen) {
      setOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoReveal]);

  const containerClasses =
    variant === 'hud'
      ? 'sage-hud-surface border border-[#405147] rounded-xl overflow-hidden'
      : variant === 'card'
        ? 'sage-glass border border-[#46584e]/75 ring-1 ring-[#3a4a41] rounded-xl shadow-[0_6px_24px_rgba(22,38,29,0.05)] overflow-hidden'
        : 'border-b border-[#35443b]/90';

  const headerClasses =
    variant === 'section'
      ? `w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
          isOpen
            ? 'bg-[#2b3932]/50'
            : 'bg-transparent hover:bg-[#33433a]/60'
        }`
      : `w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
          isOpen
            ? 'border-b border-[#35443b]/80 bg-[#2b3932]/55'
            : 'hover:bg-[#33433a]/65'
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
        className={`${headerClasses} cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5f8973]/60`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-[#dce4dd] truncate">
            {title}
          </span>
          {summary && (
            <span className="text-[11px] font-mono text-[#93a497] truncate tabular-nums">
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
            className={`p-1 rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5f8973] ${
              isPinned
                ? 'bg-[#3f6351] border-[#557c68] text-white shadow-xs'
                : 'bg-[#26332c]/80 border-[#3a4a41] text-[#859789] hover:text-[#edf2ee] hover:bg-[#36483e]'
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
            className={`p-1 rounded-md text-[#93a497] transition-colors ${
              isPinned
                ? 'opacity-35 cursor-not-allowed'
                : 'hover:text-[#edf2ee] hover:bg-[#35473d]/80 cursor-pointer'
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

  return (
    <div ref={rootRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5f8973] ${
          isOpen || isPinned
            ? 'bg-[#2d3f35] border-[#577c68] text-[#c9e0d3]'
            : 'bg-[#27352d]/88 border-[#3a4a41] text-[#c8d4ca] hover:bg-[#36483e] hover:border-[#587062]'
        }`}
      >
        {icon}
        <span>{label}</span>
        {badge && (
          <span className="font-mono text-[10px] text-[#9bb8a8] tabular-nums">
            {badge}
          </span>
        )}
        {isPinned && <Pin className="w-3 h-3 text-[#9ac3ad]" aria-hidden="true" />}
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#93a497] transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute top-full mt-2 z-40 ${
            align === 'left' ? 'left-0' : 'right-0'
          } ${widthClass} rounded-xl border ${
            overWebGL
              ? 'sage-hud-surface border-[#405147]'
              : 'sage-glass border-[#46584e]/80 ring-1 ring-[#3a4a41] shadow-[0_14px_34px_rgba(22,38,29,0.12)]'
          } overflow-hidden`}
        >
          <div className="px-3.5 py-2 border-b border-[#35443b]/85 flex items-center justify-between gap-2 bg-[#2b3932]/65">
            <span className="text-[11px] font-semibold text-[#dce4dd]">{label}</span>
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
                  ? 'bg-[#3f6351] border-[#557c68] text-white'
                  : 'bg-[#27352d]/88 border-[#3a4a41] text-[#93a497] hover:text-[#edf2ee] hover:bg-[#36483e]'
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
