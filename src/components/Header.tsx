import { useState } from 'react';
import {
  Download,
  Menu,
  X,
  Ruler,
  Palette,
  Layers,
  Box,
  FileSpreadsheet,
  Bookmark,
  Home,
} from 'lucide-react';

export type WorkspaceView =
  | 'home'
  | 'dieline'
  | 'wrap'
  | 'compartment'
  | 'assembly3d'
  | 'spec'
  | 'presets';

interface HeaderProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  icon: typeof Ruler;
}> = [
  { id: 'dieline', label: 'Dieline Studio', shortLabel: 'Dieline', icon: Ruler },
  { id: 'wrap', label: 'Wrap Studio', shortLabel: 'Wrap', icon: Palette },
  { id: 'compartment', label: 'Insert Studio', shortLabel: 'Insert', icon: Layers },
  { id: 'assembly3d', label: '3D Assembly', shortLabel: '3D View', icon: Box },
  { id: 'spec', label: 'Cut Sheet & BOM', shortLabel: 'Cut Sheet', icon: FileSpreadsheet },
  { id: 'presets', label: 'Saved Specs', shortLabel: 'Saved', icon: Bookmark },
];

export function Header({ activeView, onChangeView, onOpenExport }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHome = activeView === 'home';
  const currentItem = NAV_ITEMS.find((item) => item.id === activeView);
  const CurrentIcon = isHome ? Home : (currentItem?.icon ?? Ruler);
  const currentShortLabel = isHome ? 'Home' : (currentItem?.shortLabel ?? 'Dieline');

  const handleSelect = (view: WorkspaceView) => {
    onChangeView(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-2 lg:static pdf-panel border rounded-[6px] shrink-0 z-40">
      {/* Main Row */}
      <div className="h-12 lg:h-14 px-3 lg:px-5 flex items-center justify-between gap-2 lg:gap-8">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          title="Go to Projects Home"
          className="inline-flex items-center gap-2 font-display text-base lg:text-lg font-bold tracking-tight text-[#162a18] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b614e] rounded-md px-1 -ml-1 hover:bg-[#c9dfc0]/60 transition-colors"
        >
          <img
            src="/assets/aistudio/Mask_group_8892eef3.png"
            alt="FormaCAD logo"
            className="w-7 h-7 rounded-md object-cover border border-[#478433]/60 shrink-0"
          />
          <span>FormaCAD</span>
        </button>

        {/* Desktop Single-Row Navigation */}
        <nav
          className="hidden lg:flex items-center gap-1"
          aria-label="Primary workspace views"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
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

        {/* Mobile/Tablet Studio Switcher Trigger + Export Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
            className={`lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
              mobileMenuOpen
                ? 'bg-[#b2ea95] border-[#2d4a32]/55 text-[#162a18]'
                : 'bg-[#ecf4e7] border-[#478433]/40 text-[#162a18] hover:bg-[#c9dfc0]'
            }`}
          >
            <CurrentIcon className="w-3.5 h-3.5 text-[#2b614e] shrink-0" aria-hidden="true" />
            <span className="max-w-[96px] truncate sm:max-w-none">{currentShortLabel}</span>
            {mobileMenuOpen ? (
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Menu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 px-2.5 lg:px-4 py-1.5 lg:py-2 text-xs font-semibold text-[#f1f7ee] bg-[#2b614e] hover:bg-[#225040] border border-[#1f4839] rounded-md shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#478433]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Export CAD / 3D</span>
            <span className="sm:hidden">Export</span>
          </button>
        </div>
      </div>

      {/* Expandable Full-Width Mobile Studio Grid Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Workspace studios"
          className="lg:hidden border-t border-[#478433]/30 px-3 py-2.5 bg-[#e6f0e1]/95 rounded-b-[5px]"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 text-left text-xs rounded-md border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#b2ea95] border-[#2d4a32]/60 text-[#162a18] font-semibold'
                      : 'bg-[#f4f8f1] border-[#478433]/30 text-[#2d4a32] hover:bg-[#d8e8d1] font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#2b614e] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
