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
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
      <button
        type="button"
        onClick={() => onChangeView('dieline')}
        className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
      >
        FormaCAD
      </button>

      <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary workspace views">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'text-blue-600 border-blue-600'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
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
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export CAD / 3D</span>
        </button>
      </div>
    </header>
  );
}
