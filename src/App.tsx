import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Monitor, Undo2 } from 'lucide-react';
import { AdaptiveCursor } from './components/AdaptiveCursor';
import { Assembly3DView } from './components/Assembly3DView';
import { CompartmentDesignView } from './components/CompartmentDesignView';
import { DielineViewport } from './components/DielineViewport';
import { ActiveProposal, CommandSurface } from './components/CommandSurface';
import { EmptyIntentView } from './components/EmptyIntentView';
import { ExportDrawer, ExportPresetId } from './components/ExportDrawer';
import { BottomWorkspaceMenu } from './components/BottomWorkspaceMenu';
import { Header, WorkspaceView } from './components/Header';
import { PresetsView } from './components/PresetsView';
import { SaveAsModal } from './components/SaveAsModal';
import { SettingsModal } from './components/SettingsModal';
import { SpecSheetView } from './components/SpecSheetView';
import { StageDrawer, WorkStage } from './components/StageDrawer';
import { UnifiedSurfaceSilhouette } from './components/UnifiedSurfaceSilhouette';
import { WrapDesignView } from './components/WrapDesignView';
import { useAppSettings } from './utils/appSettings';
import {
  applyWindowBandGradientToDom,
  useWindowBandGradient,
} from './utils/windowBandGradient';
import {
  AgentClarification,
  AgentCommandAction,
  DielineAgentAdapter,
} from './agent/dielineAgent';
import { createBaseParamsForNewBox } from './agent/localDielineAgent';
import { createHybridDielineAgent } from './agent/hybridDielineAgent';
import {
  clonePaperBody,
  COMPARTMENT_BODY_PALETTE,
  createInitialCompartmentMesh,
  createPaperCompartmentBody,
  mergeSeparatedCompartmentDielines,
  unfoldCompartmentToDieline,
} from './engine/compartmentMeshEngine';
import { DielineIssue, validateDieline } from './engine/dielineValidator';
import { buildFoamTechnicalDieline } from './engine/foamBooleanEngine';
import { clonePaperTrays, cloneSubContainers } from './engine/insertAddonsEngine';
import { BUILTIN_PRESETS, DEFAULT_BOX_PARAMS, getDrawerCount } from './engine/presets';
import {
  cloneDrawerSlot,
  cloneFoamState,
  cloneImportedMetasList,
  createDefaultDrawerSlot,
  createProjectDocument,
  downloadProjectJson,
  ensureJsonExtension,
  loadStoredWorkspace,
  parseProjectJson,
  ProjectDocument,
  ProjectWorkspaceView,
  sanitizeFileBaseName,
  saveStoredWorkspace,
} from './engine/projectFile';
import { generateRigidBoxDieline } from './engine/rigidBoxGenerator';
import { getAvailableWrapTargets, getDefaultWrapTargetForStyle } from './engine/wrapUvEngine';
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
  PaperFinish,
  PaperTrayConfig,
  PartScope,
  SavedPreset,
  SubContainerConfig,
  WrapDesignMap,
  WrapTargetId,
} from './types/dieline';

const STORAGE_KEY = 'formacad_saved_presets_v1';
const PREVIEW_3D_WIDTH_KEY = 'formacad_3d_preview_width_v1';
const STAGE_DRAWER_WIDTH = 336;
const SPLIT_DIVIDER_WIDTH = 8;
const MIN_2D_WIDTH = 320;
const MIN_3D_WIDTH = 180;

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
  if (sel.kind === 'subcontainer') {
    return (snap.subContainers ?? []).some((s) => s.id === sel.id) ? { ...sel } : null;
  }
  const body =
    snap.paperBodies.find((b) => b.id === snap.activePaperBodyId) ?? snap.paperBodies[0];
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

export default function App() {
  const shellRef = useRef<HTMLDivElement>(null);
  // Swappable agent adapter (isolated behind DielineAgentAdapter interface)
  const agentRef = useRef<DielineAgentAdapter>(createHybridDielineAgent());

  // Responsive viewport detection (phone in portrait OR rotated landscape = view & export only)
  const [isPhone, setIsPhone] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 768 || window.innerHeight < 540
      : false
  );
  useEffect(() => {
    const mqWidth = window.matchMedia('(max-width: 767px)');
    const mqHeight = window.matchMedia('(max-height: 539px)');
    const onChange = () =>
      setIsPhone(mqWidth.matches || mqHeight.matches || window.innerWidth < 768 || window.innerHeight < 540);
    onChange();
    mqWidth.addEventListener('change', onChange);
    mqHeight.addEventListener('change', onChange);
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    return () => {
      mqWidth.removeEventListener('change', onChange);
      mqHeight.removeEventListener('change', onChange);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
    };
  }, []);

  // Hydrate workspace from localStorage once on mount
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
  // Always launch on the Home page while preserving the paused project for instant resume
  const [activeView, setActiveView] = useState<WorkspaceView>('home');

  // Global application settings (theme, graphics, undo steps, cache, file location, standard web prefs)
  const { settings, isDark } = useAppSettings();
  const { gradient: bandGrad } = useWindowBandGradient();
  useEffect(() => {
    applyWindowBandGradientToDom(bandGrad, isDark);
  }, [bandGrad, isDark]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingDeleteProjectId, setPendingDeleteProjectId] = useState<string | null>(null);

  // Calm stage drawer & canvas tool state (closed by default so canvas is the hero)
  const [activeStage, setActiveStage] = useState<WorkStage | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [showCreaseAnnotations, setShowCreaseAnnotations] = useState(true);
  const [showPanelLabels, setShowPanelLabels] = useState(true);
  const [measureActive, setMeasureActive] = useState(false);
  const [showGrid, setShowGrid] = useState(() => settings.showGridByDefault);
  const [focusedIssueId, setFocusedIssueId] = useState<string | null>(null);
  const [thicknessJustChanged, setThicknessJustChanged] = useState(false);
  const [fitSignal, setFitSignal] = useState(0);
  const thicknessPulseTimerRef = useRef<number | null>(null);
  const lastNonHomeViewRef = useRef<WorkspaceView>(
    initialActiveProject?.lastActiveView ?? 'dieline'
  );

  // Adjustable 3D preview pane width (middle StageDrawer compensates from 3D width so 2D stays intact)
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const [splitContainerWidth, setSplitContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [preview3DWidth, setPreview3DWidth] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem(PREVIEW_3D_WIDTH_KEY);
      const parsed = saved ? Number(saved) : NaN;
      if (Number.isFinite(parsed) && parsed >= MIN_3D_WIDTH && parsed <= 1200) {
        return Math.round(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    return Math.max(420, Math.min(720, Math.round(vw * 0.46)));
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitDragRef = useRef<{ startX: number; startBase3D: number } | null>(null);
  const [show3DPreview, setShow3DPreview] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('formacad_show_3d_preview_v1');
      if (saved === 'false') return false;
    } catch {
      // Ignore storage errors
    }
    return true;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('formacad_show_3d_preview_v1', show3DPreview ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }, [show3DPreview]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREVIEW_3D_WIDTH_KEY, String(Math.round(preview3DWidth)));
    } catch {
      // Ignore storage errors
    }
  }, [preview3DWidth]);

  useEffect(() => {
    const el = splitContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 100) setSplitContainerWidth(w);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeView, isPhone]);

  // Active editor state
  const [params, setParams] = useState<BoxParams>(
    initialActiveProject?.params ?? DEFAULT_BOX_PARAMS
  );
  const [scope, setScope] = useState<PartScope>(initialActiveProject?.scope ?? 'all');
  const [visibleLayers, setVisibleLayers] = useState<Set<LayerName>>(INITIAL_LAYERS);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPreset, setExportPreset] = useState<ExportPresetId>('print');
  const [simProgress, setSimProgress] = useState(initialActiveProject?.simProgress ?? 100);
  const [wrapDesigns, setWrapDesigns] = useState<WrapDesignMap>(
    () => initialActiveProject?.wrapDesigns ?? createProjectDocument().wrapDesigns
  );
  const [wrapTarget, setWrapTarget] = useState<WrapTargetId>(
    () =>
      initialActiveProject?.wrapTarget ??
      getDefaultWrapTargetForStyle(initialActiveProject?.params.style ?? DEFAULT_BOX_PARAMS.style)
  );

  // Agent interaction state (preview before apply, single clarifying question, one-tap undo)
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [pendingProposal, setPendingProposal] = useState<
    (ActiveProposal & { proposedParams: BoxParams; isNewBox?: boolean }) | null
  >(null);
  const [clarification, setClarification] = useState<
    (AgentClarification & { isNewBox?: boolean }) | null
  >(null);
  const [agentError, setAgentError] = useState<{ error: string; suggestion: string } | null>(null);

  // Parameter undo/redo stack (for one-tap undo after agent applies or drawer changes)
  const [paramUndoStack, setParamUndoStack] = useState<BoxParams[]>([]);
  const [paramRedoStack, setParamRedoStack] = useState<BoxParams[]>([]);
  const [undoBanner, setUndoBanner] = useState<string | null>(null);
  const undoBannerTimerRef = useRef<number | null>(null);

  // Per-drawer compartment configs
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
    if (!settingsRef.current.toastNotifications) return;
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const showUndoToast = useCallback((label: string) => {
    setUndoBanner(label);
    if (undoBannerTimerRef.current) window.clearTimeout(undoBannerTimerRef.current);
    undoBannerTimerRef.current = window.setTimeout(() => {
      setUndoBanner(null);
      undoBannerTimerRef.current = null;
    }, 5500);
  }, []);

  const pulseThicknessIndicator = useCallback(() => {
    setThicknessJustChanged(true);
    setShowCreaseAnnotations(true);
    if (thicknessPulseTimerRef.current) window.clearTimeout(thicknessPulseTimerRef.current);
    thicknessPulseTimerRef.current = window.setTimeout(() => {
      setThicknessJustChanged(false);
      thicknessPulseTimerRef.current = null;
    }, 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (undoBannerTimerRef.current) window.clearTimeout(undoBannerTimerRef.current);
      if (thicknessPulseTimerRef.current) window.clearTimeout(thicknessPulseTimerRef.current);
    };
  }, []);

  const activeProject = useMemo(
    () => (activeProjectId ? projects.find((p) => p.id === activeProjectId) ?? null : null),
    [projects, activeProjectId]
  );

  const drawerCount = getDrawerCount(params);
  const clampedDrawerIndex =
    params.style === 'drawer' ? Math.max(0, Math.min(drawerCount - 1, activeDrawerIndex)) : 0;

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

      if (!docDataChanged && cur.lastActiveView === nextLastView) return prev;

      const nameChanged = cur.params.partName !== snap.params.partName;
      const nextFileName = nameChanged
        ? ensureJsonExtension(sanitizeFileBaseName(snap.params.partName, 'Untitled Box'))
        : cur.fileName;

      const next = [...prev];
      next[idx] = {
        ...cur,
        fileName: nextFileName,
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

  const latestWorkspaceRef = useRef({ projects, activeProjectId });
  latestWorkspaceRef.current = { projects, activeProjectId };
  useEffect(() => {
    if (settings.autoSaveIntervalSec === 0) return;
    const delayMs = settings.autoSaveIntervalSec === 15 ? 450 : settings.autoSaveIntervalSec * 1000;
    const timer = window.setTimeout(() => {
      saveStoredWorkspace({ projects, activeProjectId });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [projects, activeProjectId, settings.autoSaveIntervalSec]);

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

  const pendingSyncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!activeProjectId) return;
    if (skipSyncRef.current) {
      skipSyncRef.current = false;
      return;
    }
    if (pendingSyncTimerRef.current) window.clearTimeout(pendingSyncTimerRef.current);
    pendingSyncTimerRef.current = window.setTimeout(() => {
      pendingSyncTimerRef.current = null;
      setProjects((prev) => mergeActiveSnapshot(prev));
    }, 350);
    return () => {
      if (pendingSyncTimerRef.current) window.clearTimeout(pendingSyncTimerRef.current);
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
  const subContainers = activeSlot.subContainers ?? [];
  const paperTrays = activeSlot.paperTrays ?? [];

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
    (mode: CompartmentMode) => updateActiveSlot((slot) => ({ ...slot, mode })),
    [updateActiveSlot]
  );

  const setPaperBodies: React.Dispatch<React.SetStateAction<PaperCompartmentBody[]>> = useCallback(
    (action) => {
      updateActiveSlot((slot) => ({
        ...slot,
        paperBodies: typeof action === 'function' ? action(slot.paperBodies) : action,
      }));
    },
    [updateActiveSlot]
  );

  const setActivePaperBodyId = useCallback(
    (id: string) => updateActiveSlot((slot) => ({ ...slot, activePaperBodyId: id })),
    [updateActiveSlot]
  );

  const setFoamState: React.Dispatch<React.SetStateAction<FoamDesignState>> = useCallback(
    (action) => {
      updateActiveSlot((slot) => ({
        ...slot,
        foamState: typeof action === 'function' ? action(slot.foamState) : action,
      }));
    },
    [updateActiveSlot]
  );

  const setImportedMeshes: React.Dispatch<React.SetStateAction<ImportedMeshMeta[]>> = useCallback(
    (action) => {
      updateActiveSlot((slot) => ({
        ...slot,
        importedMeshes: typeof action === 'function' ? action(slot.importedMeshes) : action,
      }));
    },
    [updateActiveSlot]
  );

  const setSubContainers = useCallback(
    (next: SubContainerConfig[]) => {
      updateActiveSlot((slot) => ({ ...slot, subContainers: next }));
    },
    [updateActiveSlot]
  );

  const setPaperTrays = useCallback(
    (next: PaperTrayConfig[]) => {
      updateActiveSlot((slot) => ({ ...slot, paperTrays: next }));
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

  useEffect(() => () => disposeImportedObjects(), [disposeImportedObjects]);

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
      lastActiveView: activeView === 'home' ? activeProject.lastActiveView : activeView,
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
      setParamUndoStack([]);
      setParamRedoStack([]);
      setPendingProposal(null);
      setClarification(null);
      setAgentError(null);
      setActiveProjectId(doc.id);
      setParams(doc.params);
      setScope(doc.scope);
      setWrapDesigns(doc.wrapDesigns);
      setWrapTarget(doc.wrapTarget);
      setDrawerSlots(doc.drawerSlots);
      setActiveDrawerIndex(doc.activeDrawerIndex);
      setSimProgress(doc.simProgress);
      setActiveView(targetView ?? doc.lastActiveView ?? 'dieline');
      setActiveStage(null);
      setCommandOpen(false);
    },
    [disposeImportedObjects]
  );

  const handleSelectProject = useCallback(
    (id: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      if (!target.isOpen) {
        setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, isOpen: true } : p)));
      }
      flushActiveProjectSync();
      hydrateProject({ ...target, isOpen: true }, 'dieline');
    },
    [projects, flushActiveProjectSync, hydrateProject]
  );

  const handleNewProject = useCallback(
    (starterParams?: BoxParams) => {
      const baseParams = starterParams
        ? { ...DEFAULT_BOX_PARAMS, ...starterParams }
        : { ...DEFAULT_BOX_PARAMS, unit: settingsRef.current.defaultUnit };
      const newDoc = createProjectDocument(baseParams, { isDirty: false });
      setProjects((prev) => [...prev, newDoc]);
      hydrateProject(newDoc, 'dieline');
    },
    [hydrateProject]
  );

  const performDeleteProject = useCallback(
    (id: string) => {
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      if (id === activeProjectId) {
        const nextOpen = remaining.find((p) => p.isOpen) ?? null;
        if (nextOpen) {
          hydrateProject(nextOpen, 'dieline');
        } else {
          skipSyncRef.current = true;
          disposeImportedObjects();
          setActiveProjectId(null);
          setActiveStage(null);
          setActiveView('home');
        }
      }
      showToast('Project removed');
    },
    [projects, activeProjectId, hydrateProject, disposeImportedObjects, showToast]
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      if (settingsRef.current.confirmBeforeDelete) {
        setPendingDeleteProjectId(id);
        return;
      }
      performDeleteProject(id);
    },
    [performDeleteProject]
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
      const { fileName, savedAt } = downloadProjectJson(
        src,
        fileNameOverride,
        settingsRef.current.fileNamePrefix
      );
      const nextProjects = projects.map((p) =>
        p.id === id ? { ...src, fileName, savedAt, updatedAt: savedAt, isDirty: false } : p
      );
      setProjects(nextProjects);
      saveStoredWorkspace({ projects: nextProjects, activeProjectId });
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
        hydrateProject(result.project, result.recommendedView ?? 'dieline');
        showToast(
          result.warning
            ? `Opened ${result.project.fileName} — ${result.warning}`
            : `Opened ${result.project.fileName}`
        );
      } catch {
        setImportError('Could not read the selected .json file.');
        setActiveView('home');
      }
    },
    [hydrateProject, showToast]
  );

  const handledImportParamRef = useRef(false);
  useEffect(() => {
    if (handledImportParamRef.current) return;
    const url = new URL(window.location.href);
    const importId = (url.searchParams.get('import') || '').trim().toLowerCase();
    if (!importId) return;
    handledImportParamRef.current = true;

    // Strip ?import= so refreshing later does not overwrite local edits
    url.searchParams.delete('import');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);

    if (!/^[a-z0-9]{8,24}$/.test(importId)) {
      setImportError('Invalid Figma preview link.');
      setActiveView('home');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        showToast('Loading design from Figma...');
        const res = await fetch(`/api/handoff?id=${encodeURIComponent(importId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as { error?: string } | null;
          if (!cancelled) {
            setImportError(payload?.error || 'Could not load Figma preview link.');
            setActiveView('home');
          }
          return;
        }
        const text = await res.text();
        const fileName = res.headers.get('X-Creaser-Filename') || 'figma-design.creaser.json';
        const result = parseProjectJson(text, fileName);
        if (cancelled) return;
        if (!result.ok) {
          setImportError(result.error);
          setActiveView('home');
          return;
        }
        setImportError(null);
        setProjects((prev) => [...prev, result.project]);
        hydrateProject(result.project, result.recommendedView ?? 'assembly3d');
        showToast(
          result.warning
            ? `Loaded ${result.project.fileName} from Figma — ${result.warning}`
            : `Loaded ${result.project.fileName} from Figma`
        );
      } catch {
        if (!cancelled) {
          setImportError('Network error while loading Figma preview.');
          setActiveView('home');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrateProject, showToast]);

  // Sync params + keep drawerSlots aligned + detect board thickness changes
  const handleChangeParams = useCallback(
    (nextParams: BoxParams, recordUndo = true) => {
      const prevParams = latestDocSnapshotRef.current.params;
      const maxKeep = Math.max(1, settingsRef.current.maxUndoSteps - 1);
      if (recordUndo && activeProjectId) {
        setParamUndoStack((prev) => [...prev.slice(-maxKeep), prevParams]);
        setParamRedoStack([]);
      }
      if (Math.abs(prevParams.boardThickness - nextParams.boardThickness) > 0.005 || prevParams.creaseMethod !== nextParams.creaseMethod) {
        pulseThicknessIndicator();
      }
      setParams(nextParams);

      const dimsChanged =
        prevParams.style !== nextParams.style ||
        prevParams.polygonSides !== nextParams.polygonSides ||
        prevParams.pillowArcRadius !== nextParams.pillowArcRadius ||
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
          const nextFoamHeight = Math.min(
            slot.foamState.foamHeight,
            Math.max(6, nextParams.height - 1)
          );
          if (!isUntouchedSingle && nextFoamHeight === slot.foamState.foamHeight) return slot;
          mutated = true;
          return {
            ...slot,
            paperBodies: isUntouchedSingle
              ? [{ ...slot.paperBodies[0], mesh: createInitialCompartmentMesh(nextParams) }]
              : slot.paperBodies,
            foamState:
              nextFoamHeight === slot.foamState.foamHeight
                ? slot.foamState
                : { ...slot.foamState, foamHeight: nextFoamHeight },
          };
        });
        if (nextParams.style === 'drawer' && next.length < nextDrawerCount) {
          mutated = true;
          while (next.length < nextDrawerCount) next.push(createDefaultDrawerSlot(nextParams));
        }
        return mutated ? next : prev;
      });

      if (nextParams.style === 'drawer') {
        setActiveDrawerIndex((idx) => Math.max(0, Math.min(nextDrawerCount - 1, idx)));
      }
    },
    [activeProjectId, pulseThicknessIndicator]
  );

  const handleUndoParams = useCallback(() => {
    setParamUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const maxKeep = Math.max(1, settingsRef.current.maxUndoSteps - 1);
      setParamRedoStack((r) => [...r.slice(-maxKeep), latestDocSnapshotRef.current.params]);
      setParams(last);
      setUndoBanner(null);
      showToast('Reverted change');
      return prev.slice(0, -1);
    });
  }, [showToast]);

  const handleRedoParams = useCallback(() => {
    setParamRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const maxKeep = Math.max(1, settingsRef.current.maxUndoSteps - 1);
      setParamUndoStack((u) => [...u.slice(-maxKeep), latestDocSnapshotRef.current.params]);
      setParams(last);
      showToast('Re-applied change');
      return prev.slice(0, -1);
    });
  }, [showToast]);

  // Execute non-parameter command actions returned by the agent
  const handleQuickAction = useCallback(
    (action: AgentCommandAction) => {
      switch (action) {
        case 'export:print':
          setExportPreset('print');
          setExportOpen(true);
          break;
        case 'export:cutter':
          setExportPreset('cutter');
          setExportOpen(true);
          break;
        case 'export:cad':
          setExportPreset('cad');
          setExportOpen(true);
          break;
        case 'export:open':
          setExportOpen(true);
          break;
        case 'view:dieline':
          setActiveView('dieline');
          break;
        case 'view:3d':
          setActiveView('assembly3d');
          setActiveStage(null);
          break;
        case 'view:wrap':
          setActiveView('wrap');
          setActiveStage(null);
          break;
        case 'view:inserts':
          setActiveView('compartment');
          setActiveStage(null);
          break;
        case 'view:spec':
          setActiveView('spec');
          setActiveStage(null);
          break;
        case 'stage:define':
          setActiveView('dieline');
          setActiveStage('define');
          break;
        case 'stage:engineer':
          setActiveView('dieline');
          setActiveStage('engineer');
          break;
        case 'stage:check':
          setActiveView('dieline');
          setActiveStage('check');
          break;
        case 'undo':
          handleUndoParams();
          break;
        case 'redo':
          handleRedoParams();
          break;
        case 'fit':
          setFitSignal((n) => n + 1);
          break;
        case 'toggle:crease':
          setShowCreaseAnnotations((v) => !v);
          break;
        case 'toggle:labels':
          setShowPanelLabels((v) => !v);
          break;
        case 'toggle:measure':
          setMeasureActive((v) => !v);
          break;
        case 'toggle:grid':
          setShowGrid((v) => !v);
          break;
      }
    },
    [handleUndoParams, handleRedoParams]
  );

  // Intent agent submission (shared by EmptyIntentView and CommandSurface)
  const handleSubmitIntent = useCallback(
    async (prompt: string, fromEmpty = false) => {
      setIsInterpreting(true);
      setAgentError(null);
      setClarification(null);
      setPendingProposal(null);

      try {
        const res = await agentRef.current.interpret({
          prompt,
          currentParams: fromEmpty ? createBaseParamsForNewBox() : params,
          isNewBox: fromEmpty,
        });

        if (res.kind === 'action') {
          if (fromEmpty) {
            setAgentError({
              error: 'Open or describe a box first to run workspace commands.',
              suggestion: 'Try "90×60×25 mm lid-and-base box, 2 mm board".',
            });
          } else {
            handleQuickAction(res.action);
            setCommandOpen(false);
          }
        } else if (res.kind === 'clarify') {
          setClarification({ ...res.clarification, isNewBox: fromEmpty });
        } else if (res.kind === 'proposal') {
          if (fromEmpty) {
            const newDoc = createProjectDocument(res.proposedParams, { isDirty: false });
            setProjects((prev) => [...prev, newDoc]);
            hydrateProject(newDoc, 'dieline');
            setShowCreaseAnnotations(true);
            setFitSignal((n) => n + 1);
            // Preview briefly inside CommandSurface only when editing an existing box;
            // on fresh creation show one-tap undo toast and land right on the hero canvas
            showUndoToast(`Created ${res.summary}`);
          } else {
            setPendingProposal({
              summary: res.summary,
              note: res.note,
              diffs: res.diffs,
              compensationDelta: res.compensationDelta,
              proposedParams: res.proposedParams,
              isNewBox: false,
            });
            setActiveView('dieline');
            setCommandOpen(true);
          }
        } else {
          setAgentError({ error: res.error, suggestion: res.suggestion });
        }
      } catch {
        setAgentError({
          error: 'Could not interpret that request.',
          suggestion: 'Try specifying dimensions like "90×60×25 mm, 2 mm board".',
        });
      } finally {
        setIsInterpreting(false);
      }
    },
    [params, handleQuickAction, hydrateProject, showUndoToast]
  );

  const handleAnswerClarification = useCallback(
    async (optionIndex: number) => {
      if (!clarification) return;
      const option = clarification.options[optionIndex];
      if (!option) return;
      const fromEmpty = Boolean(clarification.isNewBox);

      setIsInterpreting(true);
      setAgentError(null);
      try {
        const res = await agentRef.current.interpret({
          prompt: '',
          currentParams: fromEmpty ? createBaseParamsForNewBox() : params,
          isNewBox: fromEmpty,
          basePatch: clarification.pendingPatch,
          resolvedPatch: option.patch,
        });
        setClarification(null);

        if (res.kind === 'proposal') {
          if (fromEmpty) {
            const newDoc = createProjectDocument(res.proposedParams, { isDirty: false });
            setProjects((prev) => [...prev, newDoc]);
            hydrateProject(newDoc, 'dieline');
            setShowCreaseAnnotations(true);
            setFitSignal((n) => n + 1);
            showUndoToast(`Created ${res.summary}`);
          } else {
            setPendingProposal({
              summary: res.summary,
              note: res.note,
              diffs: res.diffs,
              compensationDelta: res.compensationDelta,
              proposedParams: res.proposedParams,
            });
            setActiveView('dieline');
            setCommandOpen(true);
          }
        } else if (res.kind === 'error') {
          setAgentError({ error: res.error, suggestion: res.suggestion });
        }
      } finally {
        setIsInterpreting(false);
      }
    },
    [clarification, params, hydrateProject, showUndoToast]
  );

  const handleApplyProposal = useCallback(() => {
    if (!pendingProposal) return;
    const summary = pendingProposal.summary;
    const next = pendingProposal.proposedParams;
    setPendingProposal(null);
    setCommandOpen(false);
    handleChangeParams(next, true);
    showUndoToast(`Applied ${summary}`);
  }, [pendingProposal, handleChangeParams, showUndoToast]);

  const handleCancelProposal = useCallback(() => {
    setPendingProposal(null);
  }, []);

  // Keyboard-first global shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Cmd/Ctrl+K always toggles intent command surface (on tablet/desktop)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !isPhone && activeView !== 'home') {
        e.preventDefault();
        setAgentError(null);
        setCommandOpen((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && activeProjectId && activeView !== 'home') {
        e.preventDefault();
        handleSaveProject(activeProjectId);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e' && activeView !== 'home') {
        e.preventDefault();
        setExportOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inInput && activeView !== 'home') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedoParams();
        } else {
          e.preventDefault();
          handleUndoParams();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (pendingProposal) {
          setPendingProposal(null);
          return;
        }
        if (commandOpen) {
          setCommandOpen(false);
          return;
        }
        if (measureActive) {
          setMeasureActive(false);
          return;
        }
        if (activeStage) {
          setActiveStage(null);
          return;
        }
      }

      if (inInput || isPhone || activeView === 'home' || commandOpen || exportOpen || settingsOpen) return;
      if (!settingsRef.current.keyboardShortcuts) return;

      if (e.key === '/') {
        e.preventDefault();
        setAgentError(null);
        setCommandOpen(true);
      } else if (e.key === '1') {
        setActiveView('dieline');
        setActiveStage((s) => (s === 'define' ? null : 'define'));
      } else if (e.key === '2') {
        setActiveView('dieline');
        setActiveStage((s) => (s === 'engineer' ? null : 'engineer'));
      } else if (e.key === '3') {
        setActiveView('dieline');
        setActiveStage((s) => (s === 'check' ? null : 'check'));
      } else if (e.key === '4') {
        setActiveView('assembly3d');
      } else if (e.key === '5') {
        setActiveView('wrap');
      } else if (e.key === '6') {
        setActiveView('compartment');
      } else if (e.key.toLowerCase() === 'm') {
        setMeasureActive((v) => !v);
      } else if (e.key.toLowerCase() === 'l') {
        setShowPanelLabels((v) => !v);
      } else if (e.key.toLowerCase() === 'c') {
        setShowCreaseAnnotations((v) => !v);
      } else if (e.key.toLowerCase() === 'g') {
        setShowGrid((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        setFitSignal((n) => n + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPhone,
    activeView,
    activeProjectId,
    commandOpen,
    exportOpen,
    measureActive,
    activeStage,
    pendingProposal,
    handleSaveProject,
    handleUndoParams,
    handleRedoParams,
  ]);

  // Compartment history helpers (preserved for Insert Studio)
  const currentSnapshotRef = useRef<CompartmentHistorySnapshot>({
    paperBodies,
    activePaperBodyId,
    foamState,
    importedMeshes,
    subContainers,
    paperTrays,
    selection: compartmentSelection,
  });
  currentSnapshotRef.current = {
    paperBodies,
    activePaperBodyId,
    foamState,
    importedMeshes,
    subContainers,
    paperTrays,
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
        subContainers: cloneSubContainers(src.subContainers),
        paperTrays: clonePaperTrays(src.paperTrays),
        selection: cloneCompartmentSelection(
          baseSnapshot !== undefined ? src.selection : compartmentSelectionRef.current
        ),
      };
      const idx = clampedDrawerIndex;
      const maxKeep = Math.max(1, settingsRef.current.maxUndoSteps - 1);
      const entry = drawerHistoriesRef.current[idx] ?? { past: [], future: [] };
      const nextMap = {
        ...drawerHistoriesRef.current,
        [idx]: { past: [...entry.past.slice(-maxKeep), snap], future: [] },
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
      currentSnapshotRef.current = { ...currentSnapshotRef.current, selection: clonedNext };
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
      subContainers: cloneSubContainers(cur.subContainers),
      paperTrays: clonePaperTrays(cur.paperTrays),
      selection: cloneCompartmentSelection(compartmentSelectionRef.current),
    };
    const nextBodies = target.paperBodies.map(clonePaperBody);
    const nextFoam = cloneFoamState(target.foamState);
    const nextMeshes = cloneImportedMetasList(target.importedMeshes);
    const nextSubs = cloneSubContainers(target.subContainers);
    const nextTrays = clonePaperTrays(target.paperTrays);
    const restoredSel = sanitizeRestoredSelection(target);

    currentSnapshotRef.current = {
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
      subContainers: nextSubs,
      paperTrays: nextTrays,
      selection: restoredSel,
    };
    compartmentSelectionRef.current = restoredSel;

    const maxKeep = Math.max(1, settingsRef.current.maxUndoSteps - 1);
    const nextMap = {
      ...drawerHistoriesRef.current,
      [idx]: { past: entry.past.slice(0, -1), future: [...entry.future.slice(-maxKeep), redoSnap] },
    };
    drawerHistoriesRef.current = nextMap;
    updateActiveSlot((slot) => ({
      ...slot,
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
      subContainers: nextSubs,
      paperTrays: nextTrays,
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
      subContainers: cloneSubContainers(cur.subContainers),
      paperTrays: clonePaperTrays(cur.paperTrays),
      selection: cloneCompartmentSelection(compartmentSelectionRef.current),
    };
    const nextBodies = target.paperBodies.map(clonePaperBody);
    const nextFoam = cloneFoamState(target.foamState);
    const nextMeshes = cloneImportedMetasList(target.importedMeshes);
    const nextSubs = cloneSubContainers(target.subContainers);
    const nextTrays = clonePaperTrays(target.paperTrays);
    const restoredSel = sanitizeRestoredSelection(target);

    currentSnapshotRef.current = {
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
      subContainers: nextSubs,
      paperTrays: nextTrays,
      selection: restoredSel,
    };
    compartmentSelectionRef.current = restoredSel;

    const maxKeep = Math.max(1, settingsRef.current.maxUndoSteps - 1);
    const nextMap = {
      ...drawerHistoriesRef.current,
      [idx]: { past: [...entry.past.slice(-maxKeep), undoSnap], future: entry.future.slice(0, -1) },
    };
    drawerHistoriesRef.current = nextMap;
    updateActiveSlot((slot) => ({
      ...slot,
      paperBodies: nextBodies,
      activePaperBodyId: target.activePaperBodyId,
      foamState: nextFoam,
      importedMeshes: nextMeshes,
      subContainers: nextSubs,
      paperTrays: nextTrays,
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
          if (i !== sourceIdx) next[i] = cloneDrawerSlot(src);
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
    return unused ? unused.hex : COMPARTMENT_BODY_PALETTE[existing.length % COMPARTMENT_BODY_PALETTE.length].hex;
  }, []);

  const handleAddPaperBody = useCallback(() => {
    pushCompartmentHistory();
    setCompartmentSelection(null);
    updateActiveSlot((slot) => {
      const newBody = createPaperCompartmentBody(params, slot.paperBodies.length, {
        id: `body-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: `Body ${slot.paperBodies.length + 1}`,
        colorHex: pickNextColorHex(slot.paperBodies),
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
      setCompartmentSelection(null);
      updateActiveSlot((slot) => {
        const idx = slot.paperBodies.findIndex((b) => b.id === sourceId);
        if (idx < 0) return slot;
        const src = slot.paperBodies[idx];
        const dup: PaperCompartmentBody = {
          ...clonePaperBody(src),
          id: `body-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          name: `${src.name} Copy`,
          colorHex: pickNextColorHex(slot.paperBodies),
          visible: true,
        };
        const out = [...slot.paperBodies];
        out.splice(idx + 1, 0, dup);
        return { ...slot, paperBodies: out, activePaperBodyId: dup.id };
      });
    },
    [pickNextColorHex, pushCompartmentHistory, updateActiveSlot]
  );

  const handleUpdatePaperBodyMeta = useCallback(
    (id: string, patch: Partial<Pick<PaperCompartmentBody, 'name' | 'colorHex' | 'visible'>>, recordHistory = true) => {
      if (recordHistory) pushCompartmentHistory();
      setPaperBodies((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    },
    [pushCompartmentHistory, setPaperBodies]
  );

  const handleDeletePaperBody = useCallback(
    (id: string) => {
      if (paperBodies.length <= 1) return;
      pushCompartmentHistory();
      setCompartmentSelection(null);
      updateActiveSlot((slot) => {
        if (slot.paperBodies.length <= 1) return slot;
        const filtered = slot.paperBodies.filter((b) => b.id !== id);
        return {
          ...slot,
          paperBodies: filtered,
          activePaperBodyId:
            slot.activePaperBodyId === id && filtered[0] ? filtered[0].id : slot.activePaperBodyId,
        };
      });
    },
    [paperBodies.length, pushCompartmentHistory, updateActiveSlot]
  );

  // Live preview dieline when agent has a pending proposal
  const displayParams = pendingProposal ? pendingProposal.proposedParams : params;

  // Debounced params strictly for the nerfed side-by-side 3D preview inside 2D workbench
  // so dragging sliders updates the 2D dieline at 60fps without stalling on WebGL rebuilds.
  const [compact3DParams, setCompact3DParams] = useState<BoxParams>(displayParams);
  useEffect(() => {
    if (activeView !== 'dieline') {
      setCompact3DParams(displayParams);
      return;
    }
    const timer = window.setTimeout(() => {
      setCompact3DParams(displayParams);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [displayParams, activeView]);

  const dieline = useMemo(() => {
    try {
      return generateRigidBoxDieline(displayParams, scope);
    } catch {
      return generateRigidBoxDieline(DEFAULT_BOX_PARAMS, 'all');
    }
  }, [displayParams, scope]);

  const validation = useMemo(
    () => validateDieline(displayParams, dieline),
    [displayParams, dieline]
  );

  // Lazy heavy insert calculations — only run when viewing Inserts or Export drawer is open
  const needCompartmentGeometry = activeView === 'compartment' || exportOpen;
  const paperBodyUnfolds = useMemo(
    () =>
      needCompartmentGeometry
        ? paperBodies.map((body) => ({
            body,
            unfold: unfoldCompartmentToDieline(body.mesh, params, paperBodies),
          }))
        : [],
    [needCompartmentGeometry, paperBodies, params]
  );
  const unfoldResult = useMemo(
    () =>
      paperBodyUnfolds.find((item) => item.body.id === activePaperBody.id)?.unfold ??
      paperBodyUnfolds[0]?.unfold ??
      null,
    [paperBodyUnfolds, activePaperBody.id]
  );
  const combinedSeparatedDieline = useMemo(
    () =>
      needCompartmentGeometry && paperBodyUnfolds.length > 0
        ? mergeSeparatedCompartmentDielines(paperBodyUnfolds, params)
        : dieline,
    [needCompartmentGeometry, paperBodyUnfolds, params, dieline]
  );
  const foamDieline = useMemo(
    () => (needCompartmentGeometry ? buildFoamTechnicalDieline(foamState, params) : dieline),
    [needCompartmentGeometry, foamState, params, dieline]
  );
  const activeCompartmentDieline =
    compartmentMode === 'paper' ? combinedSeparatedDieline : foamDieline;
  const compartmentExportSheets = useMemo(
    () =>
      needCompartmentGeometry && compartmentMode === 'paper'
        ? paperBodyUnfolds.map(({ body, unfold }) => ({
            id: body.id,
            name: body.name,
            colorHex: body.colorHex,
            dieline: unfold.dieline,
          }))
        : undefined,
    [needCompartmentGeometry, compartmentMode, paperBodyUnfolds]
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

  const handleInspectIssue = (issue: DielineIssue) => {
    setFocusedIssueId(issue.id);
    setActiveStage('check');
  };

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

  const handleLoadPreset = (nextParams: BoxParams) => {
    if (!activeProjectId) {
      handleNewProject(nextParams);
      return;
    }
    const merged = { ...DEFAULT_BOX_PARAMS, ...nextParams };
    handleChangeParams(merged, true);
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

  const isHomeActive = activeView === 'home';

  // Exact compensation math: when StageDrawer slides open in the middle,
  // it borrows width strictly from the 3D preview window so the 2D dieline stays intact.
  const isStageDrawerOpen = activeStage !== null && !isPhone;
  const maxAllowedBase3D = Math.max(
    MIN_3D_WIDTH,
    splitContainerWidth - MIN_2D_WIDTH - SPLIT_DIVIDER_WIDTH
  );
  const base3DWidth = Math.min(Math.max(preview3DWidth, MIN_3D_WIDTH), maxAllowedBase3D);
  const targetDrawerWidth = isStageDrawerOpen
    ? Math.min(STAGE_DRAWER_WIDTH, Math.max(0, splitContainerWidth - MIN_2D_WIDTH - SPLIT_DIVIDER_WIDTH))
    : 0;
  const effective3DWidth = Math.max(0, base3DWidth - targetDrawerWidth);

  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSplit(true);
    splitDragRef.current = { startX: e.clientX, startBase3D: base3DWidth };
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDragRef.current) return;
    const dx = e.clientX - splitDragRef.current.startX;
    // Dragging left widens 3D preview; dragging right narrows 3D preview
    const nextBase = splitDragRef.current.startBase3D - dx;
    const minBase = isStageDrawerOpen ? targetDrawerWidth : MIN_3D_WIDTH;
    setPreview3DWidth(Math.max(minBase, Math.min(maxAllowedBase3D, Math.round(nextBase))));
  };

  const handleSplitPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDragRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }
    splitDragRef.current = null;
    setIsDraggingSplit(false);
  };

  const handleResetSplit = () => {
    const next = Math.max(420, Math.min(720, Math.round(splitContainerWidth * 0.46)));
    setPreview3DWidth(Math.min(next, maxAllowedBase3D));
  };

  return (
    <div
      ref={shellRef}
      className="relative h-dvh overflow-hidden flex flex-col bg-[#e9eef7] dark:bg-[#0e1424] text-[#182139] dark:text-white"
    >
      <UnifiedSurfaceSilhouette
        containerRef={shellRef}
        layoutKey={`${activeView}-${settings.navCapsulePosition}-${show3DPreview ? '3d' : 'no3d'}-${activeStage ?? 'none'}-${isPhone ? 'm' : 'd'}`}
        filletRadius={3}
        concaveRadius={3}
        useMask={!isHomeActive && !(isPhone && activeView === 'compartment')}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.creaser.json,application/json"
        onChange={handleJsonFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <Header
        projectName={params.partName}
        hasActiveProject={Boolean(activeProject)}
        isHome={isHomeActive}
        isPhone={isPhone}
        onGoHome={() => {
          if (activeView !== 'home') {
            lastNonHomeViewRef.current = activeView;
          }
          setActiveStage(null);
          setCommandOpen(false);
          setPendingProposal(null);
          setActiveView('home');
        }}
        onResumeProject={() => {
          const target =
            lastNonHomeViewRef.current !== 'home' ? lastNonHomeViewRef.current : 'dieline';
          setActiveView(target);
        }}
        onRenameProject={(nextName) => handleChangeParams({ ...params, partName: nextName }, false)}
        onSaveProject={() => handleSaveProject(activeProjectId ?? undefined)}
        onOpenSaveAs={() => setSaveAsOpen(true)}
        onOpenCommand={() => {
          setAgentError(null);
          setCommandOpen(true);
        }}
        onOpenExport={() => {
          setExportPreset(activeView === 'assembly3d' ? '3d' : 'print');
          setExportOpen(true);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main
        className={`relative flex-1 min-h-0 flex flex-col overflow-hidden transition-[padding] duration-200 ${
          !isHomeActive && settings.navCapsulePosition === 'left-rail'
            ? 'pl-[5.75rem]'
            : !isHomeActive && settings.navCapsulePosition === 'right-rail'
              ? 'pr-[5.75rem]'
              : ''
        }`}
      >
        {isHomeActive && (
          <EmptyIntentView
            projects={projects}
            activeProject={activeProject}
            currentParams={params}
            importError={importError}
            isInterpreting={isInterpreting}
            clarification={clarification}
            agentError={agentError}
            onDismissImportError={() => setImportError(null)}
            onDismissError={() => setAgentError(null)}
            onSubmitIntent={(p) => handleSubmitIntent(p, true)}
            onAnswerClarification={handleAnswerClarification}
            onCancelClarification={() => setClarification(null)}
            onOpenJsonFile={handleTriggerOpenJson}
            onOpenProject={handleSelectProject}
            onResumeProject={() => {
              const target =
                lastNonHomeViewRef.current !== 'home' ? lastNonHomeViewRef.current : 'dieline';
              setActiveView(target);
            }}
            onSelectTemplate={(tplParams) => handleNewProject(tplParams)}
          />
        )}

        {!isHomeActive && activeView === 'dieline' && (
          <div
            ref={splitContainerRef}
            className="relative flex-1 min-h-0 flex flex-row overflow-hidden px-4 sm:px-6 pb-3"
          >
            {/* Left Pane: Interactive 2D Dieline — width stays intact when control panel opens */}
            <div
              data-silhouette-region="dieline-canvas"
              className="relative flex-1 min-w-0 min-h-0 flex"
            >
              <DielineViewport
                dieline={dieline}
                params={displayParams}
                validation={validation}
                visibleLayers={visibleLayers}
                showCreaseAnnotations={showCreaseAnnotations}
                showPanelLabels={showPanelLabels}
                measureActive={measureActive}
                showGrid={showGrid}
                isPreviewing={Boolean(pendingProposal)}
                focusedIssueId={focusedIssueId}
                thicknessJustChanged={thicknessJustChanged}
                fitSignal={fitSignal}
                onToggleLayer={handleToggleLayer}
                onToggleCreaseAnnotations={() => setShowCreaseAnnotations((v) => !v)}
                onTogglePanelLabels={() => setShowPanelLabels((v) => !v)}
                onToggleMeasure={() => setMeasureActive((v) => !v)}
                onToggleGrid={() => setShowGrid((v) => !v)}
                onOpenEngineer={() => setActiveStage('engineer')}
                onInspectIssue={handleInspectIssue}
                onApplyInvalidFix={(patch) => handleChangeParams({ ...params, ...patch }, true)}
                onUpdateParams={(patch, recordUndo = true) =>
                  handleChangeParams({ ...latestDocSnapshotRef.current.params, ...patch }, recordUndo)
                }
                show3DPreview={show3DPreview}
                onToggle3DPreview={isPhone ? undefined : () => setShow3DPreview((v) => !v)}
                activeStage={activeStage}
                onSelectStage={(stage) =>
                  setActiveStage((cur) => (cur === stage ? null : stage))
                }
                wrapDesigns={wrapDesigns}
                readOnlyPhone={false}
              />
            </div>

            {/* Control Panel: middle slide-in panel on desktop/tablet, bottom sheet on mobile */}
            {!isPhone ? (
              <div
                data-silhouette-region={isStageDrawerOpen ? 'dieline-drawer' : undefined}
                style={{ width: targetDrawerWidth }}
                aria-hidden={!isStageDrawerOpen}
                className={`relative shrink-0 h-full overflow-hidden flex justify-end ${
                  isDraggingSplit ? 'fc-no-transition' : 'fc-slide-panel'
                }`}
              >
                <StageDrawer
                  stage={activeStage}
                  params={params}
                  scope={scope}
                  dieline={dieline}
                  issues={validation.issues}
                  focusedIssueId={focusedIssueId}
                  onSelectStage={setActiveStage}
                  onChangeParams={(next) => handleChangeParams(next, true)}
                  onChangeScope={setScope}
                  onFocusIssue={(id) => setFocusedIssueId(id)}
                  onOpenExport={() => {
                    setActiveStage(null);
                    setExportOpen(true);
                  }}
                  onDeleteProject={activeProjectId ? () => handleDeleteProject(activeProjectId) : undefined}
                  embedded
                />
              </div>
            ) : (
              <>
                <div
                  aria-hidden={!activeStage}
                  onClick={() => setActiveStage(null)}
                  className={`fixed inset-0 z-40 bg-[#182139]/28 fc-backdrop-fade ${
                    activeStage ? 'opacity-100 visible pointer-events-auto' : 'opacity-0 invisible pointer-events-none'
                  }`}
                />
                <StageDrawer
                  stage={activeStage}
                  params={params}
                  scope={scope}
                  dieline={dieline}
                  issues={validation.issues}
                  focusedIssueId={focusedIssueId}
                  onSelectStage={setActiveStage}
                  onChangeParams={(next) => handleChangeParams(next, true)}
                  onChangeScope={setScope}
                  onFocusIssue={(id) => setFocusedIssueId(id)}
                  onOpenExport={() => {
                    setActiveStage(null);
                    setExportOpen(true);
                  }}
                  onDeleteProject={activeProjectId ? () => handleDeleteProject(activeProjectId) : undefined}
                />
              </>
            )}

            {/* Resizable Divider Handle between 2D/Panel and 3D Preview */}
            {!isPhone && show3DPreview && (
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="Resize 3D preview window"
                aria-valuemin={MIN_3D_WIDTH}
                aria-valuemax={maxAllowedBase3D}
                aria-valuenow={Math.round(base3DWidth)}
                title="Drag to resize 3D preview · Double-click to reset"
                onPointerDown={handleSplitPointerDown}
                onPointerMove={handleSplitPointerMove}
                onPointerUp={handleSplitPointerUp}
                onPointerCancel={handleSplitPointerUp}
                onDoubleClick={handleResetSplit}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 48 : 24;
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    setPreview3DWidth((w) => Math.min(maxAllowedBase3D, w + step));
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    const minBase = isStageDrawerOpen ? targetDrawerWidth : MIN_3D_WIDTH;
                    setPreview3DWidth((w) => Math.max(minBase, w - step));
                  }
                }}
                className={`group shrink-0 w-2 h-full cursor-col-resize select-none flex items-center justify-center bg-[#ede7da] dark:bg-[#192136] hover:bg-[#dfd5c1] dark:hover:bg-[#263149] border-x border-[#cbd4e5] dark:border-[#303d56] transition-colors z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#304bb6] dark:focus-visible:ring-[#a5b5ff] ${
                  isDraggingSplit ? 'bg-[#d4c7ae] dark:bg-[#2d323a]' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-[2px] h-10 rounded-full transition-colors ${
                    isDraggingSplit
                      ? 'bg-[#304bb6] dark:bg-[#a5b5ff]'
                      : 'bg-[#b3a58d] dark:bg-[#49505d] group-hover:bg-[#304bb6] dark:group-hover:bg-[#a5b5ff]'
                  }`}
                />
              </div>
            )}

            {/* Right Pane: Size-Adjustable Live 3D Space (optional in 2D bench) */}
            {!isPhone && show3DPreview && (
              <div
                data-silhouette-region={effective3DWidth >= 40 ? 'dieline-preview3d' : undefined}
                style={{ width: effective3DWidth }}
                aria-hidden={effective3DWidth < 40}
                className={`relative shrink-0 min-w-0 min-h-0 flex overflow-hidden ${
                  isDraggingSplit ? 'fc-no-transition' : 'fc-slide-panel'
                } ${effective3DWidth < 40 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
              >
                <Assembly3DView
                  params={compact3DParams}
                  simProgress={simProgress}
                  onChangeSimProgress={setSimProgress}
                  onExport3D={() => {
                    setExportPreset('3d');
                    setExportOpen(true);
                  }}
                  wrapDesigns={wrapDesigns}
                  onOpenWrapStudio={() => setActiveView('wrap')}
                  onChangeSurfaceFinish={(finish: PaperFinish) => {
                    const targets = getAvailableWrapTargets(params.style);
                    setWrapDesigns((prev) => {
                      const next = { ...prev };
                      for (const t of targets) {
                        const existing = next[t.id];
                        if (existing) {
                          next[t.id] = { ...existing, paperFinish: finish };
                        }
                      }
                      return next;
                    });
                  }}
                  compartmentMode={compartmentMode}
                  paperBodies={paperBodies}
                  paperMesh={paperMesh}
                  foamState={foamState}
                  drawerCompartments={visibleDrawerCompartments}
                  importedMeshes={importedMeshes}
                  importedMeshObjectsRef={importedMeshObjectsRef}
                  compact
                  onExpand3D={() => {
                    setActiveStage(null);
                    setActiveView('assembly3d');
                  }}
                />
              </div>
            )}
          </div>
        )}

        {!isHomeActive && activeView === 'wrap' && (
          <div className="flex-1 min-h-0 px-4 sm:px-6 pb-3 flex flex-col overflow-hidden">
            <WrapDesignView
              params={params}
              wrapDesigns={wrapDesigns}
              activeTarget={wrapTarget}
              onChangeTarget={setWrapTarget}
              onChangeWrapDesigns={setWrapDesigns}
              onOpen3DPreview={() => setActiveView('assembly3d')}
              onExportWrapPdf={() => {
                setExportPreset('print');
                setExportOpen(true);
              }}
              onImportFigmaProject={(project, warning) => {
                setImportError(null);
                setProjects((prev) => [...prev, project]);
                hydrateProject(project, 'wrap');
                showToast(
                  warning
                    ? `Imported ${project.fileName} from Figma — ${warning}`
                    : `Imported ${project.fileName} from Figma`
                );
              }}
            />
          </div>
        )}

        {!isHomeActive && activeView === 'compartment' && unfoldResult && (
          <div
            className={`flex-1 min-h-0 px-3 sm:px-6 flex flex-col overflow-hidden transition-[padding] duration-200 ${
              settings.navCapsulePosition === 'left-rail' ||
              settings.navCapsulePosition === 'right-rail'
                ? 'pb-3'
                : 'pb-[5.25rem]'
            }`}
          >
            {isPhone ? (
              /* Formal notice for phones & compact viewports in BOTH portrait & landscape (< 768px wide or < 540px tall) */
              <div className="flex flex-1 min-h-0 items-center justify-center px-2 py-2 sm:py-4 overflow-y-auto">
                <div className="w-full max-w-md rounded-xl border-[0.5px] border-[#b7c3d9] dark:border-[#303d56] bg-[#f5f7fc] dark:bg-[#192136] p-4 sm:p-6 shadow-[0_18px_42px_-16px_rgba(37,32,25,0.22)] dark:shadow-[0_18px_42px_-16px_rgba(0,0,0,0.65)] space-y-3 sm:space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#dce4f2] dark:bg-[#263149] border-[0.5px] border-[#b7c3d9]/60 dark:border-[#40506d] flex items-center justify-center shrink-0 text-[#304bb6] dark:text-[#a5b5ff]">
                      <Monitor className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.14em] text-[#596982] dark:text-[#c4cee2]">
                        Workspace Notice
                      </p>
                      <h2 className="text-base sm:text-lg font-semibold leading-snug text-[#182139] dark:text-white">
                        Insert Studio Requires a Larger Screen
                      </h2>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#303e59] dark:text-[#e8eef9]">
                    <p>
                      Insert Studio includes precision 3D modeling controls—loop cuts, face extrusions, slot clearances, and multi-cavity cutout tools—that cannot be comfortably operated on a phone in portrait or landscape orientation.
                    </p>
                    <p>
                      Please open this project on a tablet or desktop viewport (at least 768 × 540 px). Your project data remains preserved across workspaces.
                    </p>
                  </div>

                  <div className="pt-1 flex flex-col min-[420px]:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveView('dieline')}
                      className="flex-1 min-h-[40px] sm:min-h-[44px] px-3.5 py-2 rounded-lg bg-[#304bb6] dark:bg-[#7189ed] hover:bg-[#263b94] dark:hover:bg-[#8aa0ff] text-[#f3f6fc] dark:text-[#0e1424] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Return to 2D Dieline
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('assembly3d')}
                      className="flex-1 min-h-[40px] sm:min-h-[44px] px-3.5 py-2 rounded-lg bg-[#dce4f2] dark:bg-[#263149] hover:bg-[#c7d2e8] dark:hover:bg-[#2f343b] border-[0.5px] border-[#b7c3d9] dark:border-[#40506d] text-[#182139] dark:text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Open 3D View
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Full Insert Studio workspace on tablet & desktop (>= 768×540) */
              <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
              <CompartmentDesignView
                params={params}
                drawerCount={params.style === 'drawer' ? drawerCount : 1}
                activeDrawerIndex={clampedDrawerIndex}
                drawerModes={drawerModes}
                onSelectDrawerIndex={(idx) => {
                  setActiveDrawerIndex(idx);
                  setCompartmentSelection(null);
                }}
                onCopyDrawerToAll={handleCopyDrawerToAll}
                mode={compartmentMode}
                onChangeMode={setCompartmentMode}
                paperBodies={paperBodies}
                activePaperBodyId={activePaperBody.id}
                onSelectPaperBody={(id) => {
                  setActivePaperBodyId(id);
                  setCompartmentSelection(null);
                }}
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
                subContainers={subContainers}
                onChangeSubContainers={setSubContainers}
                paperTrays={paperTrays}
                onChangePaperTrays={setPaperTrays}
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
                  setExportPreset('print');
                  setExportOpen(true);
                }}
              />
            </div>
            )}
          </div>
        )}

        {!isHomeActive && activeView === 'assembly3d' && (
          <div
            className={`flex-1 min-h-0 px-4 sm:px-6 flex flex-col overflow-hidden transition-[padding] duration-200 ${
              settings.navCapsulePosition === 'left-rail' ||
              settings.navCapsulePosition === 'right-rail'
                ? 'pb-3'
                : 'pb-[5.25rem]'
            }`}
          >
            <Assembly3DView
              params={params}
              simProgress={simProgress}
              onChangeSimProgress={setSimProgress}
              onExport3D={() => {
                setExportPreset('3d');
                setExportOpen(true);
              }}
              wrapDesigns={wrapDesigns}
              onOpenWrapStudio={() => setActiveView('wrap')}
              onChangeSurfaceFinish={(finish: PaperFinish) => {
                const targets = getAvailableWrapTargets(params.style);
                setWrapDesigns((prev) => {
                  const next = { ...prev };
                  for (const t of targets) {
                    const existing = next[t.id];
                    if (existing) {
                      next[t.id] = { ...existing, paperFinish: finish };
                    }
                  }
                  return next;
                });
              }}
              compartmentMode={compartmentMode}
              paperBodies={paperBodies}
              paperMesh={paperMesh}
              foamState={foamState}
              drawerCompartments={visibleDrawerCompartments}
              importedMeshes={importedMeshes}
              importedMeshObjectsRef={importedMeshObjectsRef}
              subContainers={subContainers}
              paperTrays={paperTrays}
            />
          </div>
        )}

        {!isHomeActive && activeView === 'spec' && (
          <div className="flex-1 min-h-0 px-4 sm:px-6 pb-3 flex flex-col overflow-hidden">
            <SpecSheetView
              dieline={dieline}
              params={params}
              onDeleteProject={activeProjectId ? () => handleDeleteProject(activeProjectId) : undefined}
            />
          </div>
        )}

        {!isHomeActive && activeView === 'presets' && (
          <div className="flex-1 min-h-0 px-4 sm:px-6 pb-3 flex flex-col overflow-hidden">
            <PresetsView
              currentParams={params}
              customPresets={customPresets}
              builtinPresets={BUILTIN_PRESETS}
              onLoadPreset={handleLoadPreset}
              onSavePreset={(name, description) =>
                setCustomPresets((prev) => [
                  {
                    id: `custom-${Date.now()}`,
                    name,
                    description,
                    createdAt: new Date().toISOString().slice(0, 10),
                    params: { ...params, partName: name },
                  },
                  ...prev,
                ])
              }
              onDeletePreset={(id) => setCustomPresets((prev) => prev.filter((p) => p.id !== id))}
            />
          </div>
        )}

        {!isHomeActive && (
          <BottomWorkspaceMenu
            activeView={activeView}
            position={settings.navCapsulePosition}
            onSelectView={(view) => {
              setActiveStage(null);
              setActiveView(view);
            }}
          />
        )}
      </main>

      {/* Command Surface (⌘K) with Live Preview Diff & Clarifying Question */}
      {!isHomeActive && (
        <CommandSurface
          isOpen={commandOpen}
          isInterpreting={isInterpreting}
          proposal={pendingProposal}
          clarification={clarification}
          error={agentError}
          canUndo={paramUndoStack.length > 0}
          onClose={() => {
            setCommandOpen(false);
            setAgentError(null);
          }}
          onSubmit={(p) => handleSubmitIntent(p, false)}
          onApplyProposal={handleApplyProposal}
          onCancelProposal={handleCancelProposal}
          onAnswerClarification={handleAnswerClarification}
          onQuickAction={handleQuickAction}
        />
      )}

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

      <ExportDrawer
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        dieline={dieline}
        params={params}
        initialPreset={exportPreset}
        currentSimProgress={simProgress}
        wrapDesigns={wrapDesigns}
        compartmentDieline={activeCompartmentDieline}
        compartmentSheets={compartmentExportSheets}
        compartmentLabel={
          compartmentMode === 'paper'
            ? paperBodies.length > 1
              ? `${drawerPrefix}Paper Inserts (${paperBodies.length})`
              : `${drawerPrefix}Paper Insert`
            : `${drawerPrefix}Foam Insert`
        }
        initialTarget={activeView === 'compartment' ? 'compartment' : 'box'}
        compartmentMode={compartmentMode}
        paperBodies={paperBodies}
        paperMesh={paperMesh}
        foamState={foamState}
        drawerCompartments={visibleDrawerCompartments}
      />

      {/* Confirm Delete Project Dialog */}
      {pendingDeleteProjectId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182139]/40 dark:bg-black/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm project deletion"
          onClick={() => setPendingDeleteProjectId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-[#cbd4e5] dark:border-[#303d56] bg-[#f5f7fc] dark:bg-[#192136] p-5 shadow-2xl space-y-4"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#182139] dark:text-white">
                Delete project?
              </h3>
              <p className="text-xs text-[#43516a] dark:text-[#e8eef9] leading-relaxed">
                This removes the project and its local workspace history. Exported files on disk are unaffected.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteProjectId(null)}
                className="px-3 py-1.5 rounded-lg border border-[#cbd4e5] dark:border-[#303d56] bg-[#e9eef7] dark:bg-[#202a40] text-xs font-medium text-[#182139] dark:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDeleteProjectId;
                  setPendingDeleteProjectId(null);
                  performDeleteProject(id);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold cursor-pointer"
              >
                Delete project
              </button>
            </div>
          </div>
        </div>
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onNotify={showToast}
      />

      {/* Quiet One-Tap Undo Toast */}
      {undoBanner && paramUndoStack.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-[#182139] dark:bg-[#22262c] border border-transparent dark:border-[#40506d] text-white text-xs shadow-xl animate-fade-up ${
            settings.navCapsulePosition === 'left-rail' || settings.navCapsulePosition === 'right-rail'
              ? 'bottom-5'
              : 'bottom-24'
          } ${
            settings.handedness === 'left' || settings.navCapsulePosition === 'bottom-right'
              ? settings.navCapsulePosition === 'left-rail'
                ? 'left-[6.25rem]'
                : 'left-4'
              : settings.handedness === 'right' || settings.navCapsulePosition === 'bottom-left'
                ? settings.navCapsulePosition === 'right-rail'
                  ? 'right-[6.25rem]'
                  : 'right-4'
                : 'left-1/2 -translate-x-1/2'
          }`}
        >
          <span>{undoBanner}</span>
          <button
            type="button"
            onClick={handleUndoParams}
            className="inline-flex items-center gap-1 font-semibold text-[#c6d2ef] dark:text-[#a5b5ff] hover:text-white transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            Undo
          </button>
        </div>
      )}

      {toastMessage && !undoBanner && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#182139] dark:bg-[#22262c] border border-transparent dark:border-[#40506d] text-white text-xs font-medium shadow-lg ${
            settings.navCapsulePosition === 'left-rail' || settings.navCapsulePosition === 'right-rail'
              ? 'bottom-5'
              : 'bottom-24'
          } ${
            settings.handedness === 'left' || settings.navCapsulePosition === 'bottom-right'
              ? settings.navCapsulePosition === 'left-rail'
                ? 'left-[6.25rem]'
                : 'left-4'
              : settings.navCapsulePosition === 'right-rail'
                ? 'right-[6.25rem]'
                : 'right-4'
          }`}
        >
          <Check className="w-3.5 h-3.5 text-[#86efac]" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <AdaptiveCursor enabled={settings.adaptiveCursor} />
    </div>
  );
}
