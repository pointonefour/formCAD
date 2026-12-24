import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check } from 'lucide-react';
import { Assembly3DView } from './components/Assembly3DView';
import { CompartmentDesignView } from './components/CompartmentDesignView';
import { DielineViewport } from './components/DielineViewport';
import { ExportFormat, ExportModal } from './components/ExportModal';
import { Header, WorkspaceView } from './components/Header';
import { HomeView } from './components/HomeView';
import { ParameterSidebar } from './components/ParameterSidebar';
import { PresetsView } from './components/PresetsView';
import { ProjectTabBar } from './components/ProjectTabBar';
import { SaveAsModal } from './components/SaveAsModal';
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
import { buildFoamTechnicalDieline } from './engine/foamBooleanEngine';
import { BUILTIN_PRESETS, DEFAULT_BOX_PARAMS, getDrawerCount } from './engine/presets';
import {
  cloneDrawerSlot,
  cloneFoamState,
  cloneImportedMetasList,
  createDefaultDrawerSlot,
  createProjectDocument,
  downloadProjectJson,
  duplicateProjectDocument,
  loadStoredWorkspace,
  parseProjectJson,
  ProjectDocument,
  ProjectWorkspaceView,
  saveStoredWorkspace,
} from './engine/projectFile';
import { generateRigidBoxDieline } from './engine/rigidBoxGenerator';
import {
  getDefaultWrapTargetForStyle,
} from './engine/wrapUvEngine';
import {
  BoxParams,
  CompartmentHistorySnapshot,
  CompartmentMeshState,
  CompartmentMode,
  CompartmentSelectionSnapshot,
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

function cloneCompartmentSelection(
  sel?: CompartmentSelectionSnapshot
): CompartmentSelectionSnapshot {
  if (!sel) return null;
  if (sel.kind === 'face' || sel.kind === 'edge' || sel.kind === 'foam-cutout') {
    return { kind: sel.kind, ids: [...sel.ids] };
  }
  return { ...sel };
}

function areCompartmentSelectionsEqual(
  a: CompartmentSelectionSnapshot,
  b: CompartmentSelectionSnapshot
): boolean {
  if (a === b) return true;
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'face' || a.kind === 'edge' || a.kind === 'foam-cutout') {
    if (b.kind !== a.kind || a.ids.length !== b.ids.length) return false;
    return a.ids.every((id, i) => id === b.ids[i]);
  }
  return a.id === (b as typeof a).id;
}

function sanitizeRestoredSelection(
  snap: CompartmentHistorySnapshot
): CompartmentSelectionSnapshot {
  const sel = snap.selection ?? null;
  if (!sel) return null;
  if (sel.kind === 'foam-cutout') {
    const validIds = sel.ids.filter((id) => snap.foamState.cutouts.some((c) => c.id === id));
    return validIds.length > 0 ? { kind: 'foam-cutout', ids: validIds } : null;
  }
  const body =
    snap.paperBodies.find((b) => b.id === snap.activePaperBodyId) ??
    snap.paperBodies[0];
  if (!body) return null;
  if (sel.kind === 'face') {
    const validIds = sel.ids.filter((id) => Boolean(body.mesh.faces[id]));
    return validIds.length > 0 ? { kind: 'face', ids: validIds } : null;
  }
  if (sel.kind === 'edge') {
    const validIds = sel.ids.filter((id) => Boolean(body.mesh.edges[id]));
    return validIds.length > 0 ? { kind: 'edge', ids: validIds } : null;
  }
  if (sel.kind === 'circle') {
    return body.mesh.cutouts.some((c) => c.id === sel.id) ? { ...sel } : null;
  }
  if (sel.kind === 'rect') {
    return (body.mesh.rectCutouts ?? []).some((r) => r.id === sel.id) ? { ...sel } : null;
  }
  if (sel.kind === 'slot') {
    return (body.mesh.slots ?? []).some((s) => s.id === sel.id) ? { ...sel } : null;
  }
  if (sel.kind === 'mesh') {
    return snap.importedMeshes.some((m) => m.id === sel.id) ? { ...sel } : null;
  }
  return null;
}

const INITIAL_LAYERS = new Set<LayerName>([
  'CUT',
  'CREASE',
  'FOLD',
  'V_GROOVE',
  'WRAP_CUT',
  'ADVERT_ZONE',
  'BLEED',
  'DIMENSIONS',
  'TITLE_BLOCK',
]);

export default function App() {
  // Hydrate multi-project CAD workspace once on mount
  const initialWorkspaceRef = useRef<ReturnType<typeof loadStoredWorkspace> | null>(null);
  if (!initialWorkspaceRef.current) {
    initialWorkspaceRef.current = loadStoredWorkspace();
  }
  const initialWorkspace = initialWorkspaceRef.current;
  const initialActiveProject =
    initialWorkspace.projects.find((p) => p.id === initialWorkspace.activeProjectId) ??
    initialWorkspace.projects.find((p) => p.isOpen) ??
    null;

  const [projects, setProjects] = useState<ProjectDocument[]>(initialWorkspace.projects);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    initialActiveProject?.id ?? null
  );
  const [activeView, setActiveView] = useState<WorkspaceView>(
    initialActiveProject ? initialActiveProject.lastActiveView : 'home'
  );

  // Active editor state hydrated from the currently selected project tab
  const [params, setParams] = useState<BoxParams>(
    initialActiveProject?.params ?? DEFAULT_BOX_PARAMS
  );
  const [scope, setScope] = useState<PartScope>(initialActiveProject?.scope ?? 'all');
  const [visibleLayers, setVisibleLayers] = useState<Set<LayerName>>(INITIAL_LAYERS);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');
  const [simProgress, setSimProgress] = useState(initialActiveProject?.simProgress ?? 100);
  const [wrapDesigns, setWrapDesigns] = useState<WrapDesignMap>(
    () => initialActiveProject?.wrapDesigns ?? createProjectDocument().wrapDesigns
  );
  const [wrapTarget, setWrapTarget] = useState<WrapTargetId>(
    () =>
      initialActiveProject?.wrapTarget ??
      getDefaultWrapTargetForStyle(initialActiveProject?.params.style ?? DEFAULT_BOX_PARAMS.style)
  );

  // Per-drawer compartment configs (slot 0 serves single-drawer and all non-drawer box styles)
  const [drawerSlots, setDrawerSlots] = useState<DrawerCompartmentConfig[]>(
    () =>
      initialActiveProject?.drawerSlots ?? [
        createDefaultDrawerSlot(initialActiveProject?.params ?? DEFAULT_BOX_PARAMS),
      ]
  );
  const [activeDrawerIndex, setActiveDrawerIndex] = useState(
    initialActiveProject?.activeDrawerIndex ?? 0
  );
  const importedMeshObjectsRef = useRef<Map<string, THREE.Group>>(new Map());
  const [drawerHistories, setDrawerHistories] = useState<
    Record<number, { past: CompartmentHistorySnapshot[]; future: CompartmentHistorySnapshot[] }>
  >({});
  const drawerHistoriesRef = useRef(drawerHistories);
  drawerHistoriesRef.current = drawerHistories;
  const [compartmentSelection, setCompartmentSelection] =
    useState<CompartmentSelectionSnapshot>(null);
  const compartmentSelectionRef = useRef<CompartmentSelectionSnapshot>(null);
  compartmentSelectionRef.current = compartmentSelection;

  // File I/O UI state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const skipSyncRef = useRef(true);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const openProjects = useMemo(() => projects.filter((p) => p.isOpen), [projects]);
  const activeProject = useMemo(
    () => (activeProjectId ? projects.find((p) => p.id === activeProjectId) ?? null : null),
    [projects, activeProjectId]
  );

  const drawerCount = getDrawerCount(params);
  const clampedDrawerIndex =
    params.style === 'drawer' ? Math.max(0, Math.min(drawerCount - 1, activeDrawerIndex)) : 0;

  // Keep latest active editor snapshot in a ref so we can flush cleanly on tab switches / pagehide
  const latestDocSnapshotRef = useRef({
    activeProjectId,
    activeView,
    params,
    scope,
    wrapDesigns,
    wrapTarget,
    drawerSlots,
    clampedDrawerIndex,
    simProgress,
  });
  latestDocSnapshotRef.current = {
    activeProjectId,
    activeView,
    params,
    scope,
    wrapDesigns,
    wrapTarget,
    drawerSlots,
    clampedDrawerIndex,
    simProgress,
  };

  const mergeActiveSnapshot = useCallback(
    (prev: ProjectDocument[], snap = latestDocSnapshotRef.current): ProjectDocument[] => {
      if (!snap.activeProjectId) return prev;
      const idx = prev.findIndex((p) => p.id === snap.activeProjectId);
      if (idx < 0) return prev;
      const cur = prev[idx];
      const nextLastView: ProjectWorkspaceView =
        snap.activeView === 'home' ? cur.lastActiveView : snap.activeView;

      const docDataChanged =
        cur.params !== snap.params ||
        cur.scope !== snap.scope ||
        cur.wrapDesigns !== snap.wrapDesigns ||
        cur.wrapTarget !== snap.wrapTarget ||
        cur.drawerSlots !== snap.drawerSlots ||
        cur.activeDrawerIndex !== snap.clampedDrawerIndex ||
        cur.simProgress !== snap.simProgress;

      if (!docDataChanged && cur.lastActiveView === nextLastView) {
        return prev;
      }

      const next = [...prev];
      next[idx] = {
        ...cur,
        params: snap.params,
        scope: snap.scope,
        wrapDesigns: snap.wrapDesigns,
        wrapTarget: snap.wrapTarget,
        drawerSlots: snap.drawerSlots,
        activeDrawerIndex: snap.clampedDrawerIndex,
        simProgress: snap.simProgress,
        lastActiveView: nextLastView,
        updatedAt: docDataChanged ? new Date().toISOString() : cur.updatedAt,
        isDirty: docDataChanged ? true : cur.isDirty,
      };
      return next;
    },
    []
  );

  // Persist workspace list + active tab selection to localStorage (debounced to avoid 60fps serialization churn)
  const latestWorkspaceRef = useRef({ projects, activeProjectId });
  latestWorkspaceRef.current = { projects, activeProjectId };
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveStoredWorkspace({ projects, activeProjectId });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [projects, activeProjectId]);

  useEffect(() => {
    const flushWorkspace = () => {
      const ws = latestWorkspaceRef.current;
      saveStoredWorkspace({
        projects: mergeActiveSnapshot(ws.projects, latestDocSnapshotRef.current),
        activeProjectId: ws.activeProjectId,
      });
    };
    window.addEventListener('pagehide', flushWorkspace);
    return () => {
      window.removeEventListener('pagehide', flushWorkspace);
      flushWorkspace();
    };
  }, [mergeActiveSnapshot]);

  // Debounced sync of active editor changes back into projects[] so 60fps animations
  // and continuous slider drags never trigger synchronous setState inside passive effects
  const pendingSyncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!activeProjectId) return;
    if (skipSyncRef.current) {
      skipSyncRef.current = false;
      return;
    }

    if (pendingSyncTimerRef.current) {
      window.clearTimeout(pendingSyncTimerRef.current);
    }
    pendingSyncTimerRef.current = window.setTimeout(() => {
      pendingSyncTimerRef.current = null;
      setProjects((prev) => mergeActiveSnapshot(prev));
    }, 120);

    return () => {
      if (pendingSyncTimerRef.current) {
        window.clearTimeout(pendingSyncTimerRef.current);
        pendingSyncTimerRef.current = null;
      }
    };
  }, [
    activeProjectId,
    activeView,
    params,
    scope,
    wrapDesigns,
    wrapTarget,
    drawerSlots,
    clampedDrawerIndex,
    simProgress,
    mergeActiveSnapshot,
  ]);

  const flushActiveProjectSync = useCallback(() => {
    if (pendingSyncTimerRef.current) {
      window.clearTimeout(pendingSyncTimerRef.current);
      pendingSyncTimerRef.current = null;
    }
    setProjects((prev) => mergeActiveSnapshot(prev));
  }, [mergeActiveSnapshot]);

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

  // Snapshot helper used before switching tabs or saving the active project
  const getLiveActiveDoc = useCallback((): ProjectDocument | null => {
    if (!activeProject) return null;
    return {
      ...activeProject,
      params,
      scope,
      wrapDesigns,
      wrapTarget,
      drawerSlots,
      activeDrawerIndex: clampedDrawerIndex,
      simProgress,
      lastActiveView:
        activeView === 'home' ? activeProject.lastActiveView : activeView,
    };
  }, [
    activeProject,
    params,
    scope,
    wrapDesigns,
    wrapTarget,
    drawerSlots,
    clampedDrawerIndex,
    simProgress,
    activeView,
  ]);

  const hydrateProject = useCallback(
    (doc: ProjectDocument, targetView?: WorkspaceView) => {
      skipSyncRef.current = true;
      disposeImportedObjects();
      drawerHistoriesRef.current = {};
      setDrawerHistories({});
      compartmentSelectionRef.current = null;
      setCompartmentSelection(null);
      setActiveProjectId(doc.id);
      setParams(doc.params);
      setScope(doc.scope);
      setWrapDesigns(doc.wrapDesigns);
      setWrapTarget(doc.wrapTarget);
      setDrawerSlots(doc.drawerSlots);
      setActiveDrawerIndex(doc.activeDrawerIndex);
      setSimProgress(doc.simProgress);
      setActiveView(targetView ?? doc.lastActiveView ?? 'dieline');
    },
    [disposeImportedObjects]
  );

  const handleSelectProject = useCallback(
    (id: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;

      // Ensure project is marked open
      if (!target.isOpen) {
        setProjects((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isOpen: true } : p))
        );
      }

      if (id === activeProjectId) {
        setActiveView(target.lastActiveView || 'dieline');
        return;
      }

      flushActiveProjectSync();
      hydrateProject({ ...target, isOpen: true });
    },
    [projects, activeProjectId, flushActiveProjectSync, hydrateProject]
  );

  const handleCloseProject = useCallback(
    (id: string) => {
      const remainingOpen = projects.filter((p) => p.isOpen && p.id !== id);
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isOpen: false } : p))
      );

      if (id === activeProjectId) {
        if (remainingOpen.length > 0) {
          const nextTab = remainingOpen[remainingOpen.length - 1];
          hydrateProject(nextTab);
        } else {
          skipSyncRef.current = true;
          disposeImportedObjects();
          drawerHistoriesRef.current = {};
          setDrawerHistories({});
          compartmentSelectionRef.current = null;
          setCompartmentSelection(null);
          setActiveProjectId(null);
          setActiveView('home');
        }
      }
    },
    [projects, activeProjectId, hydrateProject, disposeImportedObjects]
  );

  const handleNewProject = useCallback(
    (starterParams?: BoxParams) => {
      const nextCount = projects.length + 1;
      const baseParams = starterParams
        ? { ...DEFAULT_BOX_PARAMS, ...starterParams }
        : {
            ...DEFAULT_BOX_PARAMS,
            partName: `Untitled Project ${nextCount}`,
            partNumber: `FC-PRJ-${String(nextCount).padStart(3, '0')}`,
          };
      const newDoc = createProjectDocument(baseParams, { isDirty: false });
      setProjects((prev) => [...prev, newDoc]);
      hydrateProject(newDoc, 'dieline');
    },
    [projects.length, hydrateProject]
  );

  const handleDuplicateProject = useCallback(
    (id: string) => {
      const src = projects.find((p) => p.id === id);
      if (!src) return;
      const base = id === activeProjectId ? getLiveActiveDoc() ?? src : src;
      const dup = duplicateProjectDocument(base);
      setProjects((prev) => [...prev, dup]);
      showToast(`Duplicated as "${dup.params.partName}"`);
    },
    [projects, activeProjectId, getLiveActiveDoc, showToast]
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      if (id === activeProjectId) {
        const nextOpen = remaining.find((p) => p.isOpen) ?? null;
        if (nextOpen) {
          hydrateProject(nextOpen);
        } else {
          skipSyncRef.current = true;
          disposeImportedObjects();
          drawerHistoriesRef.current = {};
          setDrawerHistories({});
          compartmentSelectionRef.current = null;
          setCompartmentSelection(null);
          setActiveProjectId(null);
          setActiveView('home');
        }
      }
      showToast('Project removed from workspace');
    },
    [projects, activeProjectId, hydrateProject, disposeImportedObjects, showToast]
  );

  const handleSaveProject = useCallback(
    (targetId?: string, fileNameOverride?: string) => {
      const id = targetId ?? activeProjectId;
      if (!id) return;
      const src =
        id === activeProjectId
          ? getLiveActiveDoc()
          : projects.find((p) => p.id === id) ?? null;
      if (!src) return;

      const { fileName, savedAt } = downloadProjectJson(src, fileNameOverride);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...src,
                fileName,
                savedAt,
                updatedAt: savedAt,
                isDirty: false,
              }
            : p
        )
      );
      showToast(`Saved ${fileName}`);
    },
    [activeProjectId, getLiveActiveDoc, projects, showToast]
  );

  const handleTriggerOpenJson = useCallback(() => {
    setImportError(null);
    fileInputRef.current?.click();
  }, []);

  const handleJsonFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        const result = parseProjectJson(text, file.name);
        if (!result.ok) {
          setImportError(result.error);
          setActiveView('home');
          return;
        }
        setImportError(null);
        setProjects((prev) => [...prev, result.project]);
        hydrateProject(result.project, 'dieline');
        showToast(`Opened ${result.project.fileName}`);
      } catch {
        setImportError('Could not read the selected .json file.');
        setActiveView('home');
      }
    },
    [hydrateProject, showToast]
  );

  // Ctrl+S / Cmd+S saves active project config as .json
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        if (activeProjectId && activeView !== 'home') {
          e.preventDefault();
          handleSaveProject(activeProjectId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProjectId, activeView, handleSaveProject]);

  const currentSnapshotRef = useRef<CompartmentHistorySnapshot>({
    paperBodies,
    activePaperBodyId,
    foamState,
    importedMeshes,
    selection: compartmentSelection,
  });
  currentSnapshotRef.current = {
    paperBodies,
    activePaperBodyId,
    foamState,
    importedMeshes,
    selection: compartmentSelection,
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
        selection: cloneCompartmentSelection(
          baseSnapshot !== undefined ? src.selection : compartmentSelectionRef.current
        ),
      };
      const idx = clampedDrawerIndex;
      const entry = drawerHistoriesRef.current[idx] ?? { past: [], future: [] };
      const nextMap = {
        ...drawerHistoriesRef.current,
        [idx]: { past: [...entry.past.slice(-79), snap], future: [] },
      };
      drawerHistoriesRef.current = nextMap;
      setDrawerHistories(nextMap);
    },
    [clampedDrawerIndex]
  );

  const handleChangeCompartmentSelection = useCallback(
    (next: CompartmentSelectionSnapshot, recordHistory = false) => {
      const prev = compartmentSelectionRef.current;
      const clonedNext = cloneCompartmentSelection(next);
      if (areCompartmentSelectionsEqual(prev, clonedNext)) return;
      if (
        recordHistory &&
        (prev?.kind === 'edge' ||
          prev?.kind === 'face' ||
          clonedNext?.kind === 'edge' ||
          clonedNext?.kind === 'face')
      ) {
        pushCompartmentHistory();
      }
      compartmentSelectionRef.current = clonedNext;
      currentSnapshotRef.current = {
        ...currentSnapshotRef.current,
        selection: clonedNext,
      };
      setCompartmentSelection(clonedNext);
    },
    [pushCompartmentHistory]
  );

  const handleUndoCompartment = useCallback(() => {
    const idx = clampedDrawerIndex;
    const entry = drawerHistoriesRef.current[idx] ?? { past: [], future: [] };
    if (entry.past.length === 0) return;
    const target = entry.past[entry.past.length - 1];
    const cur = currentSnapshotRef.current;
    const redoSnap: CompartmentHistorySnapshot = {
      paperBodies: cur.paperBodies.map(clonePaperBody),
      activePaperBodyId: cur.activePaperBodyId,
      foamState: cloneFoamState(cur.foamState),
      importedMeshes: cloneImportedMetasList(cur.importedMeshes),
      selection: cloneCompartmentSelection(compartmentSelectionRef.current),
    };
    const nextBodies = target.paperBodies.map(clonePaperBody);
    const nextFoam = cloneFoamState(target.foamState);
    const nextMeshes = cloneImportedMetasList(target.importedMeshes);
    const restoredSel = sanitizeRestoredSelection(target);

    currentSnapshotRef.current = {
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
      selection: restoredSel,
    };
    compartmentSelectionRef.current = restoredSel;

    const nextMap = {
      ...drawerHistoriesRef.current,
      [idx]: {
        past: entry.past.slice(0, -1),
        future: [...entry.future.slice(-79), redoSnap],
      },
    };
    drawerHistoriesRef.current = nextMap;

    updateActiveSlot((slot) => ({
      ...slot,
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
    }));
    setCompartmentSelection(restoredSel);
    setDrawerHistories(nextMap);
  }, [clampedDrawerIndex, updateActiveSlot]);

  const handleRedoCompartment = useCallback(() => {
    const idx = clampedDrawerIndex;
    const entry = drawerHistoriesRef.current[idx] ?? { past: [], future: [] };
    if (entry.future.length === 0) return;
    const target = entry.future[entry.future.length - 1];
    const cur = currentSnapshotRef.current;
    const undoSnap: CompartmentHistorySnapshot = {
      paperBodies: cur.paperBodies.map(clonePaperBody),
      activePaperBodyId: cur.activePaperBodyId,
      foamState: cloneFoamState(cur.foamState),
      importedMeshes: cloneImportedMetasList(cur.importedMeshes),
      selection: cloneCompartmentSelection(compartmentSelectionRef.current),
    };
    const nextBodies = target.paperBodies.map(clonePaperBody);
    const nextFoam = cloneFoamState(target.foamState);
    const nextMeshes = cloneImportedMetasList(target.importedMeshes);
    const restoredSel = sanitizeRestoredSelection(target);

    currentSnapshotRef.current = {
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
      selection: restoredSel,
    };
    compartmentSelectionRef.current = restoredSel;

    const nextMap = {
      ...drawerHistoriesRef.current,
      [idx]: {
        past: [...entry.past.slice(-79), undoSnap],
        future: entry.future.slice(0, -1),
      },
    };
    drawerHistoriesRef.current = nextMap;

    updateActiveSlot((slot) => ({
      ...slot,
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
    }));
    setCompartmentSelection(restoredSel);
    setDrawerHistories(nextMap);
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

  const handleSelectPaperBody = useCallback(
    (id: string) => {
      setActivePaperBodyId(id);
      compartmentSelectionRef.current = null;
      setCompartmentSelection(null);
    },
    [setActivePaperBodyId]
  );

  const handleSelectDrawerIndex = useCallback((idx: number) => {
    setActiveDrawerIndex(idx);
    compartmentSelectionRef.current = null;
    setCompartmentSelection(null);
  }, []);

  const handleAddPaperBody = useCallback(() => {
    pushCompartmentHistory();
    compartmentSelectionRef.current = null;
    setCompartmentSelection(null);
    updateActiveSlot((slot) => {
      const nextColor = pickNextColorHex(slot.paperBodies);
      const nextIdx = slot.paperBodies.length;
      const newBody = createPaperCompartmentBody(params, nextIdx, {
        id: `body-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: `Body ${nextIdx + 1}`,
        colorHex: nextColor,
      });
      return {
        ...slot,
        paperBodies: [...slot.paperBodies, newBody],
        activePaperBodyId: newBody.id,
      };
    });
  }, [params, pickNextColorHex, pushCompartmentHistory, updateActiveSlot]);

  const handleDuplicatePaperBody = useCallback(
    (sourceId: string) => {
      pushCompartmentHistory();
      compartmentSelectionRef.current = null;
      setCompartmentSelection(null);
      updateActiveSlot((slot) => {
        const idx = slot.paperBodies.findIndex((b) => b.id === sourceId);
        if (idx < 0) return slot;
        const src = slot.paperBodies[idx];
        const copy = clonePaperBody(src);
        const dup: PaperCompartmentBody = {
          ...copy,
          id: `body-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          name: `${src.name} Copy`,
          colorHex: pickNextColorHex(slot.paperBodies),
          visible: true,
        };
        const out = [...slot.paperBodies];
        out.splice(idx + 1, 0, dup);
        return {
          ...slot,
          paperBodies: out,
          activePaperBodyId: dup.id,
        };
      });
    },
    [pickNextColorHex, pushCompartmentHistory, updateActiveSlot]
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
      compartmentSelectionRef.current = null;
      setCompartmentSelection(null);
      updateActiveSlot((slot) => {
        if (slot.paperBodies.length <= 1) return slot;
        const filtered = slot.paperBodies.filter((b) => b.id !== id);
        const nextActiveId =
          slot.activePaperBodyId === id && filtered[0]
            ? filtered[0].id
            : slot.activePaperBodyId;
        return {
          ...slot,
          paperBodies: filtered,
          activePaperBodyId: nextActiveId,
        };
      });
    },
    [paperBodies.length, pushCompartmentHistory, updateActiveSlot]
  );

  // Update params and synchronously keep drawerSlots & untouched base planes aligned (in event handler, not useEffect)
  const handleChangeParams = useCallback((nextParams: BoxParams) => {
    const prevParams = latestDocSnapshotRef.current.params;
    setParams(nextParams);

    const dimsChanged =
      prevParams.length !== nextParams.length ||
      prevParams.width !== nextParams.width ||
      prevParams.height !== nextParams.height ||
      prevParams.fitClearance !== nextParams.fitClearance;
    const nextDrawerCount = getDrawerCount(nextParams);
    const needDrawerExpand =
      nextParams.style === 'drawer' &&
      (nextParams.style !== prevParams.style || nextDrawerCount !== getDrawerCount(prevParams));

    if (!dimsChanged && !needDrawerExpand) return;

    setDrawerSlots((prev) => {
      let mutated = false;
      const next = prev.map((slot) => {
        if (!dimsChanged) return slot;
        const isUntouchedSingle =
          slot.paperBodies.length === 1 &&
          Object.keys(slot.paperBodies[0].mesh.faces).length === 1 &&
          slot.paperBodies[0].mesh.cutouts.length === 0 &&
          (slot.paperBodies[0].mesh.rectCutouts?.length ?? 0) === 0 &&
          (slot.paperBodies[0].mesh.slots?.length ?? 0) === 0 &&
          (slot.paperBodies[0].mesh.meshCutouts?.length ?? 0) === 0 &&
          !slot.paperBodies[0].mesh.isConfirmed;
        const nextFoamHeight = Math.min(slot.foamState.foamHeight, Math.max(6, nextParams.height - 1));
        if (!isUntouchedSingle && nextFoamHeight === slot.foamState.foamHeight) {
          return slot;
        }
        mutated = true;
        const nextBodies = isUntouchedSingle
          ? [{ ...slot.paperBodies[0], mesh: createInitialCompartmentMesh(nextParams) }]
          : slot.paperBodies;
        return {
          ...slot,
          paperBodies: nextBodies,
          foamState:
            nextFoamHeight === slot.foamState.foamHeight
              ? slot.foamState
              : { ...slot.foamState, foamHeight: nextFoamHeight },
        };
      });
      if (nextParams.style === 'drawer' && next.length < nextDrawerCount) {
        mutated = true;
        while (next.length < nextDrawerCount) {
          next.push(createDefaultDrawerSlot(nextParams));
        }
      }
      return mutated ? next : prev;
    });

    if (nextParams.style === 'drawer') {
      setActiveDrawerIndex((idx) => Math.max(0, Math.min(nextDrawerCount - 1, idx)));
    }
  }, []);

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
        unfold: unfoldCompartmentToDieline(body.mesh, params, paperBodies),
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
    if (!activeProjectId) {
      handleNewProject(nextParams);
      return;
    }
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

  const handleHeaderViewChange = useCallback(
    (nextView: WorkspaceView) => {
      if (nextView === 'home') {
        setActiveView('home');
        return;
      }
      if (!activeProjectId) {
        const firstOpen = openProjects[0];
        if (firstOpen) {
          hydrateProject(firstOpen, nextView);
        } else {
          const created = createProjectDocument(DEFAULT_BOX_PARAMS, { isDirty: false });
          setProjects((prev) => [...prev, created]);
          hydrateProject(created, nextView);
        }
        return;
      }
      setActiveView(nextView);
    },
    [activeProjectId, openProjects, hydrateProject]
  );

  const drawerPrefix =
    params.style === 'drawer' && drawerCount > 1 ? `Drawer ${clampedDrawerIndex + 1} · ` : '';

  const isHomeActive = activeView === 'home';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col p-3 gap-2.5 sage-atmosphere text-[#162a18]">
      {/* Hidden native file input for opening FormaCAD .json config files */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleJsonFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <Header
        activeView={activeView}
        onChangeView={handleHeaderViewChange}
        onOpenExport={() => {
          if (isHomeActive && !activeProjectId) {
            handleNewProject();
            return;
          }
          setExportFormat(activeView === 'assembly3d' ? 'glb' : 'pdf');
          setExportOpen(true);
        }}
      />

      <ProjectTabBar
        openProjects={openProjects}
        activeProjectId={activeProjectId}
        isHomeActive={isHomeActive}
        onGoHome={() => setActiveView('home')}
        onSelectProject={handleSelectProject}
        onCloseProject={handleCloseProject}
        onNewProject={() => handleNewProject()}
        onOpenFile={handleTriggerOpenJson}
        onSaveActive={() => handleSaveProject()}
        onSaveAsActive={() => setSaveAsOpen(true)}
      />

      <main className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
        {isHomeActive && (
          <HomeView
            projects={projects}
            activeProjectId={activeProjectId}
            importError={importError}
            onDismissImportError={() => setImportError(null)}
            onNewProject={handleNewProject}
            onOpenJsonFile={handleTriggerOpenJson}
            onOpenProject={handleSelectProject}
            onSaveProjectJson={(id) => handleSaveProject(id)}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {!isHomeActive && (activeView === 'dieline' || activeView === 'assembly3d') && (
          <ParameterSidebar
            params={params}
            scope={scope}
            onChangeParams={handleChangeParams}
            onChangeScope={setScope}
            fileName={activeProject?.fileName}
            isDirty={activeProject?.isDirty ?? false}
            onSaveProject={() => handleSaveProject()}
            onSaveProjectAs={() => setSaveAsOpen(true)}
            computedSummary={dieline.compensationSummary}
          />
        )}

        {!isHomeActive && activeView === 'dieline' && (
          <DielineViewport
            dieline={dieline}
            params={params}
            visibleLayers={visibleLayers}
            onToggleLayer={handleToggleLayer}
            wrapDesigns={wrapDesigns}
          />
        )}

        {!isHomeActive && activeView === 'wrap' && (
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

        {!isHomeActive && activeView === 'compartment' && (
          <CompartmentDesignView
            params={params}
            drawerCount={params.style === 'drawer' ? drawerCount : 1}
            activeDrawerIndex={clampedDrawerIndex}
            drawerModes={drawerModes}
            onSelectDrawerIndex={handleSelectDrawerIndex}
            onCopyDrawerToAll={handleCopyDrawerToAll}
            mode={compartmentMode}
            onChangeMode={setCompartmentMode}
            paperBodies={paperBodies}
            activePaperBodyId={activePaperBody.id}
            onSelectPaperBody={handleSelectPaperBody}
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
            selection={compartmentSelection}
            onChangeSelection={handleChangeCompartmentSelection}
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

        {!isHomeActive && activeView === 'assembly3d' && (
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

        {!isHomeActive && activeView === 'spec' && (
          <SpecSheetView dieline={dieline} params={params} />
        )}

        {!isHomeActive && activeView === 'presets' && (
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

      <SaveAsModal
        isOpen={saveAsOpen}
        initialFileName={activeProject?.fileName ?? 'untitled-box.json'}
        partName={params.partName}
        onClose={() => setSaveAsOpen(false)}
        onConfirm={(nextFileName) => {
          setSaveAsOpen(false);
          handleSaveProject(activeProjectId ?? undefined, nextFileName);
        }}
      />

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
        compartmentMode={compartmentMode}
        paperBodies={paperBodies}
        paperMesh={paperMesh}
        foamState={foamState}
        drawerCompartments={visibleDrawerCompartments}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#16381c] text-[#ebf7e4] text-xs font-semibold shadow-lg border border-[#478433]/60"
        >
          <Check className="w-3.5 h-3.5 text-[#b2ea95]" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
