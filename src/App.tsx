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
  clonePaperBody,
  COMPARTMENT_BODY_PALETTE,
  createInitialCompartmentMesh,
  createPaperCompartmentBody,
  mergeSeparatedCompartmentDielines,
  unfoldCompartmentToDieline,
} from './engine/compartmentMeshEngine';
import { buildFoamTechnicalDieline, createInitialFoamState } from './engine/foamBooleanEngine';
import { BUILTIN_PRESETS, DEFAULT_BOX_PARAMS, getDrawerCount } from './engine/presets';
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
  DrawerCompartmentConfig,
  FoamDesignState,
  ImportedMeshMeta,
  LayerName,
  PaperCompartmentBody,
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

function cloneFoamState(f: FoamDesignState): FoamDesignState {
  return {
    ...f,
    cutouts: f.cutouts.map((c) =>
      c.kind === 'sdf'
        ? {
            ...c,
            contours: c.contours.map((loop) =>
              loop.map(([x, z]) => [x, z] as [number, number])
            ),
          }
        : { ...c }
    ),
  };
}

function cloneImportedMetasList(list: ImportedMeshMeta[]): ImportedMeshMeta[] {
  return list.map((m) => ({
    ...m,
    position: [...m.position] as [number, number, number],
    rotationDeg: [...m.rotationDeg] as [number, number, number],
    rawSizeMm: [...m.rawSizeMm] as [number, number, number],
  }));
}

function createDefaultDrawerSlot(params: BoxParams): DrawerCompartmentConfig {
  const initialBody = createPaperCompartmentBody(params, 0);
  return {
    mode: 'paper',
    paperBodies: [initialBody],
    activePaperBodyId: initialBody.id,
    foamState: createInitialFoamState(params),
    importedMeshes: [],
  };
}

function cloneDrawerSlot(src: DrawerCompartmentConfig): DrawerCompartmentConfig {
  const clonedBodies = src.paperBodies.map(clonePaperBody);
  return {
    mode: src.mode,
    paperBodies: clonedBodies,
    activePaperBodyId:
      clonedBodies.some((b) => b.id === src.activePaperBodyId)
        ? src.activePaperBodyId
        : clonedBodies[0]?.id ?? 'body-1',
    foamState: cloneFoamState(src.foamState),
    importedMeshes: cloneImportedMetasList(src.importedMeshes),
  };
}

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

  // Per-drawer compartment configs (slot 0 serves single-drawer and all non-drawer box styles)
  const [drawerSlots, setDrawerSlots] = useState<DrawerCompartmentConfig[]>(() => [
    createDefaultDrawerSlot(DEFAULT_BOX_PARAMS),
  ]);
  const [activeDrawerIndex, setActiveDrawerIndex] = useState(0);
  const importedMeshObjectsRef = useRef<Map<string, THREE.Group>>(new Map());
  const [drawerHistories, setDrawerHistories] = useState<
    Record<number, { past: CompartmentHistorySnapshot[]; future: CompartmentHistorySnapshot[] }>
  >({});

  const drawerCount = getDrawerCount(params);
  const clampedDrawerIndex =
    params.style === 'drawer' ? Math.max(0, Math.min(drawerCount - 1, activeDrawerIndex)) : 0;

  // Keep drawerSlots populated when user increases drawers per sleeve
  useEffect(() => {
    if (params.style !== 'drawer') return;
    setDrawerSlots((prev) => {
      if (prev.length >= drawerCount) return prev;
      const next = [...prev];
      while (next.length < drawerCount) {
        next.push(createDefaultDrawerSlot(params));
      }
      return next;
    });
    setActiveDrawerIndex((idx) => Math.max(0, Math.min(drawerCount - 1, idx)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.style, drawerCount]);

  const activeSlot = useMemo<DrawerCompartmentConfig>(
    () => drawerSlots[clampedDrawerIndex] ?? drawerSlots[0],
    [drawerSlots, clampedDrawerIndex]
  );

  const compartmentMode = activeSlot.mode;
  const paperBodies = activeSlot.paperBodies;
  const activePaperBodyId = activeSlot.activePaperBodyId;
  const foamState = activeSlot.foamState;
  const importedMeshes = activeSlot.importedMeshes;

  const activePaperBody = useMemo(
    () => paperBodies.find((b) => b.id === activePaperBodyId) ?? paperBodies[0],
    [paperBodies, activePaperBodyId]
  );
  const paperMesh = activePaperBody.mesh;

  const updateActiveSlot = useCallback(
    (updater: (slot: DrawerCompartmentConfig) => DrawerCompartmentConfig) => {
      setDrawerSlots((prev) => {
        const next = [...prev];
        const targetIdx = clampedDrawerIndex;
        const current = next[targetIdx] ?? next[0];
        next[targetIdx] = updater(current);
        return next;
      });
    },
    [clampedDrawerIndex]
  );

  const setCompartmentMode = useCallback(
    (mode: CompartmentMode) => {
      updateActiveSlot((slot) => ({ ...slot, mode }));
    },
    [updateActiveSlot]
  );

  const setPaperBodies: React.Dispatch<React.SetStateAction<PaperCompartmentBody[]>> = useCallback(
    (action) => {
      updateActiveSlot((slot) => ({
        ...slot,
        paperBodies:
          typeof action === 'function' ? action(slot.paperBodies) : action,
      }));
    },
    [updateActiveSlot]
  );

  const setActivePaperBodyId = useCallback(
    (id: string) => {
      updateActiveSlot((slot) => ({ ...slot, activePaperBodyId: id }));
    },
    [updateActiveSlot]
  );

  const setFoamState: React.Dispatch<React.SetStateAction<FoamDesignState>> = useCallback(
    (action) => {
      updateActiveSlot((slot) => ({
        ...slot,
        foamState:
          typeof action === 'function' ? action(slot.foamState) : action,
      }));
    },
    [updateActiveSlot]
  );

  const setImportedMeshes: React.Dispatch<React.SetStateAction<ImportedMeshMeta[]>> = useCallback(
    (action) => {
      updateActiveSlot((slot) => ({
        ...slot,
        importedMeshes:
          typeof action === 'function' ? action(slot.importedMeshes) : action,
      }));
    },
    [updateActiveSlot]
  );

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
    paperBodies,
    activePaperBodyId,
    foamState,
    importedMeshes,
  });
  currentSnapshotRef.current = {
    paperBodies,
    activePaperBodyId,
    foamState,
    importedMeshes,
  };

  const activeHistory = drawerHistories[clampedDrawerIndex] ?? { past: [], future: [] };

  const pushCompartmentHistory = useCallback(
    (baseSnapshot?: CompartmentHistorySnapshot) => {
      const src = baseSnapshot ?? currentSnapshotRef.current;
      const snap: CompartmentHistorySnapshot = {
        paperBodies: src.paperBodies.map(clonePaperBody),
        activePaperBodyId: src.activePaperBodyId,
        foamState: cloneFoamState(src.foamState),
        importedMeshes: cloneImportedMetasList(src.importedMeshes),
      };
      const idx = clampedDrawerIndex;
      setDrawerHistories((prev) => {
        const entry = prev[idx] ?? { past: [], future: [] };
        return {
          ...prev,
          [idx]: { past: [...entry.past.slice(-29), snap], future: [] },
        };
      });
    },
    [clampedDrawerIndex]
  );

  const handleUndoCompartment = useCallback(() => {
    const idx = clampedDrawerIndex;
    setDrawerHistories((prev) => {
      const entry = prev[idx] ?? { past: [], future: [] };
      if (entry.past.length === 0) return prev;
      const target = entry.past[entry.past.length - 1];
      const cur = currentSnapshotRef.current;
      const redoSnap: CompartmentHistorySnapshot = {
        paperBodies: cur.paperBodies.map(clonePaperBody),
        activePaperBodyId: cur.activePaperBodyId,
        foamState: cloneFoamState(cur.foamState),
        importedMeshes: cloneImportedMetasList(cur.importedMeshes),
      };
      updateActiveSlot((slot) => ({
        ...slot,
        paperBodies: target.paperBodies.map(clonePaperBody),
        activePaperBodyId: target.activePaperBodyId,
        foamState: cloneFoamState(target.foamState),
        importedMeshes: cloneImportedMetasList(target.importedMeshes),
      }));
      return {
        ...prev,
        [idx]: {
          past: entry.past.slice(0, -1),
          future: [...entry.future.slice(-29), redoSnap],
        },
      };
    });
  }, [clampedDrawerIndex, updateActiveSlot]);

  const handleRedoCompartment = useCallback(() => {
    const idx = clampedDrawerIndex;
    setDrawerHistories((prev) => {
      const entry = prev[idx] ?? { past: [], future: [] };
      if (entry.future.length === 0) return prev;
      const target = entry.future[entry.future.length - 1];
      const cur = currentSnapshotRef.current;
      const undoSnap: CompartmentHistorySnapshot = {
        paperBodies: cur.paperBodies.map(clonePaperBody),
        activePaperBodyId: cur.activePaperBodyId,
        foamState: cloneFoamState(cur.foamState),
        importedMeshes: cloneImportedMetasList(cur.importedMeshes),
      };
      updateActiveSlot((slot) => ({
        ...slot,
        paperBodies: target.paperBodies.map(clonePaperBody),
        activePaperBodyId: target.activePaperBodyId,
        foamState: cloneFoamState(target.foamState),
        importedMeshes: cloneImportedMetasList(target.importedMeshes),
      }));
      return {
        ...prev,
        [idx]: {
          past: [...entry.past.slice(-29), undoSnap],
          future: entry.future.slice(0, -1),
        },
      };
    });
  }, [clampedDrawerIndex, updateActiveSlot]);

  const handleCopyDrawerToAll = useCallback(
    (sourceIdx: number) => {
      if (params.style !== 'drawer' || drawerCount <= 1) return;
      setDrawerSlots((prev) => {
        const src = prev[sourceIdx];
        if (!src) return prev;
        const next = [...prev];
        for (let i = 0; i < drawerCount; i++) {
          if (i === sourceIdx) continue;
          next[i] = cloneDrawerSlot(src);
        }
        return next;
      });
    },
    [params.style, drawerCount]
  );

  const handleChangeActivePaperMesh = useCallback(
    (next: CompartmentMeshState) => {
      setPaperBodies((prev) =>
        prev.map((b) => (b.id === activePaperBody.id ? { ...b, mesh: next } : b))
      );
    },
    [activePaperBody.id, setPaperBodies]
  );

  const pickNextColorHex = useCallback((existing: PaperCompartmentBody[]): string => {
    const used = new Set(existing.map((b) => b.colorHex.toLowerCase()));
    const unused = COMPARTMENT_BODY_PALETTE.find((c) => !used.has(c.hex.toLowerCase()));
    if (unused) return unused.hex;
    return COMPARTMENT_BODY_PALETTE[existing.length % COMPARTMENT_BODY_PALETTE.length].hex;
  }, []);

  const handleAddPaperBody = useCallback(() => {
    pushCompartmentHistory();
    setPaperBodies((prev) => {
      const nextColor = pickNextColorHex(prev);
      const nextIdx = prev.length;
      const newBody = createPaperCompartmentBody(params, nextIdx, {
        id: `body-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: `Body ${nextIdx + 1}`,
        colorHex: nextColor,
      });
      setActivePaperBodyId(newBody.id);
      return [...prev, newBody];
    });
  }, [params, pickNextColorHex, pushCompartmentHistory, setPaperBodies, setActivePaperBodyId]);

  const handleDuplicatePaperBody = useCallback(
    (sourceId: string) => {
      pushCompartmentHistory();
      setPaperBodies((prev) => {
        const idx = prev.findIndex((b) => b.id === sourceId);
        if (idx < 0) return prev;
        const src = prev[idx];
        const copy = clonePaperBody(src);
        const dup: PaperCompartmentBody = {
          ...copy,
          id: `body-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          name: `${src.name} Copy`,
          colorHex: pickNextColorHex(prev),
          visible: true,
        };
        setActivePaperBodyId(dup.id);
        const out = [...prev];
        out.splice(idx + 1, 0, dup);
        return out;
      });
    },
    [pickNextColorHex, pushCompartmentHistory, setPaperBodies, setActivePaperBodyId]
  );

  const handleUpdatePaperBodyMeta = useCallback(
    (
      id: string,
      patch: Partial<Pick<PaperCompartmentBody, 'name' | 'colorHex' | 'visible'>>,
      recordHistory = true
    ) => {
      if (recordHistory) pushCompartmentHistory();
      setPaperBodies((prev) =>
        prev.map((b) => (b.id === id ? { ...b, ...patch } : b))
      );
    },
    [pushCompartmentHistory, setPaperBodies]
  );

  const handleDeletePaperBody = useCallback(
    (id: string) => {
      if (paperBodies.length <= 1) return;
      pushCompartmentHistory();
      setPaperBodies((prev) => {
        if (prev.length <= 1) return prev;
        const filtered = prev.filter((b) => b.id !== id);
        if (activePaperBody.id === id && filtered[0]) {
          setActivePaperBodyId(filtered[0].id);
        }
        return filtered;
      });
    },
    [paperBodies.length, activePaperBody.id, pushCompartmentHistory, setPaperBodies, setActivePaperBodyId]
  );

  // Auto-resize untouched base compartment planes across all drawer slots when cavity dims change
  useEffect(() => {
    setDrawerSlots((prev) =>
      prev.map((slot) => {
        const nextBodies =
          slot.paperBodies.length === 1 &&
          Object.keys(slot.paperBodies[0].mesh.faces).length === 1 &&
          slot.paperBodies[0].mesh.cutouts.length === 0 &&
          (slot.paperBodies[0].mesh.rectCutouts?.length ?? 0) === 0 &&
          (slot.paperBodies[0].mesh.meshCutouts?.length ?? 0) === 0 &&
          !slot.paperBodies[0].mesh.isConfirmed
            ? [{ ...slot.paperBodies[0], mesh: createInitialCompartmentMesh(params) }]
            : slot.paperBodies;
        return {
          ...slot,
          paperBodies: nextBodies,
          foamState: {
            ...slot.foamState,
            foamHeight: Math.min(slot.foamState.foamHeight, Math.max(6, params.height - 1)),
          },
        };
      })
    );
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
  const paperBodyUnfolds = useMemo(
    () =>
      paperBodies.map((body) => ({
        body,
        unfold: unfoldCompartmentToDieline(body.mesh, params),
      })),
    [paperBodies, params]
  );
  const unfoldResult = useMemo(
    () =>
      paperBodyUnfolds.find((item) => item.body.id === activePaperBody.id)?.unfold ??
      paperBodyUnfolds[0].unfold,
    [paperBodyUnfolds, activePaperBody.id]
  );
  const combinedSeparatedDieline = useMemo(
    () => mergeSeparatedCompartmentDielines(paperBodyUnfolds, params),
    [paperBodyUnfolds, params]
  );
  const foamDieline = useMemo(
    () => buildFoamTechnicalDieline(foamState, params),
    [foamState, params]
  );
  const activeCompartmentDieline =
    compartmentMode === 'paper' ? combinedSeparatedDieline : foamDieline;
  const compartmentExportSheets = useMemo(
    () =>
      compartmentMode === 'paper'
        ? paperBodyUnfolds.map(({ body, unfold }) => ({
            id: body.id,
            name: body.name,
            colorHex: body.colorHex,
            dieline: unfold.dieline,
          }))
        : undefined,
    [compartmentMode, paperBodyUnfolds]
  );

  const visibleDrawerCompartments = useMemo(
    () =>
      params.style === 'drawer'
        ? Array.from({ length: drawerCount }, (_, i) => drawerSlots[i] ?? drawerSlots[0])
        : undefined,
    [params.style, drawerCount, drawerSlots]
  );

  const drawerModes = useMemo(
    () =>
      params.style === 'drawer'
        ? Array.from({ length: drawerCount }, (_, i) => (drawerSlots[i] ?? drawerSlots[0]).mode)
        : undefined,
    [params.style, drawerCount, drawerSlots]
  );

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
    const count = getDrawerCount(merged);
    setDrawerSlots(Array.from({ length: count }, () => createDefaultDrawerSlot(merged)));
    setActiveDrawerIndex(0);
    disposeImportedObjects();
    setDrawerHistories({});
    setActiveView('dieline');
  };

  const drawerPrefix =
    params.style === 'drawer' && drawerCount > 1 ? `Drawer ${clampedDrawerIndex + 1} · ` : '';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col p-3 gap-3 sage-atmosphere text-[#162a18]">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenExport={() => {
          setExportFormat(activeView === 'assembly3d' ? 'glb' : 'pdf');
          setExportOpen(true);
        }}
      />

      <main className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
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
            drawerCount={params.style === 'drawer' ? drawerCount : 1}
            activeDrawerIndex={clampedDrawerIndex}
            drawerModes={drawerModes}
            onSelectDrawerIndex={setActiveDrawerIndex}
            onCopyDrawerToAll={handleCopyDrawerToAll}
            mode={compartmentMode}
            onChangeMode={setCompartmentMode}
            paperBodies={paperBodies}
            activePaperBodyId={activePaperBody.id}
            onSelectPaperBody={setActivePaperBodyId}
            onAddPaperBody={handleAddPaperBody}
            onDuplicatePaperBody={handleDuplicatePaperBody}
            onUpdatePaperBodyMeta={handleUpdatePaperBodyMeta}
            onDeletePaperBody={handleDeletePaperBody}
            paperMesh={paperMesh}
            onChangePaperMesh={handleChangeActivePaperMesh}
            foamState={foamState}
            onChangeFoamState={setFoamState}
            importedMeshes={importedMeshes}
            onChangeImportedMeshes={setImportedMeshes}
            importedMeshObjectsRef={importedMeshObjectsRef}
            canUndo={activeHistory.past.length > 0}
            canRedo={activeHistory.future.length > 0}
            onPushHistory={pushCompartmentHistory}
            onUndo={handleUndoCompartment}
            onRedo={handleRedoCompartment}
            unfoldResult={unfoldResult}
            paperBodyUnfolds={paperBodyUnfolds}
            combinedSeparatedDieline={combinedSeparatedDieline}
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
            paperBodies={paperBodies}
            paperMesh={paperMesh}
            foamState={foamState}
            drawerCompartments={visibleDrawerCompartments}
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
        compartmentSheets={compartmentExportSheets}
        activeCompartmentId={activePaperBody.id}
        compartmentLabel={
          compartmentMode === 'paper'
            ? paperBodies.length > 1
              ? `${drawerPrefix}Paper Compartments (${paperBodies.length})`
              : `${drawerPrefix}Paper Compartment Dieline`
            : `${drawerPrefix}Foam Technical Drawing`
        }
        initialTarget={activeView === 'compartment' ? 'compartment' : 'box'}
      />
    </div>
  );
}
