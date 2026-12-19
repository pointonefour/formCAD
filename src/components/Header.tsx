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
    <header className="h-14 sage-glass border-b border-[#3a4a41] px-6 flex items-center justify-between gap-8 shrink-0 z-30">
      <button
        type="button"
        onClick={() => onChangeView('dieline')}
        className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#dce4dd] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4e7361] rounded-md"
      >
        <img
          src="/assets/aistudio/Mask_group_8892eef3.png"
          alt="FormaCAD logo"
          className="w-7 h-7 rounded-md object-cover border border-[#4b5e53] shrink-0"
        />
        <span>FormaCAD</span>
      </button>

      <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary workspace views">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4e7361] ${
                isActive
                  ? 'text-[#c9dfd2] border-[#5f8973] font-semibold'
                  : 'text-[#8ea093] border-transparent hover:text-[#dce4dd] hover:border-[#4b5f54]'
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
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#eef3ef] bg-[#3f6351] hover:bg-[#4d7561] border border-[#547b67]/60 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5f8973]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export CAD / 3D</span>
        </button>
      </div>
    </header>
  );
}
