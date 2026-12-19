import { useState } from 'react';
import { BookmarkPlus, Trash2, ArrowUpRight } from 'lucide-react';
import { BoxParams, SavedPreset } from '../types/dieline';
import { formatDim } from '../engine/presets';
import { CollapsiblePanel } from './ui/CollapsiblePanel';

interface PresetsViewProps {
  currentParams: BoxParams;
  customPresets: SavedPreset[];
  builtinPresets: SavedPreset[];
  onLoadPreset: (params: BoxParams) => void;
  onSavePreset: (name: string, description: string) => void;
  onDeletePreset: (id: string) => void;
}

export function PresetsView({
  currentParams,
  customPresets,
  builtinPresets,
  onLoadPreset,
  onSavePreset,
  onDeletePreset,
}: PresetsViewProps) {
  const [name, setName] = useState(currentParams.partName);
  const [notes, setNotes] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const desc =
      notes.trim() ||
      `${formatDim(currentParams.length, currentParams.unit, 0)} × ${formatDim(
        currentParams.width,
        currentParams.unit,
        0
      )} × ${formatDim(currentParams.height, currentParams.unit, 0)} ${currentParams.unit} · T=${formatDim(
        currentParams.boardThickness,
        currentParams.unit,
        2
      )}${currentParams.unit}`;
    onSavePreset(trimmed, desc);
    setNotes('');
  };

  return (
    <div className="flex-1 sage-atmosphere h-[calc(100vh-3.5rem)] overflow-y-auto p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="pb-4 border-b border-[#3a4a41]">
          <h1 className="font-display text-2xl font-bold text-[#dce4dd] tracking-tight">
            Packaging Specification Library
          </h1>
          <p className="text-sm text-[#a2b3a6] mt-1">
            Load industry-standard rigid box and folding carton templates or save your active dimensions locally.
          </p>
        </div>

        {/* Save Active Configuration (Low Priority Collapsible) */}
        <CollapsiblePanel
          panelId="presets.save"
          title="Save Active Configuration"
          priority="low"
          variant="card"
          summary={currentParams.partNumber}
        >
          <form onSubmit={handleSave} className="flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[200px]">
              <span className="text-xs font-medium text-[#aebfae] block mb-1">Specification Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Custom Serum Shoulder Box"
                className="w-full h-9 px-3 text-sm text-[#dce4dd] bg-[#28362e]/92 border border-[#405147] rounded-lg focus:outline-none focus:bg-[#2d3d34] focus:border-[#638f78]"
              />
            </label>
            <label className="flex-1 min-w-[200px]">
              <span className="text-xs font-medium text-[#aebfae] block mb-1">Notes (Optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Board grade, finish, client reference..."
                className="w-full h-9 px-3 text-sm text-[#dce4dd] bg-[#28362e]/92 border border-[#405147] rounded-lg focus:outline-none focus:bg-[#2d3d34] focus:border-[#638f78]"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold text-white bg-[#3f6351] hover:bg-[#4d7561] rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Current Spec</span>
            </button>
          </form>
        </CollapsiblePanel>

        {/* Custom Saved Specs */}
        <CollapsiblePanel
          panelId="presets.custom"
          title="Saved Custom Specifications"
          priority="high"
          variant="card"
          summary={`${customPresets.length}`}
        >
          {customPresets.length === 0 ? (
            <div className="bg-[#27352d]/88 border border-[#3a4a41] rounded-lg p-5 text-sm text-[#8c9e90]">
              No custom specifications saved yet. Expand "Save Active Configuration" above to archive your active dimensions.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="bg-[#28362e]/92 border border-[#3a4a41] rounded-lg p-4 flex items-center justify-between gap-4 hover:border-[#9DB5A3] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#dce4dd] truncate">{preset.name}</div>
                    <div className="text-xs text-[#8c9e90] font-mono mt-0.5 truncate">{preset.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadPreset(preset.params)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#c9e0d3] bg-[#293830] hover:bg-[#D2E4D6] rounded-lg border border-[#2D5A47]/25 cursor-pointer"
                    >
                      <span>Load</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      className="p-1.5 text-[#7c8f81] hover:text-red-600 rounded-lg border border-[#3a4a41] hover:border-red-200 cursor-pointer"
                      aria-label={`Delete ${preset.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CollapsiblePanel>

        {/* Standard Reference Templates */}
        <CollapsiblePanel
          panelId="presets.builtin"
          title="Reference Box & Carton Templates"
          priority="high"
          variant="card"
          summary={`${builtinPresets.length}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {builtinPresets.map((preset) => (
              <div
                key={preset.id}
                className="bg-[#28362e]/92 border border-[#3a4a41] rounded-lg p-4 flex items-center justify-between gap-4 hover:border-[#9DB5A3] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#dce4dd] truncate">{preset.name}</div>
                  <div className="text-xs text-[#8c9e90] font-mono mt-0.5 truncate">{preset.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onLoadPreset(preset.params)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#d3ddd4] bg-[#26322b] hover:bg-[#DFEAE1] rounded-lg border border-[#3a4a41] shrink-0 cursor-pointer"
                >
                  <span>Load Template</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </CollapsiblePanel>
      </div>
    </div>
  );
}
