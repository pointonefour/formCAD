import { Box, ClipboardList, LayoutGrid, Palette, PenTool } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { WorkspaceView } from './Header';

interface BottomWorkspaceMenuProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
}

const MENU_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  hint: string;
  icon: LucideIcon;
}> = [
  { id: 'dieline', label: '2D', hint: 'Dieline & cut sheet', icon: PenTool },
  { id: 'wrap', label: 'Wrap', hint: 'Overwrap & print', icon: Palette },
  { id: 'assembly3d', label: '3D', hint: 'Folded assembly', icon: Box },
  { id: 'compartment', label: 'Inserts', hint: 'Paper & foam dividers', icon: LayoutGrid },
  { id: 'spec', label: 'Spec', hint: 'BOM, nesting & project', icon: ClipboardList },
];

export function BottomWorkspaceMenu({
  activeView,
  onSelectView,
}: BottomWorkspaceMenuProps) {
  return (
    <div
      className="fixed bottom-0 inset-x-0 z-30 h-44 pointer-events-none flex items-end justify-center pb-[max(0.85rem,env(safe-area-inset-bottom))]"
      style={{
        background:
          'linear-gradient(to top, rgba(var(--fc-canvas-rgb), 0.90) 0%, rgba(var(--fc-canvas-rgb), 0.72) 16%, rgba(var(--fc-canvas-rgb), 0.46) 36%, rgba(var(--fc-canvas-rgb), 0.22) 58%, rgba(var(--fc-canvas-rgb), 0.07) 80%, rgba(var(--fc-canvas-rgb), 0) 100%)',
      }}
    >
      <nav
        aria-label="Workbench navigation"
        className="pointer-events-auto inline-flex items-center gap-1 p-1.5 rounded-full border border-[#6a5c47]/45 dark:border-[#3c414b]/75 backdrop-blur-md shadow-[0_14px_34px_-12px_rgba(24,20,16,0.5)] max-w-[calc(100vw-24px)]"
        style={{
          background:
            'linear-gradient(125deg, rgba(40, 34, 27, 0.94) 0%, rgba(58, 49, 38, 0.92) 48%, rgba(30, 26, 21, 0.96) 100%)',
        }}
      >
        {MENU_ITEMS.map((item) => {
          const active = activeView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              title={`${item.label} — ${item.hint}`}
              aria-label={`${item.label} workbench (${item.hint})`}
              aria-current={active ? 'page' : undefined}
              className={`h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-[background-color,color,padding,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3eee3] ${
                active
                  ? 'px-4 bg-gradient-to-r from-[#b45309] to-[#c96414] text-white shadow-[0_4px_14px_-2px_rgba(180,83,9,0.55)]'
                  : 'px-3 sm:px-3.5 text-[#f3eee3]/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span
                className={`whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] text-xs font-semibold tracking-tight ${
                  active ? 'max-w-20 opacity-100 ml-2' : 'max-w-0 opacity-0 ml-0'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
