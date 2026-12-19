import { Download } from 'lucide-react';

export type WorkspaceView = 'dieline' | 'wrap' | 'compartment' | 'assembly3d' | 'spec' | 'presets';

interface HeaderProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceView; label: string }> = [
  { id: 'dieline', label: 'Dieline Studio' },
  { id: 'wrap', label: 'Wrap Studio' },
  { id: 'compartment', label: 'Compartment Design' },
  { id: 'assembly3d', label: '3D Assembly' },
  { id: 'spec', label: 'Cut Sheet & BOM' },
  { id: 'presets', label: 'Saved Specs' },
];

export function Header({ activeView, onChangeView, onOpenExport }: HeaderProps) {
  return (
    <header className="h-14 pdf-panel border rounded-[6px] px-5 flex items-center justify-between gap-8 shrink-0 z-30">
      <button
        type="button"
        onClick={() => onChangeView('dieline')}
        className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#162a18] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b614e] rounded-md"
      >
        <img
          src="/assets/aistudio/Mask_group_8892eef3.png"
          alt="FormaCAD logo"
          className="w-7 h-7 rounded-md object-cover border border-[#478433]/60 shrink-0"
        />
        <span>FormaCAD</span>
      </button>

      <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Primary workspace views">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`px-3 py-1.5 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b614e] ${
                isActive
                  ? 'text-[#162a18] bg-[#b2ea95] border border-[#2d4a32]/55 font-semibold shadow-2xs'
                  : 'text-[#2d4a32] border border-transparent hover:text-[#162a18] hover:bg-[#c9dfc0]/80 font-medium'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#f1f7ee] bg-[#2b614e] hover:bg-[#225040] border border-[#1f4839] rounded-md shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#478433]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export CAD / 3D</span>
        </button>
      </div>
    </header>
  );
}
