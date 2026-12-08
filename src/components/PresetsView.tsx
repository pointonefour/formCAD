import { useState } from 'react';
import { BookmarkPlus, Trash2, ArrowUpRight } from 'lucide-react';
import { BoxParams, SavedPreset } from '../types/dieline';
import { formatDim } from '../engine/presets';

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
    <div className="flex-1 bg-slate-50 h-[calc(100vh-3.5rem)] overflow-y-auto p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Packaging Specification Library</h1>
          <p className="text-sm text-slate-600 mt-1">
            Load industry-standard rigid box configurations or save your active dimensions and board tolerances locally.
          </p>
        </div>

        {/* Save Active Configuration */}
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-end gap-3"
        >
          <label className="flex-1 min-w-[200px]">
            <span className="text-xs font-medium text-slate-700 block mb-1">Specification Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Custom Serum Shoulder Box"
              className="w-full h-9 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </label>
          <label className="flex-1 min-w-[200px]">
            <span className="text-xs font-medium text-slate-700 block mb-1">Notes (Optional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Board grade, finish, client reference..."
              className="w-full h-9 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Current Spec</span>
          </button>
        </form>

        {/* Custom Saved Specs */}
        <section>
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Saved Custom Specifications ({customPresets.length})
          </h2>
          {customPresets.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-md p-6 text-sm text-slate-500">
              No custom specifications saved yet. Adjust dimensions in Dieline Studio and save your configuration above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="bg-white border border-slate-200 rounded-md p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{preset.name}</div>
                    <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">{preset.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadPreset(preset.params)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 cursor-pointer"
                    >
                      <span>Load</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded border border-slate-200 hover:border-red-200 cursor-pointer"
                      aria-label={`Delete ${preset.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Standard Reference Templates */}
        <section>
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Reference Rigid Box Templates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {builtinPresets.map((preset) => (
              <div
                key={preset.id}
                className="bg-white border border-slate-200 rounded-md p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">{preset.name}</div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">{preset.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onLoadPreset(preset.params)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 shrink-0 cursor-pointer"
                >
                  <span>Load Template</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
