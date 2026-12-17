import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Assembly3DView } from './components/Assembly3DView';
import { CompartmentDesignView } from './components/CompartmentDesignView';
import { DielineViewport } from './components/DielineViewport';
import { ExportFormat, ExportModal } from './components/ExportModal';
import { Header, WorkspaceView } from './components/Header';
import { ParameterSidebar } from './components/ParameterSidebar';
import { PresetsView } from './components/PresetsView';
import { SpecSheetView } from './components/SpecSheetView';
import { WrapDesignView } from './components/WrapDesignView';
import {
  cloneCompartmentState,
  createInitialCompartmentMesh,
  unfoldCompartmentToDieline,
} from './engine/compartmentMeshEngine';
import { buildFoamTechnicalDieline, createInitialFoamState } from './engine/foamBooleanEngine';
import { BUILTIN_PRESETS, DEFAULT_BOX_PARAMS } from './engine/presets';
import { generateRigidBoxDieline } from './engine/rigidBoxGenerator';
import {
  createDefaultWrapDesigns,
  getDefaultWrapTargetForStyle,
} from './engine/wrapUvEngine';
import {
  BoxParams,
  CompartmentHistorySnapshot,
  CompartmentMeshState,
  CompartmentMode,
  FoamDesignState,
  ImportedMeshMeta,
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
  const [compartmentMode, setCompartmentMode] = useState<CompartmentMode>('paper');
  const [paperMesh, setPaperMesh] = useState<CompartmentMeshState>(() =>
    createInitialCompartmentMesh(DEFAULT_BOX_PARAMS)
  );
  const [foamState, setFoamState] = useState<FoamDesignState>(() =>
    createInitialFoamState(DEFAULT_BOX_PARAMS)
  );
  const [importedMeshes, setImportedMeshes] = useState<ImportedMeshMeta[]>([]);
  const importedMeshObjectsRef = useRef<Map<string, THREE.Group>>(new Map());
  const [historyPast, setHistoryPast] = useState<CompartmentHistorySnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<CompartmentHistorySnapshot[]>([]);

  const cloneFoam = (f: FoamDesignState): FoamDesignState => ({
    ...f,
    cutouts: f.cutouts.map((c) =>
      c.kind === 'sdf'
        ? { ...c, contours: c.contours.map((loop) => loop.map(([x, z]) => [x, z] as [number, number])) }
        : { ...c }
    ),
  });

  const cloneImportedMetas = (list: ImportedMeshMeta[]): ImportedMeshMeta[] =>
    list.map((m) => ({
      ...m,
      position: [...m.position] as [number, number, number],
      rotationDeg: [...m.rotationDeg] as [number, number, number],
      rawSizeMm: [...m.rawSizeMm] as [number, number, number],
    }));

  const disposeImportedObjects = useCallback(() => {
    importedMeshObjectsRef.current.forEach((group) => {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    });
    importedMeshObjectsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      disposeImportedObjects();
    };
  }, [disposeImportedObjects]);

  const currentSnapshotRef = useRef<CompartmentHistorySnapshot>({
    paperMesh,
    foamState,
    importedMeshes,
  });
  currentSnapshotRef.current = { paperMesh, foamState, importedMeshes };

  const pushCompartmentHistory = useCallback((baseSnapshot?: CompartmentHistorySnapshot) => {
    const src = baseSnapshot ?? currentSnapshotRef.current;
    const snap: CompartmentHistorySnapshot = {
      paperMesh: cloneCompartmentState(src.paperMesh),
      foamState: cloneFoam(src.foamState),
      importedMeshes: cloneImportedMetas(src.importedMeshes),
    };
    setHistoryPast((prev) => [...prev.slice(-29), snap]);
    setHistoryFuture([]);
  }, []);

  const handleUndoCompartment = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const target = past[past.length - 1];
      const cur = currentSnapshotRef.current;
      const redoSnap: CompartmentHistorySnapshot = {
        paperMesh: cloneCompartmentState(cur.paperMesh),
        foamState: cloneFoam(cur.foamState),
        importedMeshes: cloneImportedMetas(cur.importedMeshes),
      };
      setHistoryFuture((fut) => [...fut.slice(-29), redoSnap]);
      setPaperMesh(cloneCompartmentState(target.paperMesh));
      setFoamState(cloneFoam(target.foamState));
      setImportedMeshes(cloneImportedMetas(target.importedMeshes));
      return past.slice(0, -1);
    });
  }, []);

  const handleRedoCompartment = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const target = fut[fut.length - 1];
      const cur = currentSnapshotRef.current;
      const undoSnap: CompartmentHistorySnapshot = {
        paperMesh: cloneCompartmentState(cur.paperMesh),
        foamState: cloneFoam(cur.foamState),
        importedMeshes: cloneImportedMetas(cur.importedMeshes),
      };
      setHistoryPast((past) => [...past.slice(-29), undoSnap]);
      setPaperMesh(cloneCompartmentState(target.paperMesh));
      setFoamState(cloneFoam(target.foamState));
      setImportedMeshes(cloneImportedMetas(target.importedMeshes));
      return fut.slice(0, -1);
    });
  }, []);

  // Auto-resize untouched base compartment plane when box cavity dimensions change
  useEffect(() => {
    setPaperMesh((prev) => {
      if (
        Object.keys(prev.faces).length === 1 &&
        prev.cutouts.length === 0 &&
        (prev.meshCutouts?.length ?? 0) === 0 &&
        !prev.isConfirmed
      ) {
        return createInitialCompartmentMesh(params);
      }
      return prev;
    });
    setFoamState((prev) => ({
      ...prev,
      foamHeight: Math.min(prev.foamHeight, Math.max(6, params.height - 1)),
    }));
  }, [params.length, params.width, params.height, params.fitClearance]);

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
  const unfoldResult = useMemo(
    () => unfoldCompartmentToDieline(paperMesh, params),
    [paperMesh, params]
  );
  const foamDieline = useMemo(
    () => buildFoamTechnicalDieline(foamState, params),
    [foamState, params]
  );
  const activeCompartmentDieline =
    compartmentMode === 'paper' ? unfoldResult.dieline : foamDieline;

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
    const merged = { ...DEFAULT_BOX_PARAMS, ...nextParams };
    setParams(merged);
    setScope('all');
    setWrapTarget(getDefaultWrapTargetForStyle(nextParams.style));
    setPaperMesh(createInitialCompartmentMesh(merged));
    setFoamState(createInitialFoamState(merged));
    disposeImportedObjects();
    setImportedMeshes([]);
    setHistoryPast([]);
    setHistoryFuture([]);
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

        {activeView === 'compartment' && (
          <CompartmentDesignView
            params={params}
            mode={compartmentMode}
            onChangeMode={setCompartmentMode}
            paperMesh={paperMesh}
            onChangePaperMesh={setPaperMesh}
            foamState={foamState}
            onChangeFoamState={setFoamState}
            importedMeshes={importedMeshes}
            onChangeImportedMeshes={setImportedMeshes}
            importedMeshObjectsRef={importedMeshObjectsRef}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            onPushHistory={pushCompartmentHistory}
            onUndo={handleUndoCompartment}
            onRedo={handleRedoCompartment}
            unfoldResult={unfoldResult}
            foamDieline={foamDieline}
            onExportCompartment={() => {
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
            compartmentMode={compartmentMode}
            paperMesh={paperMesh}
            foamState={foamState}
            importedMeshes={importedMeshes}
            importedMeshObjectsRef={importedMeshObjectsRef}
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
        compartmentDieline={activeCompartmentDieline}
        compartmentLabel={
          compartmentMode === 'paper' ? 'Paper Compartment Dieline' : 'Foam Technical Drawing'
        }
        initialTarget={activeView === 'compartment' ? 'compartment' : 'box'}
      />
    </div>
  );
}
