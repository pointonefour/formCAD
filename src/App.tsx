import { useEffect, useMemo, useState } from 'react';
import { Assembly3DView } from './components/Assembly3DView';
import { DielineViewport } from './components/DielineViewport';
import { ExportFormat, ExportModal } from './components/ExportModal';
import { Header, WorkspaceView } from './components/Header';
import { ParameterSidebar } from './components/ParameterSidebar';
import { PresetsView } from './components/PresetsView';
import { SpecSheetView } from './components/SpecSheetView';
import { WrapDesignView } from './components/WrapDesignView';
import { BUILTIN_PRESETS, DEFAULT_BOX_PARAMS } from './engine/presets';
import { generateRigidBoxDieline } from './engine/rigidBoxGenerator';
import {
  createDefaultWrapDesigns,
  getDefaultWrapTargetForStyle,
} from './engine/wrapUvEngine';
import {
  BoxParams,
  LayerName,
  PartScope,
  SavedPreset,
  WrapDesignMap,
  WrapTargetId,
} from './types/dieline';

const STORAGE_KEY = 'formacad_saved_presets_v1';

const INITIAL_LAYERS = new Set<LayerName>([
  'CUT',
  'CREASE',
  'V_GROOVE',
  'WRAP_CUT',
  'ADVERT_ZONE',
  'BLEED',
  'DIMENSIONS',
  'TITLE_BLOCK',
]);

export default function App() {
  const [params, setParams] = useState<BoxParams>(DEFAULT_BOX_PARAMS);
  const [scope, setScope] = useState<PartScope>('all');
  const [activeView, setActiveView] = useState<WorkspaceView>('dieline');
  const [visibleLayers, setVisibleLayers] = useState<Set<LayerName>>(INITIAL_LAYERS);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');
  const [simProgress, setSimProgress] = useState(100);
  const [wrapDesigns, setWrapDesigns] = useState<WrapDesignMap>(() =>
    createDefaultWrapDesigns()
  );
  const [wrapTarget, setWrapTarget] = useState<WrapTargetId>(() =>
    getDefaultWrapTargetForStyle(DEFAULT_BOX_PARAMS.style)
  );

  const [customPresets, setCustomPresets] = useState<SavedPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedPreset[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customPresets));
    } catch {
      // Ignore storage quota errors
    }
  }, [customPresets]);

  const dieline = useMemo(() => generateRigidBoxDieline(params, scope), [params, scope]);

  const handleToggleLayer = (layer: LayerName) => {
    setVisibleLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });
  };

  const handleSavePreset = (name: string, description: string) => {
    const newPreset: SavedPreset = {
      id: `custom-${Date.now()}`,
      name,
      description,
      createdAt: new Date().toISOString().slice(0, 10),
      params: { ...params, partName: name },
    };
    setCustomPresets((prev) => [newPreset, ...prev]);
  };

  const handleDeletePreset = (id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const handleLoadPreset = (nextParams: BoxParams) => {
    setParams({ ...DEFAULT_BOX_PARAMS, ...nextParams });
    setScope('all');
    setWrapTarget(getDefaultWrapTargetForStyle(nextParams.style));
    setActiveView('dieline');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenExport={() => {
          setExportFormat(activeView === 'assembly3d' ? 'glb' : 'pdf');
          setExportOpen(true);
        }}
      />

      <main className="flex-1 flex flex-col lg:flex-row min-h-0">
        {(activeView === 'dieline' || activeView === 'assembly3d') && (
          <ParameterSidebar
            params={params}
            scope={scope}
            onChangeParams={setParams}
            onChangeScope={setScope}
            computedSummary={dieline.compensationSummary}
          />
        )}

        {activeView === 'dieline' && (
          <DielineViewport
            dieline={dieline}
            params={params}
            visibleLayers={visibleLayers}
            onToggleLayer={handleToggleLayer}
            wrapDesigns={wrapDesigns}
          />
        )}

        {activeView === 'wrap' && (
          <WrapDesignView
            params={params}
            wrapDesigns={wrapDesigns}
            activeTarget={wrapTarget}
            onChangeTarget={setWrapTarget}
            onChangeWrapDesigns={setWrapDesigns}
            onOpen3DPreview={() => setActiveView('assembly3d')}
            onExportWrapPdf={() => {
              setExportFormat('pdf');
              setExportOpen(true);
            }}
          />
        )}

        {activeView === 'assembly3d' && (
          <Assembly3DView
            params={params}
            simProgress={simProgress}
            onChangeSimProgress={setSimProgress}
            onExport3D={() => {
              setExportFormat('glb');
              setExportOpen(true);
            }}
            wrapDesigns={wrapDesigns}
            onOpenWrapStudio={() => setActiveView('wrap')}
          />
        )}

        {activeView === 'spec' && <SpecSheetView dieline={dieline} params={params} />}

        {activeView === 'presets' && (
          <PresetsView
            currentParams={params}
            customPresets={customPresets}
            builtinPresets={BUILTIN_PRESETS}
            onLoadPreset={handleLoadPreset}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
          />
        )}
      </main>

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        dieline={dieline}
        params={params}
        initialFormat={exportFormat}
        currentSimProgress={simProgress}
        wrapDesigns={wrapDesigns}
      />
    </div>
  );
}
