import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import {
  AlertTriangle,
  BetweenHorizontalStart,
  Box as BoxIcon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleDot,
  Copy,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Grid2x2,
  Grid3X3,
  GripHorizontal,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  MousePointer,
  Move,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Spline,
  Square,
  Sun,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  isLightHexColor,
  loadInitialStudioSettings,
  saveStudioSettings,
  STUDIO_PRESETS,
  StudioPresetId,
  StudioSceneControls,
  StudioSceneSettings,
} from './StudioSceneControls';
import { createStudioSoftboxEnvironment } from '../engine/paperMaterials';
import {
  loadPreferredCameraProjection,
  savePreferredCameraProjection,
} from '../utils/cameraPrefs';
import {
  createDepthMappedFloor,
  createSceneBackgroundGradientTexture,
  DepthFloorHandle,
  updateSceneBackgroundGradientTexture,
} from '../utils/studioFloorShader';
import {
  BoxParams,
  CompartmentHistorySnapshot,
  CompartmentMeshState,
  CompartmentMode,
  CompartmentSelectionSnapshot,
  CompartmentTool,
  CompartmentUnfoldResult,
  CreaseMethod,
  FoamArrayModifier,
  FoamCutout,
  FoamDesignState,
  GeneratedDieline,
  ImportedMeshMeta,
  MeshPolygonCutout,
  PaperCompartmentBody,
  PaperEdgeSlot,
  PaperRectCutout,
  PaperTrayConfig,
  SubContainerConfig,
} from '../types/dieline';
import { buildPaperTrayGroup3D, buildSubContainerGroup3D } from '../engine/insertAddons3d';
import { createTrayFromRectCutout } from '../engine/insertAddonsEngine';
import { InsertAddonsPanels } from './InsertAddonsPanels';
import {
  addCircleCutout,
  addCornerRelief,
  addEdgeSlot,
  addPaperRectCutout,
  applyChasmCut,
  applyMultiLoopCut,
  applyValleyGrid,
  buildOrthonormalFrameFromNormal,
  buildRoundedRectLoop2D,
  cloneCompartmentState,
  clonePaperBody,
  COMPARTMENT_BODY_PALETTE,
  computeChasmPreviewData,
  computeFaceBasis3D,
  computeLoopCutPreviewSegments,
  computePaperSeamSpec,
  computeVertexFilletPreview,
  computeWedgeEdgeFilletPreview,
  convertRectCutoutToEditableHole,
  CornerFilletMode,
  createInitialCompartmentMesh,
  CutoutProjectionFrameInput,
  deleteEdgesBatch,
  deleteFacesBatch,
  extrudeEdgesBatch,
  extrudeFacesBatch,
  filletOrChamferSelection,
  filletOrChamferVertex,
  filletOrChamferWedgeEdge,
  getActualDeckY,
  getCavityInteriorBounds,
  getFaceCutoutsInLocal2D,
  getLoopCutTargetFaceIds,
  getPaperCutoutProjectionFrame,
  getSelectionCentroid,
  getSelectionVertexIds,
  getSmallestEnclosingLoopIndex2D,
  imprintEditableRectHole,
  isEdgeCoplanar,
  LoopCutAxis,
  LoopCutScope,
  moveSelectionVertices,
  removeCircleCutout,
  removeCornerRelief,
  removeEdgeSlot,
  removeMeshPolygonCutout,
  removePaperRectCutout,
  repeatEdgesArray,
  resolveEdgeSlotGeometry3D,
  resolveSlotThicknessMm,
  resolveUncutLoops,
  scaleSelectionVertices,
  setCompartmentConfirmed,
  setDeckElevation,
  setPaperThicknessSettings,
  symmetrizeCompartmentMesh,
  SymmetrizeDirection,
  toggleCutEdge,
  toggleCutEdgesBatch,
  updateCircleCutout,
  updateCornerRelief,
  updateEdgeSlot,
  updatePaperRectCutout,
  upsertMeshPolygonCutout,
} from '../engine/compartmentMeshEngine';
import {
  buildSolidifiedFaceGeometry,
  clipEdgeIntervalsOutsideCutouts3D,
  computeSheetSolidifyOffsets,
} from '../engine/compartmentSolidify';
import {
  AxisViewDirection,
  CameraOrientationGizmo,
  CameraOrientationGizmoHandle,
} from './CameraOrientationGizmo';
import {
  AaMode,
  AaPipelineController,
  createAaPipeline,
} from '../utils/threeAaComposer';
import {
  getMinFrameIntervalMs,
  useAppSettings,
  VSyncMode,
} from '../utils/appSettings';
import {
  bakeFoamCutoutArray,
  buildCircleContour,
  buildFoamBooleanTiers,
  buildRoundedRectContour,
  expandFoamCutoutInstances,
  extractExactPlaneIntersectionContours,
  extractMeshSdfCutouts,
  extractSdfContoursFromTriangles,
  getFoamCutoutBaseSize,
  symmetrizeFoamCutouts,
} from '../engine/foamBooleanEngine';
import { CollapsiblePanel, PinnableDropdown } from './ui/CollapsiblePanel';

interface CompartmentDesignViewProps {
  params: BoxParams;
  drawerCount?: number;
  activeDrawerIndex?: number;
  drawerModes?: CompartmentMode[];
  onSelectDrawerIndex?: (index: number) => void;
  onCopyDrawerToAll?: (sourceIndex: number) => void;
  mode: CompartmentMode;
  onChangeMode: (mode: CompartmentMode) => void;
  paperBodies: PaperCompartmentBody[];
  activePaperBodyId: string;
  onSelectPaperBody: (id: string) => void;
  onAddPaperBody: () => void;
  onDuplicatePaperBody: (id: string) => void;
  onUpdatePaperBodyMeta: (
    id: string,
    patch: Partial<Pick<PaperCompartmentBody, 'name' | 'colorHex' | 'visible'>>,
    recordHistory?: boolean
  ) => void;
  onDeletePaperBody: (id: string) => void;
  paperMesh: CompartmentMeshState;
  onChangePaperMesh: (next: CompartmentMeshState) => void;
  foamState: FoamDesignState;
  onChangeFoamState: (next: FoamDesignState) => void;
  importedMeshes: ImportedMeshMeta[];
  onChangeImportedMeshes: (next: ImportedMeshMeta[]) => void;
  importedMeshObjectsRef: React.MutableRefObject<Map<string, THREE.Group>>;
  subContainers?: SubContainerConfig[];
  onChangeSubContainers?: (next: SubContainerConfig[]) => void;
  paperTrays?: PaperTrayConfig[];
  onChangePaperTrays?: (next: PaperTrayConfig[]) => void;
  selection: CompartmentSelectionSnapshot;
  onChangeSelection: (next: CompartmentSelectionSnapshot, recordHistory?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  onPushHistory: (baseSnapshot?: CompartmentHistorySnapshot) => void;
  onUndo: () => void;
  onRedo: () => void;
  unfoldResult: CompartmentUnfoldResult;
  paperBodyUnfolds: Array<{ body: PaperCompartmentBody; unfold: CompartmentUnfoldResult }>;
  combinedSeparatedDieline: GeneratedDieline;
  foamDieline: GeneratedDieline;
  onExportCompartment: () => void;
}

type Selection = CompartmentSelectionSnapshot;

interface ContextMenuState {
  x: number;
  y: number;
  kind: 'face' | 'edge';
  ids: string[];
  showExtrude?: boolean;
}

interface LoadedMeshRecord {
  meta: ImportedMeshMeta;
  group: THREE.Group;
}

type SnapKind = 'vertex' | 'midpoint' | 'quarter' | 'three-quarter' | 'face-center' | 'grid';

interface SnapTargetsState {
  grid: boolean;
  vertex: boolean;
  midpoint: boolean;
  quarter: boolean;
  faceCenter: boolean;
}

interface SnapCandidate {
  point: THREE.Vector3;
  kind: SnapKind;
  label: string;
}

const SYMMETRIZE_DIRECTIONS: Array<{
  id: SymmetrizeDirection;
  label: string;
  desc: string;
}> = [
  { id: '+x-to--x', label: '+X → -X', desc: 'Keep Right (+X), clip at X=0 & mirror to Left (-X)' },
  { id: '-x-to-+x', label: '-X → +X', desc: 'Keep Left (-X), clip at X=0 & mirror to Right (+X)' },
  { id: '+z-to--z', label: '+Z → -Z', desc: 'Keep Front (+Z), clip at Z=0 & mirror to Back (-Z)' },
  { id: '-z-to-+z', label: '-Z → +Z', desc: 'Keep Back (-Z), clip at Z=0 & mirror to Front (+Z)' },
];

const PAPER_TOOLS: Array<{
  id: CompartmentTool;
  label: string;
  shortHint: string;
}> = [
  { id: 'select', label: 'Select', shortHint: 'Click face/edge/hole (Shift+Click for multi-select), right-click for menu' },
  { id: 'loop-cut', label: 'Loop Cut (Auto)', shortHint: 'Hover edge to preview complementary cut, left-click confirms' },
  { id: 'move', label: 'Move 3D', shortHint: 'Select one or more faces/edges (Shift+Click) & drag gizmo' },
  { id: 'scale', label: 'Scale 3D', shortHint: 'Select face/edge (Shift+Click) & drag scale gizmo or enter XYZ factors' },
  { id: 'extrude-face', label: 'Extrude Face', shortHint: 'Select one or more faces (Shift+Click) to push/pull unified pocket' },
  { id: 'extrude-edge', label: 'Extrude Edge', shortHint: 'Select one or more edges (Shift+Click) to pull skirt/flange' },
  { id: 'cut-edge', label: 'Cut Here', shortHint: 'Click interior edge to toggle CUT seam (or multi-select & batch)' },
  { id: 'circle-cut', label: 'Circle Cut (Proj)', shortHint: 'Click any face or fold crease edge to project circular cut across faces' },
  { id: 'rect-cut', label: 'Rect Cut (Hole)', shortHint: 'Click any face to imprint editable rectangular hole edges (extrudable, movable, scalable) or project across fold edges' },
  { id: 'corner-relief', label: 'Corner Relief', shortHint: 'Click any corner vertex to punch a circular relief notch for cleaner folding' },
  { id: 'slot-cut', label: 'Create Slot', shortHint: 'Step 1: Click target edge · Step 2: Associate slot width to native or another body caliper' },
  { id: 'chasm', label: 'Chasm / Grid', shortHint: 'Click flat facet to carve 3-edge V-valley or X/Z valley grid with circular crossings' },
  { id: 'corner-fillet', label: 'Round / Chamfer', shortHint: 'Click any corner or folded edge to round/chamfer · Shift+Click edges to multi-select and batch apply' },
  { id: 'symmetrize', label: 'Symmetrize', shortHint: 'Hover & click a highlighted +/- X or Z axis to clip, mirror & weld mesh' },
];

export function CompartmentDesignView({
  params,
  drawerCount = 1,
  activeDrawerIndex = 0,
  drawerModes,
  onSelectDrawerIndex,
  onCopyDrawerToAll,
  mode,
  onChangeMode,
  paperBodies,
  activePaperBodyId,
  onSelectPaperBody,
  onAddPaperBody,
  onDuplicatePaperBody,
  onUpdatePaperBodyMeta,
  onDeletePaperBody,
  paperMesh,
  onChangePaperMesh,
  foamState,
  onChangeFoamState,
  importedMeshes,
  onChangeImportedMeshes,
  importedMeshObjectsRef,
  subContainers = [],
  onChangeSubContainers,
  paperTrays = [],
  onChangePaperTrays,
  selection,
  onChangeSelection,
  canUndo,
  canRedo,
  onPushHistory,
  onUndo,
  onRedo,
  unfoldResult,
  paperBodyUnfolds,
  combinedSeparatedDieline,
  foamDieline,
  onExportCompartment,
}: CompartmentDesignViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<CompartmentTool>('select');
  const selectionRef = useRef<Selection>(selection);
  selectionRef.current = selection;
  const onChangeSelectionRef = useRef(onChangeSelection);
  onChangeSelectionRef.current = onChangeSelection;
  const setSelection = useCallback((next: Selection, recordHistory = false) => {
    selectionRef.current = next;
    onChangeSelectionRef.current(next, recordHistory);
  }, []);
  const [snapMm, setSnapMm] = useState<number>(1);
  const [snapTargets, setSnapTargets] = useState<SnapTargetsState>({
    grid: true,
    vertex: true,
    midpoint: true,
    quarter: true,
    faceCenter: true,
  });
  const [activeSnapLabel, setActiveSnapLabel] = useState<string>('');
  const [extrudeDepthMm, setExtrudeDepthMm] = useState<number>(-14);
  const [extrudeOpenBottom, setExtrudeOpenBottom] = useState<boolean>(false);
  const [edgeExtrudeDelta, setEdgeExtrudeDelta] = useState<{ x: number; y: number; z: number }>({
    x: 0,
    y: -paperMesh.deckHeight,
    z: 0,
  });
  const [circleDiameterMm, setCircleDiameterMm] = useState<number>(28);
  const [rectCutSize, setRectCutSize] = useState<{
    width: number;
    depth: number;
    cornerRadius: number;
  }>({ width: 28, depth: 18, cornerRadius: 0 });
  const [rectCutEditable, setRectCutEditable] = useState<boolean>(true);
  const [cornerReliefRadiusMm, setCornerReliefRadiusMm] = useState<number>(2.5);
  const [cutoutProjMode, setCutoutProjMode] = useState<'auto' | 'top' | 'camera'>('auto');
  const [slotDepthMm, setSlotDepthMm] = useState<number>(12);
  const [slotThicknessSourceBodyId, setSlotThicknessSourceBodyId] = useState<'self' | string>('self');
  const [pendingSlotDraft, setPendingSlotDraft] = useState<{
    edgeId: string;
    faceId: string;
    tAlongEdge: number;
    depthMm: number;
    thicknessSourceBodyId: 'self' | string;
  } | null>(null);
  const [chasmMode, setChasmMode] = useState<'single' | 'grid'>('single');
  const [chasmAxis, setChasmAxis] = useState<'auto' | 'x' | 'z'>('auto');
  const [chasmWidthMm, setChasmWidthMm] = useState<number>(8);
  const [chasmDepthMm, setChasmDepthMm] = useState<number>(10);
  const [chasmCircleRadiusMm, setChasmCircleRadiusMm] = useState<number>(6);
  const [chasmGridCountX, setChasmGridCountX] = useState<number>(1);
  const [chasmGridCountZ, setChasmGridCountZ] = useState<number>(1);
  const [filletMode, setFilletMode] = useState<CornerFilletMode>('fillet');
  const [filletRadiusMm, setFilletRadiusMm] = useState<number>(4);
  const [filletSegments, setFilletSegments] = useState<number>(6);
  const [studio, setStudio] = useState<StudioSceneSettings>(loadInitialStudioSettings);
  const studioRef = useRef<StudioSceneSettings>(studio);
  studioRef.current = studio;

  const updateStudio = useCallback((patch: Partial<StudioSceneSettings>) => {
    setStudio((prev) => {
      const next: StudioSceneSettings = {
        ...prev,
        ...patch,
        presetId: patch.presetId ?? 'custom',
      };
      saveStudioSettings(next);
      return next;
    });
  }, []);

  const applyStudioPreset = useCallback((id: StudioPresetId) => {
    const next = { ...STUDIO_PRESETS[id].settings };
    setStudio(next);
    saveStudioSettings(next);
  }, []);
  const [scaleFactors, setScaleFactors] = useState<{ x: number; y: number; z: number }>({
    x: 1,
    y: 1,
    z: 1,
  });
  const [openPaperRepeatIds, setOpenPaperRepeatIds] = useState<Record<string, boolean>>({});
  const [hoverInfo, setHoverInfo] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale'>('translate');
  const [showCavityGhost, setShowCavityGhost] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<'perspective' | 'orthographic'>(() =>
    loadPreferredCameraProjection()
  );
  const [cameraPresetState, setCameraPresetState] = useState<{
    active: 'iso' | '+y' | '-y' | '+z' | '-z' | '+x' | '-x';
    topDir: '+y' | '-y';
    frontDir: '+z' | '-z';
    sideDir: '+x' | '-x';
  }>({
    active: 'iso',
    topDir: '+y',
    frontDir: '+z',
    sideDir: '+x',
  });
  const [loopAxisOverride, setLoopAxisOverride] = useState<'auto' | LoopCutAxis>('auto');
  const [loopCutScope, setLoopCutScope] = useState<LoopCutScope>('loop');
  const [loopCutCount, setLoopCutCount] = useState<number>(1);
  const [loopCutMode, setLoopCutMode] = useState<'span' | 'offset'>('span');
  const [loopCutOffsetMm, setLoopCutOffsetMm] = useState<number>(15);
  const [loopCutOffsetScale, setLoopCutOffsetScale] = useState<number>(1.0);
  const [edgeArrayCfg, setEdgeArrayCfg] = useState<{
    countX: number;
    offsetX: number;
    countZ: number;
    offsetZ: number;
    offsetScale: number;
    centered: boolean;
  }>({
    countX: 3,
    offsetX: 20,
    countZ: 1,
    offsetZ: 20,
    offsetScale: 1.0,
    centered: false,
  });
  const [openFoamRepeatIds, setOpenFoamRepeatIds] = useState<Record<string, boolean>>({});
  const [meshBoolMode, setMeshBoolMode] = useState<'slice' | 'silhouette'>('slice');
  const [meshBoolTolMm, setMeshBoolTolMm] = useState<number>(0.8);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [multiSelectMode, setMultiSelectMode] = useState<boolean>(false);
  const [foamSdfDepthMode, setFoamSdfDepthMode] = useState<'auto' | 'custom'>('auto');
  const [foamSdfCutDepthMm, setFoamSdfCutDepthMm] = useState<number>(() =>
    Math.min(foamState.foamHeight, 16)
  );
  const [lockRefMeshes, setLockRefMeshes] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const { settings } = useAppSettings();
  const aaMode: AaMode = settings.antiAliasing;
  const [dielinePreviewScope, setDielinePreviewScope] = useState<'active' | 'all' | string>('active');
  const [floatingDielineOpen, setFloatingDielineOpen] = useState<boolean>(true);
  const [dielineInspectOpen, setDielineInspectOpen] = useState<boolean>(false);
  const [floatingDielinePos, setFloatingDielinePos] = useState<{ right: number; bottom: number }>({
    right: 12,
    bottom: 12,
  });
  const [isDraggingDieline, setIsDraggingDieline] = useState<boolean>(false);
  const viewportStageRef = useRef<HTMLDivElement | null>(null);
  const floatingDielineRef = useRef<HTMLDivElement | null>(null);
  const dielineDragRef = useRef<{
    startX: number;
    startY: number;
    startRight: number;
    startBottom: number;
  } | null>(null);

  const clampFloatingDielinePos = useCallback((right: number, bottom: number) => {
    const stage = viewportStageRef.current;
    const card = floatingDielineRef.current;
    if (!stage || !card) {
      return {
        right: Math.max(8, right),
        bottom: Math.max(8, bottom),
      };
    }
    const maxRight = Math.max(8, stage.clientWidth - card.offsetWidth - 8);
    const maxBottom = Math.max(8, stage.clientHeight - card.offsetHeight - 8);
    return {
      right: Math.min(maxRight, Math.max(8, right)),
      bottom: Math.min(maxBottom, Math.max(8, bottom)),
    };
  }, []);

  useEffect(() => {
    const stage = viewportStageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => {
      setFloatingDielinePos((prev) => {
        const next = clampFloatingDielinePos(prev.right, prev.bottom);
        return next.right === prev.right && next.bottom === prev.bottom ? prev : next;
      });
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, [clampFloatingDielinePos]);

  useEffect(() => {
    if (!floatingDielineOpen) return;
    setFloatingDielinePos((prev) => {
      const next = clampFloatingDielinePos(prev.right, prev.bottom);
      return next.right === prev.right && next.bottom === prev.bottom ? prev : next;
    });
  }, [floatingDielineOpen, clampFloatingDielinePos]);

  const activeBody = useMemo(
    () => paperBodies.find((b) => b.id === activePaperBodyId) ?? paperBodies[0],
    [paperBodies, activePaperBodyId]
  );
  const isConfirmed = Boolean(paperMesh.isConfirmed);

  useEffect(() => {
    setContextMenu(null);
    setPendingSlotDraft(null);
  }, [activePaperBodyId]);

  useEffect(() => {
    if (tool !== 'slot-cut' || isConfirmed) {
      setPendingSlotDraft(null);
    }
  }, [tool, isConfirmed]);

  const cavity = useMemo(() => getCavityInteriorBounds(params), [params]);
  const unitFactor = params.unit === 'in' ? 1 / 25.4 : 1;
  const unitLabel = params.unit;
  const fmtUnit = (mm: number) => `${(mm * unitFactor).toFixed(params.unit === 'in' ? 2 : 1)} ${unitLabel}`;

  // Unified Undo/Redo commit helpers across Paper, Foam, and Imported Meshes
  const commitPaperMesh = useCallback(
    (next: CompartmentMeshState) => {
      onPushHistory();
      onChangePaperMesh(next);
    },
    [onPushHistory, onChangePaperMesh]
  );

  const commitFoamState = useCallback(
    (next: FoamDesignState) => {
      onPushHistory();
      onChangeFoamState(next);
    },
    [onPushHistory, onChangeFoamState]
  );

  const commitImportedMeshes = useCallback(
    (next: ImportedMeshMeta[]) => {
      onPushHistory();
      onChangeImportedMeshes(next);
    },
    [onPushHistory, onChangeImportedMeshes]
  );

  const sliderDragArmedRef = useRef(false);
  const armContinuousHistory = () => {
    if (!sliderDragArmedRef.current) {
      sliderDragArmedRef.current = true;
      onPushHistory();
    }
  };
  const disarmContinuousHistory = () => {
    sliderDragArmedRef.current = false;
  };

  // Live mutable refs for Three.js pointer event handlers without recreating WebGL scene
  const toolRef = useRef(tool);
  const modeRef = useRef(mode);
  const paperMeshRef = useRef(paperMesh);
  const foamStateRef = useRef(foamState);
  const snapMmRef = useRef(snapMm);
  const snapTargetsRef = useRef(snapTargets);
  const lastSnapLabelRef = useRef<string>('');
  const hoveredSymDirRef = useRef<SymmetrizeDirection | null>(null);
  const circleDiameterRef = useRef(circleDiameterMm);
  const rectCutSizeRef = useRef(rectCutSize);
  const rectCutEditableRef = useRef(rectCutEditable);
  const cornerReliefRadiusRef = useRef(cornerReliefRadiusMm);
  const cutoutProjModeRef = useRef(cutoutProjMode);
  const slotDepthMmRef = useRef(slotDepthMm);
  const slotThicknessSourceBodyIdRef = useRef(slotThicknessSourceBodyId);
  const chasmModeRef = useRef(chasmMode);
  const chasmAxisRef = useRef(chasmAxis);
  const chasmWidthMmRef = useRef(chasmWidthMm);
  const chasmDepthMmRef = useRef(chasmDepthMm);
  const chasmCircleRadiusMmRef = useRef(chasmCircleRadiusMm);
  const chasmGridCountXRef = useRef(chasmGridCountX);
  const chasmGridCountZRef = useRef(chasmGridCountZ);
  const filletModeRef = useRef(filletMode);
  const filletRadiusMmRef = useRef(filletRadiusMm);
  const filletSegmentsRef = useRef(filletSegments);
  const cavityRef = useRef(cavity);
  const gizmoModeRef = useRef(gizmoMode);
  const loopAxisOverrideRef = useRef(loopAxisOverride);
  const loopCutScopeRef = useRef(loopCutScope);
  const loopCutCountRef = useRef(loopCutCount);
  const loopCutModeRef = useRef(loopCutMode);
  const loopCutOffsetMmRef = useRef(loopCutOffsetMm);
  const loopCutOffsetScaleRef = useRef(loopCutOffsetScale);
  const cameraModeRef = useRef(cameraMode);
  const multiSelectModeRef = useRef(multiSelectMode);
  const lockRefMeshesRef = useRef(lockRefMeshes);
  const aaModeRef = useRef<AaMode>(aaMode);
  const vsyncModeRef = useRef<VSyncMode>(settings.vsyncMode);
  vsyncModeRef.current = settings.vsyncMode;
  const pixelRatioCapRef = useRef<number>(settings.pixelRatioCap);
  pixelRatioCapRef.current = settings.pixelRatioCap;
  const shadowsEnabledRef = useRef<boolean>(settings.shadowsEnabled);
  shadowsEnabledRef.current = settings.shadowsEnabled;
  const keyboardShortcutsRef = useRef<boolean>(settings.keyboardShortcuts);
  keyboardShortcutsRef.current = settings.keyboardShortcuts;
  const boardThicknessRef = useRef<number>(params.boardThickness);
  const gizmoRef = useRef<CameraOrientationGizmoHandle | null>(null);
  const didTransformDragRef = useRef(false);
  const lastLoopPreviewRef = useRef<{
    axis: LoopCutAxis;
    coord: number;
    coords: number[];
    edgeId?: string;
    faceId?: string;
  } | null>(null);
  const lastHoverInfoRef = useRef<string>('');
  const lastHoverSigRef = useRef<string>('');
  const liveSliceUpdateRef = useRef<(() => void) | null>(null);
  const removeImportedMeshRef = useRef<(id: string) => void>(() => {});
  const localTriCacheRef = useRef<
    WeakMap<
      THREE.BufferGeometry,
      {
        version: number;
        localTris: Float32Array;
        minX: number;
        minY: number;
        minZ: number;
        maxX: number;
        maxY: number;
        maxZ: number;
      }
    >
  >(new WeakMap());

  const setHoverInfoSafe = (msg: string) => {
    if (lastHoverInfoRef.current !== msg) {
      lastHoverInfoRef.current = msg;
      setHoverInfo(msg);
    }
  };

  const setActiveSnapLabelSafe = (label: string) => {
    if (lastSnapLabelRef.current !== label) {
      lastSnapLabelRef.current = label;
      setActiveSnapLabel(label);
    }
  };

  toolRef.current = tool;
  modeRef.current = mode;
  selectionRef.current = selection;
  paperMeshRef.current = paperMesh;
  foamStateRef.current = foamState;
  snapMmRef.current = snapMm;
  snapTargetsRef.current = snapTargets;
  circleDiameterRef.current = circleDiameterMm;
  rectCutSizeRef.current = rectCutSize;
  rectCutEditableRef.current = rectCutEditable;
  cornerReliefRadiusRef.current = cornerReliefRadiusMm;
  cutoutProjModeRef.current = cutoutProjMode;
  slotDepthMmRef.current = slotDepthMm;
  slotThicknessSourceBodyIdRef.current = slotThicknessSourceBodyId;
  chasmModeRef.current = chasmMode;
  chasmAxisRef.current = chasmAxis;
  chasmWidthMmRef.current = chasmWidthMm;
  chasmDepthMmRef.current = chasmDepthMm;
  chasmCircleRadiusMmRef.current = chasmCircleRadiusMm;
  chasmGridCountXRef.current = chasmGridCountX;
  chasmGridCountZRef.current = chasmGridCountZ;
  filletModeRef.current = filletMode;
  filletRadiusMmRef.current = filletRadiusMm;
  filletSegmentsRef.current = filletSegments;
  cavityRef.current = cavity;
  gizmoModeRef.current = gizmoMode;
  loopAxisOverrideRef.current = loopAxisOverride;
  loopCutScopeRef.current = loopCutScope;
  loopCutCountRef.current = loopCutCount;
  loopCutModeRef.current = loopCutMode;
  loopCutOffsetMmRef.current = loopCutOffsetMm;
  loopCutOffsetScaleRef.current = loopCutOffsetScale;
  cameraModeRef.current = cameraMode;
  multiSelectModeRef.current = multiSelectMode;
  lockRefMeshesRef.current = lockRefMeshes;
  aaModeRef.current = aaMode;
  boardThicknessRef.current = params.boardThickness;

  const paperBodiesRef = useRef(paperBodies);
  paperBodiesRef.current = paperBodies;
  const activePaperBodyIdRef = useRef(activePaperBodyId);
  activePaperBodyIdRef.current = activePaperBodyId;
  const onSelectPaperBodyRef = useRef(onSelectPaperBody);
  onSelectPaperBodyRef.current = onSelectPaperBody;

  const importedMeshesRef = useRef(importedMeshes);
  importedMeshesRef.current = importedMeshes;
  const onChangeImportedMeshesRef = useRef(onChangeImportedMeshes);
  onChangeImportedMeshesRef.current = onChangeImportedMeshes;
  const subContainersRef = useRef(subContainers);
  subContainersRef.current = subContainers;
  const onChangeSubContainersRef = useRef(onChangeSubContainers);
  onChangeSubContainersRef.current = onChangeSubContainers;
  const subContainerStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    id: string;
    startL: number;
    startW: number;
    startH: number;
  } | null>(null);
  const onPushHistoryRef = useRef(onPushHistory);
  onPushHistoryRef.current = onPushHistory;
  const onUndoRef = useRef(onUndo);
  onUndoRef.current = onUndo;
  const onRedoRef = useRef(onRedo);
  onRedoRef.current = onRedo;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    perspCamera: THREE.PerspectiveCamera;
    orthoCamera: THREE.OrthographicCamera;
    activeCamera: THREE.Camera;
    renderer: THREE.WebGLRenderer;
    aaPipeline: AaPipelineController;
    orbit: OrbitControls;
    transform: TransformControls;
    hemi: THREE.HemisphereLight;
    ambient: THREE.AmbientLight;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    grid: THREE.GridHelper;
    depthFloor: DepthFloorHandle;
    bgGradientTex: THREE.DataTexture;
    isSoftwareGl: boolean;
    boxGroup: THREE.Group;
    paperGroup: THREE.Group;
    foamGroup: THREE.Group;
    importedGroup: THREE.Group;
    addonsGroup: THREE.Group;
    previewGroup: THREE.Group;
    slicePreviewGroup: THREE.Group;
    extrudeGizmoGroup: THREE.Group;
    snapMarkerGroup: THREE.Group;
    movePivot: THREE.Object3D;
    circlePivot: THREE.Object3D;
    extrudeTipPivot: THREE.Object3D;
    loadedMeshes: Map<string, LoadedMeshRecord>;
    inactiveBodyMaterials: THREE.Material[];
    paperMaterials: {
      faceDefault: THREE.MeshStandardMaterial;
      faceSelected: THREE.MeshStandardMaterial;
      edgeCut: THREE.LineBasicMaterial;
      edgeCrease: THREE.LineDashedMaterial;
      edgeCoplanar: THREE.LineBasicMaterial;
      edgeUncutLoop: THREE.LineBasicMaterial;
      edgeSelected: THREE.LineBasicMaterial;
      circleDefault: THREE.MeshStandardMaterial;
      circleSelected: THREE.MeshStandardMaterial;
    };
    requestRender: () => void;
    invalidateShadows: () => void;
    disposeGroup: (g: THREE.Group) => void;
  } | null>(null);

  const commitPaperMeshRef = useRef(commitPaperMesh);
  commitPaperMeshRef.current = commitPaperMesh;
  const onChangePaperMeshRef = useRef(onChangePaperMesh);
  onChangePaperMeshRef.current = onChangePaperMesh;
  const onChangeFoamStateRef = useRef(onChangeFoamState);
  onChangeFoamStateRef.current = onChangeFoamState;

  // Keep movePivot, circlePivot & mesh snapshots synced during TransformControls dragging
  const moveStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    baseMesh: CompartmentMeshState;
    vertexIds: string[];
    startPos: THREE.Vector3;
  } | null>(null);
  const scaleStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    baseMesh: CompartmentMeshState;
    vertexIds: string[];
    pivot: THREE.Vector3;
  } | null>(null);
  const circleStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    baseMesh: CompartmentMeshState;
    cutoutId: string;
    kind: 'circle' | 'rect';
    startPivotPos: THREE.Vector3;
    startCenter: [number, number, number];
  } | null>(null);
  const ctrlPressedRef = useRef<boolean>(false);
  const foamCutoutStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    baseFoamState: FoamDesignState;
    items: Array<{
      cutoutId: string;
      startCenter: [number, number];
      startCutDepth: number;
      startContours?: Array<Array<[number, number]>>;
    }>;
    startPivotPos: THREE.Vector3;
    startAvgCenter: [number, number];
    startAvgDepth: number;
  } | null>(null);
  const meshStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    meshId: string;
    startUniformScale: number;
  } | null>(null);
  const extrudeDragRef = useRef<{
    kind: 'face' | 'edge';
    origin: THREE.Vector3;
  } | null>(null);
  const extrudeDepthRef = useRef(extrudeDepthMm);
  extrudeDepthRef.current = extrudeDepthMm;
  const edgeExtrudeDeltaRef = useRef(edgeExtrudeDelta);
  edgeExtrudeDeltaRef.current = edgeExtrudeDelta;
  const contextMenuRef = useRef(contextMenu);
  contextMenuRef.current = contextMenu;

  useEffect(() => {
    const syncCtrlMod = (e: KeyboardEvent | MouseEvent) => {
      ctrlPressedRef.current = e.ctrlKey || e.metaKey;
    };
    const onWindowBlur = () => {
      ctrlPressedRef.current = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      syncCtrlMod(e);
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (!inInput && keyboardShortcutsRef.current && (e.ctrlKey || e.metaKey)) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          onUndoRef.current();
          return;
        }
        if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          onRedoRef.current();
          return;
        }
      }

      if (!inInput && keyboardShortcutsRef.current && (e.key === 'Delete' || e.key === 'Backspace')) {
        const curSel = selectionRef.current;
        if (!curSel) return;
        e.preventDefault();
        if (curSel.kind === 'mesh') {
          removeImportedMeshRef.current(curSel.id);
          return;
        }
        if (modeRef.current !== 'paper' || paperMeshRef.current.isConfirmed) return;
        if (curSel.kind === 'edge') {
          const next = deleteEdgesBatch(paperMeshRef.current, curSel.ids);
          if (next !== paperMeshRef.current) {
            commitPaperMeshRef.current(next);
            setSelection(null);
            setContextMenu(null);
          }
          return;
        }
        if (curSel.kind === 'face') {
          if (Object.keys(paperMeshRef.current.faces).length > 1) {
            const next = deleteFacesBatch(paperMeshRef.current, curSel.ids);
            if (next !== paperMeshRef.current) {
              commitPaperMeshRef.current(next);
              setSelection(null);
              setContextMenu(null);
            }
          }
          return;
        }
        if (curSel.kind === 'circle') {
          commitPaperMeshRef.current(removeCircleCutout(paperMeshRef.current, curSel.id));
          setSelection(null);
          return;
        }
        if (curSel.kind === 'rect') {
          commitPaperMeshRef.current(removePaperRectCutout(paperMeshRef.current, curSel.id));
          setSelection(null);
          return;
        }
        if (curSel.kind === 'slot') {
          commitPaperMeshRef.current(removeEdgeSlot(paperMeshRef.current, curSel.id));
          setSelection(null);
          return;
        }
      }

      if (!inInput && keyboardShortcutsRef.current && modeRef.current === 'paper' && toolRef.current === 'loop-cut') {
        if (e.key === '[' || e.key === '-') {
          e.preventDefault();
          setLoopCutCount((n) => Math.max(1, n - 1));
          lastHoverSigRef.current = '';
          return;
        }
        if (e.key === ']' || e.key === '=' || e.key === '+') {
          e.preventDefault();
          setLoopCutCount((n) => Math.min(24, n + 1));
          lastHoverSigRef.current = '';
          return;
        }
      }

      if (e.key === 'Escape') {
        if (contextMenuRef.current) {
          setContextMenu(null);
        } else {
          setSelection(null, true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', syncCtrlMod);
    window.addEventListener('pointermove', syncCtrlMod, { passive: true });
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', syncCtrlMod);
      window.removeEventListener('pointermove', syncCtrlMod);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  /* ======================================================================== */
  /* Initialize Three.js Scene Once                                           */
  /* ======================================================================== */
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initStudio = studioRef.current;
    const scene = new THREE.Scene();
    const bgGradientTex = createSceneBackgroundGradientTexture(
      initStudio.bgColor,
      initStudio.bgColor2
    );
    scene.background = bgGradientTex;
    if (initStudio.fogEnabled) {
      scene.fog = new THREE.Fog(initStudio.bgColor2, 620, 1450);
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;
    const aspect = width / height;

    const perspCamera = new THREE.PerspectiveCamera(42, aspect, 0.5, 4000);
    const camSpan = Math.max(cavityRef.current.cavityL, cavityRef.current.cavityW, 140);
    perspCamera.position.set(camSpan * 0.95, camSpan * 0.9, camSpan * 1.15);

    const initTargetY = Math.min(24, cavityRef.current.cavityH * 0.4);
    const initDist = Math.max(
      20,
      perspCamera.position.distanceTo(new THREE.Vector3(0, initTargetY, 0))
    );
    const orthoHalfH = initDist * Math.tan(THREE.MathUtils.degToRad(perspCamera.fov * 0.5));
    const orthoCamera = new THREE.OrthographicCamera(
      -orthoHalfH * aspect,
      orthoHalfH * aspect,
      orthoHalfH,
      -orthoHalfH,
      -1000,
      4000
    );
    orthoCamera.position.copy(perspCamera.position);
    orthoCamera.lookAt(0, initTargetY, 0);
    orthoCamera.updateProjectionMatrix();

    const camera =
      cameraModeRef.current === 'orthographic' ? orthoCamera : perspCamera;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_DEBUG_RENDERER_INFO');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, pixelRatioCapRef.current)
    );
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = initStudio.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl && shadowsEnabledRef.current;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const aaPipeline = createAaPipeline(
      renderer,
      scene,
      camera,
      width,
      height,
      isSoftwareGl,
      aaModeRef.current
    );

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
      if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = createStudioSoftboxEnvironment(pmrem);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initStudio.envIntensity;
    pmrem.dispose();

    // Shared Studio lighting rig synced with Assembly 3D scene settings
    const hemi = new THREE.HemisphereLight(0xf3f7ff, 0x52525b, initStudio.ambientIntensity * 0.85);
    scene.add(hemi);

    const ambient = new THREE.AmbientLight(0xffffff, initStudio.ambientIntensity * 0.45);
    scene.add(ambient);

    const keyAz = (initStudio.keyAzimuthDeg * Math.PI) / 180;
    const keyEl = (initStudio.keyElevationDeg * Math.PI) / 180;
    const keyDist = 340;
    const keyLight = new THREE.DirectionalLight(initStudio.keyColor, initStudio.keyIntensity);
    keyLight.position.set(
      Math.cos(keyEl) * Math.sin(keyAz) * keyDist,
      Math.sin(keyEl) * keyDist,
      Math.cos(keyEl) * Math.cos(keyAz) * keyDist
    );
    if (!isSoftwareGl) {
      keyLight.castShadow = shadowsEnabledRef.current;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 20;
      keyLight.shadow.camera.far = 900;
      const d = 220;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.radius = initStudio.shadowRadius;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xebf2ff, initStudio.fillIntensity);
    fillLight.position.set(-220, 140, 180);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, initStudio.rimIntensity);
    rimLight.position.set(-140, 120, -160);
    scene.add(rimLight);

    const depthFloor = createDepthMappedFloor(950);
    depthFloor.update({
      color1Hex: initStudio.bgColor,
      color2Hex: initStudio.bgColor2,
      keyAzimuthDeg: initStudio.keyAzimuthDeg,
      keyIntensity: initStudio.keyIntensity,
      ambientIntensity: initStudio.ambientIntensity,
      radius: 950,
      centerY: -0.35,
    });
    scene.add(depthFloor.mesh);

    const initLightBg = isLightHexColor(initStudio.bgColor2);
    const grid = new THREE.GridHelper(
      600,
      30,
      initLightBg ? 0x6b7c6d : 0x565e59,
      initLightBg ? 0xc2d0c3 : 0x383e3b
    );
    grid.position.y = -0.25;
    grid.userData.isLightBg = initLightBg;
    grid.visible = initStudio.showGrid;
    scene.add(grid);

    const boxGroup = new THREE.Group();
    const paperGroup = new THREE.Group();
    const foamGroup = new THREE.Group();
    const importedGroup = new THREE.Group();
    const addonsGroup = new THREE.Group();
    const previewGroup = new THREE.Group();
    const slicePreviewGroup = new THREE.Group();
    const extrudeGizmoGroup = new THREE.Group();
    const snapMarkerGroup = new THREE.Group();
    const movePivot = new THREE.Object3D();
    const circlePivot = new THREE.Object3D();
    const extrudeTipPivot = new THREE.Object3D();

    scene.add(
      boxGroup,
      paperGroup,
      foamGroup,
      importedGroup,
      addonsGroup,
      previewGroup,
      slicePreviewGroup,
      extrudeGizmoGroup,
      snapMarkerGroup,
      movePivot,
      circlePivot,
      extrudeTipPivot
    );

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.14;
    orbit.rotateSpeed = 0.95;
    orbit.zoomSpeed = 1.15;
    orbit.panSpeed = 0.95;
    orbit.target.set(0, Math.min(24, cavityRef.current.cavityH * 0.4), 0);
    orbit.update();

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(0.75);
    const transformHelper = transform.getHelper();
    scene.add(transformHelper);

    let rafId = 0;
    let swTimer = 0;
    let renderRequested = false;
    let updatingOrbit = false;
    let lastRenderMs = 0;

    const loadedMeshes = new Map<string, LoadedMeshRecord>();

    const getActiveCam = (): THREE.Camera =>
      sceneRefs.current ? sceneRefs.current.activeCamera : camera;

    const requestRender = () => {
      if (renderRequested) return;
      renderRequested = true;
      if (!isSoftwareGl && vsyncModeRef.current === 'uncapped') {
        swTimer = window.setTimeout(() => {
          swTimer = 0;
          doRender(performance.now());
        }, 0);
      } else {
        rafId = requestAnimationFrame(doRender);
      }
    };

    const doRender = (now: number) => {
      renderRequested = false;
      const minInterval = getMinFrameIntervalMs(vsyncModeRef.current);
      if (minInterval > 0 && lastRenderMs > 0 && now - lastRenderMs < minInterval - 0.5) {
        requestRender();
        return;
      }
      lastRenderMs = now;
      if (orbit.enableDamping && orbit.enabled && !transform.dragging) {
        updatingOrbit = true;
        const moved = orbit.update();
        updatingOrbit = false;
        if (moved) requestRender();
      }
      const activeCam = getActiveCam();
      aaPipeline.render(activeCam);
      gizmoRef.current?.syncQuaternion(activeCam.quaternion);
      if (isSoftwareGl && 'fenceSync' in gl) {
        const wgl2 = gl as WebGL2RenderingContext;
        const sync = wgl2.fenceSync(wgl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          wgl2.flush();
          wgl2.deleteSync(sync);
        }
      }
    };

    const invalidateShadows = () => {
      if (!isSoftwareGl && shadowsEnabledRef.current) renderer.shadowMap.needsUpdate = true;
      requestRender();
    };

    const disposeGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        child.traverse((obj) => {
          if ((obj as THREE.Mesh).geometry) {
            (obj as THREE.Mesh).geometry.dispose();
          }
          if (obj.userData?.sharedMat) return;
          const mat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
          const disposeSingleMat = (m: THREE.Material) => {
            const withMap = m as THREE.Material & { map?: THREE.Texture | null };
            if (withMap.map) withMap.map.dispose();
            m.dispose();
          };
          if (Array.isArray(mat)) mat.forEach(disposeSingleMat);
          else if (mat) disposeSingleMat(mat);
        });
      }
    };

    const paperMaterials = {
      faceDefault: new THREE.MeshStandardMaterial({
        color: 0xfaf7ef,
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
      faceSelected: new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        roughness: 0.68,
        metalness: 0.02,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
      edgeCut: new THREE.LineBasicMaterial({
        color: 0xdc2626,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      edgeCrease: new THREE.LineDashedMaterial({
        color: 0x2563eb,
        dashSize: 3,
        gapSize: 2,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      edgeCoplanar: new THREE.LineBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      edgeUncutLoop: new THREE.LineBasicMaterial({
        color: 0xf97316,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      edgeSelected: new THREE.LineBasicMaterial({
        color: 0x10b981,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      circleDefault: new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.72,
        metalness: 0.0,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
      circleSelected: new THREE.MeshStandardMaterial({
        color: 0x4338ca,
        roughness: 0.65,
        metalness: 0.0,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
    };

    sceneRefs.current = {
      scene,
      perspCamera,
      orthoCamera,
      activeCamera: camera,
      renderer,
      aaPipeline,
      orbit,
      transform,
      hemi,
      ambient,
      keyLight,
      fillLight,
      rimLight,
      grid,
      depthFloor,
      bgGradientTex,
      isSoftwareGl,
      boxGroup,
      paperGroup,
      foamGroup,
      importedGroup,
      addonsGroup,
      previewGroup,
      slicePreviewGroup,
      extrudeGizmoGroup,
      snapMarkerGroup,
      movePivot,
      circlePivot,
      extrudeTipPivot,
      loadedMeshes,
      inactiveBodyMaterials: [],
      paperMaterials,
      requestRender,
      invalidateShadows,
      disposeGroup,
    };

    orbit.addEventListener('change', () => {
      if (!updatingOrbit) requestRender();
    });
    transform.addEventListener('change', requestRender);

    const captureCurrentSnapshot = (): CompartmentHistorySnapshot => ({
      paperBodies: paperBodiesRef.current.map(clonePaperBody),
      activePaperBodyId: activePaperBodyIdRef.current,
      foamState: {
        ...foamStateRef.current,
        cutouts: foamStateRef.current.cutouts.map((c) =>
          c.kind === 'sdf'
            ? { ...c, contours: c.contours.map((l) => l.map(([x, z]) => [x, z] as [number, number])) }
            : { ...c }
        ),
      },
      importedMeshes: importedMeshesRef.current.map((m) => ({
        ...m,
        position: [...m.position] as [number, number, number],
        rotationDeg: [...m.rotationDeg] as [number, number, number],
        rawSizeMm: [...m.rawSizeMm] as [number, number, number],
      })),
      selection: selectionRef.current
        ? selectionRef.current.kind === 'face' ||
          selectionRef.current.kind === 'edge' ||
          selectionRef.current.kind === 'foam-cutout'
          ? { kind: selectionRef.current.kind, ids: [...selectionRef.current.ids] }
          : { ...selectionRef.current }
        : null,
    });

    let pendingPaperState: CompartmentMeshState | null = null;
    let paperCommitRaf = 0;
    let pendingFoamState: FoamDesignState | null = null;
    let foamCommitRaf = 0;
    let sliceDragTimer: ReturnType<typeof setTimeout> | null = null;
    let lastSliceDragTick = 0;
    let lastShadowDragTick = 0;

    const getFoamCutoutCenterXZ = (c: FoamCutout): [number, number] => {
      if (c.kind === 'rect' || c.kind === 'circle') {
        return [c.cx, c.cz];
      }
      const first = c.contours[0];
      if (!first || first.length === 0) return [0, 0];
      let sx = 0;
      let sz = 0;
      for (const p of first) {
        sx += p[0];
        sz += p[1];
      }
      return [sx / first.length, sz / first.length];
    };

    const flushPendingPaperCommit = () => {
      if (paperCommitRaf) {
        cancelAnimationFrame(paperCommitRaf);
        paperCommitRaf = 0;
      }
      if (pendingPaperState) {
        const commitState = pendingPaperState;
        pendingPaperState = null;
        onChangePaperMeshRef.current(commitState);
      }
    };

    const schedulePaperCommit = (next: CompartmentMeshState) => {
      pendingPaperState = next;
      if (paperCommitRaf) return;
      paperCommitRaf = requestAnimationFrame(() => {
        paperCommitRaf = 0;
        if (pendingPaperState) {
          const commitState = pendingPaperState;
          pendingPaperState = null;
          onChangePaperMeshRef.current(commitState);
        }
      });
    };

    const flushPendingFoamCommit = () => {
      if (foamCommitRaf) {
        cancelAnimationFrame(foamCommitRaf);
        foamCommitRaf = 0;
      }
      if (pendingFoamState) {
        const commitState = pendingFoamState;
        pendingFoamState = null;
        onChangeFoamStateRef.current(commitState);
      }
    };

    const scheduleFoamCommit = (next: FoamDesignState) => {
      pendingFoamState = next;
      if (foamCommitRaf) return;
      foamCommitRaf = requestAnimationFrame(() => {
        foamCommitRaf = 0;
        if (pendingFoamState) {
          const commitState = pendingFoamState;
          pendingFoamState = null;
          onChangeFoamStateRef.current(commitState);
        }
      });
    };

    transform.addEventListener('dragging-changed', (ev) => {
      orbit.enabled = !ev.value;
      const dragging = Boolean(ev.value);
      if (dragging) {
        didTransformDragRef.current = true;
      }
      const sel = selectionRef.current;

      if (!dragging) {
        flushPendingPaperCommit();
        flushPendingFoamCommit();
        disposeGroup(snapMarkerGroup);
        setActiveSnapLabelSafe('');
      }

      if (
        dragging &&
        sel &&
        ((sel.kind === 'face' && toolRef.current === 'extrude-face') ||
          (sel.kind === 'edge' && toolRef.current === 'extrude-edge'))
      ) {
        const vids = getSelectionVertexIds(paperMeshRef.current, sel);
        const cent = getSelectionCentroid(paperMeshRef.current, vids);
        if (cent) {
          extrudeDragRef.current = {
            kind: sel.kind,
            origin: new THREE.Vector3(cent.x, cent.y, cent.z),
          };
        }
      } else if (!dragging && extrudeDragRef.current) {
        extrudeDragRef.current = null;
      }

      if (dragging && sel && (sel.kind === 'face' || sel.kind === 'edge') && toolRef.current === 'move') {
        const vids = getSelectionVertexIds(paperMeshRef.current, sel);
        moveStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          baseMesh: cloneCompartmentState(paperMeshRef.current),
          vertexIds: vids,
          startPos: movePivot.position.clone(),
        };
      } else if (!dragging && moveStartSnapshotRef.current) {
        const snap = moveStartSnapshotRef.current;
        moveStartSnapshotRef.current = null;
        onPushHistoryRef.current(snap.baseSnapshot);
        invalidateShadows();
      }

      if (dragging && sel && (sel.kind === 'face' || sel.kind === 'edge') && toolRef.current === 'scale') {
        const vids = getSelectionVertexIds(paperMeshRef.current, sel);
        movePivot.scale.set(1, 1, 1);
        scaleStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          baseMesh: cloneCompartmentState(paperMeshRef.current),
          vertexIds: vids,
          pivot: movePivot.position.clone(),
        };
      } else if (!dragging && scaleStartSnapshotRef.current) {
        const snap = scaleStartSnapshotRef.current;
        scaleStartSnapshotRef.current = null;
        movePivot.scale.set(1, 1, 1);
        onPushHistoryRef.current(snap.baseSnapshot);
        invalidateShadows();
      }

      if (dragging && sel?.kind === 'circle') {
        const curC = paperMeshRef.current.cutouts.find((c) => c.id === sel.id);
        const startCenter: [number, number, number] = curC?.center
          ? [...curC.center]
          : [curC?.cx ?? 0, getActualDeckY(paperMeshRef.current), curC?.cz ?? 0];
        circleStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          baseMesh: cloneCompartmentState(paperMeshRef.current),
          cutoutId: sel.id,
          kind: 'circle',
          startPivotPos: circlePivot.position.clone(),
          startCenter,
        };
      } else if (dragging && sel?.kind === 'rect') {
        const curR = (paperMeshRef.current.rectCutouts ?? []).find((r) => r.id === sel.id);
        const startCenter: [number, number, number] = curR?.center
          ? [...curR.center]
          : [curR?.cx ?? 0, getActualDeckY(paperMeshRef.current), curR?.cz ?? 0];
        circleStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          baseMesh: cloneCompartmentState(paperMeshRef.current),
          cutoutId: sel.id,
          kind: 'rect',
          startPivotPos: circlePivot.position.clone(),
          startCenter,
        };
      } else if (!dragging && circleStartSnapshotRef.current) {
        const snap = circleStartSnapshotRef.current;
        circleStartSnapshotRef.current = null;
        onPushHistoryRef.current(snap.baseSnapshot);
        invalidateShadows();
      }

      if (dragging && sel?.kind === 'foam-cutout') {
        const selectedIdSet = new Set(sel.ids);
        const selectedCutouts = foamStateRef.current.cutouts.filter((c) => selectedIdSet.has(c.id));
        if (selectedCutouts.length > 0) {
          const clonedFoam: FoamDesignState = {
            ...foamStateRef.current,
            cutouts: foamStateRef.current.cutouts.map((c) =>
              c.kind === 'sdf'
                ? {
                    ...c,
                    contours: c.contours.map((l) => l.map(([x, z]) => [x, z] as [number, number])),
                  }
                : { ...c }
            ),
          };
          const items = selectedCutouts.map((curF) => ({
            cutoutId: curF.id,
            startCenter: getFoamCutoutCenterXZ(curF),
            startCutDepth: curF.cutDepth,
            startContours:
              curF.kind === 'sdf'
                ? curF.contours.map((l) => l.map(([x, z]) => [x, z] as [number, number]))
                : undefined,
          }));
          const avgCx = items.reduce((s, it) => s + it.startCenter[0], 0) / items.length;
          const avgCz = items.reduce((s, it) => s + it.startCenter[1], 0) / items.length;
          const avgD = items.reduce((s, it) => s + it.startCutDepth, 0) / items.length;
          foamCutoutStartSnapshotRef.current = {
            baseSnapshot: captureCurrentSnapshot(),
            baseFoamState: clonedFoam,
            items,
            startPivotPos: circlePivot.position.clone(),
            startAvgCenter: [avgCx, avgCz],
            startAvgDepth: avgD,
          };
        }
      } else if (!dragging && foamCutoutStartSnapshotRef.current) {
        const snap = foamCutoutStartSnapshotRef.current;
        foamCutoutStartSnapshotRef.current = null;
        onPushHistoryRef.current(snap.baseSnapshot);
        invalidateShadows();
      }

      if (dragging && sel?.kind === 'mesh') {
        const rec = loadedMeshes.get(sel.id);
        meshStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          meshId: sel.id,
          startUniformScale: rec?.meta.scale ?? 1,
        };
      } else if (!dragging && sel?.kind === 'mesh') {
        if (sliceDragTimer) {
          clearTimeout(sliceDragTimer);
          sliceDragTimer = null;
        }
        const snap = meshStartSnapshotRef.current;
        meshStartSnapshotRef.current = null;
        if (snap) onPushHistoryRef.current(snap.baseSnapshot);
        const rec = loadedMeshes.get(sel.id);
        if (rec) {
          const avgScale = Number(
            ((rec.group.scale.x + rec.group.scale.y + rec.group.scale.z) / 3).toFixed(4)
          );
          rec.group.scale.setScalar(avgScale);
          const nextMeta: ImportedMeshMeta = {
            ...rec.meta,
            position: [
              Number(rec.group.position.x.toFixed(2)),
              Number(rec.group.position.y.toFixed(2)),
              Number(rec.group.position.z.toFixed(2)),
            ],
            rotationDeg: [
              Number(THREE.MathUtils.radToDeg(rec.group.rotation.x).toFixed(1)),
              Number(THREE.MathUtils.radToDeg(rec.group.rotation.y).toFixed(1)),
              Number(THREE.MathUtils.radToDeg(rec.group.rotation.z).toFixed(1)),
            ],
            scale: Math.max(0.001, avgScale),
          };
          rec.meta = nextMeta;
          onChangeImportedMeshesRef.current(
            importedMeshesRef.current.map((m) => (m.id === nextMeta.id ? nextMeta : m))
          );
          liveSliceUpdateRef.current?.();
          invalidateShadows();
        }
      }

      if (dragging && sel?.kind === 'subcontainer') {
        const sub = subContainersRef.current.find((s) => s.id === sel.id);
        if (sub) {
          subContainerStartSnapshotRef.current = {
            baseSnapshot: captureCurrentSnapshot(),
            id: sub.id,
            startL: Math.max(12, sub.length),
            startW: Math.max(12, sub.width),
            startH: Math.max(12, sub.height),
          };
        }
      } else if (!dragging && sel?.kind === 'subcontainer' && subContainerStartSnapshotRef.current) {
        const snap = subContainerStartSnapshotRef.current;
        subContainerStartSnapshotRef.current = null;
        const obj = addonsGroup.children.find(
          (c) => c.userData.kind === 'subcontainer' && c.userData.id === sel.id
        );
        if (obj && onChangeSubContainersRef.current) {
          const sx = Math.max(0.1, obj.scale.x);
          const sy = Math.max(0.1, obj.scale.y);
          const sz = Math.max(0.1, obj.scale.z);
          const nextPosX = Number(obj.position.x.toFixed(1));
          const nextPosY = Number(Math.max(0, obj.position.y).toFixed(1));
          const nextPosZ = Number(obj.position.z.toFixed(1));
          const nextRotX = Number(THREE.MathUtils.radToDeg(obj.rotation.x).toFixed(1));
          const nextRotY = Number(THREE.MathUtils.radToDeg(obj.rotation.y).toFixed(1));
          const nextRotZ = Number(THREE.MathUtils.radToDeg(obj.rotation.z).toFixed(1));
          const nextL = Math.max(12, Number((snap.startL * sx).toFixed(1)));
          const nextH = Math.max(12, Number((snap.startH * sy).toFixed(1)));
          const nextW = Math.max(12, Number((snap.startW * sz).toFixed(1)));
          obj.scale.set(1, 1, 1);
          onPushHistoryRef.current(snap.baseSnapshot);
          onChangeSubContainersRef.current(
            subContainersRef.current.map((s) =>
              s.id === sel.id
                ? {
                    ...s,
                    length: nextL,
                    width: nextW,
                    height: nextH,
                    posX: nextPosX,
                    posY: nextPosY,
                    posZ: nextPosZ,
                    rotationXDeg: nextRotX,
                    rotationYDeg: nextRotY,
                    rotationZDeg: nextRotZ,
                  }
                : s
            )
          );
          invalidateShadows();
        }
      }
    });

    transform.addEventListener('objectChange', () => {
      const sel = selectionRef.current;
      if (extrudeDragRef.current) {
        const { kind, origin } = extrudeDragRef.current;
        const step = snapMmRef.current > 0 ? snapMmRef.current : 0.5;
        const snapVal = (v: number) => Number((Math.round(v / step) * step).toFixed(1));
        const dx = snapVal(extrudeTipPivot.position.x - origin.x);
        const dy = snapVal(extrudeTipPivot.position.y - origin.y);
        const dz = snapVal(extrudeTipPivot.position.z - origin.z);
        if (kind === 'face') {
          extrudeTipPivot.position.x = origin.x;
          extrudeTipPivot.position.z = origin.z;
          if (dy !== extrudeDepthRef.current) {
            setExtrudeDepthMm(dy);
          }
        } else {
          const cur = edgeExtrudeDeltaRef.current;
          if (dx !== cur.x || dy !== cur.y || dz !== cur.z) {
            setEdgeExtrudeDelta({ x: dx, y: dy, z: dz });
          }
        }
        requestRender();
        return;
      }
      if (
        sel &&
        (sel.kind === 'face' || sel.kind === 'edge') &&
        toolRef.current === 'move' &&
        moveStartSnapshotRef.current
      ) {
        const snap = moveStartSnapshotRef.current;
        const targetCent = movePivot.position.clone();
        const cand = resolveSnapCandidate3D(targetCent, snap.baseMesh, {
          excludeVertexIds: snap.vertexIds,
        });
        if (cand) {
          targetCent.copy(cand.point);
          renderSnapMarker3D(cand);
          setActiveSnapLabelSafe(cand.label);
        } else {
          disposeGroup(snapMarkerGroup);
          setActiveSnapLabelSafe('');
        }
        const dx = targetCent.x - snap.startPos.x;
        const dy = targetCent.y - snap.startPos.y;
        const dz = targetCent.z - snap.startPos.z;
        const next = moveSelectionVertices(
          snap.baseMesh,
          snap.vertexIds,
          { x: dx, y: dy, z: dz },
          cavityRef.current.cavityH
        );
        schedulePaperCommit(next);
        requestRender();
      } else if (
        sel &&
        (sel.kind === 'face' || sel.kind === 'edge') &&
        toolRef.current === 'scale' &&
        scaleStartSnapshotRef.current
      ) {
        const snap = scaleStartSnapshotRef.current;
        const next = scaleSelectionVertices(
          snap.baseMesh,
          snap.vertexIds,
          { x: movePivot.scale.x, y: movePivot.scale.y, z: movePivot.scale.z },
          { x: snap.pivot.x, y: snap.pivot.y, z: snap.pivot.z },
          cavityRef.current.cavityH
        );
        schedulePaperCommit(next);
        requestRender();
      } else if ((sel?.kind === 'circle' || sel?.kind === 'rect') && circleStartSnapshotRef.current) {
        const snap = circleStartSnapshotRef.current;
        const targetPos = circlePivot.position.clone();
        const cand = resolveSnapCandidate3D(targetPos, snap.baseMesh);
        if (cand) {
          targetPos.copy(cand.point);
          renderSnapMarker3D(cand);
          setActiveSnapLabelSafe(cand.label);
        } else {
          disposeGroup(snapMarkerGroup);
          setActiveSnapLabelSafe('');
        }
        const dx = targetPos.x - snap.startPivotPos.x;
        const dy = targetPos.y - snap.startPivotPos.y;
        const dz = targetPos.z - snap.startPivotPos.z;
        const nx = Number((snap.startCenter[0] + dx).toFixed(2));
        const ny = Number((snap.startCenter[1] + dy).toFixed(2));
        const nz = Number((snap.startCenter[2] + dz).toFixed(2));
        const next =
          snap.kind === 'circle'
            ? updateCircleCutout(snap.baseMesh, snap.cutoutId, {
                cx: nx,
                cz: nz,
                ...(snap.baseMesh.cutouts.find((c) => c.id === snap.cutoutId)?.center
                  ? { center: [nx, ny, nz] as [number, number, number] }
                  : {}),
              })
            : updatePaperRectCutout(snap.baseMesh, snap.cutoutId, {
                cx: nx,
                cz: nz,
                ...(snap.baseMesh.rectCutouts?.find((r) => r.id === snap.cutoutId)?.center
                  ? { center: [nx, ny, nz] as [number, number, number] }
                  : {}),
              });
        schedulePaperCommit(next);
        requestRender();
      } else if (sel?.kind === 'foam-cutout' && foamCutoutStartSnapshotRef.current) {
        const snap = foamCutoutStartSnapshotRef.current;
        const foamH = snap.baseFoamState.foamHeight;
        const rawDx = circlePivot.position.x - snap.startPivotPos.x;
        const rawDy = circlePivot.position.y - snap.startPivotPos.y;
        const rawDz = circlePivot.position.z - snap.startPivotPos.z;
        const rawCx = snap.startAvgCenter[0] + rawDx;
        const rawCz = snap.startAvgCenter[1] + rawDz;
        // Dragging Y down deepens the pocket; dragging Y up raises/shallows it
        const rawAvgDepth = Math.max(1, Math.min(foamH, snap.startAvgDepth - rawDy));

        const excludeIds = new Set(snap.items.map((it) => it.cutoutId));
        const ctrlHeld = ctrlPressedRef.current;
        const foamSnap = resolveFoamSnapCandidate3D(
          rawCx,
          rawCz,
          rawAvgDepth,
          snap.baseFoamState,
          excludeIds,
          ctrlHeld
        );

        let nextAvgCx = rawCx;
        let nextAvgCz = rawCz;
        let depthDelta = -rawDy;
        const snapNotes: string[] = [];

        if (foamSnap) {
          nextAvgCx = foamSnap.x;
          nextAvgCz = foamSnap.z;
          if (foamSnap.depth !== undefined) {
            depthDelta = foamSnap.depth - snap.startAvgDepth;
          }
          if (foamSnap.marker) {
            renderSnapMarker3D(foamSnap.marker);
          } else {
            disposeGroup(snapMarkerGroup);
          }
          if (foamSnap.guides.length > 0) {
            for (const g of foamSnap.guides) {
              const gGeo = new THREE.BufferGeometry().setFromPoints([g.a, g.b]);
              const gLine = new THREE.Line(
                gGeo,
                new THREE.LineDashedMaterial({
                  color: g.color,
                  dashSize: 2.5,
                  gapSize: 1.5,
                  depthTest: false,
                  transparent: true,
                  opacity: 0.92,
                })
              );
              gLine.computeLineDistances();
              gLine.renderOrder = 39;
              snapMarkerGroup.add(gLine);
            }
          }
          if (foamSnap.label) snapNotes.push(foamSnap.label);
        } else {
          disposeGroup(snapMarkerGroup);
          const step = snapTargetsRef.current.grid && snapMmRef.current > 0 ? snapMmRef.current : 0;
          if (step > 0) {
            nextAvgCx = Math.round(rawCx / step) * step;
            nextAvgCz = Math.round(rawCz / step) * step;
            depthDelta = Math.round((snap.startAvgDepth - rawDy) / step) * step - snap.startAvgDepth;
            snapNotes.push(`Grid ${step} mm`);
          }
        }

        const dx = Number((nextAvgCx - snap.startAvgCenter[0]).toFixed(2));
        const dz = Number((nextAvgCz - snap.startAvgCenter[1]).toFixed(2));
        const displayDepth = Number(
          Math.max(1, Math.min(foamH, snap.startAvgDepth + depthDelta)).toFixed(1)
        );
        const prefix = snapNotes.length > 0 ? `${snapNotes.join(' · ')} · ` : '';
        const countTag = snap.items.length > 1 ? `[${snap.items.length}] ` : '';
        setActiveSnapLabelSafe(
          `${countTag}${prefix}X ${nextAvgCx.toFixed(1)} · Z ${nextAvgCz.toFixed(1)} · D ${displayDepth.toFixed(1)}`
        );

        const itemMap = new Map(snap.items.map((it) => [it.cutoutId, it]));
        const nextFoam: FoamDesignState = {
          ...snap.baseFoamState,
          cutouts: snap.baseFoamState.cutouts.map((c) => {
            const it = itemMap.get(c.id);
            if (!it) return c;
            const nextDepth = Number(
              Math.max(1, Math.min(foamH, it.startCutDepth + depthDelta)).toFixed(1)
            );
            if (c.kind === 'rect' || c.kind === 'circle') {
              return {
                ...c,
                cx: Number((it.startCenter[0] + dx).toFixed(2)),
                cz: Number((it.startCenter[1] + dz).toFixed(2)),
                cutDepth: nextDepth,
              };
            }
            return {
              ...c,
              cutDepth: nextDepth,
              contours: (it.startContours ?? c.contours).map((loop) =>
                loop.map(([x, z]): [number, number] => [
                  Number((x + dx).toFixed(3)),
                  Number((z + dz).toFixed(3)),
                ])
              ),
            };
          }),
        };
        scheduleFoamCommit(nextFoam);
        requestRender();
      } else if (sel?.kind === 'mesh') {
        const rec = loadedMeshes.get(sel.id);
        if (rec) {
          const avgScale = Math.max(
            0.001,
            Number(((rec.group.scale.x + rec.group.scale.y + rec.group.scale.z) / 3).toFixed(4))
          );
          rec.meta = {
            ...rec.meta,
            position: [
              Number(rec.group.position.x.toFixed(2)),
              Number(rec.group.position.y.toFixed(2)),
              Number(rec.group.position.z.toFixed(2)),
            ],
            rotationDeg: [
              Number(THREE.MathUtils.radToDeg(rec.group.rotation.x).toFixed(1)),
              Number(THREE.MathUtils.radToDeg(rec.group.rotation.y).toFixed(1)),
              Number(THREE.MathUtils.radToDeg(rec.group.rotation.z).toFixed(1)),
            ],
            scale: avgScale,
          };
          const now = performance.now();
          if (now - lastSliceDragTick >= 110) {
            lastSliceDragTick = now;
            liveSliceUpdateRef.current?.();
          } else if (!sliceDragTimer) {
            sliceDragTimer = setTimeout(() => {
              sliceDragTimer = null;
              lastSliceDragTick = performance.now();
              liveSliceUpdateRef.current?.();
            }, 120);
          }
          if (now - lastShadowDragTick >= 140) {
            lastShadowDragTick = now;
            invalidateShadows();
          } else {
            requestRender();
          }
        }
      } else if (sel?.kind === 'subcontainer') {
        const obj = addonsGroup.children.find(
          (c) => c.userData.kind === 'subcontainer' && c.userData.id === sel.id
        );
        if (obj) {
          if (obj.position.y < 0) obj.position.y = 0;
          requestRender();
        }
      }
    });

    // Pointer picking & interactive 3D tool hover/click + Auto Complementary Loop Cut
    const raycaster = new THREE.Raycaster();
    raycaster.params.Line.threshold = 4.5;
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0, button: 0 };
    let lastHoverTick = 0;

    const updatePointer = (ev: PointerEvent | MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getCameraSpanScale = () => {
      const cam = getActiveCam();
      if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) {
        return Math.max(25, cam.position.distanceTo(orbit.target));
      }
      const oc = cam as THREE.OrthographicCamera;
      return Math.max(25, Math.abs(oc.top - oc.bottom) / Math.max(0.1, oc.zoom));
    };

    const updateLineThresholdForCamera = () => {
      const spanScale = getCameraSpanScale();
      raycaster.params.Line.threshold = Math.max(2.0, Math.min(8.0, spanScale * 0.02));
    };

    const snapCoord = (val: number) => {
      const step = snapMmRef.current;
      if (!snapTargetsRef.current.grid || !step || step <= 0) return Number(val.toFixed(2));
      return Number((Math.round(val / step) * step).toFixed(2));
    };

    const resolveSnapCandidate3D = (
      rawPt: THREE.Vector3,
      state: CompartmentMeshState,
      options?: { excludeVertexIds?: string[]; edgeOnlyId?: string }
    ): SnapCandidate | null => {
      const targets = snapTargetsRef.current;
      const excludeSet = new Set(options?.excludeVertexIds ?? []);
      const spanScale = getCameraSpanScale();
      const snapRadius = Math.max(2.2, Math.min(8.5, spanScale * 0.032));

      let best: { cand: SnapCandidate; score: number } | null = null;
      const consider = (
        px: number,
        py: number,
        pz: number,
        kind: SnapKind,
        label: string,
        priorityBias: number
      ) => {
        const d = Math.hypot(px - rawPt.x, py - rawPt.y, pz - rawPt.z);
        if (d > snapRadius) return;
        const score = d - priorityBias;
        if (!best || score < best.score) {
          best = {
            cand: { point: new THREE.Vector3(px, py, pz), kind, label },
            score,
          };
        }
      };

      const edgeList = options?.edgeOnlyId
        ? state.edges[options.edgeOnlyId]
          ? [state.edges[options.edgeOnlyId]]
          : []
        : Object.values(state.edges);

      if (targets.vertex) {
        if (options?.edgeOnlyId) {
          for (const e of edgeList) {
            for (const vid of [e.v0, e.v1]) {
              if (excludeSet.has(vid)) continue;
              const v = state.vertices[vid];
              if (v) consider(v.x, v.y, v.z, 'vertex', 'Vertex Endpoint', 0.45);
            }
          }
        } else {
          for (const v of Object.values(state.vertices)) {
            if (excludeSet.has(v.id)) continue;
            consider(v.x, v.y, v.z, 'vertex', 'Vertex Endpoint', 0.45);
          }
        }
      }

      if (targets.midpoint || targets.quarter) {
        for (const e of edgeList) {
          if (excludeSet.has(e.v0) || excludeSet.has(e.v1)) continue;
          const va = state.vertices[e.v0];
          const vb = state.vertices[e.v1];
          if (!va || !vb) continue;
          if (targets.midpoint) {
            consider(
              (va.x + vb.x) * 0.5,
              (va.y + vb.y) * 0.5,
              (va.z + vb.z) * 0.5,
              'midpoint',
              'Edge Midpoint (1/2)',
              0.32
            );
          }
          if (targets.quarter) {
            consider(
              va.x + (vb.x - va.x) * 0.25,
              va.y + (vb.y - va.y) * 0.25,
              va.z + (vb.z - va.z) * 0.25,
              'quarter',
              'Edge Quarter (1/4)',
              0.18
            );
            consider(
              va.x + (vb.x - va.x) * 0.75,
              va.y + (vb.y - va.y) * 0.75,
              va.z + (vb.z - va.z) * 0.75,
              'three-quarter',
              'Edge 3/4 Point',
              0.18
            );
          }
        }
      }

      if (targets.faceCenter && !options?.edgeOnlyId) {
        for (const f of Object.values(state.faces)) {
          if (f.vertexIds.some((vid) => excludeSet.has(vid))) continue;
          const pts = f.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
          if (pts.length < 3) continue;
          const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
          const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
          const cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
          consider(cx, cy, cz, 'face-center', 'Face Center', 0.25);
        }
      }

      if (best) return (best as { cand: SnapCandidate; score: number }).cand;

      if (targets.grid && snapMmRef.current > 0) {
        return {
          point: new THREE.Vector3(snapCoord(rawPt.x), snapCoord(rawPt.y), snapCoord(rawPt.z)),
          kind: 'grid',
          label: `Grid ${snapMmRef.current} mm`,
        };
      }

      return null;
    };

    const renderSnapMarker3D = (cand: SnapCandidate | null) => {
      disposeGroup(snapMarkerGroup);
      if (!cand) return;
      const p = cand.point;
      const s = Math.max(1.2, Math.min(3.5, getCameraSpanScale() * 0.011));
      const colorMap: Record<SnapKind, number> = {
        vertex: 0x059669,
        midpoint: 0x0284c7,
        quarter: 0x7c3aed,
        'three-quarter': 0x7c3aed,
        'face-center': 0xd97706,
        grid: 0x475569,
      };
      const col = colorMap[cand.kind];

      if (cand.kind === 'grid') {
        const g = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(p.x - s, p.y, p.z),
          new THREE.Vector3(p.x + s, p.y, p.z),
          new THREE.Vector3(p.x, p.y - s, p.z),
          new THREE.Vector3(p.x, p.y + s, p.z),
          new THREE.Vector3(p.x, p.y, p.z - s),
          new THREE.Vector3(p.x, p.y, p.z + s),
        ]);
        const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col, depthTest: false }));
        l.renderOrder = 40;
        snapMarkerGroup.add(l);
        return;
      }

      const geo =
        cand.kind === 'vertex'
          ? new THREE.BoxGeometry(s * 1.15, s * 1.15, s * 1.15)
          : new THREE.OctahedronGeometry(s * 0.85, 0);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.45,
          metalness: 0.1,
          depthTest: false,
        })
      );
      mesh.position.copy(p);
      mesh.renderOrder = 41;
      snapMarkerGroup.add(mesh);

      const arm = s * 1.65;
      const crossGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(p.x - arm, p.y, p.z),
        new THREE.Vector3(p.x + arm, p.y, p.z),
        new THREE.Vector3(p.x, p.y - arm, p.z),
        new THREE.Vector3(p.x, p.y + arm, p.z),
        new THREE.Vector3(p.x, p.y, p.z - arm),
        new THREE.Vector3(p.x, p.y, p.z + arm),
      ]);
      const cross = new THREE.LineSegments(
        crossGeo,
        new THREE.LineBasicMaterial({ color: col, depthTest: false })
      );
      cross.renderOrder = 40;
      snapMarkerGroup.add(cross);
    };

    const resolveFoamSnapCandidate3D = (
      rawX: number,
      rawZ: number,
      rawDepth: number,
      fState: FoamDesignState,
      excludeIds: Set<string>,
      forceAll: boolean
    ): {
      x: number;
      z: number;
      depth?: number;
      label: string;
      marker: SnapCandidate | null;
      guides: Array<{ a: THREE.Vector3; b: THREE.Vector3; color: number }>;
    } | null => {
      const targets = snapTargetsRef.current;
      const useVertex = forceAll || targets.vertex;
      const useEdge = forceAll || targets.midpoint || targets.quarter;
      const useFaceAxis = forceAll || targets.faceCenter;
      if (!useVertex && !useEdge && !useFaceAxis) return null;

      const spanScale = getCameraSpanScale();
      const snapRadius = forceAll
        ? Math.max(4.5, Math.min(14, spanScale * 0.055))
        : Math.max(2.5, Math.min(9, spanScale * 0.032));
      const axisRadius = forceAll
        ? Math.max(3.5, Math.min(10, spanScale * 0.04))
        : Math.max(2.0, Math.min(6.5, spanScale * 0.025));

      const foamH = fState.foamHeight;
      const markerY = foamH + 0.55;
      const halfL = cavityRef.current.innerL / 2;
      const halfW = cavityRef.current.innerW / 2;

      type PointCand = { x: number; z: number; kind: SnapKind; label: string; score: number };
      let bestPoint: PointCand | null = null;
      const considerPt = (
        px: number,
        pz: number,
        kind: SnapKind,
        label: string,
        bias: number
      ) => {
        const d = Math.hypot(px - rawX, pz - rawZ);
        if (d > snapRadius) return;
        const score = d - bias;
        if (!bestPoint || score < bestPoint.score) {
          bestPoint = { x: px, z: pz, kind, label, score };
        }
      };

      const xAxes: Array<{ val: number; label: string; dist: number; z0: number; z1: number }> = [];
      const zAxes: Array<{ val: number; label: string; dist: number; x0: number; x1: number }> = [];
      const registerXAxis = (val: number, label: string, z0: number, z1: number) => {
        const dist = Math.abs(rawX - val);
        if (dist <= axisRadius) xAxes.push({ val, label, dist, z0, z1 });
      };
      const registerZAxis = (val: number, label: string, x0: number, x1: number) => {
        const dist = Math.abs(rawZ - val);
        if (dist <= axisRadius) zAxes.push({ val, label, dist, x0, x1 });
      };

      const edgeFractions: Array<{ t: number; kind: SnapKind; tag: string; bias: number }> = [
        { t: 0, kind: 'vertex', tag: '0', bias: 0.45 },
        { t: 0.25, kind: 'quarter', tag: '1/4', bias: 0.22 },
        { t: 0.5, kind: 'midpoint', tag: '1/2', bias: 0.34 },
        { t: 0.75, kind: 'three-quarter', tag: '3/4', bias: 0.22 },
        { t: 1, kind: 'vertex', tag: '1', bias: 0.45 },
      ];

      const registerRectEdges = (
        minX: number,
        maxX: number,
        minZ: number,
        maxZ: number,
        prefix: string
      ) => {
        const edges: Array<[number, number, number, number]> = [
          [minX, minZ, maxX, minZ],
          [maxX, minZ, maxX, maxZ],
          [maxX, maxZ, minX, maxZ],
          [minX, maxZ, minX, minZ],
        ];
        for (const [ax, az, bx, bz] of edges) {
          for (const f of edgeFractions) {
            const isEnd = f.t === 0 || f.t === 1;
            if (isEnd && !useVertex) continue;
            if (!isEnd) {
              if (!forceAll) {
                if (f.t === 0.5 && !targets.midpoint) continue;
                if ((f.t === 0.25 || f.t === 0.75) && !targets.quarter) continue;
              }
              if (!useEdge) continue;
            }
            const px = ax + (bx - ax) * f.t;
            const pz = az + (bz - az) * f.t;
            const lbl = isEnd ? `${prefix} Corner` : `${prefix} Edge (${f.tag})`;
            considerPt(px, pz, f.kind, lbl, f.bias);
          }
        }
      };

      // Foam cuboid outer corners, edge subdivisions (0, 1/4, 1/2, 3/4, 1), face center, and center axes
      registerRectEdges(-halfL, halfL, -halfW, halfW, 'Foam');
      if (useFaceAxis) {
        considerPt(0, 0, 'face-center', 'Foam Face Center', 0.4);
        registerXAxis(0, 'Face Axis X=0', -halfW, halfW);
        registerZAxis(0, 'Face Axis Z=0', -halfL, halfL);
      }
      if (useEdge || useVertex) {
        registerXAxis(-halfL, 'Foam Edge -X', -halfW, halfW);
        registerXAxis(halfL, 'Foam Edge +X', -halfW, halfW);
        registerZAxis(-halfW, 'Foam Edge -Z', -halfL, halfL);
        registerZAxis(halfW, 'Foam Edge +Z', -halfL, halfL);
      }

      // Depth snap targets (fractions of foam height + other cutouts' cutDepth)
      const depthTargets: Array<{ val: number; label: string }> = [
        { val: foamH * 0.25, label: 'Depth 1/4H' },
        { val: foamH * 0.5, label: 'Depth 1/2H' },
        { val: foamH * 0.75, label: 'Depth 3/4H' },
        { val: foamH, label: 'Through Cut (1H)' },
      ];

      // Non-selected cutouts (including array instances)
      for (const c of fState.cutouts) {
        if (excludeIds.has(c.id)) continue;
        const baseName = (c.label || c.kind).trim();
        depthTargets.push({ val: c.cutDepth, label: `Match ${baseName} Depth` });
        const instances = expandFoamCutoutInstances(c);
        for (const inst of instances) {
          let minX = Infinity;
          let maxX = -Infinity;
          let minZ = Infinity;
          let maxZ = -Infinity;
          let cx = 0;
          let cz = 0;
          if (c.kind === 'rect') {
            cx = c.cx + inst.dx;
            cz = c.cz + inst.dz;
            minX = cx - c.width / 2;
            maxX = cx + c.width / 2;
            minZ = cz - c.depth / 2;
            maxZ = cz + c.depth / 2;
          } else if (c.kind === 'circle') {
            cx = c.cx + inst.dx;
            cz = c.cz + inst.dz;
            minX = cx - c.radius;
            maxX = cx + c.radius;
            minZ = cz - c.radius;
            maxZ = cz + c.radius;
            if (useVertex) {
              considerPt(cx - c.radius, cz, 'vertex', `${baseName} Quad -X`, 0.42);
              considerPt(cx + c.radius, cz, 'vertex', `${baseName} Quad +X`, 0.42);
              considerPt(cx, cz - c.radius, 'vertex', `${baseName} Quad -Z`, 0.42);
              considerPt(cx, cz + c.radius, 'vertex', `${baseName} Quad +Z`, 0.42);
            }
          } else {
            for (const loop of c.contours) {
              for (const [lx, lz] of loop) {
                const px = lx + inst.dx;
                const pz = lz + inst.dz;
                if (px < minX) minX = px;
                if (px > maxX) maxX = px;
                if (pz < minZ) minZ = pz;
                if (pz > maxZ) maxZ = pz;
              }
            }
            if (minX === Infinity) continue;
            cx = (minX + maxX) * 0.5;
            cz = (minZ + maxZ) * 0.5;
          }

          if (useFaceAxis) {
            considerPt(cx, cz, 'face-center', `${baseName} Center`, 0.36);
            registerXAxis(cx, `${baseName} Axis X`, -halfW, halfW);
            registerZAxis(cz, `${baseName} Axis Z`, -halfL, halfL);
          }
          registerRectEdges(minX, maxX, minZ, maxZ, baseName);
        }
      }

      // Optional Y pocket depth snapping while Ctrl is held
      let snappedDepth: number | undefined;
      let depthLabel = '';
      if (forceAll) {
        const depthRadius = Math.max(1.5, Math.min(4.0, foamH * 0.08));
        let bestD = Infinity;
        for (const dt of depthTargets) {
          const dd = Math.abs(rawDepth - dt.val);
          if (dd <= depthRadius && dd < bestD) {
            bestD = dd;
            snappedDepth = Number(Math.max(1, Math.min(foamH, dt.val)).toFixed(1));
            depthLabel = dt.label;
          }
        }
      }

      // Choose best point snap OR X/Z face-axis guide snap
      const guides: Array<{ a: THREE.Vector3; b: THREE.Vector3; color: number }> = [];
      let outX = rawX;
      let outZ = rawZ;
      const labels: string[] = [];
      let marker: SnapCandidate | null = null;

      if (bestPoint) {
        const bp = bestPoint as PointCand;
        outX = bp.x;
        outZ = bp.z;
        labels.push(bp.label);
        marker = {
          point: new THREE.Vector3(outX, markerY, outZ),
          kind: bp.kind,
          label: bp.label,
        };
        if (Math.abs(outX) < 0.01) {
          guides.push({
            a: new THREE.Vector3(0, markerY, -halfW),
            b: new THREE.Vector3(0, markerY, halfW),
            color: 0xd97706,
          });
        }
        if (Math.abs(outZ) < 0.01) {
          guides.push({
            a: new THREE.Vector3(-halfL, markerY, 0),
            b: new THREE.Vector3(halfL, markerY, 0),
            color: 0xd97706,
          });
        }
      } else {
        xAxes.sort((a, b) => a.dist - b.dist);
        zAxes.sort((a, b) => a.dist - b.dist);
        const bx = xAxes[0];
        const bz = zAxes[0];
        if (bx) {
          outX = bx.val;
          labels.push(bx.label);
          guides.push({
            a: new THREE.Vector3(bx.val, markerY, bx.z0),
            b: new THREE.Vector3(bx.val, markerY, bx.z1),
            color: 0xd97706,
          });
        }
        if (bz) {
          outZ = bz.val;
          labels.push(bz.label);
          guides.push({
            a: new THREE.Vector3(bz.x0, markerY, bz.val),
            b: new THREE.Vector3(bz.x1, markerY, bz.val),
            color: 0x0284c7,
          });
        }
        if (bx || bz) {
          marker = {
            point: new THREE.Vector3(outX, markerY, outZ),
            kind: 'face-center',
            label: labels.join(' + '),
          };
        }
      }

      if (depthLabel) labels.push(depthLabel);
      if (!marker && snappedDepth === undefined) return null;

      return {
        x: Number(outX.toFixed(2)),
        z: Number(outZ.toFixed(2)),
        depth: snappedDepth,
        label: labels.join(' + '),
        marker,
        guides,
      };
    };

    const distPointToSeg3D = (
      px: number,
      py: number,
      pz: number,
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number
    ) => {
      const vx = bx - ax;
      const vy = by - ay;
      const vz = bz - az;
      const len2 = vx * vx + vy * vy + vz * vz;
      if (len2 < 1e-8) return Math.hypot(px - ax, py - ay, pz - az);
      const t = Math.max(
        0,
        Math.min(1, ((px - ax) * vx + (py - ay) * vy + (pz - az) * vz) / len2)
      );
      return Math.hypot(px - (ax + t * vx), py - (ay + t * vy), pz - (az + t * vz));
    };

    const isEdgePreferred = (
      edgeHits: THREE.Intersection[],
      faceHits: THREE.Intersection[]
    ) =>
      edgeHits.length > 0 &&
      (faceHits.length === 0 || edgeHits[0].distance <= faceHits[0].distance + 1.15);

    const computeLoopCutFromRay = (): {
      axis: LoopCutAxis;
      coord: number;
      coords: number[];
      edgeId?: string;
      faceId?: string;
      targetFaceIds: string[];
      hitPt: THREE.Vector3;
      snapCandidate: SnapCandidate | null;
    } | null => {
      const state = paperMeshRef.current;
      const cam = getActiveCam();
      const edgeHits = raycaster.intersectObjects(
        paperGroup.children.filter((c) => c.userData.kind === 'edge'),
        false
      );
      const faceHits = raycaster.intersectObjects(
        paperGroup.children.filter((c) => c.userData.kind === 'face'),
        false
      );

      let hitPt: THREE.Vector3 | null = null;
      let targetEdgeId: string | undefined;
      let targetFaceId: string | undefined;

      // Always prefer the actual face surface directly under the ray so side walls never snap to an adjacent top facet
      if (faceHits.length > 0) {
        hitPt = faceHits[0].point;
        targetFaceId = faceHits[0].object.userData.id as string;
        const face = state.faces[targetFaceId];
        if (face) {
          let bestD = Infinity;
          for (let i = 0; i < face.vertexIds.length; i++) {
            const aId = face.vertexIds[i];
            const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
            const va = state.vertices[aId];
            const vb = state.vertices[bId];
            if (!va || !vb) continue;
            const d = distPointToSeg3D(hitPt.x, hitPt.y, hitPt.z, va.x, va.y, va.z, vb.x, vb.y, vb.z);
            if (d < bestD) {
              bestD = d;
              targetEdgeId = `e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`;
            }
          }
        }
      } else if (edgeHits.length > 0) {
        hitPt = edgeHits[0].point;
        targetEdgeId = edgeHits[0].object.userData.id as string;
        const eObj = targetEdgeId ? state.edges[targetEdgeId] : undefined;
        if (eObj && eObj.faceIds.length > 0) {
          // Pick the adjacent face most aligned toward the active camera
          const viewDir = new THREE.Vector3().subVectors(cam.position, hitPt).normalize();
          let bestScore = -Infinity;
          for (const fid of eObj.faceIds) {
            const f = state.faces[fid];
            if (!f) continue;
            const b = computeFaceBasis3D(state, f);
            const score = Math.abs(
              b.normal.x * viewDir.x + b.normal.y * viewDir.y + b.normal.z * viewDir.z
            );
            if (score > bestScore) {
              bestScore = score;
              targetFaceId = fid;
            }
          }
        }
      }

      if (!hitPt) return null;

      let axis: LoopCutAxis = 'x';
      const edgeObj = targetEdgeId ? state.edges[targetEdgeId] : undefined;

      if (loopAxisOverrideRef.current !== 'auto') {
        axis = loopAxisOverrideRef.current;
      } else if (edgeObj) {
        const va = state.vertices[edgeObj.v0];
        const vb = state.vertices[edgeObj.v1];
        if (va && vb) {
          const edgeDx = Math.abs(vb.x - va.x);
          const edgeDy = Math.abs(vb.y - va.y);
          const edgeDz = Math.abs(vb.z - va.z);
          if (edgeDx >= edgeDy && edgeDx >= edgeDz) {
            axis = 'x';
          } else if (edgeDy >= edgeDx && edgeDy >= edgeDz) {
            axis = 'y';
          } else {
            axis = 'z';
          }
        }
      }

      const valOfAxis = (v: { x: number; y: number; z: number }, ax: LoopCutAxis) =>
        ax === 'x' ? v.x : ax === 'y' ? v.y : v.z;

      const snapCand = resolveSnapCandidate3D(hitPt, state);
      const effPt = snapCand ? snapCand.point : hitPt;
      const rawCoord = axis === 'x' ? effPt.x : axis === 'y' ? effPt.y : effPt.z;
      const coord = snapCand ? Number(rawCoord.toFixed(2)) : snapCoord(rawCoord);
      const cutCount = Math.max(1, Math.min(24, Math.round(loopCutCountRef.current || 1)));
      const cutMode = loopCutModeRef.current;
      let coords: number[];

      if (cutCount === 1) {
        coords = [coord];
      } else if (cutMode === 'offset') {
        const effStep =
          (Number.isFinite(loopCutOffsetMmRef.current) ? loopCutOffsetMmRef.current : 15) *
          Math.max(0.05, loopCutOffsetScaleRef.current || 1);
        coords = Array.from({ length: cutCount }, (_, k) => Number((coord + k * effStep).toFixed(2)));
      } else {
        // Equal Span subdivision across hovered edge or owning face
        const { innerL, innerW, innerH } = cavityRef.current;
        let minSpan = axis === 'x' ? -innerL / 2 : axis === 'y' ? 0 : -innerW / 2;
        let maxSpan = axis === 'x' ? innerL / 2 : axis === 'y' ? innerH : innerW / 2;

        const faceForSpan =
          (targetFaceId ? state.faces[targetFaceId] : undefined) ??
          (edgeObj?.faceIds[0] ? state.faces[edgeObj.faceIds[0]] : undefined);

        if (edgeObj) {
          const va = state.vertices[edgeObj.v0];
          const vb = state.vertices[edgeObj.v1];
          if (va && vb) {
            const aV = valOfAxis(va, axis);
            const bV = valOfAxis(vb, axis);
            if (Math.abs(bV - aV) > 2) {
              minSpan = Math.min(aV, bV);
              maxSpan = Math.max(aV, bV);
            } else if (faceForSpan) {
              const fVals = faceForSpan.vertexIds
                .map((vid) => state.vertices[vid])
                .filter(Boolean)
                .map((v) => valOfAxis(v, axis));
              if (fVals.length >= 3) {
                minSpan = Math.min(...fVals);
                maxSpan = Math.max(...fVals);
              }
            }
          }
        } else if (faceForSpan) {
          const fVals = faceForSpan.vertexIds
            .map((vid) => state.vertices[vid])
            .filter(Boolean)
            .map((v) => valOfAxis(v, axis));
          if (fVals.length >= 3) {
            minSpan = Math.min(...fVals);
            maxSpan = Math.max(...fVals);
          }
        }

        const span = maxSpan - minSpan;
        coords =
          span > 1
            ? Array.from({ length: cutCount }, (_, k) =>
                Number((minSpan + ((k + 1) / (cutCount + 1)) * span).toFixed(2))
              )
            : [coord];
      }

      const targetFaceIds = getLoopCutTargetFaceIds(state, axis, coord, {
        seedFaceId: targetFaceId,
        scope: loopCutScopeRef.current,
      });

      return {
        axis,
        coord,
        coords,
        edgeId: targetEdgeId,
        faceId: targetFaceId,
        targetFaceIds,
        hitPt: effPt,
        snapCandidate: snapCand,
      };
    };

    const toggleMultiIdSelection = (
      prev: Selection,
      kind: 'face' | 'edge',
      id: string,
      additive: boolean
    ): Selection => {
      if (!additive) return { kind, ids: [id] };
      if (prev?.kind === kind) {
        const exists = prev.ids.includes(id);
        const nextIds = exists ? prev.ids.filter((x) => x !== id) : [...prev.ids, id];
        return nextIds.length > 0 ? { kind, ids: nextIds } : null;
      }
      return { kind, ids: [id] };
    };

    const computeProjectedCutTargetFromRay = (): {
      frame: CutoutProjectionFrameInput;
      isFoldEdge: boolean;
      targetDesc: string;
      snapCandidate: SnapCandidate | null;
      faceId?: string;
    } | null => {
      const state = paperMeshRef.current;
      const cam = getActiveCam();
      const projMode = cutoutProjModeRef.current;

      const edgeHits = raycaster.intersectObjects(
        paperGroup.children.filter((c) => c.userData.kind === 'edge'),
        false
      );
      const faceHits = raycaster.intersectObjects(
        paperGroup.children.filter((c) => c.userData.kind === 'face'),
        false
      );

      if (edgeHits.length === 0 && faceHits.length === 0) return null;

      // Detect interior fold crease edge if cursor hit an edge directly OR landed within 4.5 mm of a 2-face crease
      let foldEdgeId: string | undefined;
      let foldRefPt: THREE.Vector3 | undefined;

      if (projMode === 'auto') {
        if (isEdgePreferred(edgeHits, faceHits)) {
          const eid = edgeHits[0].object.userData.id as string;
          const eObj = state.edges[eid];
          if (eObj && !eObj.isCut && eObj.faceIds.length === 2) {
            foldEdgeId = eid;
            foldRefPt = edgeHits[0].point;
          }
        }
        if (!foldEdgeId && faceHits.length > 0) {
          const fid = faceHits[0].object.userData.id as string;
          const face = state.faces[fid];
          const hitPt = faceHits[0].point;
          if (face) {
            let bestDist = 4.5;
            for (let i = 0; i < face.vertexIds.length; i++) {
              const aId = face.vertexIds[i];
              const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
              const eid = `e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`;
              const eObj = state.edges[eid];
              if (!eObj || eObj.isCut || eObj.faceIds.length !== 2) continue;
              const va = state.vertices[eObj.v0];
              const vb = state.vertices[eObj.v1];
              if (!va || !vb) continue;
              const aV = new THREE.Vector3(va.x, va.y, va.z);
              const bV = new THREE.Vector3(vb.x, vb.y, vb.z);
              const seg = bV.clone().sub(aV);
              const len2 = seg.lengthSq();
              if (len2 < 1e-6) continue;
              const t = Math.max(0, Math.min(1, hitPt.clone().sub(aV).dot(seg) / len2));
              const closest = aV.clone().addScaledVector(seg, t);
              const dist = hitPt.distanceTo(closest);
              if (dist < bestDist) {
                bestDist = dist;
                foldEdgeId = eid;
                foldRefPt = closest;
              }
            }
          }
        }
      }

      if (foldEdgeId && foldRefPt) {
        const eObj = state.edges[foldEdgeId];
        const va = state.vertices[eObj.v0];
        const vb = state.vertices[eObj.v1];
        const fA = state.faces[eObj.faceIds[0]];
        const fB = state.faces[eObj.faceIds[1]];
        if (va && vb && fA && fB) {
          const aV = new THREE.Vector3(va.x, va.y, va.z);
          const bV = new THREE.Vector3(vb.x, vb.y, vb.z);
          const eVec = bV.clone().sub(aV);
          const eLen = eVec.length() || 1;
          const eDir = eVec.clone().divideScalar(eLen);
          const edgeSnap = resolveSnapCandidate3D(foldRefPt, state, { edgeOnlyId: foldEdgeId });
          let centerV: THREE.Vector3;
          let finalSnap: SnapCandidate | null = edgeSnap;
          if (edgeSnap && edgeSnap.kind !== 'grid') {
            centerV = edgeSnap.point.clone();
          } else {
            const rawAlong = foldRefPt.clone().sub(aV).dot(eDir);
            const snappedAlong = Math.max(0, Math.min(eLen, snapCoord(rawAlong)));
            centerV = aV.clone().addScaledVector(eDir, snappedAlong);
            finalSnap =
              snapTargetsRef.current.grid && snapMmRef.current > 0
                ? { point: centerV.clone(), kind: 'grid', label: `Grid ${snapMmRef.current} mm` }
                : null;
          }

          const toCam = cam.position.clone().sub(centerV).normalize();
          const bA = computeFaceBasis3D(state, fA);
          const bB = computeFaceBasis3D(state, fB);
          const nA = new THREE.Vector3(bA.normal.x, bA.normal.y, bA.normal.z);
          const nB = new THREE.Vector3(bB.normal.x, bB.normal.y, bB.normal.z);
          if (nA.dot(toCam) < 0) nA.negate();
          if (nB.dot(toCam) < 0) nB.negate();

          let bisector = nA.clone().add(nB);
          if (bisector.lengthSq() < 1e-4) bisector = toCam.clone();
          else bisector.normalize();

          const frame = buildOrthonormalFrameFromNormal(
            { x: bisector.x, y: bisector.y, z: bisector.z },
            { x: eDir.x, y: eDir.y, z: eDir.z }
          );
          return {
            frame: {
              center: [centerV.x, centerV.y, centerV.z],
              normal: [frame.normal.x, frame.normal.y, frame.normal.z],
              uAxis: [frame.uAxis.x, frame.uAxis.y, frame.uAxis.z],
              vAxis: [frame.vAxis.x, frame.vAxis.y, frame.vAxis.z],
              throughAll: false,
              foldEdgeId,
            },
            isFoldEdge: true,
            targetDesc: `Fold Edge (${fA.id} & ${fB.id})`,
            snapCandidate: finalSnap,
          };
        }
      }

      if (faceHits.length === 0) return null;
      const fHit = faceHits[0];
      const fid = fHit.object.userData.id as string;
      const face = state.faces[fid];
      if (!face) return null;

      const basis = computeFaceBasis3D(state, face);
      const hitPt = fHit.point;
      const toCam = cam.position.clone().sub(hitPt).normalize();

      const faceNormal = new THREE.Vector3(basis.normal.x, basis.normal.y, basis.normal.z);
      if (faceNormal.dot(toCam) < 0) faceNormal.negate();

      const geoSnap = resolveSnapCandidate3D(hitPt, state);
      let snappedPt: THREE.Vector3;
      let finalSnap: SnapCandidate | null = geoSnap;

      if (geoSnap && geoSnap.kind !== 'grid') {
        snappedPt = geoSnap.point.clone();
      } else {
        const rel = hitPt
          .clone()
          .sub(new THREE.Vector3(basis.origin.x, basis.origin.y, basis.origin.z));
        const uVec = new THREE.Vector3(basis.uAxis.x, basis.uAxis.y, basis.uAxis.z);
        const vVec = new THREE.Vector3(basis.vAxis.x, basis.vAxis.y, basis.vAxis.z);
        const uVal = snapCoord(rel.dot(uVec));
        const vVal = snapCoord(rel.dot(vVec));
        snappedPt = new THREE.Vector3(basis.origin.x, basis.origin.y, basis.origin.z)
          .addScaledVector(uVec, uVal)
          .addScaledVector(vVec, vVal);
        if (projMode === 'top') {
          snappedPt.set(snapCoord(hitPt.x), hitPt.y, snapCoord(hitPt.z));
        }
        finalSnap =
          snapTargetsRef.current.grid && snapMmRef.current > 0
            ? { point: snappedPt.clone(), kind: 'grid', label: `Grid ${snapMmRef.current} mm` }
            : null;
      }

      let projN = { x: faceNormal.x, y: faceNormal.y, z: faceNormal.z };
      let uHint = basis.uAxis;
      if (projMode === 'top') {
        projN = { x: 0, y: 1, z: 0 };
        uHint = { x: 1, y: 0, z: 0 };
      } else if (projMode === 'camera') {
        projN = { x: toCam.x, y: toCam.y, z: toCam.z };
        const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
        uHint = { x: camRight.x, y: camRight.y, z: camRight.z };
      }

      const frame = buildOrthonormalFrameFromNormal(projN, uHint);
      return {
        frame: {
          center: [snappedPt.x, snappedPt.y, snappedPt.z],
          normal: [frame.normal.x, frame.normal.y, frame.normal.z],
          uAxis: [frame.uAxis.x, frame.uAxis.y, frame.uAxis.z],
          vAxis: [frame.vAxis.x, frame.vAxis.y, frame.vAxis.z],
          throughAll: projMode === 'top' || (projMode === 'auto' && Math.abs(faceNormal.y) > 0.85),
        },
        isFoldEdge: false,
        targetDesc: `Face ${fid}`,
        snapCandidate: finalSnap,
        faceId: fid,
      };
    };

    const findNearestVertexHit = (
      state: CompartmentMeshState,
      filter?: (vertexId: string) => boolean
    ): {
      vertexId: string;
      pos: THREE.Vector3;
      normal: THREE.Vector3;
      sharedFaceCount: number;
    } | null => {
      const faceHits = raycaster.intersectObjects(
        paperGroup.children.filter((c) => c.userData.kind === 'face'),
        false
      );
      const edgeHits = raycaster.intersectObjects(
        paperGroup.children.filter((c) => c.userData.kind === 'edge'),
        false
      );
      const refPt = faceHits[0]?.point ?? edgeHits[0]?.point ?? null;
      const spanScale = getCameraSpanScale();
      const maxRayDistMm = Math.max(4.5, Math.min(28, spanScale * 0.055));
      const maxRefDistMm = Math.max(7.0, Math.min(36, spanScale * 0.08));

      let bestId: string | null = null;
      let bestScore = Infinity;
      const ray = raycaster.ray;
      const tmp = new THREE.Vector3();

      for (const [vid, v] of Object.entries(state.vertices)) {
        if (filter && !filter(vid)) continue;
        tmp.set(v.x, v.y, v.z);
        const rayDist = ray.distanceToPoint(tmp);
        if (rayDist > maxRayDistMm) continue;
        if (refPt) {
          const refDist = refPt.distanceTo(tmp);
          if (refDist > maxRefDistMm) continue;
          const score = refDist * 0.7 + rayDist * 0.3;
          if (score < bestScore) {
            bestScore = score;
            bestId = vid;
          }
        } else if (rayDist < bestScore) {
          bestScore = rayDist;
          bestId = vid;
        }
      }
      if (!bestId) return null;
      const v = state.vertices[bestId];
      if (!v) return null;
      const avgNormal = new THREE.Vector3(0, 0, 0);
      let sharedFaceCount = 0;
      for (const face of Object.values(state.faces)) {
        if (!face.vertexIds.includes(bestId)) continue;
        sharedFaceCount++;
        const basis = computeFaceBasis3D(state, face);
        avgNormal.add(new THREE.Vector3(basis.normal.x, basis.normal.y, basis.normal.z));
      }
      if (avgNormal.lengthSq() < 1e-6) {
        avgNormal.set(0, 1, 0);
      } else {
        avgNormal.normalize();
      }
      return {
        vertexId: bestId,
        pos: new THREE.Vector3(v.x, v.y, v.z),
        normal: avgNormal,
        sharedFaceCount,
      };
    };

    const handlePointerMove = (ev: PointerEvent) => {
      // Skip expensive raycasting & hover updates while orbiting/panning/dragging gizmo
      if (transform.dragging || ev.buttons !== 0) {
        if (renderer.domElement.style.cursor !== '') renderer.domElement.style.cursor = '';
        return;
      }
      const now = performance.now();
      if (now - lastHoverTick < 24) return;
      lastHoverTick = now;

      updatePointer(ev);
      updateLineThresholdForCamera();
      raycaster.setFromCamera(pointer, getActiveCam());

      const clearHoverPreviewIfNeeded = () => {
        if (previewGroup.children.length > 0 || lastHoverSigRef.current !== '') {
          disposeGroup(previewGroup);
          lastHoverSigRef.current = '';
          requestRender();
        }
        if (snapMarkerGroup.children.length > 0) {
          disposeGroup(snapMarkerGroup);
          requestRender();
        }
        setActiveSnapLabelSafe('');
      };

      const resolveSymmetrizeDirFromRay = (): {
        dir: SymmetrizeDirection;
        minX: number;
        maxX: number;
        minY: number;
        maxY: number;
        minZ: number;
        maxZ: number;
      } | null => {
        const state = paperMeshRef.current;
        const verts = Object.values(state.vertices);
        const { innerL, innerW, cavityH } = cavityRef.current;
        let minX = -innerL * 0.5;
        let maxX = innerL * 0.5;
        let minY = 0;
        let maxY = Math.max(20, cavityH * 0.6);
        let minZ = -innerW * 0.5;
        let maxZ = innerW * 0.5;
        if (verts.length > 0) {
          minX = Math.min(...verts.map((v) => v.x));
          maxX = Math.max(...verts.map((v) => v.x));
          minY = Math.min(...verts.map((v) => v.y));
          maxY = Math.max(...verts.map((v) => v.y));
          minZ = Math.min(...verts.map((v) => v.z));
          maxZ = Math.max(...verts.map((v) => v.z));
        }
        const planeY = getActualDeckY(state);
        const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
        const hit = new THREE.Vector3();
        const didHit = raycaster.ray.intersectPlane(floorPlane, hit);
        if (!didHit) {
          // Fallback: sample point at target distance along camera ray
          const dist = Math.max(40, getActiveCam().position.distanceTo(orbit.target));
          hit.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, dist);
        }
        const dir: SymmetrizeDirection =
          Math.abs(hit.x) <= Math.abs(hit.z)
            ? hit.x >= 0
              ? '+x-to--x'
              : '-x-to-+x'
            : hit.z >= 0
              ? '+z-to--z'
              : '-z-to-+z';
        return { dir, minX, maxX, minY, maxY, minZ, maxZ };
      };

      if (modeRef.current === 'paper' && !paperMeshRef.current.isConfirmed) {
        const currentTool = toolRef.current;

        if (currentTool === 'symmetrize') {
          lastLoopPreviewRef.current = null;
          disposeGroup(snapMarkerGroup);
          setActiveSnapLabelSafe('');
          const symInfo = resolveSymmetrizeDirFromRay();
          if (symInfo) {
            const { dir, minX, maxX, minY, maxY, minZ, maxZ } = symInfo;
            hoveredSymDirRef.current = dir;
            const spanX = Math.max(cavityRef.current.innerL, maxX - minX, 80);
            const spanZ = Math.max(cavityRef.current.innerW, maxZ - minZ, 80);
            const pMinY = Math.min(0, minY) - 4;
            const pMaxY = Math.max(maxY + 14, getActualDeckY(paperMeshRef.current) + 18, 28);
            const padX = Math.max(spanX * 0.65, 55);
            const padZ = Math.max(spanZ * 0.65, 55);
            const sig = `sym:${dir}:${padX.toFixed(0)}:${padZ.toFixed(0)}:${pMaxY.toFixed(0)}`;

            if (sig !== lastHoverSigRef.current) {
              disposeGroup(previewGroup);
              lastHoverSigRef.current = sig;

              const isXPlane = dir === '+x-to--x' || dir === '-x-to-+x';
              const keepSign = dir === '+x-to--x' || dir === '+z-to--z' ? 1 : -1;

              // Draw both X=0 (YZ) and Z=0 (XY) reference planes; highlight active mirror plane
              const buildPlaneQuad = (axis: 'x' | 'z', isActive: boolean) => {
                const pts =
                  axis === 'x'
                    ? [
                        new THREE.Vector3(0, pMinY, -padZ),
                        new THREE.Vector3(0, pMinY, padZ),
                        new THREE.Vector3(0, pMaxY, padZ),
                        new THREE.Vector3(0, pMaxY, -padZ),
                      ]
                    : [
                        new THREE.Vector3(-padX, pMinY, 0),
                        new THREE.Vector3(padX, pMinY, 0),
                        new THREE.Vector3(padX, pMaxY, 0),
                        new THREE.Vector3(-padX, pMaxY, 0),
                      ];

                const lineGeom = new THREE.BufferGeometry().setFromPoints(pts);
                const line = new THREE.LineLoop(
                  lineGeom,
                  new THREE.LineBasicMaterial({
                    color: isActive ? 0x0284c7 : 0x64748b,
                    transparent: !isActive,
                    opacity: isActive ? 1 : 0.45,
                  })
                );
                line.renderOrder = isActive ? 32 : 20;
                previewGroup.add(line);

                if (isActive) {
                  const posArr = new Float32Array([
                    pts[0].x, pts[0].y, pts[0].z,
                    pts[1].x, pts[1].y, pts[1].z,
                    pts[2].x, pts[2].y, pts[2].z,
                    pts[0].x, pts[0].y, pts[0].z,
                    pts[2].x, pts[2].y, pts[2].z,
                    pts[3].x, pts[3].y, pts[3].z,
                  ]);
                  const planeGeo = new THREE.BufferGeometry();
                  planeGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
                  planeGeo.computeVertexNormals();
                  const planeMesh = new THREE.Mesh(
                    planeGeo,
                    new THREE.MeshStandardMaterial({
                      color: 0x0284c7,
                      roughness: 0.72,
                      metalness: 0.0,
                      transparent: true,
                      opacity: 0.16,
                      side: THREE.DoubleSide,
                      depthWrite: false,
                    })
                  );
                  planeMesh.renderOrder = 28;
                  previewGroup.add(planeMesh);
                }
              };

              buildPlaneQuad('x', isXPlane);
              buildPlaneQuad('z', !isXPlane);

              // Source keep-side shaded region on floor plane
              const deckY = getActualDeckY(paperMeshRef.current) + 0.35;
              const srcPts = isXPlane
                ? [
                    new THREE.Vector3(0, deckY, -padZ * 0.85),
                    new THREE.Vector3(keepSign * padX * 0.85, deckY, -padZ * 0.85),
                    new THREE.Vector3(keepSign * padX * 0.85, deckY, padZ * 0.85),
                    new THREE.Vector3(0, deckY, padZ * 0.85),
                  ]
                : [
                    new THREE.Vector3(-padX * 0.85, deckY, 0),
                    new THREE.Vector3(padX * 0.85, deckY, 0),
                    new THREE.Vector3(padX * 0.85, deckY, keepSign * padZ * 0.85),
                    new THREE.Vector3(-padX * 0.85, deckY, keepSign * padZ * 0.85),
                  ];
              const srcGeo = new THREE.BufferGeometry();
              srcGeo.setAttribute(
                'position',
                new THREE.Float32BufferAttribute(
                  [
                    srcPts[0].x, srcPts[0].y, srcPts[0].z,
                    srcPts[1].x, srcPts[1].y, srcPts[1].z,
                    srcPts[2].x, srcPts[2].y, srcPts[2].z,
                    srcPts[0].x, srcPts[0].y, srcPts[0].z,
                    srcPts[2].x, srcPts[2].y, srcPts[2].z,
                    srcPts[3].x, srcPts[3].y, srcPts[3].z,
                  ],
                  3
                )
              );
              srcGeo.computeVertexNormals();
              const srcMesh = new THREE.Mesh(
                srcGeo,
                new THREE.MeshStandardMaterial({
                  color: 0x059669,
                  roughness: 0.78,
                  metalness: 0.0,
                  transparent: true,
                  opacity: 0.11,
                  side: THREE.DoubleSide,
                  depthWrite: false,
                })
              );
              srcMesh.renderOrder = 25;
              previewGroup.add(srcMesh);

              // 3D Arrow from Keep Source Half across Mirror Plane into Target Half
              const arrowY = Math.max(deckY + 8, pMaxY * 0.55);
              const arrowHalf = Math.min(34, (isXPlane ? padX : padZ) * 0.45);
              const dirVec = isXPlane
                ? new THREE.Vector3(-keepSign, 0, 0)
                : new THREE.Vector3(0, 0, -keepSign);
              const arrowStart = dirVec.clone().multiplyScalar(-arrowHalf).add(new THREE.Vector3(0, arrowY, 0));
              const arrowLen = arrowHalf * 2;
              const headLen = 6.5;
              const shaftLen = Math.max(4, arrowLen - headLen);
              const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
              const arrowMat = new THREE.MeshStandardMaterial({
                color: 0x0284c7,
                roughness: 0.48,
                metalness: 0.08,
                depthTest: false,
              });
              const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, shaftLen, 12), arrowMat);
              shaft.quaternion.copy(quat);
              shaft.position.copy(arrowStart).addScaledVector(dirVec, shaftLen * 0.5);
              shaft.renderOrder = 35;
              previewGroup.add(shaft);

              const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, headLen, 16), arrowMat);
              cone.quaternion.copy(quat);
              cone.position.copy(arrowStart).addScaledVector(dirVec, shaftLen + headLen * 0.5);
              cone.renderOrder = 36;
              previewGroup.add(cone);

              requestRender();
            }

            const meta = SYMMETRIZE_DIRECTIONS.find((d) => d.id === dir);
            renderer.domElement.style.cursor = 'pointer';
            setHoverInfoSafe(
              `Symmetrize ${meta?.label ?? dir}: ${meta?.desc ?? ''} — Left-click to mirror & weld`
            );
            return;
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('');
          return;
        }

        if (currentTool === 'loop-cut') {
          lastLoopPreviewRef.current = null;
          const target = computeLoopCutFromRay();

          if (target) {
            const { axis, coord, coords, edgeId: targetEdgeId, faceId: targetFaceId, snapCandidate } = target;
            renderSnapMarker3D(snapCandidate);
            setActiveSnapLabelSafe(snapCandidate?.label ?? '');
            const state = paperMeshRef.current;
            const edgeObj = targetEdgeId ? state.edges[targetEdgeId] : undefined;
            const targetFace = targetFaceId ? state.faces[targetFaceId] : undefined;
            const scope = loopCutScopeRef.current;
            lastLoopPreviewRef.current = { axis, coord, coords, edgeId: targetEdgeId, faceId: targetFaceId };
            const paperT = Math.max(
              0.2,
              Math.min(6.0, state.paperThicknessMm ?? Math.min(boardThicknessRef.current, 3.0))
            );
            const halfT = paperT >= 0.35 ? paperT * 0.5 : 0;
            const ribbonLift = halfT + 0.42;
            const liftSigns = paperT >= 0.35 ? [1, -1] : [1];
            const sig = `loop:${scope}:${axis}:${targetFaceId ?? ''}:${paperT.toFixed(2)}:${coords.map((c) => c.toFixed(2)).join(',')}:${targetEdgeId ?? ''}`;

            if (sig !== lastHoverSigRef.current) {
              disposeGroup(previewGroup);
              lastHoverSigRef.current = sig;

              const pushRibbonQuad = (
                outPos: number[],
                ax: number,
                ay: number,
                az: number,
                bx: number,
                by: number,
                bz: number,
                nx: number,
                ny: number,
                nz: number,
                halfW: number
              ) => {
                const dx = bx - ax;
                const dy = by - ay;
                const dz = bz - az;
                const len = Math.hypot(dx, dy, dz);
                if (len < 1e-4) return;
                const ux = dx / len;
                const uy = dy / len;
                const uz = dz / len;
                let sx = ny * uz - nz * uy;
                let sy = nz * ux - nx * uz;
                let sz = nx * uy - ny * ux;
                const sLen = Math.hypot(sx, sy, sz);
                if (sLen < 1e-4) return;
                sx = (sx / sLen) * halfW;
                sy = (sy / sLen) * halfW;
                sz = (sz / sLen) * halfW;
                const p0x = ax - sx;
                const p0y = ay - sy;
                const p0z = az - sz;
                const p1x = ax + sx;
                const p1y = ay + sy;
                const p1z = az + sz;
                const p2x = bx + sx;
                const p2y = by + sy;
                const p2z = bz + sz;
                const p3x = bx - sx;
                const p3y = by - sy;
                const p3z = bz - sz;
                outPos.push(
                  p0x, p0y, p0z, p2x, p2y, p2z, p1x, p1y, p1z,
                  p0x, p0y, p0z, p3x, p3y, p3z, p2x, p2y, p2z
                );
              };

              if (edgeObj) {
                const va = state.vertices[edgeObj.v0];
                const vb = state.vertices[edgeObj.v1];
                if (va && vb) {
                  let enx = 0;
                  let eny = 0;
                  let enz = 0;
                  for (const fid of edgeObj.faceIds) {
                    const f = state.faces[fid];
                    if (!f) continue;
                    const bn = computeFaceBasis3D(state, f).normal;
                    enx += bn.x;
                    eny += bn.y;
                    enz += bn.z;
                  }
                  const enLen = Math.hypot(enx, eny, enz);
                  if (enLen > 0.1) {
                    enx /= enLen;
                    eny /= enLen;
                    enz /= enLen;
                  } else if (targetFace) {
                    const bn = computeFaceBasis3D(state, targetFace).normal;
                    enx = bn.x;
                    eny = bn.y;
                    enz = bn.z;
                  } else {
                    enx = 0;
                    eny = 1;
                    enz = 0;
                  }
                  let maxDot = 1.0;
                  for (const fid of edgeObj.faceIds) {
                    const f = state.faces[fid];
                    if (!f) continue;
                    const bn = computeFaceBasis3D(state, f).normal;
                    const d = Math.abs(enx * bn.x + eny * bn.y + enz * bn.z);
                    if (d > 0.25 && d < maxDot) maxDot = d;
                  }
                  const edgeLift = halfT / maxDot + 0.42;
                  const edgeFillPos: number[] = [];
                  const edgeCorePos: number[] = [];
                  for (const sign of liftSigns) {
                    const l = sign * edgeLift;
                    const ax = va.x + enx * l;
                    const ay = va.y + eny * l;
                    const az = va.z + enz * l;
                    const bx = vb.x + enx * l;
                    const by = vb.y + eny * l;
                    const bz = vb.z + enz * l;
                    pushRibbonQuad(edgeFillPos, ax, ay, az, bx, by, bz, enx * sign, eny * sign, enz * sign, 0.52);
                    edgeCorePos.push(ax, ay, az, bx, by, bz);
                  }
                  if (edgeFillPos.length > 0) {
                    const fg = new THREE.BufferGeometry();
                    fg.setAttribute('position', new THREE.Float32BufferAttribute(edgeFillPos, 3));
                    fg.computeVertexNormals();
                    const fm = new THREE.Mesh(
                      fg,
                      new THREE.MeshStandardMaterial({
                        color: 0xd97706,
                        roughness: 0.72,
                        metalness: 0.0,
                        side: paperT >= 0.35 ? THREE.FrontSide : THREE.DoubleSide,
                        depthWrite: false,
                        polygonOffset: true,
                        polygonOffsetFactor: -3,
                        polygonOffsetUnits: -3,
                      })
                    );
                    fm.renderOrder = 32;
                    previewGroup.add(fm);
                  }
                  if (edgeCorePos.length > 0) {
                    const cg = new THREE.BufferGeometry();
                    cg.setAttribute('position', new THREE.Float32BufferAttribute(edgeCorePos, 3));
                    const cl = new THREE.LineSegments(
                      cg,
                      new THREE.LineBasicMaterial({
                        color: 0x92400e,
                        polygonOffset: true,
                        polygonOffsetFactor: -4,
                        polygonOffsetUnits: -4,
                      })
                    );
                    cl.renderOrder = 33;
                    previewGroup.add(cl);
                  }
                }
              }

              const segs = computeLoopCutPreviewSegments(state, axis, coords, {
                seedFaceId: targetFaceId,
                scope,
                normalOffsetMm: 0,
              });
              if (segs.length > 0) {
                const ribbonPos: number[] = [];
                const corePos: number[] = [];
                for (const s of segs) {
                  for (const sign of liftSigns) {
                    const l = sign * ribbonLift;
                    const ax = s.a.x + s.normal.x * l;
                    const ay = s.a.y + s.normal.y * l;
                    const az = s.a.z + s.normal.z * l;
                    const bx = s.b.x + s.normal.x * l;
                    const by = s.b.y + s.normal.y * l;
                    const bz = s.b.z + s.normal.z * l;
                    pushRibbonQuad(
                      ribbonPos,
                      ax, ay, az,
                      bx, by, bz,
                      s.normal.x * sign, s.normal.y * sign, s.normal.z * sign,
                      0.45
                    );
                    corePos.push(ax, ay, az, bx, by, bz);
                  }
                }
                if (ribbonPos.length > 0) {
                  const ribGeom = new THREE.BufferGeometry();
                  ribGeom.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPos, 3));
                  ribGeom.computeVertexNormals();
                  const ribMesh = new THREE.Mesh(
                    ribGeom,
                    new THREE.MeshStandardMaterial({
                      color: 0x0284c7,
                      roughness: 0.7,
                      metalness: 0.0,
                      side: paperT >= 0.35 ? THREE.FrontSide : THREE.DoubleSide,
                      depthWrite: false,
                      polygonOffset: true,
                      polygonOffsetFactor: -3,
                      polygonOffsetUnits: -3,
                    })
                  );
                  ribMesh.renderOrder = 30;
                  previewGroup.add(ribMesh);
                }
                if (corePos.length > 0) {
                  const segGeom = new THREE.BufferGeometry();
                  segGeom.setAttribute('position', new THREE.Float32BufferAttribute(corePos, 3));
                  const coreLine = new THREE.LineSegments(
                    segGeom,
                    new THREE.LineBasicMaterial({
                      color: 0x0c4a6e,
                      polygonOffset: true,
                      polygonOffsetFactor: -4,
                      polygonOffsetUnits: -4,
                    })
                  );
                  coreLine.renderOrder = 31;
                  previewGroup.add(coreLine);
                }
              }

              // Crisp blueprint outline of target faces (no glowing polygon fill)
              const affectedFaceIds = Array.from(new Set(segs.map((s) => s.faceId)));
              if (affectedFaceIds.length > 0) {
                const ringPos: number[] = [];
                const borderLift = halfT + 0.24;
                for (const fid of affectedFaceIds) {
                  const f = state.faces[fid];
                  if (!f || f.vertexIds.length < 3) continue;
                  const b = computeFaceBasis3D(state, f);
                  const pts = f.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
                  if (pts.length < 3) continue;
                  for (const sign of liftSigns) {
                    const bl = sign * borderLift;
                    for (let i = 0; i < pts.length; i++) {
                      const va = pts[i];
                      const vb = pts[(i + 1) % pts.length];
                      ringPos.push(
                        va.x + b.normal.x * bl, va.y + b.normal.y * bl, va.z + b.normal.z * bl,
                        vb.x + b.normal.x * bl, vb.y + b.normal.y * bl, vb.z + b.normal.z * bl
                      );
                    }
                  }
                }
                if (ringPos.length > 0) {
                  const rGeom = new THREE.BufferGeometry();
                  rGeom.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
                  const rLines = new THREE.LineSegments(
                    rGeom,
                    new THREE.LineBasicMaterial({
                      color: 0x0369a1,
                      transparent: true,
                      opacity: 0.78,
                      polygonOffset: true,
                      polygonOffsetFactor: -3,
                      polygonOffsetUnits: -3,
                    })
                  );
                  rLines.renderOrder = 24;
                  previewGroup.add(rLines);
                }
              }

              requestRender();
            }
            const scopeTag =
              scope === 'face' ? 'Single Face' : scope === 'global' ? 'Whole Body' : 'Loop Ring';
            renderer.domElement.style.cursor = 'crosshair';
            setHoverInfoSafe(
              coords.length > 1
                ? `${scopeTag} Loop Cut ×${coords.length} (${axis.toUpperCase()} ${loopCutModeRef.current === 'span' ? 'Equal Span' : 'Offset Array'}) — Left-click to split · [ / ] adjust cuts`
                : `${scopeTag} Loop Cut (${axis.toUpperCase()} = ${coord.toFixed(1)} mm) — Left-click to split · [ / ] adjust cuts`
            );
            return;
          }

          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('');
          return;
        }

        if (currentTool === 'corner-relief') {
          lastLoopPreviewRef.current = null;
          const hit = findNearestVertexHit(paperMeshRef.current);
          if (hit) {
            const r = cornerReliefRadiusRef.current;
            const sig = `crelief:${hit.vertexId}:${r.toFixed(2)}`;
            renderSnapMarker3D({
              point: hit.pos.clone(),
              kind: 'vertex',
              label: `Vertex ${hit.vertexId}`,
            });
            setActiveSnapLabelSafe(`Vertex ${hit.vertexId}`);
            if (sig !== lastHoverSigRef.current) {
              disposeGroup(previewGroup);
              lastHoverSigRef.current = sig;
              const uHint =
                Math.abs(hit.normal.y) > 0.85
                  ? new THREE.Vector3(1, 0, 0)
                  : new THREE.Vector3(0, 1, 0);
              const uAxis = new THREE.Vector3().crossVectors(uHint, hit.normal).normalize();
              const vAxis = new THREE.Vector3().crossVectors(hit.normal, uAxis).normalize();
              const lift = hit.pos.clone().addScaledVector(hit.normal, 0.55);
              const ringPts = Array.from({ length: 32 }, (_, i) => {
                const a = (i / 32) * Math.PI * 2;
                return lift
                  .clone()
                  .addScaledVector(uAxis, Math.cos(a) * r)
                  .addScaledVector(vAxis, Math.sin(a) * r);
              });
              previewGroup.add(
                new THREE.LineLoop(
                  new THREE.BufferGeometry().setFromPoints(ringPts),
                  new THREE.LineBasicMaterial({ color: 0xf59e0b })
                )
              );
              const dot = new THREE.Mesh(
                new THREE.SphereGeometry(Math.max(0.8, Math.min(1.8, r * 0.35)), 12, 12),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b })
              );
              dot.position.copy(lift);
              previewGroup.add(dot);
              requestRender();
            }
            renderer.domElement.style.cursor = 'crosshair';
            setHoverInfoSafe(
              `Corner Relief at ${hit.vertexId} (${hit.sharedFaceCount} face${hit.sharedFaceCount === 1 ? '' : 's'}) · R${r.toFixed(1)} mm`
            );
            return;
          }
          if (snapMarkerGroup.children.length > 0) {
            disposeGroup(snapMarkerGroup);
            setActiveSnapLabelSafe('');
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('Hover a corner vertex to place a circular relief cut');
          return;
        }

        if (currentTool === 'circle-cut' || currentTool === 'rect-cut') {
          lastLoopPreviewRef.current = null;
          const target = computeProjectedCutTargetFromRay();
          if (target) {
            const { frame, isFoldEdge, targetDesc, snapCandidate } = target;
            renderSnapMarker3D(snapCandidate);
            setActiveSnapLabelSafe(snapCandidate?.label ?? '');
            const cVec = new THREE.Vector3(...frame.center);
            const nVec = new THREE.Vector3(...frame.normal);
            const uVec = new THREE.Vector3(...frame.uAxis);
            const vVec = new THREE.Vector3(...frame.vAxis);

            const isCircle = currentTool === 'circle-cut';
            const r = circleDiameterRef.current / 2;
            const rs = rectCutSizeRef.current;
            const sig = isCircle
              ? `pcirc:${frame.center.map((n) => n.toFixed(1)).join(',')}:${frame.normal.map((n) => n.toFixed(2)).join(',')}:${frame.foldEdgeId ?? ''}:${r.toFixed(1)}`
              : `prect:${frame.center.map((n) => n.toFixed(1)).join(',')}:${frame.normal.map((n) => n.toFixed(2)).join(',')}:${rs.width.toFixed(1)}:${rs.depth.toFixed(1)}`;

            if (sig !== lastHoverSigRef.current) {
              disposeGroup(previewGroup);
              lastHoverSigRef.current = sig;

              if (isCircle && isFoldEdge && frame.foldEdgeId) {
                // Draw true 2D-circle semicircular arcs wrapped cleanly onto BOTH adjacent faces
                const fe = paperMeshRef.current.edges[frame.foldEdgeId];
                const fA = fe ? paperMeshRef.current.faces[fe.faceIds[0]] : undefined;
                const fB = fe ? paperMeshRef.current.faces[fe.faceIds[1]] : undefined;
                const va = fe ? paperMeshRef.current.vertices[fe.v0] : undefined;
                const vb = fe ? paperMeshRef.current.vertices[fe.v1] : undefined;
                if (fe && fA && fB && va && vb) {
                  const eDir = new THREE.Vector3(vb.x - va.x, vb.y - va.y, vb.z - va.z).normalize();
                  if (eDir.dot(uVec) < 0) eDir.negate();
                  const arcMat = new THREE.LineBasicMaterial({ color: 0x0891b2 });
                  for (const faceItem of [fA, fB]) {
                    const b = computeFaceBasis3D(paperMeshRef.current, faceItem);
                    const fNorm = new THREE.Vector3(b.normal.x, b.normal.y, b.normal.z);
                    if (fNorm.dot(nVec) < 0) fNorm.negate();
                    const fPts = faceItem.vertexIds
                      .map((vid) => paperMeshRef.current.vertices[vid])
                      .filter(Boolean);
                    const fCent = new THREE.Vector3(
                      fPts.reduce((s, p) => s + p.x, 0) / Math.max(1, fPts.length),
                      fPts.reduce((s, p) => s + p.y, 0) / Math.max(1, fPts.length),
                      fPts.reduce((s, p) => s + p.z, 0) / Math.max(1, fPts.length)
                    );
                    const intoFace = new THREE.Vector3().crossVectors(fNorm, eDir).normalize();
                    if (intoFace.dot(fCent.clone().sub(cVec)) < 0) intoFace.negate();
                    const arcPts: THREE.Vector3[] = [];
                    const segs = 28;
                    for (let i = 0; i <= segs; i++) {
                      const ang = (i / segs) * Math.PI;
                      arcPts.push(
                        cVec
                          .clone()
                          .addScaledVector(eDir, Math.cos(ang) * r)
                          .addScaledVector(intoFace, Math.sin(ang) * r)
                          .addScaledVector(fNorm, 0.48)
                      );
                    }
                    previewGroup.add(
                      new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts), arcMat)
                    );
                  }
                }
              } else {
                const lift = cVec.clone().addScaledVector(nVec, 0.5);
                let loopPts2D: Array<{ x: number; y: number }>;
                if (isCircle) {
                  loopPts2D = Array.from({ length: 40 }, (_, i) => {
                    const a = (i / 40) * Math.PI * 2;
                    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
                  });
                } else {
                  loopPts2D = buildRoundedRectLoop2D(rs.width, rs.depth, rs.cornerRadius, 5);
                }

                const pts3D = loopPts2D.map((p) =>
                  lift.clone().addScaledVector(uVec, p.x).addScaledVector(vVec, p.y)
                );
                const geom = new THREE.BufferGeometry().setFromPoints(pts3D);
                const mat = new THREE.LineBasicMaterial({
                  color: isFoldEdge ? 0x0891b2 : 0xdc2626,
                });
                previewGroup.add(new THREE.LineLoop(geom, mat));
              }

              // Draw projection axis ray indicator
              const rayGeom = new THREE.BufferGeometry().setFromPoints([
                cVec.clone().addScaledVector(nVec, -6),
                cVec.clone().addScaledVector(nVec, 10),
              ]);
              previewGroup.add(
                new THREE.Line(rayGeom, new THREE.LineBasicMaterial({ color: 0x0284c7 }))
              );

              // Highlight fold edge when sharing across perpendicular faces
              if (frame.foldEdgeId) {
                const fe = paperMeshRef.current.edges[frame.foldEdgeId];
                if (fe) {
                  const va = paperMeshRef.current.vertices[fe.v0];
                  const vb = paperMeshRef.current.vertices[fe.v1];
                  if (va && vb) {
                    const eGeo = new THREE.BufferGeometry().setFromPoints([
                      new THREE.Vector3(va.x, va.y, va.z).addScaledVector(nVec, 0.4),
                      new THREE.Vector3(vb.x, vb.y, vb.z).addScaledVector(nVec, 0.4),
                    ]);
                    previewGroup.add(
                      new THREE.Line(eGeo, new THREE.LineBasicMaterial({ color: 0xf59e0b }))
                    );
                  }
                }
              }
              requestRender();
            }

            renderer.domElement.style.cursor = 'crosshair';
            setHoverInfoSafe(
              isCircle
                ? `${isFoldEdge ? 'True-2D Fold Circle' : 'Projected Circle'} on ${targetDesc} · Ø${(r * 2).toFixed(1)} mm${
                    snapCandidate ? ` · Snap: ${snapCandidate.label}` : ''
                  }`
                : `${
                    isFoldEdge
                      ? 'Projected 45° Fold Share'
                      : rectCutEditableRef.current && rs.cornerRadius <= 0.15
                        ? 'Editable Hole Edges'
                        : 'Projected Rect'
                  } on ${targetDesc} · ${rs.width.toFixed(0)}×${rs.depth.toFixed(0)} mm${
                    snapCandidate ? ` · Snap: ${snapCandidate.label}` : ''
                  }`
            );
            return;
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('');
          return;
        }

        if (currentTool === 'slot-cut') {
          lastLoopPreviewRef.current = null;
          const state = paperMeshRef.current;
          const edgeHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'edge'),
            false
          );
          const faceHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'face'),
            false
          );
          let edgeId: string | null = null;
          let faceId: string | null = null;
          let rawPt: THREE.Vector3 | null = null;
          if (edgeHits.length > 0 && (faceHits.length === 0 || edgeHits[0].distance <= faceHits[0].distance + 2.5)) {
            edgeId = edgeHits[0].object.userData.id as string;
            rawPt = edgeHits[0].point.clone();
            const eObj = state.edges[edgeId];
            if (eObj && eObj.faceIds.length > 0) {
              const camPos = getActiveCam().position;
              const toCam = camPos.clone().sub(rawPt).normalize();
              let bestDot = -Infinity;
              for (const fid of eObj.faceIds) {
                const f = state.faces[fid];
                if (!f) continue;
                const b = computeFaceBasis3D(state, f);
                const d = Math.abs(b.normal.x * toCam.x + b.normal.y * toCam.y + b.normal.z * toCam.z);
                if (d > bestDot) {
                  bestDot = d;
                  faceId = fid;
                }
              }
            }
          } else if (faceHits.length > 0) {
            faceId = faceHits[0].object.userData.id as string;
            const face = state.faces[faceId];
            const hitPt = faceHits[0].point;
            if (face) {
              let bestD = 14;
              for (let i = 0; i < face.vertexIds.length; i++) {
                const aId = face.vertexIds[i];
                const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
                const va = state.vertices[aId];
                const vb = state.vertices[bId];
                if (!va || !vb) continue;
                const d = distPointToSeg3D(hitPt.x, hitPt.y, hitPt.z, va.x, va.y, va.z, vb.x, vb.y, vb.z);
                if (d < bestD) {
                  bestD = d;
                  edgeId = `e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`;
                  rawPt = hitPt.clone();
                }
              }
            }
          }

          if (edgeId && faceId && rawPt && state.edges[edgeId] && state.faces[faceId]) {
            const eObj = state.edges[edgeId];
            const va = state.vertices[eObj.v0];
            const vb = state.vertices[eObj.v1];
            if (va && vb) {
              const aV = new THREE.Vector3(va.x, va.y, va.z);
              const bV = new THREE.Vector3(vb.x, vb.y, vb.z);
              const eVec = bV.clone().sub(aV);
              const eLen = eVec.length() || 1;
              const edgeSnap = resolveSnapCandidate3D(rawPt, state, { edgeOnlyId: edgeId });
              const projPt = edgeSnap && edgeSnap.kind !== 'grid' ? edgeSnap.point : rawPt;
              renderSnapMarker3D(edgeSnap);
              setActiveSnapLabelSafe(edgeSnap?.label ?? '');
              let tAlong = projPt.clone().sub(aV).dot(eVec) / (eLen * eLen);
              if ((!edgeSnap || edgeSnap.kind === 'grid') && snapMmRef.current > 0) {
                tAlong = snapCoord(tAlong * eLen) / eLen;
              }
              tAlong = Math.max(0.04, Math.min(0.96, tAlong));
              const slotDepth = slotDepthMmRef.current;
              const srcBodyId = slotThicknessSourceBodyIdRef.current;
              const geom3D = resolveEdgeSlotGeometry3D(
                state,
                {
                  id: 'preview',
                  edgeId,
                  faceId,
                  tAlongEdge: tAlong,
                  depthMm: slotDepth,
                  thicknessSourceBodyId: srcBodyId,
                  fallbackThicknessMm: state.paperThicknessMm ?? 1.5,
                },
                paperBodiesRef.current
              );
              if (geom3D.ok) {
                const sig = `slot:${edgeId}:${faceId}:${geom3D.posMmFromV0.toFixed(2)}:${geom3D.widthMm.toFixed(2)}:${geom3D.depthMm.toFixed(1)}`;
                if (sig !== lastHoverSigRef.current) {
                  disposeGroup(previewGroup);
                  lastHoverSigRef.current = sig;
                  const cV = new THREE.Vector3(geom3D.pCenter.x, geom3D.pCenter.y, geom3D.pCenter.z);
                  const eD = new THREE.Vector3(geom3D.edgeDir.x, geom3D.edgeDir.y, geom3D.edgeDir.z);
                  const inD = new THREE.Vector3(geom3D.inwardDir.x, geom3D.inwardDir.y, geom3D.inwardDir.z);
                  const fN = new THREE.Vector3(geom3D.faceNormal.x, geom3D.faceNormal.y, geom3D.faceNormal.z);
                  const lift = (state.paperThicknessMm ?? 1.5) * 0.5 + 0.45;
                  const halfLen = geom3D.depthMm * 0.5;
                  const p0 = cV.clone().addScaledVector(eD, -halfLen).addScaledVector(fN, lift);
                  const p1 = p0.clone().addScaledVector(inD, geom3D.widthMm);
                  const p2 = p1.clone().addScaledVector(eD, geom3D.depthMm);
                  const p3 = cV.clone().addScaledVector(eD, halfLen).addScaledVector(fN, lift);
                  previewGroup.add(
                    new THREE.Line(
                      new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p3]),
                      new THREE.LineBasicMaterial({ color: 0x059669 })
                    )
                  );
                  previewGroup.add(
                    new THREE.Line(
                      new THREE.BufferGeometry().setFromPoints([
                        aV.clone().addScaledVector(fN, lift * 0.8),
                        bV.clone().addScaledVector(fN, lift * 0.8),
                      ]),
                      new THREE.LineBasicMaterial({ color: 0x0ea5e9 })
                    )
                  );
                  requestRender();
                }
                const srcLabel =
                  srcBodyId === 'self'
                    ? 'Native Body'
                    : paperBodiesRef.current.find((b) => b.id === srcBodyId)?.name ?? 'Body';
                renderer.domElement.style.cursor = 'crosshair';
                setHoverInfoSafe(
                  `Step 1: Edge ${edgeId} (${(tAlong * 100).toFixed(0)}%) · Length ${geom3D.depthMm.toFixed(1)}mm × Caliper ${geom3D.widthMm.toFixed(2)}mm (${srcLabel}) · Click to pick body caliper`
                );
                return;
              }
            }
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('Step 1: Hover & click any edge where the slot should be cut');
          return;
        }

        if (currentTool === 'chasm') {
          lastLoopPreviewRef.current = null;
          const state = paperMeshRef.current;
          const faceHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'face'),
            false
          );
          if (faceHits.length > 0) {
            const fHit = faceHits[0];
            const fid = fHit.object.userData.id as string;
            const face = state.faces[fid];
            const hitPt = fHit.point;
            if (face) {
              const basis = computeFaceBasis3D(state, face);
              if (Math.abs(basis.normal.y) > 0.85) {
                const cMode = chasmModeRef.current;
                const cWidth = chasmWidthMmRef.current;
                const cDepth = chasmDepthMmRef.current;
                const cRad = chasmCircleRadiusMmRef.current;
                let resolvedAxis: 'x' | 'z' = chasmAxisRef.current === 'z' ? 'z' : 'x';
                if (chasmAxisRef.current === 'auto') {
                  const verts = face.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
                  const minX = Math.min(...verts.map((v) => v.x));
                  const maxX = Math.max(...verts.map((v) => v.x));
                  const minZ = Math.min(...verts.map((v) => v.z));
                  const maxZ = Math.max(...verts.map((v) => v.z));
                  // Cut across the shorter span (or closer to Z-centerline vs X-centerline)
                  resolvedAxis = maxX - minX >= maxZ - minZ ? 'x' : 'z';
                }
                const coordMm = snapCoord(resolvedAxis === 'x' ? hitPt.x : hitPt.z);
                const sig =
                  cMode === 'grid'
                    ? `chasm:grid:${fid}:${chasmGridCountXRef.current}x${chasmGridCountZRef.current}:${cWidth}:${cDepth}:${cRad}`
                    : `chasm:single:${fid}:${resolvedAxis}:${coordMm.toFixed(1)}:${cWidth}:${cDepth}:${cRad}`;

                const prevData = computeChasmPreviewData(
                  state,
                  cMode === 'grid'
                    ? {
                        kind: 'grid',
                        grid: {
                          targetFaceIds: [fid],
                          countX: chasmGridCountXRef.current,
                          countZ: chasmGridCountZRef.current,
                          widthMm: cWidth,
                          depthMm: cDepth,
                          circleRadiusMm: cRad,
                        },
                      }
                    : {
                        kind: 'single',
                        single: {
                          axis: resolvedAxis,
                          coordMm,
                          widthMm: cWidth,
                          depthMm: cDepth,
                          circleRadiusMm: cRad,
                          seedFaceId: fid,
                        },
                      }
                );

                if (prevData.rimLeftSegs.length > 0 || prevData.troughSegs.length > 0) {
                  if (sig !== lastHoverSigRef.current) {
                    disposeGroup(previewGroup);
                    lastHoverSigRef.current = sig;
                    const pushSegs = (segs: Array<{ a: { x: number; y: number; z: number }; b: { x: number; y: number; z: number } }>, color: number) => {
                      if (segs.length === 0) return;
                      const pos: number[] = [];
                      for (const s of segs) {
                        pos.push(s.a.x, s.a.y + 0.35, s.a.z, s.b.x, s.b.y + 0.35, s.b.z);
                      }
                      const g = new THREE.BufferGeometry();
                      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
                      const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color }));
                      l.renderOrder = 25;
                      previewGroup.add(l);
                    };
                    pushSegs(prevData.rimLeftSegs, 0x0891b2);
                    pushSegs(prevData.rimRightSegs, 0x0891b2);
                    pushSegs(prevData.troughSegs, 0x2563eb);
                    for (const circ of prevData.circles) {
                      const ringPts = Array.from({ length: 32 }, (_, idx) => {
                        const ang = (idx / 32) * Math.PI * 2;
                        return new THREE.Vector3(
                          circ.center.x + Math.cos(ang) * circ.radius,
                          circ.center.y + 0.5,
                          circ.center.z + Math.sin(ang) * circ.radius
                        );
                      });
                      const cl = new THREE.LineLoop(
                        new THREE.BufferGeometry().setFromPoints(ringPts),
                        new THREE.LineBasicMaterial({ color: 0xdc2626 })
                      );
                      cl.renderOrder = 26;
                      previewGroup.add(cl);
                    }
                    requestRender();
                  }
                  renderer.domElement.style.cursor = 'crosshair';
                  setHoverInfoSafe(
                    cMode === 'grid'
                      ? `Valley Grid ${chasmGridCountXRef.current}×${chasmGridCountZRef.current} on ${fid} (${prevData.circles.length} circular intersections) — Click to carve`
                      : `Chasm (${resolvedAxis.toUpperCase()} = ${coordMm.toFixed(1)}mm, depth -${cDepth}mm${prevData.circles.length > 0 ? `, +${prevData.circles.length} crossing circle` : ''}) — Click to carve`
                  );
                  return;
                }
              }
            }
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('Hover a flat horizontal facet to preview 3-edge chasm or valley grid');
          return;
        }

        if (currentTool === 'corner-fillet') {
          lastLoopPreviewRef.current = null;
          const state = paperMeshRef.current;
          const gridSnapActive = snapTargetsRef.current.grid && snapMmRef.current > 0;
          const effectiveRadiusMm = gridSnapActive
            ? Math.max(0.5, Number((Math.round(filletRadiusMmRef.current / snapMmRef.current) * snapMmRef.current).toFixed(2)))
            : filletRadiusMmRef.current;
          const fOpts = {
            mode: filletModeRef.current,
            radiusMm: effectiveRadiusMm,
            segments: filletSegmentsRef.current,
          };
          const vSnapThreshold = Math.max(2.5, Math.min(10, getCameraSpanScale() * 0.025));
          const vHit = findNearestVertexHit(state, (vid) =>
            Boolean(computeVertexFilletPreview(state, vid, fOpts)?.ok)
          );
          const vDistToRay = vHit ? raycaster.ray.distanceToPoint(vHit.pos) : Infinity;

          const edgeHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'edge'),
            false
          );
          const faceHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'face'),
            false
          );

          const multiHintActive = ev.shiftKey || ev.ctrlKey || ev.metaKey || multiSelectModeRef.current;

          // Check roundable corner vertex first when close to a sharp vertex corner (and not multi-selecting edges)
          if (!multiHintActive && vHit && vDistToRay < vSnapThreshold) {
            const vp = computeVertexFilletPreview(state, vHit.vertexId, fOpts);
            if (vp && vp.ok) {
              const sig = `cfv:${vHit.vertexId}:${fOpts.mode}:${fOpts.radiusMm.toFixed(1)}:${fOpts.segments}`;
              renderSnapMarker3D({
                point: vHit.pos.clone(),
                kind: 'vertex',
                label: `Corner ${vHit.vertexId}${gridSnapActive ? ` · Snap ${fOpts.radiusMm}mm` : ''}`,
              });
              setActiveSnapLabelSafe(`Corner ${vHit.vertexId}`);
              if (sig !== lastHoverSigRef.current) {
                disposeGroup(previewGroup);
                lastHoverSigRef.current = sig;
                const arcPts = vp.arcPoints.map(
                  (p) =>
                    new THREE.Vector3(
                      p.x + vp.normal.x * 0.48,
                      p.y + vp.normal.y * 0.48,
                      p.z + vp.normal.z * 0.48
                    )
                );
                const l = new THREE.Line(
                  new THREE.BufferGeometry().setFromPoints(arcPts),
                  new THREE.LineBasicMaterial({ color: 0x059669 })
                );
                l.renderOrder = 26;
                previewGroup.add(l);
                requestRender();
              }
              renderer.domElement.style.cursor = 'crosshair';
              setHoverInfoSafe(
                `${fOpts.mode === 'fillet' ? 'Fillet' : 'Chamfer'} Corner ${vHit.vertexId} (R${fOpts.radiusMm.toFixed(1)} mm${gridSnapActive ? ' snapped' : ''}) — Click to apply`
              );
              return;
            }
          }

          if (edgeHits.length > 0 && (faceHits.length === 0 || edgeHits[0].distance <= faceHits[0].distance + 2.5)) {
            const eid = edgeHits[0].object.userData.id as string;
            const ep = computeWedgeEdgeFilletPreview(state, eid, fOpts);
            if (ep && ep.ok) {
              const edgeObj = state.edges[eid];
              let edgeSnapCand = resolveSnapCandidate3D(edgeHits[0].point, state, { edgeOnlyId: eid });
              if ((!edgeSnapCand || edgeSnapCand.kind === 'grid') && edgeObj) {
                const va = state.vertices[edgeObj.v0];
                const vb = state.vertices[edgeObj.v1];
                if (va && vb) {
                  edgeSnapCand = {
                    point: new THREE.Vector3((va.x + vb.x) * 0.5, (va.y + vb.y) * 0.5, (va.z + vb.z) * 0.5),
                    kind: 'midpoint',
                    label: `Edge ${eid}`,
                  };
                }
              }
              if (edgeSnapCand) {
                renderSnapMarker3D(edgeSnapCand);
                setActiveSnapLabelSafe(edgeSnapCand.label);
              }
              const sig = `cfe:${eid}:${fOpts.mode}:${fOpts.radiusMm.toFixed(1)}:${fOpts.segments}`;
              if (sig !== lastHoverSigRef.current) {
                disposeGroup(previewGroup);
                lastHoverSigRef.current = sig;
                const color = multiHintActive ? 0x4f46e5 : ep.kind === 'wedge' ? 0x0284c7 : 0x059669;
                for (const prof of ep.arcProfiles) {
                  const pts = prof.map((p) => new THREE.Vector3(p.x, p.y + 0.45, p.z));
                  previewGroup.add(
                    new THREE.Line(
                      new THREE.BufferGeometry().setFromPoints(pts),
                      new THREE.LineBasicMaterial({ color })
                    )
                  );
                }
                if (ep.stripLines.length > 0) {
                  const spos: number[] = [];
                  for (const s of ep.stripLines) {
                    spos.push(s.a.x, s.a.y + 0.4, s.a.z, s.b.x, s.b.y + 0.4, s.b.z);
                  }
                  const sg = new THREE.BufferGeometry();
                  sg.setAttribute('position', new THREE.Float32BufferAttribute(spos, 3));
                  previewGroup.add(
                    new THREE.LineSegments(
                      sg,
                      new THREE.LineBasicMaterial({ color: multiHintActive ? 0x6366f1 : 0x0ea5e9 })
                    )
                  );
                }
                requestRender();
              }
              renderer.domElement.style.cursor = 'crosshair';
              setHoverInfoSafe(
                multiHintActive
                  ? `Click to toggle ${ep.kind === 'wedge' ? 'Wedge Edge' : 'Boundary Edge'} ${eid} in multi-selection`
                  : `${fOpts.mode === 'fillet' ? 'Fillet' : 'Chamfer'} ${ep.kind === 'wedge' ? 'Wedge Edge' : 'Boundary Edge'} ${eid} (R${fOpts.radiusMm.toFixed(1)} mm${gridSnapActive ? ' snapped' : ''}) — Click to apply · Shift+Click to multi-select`
              );
              return;
            }
          }

          if (!multiHintActive && vHit) {
            const vp = computeVertexFilletPreview(state, vHit.vertexId, fOpts);
            if (vp && vp.ok) {
              const sig = `cfv:${vHit.vertexId}:${fOpts.mode}:${fOpts.radiusMm.toFixed(1)}:${fOpts.segments}`;
              renderSnapMarker3D({
                point: vHit.pos.clone(),
                kind: 'vertex',
                label: `Corner ${vHit.vertexId}`,
              });
              setActiveSnapLabelSafe(`Corner ${vHit.vertexId}`);
              if (sig !== lastHoverSigRef.current) {
                disposeGroup(previewGroup);
                lastHoverSigRef.current = sig;
                const arcPts = vp.arcPoints.map(
                  (p) =>
                    new THREE.Vector3(
                      p.x + vp.normal.x * 0.48,
                      p.y + vp.normal.y * 0.48,
                      p.z + vp.normal.z * 0.48
                    )
                );
                previewGroup.add(
                  new THREE.Line(
                    new THREE.BufferGeometry().setFromPoints(arcPts),
                    new THREE.LineBasicMaterial({ color: 0x059669 })
                  )
                );
                requestRender();
              }
              renderer.domElement.style.cursor = 'crosshair';
              setHoverInfoSafe(
                `${fOpts.mode === 'fillet' ? 'Fillet' : 'Chamfer'} Corner ${vHit.vertexId} (R${fOpts.radiusMm.toFixed(1)} mm${gridSnapActive ? ' snapped' : ''}) — Click to apply`
              );
              return;
            }
          }

          if (snapMarkerGroup.children.length > 0) {
            disposeGroup(snapMarkerGroup);
            setActiveSnapLabelSafe('');
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('Hover a sharp corner vertex or folded wedge edge to round or chamfer · Shift+Click edges to multi-select');
          return;
        }

        // Clear snap marker when hovering non-snap selection tools
        if (snapMarkerGroup.children.length > 0) {
          disposeGroup(snapMarkerGroup);
          setActiveSnapLabelSafe('');
        }

        // Crisp hover feedback for Select / Move / Extrude / Cut-Edge without wasted rebuilds
        lastLoopPreviewRef.current = null;
        const allowEdges = currentTool !== 'extrude-face';
        const allowFaces = currentTool !== 'cut-edge' && currentTool !== 'extrude-edge';
        const edgeHits = allowEdges
          ? raycaster.intersectObjects(
              paperGroup.children.filter((c) => c.userData.kind === 'edge'),
              false
            )
          : [];
        const faceHits = allowFaces
          ? raycaster.intersectObjects(
              paperGroup.children.filter((c) => c.userData.kind === 'face'),
              false
            )
          : [];

        if (isEdgePreferred(edgeHits, faceHits)) {
          const eid = edgeHits[0].object.userData.id as string;
          const e = paperMeshRef.current.edges[eid];
          const sig = `edge:${eid}`;
          if (sig !== lastHoverSigRef.current) {
            disposeGroup(previewGroup);
            lastHoverSigRef.current = sig;
            if (e) {
              const va = paperMeshRef.current.vertices[e.v0];
              const vb = paperMeshRef.current.vertices[e.v1];
              if (va && vb) {
                const geom = new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(va.x, va.y + 0.3, va.z),
                  new THREE.Vector3(vb.x, vb.y + 0.3, vb.z),
                ]);
                previewGroup.add(new THREE.Line(geom, new THREE.LineBasicMaterial({ color: 0x0ea5e9 })));
              }
            }
            requestRender();
          }
          renderer.domElement.style.cursor = 'pointer';
          if (e) {
            const edgeTypeLabel =
              e.faceIds.length <= 1
                ? 'Boundary CUT'
                : e.isCut
                  ? 'CUT HERE'
                  : isEdgeCoplanar(paperMeshRef.current, e)
                    ? 'Coplanar Join (No Cut/Crease)'
                    : 'FOLD CREASE';
            setHoverInfoSafe(
              `Edge ${eid} (${edgeTypeLabel})${
                multiSelectModeRef.current ? ' · Multi-Select ON' : ''
              }`
            );
          }
          return;
        }

        if (faceHits.length > 0) {
          const fid = faceHits[0].object.userData.id as string;
          const face = paperMeshRef.current.faces[fid];
          const sig = `face:${fid}`;
          if (sig !== lastHoverSigRef.current) {
            disposeGroup(previewGroup);
            lastHoverSigRef.current = sig;
            if (face && face.vertexIds.length >= 3) {
              const pts = face.vertexIds
                .map((vid) => paperMeshRef.current.vertices[vid])
                .filter(Boolean)
                .map((v) => new THREE.Vector3(v.x, v.y + 0.25, v.z));
              if (pts.length >= 3) {
                const geom = new THREE.BufferGeometry().setFromPoints(pts);
                previewGroup.add(new THREE.LineLoop(geom, new THREE.LineBasicMaterial({ color: 0x3b82f6 })));
              }
            }
            requestRender();
          }
          renderer.domElement.style.cursor = 'pointer';
          setHoverInfoSafe(
            `Face ${fid}${multiSelectModeRef.current ? ' · Click adds/removes in Multi-Select' : ' · Shift+Click for multi-select'}`
          );
          return;
        }

        if (currentTool === 'select') {
          const otherHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'other-body'),
            false
          );
          if (otherHits.length > 0) {
            const bid = otherHits[0].object.userData.bodyId as string | undefined;
            const bObj = paperBodiesRef.current.find((b) => b.id === bid);
            if (bObj) {
              clearHoverPreviewIfNeeded();
              renderer.domElement.style.cursor = 'pointer';
              setHoverInfoSafe(`Compartment "${bObj.name}" — Left-click to activate & edit`);
              return;
            }
          }
        }
      }

      clearHoverPreviewIfNeeded();
      renderer.domElement.style.cursor = '';
      setHoverInfoSafe('');
    };

    const handlePointerDown = (ev: PointerEvent) => {
      didTransformDragRef.current = false;
      downPos = {
        x: ev.clientX,
        y: ev.clientY,
        button: ev.button,
      };
      if (ev.button === 0) {
        setContextMenu(null);
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      if (didTransformDragRef.current || transform.dragging) {
        didTransformDragRef.current = false;
        return;
      }
      if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 9) return;

      updatePointer(ev);
      updateLineThresholdForCamera();
      raycaster.setFromCamera(pointer, getActiveCam());

      // Right-click (button 2): Left-select -> Right-click floating context menu on Edge(s) or Face(s)
      if (ev.button === 2) {
        if (modeRef.current !== 'paper' || paperMeshRef.current.isConfirmed) return;
        const rect = container.getBoundingClientRect();
        const menuX = Math.max(12, Math.min(rect.width - 215, ev.clientX - rect.left));
        const menuY = Math.max(12, Math.min(rect.height - 240, ev.clientY - rect.top));

        const edgeHits = raycaster.intersectObjects(
          paperGroup.children.filter((c) => c.userData.kind === 'edge'),
          false
        );
        const faceHits = raycaster.intersectObjects(
          paperGroup.children.filter((c) => c.userData.kind === 'face'),
          false
        );

        const curSel = selectionRef.current;
        if (isEdgePreferred(edgeHits, faceHits)) {
          const id = edgeHits[0].object.userData.id as string;
          const ids = curSel?.kind === 'edge' && curSel.ids.includes(id) ? curSel.ids : [id];
          setSelection({ kind: 'edge', ids }, true);
          setContextMenu({ x: menuX, y: menuY, kind: 'edge', ids });
          return;
        }
        if (faceHits.length > 0) {
          const id = faceHits[0].object.userData.id as string;
          const ids = curSel?.kind === 'face' && curSel.ids.includes(id) ? curSel.ids : [id];
          setSelection({ kind: 'face', ids }, true);
          setContextMenu({ x: menuX, y: menuY, kind: 'face', ids });
          return;
        }

        if (curSel && (curSel.kind === 'edge' || curSel.kind === 'face') && curSel.ids.length > 0) {
          setContextMenu({ x: menuX, y: menuY, kind: curSel.kind, ids: curSel.ids });
        }
        return;
      }

      if (ev.button !== 0) return;

      const additive = ev.shiftKey || multiSelectModeRef.current;

      // Check circle & rect cutout handles first so users can freely pick & drag cutouts in draft mode
      if (modeRef.current === 'paper' && !paperMeshRef.current.isConfirmed) {
        const cutoutHits = raycaster.intersectObjects(
          paperGroup.children.filter(
            (c) =>
              c.userData.kind === 'circle-cutout' ||
              c.userData.kind === 'rect-cutout' ||
              c.userData.kind === 'slot-cutout'
          ),
          false
        );
        if (
          cutoutHits.length > 0 &&
          toolRef.current !== 'loop-cut' &&
          toolRef.current !== 'cut-edge' &&
          toolRef.current !== 'circle-cut' &&
          toolRef.current !== 'rect-cut' &&
          toolRef.current !== 'slot-cut' &&
          toolRef.current !== 'chasm' &&
          toolRef.current !== 'corner-fillet' &&
          toolRef.current !== 'symmetrize'
        ) {
          const hitKind = cutoutHits[0].object.userData.kind;
          setSelection(
            {
              kind:
                hitKind === 'rect-cutout'
                  ? 'rect'
                  : hitKind === 'slot-cutout'
                    ? 'slot'
                    : 'circle',
              id: cutoutHits[0].object.userData.id as string,
            },
            true
          );
          return;
        }
      }

      // Compute paper edge/face hits alongside imported meshes so foreground paper geometry is never blocked
      const edgeHitsAll =
        modeRef.current === 'paper' && !paperMeshRef.current.isConfirmed
          ? raycaster.intersectObjects(
              paperGroup.children.filter((c) => c.userData.kind === 'edge'),
              false
            )
          : [];
      const faceHitsAll =
        modeRef.current === 'paper' && !paperMeshRef.current.isConfirmed
          ? raycaster.intersectObjects(
              paperGroup.children.filter((c) => c.userData.kind === 'face'),
              false
            )
          : [];
      const closestPaperDist = Math.min(
        edgeHitsAll[0]?.distance ?? Infinity,
        faceHitsAll[0]?.distance ?? Infinity
      );

      // Check imported reference meshes & foam cutout handles in foam mode (or unlocked select tool in paper mode)
      const foamCutoutHits =
        modeRef.current === 'foam'
          ? raycaster.intersectObjects(
              foamGroup.children.filter((c) => c.userData.kind === 'foam-cutout'),
              false
            )
          : [];
      const importedHits =
        modeRef.current === 'foam' || (!lockRefMeshesRef.current && toolRef.current === 'select' && !additive)
          ? raycaster.intersectObjects(importedGroup.children, true)
          : [];
      if (
        modeRef.current === 'foam' &&
        foamCutoutHits.length > 0 &&
        (importedHits.length === 0 || foamCutoutHits[0].distance <= importedHits[0].distance + 1.0)
      ) {
        const hitId = foamCutoutHits[0].object.userData.id as string;
        if (additive) {
          const curSel = selectionRef.current;
          const prevIds = curSel?.kind === 'foam-cutout' ? curSel.ids : [];
          const nextIds = prevIds.includes(hitId)
            ? prevIds.filter((id) => id !== hitId)
            : [...prevIds, hitId];
          setSelection(nextIds.length > 0 ? { kind: 'foam-cutout', ids: nextIds } : null, true);
        } else {
          setSelection({ kind: 'foam-cutout', ids: [hitId] }, true);
        }
        return;
      }
      if (
        importedHits.length > 0 &&
        (modeRef.current === 'foam' ||
          closestPaperDist === Infinity ||
          importedHits[0].distance + 0.5 < closestPaperDist)
      ) {
        let obj: THREE.Object3D | null = importedHits[0].object;
        while (obj && !obj.userData.importedMeshId) {
          obj = obj.parent;
        }
        if (obj?.userData.importedMeshId) {
          setSelection({ kind: 'mesh', id: obj.userData.importedMeshId }, true);
          return;
        }
      }
      const addonHits = raycaster.intersectObjects(addonsGroup.children, true);
      if (addonHits.length > 0) {
        let aObj: THREE.Object3D | null = addonHits[0].object;
        while (aObj && aObj.userData.kind !== 'subcontainer') {
          aObj = aObj.parent;
        }
        if (aObj?.userData.kind === 'subcontainer' && aObj.userData.id) {
          setSelection({ kind: 'subcontainer', id: aObj.userData.id }, true);
          return;
        }
      }

      if (modeRef.current !== 'paper') {
        if (importedHits.length === 0 && foamCutoutHits.length === 0) setSelection(null, true);
        return;
      }

      if (paperMeshRef.current.isConfirmed) {
        return;
      }

      const curTool = toolRef.current;

      if (curTool === 'symmetrize') {
        const planeY = getActualDeckY(paperMeshRef.current);
        const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
        const hit = new THREE.Vector3();
        if (!raycaster.ray.intersectPlane(floorPlane, hit)) {
          const dist = Math.max(40, getActiveCam().position.distanceTo(orbit.target));
          hit.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, dist);
        }
        const dir: SymmetrizeDirection =
          hoveredSymDirRef.current ??
          (Math.abs(hit.x) <= Math.abs(hit.z)
            ? hit.x >= 0
              ? '+x-to--x'
              : '-x-to-+x'
            : hit.z >= 0
              ? '+z-to--z'
              : '-z-to-+z');
        const next = symmetrizeCompartmentMesh(paperMeshRef.current, dir, 0);
        lastHoverSigRef.current = '';
        disposeGroup(previewGroup);
        commitPaperMeshRef.current(next);
        setSelection(null);
        return;
      }

      if (curTool === 'loop-cut') {
        const target = computeLoopCutFromRay() ?? lastLoopPreviewRef.current;
        if (target) {
          const { axis, coords, faceId } = target;
          const { state, splitCount } = applyMultiLoopCut(
            paperMeshRef.current,
            axis,
            coords,
            undefined,
            {
              seedFaceId: faceId,
              scope: loopCutScopeRef.current,
            }
          );
          if (splitCount > 0) {
            lastHoverSigRef.current = '';
            commitPaperMeshRef.current(state);
          }
        }
        return;
      }

      if (curTool === 'circle-cut') {
        const target = computeProjectedCutTargetFromRay();
        if (target) {
          const r = circleDiameterRef.current / 2;
          const next = addCircleCutout(
            paperMeshRef.current,
            target.frame.center[0],
            target.frame.center[2],
            r,
            undefined,
            target.frame
          );
          const added = next.cutouts[next.cutouts.length - 1];
          commitPaperMeshRef.current(next);
          if (added) setSelection({ kind: 'circle', id: added.id });
        }
        return;
      }

      if (curTool === 'corner-relief') {
        const hit = findNearestVertexHit(paperMeshRef.current);
        if (hit) {
          const next = addCornerRelief(
            paperMeshRef.current,
            hit.vertexId,
            cornerReliefRadiusRef.current
          );
          commitPaperMeshRef.current(next);
          setHoverInfoSafe(
            `Added corner relief R${cornerReliefRadiusRef.current.toFixed(1)} mm at ${hit.vertexId}`
          );
        }
        return;
      }

      if (curTool === 'rect-cut') {
        const target = computeProjectedCutTargetFromRay();
        if (target) {
          const rs = rectCutSizeRef.current;
          if (
            rectCutEditableRef.current &&
            rs.cornerRadius <= 0.15 &&
            !target.isFoldEdge &&
            target.faceId
          ) {
            const res = imprintEditableRectHole(
              paperMeshRef.current,
              target.faceId,
              {
                x: target.frame.center[0],
                y: target.frame.center[1],
                z: target.frame.center[2],
              },
              {
                x: target.frame.uAxis[0],
                y: target.frame.uAxis[1],
                z: target.frame.uAxis[2],
              },
              {
                x: target.frame.vAxis[0],
                y: target.frame.vAxis[1],
                z: target.frame.vAxis[2],
              },
              rs.width,
              rs.depth
            );
            if (res.ok) {
              commitPaperMeshRef.current(res.state);
              setSelection({ kind: 'edge', ids: res.holeEdgeIds });
              setHoverInfoSafe(
                `Imprinted editable rectangular hole (${res.holeEdgeIds.length} edges selected — extrude, move, or scale)`
              );
              return;
            }
            setHoverInfoSafe(
              `${res.reason ?? 'Rect overlaps face edge'} — placed as boolean cutout instead.`
            );
          }
          const next = addPaperRectCutout(
            paperMeshRef.current,
            target.frame.center[0],
            target.frame.center[2],
            rs.width,
            rs.depth,
            rs.cornerRadius,
            undefined,
            target.frame
          );
          const list = next.rectCutouts ?? [];
          const added = list[list.length - 1];
          commitPaperMeshRef.current(next);
          if (added) setSelection({ kind: 'rect', id: added.id });
        }
        return;
      }

      if (curTool === 'slot-cut') {
        const state = paperMeshRef.current;
        let edgeId: string | null = null;
        let faceId: string | null = null;
        let rawPt: THREE.Vector3 | null = null;

        if (edgeHitsAll.length > 0 && (faceHitsAll.length === 0 || edgeHitsAll[0].distance <= faceHitsAll[0].distance + 2.5)) {
          edgeId = edgeHitsAll[0].object.userData.id as string;
          rawPt = edgeHitsAll[0].point.clone();
          const eObj = state.edges[edgeId];
          if (eObj && eObj.faceIds.length > 0) {
            const camPos = getActiveCam().position;
            const toCam = camPos.clone().sub(rawPt).normalize();
            let bestDot = -Infinity;
            for (const fid of eObj.faceIds) {
              const f = state.faces[fid];
              if (!f) continue;
              const b = computeFaceBasis3D(state, f);
              const d = Math.abs(b.normal.x * toCam.x + b.normal.y * toCam.y + b.normal.z * toCam.z);
              if (d > bestDot) {
                bestDot = d;
                faceId = fid;
              }
            }
          }
        } else if (faceHitsAll.length > 0) {
          faceId = faceHitsAll[0].object.userData.id as string;
          const face = state.faces[faceId];
          const hitPt = faceHitsAll[0].point;
          if (face) {
            let bestD = 14;
            for (let i = 0; i < face.vertexIds.length; i++) {
              const aId = face.vertexIds[i];
              const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
              const va = state.vertices[aId];
              const vb = state.vertices[bId];
              if (!va || !vb) continue;
              const d = distPointToSeg3D(hitPt.x, hitPt.y, hitPt.z, va.x, va.y, va.z, vb.x, vb.y, vb.z);
              if (d < bestD) {
                bestD = d;
                edgeId = `e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`;
                rawPt = hitPt.clone();
              }
            }
          }
        }

        if (edgeId && faceId && rawPt && state.edges[edgeId] && state.faces[faceId]) {
          const eObj = state.edges[edgeId];
          const va = state.vertices[eObj.v0];
          const vb = state.vertices[eObj.v1];
          if (va && vb) {
            const aV = new THREE.Vector3(va.x, va.y, va.z);
            const bV = new THREE.Vector3(vb.x, vb.y, vb.z);
            const eVec = bV.clone().sub(aV);
            const eLen = eVec.length() || 1;
            const edgeSnap = resolveSnapCandidate3D(rawPt, state, { edgeOnlyId: edgeId });
            const projPt = edgeSnap && edgeSnap.kind !== 'grid' ? edgeSnap.point : rawPt;
            let tAlong = projPt.clone().sub(aV).dot(eVec) / (eLen * eLen);
            if ((!edgeSnap || edgeSnap.kind === 'grid') && snapMmRef.current > 0) {
              tAlong = snapCoord(tAlong * eLen) / eLen;
            }
            tAlong = Number(Math.max(0.04, Math.min(0.96, tAlong)).toFixed(4));
            setSelection({ kind: 'edge', ids: [edgeId] });
            setPendingSlotDraft({
              edgeId,
              faceId,
              tAlongEdge: tAlong,
              depthMm: slotDepthMmRef.current,
              thicknessSourceBodyId: slotThicknessSourceBodyIdRef.current,
            });
          }
        }
        return;
      }

      if (curTool === 'chasm') {
        const state = paperMeshRef.current;
        if (faceHitsAll.length > 0) {
          const fHit = faceHitsAll[0];
          const fid = fHit.object.userData.id as string;
          const face = state.faces[fid];
          const hitPt = fHit.point;
          if (face) {
            const basis = computeFaceBasis3D(state, face);
            if (Math.abs(basis.normal.y) > 0.85) {
              if (chasmModeRef.current === 'grid') {
                const res = applyValleyGrid(state, {
                  targetFaceIds: [fid],
                  countX: chasmGridCountXRef.current,
                  countZ: chasmGridCountZRef.current,
                  widthMm: chasmWidthMmRef.current,
                  depthMm: chasmDepthMmRef.current,
                  circleRadiusMm: chasmCircleRadiusMmRef.current,
                });
                lastHoverSigRef.current = '';
                disposeGroup(previewGroup);
                commitPaperMeshRef.current(res.state);
                setHoverInfoSafe(
                  `Carved ${chasmGridCountXRef.current}×${chasmGridCountZRef.current} valley grid · ${res.sectionFaceIds.length} editable facets · ${res.intersectionCount} intersection cutouts`
                );
              } else {
                let resolvedAxis: 'x' | 'z' = chasmAxisRef.current === 'z' ? 'z' : 'x';
                if (chasmAxisRef.current === 'auto') {
                  const verts = face.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
                  const minX = Math.min(...verts.map((v) => v.x));
                  const maxX = Math.max(...verts.map((v) => v.x));
                  const minZ = Math.min(...verts.map((v) => v.z));
                  const maxZ = Math.max(...verts.map((v) => v.z));
                  resolvedAxis = maxX - minX >= maxZ - minZ ? 'x' : 'z';
                }
                const coordMm = snapCoord(resolvedAxis === 'x' ? hitPt.x : hitPt.z);
                const res = applyChasmCut(state, {
                  axis: resolvedAxis,
                  coordMm,
                  widthMm: chasmWidthMmRef.current,
                  depthMm: chasmDepthMmRef.current,
                  circleRadiusMm: chasmCircleRadiusMmRef.current,
                  seedFaceId: fid,
                });
                if (res.splitCount > 0) {
                  lastHoverSigRef.current = '';
                  disposeGroup(previewGroup);
                  commitPaperMeshRef.current(res.state);
                  setHoverInfoSafe(
                    `Carved chasm valley at ${resolvedAxis.toUpperCase()}=${coordMm.toFixed(1)}mm${res.crossingCount > 0 ? ` (${res.crossingCount} intersection circle)` : ''}`
                  );
                }
              }
            }
          }
        }
        return;
      }

      if (curTool === 'corner-fillet') {
        const state = paperMeshRef.current;
        const gridSnapActive = snapTargetsRef.current.grid && snapMmRef.current > 0;
        const effectiveRadiusMm = gridSnapActive
          ? Math.max(0.5, Number((Math.round(filletRadiusMmRef.current / snapMmRef.current) * snapMmRef.current).toFixed(2)))
          : filletRadiusMmRef.current;
        const fOpts = {
          mode: filletModeRef.current,
          radiusMm: effectiveRadiusMm,
          segments: filletSegmentsRef.current,
        };
        const isMultiEdgeClick = additive || ev.ctrlKey || ev.metaKey;

        if (isMultiEdgeClick) {
          if (edgeHitsAll.length > 0 && (faceHitsAll.length === 0 || edgeHitsAll[0].distance <= faceHitsAll[0].distance + 2.5)) {
            const eid = edgeHitsAll[0].object.userData.id as string;
            const nextSel = toggleMultiIdSelection(selectionRef.current, 'edge', eid, true);
            setSelection(nextSel, true);
            const selCount = nextSel?.kind === 'edge' ? nextSel.ids.length : 0;
            setHoverInfoSafe(
              `Selected ${selCount} edge(s) — click "${fOpts.mode === 'fillet' ? 'Round' : 'Chamfer'} Selected Edges" to apply`
            );
          }
          return;
        }

        const vSnapThreshold = Math.max(2.5, Math.min(10, getCameraSpanScale() * 0.025));
        const vHit = findNearestVertexHit(state, (vid) =>
          Boolean(computeVertexFilletPreview(state, vid, fOpts)?.ok)
        );
        const vDistToRay = vHit ? raycaster.ray.distanceToPoint(vHit.pos) : Infinity;

        if (vHit && vDistToRay < vSnapThreshold) {
          const rV = filletOrChamferVertex(state, vHit.vertexId, fOpts);
          if (rV.ok) {
            lastHoverSigRef.current = '';
            disposeGroup(previewGroup);
            disposeGroup(snapMarkerGroup);
            setActiveSnapLabelSafe('');
            commitPaperMeshRef.current(rV.state);
            setHoverInfoSafe(
              `Applied ${fOpts.mode === 'fillet' ? 'Fillet' : 'Chamfer'} (R${fOpts.radiusMm.toFixed(1)} mm) to corner ${vHit.vertexId}`
            );
            return;
          }
        }

        if (edgeHitsAll.length > 0 && (faceHitsAll.length === 0 || edgeHitsAll[0].distance <= faceHitsAll[0].distance + 2.5)) {
          const eid = edgeHitsAll[0].object.userData.id as string;
          const rE = filletOrChamferWedgeEdge(state, eid, fOpts);
          if (rE.ok) {
            lastHoverSigRef.current = '';
            disposeGroup(previewGroup);
            disposeGroup(snapMarkerGroup);
            setActiveSnapLabelSafe('');
            commitPaperMeshRef.current(rE.state);
            if (rE.newFaceIds.length > 0) {
              setSelection({ kind: 'face', ids: rE.newFaceIds });
            }
            setHoverInfoSafe(
              `Applied ${fOpts.mode === 'fillet' ? 'Fillet' : 'Chamfer'} (R${fOpts.radiusMm.toFixed(1)} mm) to edge ${eid}`
            );
            return;
          }
        }

        if (vHit) {
          const rV = filletOrChamferVertex(state, vHit.vertexId, fOpts);
          if (rV.ok) {
            lastHoverSigRef.current = '';
            disposeGroup(previewGroup);
            disposeGroup(snapMarkerGroup);
            setActiveSnapLabelSafe('');
            commitPaperMeshRef.current(rV.state);
            setHoverInfoSafe(
              `Applied ${fOpts.mode === 'fillet' ? 'Fillet' : 'Chamfer'} (R${fOpts.radiusMm.toFixed(1)} mm) to corner ${vHit.vertexId}`
            );
          }
        }
        return;
      }

      if (curTool === 'cut-edge') {
        if (edgeHitsAll.length > 0) {
          const eid = edgeHitsAll[0].object.userData.id as string;
          if (additive) {
            setSelection(toggleMultiIdSelection(selectionRef.current, 'edge', eid, true), true);
          } else {
            commitPaperMeshRef.current(toggleCutEdge(paperMeshRef.current, eid));
            setSelection({ kind: 'edge', ids: [eid] });
          }
        } else if (!additive) {
          setSelection(null, true);
        }
        return;
      }

      if (curTool === 'extrude-edge') {
        if (edgeHitsAll.length > 0) {
          const eid = edgeHitsAll[0].object.userData.id as string;
          setSelection(toggleMultiIdSelection(selectionRef.current, 'edge', eid, additive), true);
        } else if (!additive) {
          setSelection(null, true);
        }
        return;
      }

      if (curTool === 'extrude-face') {
        if (faceHitsAll.length > 0) {
          const fid = faceHitsAll[0].object.userData.id as string;
          setSelection(toggleMultiIdSelection(selectionRef.current, 'face', fid, additive), true);
        } else if (!additive) {
          setSelection(null, true);
        }
        return;
      }

      // 'select' or 'move' -> prioritize edges slightly over faces if clicked close to an edge
      if (isEdgePreferred(edgeHitsAll, faceHitsAll)) {
        const eid = edgeHitsAll[0].object.userData.id as string;
        setSelection(toggleMultiIdSelection(selectionRef.current, 'edge', eid, additive), true);
      } else if (faceHitsAll.length > 0) {
        const fid = faceHitsAll[0].object.userData.id as string;
        setSelection(toggleMultiIdSelection(selectionRef.current, 'face', fid, additive), true);
      } else if (curTool === 'select' && !additive) {
        const otherHits = raycaster.intersectObjects(
          paperGroup.children.filter((c) => c.userData.kind === 'other-body'),
          false
        );
        const hitBodyId = otherHits[0]?.object.userData.bodyId as string | undefined;
        if (hitBodyId) {
          onSelectPaperBodyRef.current(hitBodyId);
        }
        setSelection(null, !hitBodyId);
      } else if (!additive) {
        setSelection(null, true);
      }
    };

    const handleContextMenu = (ev: MouseEvent) => {
      ev.preventDefault();
    };

    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0) return;
        const asp = w / h;
        perspCamera.aspect = asp;
        perspCamera.updateProjectionMatrix();

        const halfH = Math.abs(orthoCamera.top - orthoCamera.bottom) * 0.5 || 100;
        orthoCamera.left = -halfH * asp;
        orthoCamera.right = halfH * asp;
        orthoCamera.top = halfH;
        orthoCamera.bottom = -halfH;
        orthoCamera.updateProjectionMatrix();

        renderer.setSize(w, h, false);
        aaPipeline.resize(w, h);
        requestRender();
      });
    });
    ro.observe(container);

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);

    requestRender();

    return () => {
      cancelAnimationFrame(rafId);
      if (swTimer) clearTimeout(swTimer);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (paperCommitRaf) cancelAnimationFrame(paperCommitRaf);
      if (sliceDragTimer) clearTimeout(sliceDragTimer);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      orbit.dispose();
      transform.detach();
      transformHelper.dispose();
      transform.dispose();
      disposeGroup(boxGroup);
      disposeGroup(paperGroup);
      sceneRefs.current?.inactiveBodyMaterials.forEach((m) => m.dispose());
      disposeGroup(foamGroup);
      // Detach imported meshes WITHOUT disposing geometry/materials so revisiting this bench keeps them loaded
      while (importedGroup.children.length > 0) {
        importedGroup.remove(importedGroup.children[0]);
      }
      loadedMeshes.clear();
      disposeGroup(addonsGroup);
      disposeGroup(previewGroup);
      disposeGroup(slicePreviewGroup);
      disposeGroup(extrudeGizmoGroup);
      disposeGroup(snapMarkerGroup);
      Object.values(paperMaterials).forEach((m) => m.dispose());
      aaPipeline.dispose();
      sceneRefs.current?.depthFloor.dispose();
      sceneRefs.current?.bgGradientTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Runtime Anti-Aliasing mode switcher synced from App Settings
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.aaPipeline.setMode(aaMode);
    refs.requestRender();
  }, [aaMode]);

  // Sync pixel ratio cap, shadows, and V-Sync mode from App Settings
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const nextPr = refs.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, settings.pixelRatioCap);
    refs.renderer.setPixelRatio(nextPr);
    const rect = refs.renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || 960));
    const h = Math.max(1, Math.round(rect.height || 600));
    refs.aaPipeline.resize(w, h);
    const enableShadows = !refs.isSoftwareGl && settings.shadowsEnabled;
    refs.renderer.shadowMap.enabled = enableShadows;
    refs.keyLight.castShadow = enableShadows;
    refs.invalidateShadows();
  }, [settings.pixelRatioCap, settings.shadowsEnabled, settings.vsyncMode]);

  // Live sync of shared Studio Scene & Lighting settings into the Insert Studio viewport
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const { scene, renderer, hemi, ambient, keyLight, fillLight, rimLight, isSoftwareGl } = refs;

    updateSceneBackgroundGradientTexture(
      refs.bgGradientTex,
      studio.bgColor,
      studio.bgColor2
    );
    scene.fog = studio.fogEnabled ? new THREE.Fog(studio.bgColor2, 620, 1450) : null;
    renderer.toneMappingExposure = studio.exposure;
    scene.environmentIntensity = studio.envIntensity;

    hemi.intensity = studio.ambientIntensity * 0.85;
    ambient.intensity = studio.ambientIntensity * 0.45;

    const keyAz = (studio.keyAzimuthDeg * Math.PI) / 180;
    const keyEl = (studio.keyElevationDeg * Math.PI) / 180;
    const keyDist = 340;
    keyLight.color.set(studio.keyColor);
    keyLight.intensity = studio.keyIntensity;
    keyLight.position.set(
      Math.cos(keyEl) * Math.sin(keyAz) * keyDist,
      Math.sin(keyEl) * keyDist,
      Math.cos(keyEl) * Math.cos(keyAz) * keyDist
    );
    if (!isSoftwareGl) {
      keyLight.shadow.radius = studio.shadowRadius;
    }

    fillLight.intensity = studio.fillIntensity;
    rimLight.intensity = studio.rimIntensity;

    const lightBg = isLightHexColor(studio.bgColor2);
    const oldGrid = refs.grid;
    const prevLight = Boolean(oldGrid.userData.isLightBg);
    if (prevLight !== lightBg) {
      scene.remove(oldGrid);
      oldGrid.geometry.dispose();
      const mats = Array.isArray(oldGrid.material) ? oldGrid.material : [oldGrid.material];
      mats.forEach((m) => m.dispose());
      const nextGrid = new THREE.GridHelper(
        600,
        30,
        lightBg ? 0x6b7c6d : 0x565e59,
        lightBg ? 0xc2d0c3 : 0x383e3b
      );
      nextGrid.position.y = -0.25;
      nextGrid.userData.isLightBg = lightBg;
      nextGrid.visible = studio.showGrid;
      scene.add(nextGrid);
      refs.grid = nextGrid;
    } else {
      oldGrid.visible = studio.showGrid;
    }

    refs.depthFloor.update({
      color1Hex: studio.bgColor,
      color2Hex: studio.bgColor2,
      keyAzimuthDeg: studio.keyAzimuthDeg,
      keyIntensity: studio.keyIntensity,
      ambientIntensity: studio.ambientIntensity,
      radius: 950,
      centerY: -0.35,
    });

    refs.invalidateShadows();
  }, [studio]);

  /* ======================================================================== */
  /* Sync Persistent Imported Reference Meshes Into Scene (Survives BenchNav) */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const activeIds = new Set(importedMeshes.map((m) => m.id));

    // Remove meshes no longer in importedMeshes (e.g. deleted or undone) without destroying cache for Redo
    Array.from(refs.loadedMeshes.entries()).forEach(([id, rec]) => {
      if (!activeIds.has(id)) {
        refs.importedGroup.remove(rec.group);
        refs.loadedMeshes.delete(id);
      }
    });

    // Attach or update all active imported meshes with latest transforms
    for (const meta of importedMeshes) {
      const group = importedMeshObjectsRef.current.get(meta.id);
      if (!group) continue;
      group.position.set(meta.position[0], meta.position[1], meta.position[2]);
      group.rotation.set(
        THREE.MathUtils.degToRad(meta.rotationDeg[0]),
        THREE.MathUtils.degToRad(meta.rotationDeg[1]),
        THREE.MathUtils.degToRad(meta.rotationDeg[2])
      );
      group.scale.setScalar(meta.scale);
      if (!refs.loadedMeshes.has(meta.id)) {
        refs.importedGroup.add(group);
      }
      refs.loadedMeshes.set(meta.id, { meta, group });
    }

    refs.invalidateShadows();
  }, [importedMeshes, importedMeshObjectsRef]);

  /* ======================================================================== */
  /* Sync Rigid Box Interior Cavity Wireframe                                 */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.disposeGroup(refs.boxGroup);

    if (showCavityGhost) {
      const { cavityL, cavityW, cavityH } = cavity;
      const boxGeom = new THREE.BoxGeometry(cavityL, cavityH, cavityW);
      const edgesGeom = new THREE.EdgesGeometry(boxGeom);
      boxGeom.dispose();

      const wireMat = new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.65,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const wire = new THREE.LineSegments(edgesGeom, wireMat);
      wire.position.set(0, cavityH / 2, 0);
      refs.boxGroup.add(wire);

      const wallGeom = new THREE.BoxGeometry(cavityL, cavityH, cavityW);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
        side: THREE.BackSide,
      });
      const shell = new THREE.Mesh(wallGeom, wallMat);
      shell.position.set(0, cavityH / 2, 0);
      refs.boxGroup.add(shell);
    }

    refs.invalidateShadows();
  }, [cavity, showCavityGhost]);

  /* ======================================================================== */
  /* Sync Paper Compartment 3D Geometry (Active + Differentiated Inactive)    */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.disposeGroup(refs.paperGroup);
    refs.inactiveBodyMaterials.forEach((m) => m.dispose());
    refs.inactiveBodyMaterials = [];

    if (mode !== 'paper') {
      refs.invalidateShadows();
      return;
    }

    const activeBodyEntry =
      paperBodies.find((b) => b.id === activePaperBodyId) ?? paperBodies[0];

    // Shade active body in its assigned differentiating color and pick unmistakable selection contrast
    const baseCol = new THREE.Color(activeBodyEntry?.colorHex ?? '#f5ebd6');
    refs.paperMaterials.faceDefault.color.copy(baseCol);
    const hsl = { h: 0, s: 0, l: 0 };
    baseCol.getHSL(hsl);
    if (hsl.s > 0.25 && hsl.h >= 0.48 && hsl.h <= 0.72) {
      refs.paperMaterials.faceSelected.color.setHex(0xfbbf24);
    } else {
      refs.paperMaterials.faceSelected.color.setHex(0x60a5fa);
    }

    const uncutSet = new Set(unfoldResult.uncutLoopEdgeIds);
    const activeIsSolid = Boolean(paperMesh.isSolidified ?? paperMesh.isConfirmed ?? false);
    const paperT = Math.max(
      0.2,
      Math.min(6.0, paperMesh.paperThicknessMm ?? Math.min(params.boardThickness, 3.0))
    );
    const activeThick = activeIsSolid ? paperT : 0;
    const targetSide = activeIsSolid && paperT >= 0.15 ? THREE.FrontSide : THREE.DoubleSide;
    if (refs.paperMaterials.faceDefault.side !== targetSide) {
      refs.paperMaterials.faceDefault.side = targetSide;
      refs.paperMaterials.faceDefault.needsUpdate = true;
    }
    if (refs.paperMaterials.faceSelected.side !== targetSide) {
      refs.paperMaterials.faceSelected.side = targetSide;
      refs.paperMaterials.faceSelected.needsUpdate = true;
    }
    const edgeLift = activeIsSolid && paperT >= 0.15 ? paperT * 0.5 + 0.1 : 0.08;

    const buildBodyShapesIntoGroup = (
      targetMesh: CompartmentMeshState,
      faceMaterial: THREE.Material,
      userDataBase: Record<string, unknown>,
      thickMm: number
    ) => {
      const targetIsSolid = Boolean(targetMesh.isSolidified ?? targetMesh.isConfirmed ?? false);
      const useSolidify = targetIsSolid && thickMm >= 0.15;
      const solidifyMap = useSolidify ? computeSheetSolidifyOffsets(targetMesh, thickMm) : null;

      for (const face of Object.values(targetMesh.faces)) {
        let geom: THREE.BufferGeometry | null = null;
        if (useSolidify && solidifyMap) {
          geom = buildSolidifiedFaceGeometry(targetMesh, face, solidifyMap, thickMm, paperBodies, false);
          if (!geom) continue;
          const mesh = new THREE.Mesh(geom, faceMaterial);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData = { ...userDataBase, id: face.id };
          refs.paperGroup.add(mesh);
          continue;
        }

        const { basis, clipped } = getFaceCutoutsInLocal2D(targetMesh, face, paperBodies);
        if (clipped.outerLoops.length === 0) continue;

        const validLoops = clipped.outerLoops.filter((loop) => loop.length >= 3);
        const shapes: THREE.Shape[] = validLoops.map((loop) => {
          const shape = new THREE.Shape();
          shape.moveTo(loop[0].x, loop[0].y);
          for (let i = 1; i < loop.length; i++) {
            shape.lineTo(loop[i].x, loop[i].y);
          }
          shape.closePath();
          return shape;
        });

        for (const hole of clipped.holes) {
          const ownerIdx = getSmallestEnclosingLoopIndex2D(hole.center, validLoops);
          if (ownerIdx >= 0) {
            const path = new THREE.Path();
            path.absarc(hole.center.x, hole.center.y, hole.r, 0, Math.PI * 2, true);
            shapes[ownerIdx].holes.push(path);
          }
        }
        for (const pHole of clipped.polyHoles) {
          if (pHole.ring.length < 3) continue;
          const ownerIdx = getSmallestEnclosingLoopIndex2D(pHole.ring[0], validLoops);
          if (ownerIdx >= 0) {
            const path = new THREE.Path();
            path.moveTo(pHole.ring[0].x, pHole.ring[0].y);
            for (let i = 1; i < pHole.ring.length; i++) {
              path.lineTo(pHole.ring[i].x, pHole.ring[i].y);
            }
            path.closePath();
            shapes[ownerIdx].holes.push(path);
          }
        }

        if (shapes.length === 0) continue;
        try {
          geom = new THREE.ShapeGeometry(shapes, 20);
        } catch {
          continue;
        }

        const mesh = new THREE.Mesh(geom, faceMaterial);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const basisMat = new THREE.Matrix4().makeBasis(
          new THREE.Vector3(basis.uAxis.x, basis.uAxis.y, basis.uAxis.z),
          new THREE.Vector3(basis.vAxis.x, basis.vAxis.y, basis.vAxis.z),
          new THREE.Vector3(basis.normal.x, basis.normal.y, basis.normal.z)
        );
        mesh.quaternion.setFromRotationMatrix(basisMat);
        mesh.position.set(basis.origin.x, basis.origin.y, basis.origin.z);
        mesh.userData = { ...userDataBase, id: face.id };
        refs.paperGroup.add(mesh);
      }
    };

    if (!activeBodyEntry || activeBodyEntry.visible) {
      buildBodyShapesIntoGroup(
        paperMesh,
        refs.paperMaterials.faceDefault,
        { kind: 'face', sharedMat: true },
        activeThick
      );

      // Render edges cleanly on BOTH faces + corner-compensated fold offset so lines never clip or vanish during orbit rotation
      const halfT = activeIsSolid && paperT >= 0.15 ? paperT * 0.5 : 0;
      const edgeLiftSigns = activeIsSolid && paperT >= 0.15 ? [1, -1] : [1];
      for (const edge of Object.values(paperMesh.edges)) {
        const va = paperMesh.vertices[edge.v0];
        const vb = paperMesh.vertices[edge.v1];
        if (!va || !vb) continue;

        const intervals = clipEdgeIntervalsOutsideCutouts3D(paperMesh, va, vb, paperBodies);
        if (intervals.length === 0) continue;

        let nx = 0;
        let ny = 0;
        let nz = 0;
        for (const fid of edge.faceIds) {
          const f = paperMesh.faces[fid];
          if (!f) continue;
          const b = computeFaceBasis3D(paperMesh, f);
          nx += b.normal.x;
          ny += b.normal.y;
          nz += b.normal.z;
        }
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 0.1) {
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
        } else {
          nx = 0;
          ny = 1;
          nz = 0;
        }

        let minDot = 1.0;
        for (const fid of edge.faceIds) {
          const f = paperMesh.faces[fid];
          if (!f) continue;
          const b = computeFaceBasis3D(paperMesh, f);
          const d = Math.abs(nx * b.normal.x + ny * b.normal.y + nz * b.normal.z);
          if (d > 0.25 && d < minDot) minDot = d;
        }
        const cornerLift = activeIsSolid && paperT >= 0.15 ? halfT / minDot + 0.16 : 0.14;

        const isUncutLoop = uncutSet.has(edge.id);
        const isCoplanarJoin =
          !edge.isCut && edge.faceIds.length === 2 && isEdgeCoplanar(paperMesh, edge);
        const lineMat = isUncutLoop
          ? refs.paperMaterials.edgeUncutLoop
          : edge.isCut
            ? refs.paperMaterials.edgeCut
            : isCoplanarJoin
              ? refs.paperMaterials.edgeCoplanar
              : refs.paperMaterials.edgeCrease;

        for (const [t0, t1] of intervals) {
          const paX = va.x + (vb.x - va.x) * t0;
          const paY = va.y + (vb.y - va.y) * t0;
          const paZ = va.z + (vb.z - va.z) * t0;
          const pbX = va.x + (vb.x - va.x) * t1;
          const pbY = va.y + (vb.y - va.y) * t1;
          const pbZ = va.z + (vb.z - va.z) * t1;
          for (const sign of edgeLiftSigns) {
            const l = sign * cornerLift;
            const lineGeom = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(paX + nx * l, paY + ny * l, paZ + nz * l),
              new THREE.Vector3(pbX + nx * l, pbY + ny * l, pbZ + nz * l),
            ]);

            const line = new THREE.Line(lineGeom, lineMat);
            line.renderOrder = 10;
            line.computeLineDistances();
            line.userData = {
              kind: 'edge',
              id: edge.id,
              isCut: edge.isCut,
              isCoplanarJoin,
              isUncutLoop,
              sharedMat: true,
            };
            refs.paperGroup.add(line);
          }
        }
      }

      // Render interactive handles for non-destructive Circular & Rectangular Cutouts in Draft mode
      if (!paperMesh.isConfirmed) {
        for (const c of paperMesh.cutouts) {
          const frame = getPaperCutoutProjectionFrame(paperMesh, c);
          const ringGeom = new THREE.RingGeometry(Math.max(1, c.radius - 1.3), c.radius + 1.3, 36);
          const ringMesh = new THREE.Mesh(ringGeom, refs.paperMaterials.circleDefault);
          const basisMat = new THREE.Matrix4().makeBasis(
            new THREE.Vector3(frame.uAxis.x, frame.uAxis.y, frame.uAxis.z),
            new THREE.Vector3(frame.vAxis.x, frame.vAxis.y, frame.vAxis.z),
            new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z)
          );
          ringMesh.quaternion.setFromRotationMatrix(basisMat);
          ringMesh.position.set(
            frame.center.x + frame.normal.x * (edgeLift + 0.2),
            frame.center.y + frame.normal.y * (edgeLift + 0.2),
            frame.center.z + frame.normal.z * (edgeLift + 0.2)
          );
          ringMesh.userData = { kind: 'circle-cutout', id: c.id, sharedMat: true };
          refs.paperGroup.add(ringMesh);
        }

        for (const rc of paperMesh.rectCutouts ?? []) {
          const frame = getPaperCutoutProjectionFrame(paperMesh, rc);
          const outerLoop = buildRoundedRectLoop2D(rc.width + 1.6, rc.depth + 1.6, rc.cornerRadius + 0.8, 5);
          const innerLoop = buildRoundedRectLoop2D(
            Math.max(1.5, rc.width - 1.6),
            Math.max(1.5, rc.depth - 1.6),
            Math.max(0, rc.cornerRadius - 0.8),
            5
          );
          const shape = new THREE.Shape();
          shape.moveTo(outerLoop[0].x, outerLoop[0].y);
          for (let i = 1; i < outerLoop.length; i++) shape.lineTo(outerLoop[i].x, outerLoop[i].y);
          shape.closePath();
          const hole = new THREE.Path();
          hole.moveTo(innerLoop[0].x, innerLoop[0].y);
          for (let i = innerLoop.length - 1; i >= 0; i--) hole.lineTo(innerLoop[i].x, innerLoop[i].y);
          hole.closePath();
          shape.holes.push(hole);

          const rectGeom = new THREE.ShapeGeometry(shape);
          const rectMesh = new THREE.Mesh(rectGeom, refs.paperMaterials.circleDefault);
          const basisMat = new THREE.Matrix4().makeBasis(
            new THREE.Vector3(frame.uAxis.x, frame.uAxis.y, frame.uAxis.z),
            new THREE.Vector3(frame.vAxis.x, frame.vAxis.y, frame.vAxis.z),
            new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z)
          );
          rectMesh.quaternion.setFromRotationMatrix(basisMat);
          rectMesh.position.set(
            frame.center.x + frame.normal.x * (edgeLift + 0.22),
            frame.center.y + frame.normal.y * (edgeLift + 0.22),
            frame.center.z + frame.normal.z * (edgeLift + 0.22)
          );
          rectMesh.userData = { kind: 'rect-cutout', id: rc.id, sharedMat: true };
          refs.paperGroup.add(rectMesh);
        }

        for (const sl of paperMesh.slots ?? []) {
          const g = resolveEdgeSlotGeometry3D(paperMesh, sl, paperBodies);
          if (!g.ok) continue;
          const sw = Math.max(2.0, g.depthMm + 1.0);
          const sd = Math.max(0.9, g.widthMm + 1.0);
          const outerLoop = buildRoundedRectLoop2D(sw, sd, 0.25, 3);
          const innerLoop = buildRoundedRectLoop2D(
            Math.max(0.8, g.depthMm - 0.6),
            Math.max(0.25, g.widthMm - 0.35),
            0.1,
            3
          );
          const shape = new THREE.Shape();
          shape.moveTo(outerLoop[0].x, outerLoop[0].y);
          for (let i = 1; i < outerLoop.length; i++) shape.lineTo(outerLoop[i].x, outerLoop[i].y);
          shape.closePath();
          const hole = new THREE.Path();
          hole.moveTo(innerLoop[0].x, innerLoop[0].y);
          for (let i = innerLoop.length - 1; i >= 0; i--) hole.lineTo(innerLoop[i].x, innerLoop[i].y);
          hole.closePath();
          shape.holes.push(hole);

          const slotGeom = new THREE.ShapeGeometry(shape);
          const slotMesh = new THREE.Mesh(slotGeom, refs.paperMaterials.circleDefault);
          const basisMat = new THREE.Matrix4().makeBasis(
            new THREE.Vector3(g.edgeDir.x, g.edgeDir.y, g.edgeDir.z),
            new THREE.Vector3(g.inwardDir.x, g.inwardDir.y, g.inwardDir.z),
            new THREE.Vector3(g.faceNormal.x, g.faceNormal.y, g.faceNormal.z)
          );
          slotMesh.quaternion.setFromRotationMatrix(basisMat);
          slotMesh.position.set(
            g.pCenter.x + g.inwardDir.x * (g.widthMm * 0.5) + g.faceNormal.x * (edgeLift + 0.24),
            g.pCenter.y + g.inwardDir.y * (g.widthMm * 0.5) + g.faceNormal.y * (edgeLift + 0.24),
            g.pCenter.z + g.inwardDir.z * (g.widthMm * 0.5) + g.faceNormal.z * (edgeLift + 0.24)
          );
          slotMesh.userData = { kind: 'slot-cutout', id: sl.id, sharedMat: true };
          refs.paperGroup.add(slotMesh);
        }
      }
    }

    // Render all other visible compartment bodies in their own differentiating colors
    for (const otherBody of paperBodies) {
      if (!otherBody.visible || otherBody.id === activeBodyEntry?.id) continue;
      const otherIsSolid = Boolean(
        otherBody.mesh.isSolidified ?? otherBody.mesh.isConfirmed ?? false
      );
      const otherT = Math.max(
        0.2,
        Math.min(6.0, otherBody.mesh.paperThicknessMm ?? Math.min(params.boardThickness, 3.0))
      );
      const otherFaceMat = new THREE.MeshStandardMaterial({
        color: otherBody.colorHex,
        roughness: 0.78,
        metalness: 0.02,
        side: otherIsSolid && otherT >= 0.15 ? THREE.FrontSide : THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      });
      refs.inactiveBodyMaterials.push(otherFaceMat);
      buildBodyShapesIntoGroup(
        otherBody.mesh,
        otherFaceMat,
        { kind: 'other-body', bodyId: otherBody.id, sharedMat: true },
        otherIsSolid ? otherT : 0
      );

      // Subtle dark outline so adjacent differently-colored compartments remain sharply separated
      const outlinePos: number[] = [];
      const halfOtherT = otherIsSolid && otherT >= 0.15 ? otherT * 0.5 : 0;
      const otherLiftSigns = otherIsSolid && otherT >= 0.15 ? [1, -1] : [1];
      for (const edge of Object.values(otherBody.mesh.edges)) {
        if (!edge.isCut && edge.faceIds.length === 2 && isEdgeCoplanar(otherBody.mesh, edge)) {
          continue;
        }
        const va = otherBody.mesh.vertices[edge.v0];
        const vb = otherBody.mesh.vertices[edge.v1];
        if (!va || !vb) continue;
        const intervals = clipEdgeIntervalsOutsideCutouts3D(otherBody.mesh, va, vb, paperBodies);
        if (intervals.length === 0) continue;
        let nx = 0;
        let ny = 0;
        let nz = 0;
        for (const fid of edge.faceIds) {
          const f = otherBody.mesh.faces[fid];
          if (!f) continue;
          const b = computeFaceBasis3D(otherBody.mesh, f);
          nx += b.normal.x;
          ny += b.normal.y;
          nz += b.normal.z;
        }
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 0.1) {
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
        } else {
          ny = 1;
        }
        const lift = halfOtherT + 0.12;
        for (const [t0, t1] of intervals) {
          const paX = va.x + (vb.x - va.x) * t0;
          const paY = va.y + (vb.y - va.y) * t0;
          const paZ = va.z + (vb.z - va.z) * t0;
          const pbX = va.x + (vb.x - va.x) * t1;
          const pbY = va.y + (vb.y - va.y) * t1;
          const pbZ = va.z + (vb.z - va.z) * t1;
          for (const sign of otherLiftSigns) {
            const l = sign * lift;
            outlinePos.push(
              paX + nx * l, paY + ny * l, paZ + nz * l,
              pbX + nx * l, pbY + ny * l, pbZ + nz * l
            );
          }
        }
      }
      if (outlinePos.length > 0) {
        const og = new THREE.BufferGeometry();
        og.setAttribute('position', new THREE.Float32BufferAttribute(outlinePos, 3));
        const edgeMat = new THREE.LineBasicMaterial({
          color: 0x334155,
          transparent: true,
          opacity: 0.55,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        refs.inactiveBodyMaterials.push(edgeMat);
        const oLines = new THREE.LineSegments(og, edgeMat);
        oLines.renderOrder = 8;
        oLines.userData = { kind: 'other-body', bodyId: otherBody.id, sharedMat: true };
        refs.paperGroup.add(oLines);
      }
    }

    refs.invalidateShadows();
  }, [mode, paperBodies, activePaperBodyId, paperMesh, params.boardThickness, unfoldResult.uncutLoopEdgeIds]);

  /* ======================================================================== */
  /* Fast In-Place Selection Highlighting (Zero Geometry / Boolean Rebuild)   */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || mode !== 'paper') return;

    const selectedFaceIds = new Set(selection?.kind === 'face' ? selection.ids : []);
    const selectedEdgeIds = new Set(selection?.kind === 'edge' ? selection.ids : []);
    const selectedCircleId = selection?.kind === 'circle' ? selection.id : null;
    const selectedRectId = selection?.kind === 'rect' ? selection.id : null;
    const selectedSlotId = selection?.kind === 'slot' ? selection.id : null;

    for (const child of refs.paperGroup.children) {
      const kind = child.userData.kind;
      const id = child.userData.id as string | undefined;
      if (!id) continue;
      if (kind === 'face') {
        (child as THREE.Mesh).material = selectedFaceIds.has(id)
          ? refs.paperMaterials.faceSelected
          : refs.paperMaterials.faceDefault;
      } else if (kind === 'edge') {
        if (selectedEdgeIds.has(id)) {
          (child as THREE.Line).material = refs.paperMaterials.edgeSelected;
        } else if (child.userData.isUncutLoop) {
          (child as THREE.Line).material = refs.paperMaterials.edgeUncutLoop;
        } else {
          (child as THREE.Line).material = child.userData.isCut
            ? refs.paperMaterials.edgeCut
            : child.userData.isCoplanarJoin
              ? refs.paperMaterials.edgeCoplanar
              : refs.paperMaterials.edgeCrease;
        }
      } else if (kind === 'circle-cutout') {
        (child as THREE.Mesh).material =
          selectedCircleId === id
            ? refs.paperMaterials.circleSelected
            : refs.paperMaterials.circleDefault;
      } else if (kind === 'rect-cutout') {
        (child as THREE.Mesh).material =
          selectedRectId === id
            ? refs.paperMaterials.circleSelected
            : refs.paperMaterials.circleDefault;
      } else if (kind === 'slot-cutout') {
        (child as THREE.Mesh).material =
          selectedSlotId === id
            ? refs.paperMaterials.circleSelected
            : refs.paperMaterials.circleDefault;
      }
    }

    refs.requestRender();
  }, [mode, selection, paperMesh, unfoldResult.uncutLoopEdgeIds]);

  /* ======================================================================== */
  /* Sync Foam Cuboid 3D Boolean Pockets                                      */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.disposeGroup(refs.foamGroup);

    if (mode !== 'foam') {
      refs.invalidateShadows();
      return;
    }

    const { innerL, innerW } = cavity;
    const foamH = foamState.foamHeight;
    const tiers = buildFoamBooleanTiers(foamState, innerL, innerW);

    const foamMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.88,
      metalness: 0.04,
    });
    const wellFloorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.92,
      metalness: 0.02,
    });
    const foamEdgeMat = new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.42,
    });

    let addedAny = false;
    for (const tier of tiers) {
      if (tier.elevationY <= 0.2) continue;
      const mat = tier.cutDepth === 0 ? foamMat : wellFloorMat;

      for (const poly of tier.polygons) {
        if (poly.outer.length < 3) continue;
        const shape = new THREE.Shape();
        poly.outer.forEach(([px, pz], idx) => {
          if (idx === 0) shape.moveTo(px, -pz);
          else shape.lineTo(px, -pz);
        });
        shape.closePath();

        for (const holePts of poly.holes) {
          if (holePts.length < 3) continue;
          const hole = new THREE.Path();
          holePts.forEach(([px, pz], idx) => {
            if (idx === 0) hole.moveTo(px, -pz);
            else hole.lineTo(px, -pz);
          });
          hole.closePath();
          shape.holes.push(hole);
        }

        try {
          const geom = new THREE.ExtrudeGeometry(shape, {
            depth: tier.elevationY,
            bevelEnabled: false,
            curveSegments: 8,
          });
          geom.rotateX(-Math.PI / 2);
          const mesh = new THREE.Mesh(geom, mat);
          mesh.castShadow = tier.cutDepth === 0;
          mesh.receiveShadow = true;
          mesh.userData = { sharedMat: true };
          refs.foamGroup.add(mesh);

          const edgesGeo = new THREE.EdgesGeometry(geom, 28);
          const edges = new THREE.LineSegments(edgesGeo, foamEdgeMat);
          edges.userData = { sharedMat: true };
          refs.foamGroup.add(edges);
          addedAny = true;
        } catch {
          // Skip malformed tier polygon cleanly
        }
      }
    }

    if (!addedAny && tiers.length === 0) {
      const fallbackGeom = new THREE.BoxGeometry(innerL, foamH, innerW);
      fallbackGeom.translate(0, foamH / 2, 0);
      const fallbackMesh = new THREE.Mesh(fallbackGeom, foamMat);
      fallbackMesh.castShadow = true;
      fallbackMesh.receiveShadow = true;
      refs.foamGroup.add(fallbackMesh);
    }

    // Add invisible raycastable top-plane pick meshes + crisp selection rim outlines for every foam cutout
    const hitMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const selLineMat = new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
    const selectedFoamCutoutIds = new Set(
      selection?.kind === 'foam-cutout' ? selection.ids : []
    );

    for (const c of foamState.cutouts) {
      const isSelected = selectedFoamCutoutIds.has(c.id);
      const instances = expandFoamCutoutInstances(c);
      for (const inst of instances) {
        const rawLoops: Array<Array<[number, number]>> =
          c.kind === 'rect'
            ? [buildRoundedRectContour(c.cx + inst.dx, c.cz + inst.dz, c.width, c.depth, c.cornerRadius)]
            : c.kind === 'circle'
              ? [buildCircleContour(c.cx + inst.dx, c.cz + inst.dz, c.radius, 36)]
              : c.contours.map((loop) => loop.map(([x, z]) => [x + inst.dx, z + inst.dz] as [number, number]));

        for (const pts of rawLoops) {
          if (pts.length < 3) continue;
          const shape = new THREE.Shape();
          pts.forEach(([px, pz], idx) => {
            if (idx === 0) shape.moveTo(px, -pz);
            else shape.lineTo(px, -pz);
          });
          shape.closePath();
          const hitGeom = new THREE.ShapeGeometry(shape);
          hitGeom.rotateX(-Math.PI / 2);
          const hitMesh = new THREE.Mesh(hitGeom, hitMat);
          hitMesh.position.y = foamH + 0.15;
          hitMesh.userData = { kind: 'foam-cutout', id: c.id, sharedMat: true };
          refs.foamGroup.add(hitMesh);

          if (isSelected) {
            const ringPts = pts.map(([px, pz]) => new THREE.Vector3(px, foamH + 0.35, pz));
            ringPts.push(ringPts[0].clone());
            const ringLine = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(ringPts),
              selLineMat
            );
            ringLine.renderOrder = 32;
            ringLine.userData = { sharedMat: true };
            refs.foamGroup.add(ringLine);
          }
        }
      }
    }

    refs.invalidateShadows();
  }, [mode, foamState, cavity, selection]);

  /* ======================================================================== */
  /* Sync Straight Tuck Sub-Containers & Hanging Rectangular Paper Trays      */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const attached = refs.transform.object;
    if (attached && attached.parent === refs.addonsGroup) {
      refs.transform.detach();
    }
    refs.disposeGroup(refs.addonsGroup);

    for (const sub of subContainers) {
      if (!sub.visible) continue;
      refs.addonsGroup.add(buildSubContainerGroup3D(sub));
    }

    for (const tray of paperTrays) {
      if (!tray.visible) continue;
      refs.addonsGroup.add(
        buildPaperTrayGroup3D(tray, paperMesh.rectCutouts, paperMesh.deckHeight)
      );
    }

    const sel = selectionRef.current;
    if (sel?.kind === 'subcontainer') {
      const match = refs.addonsGroup.children.find(
        (c) => c.userData.kind === 'subcontainer' && c.userData.id === sel.id
      );
      if (match) {
        refs.transform.setMode(gizmoModeRef.current);
        refs.transform.attach(match);
      }
    }

    refs.invalidateShadows();
    refs.requestRender();
  }, [subContainers, paperTrays, paperMesh.rectCutouts, paperMesh.deckHeight]);

  /* ======================================================================== */
  /* Sync 3D Extrude Direction Gizmo (Triad + Arrow + Translucent Ghost)      */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.disposeGroup(refs.extrudeGizmoGroup);

    if (mode !== 'paper' || paperMesh.isConfirmed || !selection) {
      refs.requestRender();
      return;
    }

    const showFaceExtrude =
      selection.kind === 'face' &&
      selection.ids.length > 0 &&
      (tool === 'extrude-face' || (contextMenu?.kind === 'face' && Boolean(contextMenu?.showExtrude)));
    const showEdgeExtrude =
      selection.kind === 'edge' &&
      selection.ids.length > 0 &&
      (tool === 'extrude-edge' || (contextMenu?.kind === 'edge' && Boolean(contextMenu?.showExtrude)));

    if (!showFaceExtrude && !showEdgeExtrude) {
      refs.requestRender();
      return;
    }

    const vids = getSelectionVertexIds(paperMesh, selection);
    const cent = getSelectionCentroid(paperMesh, vids);
    if (!cent) {
      refs.requestRender();
      return;
    }

    const origin = new THREE.Vector3(cent.x, cent.y, cent.z);

    const addAxisLabel = (label: string, pos: THREE.Vector3, bgHex: string) => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 36;
      const g2 = c.getContext('2d');
      if (g2) {
        g2.fillStyle = bgHex;
        g2.beginPath();
        g2.roundRect(4, 4, 56, 28, 7);
        g2.fill();
        g2.font = 'bold 18px ui-monospace, SFMono-Regular, monospace';
        g2.fillStyle = '#ffffff';
        g2.textAlign = 'center';
        g2.textBaseline = 'middle';
        g2.fillText(label, 32, 19);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const spriteMat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.copy(pos);
      sprite.scale.set(9.5, 5.4, 1);
      sprite.renderOrder = 25;
      refs.extrudeGizmoGroup.add(sprite);
    };

    const add3DArrow = (
      from: THREE.Vector3,
      delta: THREE.Vector3,
      colorHex: number,
      shaftRad: number,
      headRad: number,
      headLen: number,
      opacity = 1.0
    ) => {
      const len = delta.length();
      if (len < 0.25) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(headRad * 0.7, 14, 14),
          new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5, metalness: 0.05, depthTest: false })
        );
        dot.position.copy(from);
        dot.renderOrder = 22;
        refs.extrudeGizmoGroup.add(dot);
        return;
      }
      const dir = delta.clone().divideScalar(len);
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const effHeadLen = Math.min(headLen, len * 0.52);
      const shaftLen = Math.max(0.1, len - effHeadLen);
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.5,
        metalness: 0.05,
        transparent: opacity < 1,
        opacity,
        depthTest: false,
      });

      const shaftGeo = new THREE.CylinderGeometry(shaftRad, shaftRad, shaftLen, 12);
      const shaft = new THREE.Mesh(shaftGeo, mat);
      shaft.quaternion.copy(quat);
      shaft.position.copy(from).addScaledVector(dir, shaftLen * 0.5);
      shaft.renderOrder = 20;
      refs.extrudeGizmoGroup.add(shaft);

      const coneGeo = new THREE.ConeGeometry(headRad, effHeadLen, 16);
      const cone = new THREE.Mesh(coneGeo, mat);
      cone.quaternion.copy(quat);
      cone.position.copy(from).addScaledVector(dir, shaftLen + effHeadLen * 0.5);
      cone.renderOrder = 21;
      refs.extrudeGizmoGroup.add(cone);
    };

    // 1. Mini XYZ Direction Triad right at selection center so X/Y/Z orientation is unmistakable
    const triadLen = 15;
    add3DArrow(origin, new THREE.Vector3(triadLen, 0, 0), 0xef4444, 0.35, 1.05, 3.2, 0.85);
    addAxisLabel('+X', origin.clone().add(new THREE.Vector3(triadLen + 4.5, 0, 0)), '#dc2626');

    add3DArrow(origin, new THREE.Vector3(0, triadLen, 0), 0x22c55e, 0.35, 1.05, 3.2, 0.85);
    addAxisLabel('+Y', origin.clone().add(new THREE.Vector3(0, triadLen + 4.5, 0)), '#16a34a');

    add3DArrow(origin, new THREE.Vector3(0, 0, triadLen), 0x3b82f6, 0.35, 1.05, 3.2, 0.85);
    addAxisLabel('+Z', origin.clone().add(new THREE.Vector3(0, 0, triadLen + 4.5)), '#2563eb');

    // Negative dashed reference ticks (-X, -Y, -Z)
    const negTickMat = new THREE.LineDashedMaterial({
      color: 0x64748b,
      dashSize: 1.5,
      gapSize: 1.2,
      transparent: true,
      opacity: 0.45,
      depthTest: false,
    });
    for (const dirVec of [
      new THREE.Vector3(-10, 0, 0),
      new THREE.Vector3(0, -10, 0),
      new THREE.Vector3(0, 0, -10),
    ]) {
      const g = new THREE.BufferGeometry().setFromPoints([origin, origin.clone().add(dirVec)]);
      const l = new THREE.Line(g, negTickMat);
      l.computeLineDistances();
      l.renderOrder = 19;
      refs.extrudeGizmoGroup.add(l);
    }

    // 2. Active Extrusion Vector Arrow + Translucent Ghost Extrusion Preview
    if (showFaceExtrude) {
      const deltaVec = new THREE.Vector3(0, extrudeDepthMm, 0);
      const isDown = extrudeDepthMm < 0;
      const arrowCol = isDown ? 0x059669 : 0x0284c7;
      add3DArrow(origin, deltaVec, arrowCol, 0.72, 2.0, 5.2, 0.95);
      addAxisLabel(
        `ΔY ${extrudeDepthMm >= 0 ? '+' : ''}${extrudeDepthMm.toFixed(1)}`,
        origin.clone().add(deltaVec).add(new THREE.Vector3(0, isDown ? -5.5 : 5.5, 0)),
        isDown ? '#047857' : '#0369a1'
      );

      const ghostFillMat = new THREE.MeshStandardMaterial({
        color: arrowCol,
        roughness: 0.75,
        metalness: 0.0,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ghostLineMat = new THREE.LineBasicMaterial({
        color: arrowCol,
        transparent: true,
        opacity: 0.65,
      });

      const linePos: number[] = [];
      const triPos: number[] = [];

      for (const fid of selection.ids) {
        const face = paperMesh.faces[fid];
        if (!face || face.vertexIds.length < 3) continue;
        const pts = face.vertexIds
          .map((vid) => paperMesh.vertices[vid])
          .filter(Boolean)
          .map((v) => new THREE.Vector3(v.x, v.y, v.z));
        if (pts.length < 3) continue;

        const capPts = pts.map((p) => p.clone().add(deltaVec));
        // Cap outline + fan tris
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          const ca = capPts[i];
          const cb = capPts[(i + 1) % pts.length];
          linePos.push(ca.x, ca.y, ca.z, cb.x, cb.y, cb.z);
          linePos.push(a.x, a.y, a.z, ca.x, ca.y, ca.z);
          // Wall quad (a, b, cb, ca)
          triPos.push(a.x, a.y, a.z, b.x, b.y, b.z, cb.x, cb.y, cb.z);
          triPos.push(a.x, a.y, a.z, cb.x, cb.y, cb.z, ca.x, ca.y, ca.z);
        }
        if (!extrudeOpenBottom) {
          for (let i = 1; i + 1 < capPts.length; i++) {
            const p0 = capPts[0];
            const p1 = capPts[i];
            const p2 = capPts[i + 1];
            triPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
          }
        }
      }

      if (triPos.length > 0) {
        const tGeo = new THREE.BufferGeometry();
        tGeo.setAttribute('position', new THREE.Float32BufferAttribute(triPos, 3));
        tGeo.computeVertexNormals();
        const tMesh = new THREE.Mesh(tGeo, ghostFillMat);
        tMesh.renderOrder = 15;
        refs.extrudeGizmoGroup.add(tMesh);
      } else {
        ghostFillMat.dispose();
      }
      if (linePos.length > 0) {
        const lGeo = new THREE.BufferGeometry();
        lGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
        const lSeg = new THREE.LineSegments(lGeo, ghostLineMat);
        lSeg.renderOrder = 16;
        refs.extrudeGizmoGroup.add(lSeg);
      } else {
        ghostLineMat.dispose();
      }
    } else if (showEdgeExtrude) {
      const deltaVec = new THREE.Vector3(edgeExtrudeDelta.x, edgeExtrudeDelta.y, edgeExtrudeDelta.z);
      const arrowCol = 0x059669;
      add3DArrow(origin, deltaVec, arrowCol, 0.72, 2.0, 5.2, 0.95);
      addAxisLabel(
        `Δ(${edgeExtrudeDelta.x.toFixed(0)},${edgeExtrudeDelta.y.toFixed(0)},${edgeExtrudeDelta.z.toFixed(0)})`,
        origin.clone().add(deltaVec).add(new THREE.Vector3(0, 5.5, 0)),
        '#047857'
      );

      const ghostFillMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.75,
        metalness: 0.0,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ghostLineMat = new THREE.LineBasicMaterial({
        color: 0x047857,
        transparent: true,
        opacity: 0.78,
      });

      const triPos: number[] = [];
      const linePos: number[] = [];

      for (const eid of selection.ids) {
        const edge = paperMesh.edges[eid];
        if (!edge) continue;
        const va = paperMesh.vertices[edge.v0];
        const vb = paperMesh.vertices[edge.v1];
        if (!va || !vb) continue;

        const a = new THREE.Vector3(va.x, va.y, va.z);
        const b = new THREE.Vector3(vb.x, vb.y, vb.z);
        const ca = a.clone().add(deltaVec);
        const cb = b.clone().add(deltaVec);

        linePos.push(a.x, a.y, a.z, ca.x, ca.y, ca.z);
        linePos.push(b.x, b.y, b.z, cb.x, cb.y, cb.z);
        linePos.push(ca.x, ca.y, ca.z, cb.x, cb.y, cb.z);

        if (deltaVec.lengthSq() > 0.01) {
          triPos.push(a.x, a.y, a.z, b.x, b.y, b.z, cb.x, cb.y, cb.z);
          triPos.push(a.x, a.y, a.z, cb.x, cb.y, cb.z, ca.x, ca.y, ca.z);
        }
      }

      if (triPos.length > 0) {
        const tGeo = new THREE.BufferGeometry();
        tGeo.setAttribute('position', new THREE.Float32BufferAttribute(triPos, 3));
        tGeo.computeVertexNormals();
        const tMesh = new THREE.Mesh(tGeo, ghostFillMat);
        tMesh.renderOrder = 15;
        refs.extrudeGizmoGroup.add(tMesh);
      } else {
        ghostFillMat.dispose();
      }
      if (linePos.length > 0) {
        const lGeo = new THREE.BufferGeometry();
        lGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
        const lSeg = new THREE.LineSegments(lGeo, ghostLineMat);
        lSeg.renderOrder = 16;
        refs.extrudeGizmoGroup.add(lSeg);
      } else {
        ghostLineMat.dispose();
      }
    }

    refs.requestRender();
  }, [
    mode,
    tool,
    selection,
    paperMesh,
    extrudeDepthMm,
    extrudeOpenBottom,
    edgeExtrudeDelta,
    contextMenu,
  ]);

  /* ======================================================================== */
  /* Sync TransformControls Attachment (Mesh, Face/Edge Move/Extrude, Circle) */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const syncAxes = (x: boolean, y: boolean, z: boolean): boolean => {
      let changed = false;
      if (refs.transform.showX !== x) {
        refs.transform.showX = x;
        changed = true;
      }
      if (refs.transform.showY !== y) {
        refs.transform.showY = y;
        changed = true;
      }
      if (refs.transform.showZ !== z) {
        refs.transform.showZ = z;
        changed = true;
      }
      return changed;
    };

    const syncAttachment = (
      obj: THREE.Object3D,
      nextMode: 'translate' | 'rotate' | 'scale',
      showX = true,
      showY = true,
      showZ = true
    ) => {
      let changed = syncAxes(showX, showY, showZ);
      if (refs.transform.mode !== nextMode) {
        refs.transform.setMode(nextMode);
        changed = true;
      }
      if (refs.transform.object !== obj) {
        refs.transform.attach(obj);
        changed = true;
      }
      if (changed) {
        refs.requestRender();
      }
    };

    if (selection?.kind === 'mesh') {
      const rec = refs.loadedMeshes.get(selection.id);
      if (rec) {
        syncAttachment(rec.group, gizmoMode, true, true, true);
        return;
      }
    }

    if (selection?.kind === 'subcontainer') {
      const subObj = refs.addonsGroup.children.find(
        (c) => c.userData.kind === 'subcontainer' && c.userData.id === selection.id
      );
      if (subObj) {
        syncAttachment(subObj, gizmoMode, true, true, true);
        return;
      }
    }

    if (mode === 'foam' && selection?.kind === 'foam-cutout') {
      const selSet = new Set(selection.ids);
      const selectedCutouts = foamState.cutouts.filter((c) => selSet.has(c.id));
      if (selectedCutouts.length > 0) {
        if (!foamCutoutStartSnapshotRef.current) {
          let sumX = 0;
          let sumZ = 0;
          for (const fc of selectedCutouts) {
            if (fc.kind === 'rect' || fc.kind === 'circle') {
              sumX += fc.cx;
              sumZ += fc.cz;
            } else if (fc.contours[0] && fc.contours[0].length > 0) {
              let cx = 0;
              let cz = 0;
              for (const p of fc.contours[0]) {
                cx += p[0];
                cz += p[1];
              }
              sumX += cx / fc.contours[0].length;
              sumZ += cz / fc.contours[0].length;
            }
          }
          refs.circlePivot.position.set(
            sumX / selectedCutouts.length,
            foamState.foamHeight + 0.6,
            sumZ / selectedCutouts.length
          );
        }
        syncAttachment(refs.circlePivot, 'translate', true, true, true);
        refs.requestRender();
        return;
      }
    }

    if (mode === 'paper' && !paperMesh.isConfirmed && selection?.kind === 'circle') {
      const circle = paperMesh.cutouts.find((c) => c.id === selection.id);
      if (circle) {
        if (!circleStartSnapshotRef.current) {
          const cx = circle.center ? circle.center[0] : circle.cx;
          const cy = circle.center ? circle.center[1] : getActualDeckY(paperMesh);
          const cz = circle.center ? circle.center[2] : circle.cz;
          refs.circlePivot.position.set(cx, cy, cz);
        }
        syncAttachment(refs.circlePivot, 'translate', true, Boolean(circle.center), true);
        refs.requestRender();
        return;
      }
    }

    if (mode === 'paper' && !paperMesh.isConfirmed && selection?.kind === 'rect') {
      const rc = (paperMesh.rectCutouts ?? []).find((r) => r.id === selection.id);
      if (rc) {
        if (!circleStartSnapshotRef.current) {
          const cx = rc.center ? rc.center[0] : rc.cx;
          const cy = rc.center ? rc.center[1] : getActualDeckY(paperMesh);
          const cz = rc.center ? rc.center[2] : rc.cz;
          refs.circlePivot.position.set(cx, cy, cz);
        }
        syncAttachment(refs.circlePivot, 'translate', true, Boolean(rc.center), true);
        refs.requestRender();
        return;
      }
    }

    if (
      mode === 'paper' &&
      !paperMesh.isConfirmed &&
      tool === 'extrude-face' &&
      selection?.kind === 'face'
    ) {
      const vids = getSelectionVertexIds(paperMesh, selection);
      const cent = getSelectionCentroid(paperMesh, vids);
      if (cent) {
        if (!extrudeDragRef.current) {
          refs.extrudeTipPivot.position.set(cent.x, cent.y + extrudeDepthMm, cent.z);
        }
        syncAttachment(refs.extrudeTipPivot, 'translate', false, true, false);
        refs.requestRender();
        return;
      }
    }

    if (
      mode === 'paper' &&
      !paperMesh.isConfirmed &&
      tool === 'extrude-edge' &&
      selection?.kind === 'edge'
    ) {
      const vids = getSelectionVertexIds(paperMesh, selection);
      const cent = getSelectionCentroid(paperMesh, vids);
      if (cent) {
        if (!extrudeDragRef.current) {
          refs.extrudeTipPivot.position.set(
            cent.x + edgeExtrudeDelta.x,
            cent.y + edgeExtrudeDelta.y,
            cent.z + edgeExtrudeDelta.z
          );
        }
        syncAttachment(refs.extrudeTipPivot, 'translate', true, true, true);
        refs.requestRender();
        return;
      }
    }

    if (
      mode === 'paper' &&
      !paperMesh.isConfirmed &&
      (tool === 'move' || tool === 'scale') &&
      selection &&
      (selection.kind === 'face' || selection.kind === 'edge')
    ) {
      const vids = getSelectionVertexIds(paperMesh, selection);
      const cent = getSelectionCentroid(paperMesh, vids);
      if (cent) {
        if (!moveStartSnapshotRef.current && !scaleStartSnapshotRef.current) {
          refs.movePivot.position.set(cent.x, cent.y, cent.z);
          refs.movePivot.scale.set(1, 1, 1);
        }
        syncAttachment(
          refs.movePivot,
          tool === 'scale' ? 'scale' : 'translate',
          true,
          true,
          true
        );
        refs.requestRender();
        return;
      }
    }

    if (refs.transform.object) {
      refs.transform.detach();
      refs.requestRender();
    }
  }, [mode, tool, selection, paperMesh, foamState, gizmoMode, extrudeDepthMm, edgeExtrudeDelta, subContainers]);

  /* ======================================================================== */
  /* Visible Mesh Helpers & Foreign 3D Importer (.GLB / .GLTF / .OBJ / .STL)  */
  /* ======================================================================== */
  const isMaterialVisible = (
    mat: THREE.Material | THREE.Material[] | undefined | null
  ): boolean => {
    if (!mat) return true;
    const list = Array.isArray(mat) ? mat : [mat];
    return list.some((m) => {
      if (!m || m.visible === false || m.colorWrite === false) return false;
      if (m.transparent && (m.opacity ?? 1) <= 0.01) return false;
      return true;
    });
  };

  const isMeshObjRenderable = (obj: THREE.Object3D): obj is THREE.Mesh => {
    if (!(obj as THREE.Mesh).isMesh) return false;
    const mesh = obj as THREE.Mesh;
    if (!mesh.geometry) return false;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos || pos.count === 0) return false;
    return isMaterialVisible(mesh.material);
  };

  const getOrBuildLocalTriCache = (geom: THREE.BufferGeometry) => {
    const pos = geom.getAttribute('position');
    const version = pos
      ? pos instanceof THREE.InterleavedBufferAttribute
        ? pos.data.version
        : pos.version
      : 0;
    const existing = localTriCacheRef.current.get(geom);
    if (existing && existing.version === version) return existing;

    const idx = geom.getIndex();
    const triTotal = Math.floor((idx ? idx.count : pos.count) / 3);
    const localTris = new Float32Array(triTotal * 9);
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    const isDirectFloat32 =
      pos instanceof THREE.BufferAttribute &&
      pos.array instanceof Float32Array &&
      pos.itemSize >= 3;
    const posArr = isDirectFloat32 ? (pos.array as Float32Array) : null;
    const stride = pos.itemSize;

    let outIdx = 0;
    for (let t = 0; t < triTotal; t++) {
      const b = t * 3;
      const i0 = idx ? idx.getX(b) : b;
      const i1 = idx ? idx.getX(b + 1) : b + 1;
      const i2 = idx ? idx.getX(b + 2) : b + 2;

      let x0: number, y0: number, z0: number;
      let x1: number, y1: number, z1: number;
      let x2: number, y2: number, z2: number;

      if (posArr) {
        const o0 = i0 * stride;
        const o1 = i1 * stride;
        const o2 = i2 * stride;
        x0 = posArr[o0];
        y0 = posArr[o0 + 1];
        z0 = posArr[o0 + 2];
        x1 = posArr[o1];
        y1 = posArr[o1 + 1];
        z1 = posArr[o1 + 2];
        x2 = posArr[o2];
        y2 = posArr[o2 + 1];
        z2 = posArr[o2 + 2];
      } else {
        x0 = pos.getX(i0);
        y0 = pos.getY(i0);
        z0 = pos.getZ(i0);
        x1 = pos.getX(i1);
        y1 = pos.getY(i1);
        z1 = pos.getZ(i1);
        x2 = pos.getX(i2);
        y2 = pos.getY(i2);
        z2 = pos.getZ(i2);
      }

      if (x0 < minX) minX = x0;
      if (y0 < minY) minY = y0;
      if (z0 < minZ) minZ = z0;
      if (x0 > maxX) maxX = x0;
      if (y0 > maxY) maxY = y0;
      if (z0 > maxZ) maxZ = z0;

      if (x1 < minX) minX = x1;
      if (y1 < minY) minY = y1;
      if (z1 < minZ) minZ = z1;
      if (x1 > maxX) maxX = x1;
      if (y1 > maxY) maxY = y1;
      if (z1 > maxZ) maxZ = z1;

      if (x2 < minX) minX = x2;
      if (y2 < minY) minY = y2;
      if (z2 < minZ) minZ = z2;
      if (x2 > maxX) maxX = x2;
      if (y2 > maxY) maxY = y2;
      if (z2 > maxZ) maxZ = z2;

      localTris[outIdx++] = x0;
      localTris[outIdx++] = y0;
      localTris[outIdx++] = z0;
      localTris[outIdx++] = x1;
      localTris[outIdx++] = y1;
      localTris[outIdx++] = z1;
      localTris[outIdx++] = x2;
      localTris[outIdx++] = y2;
      localTris[outIdx++] = z2;
    }

    const entry = { version, localTris, minX, minY, minZ, maxX, maxY, maxZ };
    localTriCacheRef.current.set(geom, entry);
    return entry;
  };

  const computeVisibleMeshBounds = (root: THREE.Object3D): THREE.Box3 => {
    root.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const instMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();

    const expandBoxWithLocalAabb = (
      lx0: number,
      ly0: number,
      lz0: number,
      lx1: number,
      ly1: number,
      lz1: number,
      mat: THREE.Matrix4
    ) => {
      if (!Number.isFinite(lx0)) return;
      const e = mat.elements;
      for (let mask = 0; mask < 8; mask++) {
        const cx = mask & 1 ? lx1 : lx0;
        const cy = mask & 2 ? ly1 : ly0;
        const cz = mask & 4 ? lz1 : lz0;
        v.set(
          e[0] * cx + e[4] * cy + e[8] * cz + e[12],
          e[1] * cx + e[5] * cy + e[9] * cz + e[13],
          e[2] * cx + e[6] * cy + e[10] * cz + e[14]
        );
        box.expandByPoint(v);
      }
    };

    root.traverseVisible((obj) => {
      if (!isMeshObjRenderable(obj)) return;
      const geom = obj.geometry;
      const pos = geom.getAttribute('position');
      const idx = geom.getIndex();
      const isSkinned = Boolean((obj as THREE.SkinnedMesh).isSkinnedMesh);
      if (isSkinned) {
        (obj as THREE.SkinnedMesh).skeleton?.update();
      }
      const hasDeform =
        Boolean(obj.morphTargetInfluences && obj.morphTargetInfluences.length > 0) || isSkinned;

      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        const im = obj as THREE.InstancedMesh;
        const cache = getOrBuildLocalTriCache(geom);
        for (let k = 0; k < im.count; k++) {
          im.getMatrixAt(k, instMat);
          worldMat.multiplyMatrices(im.matrixWorld, instMat);
          expandBoxWithLocalAabb(
            cache.minX,
            cache.minY,
            cache.minZ,
            cache.maxX,
            cache.maxY,
            cache.maxZ,
            worldMat
          );
        }
        return;
      }

      if (!hasDeform) {
        const cache = getOrBuildLocalTriCache(geom);
        expandBoxWithLocalAabb(
          cache.minX,
          cache.minY,
          cache.minZ,
          cache.maxX,
          cache.maxY,
          cache.maxZ,
          obj.matrixWorld
        );
        return;
      }

      if (idx) {
        const seen = new Uint8Array(pos.count);
        const step = idx.count > 1200000 ? 3 : 1;
        for (let i = 0; i < idx.count; i += step) {
          const vi = idx.getX(i);
          if (seen[vi]) continue;
          seen[vi] = 1;
          if (typeof obj.getVertexPosition === 'function') {
            obj.getVertexPosition(vi, v);
          } else {
            v.fromBufferAttribute(pos, vi);
          }
          v.applyMatrix4(obj.matrixWorld);
          box.expandByPoint(v);
        }
      } else {
        const step = pos.count > 400000 ? Math.ceil(pos.count / 400000) : 1;
        for (let i = 0; i < pos.count; i += step) {
          if (typeof obj.getVertexPosition === 'function') {
            obj.getVertexPosition(i, v);
          } else {
            v.fromBufferAttribute(pos, i);
          }
          v.applyMatrix4(obj.matrixWorld);
          box.expandByPoint(v);
        }
      }
    });

    return box;
  };

  const downscaleOversizedTexture = (tex: THREE.Texture | null | undefined, maxPx = 1024) => {
    if (!tex || !tex.image) return;
    const img = tex.image as { width?: number; height?: number };
    const w = img.width ?? 0;
    const h = img.height ?? 0;
    if (w <= maxPx && h <= maxPx) return;
    if (w <= 0 || h <= 0) return;
    try {
      const scale = maxPx / Math.max(w, h);
      const nw = Math.max(1, Math.round(w * scale));
      const nh = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = nw;
      canvas.height = nh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(tex.image as CanvasImageSource, 0, 0, nw, nh);
      tex.image = canvas;
      tex.needsUpdate = true;
    } catch {
      // Ignore cross-origin or non-drawable images
    }
  };

  const handleFileImport = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file || !sceneRefs.current) return;

    setImportError(null);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const refs = sceneRefs.current;

    try {
      let importedObj: THREE.Group;

      if (ext === 'glb' || ext === 'gltf') {
        const loader = new GLTFLoader();
        const url = URL.createObjectURL(file);
        try {
          const gltf = await loader.loadAsync(url);
          importedObj = gltf.scene;
        } finally {
          URL.revokeObjectURL(url);
        }
      } else if (ext === 'obj') {
        const loader = new OBJLoader();
        const text = await file.text();
        importedObj = loader.parse(text);
      } else if (ext === 'stl') {
        const loader = new STLLoader();
        const buf = await file.arrayBuffer();
        const geom = loader.parse(buf);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.45,
          metalness: 0.2,
        });
        const mesh = new THREE.Mesh(geom, mat);
        importedObj = new THREE.Group();
        importedObj.add(mesh);
      } else {
        setImportError(`Unsupported format ".${ext}". Please upload .GLB, .GLTF, .OBJ, or .STL.`);
        return;
      }

      // Wrap importedObj in normGroup so built-in root transforms on gltf.scene are preserved,
      // and compute visible-only geometry bounds so hidden helper nodes never add a bottom offset.
      const normGroup = new THREE.Group();
      normGroup.add(importedObj);

      const box = computeVisibleMeshBounds(normGroup);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      if (box.isEmpty() || size.lengthSq() < 1e-8) {
        setImportError('Imported 3D file contains no visible triangle geometry.');
        return;
      }

      // Many CAD/Blender exports use meters (< 2.5 units wide); auto-detect and convert meters -> mm
      const maxDim = Math.max(size.x, size.y, size.z);
      const autoScale = maxDim < 2.5 ? 1000 : 1;

      const holder = new THREE.Group();
      normGroup.position.set(-center.x, -box.min.y, -center.z);
      holder.add(normGroup);

      const id = `mesh_${Date.now()}`;
      holder.userData = { importedMeshId: id };
      holder.scale.setScalar(autoScale);
      const scaledH = size.y * autoScale;
      const curDeckY = getActualDeckY(paperMesh);
      const rawStartY =
        mode === 'foam'
          ? Math.max(1, foamState.foamHeight - scaledH * 0.5)
          : Math.max(0, curDeckY - Math.min(scaledH * 0.35, curDeckY * 0.7));
      const startY = Number(rawStartY.toFixed(2));
      holder.position.set(0, startY, 0);

      let totalTriCount = 0;
      holder.traverseVisible((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const posAttr = m.geometry?.getAttribute('position');
          const triCount = (m.geometry?.getIndex()?.count ?? posAttr?.count ?? 0) / 3;
          totalTriCount += triCount;
          m.castShadow = triCount <= 25000;
          m.receiveShadow = true;
          if (!m.material) {
            m.material = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 });
          } else {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const matItem of mats) {
              const std = matItem as THREE.MeshStandardMaterial;
              downscaleOversizedTexture(std.map);
              downscaleOversizedTexture(std.normalMap);
              downscaleOversizedTexture(std.roughnessMap);
              downscaleOversizedTexture(std.metalnessMap);
              downscaleOversizedTexture(std.aoMap);
              downscaleOversizedTexture(std.emissiveMap);
            }
          }
        }
      });

      if (totalTriCount > 150000 && !refs.isSoftwareGl) {
        refs.renderer.setPixelRatio(1);
      }

      const meta: ImportedMeshMeta = {
        id,
        name: file.name,
        position: [0, startY, 0],
        rotationDeg: [0, 0, 0],
        scale: autoScale,
        rawSizeMm: [
          Number(size.x.toFixed(3)),
          Number(size.y.toFixed(3)),
          Number(size.z.toFixed(3)),
        ],
      };

      importedMeshObjectsRef.current.set(id, holder);
      refs.importedGroup.add(holder);
      refs.loadedMeshes.set(id, { meta, group: holder });
      commitImportedMeshes([...importedMeshes, meta]);
      setSelection({ kind: 'mesh', id });
      refs.invalidateShadows();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse 3D mesh file.');
    }
  };

  const updateImportedMeshTransform = (
    id: string,
    patch: Partial<Pick<ImportedMeshMeta, 'position' | 'rotationDeg' | 'scale'>>,
    options?: { continuous?: boolean }
  ) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const rec = refs.loadedMeshes.get(id);
    if (!rec) return;

    if (options?.continuous) armContinuousHistory();
    else onPushHistory();

    const next: ImportedMeshMeta = { ...rec.meta, ...patch };
    rec.meta = next;
    rec.group.position.set(next.position[0], next.position[1], next.position[2]);
    rec.group.rotation.set(
      THREE.MathUtils.degToRad(next.rotationDeg[0]),
      THREE.MathUtils.degToRad(next.rotationDeg[1]),
      THREE.MathUtils.degToRad(next.rotationDeg[2])
    );
    rec.group.scale.setScalar(next.scale);
    onChangeImportedMeshes(importedMeshes.map((m) => (m.id === id ? next : m)));
    refs.invalidateShadows();
  };

  const removeImportedMesh = (id: string) => {
    const refs = sceneRefs.current;
    if (refs) {
      const rec = refs.loadedMeshes.get(id);
      if (rec) {
        refs.importedGroup.remove(rec.group);
        refs.loadedMeshes.delete(id);
      }
      refs.invalidateShadows();
    }
    commitImportedMeshes(importedMeshes.filter((m) => m.id !== id));
    if (selection?.kind === 'mesh' && selection.id === id) setSelection(null);
  };
  removeImportedMeshRef.current = removeImportedMesh;

  const seatMeshThroughPlane = (meshId: string, targetY: number) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const rec = refs.loadedMeshes.get(meshId);
    if (!rec) return;

    const box = computeVisibleMeshBounds(rec.group);
    if (box.isEmpty()) return;
    const midY = (box.min.y + box.max.y) * 0.5;
    const deltaY = targetY - midY;
    const nextY = Number((rec.meta.position[1] + deltaY).toFixed(4));
    updateImportedMeshTransform(meshId, {
      position: [rec.meta.position[0], nextY, rec.meta.position[2]],
    });
  };

  const restMeshOnY = (meshId: string, targetY: number) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const rec = refs.loadedMeshes.get(meshId);
    if (!rec) return;

    const box = computeVisibleMeshBounds(rec.group);
    if (box.isEmpty()) return;
    const deltaY = targetY - box.min.y;
    const nextY = Number((rec.meta.position[1] + deltaY).toFixed(4));
    updateImportedMeshTransform(meshId, {
      position: [rec.meta.position[0], nextY, rec.meta.position[2]],
    });
  };

  const collectWorldMeshParts = (group: THREE.Group, planeYFilter?: number): Float32Array[] => {
    group.updateWorldMatrix(true, true);
    const parts: Float32Array[] = [];
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const instMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();

    const worldYIntersectsFilter = (
      lx0: number,
      ly0: number,
      lz0: number,
      lx1: number,
      ly1: number,
      lz1: number,
      e: number[],
      targetY: number
    ): boolean => {
      if (!Number.isFinite(lx0)) return false;
      const e1 = e[1];
      const e5 = e[5];
      const e9 = e[9];
      const e13 = e[13];
      let wMinY = Infinity;
      let wMaxY = -Infinity;
      for (let mask = 0; mask < 8; mask++) {
        const cx = mask & 1 ? lx1 : lx0;
        const cy = mask & 2 ? ly1 : ly0;
        const cz = mask & 4 ? lz1 : lz0;
        const wy = e1 * cx + e5 * cy + e9 * cz + e13;
        if (wy < wMinY) wMinY = wy;
        if (wy > wMaxY) wMaxY = wy;
      }
      return wMaxY >= targetY - 0.1 && wMinY <= targetY + 0.1;
    };

    const extractFromMesh = (mesh: THREE.Mesh, mat: THREE.Matrix4) => {
      const geom = mesh.geometry;
      const pos = geom.getAttribute('position');
      if (!pos) return;
      const idx = geom.getIndex();
      const hasDeform =
        Boolean(mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) ||
        Boolean((mesh as THREE.SkinnedMesh).isSkinnedMesh);

      if (!hasDeform) {
        const cache = getOrBuildLocalTriCache(geom);
        const src = cache.localTris;
        if (src.length < 9) return;
        const e = mat.elements;
        if (
          planeYFilter !== undefined &&
          !worldYIntersectsFilter(
            cache.minX,
            cache.minY,
            cache.minZ,
            cache.maxX,
            cache.maxY,
            cache.maxZ,
            e,
            planeYFilter
          )
        ) {
          return;
        }
        const e0 = e[0],
          e1 = e[1],
          e2 = e[2],
          e4 = e[4],
          e5 = e[5],
          e6 = e[6],
          e8 = e[8],
          e9 = e[9],
          e10 = e[10],
          e12 = e[12],
          e13 = e[13],
          e14 = e[14];
        const out = new Float32Array(src.length);
        for (let i = 0; i < src.length; i += 3) {
          const lx = src[i];
          const ly = src[i + 1];
          const lz = src[i + 2];
          out[i] = e0 * lx + e4 * ly + e8 * lz + e12;
          out[i + 1] = e1 * lx + e5 * ly + e9 * lz + e13;
          out[i + 2] = e2 * lx + e6 * ly + e10 * lz + e14;
        }
        parts.push(out);
        return;
      }

      const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
      if (triCount <= 0) return;
      const out = new Float32Array(triCount * 9);
      let outPtr = 0;
      for (let t = 0; t < triCount; t++) {
        const b = t * 3;
        const i0 = idx ? idx.getX(b) : b;
        const i1 = idx ? idx.getX(b + 1) : b + 1;
        const i2 = idx ? idx.getX(b + 2) : b + 2;
        if (typeof mesh.getVertexPosition === 'function') {
          mesh.getVertexPosition(i0, va);
          mesh.getVertexPosition(i1, vb);
          mesh.getVertexPosition(i2, vc);
        } else {
          va.fromBufferAttribute(pos, i0);
          vb.fromBufferAttribute(pos, i1);
          vc.fromBufferAttribute(pos, i2);
        }
        va.applyMatrix4(mat);
        vb.applyMatrix4(mat);
        vc.applyMatrix4(mat);
        out[outPtr++] = va.x;
        out[outPtr++] = va.y;
        out[outPtr++] = va.z;
        out[outPtr++] = vb.x;
        out[outPtr++] = vb.y;
        out[outPtr++] = vb.z;
        out[outPtr++] = vc.x;
        out[outPtr++] = vc.y;
        out[outPtr++] = vc.z;
      }
      parts.push(out);
    };

    group.traverseVisible((obj) => {
      if (!isMeshObjRenderable(obj)) return;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        const im = obj as THREE.InstancedMesh;
        for (let k = 0; k < im.count; k++) {
          im.getMatrixAt(k, instMat);
          worldMat.multiplyMatrices(im.matrixWorld, instMat);
          extractFromMesh(im, worldMat);
        }
      } else {
        extractFromMesh(obj, obj.matrixWorld);
      }
    });

    return parts;
  };

  const collectWorldMeshTriangles = (group: THREE.Group): Float32Array => {
    const parts = collectWorldMeshParts(group);
    if (parts.length === 1) return parts[0];
    const totalLen = parts.reduce((acc, p) => acc + p.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const p of parts) {
      merged.set(p, offset);
      offset += p.length;
    }
    return merged;
  };

  const actualDeckY = useMemo(() => getActualDeckY(paperMesh), [paperMesh]);

  const selectedFaceIds = selection?.kind === 'face' ? selection.ids : [];
  const selectedHorizontalFaceAvgY = useMemo(() => {
    if (selectedFaceIds.length === 0) return null;
    const vidSet = new Set<string>();
    for (const fid of selectedFaceIds) {
      const f = paperMesh.faces[fid];
      if (!f) continue;
      const basis = computeFaceBasis3D(paperMesh, f);
      if (Math.abs(basis.normal.y) <= 0.45) continue;
      for (const vid of f.vertexIds) vidSet.add(vid);
    }
    const verts = Array.from(vidSet)
      .map((vid) => paperMesh.vertices[vid])
      .filter(Boolean);
    if (verts.length === 0) return null;
    return Number((verts.reduce((s, v) => s + v.y, 0) / verts.length).toFixed(2));
  }, [selectedFaceIds, paperMesh]);

  const activeSlicePlaneY = selectedHorizontalFaceAvgY ?? actualDeckY;

  const selectedImportedForPreview =
    selection?.kind === 'mesh' ? importedMeshes.find((m) => m.id === selection.id) ?? null : null;
  const activeTargetMeshForPreview = selectedImportedForPreview ?? importedMeshes[0] ?? null;

  const refreshLiveSlicePreview = useCallback(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.disposeGroup(refs.slicePreviewGroup);

    if (mode !== 'paper' || isConfirmed || meshBoolMode !== 'slice' || !activeTargetMeshForPreview) {
      refs.requestRender();
      return;
    }

    const rec = refs.loadedMeshes.get(activeTargetMeshForPreview.id);
    if (!rec) {
      refs.requestRender();
      return;
    }

    // Subtle slice plane outline guide at activeSlicePlaneY
    const hx = cavity.innerL / 2;
    const hz = cavity.innerW / 2;
    const guidePts = [
      new THREE.Vector3(-hx, activeSlicePlaneY + 0.12, -hz),
      new THREE.Vector3(hx, activeSlicePlaneY + 0.12, -hz),
      new THREE.Vector3(hx, activeSlicePlaneY + 0.12, hz),
      new THREE.Vector3(-hx, activeSlicePlaneY + 0.12, hz),
    ];
    const guideGeom = new THREE.BufferGeometry().setFromPoints(guidePts);
    const guideMat = new THREE.LineDashedMaterial({
      color: 0x06b6d4,
      dashSize: 4,
      gapSize: 3,
      transparent: true,
      opacity: 0.55,
    });
    const guideLine = new THREE.LineLoop(guideGeom, guideMat);
    guideLine.computeLineDistances();
    refs.slicePreviewGroup.add(guideLine);

    const parts = collectWorldMeshParts(rec.group, activeSlicePlaneY);
    if (parts.length > 0) {
      const res = extractExactPlaneIntersectionContours(
        parts,
        activeSlicePlaneY,
        cavity.innerL,
        cavity.innerW,
        meshBoolTolMm,
        120,
        0
      );
      if (res && res.contours.length > 0) {
        const contourMat = new THREE.LineBasicMaterial({ color: 0x06b6d4 });
        for (const loop of res.contours) {
          if (loop.length < 3) continue;
          const pts = loop.map(([px, pz]) => new THREE.Vector3(px, activeSlicePlaneY + 0.3, pz));
          const geom = new THREE.BufferGeometry().setFromPoints(pts);
          refs.slicePreviewGroup.add(new THREE.LineLoop(geom, contourMat));
        }
      }
    }

    refs.requestRender();
  }, [
    mode,
    isConfirmed,
    meshBoolMode,
    activeTargetMeshForPreview,
    activeSlicePlaneY,
    cavity.innerL,
    cavity.innerW,
    meshBoolTolMm,
  ]);

  liveSliceUpdateRef.current = refreshLiveSlicePreview;

  useEffect(() => {
    refreshLiveSlicePreview();
  }, [refreshLiveSlicePreview, importedMeshes]);

  const runPaperMeshBooleanCut = (meshId: string) => {
    if (isConfirmed) return;
    const refs = sceneRefs.current;
    if (!refs) return;
    const rec = refs.loadedMeshes.get(meshId);
    if (!rec) return;

    const parts = collectWorldMeshParts(
      rec.group,
      meshBoolMode === 'slice' ? activeSlicePlaneY : undefined
    );
    if (parts.length === 0) {
      if (meshBoolMode === 'slice') {
        const box = computeVisibleMeshBounds(rec.group);
        setImportError(
          !box.isEmpty()
            ? `Visible mesh Y range [${box.min.y.toFixed(1)}..${box.max.y.toFixed(1)} mm] does not cross Plane Y = ${activeSlicePlaneY.toFixed(1)} mm. Click "Seat Through" or adjust Base Deck Elevation.`
            : 'Imported mesh contains no visible triangle geometry.'
        );
      } else {
        setImportError('Imported mesh contains no visible triangle geometry.');
      }
      return;
    }

    const res =
      meshBoolMode === 'slice'
        ? extractExactPlaneIntersectionContours(
            parts,
            activeSlicePlaneY,
            cavity.innerL,
            cavity.innerW,
            meshBoolTolMm,
            160,
            0
          )
        : extractSdfContoursFromTriangles(
            collectWorldMeshTriangles(rec.group),
            cavity.innerL,
            cavity.innerW,
            meshBoolTolMm,
            140,
            { borderClampMm: 0 }
          );

    if (!res) {
      if (meshBoolMode === 'slice') {
        const box = computeVisibleMeshBounds(rec.group);
        const yMiss =
          !box.isEmpty() &&
          (activeSlicePlaneY < box.min.y - 0.05 || activeSlicePlaneY > box.max.y + 0.05);
        setImportError(
          yMiss
            ? `Visible mesh Y range [${box.min.y.toFixed(1)}..${box.max.y.toFixed(1)} mm] does not cross Plane Y = ${activeSlicePlaneY.toFixed(1)} mm. Click "Seat Through" or adjust Base Deck Elevation.`
            : `Plane cut at Y = ${activeSlicePlaneY.toFixed(1)} mm falls outside the paper deck bounds (${cavity.innerL.toFixed(0)}×${cavity.innerW.toFixed(0)} mm). Center the mesh over the deck first.`
        );
      } else {
        setImportError('Imported mesh footprint does not overlap the paper plane. Center it over the deck first.');
      }
      return;
    }

    setImportError(null);
    const cutout: MeshPolygonCutout = {
      id: `mcut_${meshId}`,
      sourceMeshId: meshId,
      label: rec.meta.name.replace(/\.[^.]+$/, ''),
      toleranceMm: meshBoolTolMm,
      mode: meshBoolMode,
      planeY: meshBoolMode === 'slice' ? activeSlicePlaneY : undefined,
      contours: res.contours,
    };
    commitPaperMesh(upsertMeshPolygonCutout(paperMesh, cutout));
  };

  const runSdfBooleanOnMesh = (meshId: string) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const rec = refs.loadedMeshes.get(meshId);
    if (!rec) return;

    const tris = collectWorldMeshTriangles(rec.group);
    const customDepth =
      foamSdfDepthMode === 'custom'
        ? Math.max(0.2, Math.min(foamState.foamHeight, foamSdfCutDepthMm))
        : undefined;
    const cutout = extractMeshSdfCutouts(
      tris,
      cavity.innerL,
      cavity.innerW,
      foamState.foamHeight,
      foamState.sdfToleranceMm,
      foamState.sdfResolution,
      meshId,
      rec.meta.name.replace(/\.[^.]+$/, ''),
      customDepth
    );

    if (!cutout) {
      setImportError('Mesh footprint does not overlap the foam top surface. Center it on X/Z first.');
      return;
    }

    setImportError(null);
    commitFoamState({
      ...foamState,
      cutouts: [
        ...foamState.cutouts.filter((c) => !(c.kind === 'sdf' && c.sourceMeshId === meshId)),
        cutout,
      ],
    });
  };

  /* ======================================================================== */
  /* Camera Mode (Persp / Ortho) & Presets                                    */
  /* ======================================================================== */
  const handleToggleCameraMode = (nextMode: 'perspective' | 'orthographic') => {
    const refs = sceneRefs.current;
    if (!refs || nextMode === cameraMode) return;

    const target = refs.orbit.target.clone();
    const outCam = refs.activeCamera;
    const prevDamping = refs.orbit.enableDamping;
    refs.orbit.enableDamping = false;

    if (nextMode === 'orthographic') {
      const dist = Math.max(20, outCam.position.distanceTo(target));
      const container = mountRef.current;
      const asp = container && container.clientHeight > 0 ? container.clientWidth / container.clientHeight : 1.5;
      const halfH = dist * Math.tan(THREE.MathUtils.degToRad(refs.perspCamera.fov * 0.5));
      refs.orthoCamera.position.copy(refs.perspCamera.position);
      refs.orthoCamera.up.set(0, 1, 0);
      refs.orthoCamera.lookAt(target);
      refs.orthoCamera.left = -halfH * asp;
      refs.orthoCamera.right = halfH * asp;
      refs.orthoCamera.top = halfH;
      refs.orthoCamera.bottom = -halfH;
      refs.orthoCamera.zoom = 1;
      refs.orthoCamera.updateProjectionMatrix();
      refs.activeCamera = refs.orthoCamera;
    } else {
      const effHalfH =
        ((refs.orthoCamera.top - refs.orthoCamera.bottom) * 0.5) /
        Math.max(0.05, refs.orthoCamera.zoom);
      const newDist = Math.max(
        25,
        effHalfH / Math.tan(THREE.MathUtils.degToRad(refs.perspCamera.fov * 0.5))
      );
      const dir = refs.orthoCamera.position.clone().sub(target);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
      dir.normalize().multiplyScalar(newDist);
      refs.perspCamera.position.copy(target).add(dir);
      refs.perspCamera.up.set(0, 1, 0);
      refs.perspCamera.lookAt(target);
      refs.perspCamera.updateProjectionMatrix();
      refs.activeCamera = refs.perspCamera;
    }

    refs.orbit.object = refs.activeCamera;
    refs.transform.camera = refs.activeCamera;
    refs.orbit.update();
    refs.orbit.saveState();
    refs.orbit.enableDamping = prevDamping;
    setCameraMode(nextMode);
    savePreferredCameraProjection(nextMode);
    refs.requestRender();
  };

  const setCameraAxisView = (view: 'iso' | AxisViewDirection) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const span = Math.max(cavity.cavityL, cavity.cavityW, 130);
    const centerY =
      view === '+z' || view === '-z' || view === '+x' || view === '-x'
        ? cavity.cavityH * 0.45
        : Math.min(20, cavity.cavityH * 0.35);
    const target = new THREE.Vector3(0, centerY, 0);

    let pos: THREE.Vector3;
    switch (view) {
      case '+y':
        pos = new THREE.Vector3(0, centerY + span * 1.45, span * 0.015);
        break;
      case '-y':
        pos = new THREE.Vector3(0, centerY - span * 1.45, span * 0.015);
        break;
      case '+z':
        pos = new THREE.Vector3(0, centerY, span * 1.35);
        break;
      case '-z':
        pos = new THREE.Vector3(0, centerY, -span * 1.35);
        break;
      case '+x':
        pos = new THREE.Vector3(span * 1.35, centerY, 0);
        break;
      case '-x':
        pos = new THREE.Vector3(-span * 1.35, centerY, 0);
        break;
      case 'iso':
      default:
        pos = new THREE.Vector3(span * 0.9, span * 0.85, span * 1.1);
        break;
    }

    const prevDamping = refs.orbit.enableDamping;
    refs.orbit.enableDamping = false;

    const container = mountRef.current;
    const asp = container && container.clientHeight > 0 ? container.clientWidth / container.clientHeight : 1.5;
    const halfH = span * 0.65;

    refs.perspCamera.position.copy(pos);
    refs.perspCamera.up.set(0, 1, 0);
    refs.perspCamera.lookAt(target);
    refs.perspCamera.updateProjectionMatrix();

    refs.orthoCamera.position.copy(pos);
    refs.orthoCamera.up.set(0, 1, 0);
    refs.orthoCamera.lookAt(target);
    refs.orthoCamera.left = -halfH * asp;
    refs.orthoCamera.right = halfH * asp;
    refs.orthoCamera.top = halfH;
    refs.orthoCamera.bottom = -halfH;
    refs.orthoCamera.zoom = 1;
    refs.orthoCamera.updateProjectionMatrix();

    refs.orbit.target.copy(target);
    refs.orbit.update();
    refs.orbit.saveState();
    refs.orbit.enableDamping = prevDamping;

    setCameraPresetState((prev) => ({
      active: view,
      topDir: view === '+y' || view === '-y' ? view : prev.topDir,
      frontDir: view === '+z' || view === '-z' ? view : prev.frontDir,
      sideDir: view === '+x' || view === '-x' ? view : prev.sideDir,
    }));
    refs.requestRender();
  };

  const handleTogglePresetGroup = (group: 'iso' | 'top' | 'front' | 'side') => {
    if (group === 'iso') {
      setCameraAxisView('iso');
      return;
    }
    if (group === 'top') {
      const next: '+y' | '-y' =
        cameraPresetState.active === '+y'
          ? '-y'
          : cameraPresetState.active === '-y'
            ? '+y'
            : cameraPresetState.topDir;
      setCameraAxisView(next);
      return;
    }
    if (group === 'front') {
      const next: '+z' | '-z' =
        cameraPresetState.active === '+z'
          ? '-z'
          : cameraPresetState.active === '-z'
            ? '+z'
            : cameraPresetState.frontDir;
      setCameraAxisView(next);
      return;
    }
    const next: '+x' | '-x' =
      cameraPresetState.active === '+x'
        ? '-x'
        : cameraPresetState.active === '-x'
          ? '+x'
          : cameraPresetState.sideDir;
    setCameraAxisView(next);
  };

  const displayedPaperDieline = useMemo(() => {
    if (dielinePreviewScope === 'all') return combinedSeparatedDieline;
    if (dielinePreviewScope === 'active') return unfoldResult.dieline;
    const found = paperBodyUnfolds.find((item) => item.body.id === dielinePreviewScope);
    return found ? found.unfold.dieline : unfoldResult.dieline;
  }, [dielinePreviewScope, combinedSeparatedDieline, unfoldResult.dieline, paperBodyUnfolds]);

  const activeDieline = mode === 'paper' ? displayedPaperDieline : foamDieline;
  const selectedFaces = useMemo(
    () =>
      selection?.kind === 'face'
        ? selection.ids.map((id) => paperMesh.faces[id]).filter(Boolean)
        : [],
    [selection, paperMesh.faces]
  );
  const selectedEdges = useMemo(
    () =>
      selection?.kind === 'edge'
        ? selection.ids.map((id) => paperMesh.edges[id]).filter(Boolean)
        : [],
    [selection, paperMesh.edges]
  );
  const selectedCircle =
    selection?.kind === 'circle' ? paperMesh.cutouts.find((c) => c.id === selection.id) ?? null : null;
  const selectedPaperRect =
    selection?.kind === 'rect'
      ? (paperMesh.rectCutouts ?? []).find((r) => r.id === selection.id) ?? null
      : null;
  const selectedPaperSlot: PaperEdgeSlot | null =
    selection?.kind === 'slot'
      ? (paperMesh.slots ?? []).find((s) => s.id === selection.id) ?? null
      : null;
  const selectedImported =
    selection?.kind === 'mesh' ? importedMeshes.find((m) => m.id === selection.id) ?? null : null;
  const activeTargetMesh = selectedImported ?? importedMeshes[0] ?? null;
  const activeTargetYRange = useMemo(() => {
    if (!activeTargetMesh) return null;
    const group = importedMeshObjectsRef.current.get(activeTargetMesh.id);
    if (!group) return null;
    group.position.set(
      activeTargetMesh.position[0],
      activeTargetMesh.position[1],
      activeTargetMesh.position[2]
    );
    group.rotation.set(
      THREE.MathUtils.degToRad(activeTargetMesh.rotationDeg[0]),
      THREE.MathUtils.degToRad(activeTargetMesh.rotationDeg[1]),
      THREE.MathUtils.degToRad(activeTargetMesh.rotationDeg[2])
    );
    group.scale.setScalar(activeTargetMesh.scale);
    const box = computeVisibleMeshBounds(group);
    if (box.isEmpty()) return null;
    return {
      minY: Number(box.min.y.toFixed(1)),
      maxY: Number(box.max.y.toFixed(1)),
    };
  }, [activeTargetMesh, importedMeshObjectsRef]);
  const selectedCentroid = useMemo(() => {
    if (
      !selection ||
      selection.kind === 'mesh' ||
      selection.kind === 'subcontainer' ||
      selection.kind === 'circle' ||
      selection.kind === 'rect' ||
      selection.kind === 'slot' ||
      selection.kind === 'foam-cutout'
    ) {
      return null;
    }
    return getSelectionCentroid(paperMesh, getSelectionVertexIds(paperMesh, selection));
  }, [paperMesh, selection]);
  const paperSeamMetrics = useMemo(
    () => computePaperSeamSpec(paperMesh, params, Math.PI * 0.5),
    [paperMesh, params]
  );

  return (
    <div className="flex-1 flex flex-col gap-2.5 lg:gap-0 min-w-0 min-h-0 overflow-y-auto lg:overflow-hidden lg:h-full">
      {/* Multi-Drawer Special Case Selector Bar */}
      {params.style === 'drawer' && drawerCount > 1 && onSelectDrawerIndex && (
        <div
          data-silhouette-region="insert-drawers"
          className="bg-transparent border-b border-[#cbd4e5]/70 dark:border-[#303d56] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold tracking-wide text-[#53627b] dark:text-[#c4cee2] mr-1">
              Drawer Insert:
            </span>
            {Array.from({ length: drawerCount }, (_, i) => {
              const active = i === activeDrawerIndex;
              const dMode = drawerModes?.[i] ?? (active ? mode : 'paper');
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    onSelectDrawerIndex(i);
                    setSelection(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59]/55 dark:border-[#91a5ff]/70 text-white'
                      : 'bg-[#c7d2e8]/82 dark:bg-[#313742]/88 border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                  }`}
                >
                  <span>Drawer {i + 1}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      active ? 'text-white/80' : 'text-[#53627b] dark:text-[#c4cee2]'
                    }`}
                  >
                    {dMode === 'foam' ? 'Foam' : 'Paper'}
                  </span>
                </button>
              );
            })}
          </div>

          {onCopyDrawerToAll && (
            <button
              type="button"
              onClick={() => onCopyDrawerToAll(activeDrawerIndex)}
              className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#c7d2e8]/82 dark:bg-[#313742]/88 text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] transition-colors cursor-pointer"
              title="Copy the active drawer's insert design to all other drawers in this sleeve"
            >
              Copy Drawer {activeDrawerIndex + 1} to all
            </button>
          )}
        </div>
      )}

      {/* Top Engineering Tool Ribbon */}
      <div
        data-silhouette-region="insert-ribbon"
        className="bg-transparent border-b border-[#cbd4e5]/70 dark:border-[#303d56] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0 relative z-30 w-full"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Paper vs Foam Mode Toggle */}
          <div className="inline-flex p-0.5 bg-[#c7d2e8] dark:bg-[#313742] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-lg">
            <button
              type="button"
              onClick={() => {
                onChangeMode('paper');
                setSelection(null);
              }}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'paper'
                  ? 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#182139] dark:text-white shadow-xs'
                  : 'text-[#53627b] dark:text-[#c4cee2] hover:text-[#182139] dark:hover:text-white'
              }`}
            >
              Paper Compartment
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeMode('foam');
                setSelection(null);
              }}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'foam'
                  ? 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#182139] dark:text-white shadow-xs'
                  : 'text-[#53627b] dark:text-[#c4cee2] hover:text-[#182139] dark:hover:text-white'
              }`}
            >
              Foam Cuboid
            </button>
          </div>

          <span className="text-[11px] font-mono text-[#53627b] dark:text-[#c4cee2]">
            Cavity · {fmtUnit(cavity.cavityL)} × {fmtUnit(cavity.cavityW)} × {fmtUnit(cavity.cavityH)}
          </span>

          {(params.style === 'rte' ||
            params.style === 'ste' ||
            params.style === 'crashlock' ||
            params.style === 'rsc' ||
            params.style === 'bag' ||
            params.style === 'reft' ||
            params.style === 'gable' ||
            params.style === 'cylinder' ||
            params.style === 'pillow' ||
            params.style === 'polygon' ||
            params.style === 'pizza') && (
            <span className="text-[11px] text-[#6c4f13] dark:text-[#ffe08a] bg-[#f5ecd1]/90 dark:bg-[#3c2d0f]/92 border border-[#b89543]/55 rounded-md px-2 py-0.5">
              {params.style === 'bag'
                ? 'Paper Bag active'
                : params.style === 'rsc'
                  ? 'RSC Shipping Carton (0201) active'
                  : params.style === 'ste'
                    ? 'Straight Tuck End Carton active'
                    : params.style === 'crashlock'
                      ? 'Crash-Lock Bottom Carton active'
                      : params.style === 'reft'
                        ? 'Roll-End Front Tuck Mailer active'
                        : params.style === 'gable'
                          ? 'Gable Carry Box active'
                          : params.style === 'cylinder'
                            ? 'Round Cylinder Tube active'
                            : params.style === 'pillow'
                              ? 'Pillow Gift Box active'
                              : params.style === 'polygon'
                                ? `${params.polygonSides === 8 ? 'Octagon' : 'Hexagon'} Box active`
                                : params.style === 'pizza'
                                  ? 'Pizza / Flat Hinged Box active'
                                  : 'RTE Carton active'}
            </span>
          )}
        </div>

        {/* Camera Dropdown + Reference Importer + Confirm Design + Export */}
        <div className="flex flex-wrap items-center gap-1.5">
          <PinnableDropdown
            panelId="compartment.viewportOptions"
            label="View & Camera"
            overWebGL={true}
            align="right"
            badge={cameraMode === 'perspective' ? 'Persp' : 'Ortho'}
          >
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#53627b] dark:text-[#c4cee2] block">
                  Projection
                </span>
                <div className="grid grid-cols-2 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-lg overflow-hidden bg-[#e3e9f5] dark:bg-[#23272e] text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => handleToggleCameraMode('perspective')}
                    className={`py-1.5 cursor-pointer border-r border-[#b7c3d9]/38 dark:border-[#343a44] ${
                      cameraMode === 'perspective'
                        ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white'
                        : 'text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                    }`}
                  >
                    Perspective
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleCameraMode('orthographic')}
                    className={`py-1.5 cursor-pointer ${
                      cameraMode === 'orthographic'
                        ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white'
                        : 'text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                    }`}
                  >
                    Orthographic
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#53627b] dark:text-[#c4cee2] block">
                  Camera Angle (Click again to flip)
                </span>
                <div className="grid grid-cols-4 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-lg overflow-hidden bg-[#e3e9f5] dark:bg-[#23272e] text-[11px] font-medium">
                  {(
                    [
                      { id: 'iso', label: 'Iso', title: 'Isometric 3D View', isActive: cameraPresetState.active === 'iso' },
                      {
                        id: 'top',
                        label: cameraPresetState.active === '-y' ? 'Bot' : 'Top',
                        title: 'Click again to toggle Top (+Y) ↔ Bottom (-Y)',
                        isActive: cameraPresetState.active === '+y' || cameraPresetState.active === '-y',
                      },
                      {
                        id: 'front',
                        label: cameraPresetState.active === '-z' ? 'Back' : 'Front',
                        title: 'Click again to toggle Front (+Z) ↔ Back (-Z)',
                        isActive: cameraPresetState.active === '+z' || cameraPresetState.active === '-z',
                      },
                      {
                        id: 'side',
                        label: cameraPresetState.active === '-x' ? 'Side L' : cameraPresetState.active === '+x' ? 'Side R' : 'Side',
                        title: 'Click again to toggle Right (+X) ↔ Left (-X)',
                        isActive: cameraPresetState.active === '+x' || cameraPresetState.active === '-x',
                      },
                    ] as const
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      title={cam.title}
                      onClick={() => handleTogglePresetGroup(cam.id)}
                      className={`py-1.5 border-r last:border-r-0 border-[#b7c3d9]/38 dark:border-[#343a44] uppercase cursor-pointer transition-colors ${
                        cam.isActive
                          ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white font-semibold'
                          : 'text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] hover:text-[#182139] dark:hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1 border-t border-[#b7c3d9]/30 dark:border-[#34425d] flex flex-wrap gap-1.5">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#303e59] dark:text-[#f2f0ec] px-2.5 py-1 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCavityGhost}
                    onChange={(e) => setShowCavityGhost(e.target.checked)}
                    className="rounded border-[#b7c3d9]/42 dark:border-[#383e48] accent-[#304bb6] dark:accent-[#91a5ff]"
                  />
                  <span>Box Volume</span>
                </label>

                {importedMeshes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !lockRefMeshes;
                      setLockRefMeshes(next);
                      if (next && selection?.kind === 'mesh') {
                        setSelection(null);
                      }
                    }}
                    title="Ignore reference mesh clicks so paper edges & faces underneath select cleanly"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                      lockRefMeshes
                        ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59]/55 dark:border-[#91a5ff]/70 text-white'
                        : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                    }`}
                  >
                    {lockRefMeshes ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    <span>{lockRefMeshes ? 'Ref Locked' : 'Lock Ref'}</span>
                  </button>
                )}

                {mode === 'paper' && (
                  <button
                    type="button"
                    disabled={isConfirmed}
                    onClick={() => {
                      commitPaperMesh(createInitialCompartmentMesh(params));
                      setSelection(null);
                      setContextMenu(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#303e59] dark:text-[#f2f0ec] bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] disabled:opacity-40 rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Plane</span>
                  </button>
                )}
              </div>
            </div>
          </PinnableDropdown>

          <button
            type="button"
            onClick={() => updateStudio({ showGrid: !studio.showGrid })}
            title={studio.showGrid ? 'Hide floor grid' : 'Show floor grid'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              studio.showGrid
                ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59]/55 dark:border-[#91a5ff]/70 text-white'
                : 'bg-[#e9eef9]/90 dark:bg-[#1f2329]/92 border-[#b7c3d9]/42 dark:border-[#383e48] text-[#26324d] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Grid</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf,.obj,.stl"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#26324d] dark:text-white bg-[#e9eef9]/90 dark:bg-[#1f2329]/92 border border-[#b7c3d9]/42 dark:border-[#383e48] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded-lg cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#283b88] dark:text-[#edf2fb]" />
            <span>Import Mesh</span>
          </button>

          <div className="inline-flex border border-[#b7c3d9]/42 dark:border-[#383e48] rounded-lg overflow-hidden bg-[#e9eef9]/90 dark:bg-[#1f2329]/92">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#26324d] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] disabled:opacity-40 border-r border-[#b7c3d9]/30 dark:border-[#34425d] cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#26324d] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Redo</span>
            </button>
          </div>

          {mode === 'paper' && (
            <>
              <button
                type="button"
                disabled={isConfirmed}
                onClick={() =>
                  commitPaperMesh(
                    setPaperThicknessSettings(paperMesh, {
                      isSolidified: !(paperMesh.isSolidified ?? false),
                    })
                  )
                }
                title={
                  paperMesh.isSolidified
                    ? `Solidified with ${paperSeamMetrics.thicknessMm.toFixed(2)}mm caliper · Click to return to 0-thickness plane`
                    : `0-Thickness construction plane · Click to apply unified ${paperSeamMetrics.thicknessMm.toFixed(2)}mm caliper solidify`
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-45 transition-colors ${
                  paperMesh.isSolidified
                    ? 'bg-cyan-700 border-cyan-800 text-white hover:bg-cyan-800'
                    : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/45 dark:border-[#3a404a] text-[#182139] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {paperMesh.isSolidified
                    ? `Solidified (${paperSeamMetrics.thicknessMm.toFixed(2)}mm)`
                    : `Solidify (${paperSeamMetrics.thicknessMm.toFixed(2)}mm)`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  commitPaperMesh(setCompartmentConfirmed(paperMesh, !isConfirmed));
                  setContextMenu(null);
                  if (!isConfirmed) setSelection(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                  isConfirmed
                    ? 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#303e59]/45 dark:border-[#91a5ff]/60 text-[#182139] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                    : 'bg-[#f5ecd1]/90 dark:bg-[#3c2d0f]/92 border-[#b89543]/60 text-[#6c4f13] dark:text-[#ffe08a] hover:bg-[#efe1b8] dark:hover:bg-[#4a3712]'
                }`}
              >
                {isConfirmed ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Confirmed (Unlock)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Design</span>
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onExportCompartment}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] rounded-lg cursor-pointer shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export 1:1 Dieline</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Grid: Left Tool Palette (Paper) + 3D Canvas + Right Inspector & Live Dieline */}
      <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-0 min-h-0">
        {/* Paper Tool Palette */}
        {mode === 'paper' && (
          <aside
            data-silhouette-region="insert-sidebar"
            className="w-full lg:w-44 xl:w-52 bg-transparent border-b-[0.5px] lg:border-b-0 lg:border-r-[0.5px] border-[#cbd4e5]/70 dark:border-[#303d56] flex lg:flex-col overflow-x-auto lg:overflow-y-auto shrink-0"
          >
            <CollapsiblePanel
              panelId="compartment.tools"
              title="3D Mesh Tools"
              priority="high"
              headerActions={isConfirmed ? <Lock className="w-3 h-3 text-[#283b88] dark:text-[#edf2fb]" /> : undefined}
            >
              <div className="flex lg:flex-col gap-1.5 overflow-x-auto">
                {PAPER_TOOLS.map((t) => {
                  const active = tool === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={isConfirmed && t.id !== 'select'}
                      onClick={() => {
                        setTool(t.id);
                        setContextMenu(null);
                      }}
                      className={`flex items-center gap-2 px-2.5 py-1.5 text-left rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                        active
                          ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59]/55 dark:border-[#91a5ff]/70 text-white shadow-xs'
                          : 'bg-[#e9eef9]/88 dark:bg-[#1f2329]/90 border-[#b7c3d9]/38 dark:border-[#343a44] text-[#26324d] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                      }`}
                    >
                      {t.id === 'select' && <MousePointer className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'loop-cut' && <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'move' && <Move className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'scale' && <Maximize2 className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'extrude-face' && <Layers className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'extrude-edge' && <BoxIcon className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'cut-edge' && <Scissors className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-red-600 dark:text-red-300'}`} />}
                      {t.id === 'circle-cut' && <Circle className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'rect-cut' && <Square className="w-3.5 h-3.5 shrink-0" />}
                      {t.id === 'corner-relief' && <CircleDot className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-amber-600 dark:text-amber-300'}`} />}
                      {t.id === 'slot-cut' && <BetweenHorizontalStart className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-emerald-700 dark:text-emerald-300'}`} />}
                      {t.id === 'chasm' && <Grid2x2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-cyan-700 dark:text-cyan-300'}`} />}
                      {t.id === 'corner-fillet' && <Spline className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-indigo-700 dark:text-indigo-200'}`} />}
                      {t.id === 'symmetrize' && <FlipHorizontal2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-[#283b88] dark:text-[#edf2fb]'}`} />}
                      <span>{t.label}</span>
                    </button>
                  );
                })}

                {/* Multi-Select Tool Toggle & Quick Helpers */}
                <div className="pt-1 lg:pt-2 lg:border-t border-[#b7c3d9]/30 dark:border-[#34425d] flex lg:flex-col gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isConfirmed}
                    onClick={() => {
                      setMultiSelectMode((prev) => !prev);
                      setContextMenu(null);
                    }}
                    title="Toggle Multi-Select mode (or hold Shift while clicking faces/edges)"
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                      multiSelectMode
                        ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59]/55 dark:border-[#91a5ff]/70 text-white'
                        : 'bg-[#e9eef9]/88 dark:bg-[#1f2329]/90 border-[#b7c3d9]/38 dark:border-[#343a44] text-[#26324d] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                    }`}
                  >
                    <span>Multi-Select</span>
                    <span
                      className={`text-[10px] font-mono px-1 rounded ${
                        multiSelectMode ? 'bg-white/20 text-white' : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#53627b] dark:text-[#c4cee2]'
                      }`}
                    >
                      {multiSelectMode ? 'ON' : 'Shift'}
                    </span>
                  </button>

                  {!isConfirmed && (
                    <div className="hidden lg:grid grid-cols-2 gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() =>
                          setSelection({ kind: 'face', ids: Object.keys(paperMesh.faces) }, true)
                        }
                        className="px-1.5 py-1 rounded-md border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e9eef9]/85 dark:bg-[#1f2329]/88 hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[#303e59] dark:text-[#f2f0ec] font-medium cursor-pointer"
                      >
                        All Faces
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelection(null, true)}
                        disabled={!selection}
                        className="px-1.5 py-1 rounded-md border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e9eef9]/85 dark:bg-[#1f2329]/88 hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[#303e59] dark:text-[#f2f0ec] font-medium disabled:opacity-40 cursor-pointer"
                      >
                        Clear Sel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </CollapsiblePanel>

            <div className="hidden lg:block mt-auto">
              <CollapsiblePanel
                panelId="compartment.snapping"
                title="Snapping & Legend"
                priority="low"
                summary={snapMm === 0 ? 'Free' : `${snapMm}mm`}
              >
                <div className="space-y-2 text-[11px] text-[#303e59] dark:text-[#f2f0ec]">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#26324d] dark:text-white">Increment</span>
                    <select
                      value={snapMm}
                      onChange={(e) => setSnapMm(Number(e.target.value))}
                      className="border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-md px-1.5 py-0.5 text-[11px] bg-[#e3e9f5] dark:bg-[#23272e] font-mono text-[#182139] dark:text-white"
                    >
                      <option value={0.5}>0.5 mm</option>
                      <option value={1}>1.0 mm</option>
                      <option value={2.5}>2.5 mm</option>
                      <option value={5}>5.0 mm</option>
                      <option value={0}>Free</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    {(
                      [
                        { key: 'vertex', label: 'Verts' },
                        { key: 'midpoint', label: 'Mid 1/2' },
                        { key: 'quarter', label: '1/4 & 3/4' },
                        { key: 'faceCenter', label: 'Face Ctr' },
                        { key: 'grid', label: 'Grid' },
                      ] as const
                    ).map((item) => {
                      const enabled = snapTargets[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setSnapTargets((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                          }
                          className={`px-1.5 py-1 rounded-md border text-left font-medium cursor-pointer transition-colors flex items-center justify-between ${
                            enabled
                              ? 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#303e59]/45 dark:border-[#91a5ff]/60 text-[#182139] dark:text-white'
                              : 'bg-[#e9eef9]/85 dark:bg-[#1f2329]/88 border-[#b7c3d9]/38 dark:border-[#343a44] text-[#53627b] dark:text-[#c4cee2] hover:text-[#182139] dark:hover:text-white'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span className="font-mono text-[9px]">{enabled ? 'ON' : 'OFF'}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-1 text-[10px] text-[#53627b] dark:text-[#c4cee2] pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 bg-red-600 inline-block" />
                      <span>Red: Cut Here / Border</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 bg-blue-600 inline-block" />
                      <span>Blue: Fold Crease</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 bg-orange-500 inline-block" />
                      <span>Orange: Loop needs Cut</span>
                    </div>
                  </div>
                </div>
              </CollapsiblePanel>
            </div>
          </aside>
        )}

        {/* Center 3D CAD Column: Canvas Viewport + Bottom Viewport Controls Panel */}
        <div
          data-silhouette-region="insert-canvas"
          className="flex-1 flex flex-col min-h-[300px] sm:min-h-[340px] lg:min-h-0 min-w-0"
        >
          <div
            ref={viewportStageRef}
            className="relative flex-1 min-h-[240px] lg:min-h-0 overflow-hidden"
            style={{
              background: `linear-gradient(180deg, ${studio.bgColor} 0%, ${studio.bgColor2} 100%)`,
            }}
          >
            <div ref={mountRef} className="absolute inset-0 overflow-hidden" />

          {/* Interactive 3D Camera Orientation Gizmo */}
          <div className="absolute top-3 right-3 z-20">
            <CameraOrientationGizmo
              ref={gizmoRef}
              onSelectAxis={(ax) => setCameraAxisView(ax)}
              size={92}
            />
          </div>

          {/* Floating Volume Gizmo Mode Bar (Move / Rotate / Scale) for Sub-Containers & Imported Meshes */}
          {(selection?.kind === 'subcontainer' || selection?.kind === 'mesh') && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 sage-hud-surface rounded-lg p-1 flex items-center gap-1 shadow-lg border border-[#b7c3d9]/60 dark:border-[#3c434f]">
              <span className="px-2 text-[10px] font-semibold text-[#46546e] dark:text-[#c4cee2] whitespace-nowrap">
                {selection.kind === 'subcontainer' ? 'Sub-Box Gizmo' : 'Volume Gizmo'}
              </span>
              {(
                [
                  { id: 'translate', label: 'Location' },
                  { id: 'rotate', label: 'Rotation' },
                  { id: 'scale', label: 'Scale' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGizmoMode(m.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                    gizmoMode === m.id
                      ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white'
                      : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#26324d] dark:text-white hover:bg-[#d4def1] dark:hover:bg-[#34425d]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {webglLost && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#202a42]/80 p-4">
              <div className="sage-hud-surface rounded-xl px-4 py-3 max-w-sm text-center space-y-2">
                <p className="text-xs font-semibold text-[#182139] dark:text-white">
                  3D Graphics Context Paused
                </p>
                <p className="text-[11px] text-[#303e59] dark:text-[#f2f0ec]">
                  Your browser reclaimed the WebGL context. Wait a moment for automatic recovery or reload if needed.
                </p>
              </div>
            </div>
          )}

          {/* Static CAD HUD Overlay (No backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5 max-w-[68%]">
            <div className="sage-hud-surface rounded-lg px-3 py-1.5 text-[11px] text-[#303e59] dark:text-[#f2f0ec]">
              <span className="font-semibold text-[#182139] dark:text-white">
                {mode === 'paper'
                  ? isConfirmed
                    ? 'Confirmed Compartment (Locked)'
                    : PAPER_TOOLS.find((t) => t.id === tool)?.label
                  : 'Foam Boolean Cuboid'}
              </span>
              {(selection?.kind === 'face' || selection?.kind === 'edge') && selection.ids.length > 1 && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-[#e3e9f5] dark:bg-[#23272e] text-[#182139] dark:text-white font-semibold text-[10px]">
                  {selection.ids.length} {selection.kind === 'face' ? 'faces' : 'edges'} selected
                </span>
              )}
              {selection?.kind === 'foam-cutout' && selection.ids.length > 1 && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950/80 text-cyan-900 dark:text-cyan-100 font-semibold text-[10px]">
                  {selection.ids.length} cutouts selected
                </span>
              )}
              {(mode === 'paper' || selection?.kind === 'foam-cutout') && activeSnapLabel && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-[#304bb6]/15 text-[#283b88] dark:text-[#edf2fb] font-mono font-semibold text-[10px]">
                  Snap: {activeSnapLabel}
                </span>
              )}
              <span className="text-[#53627b] dark:text-[#c4cee2] ml-2">
                {hoverInfo ||
                  (mode === 'paper'
                    ? isConfirmed
                      ? 'Non-destructive draft locked. Click "Confirmed (Unlock)" to revise cutouts or topology.'
                      : PAPER_TOOLS.find((t) => t.id === tool)?.shortHint
                    : selection?.kind === 'foam-cutout'
                      ? 'Drag X/Z to move · Y for depth · Shift+Click multi-select · Hold Ctrl to snap vertex, edge (0, 1/4, 1/2, 3/4, 1), & face axis'
                      : 'Click cutout for 3D Move gizmo · Shift+Click to multi-select · Hold Ctrl while moving to snap')}
              </span>
            </div>
            {importError && (
              <div className="bg-red-50/95 border border-[#7a4646] text-[#ebb0b0] rounded-lg px-2.5 py-1 text-[11px] font-medium">
                {importError}
              </div>
            )}
          </div>

          {/* Interactive 3D Extrude Direction Dock (drag 3D arrow handle or aim axis & apply) */}
          {mode === 'paper' &&
            !isConfirmed &&
            ((tool === 'extrude-face' && selectedFaces.length > 0) ||
              (tool === 'extrude-edge' && selectedEdges.length > 0)) && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/40 dark:border-[#383e48] rounded-md shadow-md px-3 py-2 flex items-center gap-2.5 text-xs">
                {tool === 'extrude-face' ? (
                  <>
                    <span className="font-semibold text-[#222d49] dark:text-white whitespace-nowrap">
                      Extrude {selectedFaces.length > 1 ? `${selectedFaces.length} Faces` : 'Face'}
                    </span>
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#e3e9f5] dark:bg-[#23272e] text-[#222d49] dark:text-white tabular-nums">
                      ΔY {extrudeDepthMm >= 0 ? `+${extrudeDepthMm.toFixed(1)}` : extrudeDepthMm.toFixed(1)} mm
                    </span>
                    <button
                      type="button"
                      onClick={() => setExtrudeDepthMm((d) => (d === 0 ? -14 : -d))}
                      className="px-2 py-1 text-[11px] font-medium border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e3e9f5] dark:bg-[#23272e] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[#303e59] dark:text-[#f2f0ec] rounded cursor-pointer whitespace-nowrap"
                    >
                      Flip ±Y
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const { state, newFaceIds } = extrudeFacesBatch(
                          paperMesh,
                          selectedFaces.map((f) => f.id),
                          extrudeDepthMm,
                          extrudeOpenBottom,
                          cavity.cavityH
                        );
                        commitPaperMesh(state);
                        if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded cursor-pointer whitespace-nowrap"
                    >
                      Apply Extrude
                    </button>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[#222d49] dark:text-white whitespace-nowrap">
                      Extrude {selectedEdges.length > 1 ? `${selectedEdges.length} Edges` : 'Edge'}
                    </span>
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#e3e9f5] dark:bg-[#23272e] text-[#222d49] dark:text-white tabular-nums">
                      Δ({edgeExtrudeDelta.x.toFixed(1)}, {edgeExtrudeDelta.y.toFixed(1)},{' '}
                      {edgeExtrudeDelta.z.toFixed(1)}) mm
                    </span>
                    <div className="hidden sm:flex items-center gap-0.5">
                      {(
                        [
                          { label: '+X', d: { x: 10, y: 0, z: 0 } },
                          { label: '-X', d: { x: -10, y: 0, z: 0 } },
                          { label: '+Y', d: { x: 0, y: 10, z: 0 } },
                          { label: '-Y', d: { x: 0, y: -10, z: 0 } },
                          { label: '+Z', d: { x: 0, y: 0, z: 10 } },
                          { label: '-Z', d: { x: 0, y: 0, z: -10 } },
                        ] as const
                      ).map((dir) => (
                        <button
                          key={dir.label}
                          type="button"
                          onClick={() => setEdgeExtrudeDelta({ ...dir.d })}
                          className="px-1.5 py-0.5 text-[10px] font-mono border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e3e9f5] dark:bg-[#23272e] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[#303e59] dark:text-[#f2f0ec] rounded cursor-pointer"
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const { state, newFaceIds } = extrudeEdgesBatch(
                          paperMesh,
                          selectedEdges.map((e) => e.id),
                          edgeExtrudeDelta,
                          cavity.cavityH
                        );
                        commitPaperMesh(state);
                        if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded cursor-pointer whitespace-nowrap"
                    >
                      Apply Extrude
                    </button>
                  </>
                )}
              </div>
            )}

          {/* 2-Step Guided Prompt for Create Slot Tool (Step 1 Edge -> Step 2 Body Caliper Association) */}
          {mode === 'paper' && !isConfirmed && pendingSlotDraft && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 w-[340px] max-w-[92%] bg-[#e3e9f5] dark:bg-[#23272e] border border-[#304bb6] dark:border-[#91a5ff] rounded-lg shadow-xl p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[#b7c3d9]/25 dark:border-[#2d323b] pb-1.5">
                <div>
                  <div className="font-bold text-[#182139] dark:text-white text-xs">
                    Slot Width Association
                  </div>
                  <div className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] font-mono">
                    Edge {pendingSlotDraft.edgeId} · Face {pendingSlotDraft.faceId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingSlotDraft(null)}
                  className="p-1 text-[#53627b] dark:text-[#c4cee2] hover:text-[#182139] dark:hover:text-white rounded cursor-pointer"
                  aria-label="Cancel pending slot"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#46546e] dark:text-[#e0e7f4] block">
                  Cut Slot Equal to Body Caliper
                </span>
                <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSlotDraft((prev) =>
                        prev ? { ...prev, thicknessSourceBodyId: 'self' } : null
                      );
                      setSlotThicknessSourceBodyId('self');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded border text-left cursor-pointer ${
                      pendingSlotDraft.thicknessSourceBodyId === 'self'
                        ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59] dark:border-[#91a5ff] text-white'
                        : 'bg-[#eef3fb] dark:bg-[#1f2227] border-[#b7c3d9]/35 dark:border-[#343a44] text-[#222d49] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate font-semibold">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-black/20 dark:border-white/25 shrink-0"
                        style={{ backgroundColor: activeBody.colorHex }}
                      />
                      <span className="truncate">Native ({activeBody.name})</span>
                    </span>
                    <span className="font-mono text-[11px] shrink-0 tabular-nums">
                      {(paperMesh.paperThicknessMm ?? 1.5).toFixed(2)} mm
                    </span>
                  </button>

                  {paperBodies
                    .filter((b) => b.id !== activeBody.id)
                    .map((b) => {
                      const active = pendingSlotDraft.thicknessSourceBodyId === b.id;
                      const bThick = b.mesh.paperThicknessMm ?? 1.5;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setPendingSlotDraft((prev) =>
                              prev ? { ...prev, thicknessSourceBodyId: b.id } : null
                            );
                            setSlotThicknessSourceBodyId(b.id);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded border text-left cursor-pointer ${
                            active
                              ? 'bg-[#304bb6] dark:bg-[#344ec0] border-[#303e59] dark:border-[#91a5ff] text-white'
                              : 'bg-[#eef3fb] dark:bg-[#1f2227] border-[#b7c3d9]/35 dark:border-[#343a44] text-[#222d49] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate font-semibold">
                            <span
                              className="w-2.5 h-2.5 rounded-xs border border-black/20 dark:border-white/25 shrink-0"
                              style={{ backgroundColor: b.colorHex }}
                            />
                            <span className="truncate">{b.name}</span>
                          </span>
                          <span className="font-mono text-[11px] shrink-0 tabular-nums">
                            {bThick.toFixed(2)} mm
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#b7c3d9]/25 dark:border-[#2d323b]">
                <label className="block">
                  <div className="flex justify-between text-[10px] text-[#46546e] dark:text-[#e0e7f4] mb-0.5">
                    <span>Position Along Edge</span>
                    <span className="font-mono tabular-nums">
                      {(pendingSlotDraft.tAlongEdge * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.04}
                    max={0.96}
                    step={0.01}
                    value={pendingSlotDraft.tAlongEdge}
                    onChange={(e) =>
                      setPendingSlotDraft((prev) =>
                        prev ? { ...prev, tAlongEdge: parseFloat(e.target.value) } : null
                      )
                    }
                    className="w-full accent-[#304bb6] dark:accent-[#91a5ff] cursor-pointer"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">Length (mm)</span>
                  <input
                    type="number"
                    min={0.1}
                    max={150}
                    step={0.5}
                    value={pendingSlotDraft.depthMm}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isFinite(v)) return;
                      const d = Math.max(0.1, v);
                      setSlotDepthMm(d);
                      setPendingSlotDraft((prev) => (prev ? { ...prev, depthMm: d } : null));
                    }}
                    className="w-full px-2 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#eef3fb] dark:bg-[#1f2227]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                {(paperMesh.edges[pendingSlotDraft.edgeId]?.faceIds.length ?? 0) > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const fIds = paperMesh.edges[pendingSlotDraft.edgeId]?.faceIds ?? [];
                      const alt = fIds.find((f) => f !== pendingSlotDraft.faceId) ?? fIds[0];
                      if (alt) {
                        setPendingSlotDraft((prev) => (prev ? { ...prev, faceId: alt } : null));
                      }
                    }}
                    className="px-2 py-1 text-[11px] font-medium border border-[#b7c3d9]/40 dark:border-[#383e48] bg-[#eef3fb] dark:bg-[#1f2227] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[#26324d] dark:text-white rounded cursor-pointer"
                  >
                    Flip Side
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next = addEdgeSlot(
                      paperMesh,
                      pendingSlotDraft.edgeId,
                      pendingSlotDraft.faceId,
                      pendingSlotDraft.tAlongEdge,
                      pendingSlotDraft.depthMm,
                      pendingSlotDraft.thicknessSourceBodyId,
                      paperBodies
                    );
                    const created = (next.slots ?? [])[(next.slots ?? []).length - 1];
                    commitPaperMesh(next);
                    setPendingSlotDraft(null);
                    if (created) setSelection({ kind: 'slot', id: created.id });
                  }}
                  className="flex-1 py-1.5 px-3 text-xs font-semibold bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] text-white rounded cursor-pointer"
                >
                  Cut Slot
                </button>
              </div>
            </div>
          )}

          {/* Left-Select -> Right-Click Floating Context Menu for Edge(s) & Face(s) */}
          {contextMenu && mode === 'paper' && !isConfirmed && (
            <div
              style={{ left: contextMenu.x, top: contextMenu.y }}
              className="absolute z-30 w-56 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/40 dark:border-[#383e48] rounded-md shadow-lg py-1.5 text-xs"
            >
              <div className="px-3 py-1 border-b border-slate-100 dark:border-[#303d56] flex items-center justify-between text-[11px] font-bold text-[#53627b] dark:text-[#c4cee2] uppercase tracking-wider">
                <span>
                  {contextMenu.ids.length > 1
                    ? `${contextMenu.ids.length} ${contextMenu.kind === 'edge' ? 'Edges' : 'Faces'}`
                    : contextMenu.kind === 'edge'
                      ? `Edge ${contextMenu.ids[0]}`
                      : `Face ${contextMenu.ids[0]}`}
                </span>
                <button
                  type="button"
                  onClick={() => setContextMenu(null)}
                  className="text-[#53627b] dark:text-[#c4cee2] hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelection({ kind: contextMenu.kind, ids: contextMenu.ids }, true);
                  setTool('move');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/65 text-[#222d49] dark:text-white flex items-center gap-2 cursor-pointer"
              >
                <Move className="w-3.5 h-3.5 text-blue-600 dark:text-blue-300" />
                <span>
                  Move {contextMenu.kind === 'edge' ? 'Edge' : 'Face'}
                  {contextMenu.ids.length > 1 ? `s (${contextMenu.ids.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelection({ kind: contextMenu.kind, ids: contextMenu.ids }, true);
                  setTool('scale');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/65 text-[#222d49] dark:text-white flex items-center gap-2 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                <span>
                  Scale {contextMenu.kind === 'edge' ? 'Edge' : 'Face'}
                  {contextMenu.ids.length > 1 ? `s (${contextMenu.ids.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setContextMenu((prev) =>
                    prev ? { ...prev, showExtrude: !prev.showExtrude } : null
                  )
                }
                className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/65 text-[#222d49] dark:text-white flex items-center gap-2 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Extrude {contextMenu.kind === 'edge' ? 'Edge' : 'Face'}
                  {contextMenu.ids.length > 1 ? `s (${contextMenu.ids.length})` : ''}
                </span>
              </button>

              {contextMenu.showExtrude && (
                <div className="px-3 py-2 bg-[#e3e9f5] dark:bg-[#23272e] border-y border-[#b7c3d9]/38 dark:border-[#343a44] space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#46546e] dark:text-[#e0e7f4]">ΔY mm:</span>
                    <input
                      type="number"
                      step={1}
                      value={contextMenu.kind === 'face' ? extrudeDepthMm : edgeExtrudeDelta.y}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value) || 0;
                        if (contextMenu.kind === 'face') setExtrudeDepthMm(v);
                        else setEdgeExtrudeDelta((prev) => ({ ...prev, y: v }));
                      }}
                      className="w-16 px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (contextMenu.kind === 'face') {
                          const { state, newFaceIds } = extrudeFacesBatch(
                            paperMesh,
                            contextMenu.ids,
                            extrudeDepthMm,
                            extrudeOpenBottom,
                            cavity.cavityH
                          );
                          commitPaperMesh(state);
                          if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                        } else {
                          const { state, newFaceIds } = extrudeEdgesBatch(
                            paperMesh,
                            contextMenu.ids,
                            edgeExtrudeDelta,
                            cavity.cavityH
                          );
                          commitPaperMesh(state);
                          if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                        }
                        setContextMenu(null);
                      }}
                      className="px-2 py-0.5 bg-blue-600 text-white rounded text-[11px] font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}

              {contextMenu.kind === 'edge' &&
                contextMenu.ids.some((eid) => (paperMesh.edges[eid]?.faceIds.length ?? 0) > 1) && (
                  <button
                    type="button"
                    onClick={() => {
                      commitPaperMesh(toggleCutEdgesBatch(paperMesh, contextMenu.ids));
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] text-[#9b2c2c] dark:text-[#ff9c9c] flex items-center gap-2 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>
                      {contextMenu.ids
                        .filter((eid) => (paperMesh.edges[eid]?.faceIds.length ?? 0) > 1)
                        .every((eid) => paperMesh.edges[eid]?.isCut)
                        ? 'Convert to Fold Crease'
                        : contextMenu.ids.length > 1
                          ? 'Toggle Cut Here (Batch)'
                          : 'Cut Here'}
                    </span>
                  </button>
                )}

              {contextMenu.kind === 'edge' &&
                (contextMenu.ids.some((eid) => (paperMesh.edges[eid]?.faceIds.length ?? 0) > 1) ||
                  Object.keys(paperMesh.faces).length > 1) && (
                  <button
                    type="button"
                    onClick={() => {
                      commitPaperMesh(deleteEdgesBatch(paperMesh, contextMenu.ids));
                      setSelection(null);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] text-[#9b2c2c] dark:text-[#ff9c9c] flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {contextMenu.ids.some((eid) => (paperMesh.edges[eid]?.faceIds.length ?? 0) > 1)
                        ? contextMenu.ids.length > 1
                          ? `Dissolve ${contextMenu.ids.length} Edges`
                          : 'Dissolve Edge'
                        : contextMenu.ids.length > 1
                          ? `Delete ${contextMenu.ids.length} Edges`
                          : 'Delete Edge'}
                    </span>
                  </button>
                )}

              {contextMenu.kind === 'face' && Object.keys(paperMesh.faces).length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    commitPaperMesh(deleteFacesBatch(paperMesh, contextMenu.ids));
                    setSelection(null);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] text-[#9b2c2c] dark:text-[#ff9c9c] flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    Delete {contextMenu.ids.length > 1 ? `${contextMenu.ids.length} Faces` : 'Face'}
                  </span>
                </button>
              )}

              <div className="border-t border-slate-100 dark:border-[#303d56] mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelection(null, true);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[#46546e] dark:text-[#e0e7f4] flex items-center gap-2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Selection</span>
                </button>
              </div>
            </div>
          )}

          {/* Floating, Draggable, Collapsible Real-Time Unfolded Dieline Window (Default bottom-right) */}
          <div
            ref={floatingDielineRef}
            style={{
              right: `${floatingDielinePos.right}px`,
              bottom: `${floatingDielinePos.bottom}px`,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.stopPropagation()}
            className={`absolute z-20 w-[min(340px,calc(100%-24px))] sage-hud-surface border border-[#b7c3d9] dark:border-[#3d4450] rounded-[8px] shadow-[0_12px_28px_-10px_rgba(37,32,25,0.55)] overflow-hidden transition-[box-shadow] ${
              isDraggingDieline ? 'ring-2 ring-[#304bb6]/60 select-none' : ''
            }`}
          >
            {/* Draggable Header Bar with Drop-Down Collapse Arrow */}
            <div
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                if (e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                dielineDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  startRight: floatingDielinePos.right,
                  startBottom: floatingDielinePos.bottom,
                };
                setIsDraggingDieline(true);
              }}
              onPointerMove={(e) => {
                const drag = dielineDragRef.current;
                if (!drag) return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                setFloatingDielinePos((prev) => {
                  const next = clampFloatingDielinePos(
                    drag.startRight - dx,
                    drag.startBottom - dy
                  );
                  return next.right === prev.right && next.bottom === prev.bottom
                    ? prev
                    : next;
                });
              }}
              onPointerUp={(e) => {
                if (!dielineDragRef.current) return;
                dielineDragRef.current = null;
                setIsDraggingDieline(false);
                (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
              }}
              onPointerCancel={() => {
                dielineDragRef.current = null;
                setIsDraggingDieline(false);
              }}
              onDoubleClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                setFloatingDielinePos({ right: 12, bottom: 12 });
              }}
              title="Drag to reposition unfolded dieline window · Double-click to snap back to bottom-right"
              className={`px-2.5 py-2 flex items-center justify-between gap-2 bg-[#c7d2e8]/85 dark:bg-[#2a303a]/90 select-none ${
                floatingDielineOpen ? 'border-b border-[#b7c3d9]/35 dark:border-[#343a44]' : ''
              } ${isDraggingDieline ? 'cursor-grabbing' : 'cursor-grab'}`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <GripHorizontal className="w-3.5 h-3.5 text-[#46546e] dark:text-[#e0e7f4] shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-bold text-[#182139] dark:text-white truncate">
                  {mode === 'paper'
                    ? dielinePreviewScope === 'all' && paperBodies.length > 1
                      ? `Separated Dielines (${paperBodies.length})`
                      : 'Real-Time Unfolded Dieline'
                    : '1:1 Foam Technical Drawing'}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="hidden sm:inline font-mono text-[10px] text-[#46546e] dark:text-[#e0e7f4] tabular-nums">
                  {fmtUnit(activeDieline.bounds.width)}×{fmtUnit(activeDieline.bounds.height)}
                </span>
                {mode === 'paper' && (
                  <>
                    {unfoldResult.uncutLoopEdgeIds.length > 0 ? (
                      <button
                        type="button"
                        disabled={isConfirmed}
                        onClick={() => {
                          const res = resolveUncutLoops(paperMesh, unfoldResult.uncutLoopEdgeIds);
                          if (res.resolvedEdgeIds.length > 0) {
                            commitPaperMesh(res.state);
                            setSelection({ kind: 'edge', ids: res.resolvedEdgeIds });
                          }
                        }}
                        title="Click to auto-resolve uncut loops by cutting cycle seams"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#f2e5bf] dark:bg-[#473311] hover:bg-[#e5d29a] dark:hover:bg-[#5c4314] text-[#6c4f13] dark:text-[#ffe08a] cursor-pointer disabled:opacity-50"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        <span>{unfoldResult.uncutLoopEdgeIds.length}</span>
                      </button>
                    ) : unfoldResult.overlapCount > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#f2e5bf] dark:bg-[#473311] text-[#6c4f13] dark:text-[#ffe08a]">
                        <AlertTriangle className="w-3 h-3" />
                        <span>{unfoldResult.overlapCount}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#e3e9f5] dark:bg-[#23272e] text-[#182139] dark:text-white border border-[#b7c3d9]/25 dark:border-[#2d323b]">
                        Clean
                      </span>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setDielineInspectOpen(true)}
                  title="Expand & inspect real-time unfolded dieline in full view"
                  aria-label="Inspect real-time unfolded dieline"
                  className="p-1 rounded hover:bg-[#cfc4ad] dark:hover:bg-[#3e4654] text-[#182139] dark:text-white transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFloatingDielineOpen((prev) => !prev)}
                  aria-expanded={floatingDielineOpen}
                  aria-label={
                    floatingDielineOpen
                      ? 'Collapse real-time unfolded dieline'
                      : 'Expand real-time unfolded dieline'
                  }
                  title={
                    floatingDielineOpen
                      ? 'Collapse dieline preview to work distraction-free in 3D'
                      : 'Expand real-time unfolded dieline'
                  }
                  className="p-1 rounded hover:bg-[#cfc4ad] dark:hover:bg-[#3e4654] text-[#182139] dark:text-white transition-colors cursor-pointer"
                >
                  {floatingDielineOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {floatingDielineOpen && (
              <div className="p-2 flex flex-col gap-1.5 bg-[#e9eef9]/95 dark:bg-[#1f2329]/95">
                {mode === 'paper' && paperBodies.length > 1 && (
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setDielinePreviewScope('active')}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                        dielinePreviewScope === 'active'
                          ? 'bg-slate-900 border-slate-900 dark:border-white text-white'
                          : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-xs border border-black/20 dark:border-white/25"
                        style={{ backgroundColor: activeBody.colorHex }}
                      />
                      <span>Active</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDielinePreviewScope('all')}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                        dielinePreviewScope === 'all'
                          ? 'bg-blue-600 border-blue-700 text-white'
                          : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                      }`}
                    >
                      All ({paperBodies.length})
                    </button>
                    {paperBodies.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setDielinePreviewScope(b.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                          dielinePreviewScope === b.id
                            ? 'bg-slate-800 border-slate-900 dark:border-white text-white'
                            : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-xs border border-black/20 dark:border-white/25"
                          style={{ backgroundColor: b.colorHex }}
                        />
                        <span className="truncate max-w-[70px]">{b.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="bg-[#1c2621] border border-[#b7c3d9]/40 dark:border-[#383e48] rounded-md overflow-hidden h-[176px] sm:h-[196px]">
                  <LiveDielineSvgPreview dieline={activeDieline} />
                </div>
              </div>
            )}
          </div>
          </div>

          {/* Bottom Viewport Status Panel */}
          <div
            data-silhouette-region="insert-status"
            className="relative z-20 pdf-bottom-bar rounded-[5px] lg:rounded-none px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
          >
            <div className="text-[#303e59] dark:text-[#dbe4f5] font-mono tabular-nums flex items-center gap-2">
              <span>Left click: select/apply · Middle/Right drag: orbit/pan · Scroll: zoom</span>
            </div>
            <span className="font-mono text-[10px] text-[#53627b] dark:text-[#c2cde1]">
              Graphics settings in top-bar Settings
            </span>
          </div>
        </div>

        {/* Right Column: Inspector */}
        <aside
          data-silhouette-region="insert-inspector"
          className="w-full lg:w-[296px] xl:w-[348px] 2xl:w-[388px] max-h-[48vh] lg:max-h-none bg-transparent border-t-[0.5px] lg:border-t-0 lg:border-l-[0.5px] border-[#cbd4e5]/70 dark:border-[#303d56] flex flex-col min-h-0 shrink-0 overflow-hidden"
        >
          <div className="overflow-y-auto flex-1 min-h-0 divide-y divide-[#b7c3d9]/24">
            {/* Shared Scene & Lighting Controls (Synced with Assembly 3D) */}
            <CollapsiblePanel
              panelId="compartment.sceneLighting"
              title="Scene & Lighting"
              priority="low"
              summary={
                studio.presetId === 'custom'
                  ? 'Custom'
                  : STUDIO_PRESETS[studio.presetId].label
              }
            >
              <StudioSceneControls
                studio={studio}
                onUpdateStudio={updateStudio}
                onApplyPreset={applyStudioPreset}
              />
            </CollapsiblePanel>

            {mode === 'paper' ? (
              <>
                {/* Multibody Compartment Manager */}
                <CollapsiblePanel
                  panelId="compartment.bodies"
                  title="Compartment Bodies"
                  priority="high"
                  summary={`${paperBodies.length} · ${Object.keys(paperMesh.faces).length}f`}
                  headerActions={
                    <button
                      type="button"
                      onClick={onAddPaperBody}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] text-white rounded-md cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Body</span>
                    </button>
                  }
                >
                  <div className="space-y-2 text-xs">
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                      {paperBodies.map((b) => {
                        const isActive = b.id === activeBody.id;
                        const faceCount = Object.keys(b.mesh.faces).length;
                        const cutCount = b.mesh.cutouts.length + (b.mesh.rectCutouts?.length ?? 0);
                        return (
                          <div
                            key={b.id}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border transition-colors ${
                              isActive
                                ? 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#303e59]/55 dark:border-[#91a5ff]/70 shadow-xs'
                                : 'bg-[#c7d2e8]/80 dark:bg-[#2b313b]/90 border-[#b7c3d9]/38 dark:border-[#343a44] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectPaperBody(b.id)}
                              title="Activate body for editing"
                              className="w-3.5 h-3.5 rounded-sm border border-black/20 dark:border-white/25 shrink-0 cursor-pointer"
                              style={{ backgroundColor: b.colorHex }}
                            />
                            {isActive ? (
                              <input
                                type="text"
                                value={b.name}
                                onFocus={armContinuousHistory}
                                onBlur={disarmContinuousHistory}
                                onChange={(e) => {
                                  armContinuousHistory();
                                  onUpdatePaperBodyMeta(b.id, { name: e.target.value }, false);
                                }}
                                aria-label="Active compartment body name"
                                className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] font-semibold text-[#182139] dark:text-white bg-[#eef3fb] dark:bg-[#1f2227] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded focus:outline-none focus:border-[#304bb6] dark:focus:border-[#91a5ff]"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectPaperBody(b.id)}
                                className="flex-1 min-w-0 text-left text-[11px] font-medium text-[#303e59] dark:text-[#f2f0ec] truncate cursor-pointer"
                              >
                                {b.name}
                              </button>
                            )}
                            <span className="text-[10px] font-mono text-[#53627b] dark:text-[#c4cee2] shrink-0">
                              {faceCount}f{cutCount > 0 ? `·${cutCount}c` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdatePaperBodyMeta(b.id, { visible: !b.visible })}
                              title={b.visible ? 'Hide body in 3D & assembly' : 'Show body'}
                              className={`p-1 rounded cursor-pointer ${
                                b.visible
                                  ? 'text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                                  : 'text-[#8B9B91] bg-[#e3e9f5] dark:bg-[#23272e]'
                              }`}
                            >
                              {b.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicatePaperBody(b.id)}
                              title="Duplicate body with new color"
                              className="p-1 text-[#303e59] dark:text-[#f2f0ec] hover:text-[#c4dfd0] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {paperBodies.length > 1 && (
                              <button
                                type="button"
                                onClick={() => onDeletePaperBody(b.id)}
                                title="Delete compartment body"
                                className="p-1 text-[#53627b] dark:text-[#c4cee2] hover:text-red-600 hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Active Body Color Tag Swatches (visible in 3D & Assembly) */}
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#b7c3d9]/25 dark:border-[#2d323b]">
                      <span className="text-[10px] font-semibold text-[#53627b] dark:text-[#c4cee2]">
                        Color ({activeBody.name})
                      </span>
                      <div className="flex items-center gap-1">
                        {COMPARTMENT_BODY_PALETTE.map((swatch) => {
                          const selected =
                            activeBody.colorHex.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              title={swatch.name}
                              onClick={() =>
                                onUpdatePaperBodyMeta(activeBody.id, { colorHex: swatch.hex })
                              }
                              className={`w-4 h-4 rounded-sm border cursor-pointer ${
                                selected ? 'ring-2 ring-[#5f8973] border-white' : 'border-black/20 dark:border-white/25'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                        <input
                          type="color"
                          value={activeBody.colorHex}
                          title="Custom compartment color"
                          onChange={(e) =>
                            onUpdatePaperBodyMeta(activeBody.id, { colorHex: e.target.value })
                          }
                          className="w-5 h-4 p-0 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded cursor-pointer bg-[#e3e9f5] dark:bg-[#23272e]"
                        />
                      </div>
                    </div>
                  </div>
                </CollapsiblePanel>

                {/* Uncut Loops Resolution Banner */}
                {unfoldResult.uncutLoopEdgeIds.length > 0 && (
                  <div className="p-3 bg-[#f5ecd1]/90 dark:bg-[#3c2d0f]/92 space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-amber-950">
                          {unfoldResult.uncutLoopEdgeIds.length} Uncut Fold Loop
                          {unfoldResult.uncutLoopEdgeIds.length > 1 ? 's' : ''} Detected
                        </div>
                        <p className="text-[11px] text-[#6c4f13] dark:text-[#ffe08a] leading-snug mt-0.5">
                          Closed loops prevent flat unfolding without overlapping panels.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isConfirmed}
                        onClick={() => {
                          const res = resolveUncutLoops(paperMesh, unfoldResult.uncutLoopEdgeIds);
                          if (res.resolvedEdgeIds.length > 0) {
                            commitPaperMesh(res.state);
                            setSelection({ kind: 'edge', ids: res.resolvedEdgeIds });
                          }
                        }}
                        className="flex-1 py-1.5 px-2.5 text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-45 rounded-lg cursor-pointer"
                      >
                        Auto-Resolve Loops
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelection({ kind: 'edge', ids: unfoldResult.uncutLoopEdgeIds }, true)
                        }
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b89543]/60 text-[#6c4f13] dark:text-[#ffe08a] hover:bg-[#efe1b8] dark:hover:bg-[#4a3712] rounded-lg cursor-pointer"
                      >
                        Select Edges
                      </button>
                    </div>
                  </div>
                )}

                {/* Paper Thickness & Seam / V-Groove + Base Deck (Low Priority Collapsible) */}
                <CollapsiblePanel
                  panelId="compartment.thicknessSeams"
                  title="Paper Thickness & Deck"
                  priority="low"
                  summary={`${paperMesh.isSolidified ? 'Solid' : '0-Thick'} · ${paperSeamMetrics.thicknessMm.toFixed(2)}mm`}
                >
                  <div className="space-y-3 text-xs">
                    <div className="p-2.5 rounded-lg border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e9eef9]/88 dark:bg-[#1f2329]/90 space-y-2">
                      <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded text-[11px]">
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() =>
                            commitPaperMesh(
                              setPaperThicknessSettings(paperMesh, { isSolidified: false })
                            )
                          }
                          className={`py-1 rounded font-semibold cursor-pointer ${
                            !paperMesh.isSolidified
                              ? 'bg-slate-900 text-white'
                              : 'text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                          }`}
                        >
                          0-Thick Plane
                        </button>
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() =>
                            commitPaperMesh(
                              setPaperThicknessSettings(paperMesh, { isSolidified: true })
                            )
                          }
                          className={`py-1 rounded font-semibold cursor-pointer ${
                            paperMesh.isSolidified
                              ? 'bg-cyan-700 text-white'
                              : 'text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                          }`}
                        >
                          Apply Solidify
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#182139] dark:text-white">Paper Caliper &amp; Seams</span>
                        <span className="font-mono text-[11px] font-semibold text-[#283b88] dark:text-[#edf2fb]">
                          {paperSeamMetrics.thicknessMm.toFixed(2)} mm
                        </span>
                      </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0.25}
                      max={4.5}
                      step={0.05}
                      disabled={isConfirmed}
                      value={paperSeamMetrics.thicknessMm}
                      onPointerDown={armContinuousHistory}
                      onPointerUp={disarmContinuousHistory}
                      onBlur={disarmContinuousHistory}
                      onChange={(e) => {
                        armContinuousHistory();
                        onChangePaperMesh(
                          setPaperThicknessSettings(paperMesh, {
                            paperThicknessMm: parseFloat(e.target.value) || 1.0,
                          })
                        );
                      }}
                      className="flex-1 accent-cyan-700 cursor-pointer"
                    />
                    <input
                      type="number"
                      min={0.25}
                      max={6}
                      step={0.05}
                      disabled={isConfirmed}
                      value={paperSeamMetrics.thicknessMm}
                      onFocus={armContinuousHistory}
                      onBlur={disarmContinuousHistory}
                      onChange={(e) => {
                        armContinuousHistory();
                        onChangePaperMesh(
                          setPaperThicknessSettings(paperMesh, {
                            paperThicknessMm: parseFloat(e.target.value) || 1.0,
                          })
                        );
                      }}
                      className="w-16 px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e] text-right"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[10px]">
                    {[
                      { label: '0.4 Card', t: 0.4 },
                      { label: '1.0 Kraft', t: 1.0 },
                      { label: '1.5 Board', t: 1.5 },
                      { label: '2.5 Rigid', t: 2.5 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        disabled={isConfirmed}
                        onClick={() =>
                          commitPaperMesh(
                            setPaperThicknessSettings(paperMesh, { paperThicknessMm: p.t })
                          )
                        }
                        className={`py-1 rounded border font-mono cursor-pointer ${
                          Math.abs(paperSeamMetrics.thicknessMm - p.t) < 0.04
                            ? 'bg-cyan-700 border-cyan-800 text-white'
                            : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded text-[11px]">
                    {(
                      [
                        { id: 'v-groove', label: 'V-Groove Seam' },
                        { id: 'double-crease', label: 'Double-Crease' },
                      ] as Array<{ id: CreaseMethod; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isConfirmed}
                        onClick={() =>
                          commitPaperMesh(
                            setPaperThicknessSettings(paperMesh, { creaseMethod: m.id })
                          )
                        }
                        className={`py-1 rounded font-semibold cursor-pointer ${
                          paperSeamMetrics.method === m.id
                            ? 'bg-slate-900 text-white'
                            : 'text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {paperSeamMetrics.method === 'v-groove' ? (
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <label className="block">
                        <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">V-Angle (°)</span>
                        <input
                          type="number"
                          min={45}
                          max={135}
                          step={5}
                          disabled={isConfirmed}
                          value={paperSeamMetrics.vGrooveAngleDeg}
                          onChange={(e) =>
                            commitPaperMesh(
                              setPaperThicknessSettings(paperMesh, {
                                vGrooveAngleDeg: parseFloat(e.target.value) || 90,
                              })
                            )
                          }
                          className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Outer Web (mm)</span>
                        <input
                          type="number"
                          min={0.1}
                          max={Math.max(0.2, paperSeamMetrics.thicknessMm - 0.1)}
                          step={0.05}
                          disabled={isConfirmed}
                          value={paperSeamMetrics.vGrooveWebMm}
                          onChange={(e) =>
                            commitPaperMesh(
                              setPaperThicknessSettings(paperMesh, {
                                vGrooveWebMm: parseFloat(e.target.value) || 0.3,
                              })
                            )
                          }
                          className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="flex items-center justify-between text-[11px]">
                      <span className="text-[#46546e] dark:text-[#e0e7f4]">Neutral Axis K-Factor</span>
                      <input
                        type="number"
                        min={0.2}
                        max={0.65}
                        step={0.02}
                        disabled={isConfirmed}
                        value={paperSeamMetrics.kFactor}
                        onChange={(e) =>
                          commitPaperMesh(
                            setPaperThicknessSettings(paperMesh, {
                              kFactor: parseFloat(e.target.value) || 0.42,
                            })
                          )
                        }
                        className="w-16 px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e] text-right"
                      />
                    </label>
                  )}
                  <div className="flex items-center justify-between text-[10px] font-mono bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded px-2 py-1 text-[#46546e] dark:text-[#e0e7f4]">
                    {paperSeamMetrics.method === 'v-groove' ? (
                      <>
                        <span>Depth: {paperSeamMetrics.vGrooveDepth.toFixed(2)} mm</span>
                        <span className="text-cyan-700 dark:text-cyan-300 font-semibold">
                          90° Kerf: {paperSeamMetrics.vGrooveKerf.toFixed(2)} mm
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Bend Allow: {paperSeamMetrics.bendAllowance.toFixed(2)} mm</span>
                        <span className="text-[#1e4e79] dark:text-[#93c5fd] font-semibold">
                          Score Gap: {paperSeamMetrics.doubleCreaseGap.toFixed(2)} mm
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Base Deck Elevation (= Actual Plane Y) */}
                <div className="p-2.5 rounded border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e3e9f5] dark:bg-[#23272e] space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#303e59] dark:text-[#f2f0ec]">Base Deck / Plane Y</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={Math.max(8, cavity.cavityH - 1)}
                        step={0.5}
                        disabled={isConfirmed}
                        value={actualDeckY}
                        onFocus={armContinuousHistory}
                        onBlur={disarmContinuousHistory}
                        onChange={(e) => {
                          armContinuousHistory();
                          const val = parseFloat(e.target.value);
                          if (Number.isFinite(val)) {
                            onChangePaperMesh(setDeckElevation(paperMesh, val, cavity.cavityH));
                          }
                        }}
                        className="w-16 px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e] text-right"
                      />
                      <span className="font-mono text-[11px] text-[#53627b] dark:text-[#c4cee2]">mm ({fmtUnit(actualDeckY)})</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(8, cavity.cavityH - 1)}
                    step={0.5}
                    disabled={isConfirmed}
                    value={Math.min(Math.max(8, cavity.cavityH - 1), actualDeckY)}
                    onPointerDown={armContinuousHistory}
                    onPointerUp={disarmContinuousHistory}
                    onBlur={disarmContinuousHistory}
                    onChange={(e) => {
                      armContinuousHistory();
                      const val = parseFloat(e.target.value);
                      onChangePaperMesh(setDeckElevation(paperMesh, val, cavity.cavityH));
                    }}
                    className="w-full accent-[#304bb6] dark:accent-[#91a5ff] disabled:opacity-45 cursor-pointer"
                  />
                  </div>
                </div>
                </CollapsiblePanel>

                {/* Prominent Exact Plane Intersection & Mesh Boolean Cut */}
                {activeTargetMesh && (
                  <CollapsiblePanel
                    panelId="compartment.meshBool"
                    title="3D Mesh Boolean Cut"
                    priority="high"
                    autoReveal={true}
                    summary={activeTargetMesh.name}
                  >
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#182139] dark:text-white">
                        Plane / Silhouette
                      </span>
                      {importedMeshes.length > 1 ? (
                        <select
                          value={activeTargetMesh.id}
                          onChange={(e) => setSelection({ kind: 'mesh', id: e.target.value })}
                          className="max-w-[130px] px-1.5 py-0.5 text-[10px] font-mono text-indigo-800 dark:text-indigo-200 bg-[#e3e9f5] dark:bg-[#23272e] border border-indigo-200 dark:border-indigo-700/60 rounded"
                        >
                          {importedMeshes.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[10px] font-mono text-indigo-700 dark:text-indigo-200 truncate max-w-[125px]">
                          {activeTargetMesh.name}
                        </span>
                      )}
                    </div>

                    {meshBoolMode === 'slice' && activeTargetYRange && (
                      <div className="flex items-center justify-between text-[10px] font-mono px-2 py-1 rounded bg-[#e3e9f5] dark:bg-[#23272e] border border-indigo-200 dark:border-indigo-700/60">
                        <span className="text-[#46546e] dark:text-[#e0e7f4]">
                          Mesh Y [{activeTargetYRange.minY.toFixed(1)}..{activeTargetYRange.maxY.toFixed(1)}] mm
                        </span>
                        {activeSlicePlaneY >= activeTargetYRange.minY - 0.05 &&
                        activeSlicePlaneY <= activeTargetYRange.maxY + 0.05 ? (
                          <span className="text-[#283b88] dark:text-[#edf2fb] font-semibold">Intersects Plane Y</span>
                        ) : (
                          <span className="text-[#7b5812] dark:text-[#ffe08a] font-semibold">Misses Plane Y</span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#e3e9f5] dark:bg-[#23272e] border border-indigo-200 dark:border-indigo-700/60 rounded">
                      <button
                        type="button"
                        onClick={() => setMeshBoolMode('slice')}
                        className={`py-1 px-2 rounded text-[11px] font-semibold cursor-pointer ${
                          meshBoolMode === 'slice'
                            ? 'bg-indigo-600 text-white'
                            : 'text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                        }`}
                      >
                        Exact Plane Cut
                      </button>
                      <button
                        type="button"
                        onClick={() => setMeshBoolMode('silhouette')}
                        className={`py-1 px-2 rounded text-[11px] font-semibold cursor-pointer ${
                          meshBoolMode === 'silhouette'
                            ? 'bg-indigo-600 text-white'
                            : 'text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                        }`}
                      >
                        Full Silhouette
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 items-end">
                      {meshBoolMode === 'slice' ? (
                        <div className="px-2 py-1 bg-[#e3e9f5] dark:bg-[#23272e] border border-indigo-200 dark:border-indigo-700/60 rounded text-[10px] space-y-0.5">
                          <div className="flex items-center justify-between text-[#53627b] dark:text-[#c4cee2]">
                            <span>
                              {selectedHorizontalFaceAvgY !== null &&
                              Math.abs(selectedHorizontalFaceAvgY - actualDeckY) > 0.05
                                ? 'Selected Face Y'
                                : 'Active Plane Y'}
                            </span>
                            {selectedHorizontalFaceAvgY !== null &&
                              Math.abs(selectedHorizontalFaceAvgY - actualDeckY) > 0.05 && (
                                <button
                                  type="button"
                                  onClick={() => setSelection(null)}
                                  className="text-indigo-700 dark:text-indigo-200 underline cursor-pointer"
                                >
                                  Deck Y
                                </button>
                              )}
                          </div>
                          <div className="font-mono text-xs font-semibold text-indigo-950">
                            {activeSlicePlaneY.toFixed(1)} mm
                          </div>
                        </div>
                      ) : (
                        <div className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] pb-1">
                          Projects full top-down silhouette onto deck
                        </div>
                      )}

                      <label className="block">
                        <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">+Tolerance (mm)</span>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          step={0.1}
                          value={meshBoolTolMm}
                          onChange={(e) =>
                            setMeshBoolTolMm(Math.max(0, parseFloat(e.target.value) || 0))
                          }
                          className="w-full px-2 py-1 border border-indigo-200 dark:border-indigo-700/60 rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => seatMeshThroughPlane(activeTargetMesh.id, activeSlicePlaneY)}
                        title="Center mesh vertically across Plane Y"
                        className="px-2 py-1.5 text-[11px] font-semibold text-indigo-800 dark:text-indigo-200 bg-[#e3e9f5] dark:bg-[#23272e] border border-indigo-300 dark:border-indigo-600/65 hover:bg-indigo-100 dark:hover:bg-indigo-900/65 rounded cursor-pointer whitespace-nowrap"
                      >
                        Seat Through
                      </button>
                      <button
                        type="button"
                        onClick={() => restMeshOnY(activeTargetMesh.id, activeSlicePlaneY)}
                        title="Place lowest visible mesh surface flush on Plane Y"
                        className="px-2 py-1.5 text-[11px] font-semibold text-[#303e59] dark:text-[#f2f0ec] bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/40 dark:border-[#383e48] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded cursor-pointer whitespace-nowrap"
                      >
                        Rest @ Y
                      </button>
                      <button
                        type="button"
                        disabled={isConfirmed}
                        onClick={() => runPaperMeshBooleanCut(activeTargetMesh.id)}
                        className="flex-1 py-1.5 px-2.5 text-xs font-semibold text-white bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] disabled:opacity-45 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Cut Plane with Mesh
                      </button>
                    </div>
                  </div>
                  </CollapsiblePanel>
                )}

                {/* Real-Time Manifold Symmetrize Panel */}
                {tool === 'symmetrize' && (
                  <CollapsiblePanel
                    panelId="compartment.tool.symmetrize"
                    title="Real-Time Symmetrize & Weld"
                    priority="high"
                    autoReveal={true}
                    summary="Origin X/Z = 0"
                  >
                  <div className="space-y-2 text-xs">
                    <p className="text-[11px] text-[#303e59] dark:text-[#f2f0ec] leading-snug">
                      Hover a highlighted reference half in the 3D viewport and click to clip, mirror, and merge seam vertices with outward normals, or pick an axis below:
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SYMMETRIZE_DIRECTIONS.map((dir) => (
                        <button
                          key={dir.id}
                          type="button"
                          disabled={isConfirmed}
                          title={dir.desc}
                          onClick={() => {
                            if (isConfirmed) return;
                            commitPaperMesh(symmetrizeCompartmentMesh(paperMesh, dir.id, 0));
                            setSelection(null);
                          }}
                          className="px-2 py-1.5 rounded-lg border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e3e9f5] dark:bg-[#23272e] hover:bg-[#304bb6] hover:text-white text-[#182139] dark:text-white font-mono text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-45"
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  </CollapsiblePanel>
                )}

                {/* Auto Loop Cut Settings & Blender Multi-Cut / Offset Array */}
                {tool === 'loop-cut' && (
                  <CollapsiblePanel
                    panelId="compartment.tool.loopCut"
                    title="Loop Cut Settings"
                    priority="high"
                    autoReveal={true}
                    summary={`${loopCutCount}× · ${loopAxisOverride.toUpperCase()}`}
                  >
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#182139] dark:text-white">Loop Cut Axis</span>
                      <div className="inline-flex border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-md overflow-hidden text-[10px]">
                        {(['auto', 'x', 'y', 'z'] as const).map((ax) => (
                          <button
                            key={ax}
                            type="button"
                            onClick={() => setLoopAxisOverride(ax)}
                            className={`px-1.5 py-0.5 uppercase font-semibold cursor-pointer ${
                              loopAxisOverride === ax
                                ? 'bg-cyan-700 text-white'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                            }`}
                          >
                            {ax === 'auto' ? 'Auto' : ax}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-cyan-200/70">
                      <span className="text-[10px] font-semibold text-[#303e59] dark:text-[#f2f0ec]">Cut Scope</span>
                      <div className="inline-flex border border-cyan-300 rounded overflow-hidden text-[10px]">
                        {(
                          [
                            { id: 'loop', label: 'Loop Ring' },
                            { id: 'face', label: 'Single Face' },
                            { id: 'global', label: 'Whole Body' },
                          ] as const
                        ).map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => setLoopCutScope(sc.id)}
                            className={`px-1.5 py-0.5 font-semibold cursor-pointer ${
                              loopCutScope === sc.id
                                ? 'bg-cyan-700 text-white'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                            }`}
                          >
                            {sc.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 items-center pt-1 border-t border-cyan-200/70">
                      <div>
                        <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                          Number of Cuts ([ / ])
                        </span>
                        <div className="flex items-center border border-cyan-300 rounded bg-[#e3e9f5] dark:bg-[#23272e] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setLoopCutCount((n) => Math.max(1, n - 1))}
                            className="px-2 py-1 font-bold text-[#303e59] dark:text-[#f2f0ec] hover:bg-cyan-50 dark:hover:bg-cyan-950/65 cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={24}
                            step={1}
                            value={loopCutCount}
                            onChange={(e) =>
                              setLoopCutCount(Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))))
                            }
                            className="w-full text-center font-mono text-xs py-1 bg-[#e3e9f5] dark:bg-[#23272e] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setLoopCutCount((n) => Math.min(24, n + 1))}
                            className="px-2 py-1 font-bold text-[#303e59] dark:text-[#f2f0ec] hover:bg-cyan-50 dark:hover:bg-cyan-950/65 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">Distribution</span>
                        <div className="grid grid-cols-2 border border-cyan-300 rounded overflow-hidden text-[10px]">
                          <button
                            type="button"
                            onClick={() => setLoopCutMode('span')}
                            className={`py-1.5 font-semibold cursor-pointer ${
                              loopCutMode === 'span'
                                ? 'bg-cyan-700 text-white'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                            }`}
                          >
                            Equal Span
                          </button>
                          <button
                            type="button"
                            onClick={() => setLoopCutMode('offset')}
                            className={`py-1.5 font-semibold cursor-pointer ${
                              loopCutMode === 'offset'
                                ? 'bg-cyan-700 text-white'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                            }`}
                          >
                            Offset Array
                          </button>
                        </div>
                      </div>
                    </div>

                    {loopCutMode === 'offset' && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">Step Offset (mm)</span>
                          <input
                            type="number"
                            step={1}
                            value={loopCutOffsetMm}
                            onChange={(e) => setLoopCutOffsetMm(parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 border border-cyan-300 rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">Offset Scale (×)</span>
                          <input
                            type="number"
                            min={0.1}
                            max={5}
                            step={0.1}
                            value={loopCutOffsetScale}
                            onChange={(e) =>
                              setLoopCutOffsetScale(Math.max(0.05, parseFloat(e.target.value) || 1))
                            }
                            className="w-full px-2 py-1 border border-cyan-300 rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                      </div>
                    )}

                    <LoopCutExactForm
                      axis={loopAxisOverride === 'y' ? 'y' : loopAxisOverride === 'z' ? 'z' : 'x'}
                      min={
                        loopAxisOverride === 'y'
                          ? 0
                          : loopAxisOverride === 'z'
                            ? -cavity.innerW / 2 + 2
                            : -cavity.innerL / 2 + 2
                      }
                      max={
                        loopAxisOverride === 'y'
                          ? cavity.innerH
                          : loopAxisOverride === 'z'
                            ? cavity.innerW / 2 - 2
                            : cavity.innerL / 2 - 2
                      }
                      cutCount={loopCutCount}
                      cutMode={loopCutMode}
                      offsetMm={loopCutOffsetMm * loopCutOffsetScale}
                      onApply={(coords) => {
                        if (isConfirmed) return;
                        const ax: LoopCutAxis =
                          loopAxisOverride === 'y' ? 'y' : loopAxisOverride === 'z' ? 'z' : 'x';
                        const seedFaceId =
                          selection?.kind === 'face' ? selection.ids[0] : undefined;
                        const { state, splitCount } = applyMultiLoopCut(
                          paperMesh,
                          ax,
                          coords,
                          undefined,
                          {
                            seedFaceId,
                            scope: seedFaceId ? loopCutScope : 'global',
                          }
                        );
                        if (splitCount > 0) commitPaperMesh(state);
                      }}
                    />
                  </div>
                  </CollapsiblePanel>
                )}

                {/* Create Slot Tool & Editable Edge Slots Panel */}
                {(tool === 'slot-cut' || (paperMesh.slots?.length ?? 0) > 0 || selectedPaperSlot) && (
                  <CollapsiblePanel
                    panelId="compartment.tool.slots"
                    title={`Edge Slots (${(paperMesh.slots ?? []).length})`}
                    priority="high"
                    autoReveal={tool === 'slot-cut' || selection?.kind === 'slot'}
                    summary={
                      selectedPaperSlot
                        ? `${resolveSlotThicknessMm(selectedPaperSlot, paperMesh, paperBodies).toFixed(2)}mm`
                        : `${(paperMesh.slots ?? []).length} slots`
                    }
                  >
                    <div className="space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                            Slot Length (mm)
                          </span>
                          <input
                            type="number"
                            min={0.1}
                            max={150}
                            step={0.5}
                            disabled={isConfirmed}
                            value={slotDepthMm}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              if (!Number.isFinite(v)) return;
                              setSlotDepthMm(Math.max(0.1, v));
                            }}
                            className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                            Default Body Caliper
                          </span>
                          <select
                            value={slotThicknessSourceBodyId}
                            disabled={isConfirmed}
                            onChange={(e) => setSlotThicknessSourceBodyId(e.target.value)}
                            className="w-full px-1.5 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded text-[11px] bg-[#e3e9f5] dark:bg-[#23272e] font-medium text-[#182139] dark:text-white"
                          >
                            <option value="self">
                              Native ({(paperMesh.paperThicknessMm ?? 1.5).toFixed(2)}mm)
                            </option>
                            {paperBodies
                              .filter((b) => b.id !== activeBody.id)
                              .map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name} ({(b.mesh.paperThicknessMm ?? 1.5).toFixed(2)}mm)
                                </option>
                              ))}
                          </select>
                        </label>
                      </div>

                      {selectedEdges.length === 1 && !isConfirmed && (
                        <button
                          type="button"
                          onClick={() => {
                            const eid = selectedEdges[0].id;
                            const fid = selectedEdges[0].faceIds[0];
                            if (fid) {
                              setPendingSlotDraft({
                                edgeId: eid,
                                faceId: fid,
                                tAlongEdge: 0.5,
                                depthMm: slotDepthMm,
                                thicknessSourceBodyId: slotThicknessSourceBodyId,
                              });
                              setTool('slot-cut');
                            }
                          }}
                          className="w-full py-1.5 px-2 text-xs font-semibold text-white bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] rounded cursor-pointer"
                        >
                          Add Slot on Selected Edge ({selectedEdges[0].id})
                        </button>
                      )}

                      {(paperMesh.slots ?? []).length === 0 ? (
                        <p className="text-[11px] text-[#53627b] dark:text-[#c4cee2] leading-snug">
                          Click any edge with the Create Slot tool to cut an interlocking notch linked to the native body or another body caliper.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {(paperMesh.slots ?? []).map((sl) => {
                            const active = selectedPaperSlot?.id === sl.id;
                            const g3d = resolveEdgeSlotGeometry3D(paperMesh, sl, paperBodies);
                            const edgeFaces = paperMesh.edges[sl.edgeId]?.faceIds ?? [];
                            return (
                              <div
                                key={sl.id}
                                onClick={() =>
                                  !isConfirmed && setSelection({ kind: 'slot', id: sl.id }, true)
                                }
                                className={`p-2 border rounded space-y-2 text-[11px] cursor-pointer ${
                                  active
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500'
                                    : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-semibold text-[#182139] dark:text-white truncate">
                                    {sl.edgeId} · {g3d.widthMm.toFixed(2)}×{sl.depthMm.toFixed(0)}mm
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {edgeFaces.length > 1 && (
                                      <button
                                        type="button"
                                        disabled={isConfirmed}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const alt =
                                            edgeFaces.find((f) => f !== sl.faceId) ?? sl.faceId;
                                          commitPaperMesh(
                                            updateEdgeSlot(
                                              paperMesh,
                                              sl.id,
                                              { faceId: alt },
                                              paperBodies
                                            )
                                          );
                                        }}
                                        className="px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] bg-white/80 dark:bg-[#1b2439]/80 hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] text-[10px] font-medium rounded cursor-pointer"
                                      >
                                        Flip
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isConfirmed}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        commitPaperMesh(removeEdgeSlot(paperMesh, sl.id));
                                        if (active) setSelection(null);
                                      }}
                                      className="p-0.5 text-red-600 dark:text-red-300 hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] disabled:opacity-40 rounded cursor-pointer"
                                      aria-label="Remove slot"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="space-y-1.5"
                                >
                                  <label className="block">
                                    <div className="flex justify-between text-[10px] text-[#46546e] dark:text-[#e0e7f4] mb-0.5">
                                      <span>Thickness Source</span>
                                      <span className="font-mono font-semibold text-[#182139] dark:text-white tabular-nums">
                                        {g3d.widthMm.toFixed(2)} mm
                                      </span>
                                    </div>
                                    <select
                                      disabled={isConfirmed}
                                      value={sl.thicknessSourceBodyId}
                                      onChange={(e) =>
                                        commitPaperMesh(
                                          updateEdgeSlot(
                                            paperMesh,
                                            sl.id,
                                            { thicknessSourceBodyId: e.target.value },
                                            paperBodies
                                          )
                                        )
                                      }
                                      className="w-full px-1.5 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded text-[11px] bg-white/90 dark:bg-[#1b2439]/90 text-[#182139] dark:text-white font-medium"
                                    >
                                      <option value="self">
                                        Native ({activeBody.name} ·{' '}
                                        {(paperMesh.paperThicknessMm ?? 1.5).toFixed(2)} mm)
                                      </option>
                                      {paperBodies
                                        .filter((b) => b.id !== activeBody.id)
                                        .map((b) => (
                                          <option key={b.id} value={b.id}>
                                            {b.name} ({(b.mesh.paperThicknessMm ?? 1.5).toFixed(2)}{' '}
                                            mm)
                                          </option>
                                        ))}
                                    </select>
                                  </label>

                                  <div>
                                    <div className="flex items-center justify-between text-[10px] text-[#46546e] dark:text-[#e0e7f4] mb-0.5">
                                      <span>Edge Position ({(sl.tAlongEdge * 100).toFixed(0)}%)</span>
                                      <span className="font-mono tabular-nums">
                                        {g3d.posMmFromV0.toFixed(1)} / {g3d.edgeLen.toFixed(1)} mm
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      min={0.02}
                                      max={0.98}
                                      step={0.005}
                                      disabled={isConfirmed}
                                      value={sl.tAlongEdge}
                                      onPointerDown={armContinuousHistory}
                                      onPointerUp={disarmContinuousHistory}
                                      onBlur={disarmContinuousHistory}
                                      onChange={(e) => {
                                        armContinuousHistory();
                                        onChangePaperMesh(
                                          updateEdgeSlot(
                                            paperMesh,
                                            sl.id,
                                            { tAlongEdge: parseFloat(e.target.value) },
                                            paperBodies
                                          )
                                        );
                                      }}
                                      className="w-full accent-emerald-700 cursor-pointer"
                                    />
                                    <div className="flex items-center gap-1 mt-1">
                                      {[0.25, 0.5, 0.75].map((pct) => (
                                        <button
                                          key={pct}
                                          type="button"
                                          disabled={isConfirmed}
                                          onClick={() =>
                                            commitPaperMesh(
                                              updateEdgeSlot(
                                                paperMesh,
                                                sl.id,
                                                { tAlongEdge: pct },
                                                paperBodies
                                              )
                                            )
                                          }
                                          className="flex-1 py-0.5 text-[10px] font-mono border border-[#b7c3d9]/35 dark:border-[#343a44] bg-white/80 dark:bg-[#1b2439]/80 hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded cursor-pointer"
                                        >
                                          {(pct * 100).toFixed(0)}%
                                        </button>
                                      ))}
                                      <input
                                        type="number"
                                        min={0.1}
                                        max={150}
                                        step={0.5}
                                        disabled={isConfirmed}
                                        value={sl.depthMm}
                                        title="Slot length along edge (mm)"
                                        onFocus={armContinuousHistory}
                                        onBlur={disarmContinuousHistory}
                                        onChange={(e) => {
                                          const v = parseFloat(e.target.value);
                                          if (!Number.isFinite(v)) return;
                                          armContinuousHistory();
                                          onChangePaperMesh(
                                            updateEdgeSlot(
                                              paperMesh,
                                              sl.id,
                                              {
                                                depthMm: Math.max(0.1, v),
                                              },
                                              paperBodies
                                            )
                                          );
                                        }}
                                        className="w-14 px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-white/90 dark:bg-[#1b2439]/90 text-right"
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </CollapsiblePanel>
                )}

                {/* Chasm & Valley Grid Tool Panel */}
                {tool === 'chasm' && (
                  <CollapsiblePanel
                    panelId="compartment.tool.chasm"
                    title="Chasm & Valley Grid"
                    priority="high"
                    autoReveal={true}
                    summary={
                      chasmMode === 'grid'
                        ? `${chasmGridCountX}×${chasmGridCountZ} Grid`
                        : `${chasmWidthMm}w · -${chasmDepthMm}d`
                    }
                  >
                    <div className="space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded overflow-hidden text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setChasmMode('single')}
                          className={`py-1 cursor-pointer ${
                            chasmMode === 'single'
                              ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                          }`}
                        >
                          Single Chasm
                        </button>
                        <button
                          type="button"
                          onClick={() => setChasmMode('grid')}
                          className={`py-1 cursor-pointer ${
                            chasmMode === 'grid'
                              ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                          }`}
                        >
                          Valley Grid
                        </button>
                      </div>

                      {chasmMode === 'single' ? (
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#303e59] dark:text-[#f2f0ec]">Valley Axis</span>
                          <div className="inline-flex border border-[#b7c3d9]/38 dark:border-[#343a44] rounded overflow-hidden text-[10px]">
                            {(['auto', 'x', 'z'] as const).map((ax) => (
                              <button
                                key={ax}
                                type="button"
                                onClick={() => setChasmAxis(ax)}
                                className={`px-2 py-0.5 uppercase font-semibold cursor-pointer ${
                                  chasmAxis === ax
                                    ? 'bg-cyan-700 text-white'
                                    : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                                }`}
                              >
                                {ax === 'auto' ? 'Auto' : ax}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                              X Valleys
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={8}
                              step={1}
                              value={chasmGridCountX}
                              onChange={(e) =>
                                setChasmGridCountX(
                                  Math.max(0, Math.min(8, Math.round(parseFloat(e.target.value) || 0)))
                                )
                              }
                              className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                              Y/Z Valleys
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={8}
                              step={1}
                              value={chasmGridCountZ}
                              onChange={(e) =>
                                setChasmGridCountZ(
                                  Math.max(0, Math.min(8, Math.round(parseFloat(e.target.value) || 0)))
                                )
                              }
                              className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-1.5">
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">Width</span>
                          <input
                            type="number"
                            min={0.1}
                            max={60}
                            step={0.5}
                            value={chasmWidthMm}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              if (!Number.isFinite(v)) return;
                              const nextW = Math.max(0.1, v);
                              setChasmWidthMm(nextW);
                              const minR = Number((nextW * 0.5 * Math.SQRT2 + 0.35).toFixed(2));
                              setChasmCircleRadiusMm((prevR) => (prevR < minR ? minR : prevR));
                            }}
                            className="w-full px-1.5 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                            Depth (-Y/Z)
                          </span>
                          <input
                            type="number"
                            min={0.1}
                            max={cavity.cavityH}
                            step={0.5}
                            value={chasmDepthMm}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              if (!Number.isFinite(v)) return;
                              setChasmDepthMm(Math.max(0.1, v));
                            }}
                            className="w-full px-1.5 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span
                            className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5"
                            title="Intersection circular cutout radius (automatically kept wide enough to clear the valley crossing diagonals)"
                          >
                            Cross R
                          </span>
                          <input
                            type="number"
                            min={Number((chasmWidthMm * 0.5 * Math.SQRT2 + 0.35).toFixed(2))}
                            max={45}
                            step={0.5}
                            value={chasmCircleRadiusMm}
                            onChange={(e) => {
                              const minR = Number((chasmWidthMm * 0.5 * Math.SQRT2 + 0.35).toFixed(2));
                              setChasmCircleRadiusMm(
                                Math.max(minR, parseFloat(e.target.value) || minR)
                              );
                            }}
                            className="w-full px-1.5 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                      </div>

                      <p className="text-[10px] leading-snug text-[#53627b] dark:text-[#c4cee2]">
                        Creates 3-edge valleys with the center crease dropped downward. Perpendicular crossings get a circular relief cutout so sections unfold cleanly and stay editable.
                      </p>

                      {chasmMode === 'grid' && (
                        <button
                          type="button"
                          disabled={
                            isConfirmed || (chasmGridCountX <= 0 && chasmGridCountZ <= 0)
                          }
                          onClick={() => {
                            const targetIds =
                              selectedFaces.length > 0
                                ? selectedFaces.map((f) => f.id)
                                : undefined;
                            const res = applyValleyGrid(paperMesh, {
                              targetFaceIds: targetIds,
                              countX: chasmGridCountX,
                              countZ: chasmGridCountZ,
                              widthMm: chasmWidthMm,
                              depthMm: chasmDepthMm,
                              circleRadiusMm: chasmCircleRadiusMm,
                            });
                            commitPaperMesh(res.state);
                            if (res.sectionFaceIds.length > 0) {
                              setSelection({ kind: 'face', ids: res.sectionFaceIds });
                            }
                          }}
                          className="w-full py-1.5 px-2.5 text-xs font-semibold text-white bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] disabled:opacity-45 rounded cursor-pointer"
                        >
                          Carve {chasmGridCountX}×{chasmGridCountZ} Valley Grid
                        </button>
                      )}
                    </div>
                  </CollapsiblePanel>
                )}

                {/* Vertex Corner & Wedge Edge Rounding / Chamfer Panel */}
                {tool === 'corner-fillet' && (
                  <CollapsiblePanel
                    panelId="compartment.tool.fillet"
                    title="Corner & Wedge Edge Round"
                    priority="high"
                    autoReveal={true}
                    summary={`${filletMode === 'fillet' ? 'Fillet' : 'Chamfer'} R${filletRadiusMm}`}
                  >
                    <div className="space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded overflow-hidden text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setFilletMode('fillet')}
                          className={`py-1 cursor-pointer ${
                            filletMode === 'fillet'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                          }`}
                        >
                          Fillet (Round)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilletMode('chamfer')}
                          className={`py-1 cursor-pointer ${
                            filletMode === 'chamfer'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                          }`}
                        >
                          Chamfer (Bevel)
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                            {filletMode === 'fillet' ? 'Radius (mm)' : 'Bevel Size (mm)'}
                          </span>
                          <input
                            type="number"
                            min={0.5}
                            max={60}
                            step={0.5}
                            value={filletRadiusMm}
                            onChange={(e) =>
                              setFilletRadiusMm(Math.max(0.5, parseFloat(e.target.value) || 4))
                            }
                            className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        {filletMode === 'fillet' && (
                          <label className="block">
                            <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                              Arc Segments
                            </span>
                            <input
                              type="number"
                              min={2}
                              max={14}
                              step={1}
                              value={filletSegments}
                              onChange={(e) =>
                                setFilletSegments(
                                  Math.max(2, Math.min(14, Math.round(parseFloat(e.target.value) || 6)))
                                )
                              }
                              className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-1 text-[10px]">
                        {[2, 4, 8, 12].map((rVal) => (
                          <button
                            key={rVal}
                            type="button"
                            onClick={() => setFilletRadiusMm(rVal)}
                            className={`py-1 rounded border font-mono cursor-pointer ${
                              Math.abs(filletRadiusMm - rVal) < 0.05
                                ? 'bg-indigo-600 border-indigo-700 text-white'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec]'
                            }`}
                          >
                            {rVal}mm
                          </button>
                        ))}
                      </div>

                      {selectedEdges.length > 0 && (
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() => {
                            const res = filletOrChamferSelection(
                              paperMesh,
                              selectedEdges.map((e) => e.id),
                              {
                                mode: filletMode,
                                radiusMm: filletRadiusMm,
                                segments: filletSegments,
                              }
                            );
                            if (res.appliedCount > 0) {
                              commitPaperMesh(res.state);
                              if (res.newFaceIds.length > 0) {
                                setSelection({ kind: 'face', ids: res.newFaceIds });
                              }
                            }
                          }}
                          className="w-full py-1.5 px-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 rounded cursor-pointer"
                        >
                          {filletMode === 'fillet' ? 'Round' : 'Chamfer'} Selected Edges (
                          {selectedEdges.length})
                        </button>
                      )}
                    </div>
                  </CollapsiblePanel>
                )}

                {/* Extrude Face(s) Batch Controls */}
                {selectedFaces.length > 0 && (
                  <CollapsiblePanel
                    panelId="compartment.sel.faces"
                    title={selectedFaces.length > 1 ? `Selected Faces (${selectedFaces.length})` : `Selected Face (${selectedFaces[0].id})`}
                    priority="high"
                    autoReveal={true}
                    headerActions={
                      Object.keys(paperMesh.faces).length > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            commitPaperMesh(
                              deleteFacesBatch(
                                paperMesh,
                                selectedFaces.map((f) => f.id)
                              )
                            );
                            setSelection(null);
                          }}
                          className="text-[11px] text-red-600 dark:text-red-300 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete {selectedFaces.length > 1 ? `(${selectedFaces.length})` : ''}
                        </button>
                      ) : undefined
                    }
                  >
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 items-center text-xs">
                      <label className="block">
                        <span className="text-[11px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">Extrude Y (mm)</span>
                        <input
                          type="number"
                          step={1}
                          value={extrudeDepthMm}
                          onChange={(e) => setExtrudeDepthMm(parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-[#303e59] dark:text-[#f2f0ec] pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={extrudeOpenBottom}
                          onChange={(e) => setExtrudeOpenBottom(e.target.checked)}
                          className="rounded border-[#b7c3d9]/40 dark:border-[#383e48] text-blue-600 dark:text-blue-300"
                        />
                        <span>Open Bottom</span>
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const { state, newFaceIds } = extrudeFacesBatch(
                            paperMesh,
                            selectedFaces.map((f) => f.id),
                            extrudeDepthMm,
                            extrudeOpenBottom,
                            cavity.cavityH
                          );
                          commitPaperMesh(state);
                          if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                        }}
                        className="flex-1 py-1.5 px-2.5 text-xs font-semibold text-white bg-[#304bb6] dark:bg-[#344ec0] hover:bg-[#263b94] dark:hover:bg-[#405bd0] rounded-lg cursor-pointer"
                      >
                        Extrude {selectedFaces.length > 1 ? `${selectedFaces.length} Faces` : 'Face'} (
                        {extrudeDepthMm > 0 ? `+${extrudeDepthMm}` : extrudeDepthMm} mm)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const allVids = new Set<string>();
                          for (const f of selectedFaces) {
                            for (const vid of f.vertexIds) allVids.add(vid);
                          }
                          const vidArr = Array.from(allVids);
                          const avgY =
                            vidArr.reduce(
                              (acc, vid) => acc + (paperMesh.vertices[vid]?.y ?? 0),
                              0
                            ) / Math.max(1, vidArr.length);
                          if (avgY > 0.5) {
                            const { state, newFaceIds } = extrudeFacesBatch(
                              paperMesh,
                              selectedFaces.map((f) => f.id),
                              -avgY,
                              extrudeOpenBottom,
                              cavity.cavityH
                            );
                            commitPaperMesh(state);
                            if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                          }
                        }}
                        className="py-1.5 px-2 text-[11px] font-medium text-[#26324d] dark:text-white bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded-lg cursor-pointer"
                      >
                        To Floor
                      </button>
                    </div>
                  </div>
                  </CollapsiblePanel>
                )}

                {/* Selected Edge(s) Batch Controls (Toggle Cut Here + Extrude Edge) */}
                {selectedEdges.length > 0 && (
                  <CollapsiblePanel
                    panelId="compartment.sel.edges"
                    title={selectedEdges.length > 1 ? `Selected Edges (${selectedEdges.length})` : `Edge ${selectedEdges[0].id}`}
                    priority="high"
                    autoReveal={true}
                    summary={
                      selectedEdges.every((e) => e.faceIds.length <= 1)
                        ? 'OUTER CUT'
                        : selectedEdges.every((e) => e.isCut)
                          ? 'CUT HERE'
                          : selectedEdges.every((e) => !e.isCut)
                            ? 'FOLD CREASE'
                            : 'MIXED'
                    }
                  >
                  <div className="space-y-2">
                    <div className="flex items-center justify-end text-xs">
                      <div className="flex items-center gap-2">
                        {(selectedEdges.some((e) => e.faceIds.length > 1) ||
                          Object.keys(paperMesh.faces).length > 1) && (
                          <button
                            type="button"
                            disabled={isConfirmed}
                            onClick={() => {
                              commitPaperMesh(
                                deleteEdgesBatch(
                                  paperMesh,
                                  selectedEdges.map((e) => e.id)
                                )
                              );
                              setSelection(null);
                            }}
                            title="Dissolve interior edge (merge faces) or delete outer flange face"
                            className="text-[11px] text-red-600 dark:text-red-300 hover:text-red-800 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>
                              {selectedEdges.some((e) => e.faceIds.length > 1)
                                ? selectedEdges.length > 1
                                  ? `Dissolve (${selectedEdges.length})`
                                  : 'Dissolve'
                                : selectedEdges.length > 1
                                  ? `Delete (${selectedEdges.length})`
                                  : 'Delete Edge'}
                            </span>
                          </button>
                        )}
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                            selectedEdges.every((e) => e.isCut)
                              ? 'bg-[#f6dfdf] dark:bg-[#452828] text-[#9b2c2c] dark:text-[#ff9c9c]'
                              : selectedEdges.every((e) => !e.isCut && isEdgeCoplanar(paperMesh, e))
                                ? 'bg-[#dde6db] dark:bg-[#1e3124] text-[#3f5943] dark:text-[#a8f0bc]'
                                : selectedEdges.every((e) => !e.isCut)
                                  ? 'bg-[#dce7f3] dark:bg-[#263647] text-[#1e4e79] dark:text-[#93c5fd]'
                                  : 'bg-[#f2e5bf] dark:bg-[#473311] text-[#6c4f13] dark:text-[#ffe08a]'
                          }`}
                        >
                          {selectedEdges.every((e) => e.faceIds.length <= 1)
                            ? 'OUTER CUT'
                            : selectedEdges.every((e) => e.isCut)
                              ? 'CUT HERE'
                              : selectedEdges.every((e) => !e.isCut && isEdgeCoplanar(paperMesh, e))
                                ? 'COPLANAR JOIN'
                                : selectedEdges.every((e) => !e.isCut)
                                  ? 'FOLD CREASE'
                                  : 'MIXED'}
                        </span>
                      </div>
                    </div>

                    {selectedEdges.some((e) => e.faceIds.length > 1) ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            commitPaperMesh(
                              toggleCutEdgesBatch(
                                paperMesh,
                                selectedEdges.map((e) => e.id),
                                true
                              )
                            )
                          }
                          className="py-1.5 px-2 text-xs font-semibold rounded border border-[#7a4646] bg-[#e3e9f5] dark:bg-[#23272e] text-[#9b2c2c] dark:text-[#ff9c9c] hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] cursor-pointer"
                        >
                          Mark Cut Here
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitPaperMesh(
                              toggleCutEdgesBatch(
                                paperMesh,
                                selectedEdges.map((e) => e.id),
                                false
                              )
                            )
                          }
                          className="py-1.5 px-2 text-xs font-semibold rounded border border-[#456382] bg-[#e3e9f5] dark:bg-[#23272e] text-[#1e4e79] dark:text-[#93c5fd] hover:bg-blue-50 dark:hover:bg-blue-950/65 cursor-pointer"
                        >
                          Fold Crease
                        </button>
                      </div>
                    ) : (
                      <p className="text-[10px] leading-snug text-[#53627b] dark:text-[#c4cee2] bg-[#e3e9f5]/80 dark:bg-[#23272e]/90 border border-[#b7c3d9]/30 dark:border-[#34425d] rounded px-2 py-1">
                        Cut boundary edge — extrudable, movable &amp; scalable (not cuttable). Extrude to form a folded tab/slit.
                      </p>
                    )}

                    <div className="pt-1 border-t border-emerald-200/70 dark:border-emerald-700/55 space-y-1.5">
                      <span className="text-[11px] font-medium text-[#303e59] dark:text-[#f2f0ec] block">
                        Extrude {selectedEdges.length > 1 ? `${selectedEdges.length} Edges` : 'Edge'} (ΔX / ΔY / ΔZ mm)
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['x', 'y', 'z'] as const).map((ax) => (
                          <input
                            key={ax}
                            type="number"
                            step={1}
                            value={edgeExtrudeDelta[ax]}
                            onChange={(e) =>
                              setEdgeExtrudeDelta((prev) => ({
                                ...prev,
                                [ax]: parseFloat(e.target.value) || 0,
                              }))
                            }
                            aria-label={`Extrude edge ${ax}`}
                            className="px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const { state, newFaceIds } = extrudeEdgesBatch(
                            paperMesh,
                            selectedEdges.map((e) => e.id),
                            edgeExtrudeDelta,
                            cavity.cavityH
                          );
                          commitPaperMesh(state);
                          if (newFaceIds.length > 0) setSelection({ kind: 'face', ids: newFaceIds });
                        }}
                        className="w-full py-1.5 px-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                      >
                        Extrude {selectedEdges.length > 1 ? `${selectedEdges.length} Edge Quads` : 'Edge Quad'}
                      </button>
                    </div>

                    {/* Round / Chamfer Selected Edges (always accessible from Select tool too) */}
                    {tool !== 'corner-fillet' && (
                      <div className="pt-1.5 border-t border-emerald-200/70 dark:border-emerald-700/55 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#222d49] dark:text-white inline-flex items-center gap-1">
                            <Spline className="w-3 h-3 text-indigo-700 dark:text-indigo-200" />
                            Round / Chamfer
                          </span>
                          <div className="inline-flex border border-[#b7c3d9]/38 dark:border-[#343a44] rounded overflow-hidden text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setFilletMode('fillet')}
                              className={`px-1.5 py-0.5 cursor-pointer ${
                                filletMode === 'fillet'
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                              }`}
                            >
                              Fillet
                            </button>
                            <button
                              type="button"
                              onClick={() => setFilletMode('chamfer')}
                              className={`px-1.5 py-0.5 cursor-pointer ${
                                filletMode === 'chamfer'
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                              }`}
                            >
                              Chamfer
                            </button>
                          </div>
                        </div>
                        <div className={`grid gap-1.5 ${filletMode === 'fillet' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          <label className="block">
                            <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                              {filletMode === 'fillet' ? 'Radius (mm)' : 'Bevel Size (mm)'}
                            </span>
                            <input
                              type="number"
                              min={0.5}
                              max={60}
                              step={0.5}
                              value={filletRadiusMm}
                              onChange={(e) =>
                                setFilletRadiusMm(Math.max(0.5, parseFloat(e.target.value) || 4))
                              }
                              className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          {filletMode === 'fillet' && (
                            <label className="block">
                              <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] block mb-0.5">
                                Arc Segments
                              </span>
                              <input
                                type="number"
                                min={2}
                                max={14}
                                step={1}
                                value={filletSegments}
                                onChange={(e) =>
                                  setFilletSegments(
                                    Math.max(2, Math.min(14, Math.round(parseFloat(e.target.value) || 6)))
                                  )
                                }
                                className="w-full px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                              />
                            </label>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() => {
                            const res = filletOrChamferSelection(
                              paperMesh,
                              selectedEdges.map((e) => e.id),
                              {
                                mode: filletMode,
                                radiusMm: filletRadiusMm,
                                segments: filletSegments,
                              }
                            );
                            if (res.appliedCount > 0) {
                              commitPaperMesh(res.state);
                              if (res.newFaceIds.length > 0) {
                                setSelection({ kind: 'face', ids: res.newFaceIds });
                              }
                            }
                          }}
                          className="w-full py-1.5 px-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 rounded cursor-pointer"
                        >
                          {filletMode === 'fillet' ? 'Round' : 'Chamfer'}{' '}
                          {selectedEdges.length > 1
                            ? `Selected Edges (${selectedEdges.length})`
                            : 'Edge'}
                        </button>
                      </div>
                    )}

                    {/* Repeat Edge Array Modifier (equal X / Y(Z) offset) */}
                    <div className="pt-1.5 border-t border-emerald-200/70 dark:border-emerald-700/55 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#222d49] dark:text-white inline-flex items-center gap-1">
                          <Grid3X3 className="w-3 h-3 text-[#283b88] dark:text-[#edf2fb]" />
                          Repeat Edge (Array)
                        </span>
                        <label className="inline-flex items-center gap-1 text-[10px] text-[#46546e] dark:text-[#e0e7f4] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={edgeArrayCfg.centered}
                            onChange={(e) =>
                              setEdgeArrayCfg((prev) => ({ ...prev, centered: e.target.checked }))
                            }
                            className="rounded border-[#b7c3d9]/40 dark:border-[#383e48] text-[#283b88] dark:text-[#edf2fb]"
                          />
                          <span>Centered</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        <label className="block">
                          <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Repeat X (Count)</span>
                          <input
                            type="number"
                            min={1}
                            max={24}
                            value={edgeArrayCfg.countX}
                            onChange={(e) =>
                              setEdgeArrayCfg((prev) => ({
                                ...prev,
                                countX: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                              }))
                            }
                            className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Offset X (mm)</span>
                          <input
                            type="number"
                            step={1}
                            value={edgeArrayCfg.offsetX}
                            onChange={(e) =>
                              setEdgeArrayCfg((prev) => ({
                                ...prev,
                                offsetX: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Repeat Y/Z (Count)</span>
                          <input
                            type="number"
                            min={1}
                            max={24}
                            value={edgeArrayCfg.countZ}
                            onChange={(e) =>
                              setEdgeArrayCfg((prev) => ({
                                ...prev,
                                countZ: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                              }))
                            }
                            className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Offset Y/Z (mm)</span>
                          <input
                            type="number"
                            step={1}
                            value={edgeArrayCfg.offsetZ}
                            onChange={(e) =>
                              setEdgeArrayCfg((prev) => ({
                                ...prev,
                                offsetZ: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <label className="flex items-center gap-1 text-[10px] text-[#46546e] dark:text-[#e0e7f4] shrink-0">
                          <span>Scale ×</span>
                          <input
                            type="number"
                            min={0.1}
                            max={5}
                            step={0.1}
                            value={edgeArrayCfg.offsetScale}
                            onChange={(e) =>
                              setEdgeArrayCfg((prev) => ({
                                ...prev,
                                offsetScale: Math.max(0.05, parseFloat(e.target.value) || 1),
                              }))
                            }
                            className="w-14 px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={isConfirmed || (edgeArrayCfg.countX <= 1 && edgeArrayCfg.countZ <= 1)}
                          onClick={() => {
                            const res = repeatEdgesArray(
                              paperMesh,
                              selectedEdges.map((e) => e.id),
                              edgeArrayCfg
                            );
                            if (res.splitCount > 0) {
                              commitPaperMesh(res.state);
                              if (res.createdEdgeIds.length > 0) {
                                setSelection({ kind: 'edge', ids: res.createdEdgeIds });
                              }
                            }
                          }}
                          className="flex-1 py-1 px-2 text-[11px] font-semibold text-[#b5e0c9] bg-[#243d30] hover:bg-[#2c4a3a] border border-[#4a7860] disabled:opacity-45 rounded cursor-pointer"
                        >
                          Repeat Edge Array
                        </button>
                      </div>
                    </div>
                  </div>
                  </CollapsiblePanel>
                )}

                {/* Move / Scale Selection Real-Unit Readout, Exact Nudge & Numeric Scale */}
                {(selection?.kind === 'face' || selection?.kind === 'edge') && selectedCentroid && (
                  <CollapsiblePanel
                    panelId="compartment.sel.transform"
                    title={selection.ids.length > 1 ? `Transform (${selection.ids.length} Selected)` : 'Move & Scale Selection'}
                    priority="low"
                    autoReveal={tool === 'move' || tool === 'scale'}
                    summary={`${selectedCentroid.x.toFixed(0)}, ${selectedCentroid.y.toFixed(0)}, ${selectedCentroid.z.toFixed(0)}`}
                  >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#303e59] dark:text-[#f2f0ec]">Center (mm)</span>
                      <span className="font-mono text-[#182139] dark:text-white">
                        X {selectedCentroid.x.toFixed(1)} · Y {selectedCentroid.y.toFixed(1)} · Z{' '}
                        {selectedCentroid.z.toFixed(1)}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1 text-[11px]">
                      {[
                        { label: '-X', d: { x: -2, y: 0, z: 0 } },
                        { label: '+X', d: { x: 2, y: 0, z: 0 } },
                        { label: '-Y', d: { x: 0, y: -2, z: 0 } },
                        { label: '+Y', d: { x: 0, y: 2, z: 0 } },
                        { label: '-Z', d: { x: 0, y: 0, z: -2 } },
                        { label: '+Z', d: { x: 0, y: 0, z: 2 } },
                      ].map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={() => {
                            const vids = getSelectionVertexIds(paperMesh, selection);
                            commitPaperMesh(
                              moveSelectionVertices(paperMesh, vids, btn.d, cavity.cavityH)
                            );
                          }}
                          className="py-1 rounded border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e3e9f5] dark:bg-[#23272e] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] font-mono font-semibold text-[#303e59] dark:text-[#f2f0ec] cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>

                    {/* Scale Selection Around Centroid */}
                    <div className="pt-1.5 border-t border-slate-100 dark:border-[#303d56] space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-indigo-900 inline-flex items-center gap-1">
                          <Maximize2 className="w-3 h-3 text-indigo-600 dark:text-indigo-300" />
                          Scale Around Center (SX / SY / SZ)
                        </span>
                        <div className="flex gap-1">
                          {[0.8, 1.25].map((u) => (
                            <button
                              key={u}
                              type="button"
                              disabled={isConfirmed}
                              onClick={() => {
                                const vids = getSelectionVertexIds(paperMesh, selection);
                                commitPaperMesh(
                                  scaleSelectionVertices(
                                    paperMesh,
                                    vids,
                                    { x: u, y: u, z: u },
                                    selectedCentroid,
                                    cavity.cavityH
                                  )
                                );
                              }}
                              className="px-1.5 py-0.5 text-[10px] font-mono border border-indigo-200 dark:border-indigo-700/60 bg-indigo-50 dark:bg-indigo-950/65 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/65 rounded cursor-pointer"
                            >
                              ×{u}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 items-center text-[11px]">
                        {(['x', 'y', 'z'] as const).map((ax) => (
                          <input
                            key={ax}
                            type="number"
                            step={0.05}
                            min={0.1}
                            max={5}
                            value={scaleFactors[ax]}
                            onChange={(e) =>
                              setScaleFactors((prev) => ({
                                ...prev,
                                [ax]: Math.max(0.05, parseFloat(e.target.value) || 1),
                              }))
                            }
                            aria-label={`Scale ${ax}`}
                            className="px-1.5 py-1 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                          />
                        ))}
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() => {
                            const vids = getSelectionVertexIds(paperMesh, selection);
                            commitPaperMesh(
                              scaleSelectionVertices(
                                paperMesh,
                                vids,
                                scaleFactors,
                                selectedCentroid,
                                cavity.cavityH
                              )
                            );
                          }}
                          className="py-1 px-2 text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded cursor-pointer"
                        >
                          Scale
                        </button>
                      </div>
                    </div>
                  </div>
                  </CollapsiblePanel>
                )}

                {/* Projected & Parametric Cutouts (Circles & Rectangles) */}
                <CollapsiblePanel
                  panelId="compartment.paperCutouts"
                  title="Projected Cutouts"
                  priority="low"
                  autoReveal={
                    tool === 'circle-cut' ||
                    tool === 'rect-cut' ||
                    tool === 'corner-relief' ||
                    selection?.kind === 'circle' ||
                    selection?.kind === 'rect'
                  }
                  summary={`${paperMesh.cutouts.length}c · ${(paperMesh.rectCutouts ?? []).length}r · ${(paperMesh.cornerReliefs ?? []).length}cr`}
                >
                <div className="space-y-3">
                {/* Projected Cutout Ray Mode (Shared across Perpendicular / Folded Faces) */}
                <div className="p-2.5 rounded-lg border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e9eef9]/88 dark:bg-[#1f2329]/90 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#182139] dark:text-white">
                      Projected Cutout Axis
                    </span>
                    <span className="text-[10px] text-[#283b88] dark:text-[#edf2fb] font-medium">
                      Snap to edge for 50/50 split
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#e3e9f5] dark:bg-[#23272e] border border-cyan-200 dark:border-cyan-700/60 rounded text-[10px]">
                    {(
                      [
                        { id: 'auto', label: 'Auto Surface / Fold' },
                        { id: 'top', label: 'Top-Down (Y)' },
                        { id: 'camera', label: 'Camera View' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCutoutProjMode(m.id)}
                        className={`py-1 px-1 rounded font-semibold cursor-pointer ${
                          cutoutProjMode === m.id
                            ? 'bg-cyan-700 text-white'
                            : 'text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Circular Cutout Boolean Controls (3D Projected + Non-destructive) */}
                <div className="p-2.5 rounded border border-[#b7c3d9]/38 dark:border-[#343942] bg-[#e9eef9]/88 dark:bg-[#1e2228] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#222d49] dark:text-white">
                      Circular Cutouts ({paperMesh.cutouts.length})
                    </span>
                    <button
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => {
                        const next = addCircleCutout(paperMesh, 0, 0, circleDiameterMm / 2);
                        const added = next.cutouts[next.cutouts.length - 1];
                        commitPaperMesh(next);
                        if (added) setSelection({ kind: 'circle', id: added.id });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1e4e79] dark:text-[#93c5fd] hover:text-blue-900 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Center Hole
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] text-[#53627b] dark:text-[#c4cee2]">
                      {isConfirmed
                        ? 'Locked (Confirmed)'
                        : 'Use Circle Cut tool on any face or fold edge'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[#46546e] dark:text-[#e0e7f4]">Ø mm</span>
                      <input
                        type="number"
                        min={0.4}
                        max={200}
                        step={0.5}
                        disabled={isConfirmed}
                        value={circleDiameterMm}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isFinite(v)) return;
                          setCircleDiameterMm(Math.max(0.4, v));
                        }}
                        className="w-16 px-2 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                      />
                    </div>
                  </div>
                  {paperMesh.cutouts.map((c) => {
                    const active = selectedCircle?.id === c.id;
                    const arr = c.arrayRepeat;
                    const totalInst =
                      Math.max(1, arr?.countX ?? 1) * Math.max(1, arr?.countZ ?? 1);
                    const isRepOpen = Boolean(openPaperRepeatIds[c.id]) || totalInst > 1;
                    const updateArr = (patch: Partial<FoamArrayModifier>) => {
                      const baseArr: FoamArrayModifier = arr ?? {
                        countX: 1,
                        countZ: 1,
                        offsetX: Number((c.radius * 2 + 6).toFixed(1)),
                        offsetZ: Number((c.radius * 2 + 6).toFixed(1)),
                        offsetScale: 1,
                        centered: false,
                      };
                      onChangePaperMesh(
                        updateCircleCutout(paperMesh, c.id, { arrayRepeat: { ...baseArr, ...patch } })
                      );
                    };

                    return (
                      <div
                        key={c.id}
                        onClick={() => !isConfirmed && setSelection({ kind: 'circle', id: c.id }, true)}
                        className={`p-2 border rounded space-y-1.5 text-[11px] cursor-pointer ${
                          active ? 'bg-indigo-50 dark:bg-indigo-950/75 border-indigo-400 dark:border-indigo-500 ring-1 ring-indigo-400/40' : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1 min-w-0 flex-1">
                            <input
                              type="text"
                              disabled={isConfirmed}
                              value={c.label ?? ''}
                              placeholder={c.id}
                              aria-label={`Circular cutout name ${c.id}`}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updateCircleCutout(paperMesh, c.id, { label: e.target.value })
                                );
                              }}
                              className="w-full min-w-0 px-1.5 py-0.5 rounded border border-[#b7c3d9]/35 dark:border-[#343a44] bg-white/75 dark:bg-[#1b2439]/75 focus:bg-white dark:focus:bg-[#262b33] focus:border-indigo-500 outline-none font-semibold text-[#222d49] dark:text-white text-[11px] disabled:opacity-60"
                            />
                            {c.foldEdgeId && (
                              <span className="shrink-0 px-1 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950/80 text-cyan-800 dark:text-cyan-200 text-[9px] font-mono">
                                Fold-Split
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[10px] text-[#46546e] dark:text-[#e0e7f4] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                disabled={isConfirmed}
                                checked={Boolean(c.throughAll)}
                                onChange={(e) =>
                                  commitPaperMesh(
                                    updateCircleCutout(paperMesh, c.id, {
                                      throughAll: e.target.checked,
                                    })
                                  )
                                }
                              />
                              <span>Thru</span>
                            </label>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenPaperRepeatIds((prev) => ({
                                  ...prev,
                                  [c.id]: !isRepOpen,
                                }));
                              }}
                              className={`px-1 py-0.5 rounded border text-[9px] font-semibold cursor-pointer ${
                                isRepOpen
                                  ? 'bg-indigo-100 dark:bg-indigo-900/60 border-indigo-300 dark:border-indigo-600/65 text-indigo-800 dark:text-indigo-200'
                                  : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#46546e] dark:text-[#e0e7f4]'
                              }`}
                            >
                              Array
                            </button>
                            <button
                              type="button"
                              disabled={isConfirmed}
                              onClick={(e) => {
                                e.stopPropagation();
                                commitPaperMesh(removeCircleCutout(paperMesh, c.id));
                                if (active) setSelection(null);
                              }}
                              className="p-0.5 text-red-600 dark:text-red-300 hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] disabled:opacity-40 rounded cursor-pointer"
                              aria-label="Remove circular cutout"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 items-center">
                          <label className="block">
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2] block">X</span>
                            <input
                              type="number"
                              step={1}
                              disabled={isConfirmed}
                              value={c.cx}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updateCircleCutout(paperMesh, c.id, {
                                    cx: parseFloat(e.target.value) || 0,
                                  })
                                );
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2] block">Z</span>
                            <input
                              type="number"
                              step={1}
                              disabled={isConfirmed}
                              value={c.cz}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updateCircleCutout(paperMesh, c.id, {
                                    cz: parseFloat(e.target.value) || 0,
                                  })
                                );
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2] block">Ø mm</span>
                            <input
                              type="number"
                              min={0.4}
                              step={0.5}
                              disabled={isConfirmed}
                              value={Number((c.radius * 2).toFixed(1))}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updateCircleCutout(paperMesh, c.id, {
                                    radius: Math.max(0.2, v / 2),
                                  })
                                );
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                        </div>

                        {isRepOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-100 dark:border-[#303d56] text-[10px]"
                          >
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Cnt X</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arr?.countX ?? 1}
                                onChange={(e) =>
                                  updateArr({
                                    countX: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                                  })
                                }
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Off X</span>
                              <input
                                type="number"
                                step={1}
                                value={arr?.offsetX ?? Number((c.radius * 2 + 6).toFixed(1))}
                                onChange={(e) => updateArr({ offsetX: parseFloat(e.target.value) || 0 })}
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Cnt Y</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arr?.countZ ?? 1}
                                onChange={(e) =>
                                  updateArr({
                                    countZ: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                                  })
                                }
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Off Y</span>
                              <input
                                type="number"
                                step={1}
                                value={arr?.offsetZ ?? Number((c.radius * 2 + 6).toFixed(1))}
                                onChange={(e) => updateArr({ offsetZ: parseFloat(e.target.value) || 0 })}
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Rectangular Cutouts (Just Like Foam + 3D/Fold-Edge Projected) */}
                <div className="p-2.5 rounded border border-[#b7c3d9]/38 dark:border-[#343942] bg-[#e9eef9]/88 dark:bg-[#1e2228] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#222d49] dark:text-white">
                      Rectangular Cutouts ({(paperMesh.rectCutouts ?? []).length})
                    </span>
                    <button
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => {
                        const next = addPaperRectCutout(
                          paperMesh,
                          0,
                          0,
                          rectCutSize.width,
                          rectCutSize.depth,
                          rectCutSize.cornerRadius
                        );
                        const list = next.rectCutouts ?? [];
                        const added = list[list.length - 1];
                        commitPaperMesh(next);
                        if (added) setSelection({ kind: 'rect', id: added.id });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1e4e79] dark:text-[#93c5fd] hover:text-blue-900 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Center Rect
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <label>
                      <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">W mm</span>
                      <input
                        type="number"
                        min={0.4}
                        max={300}
                        step={0.5}
                        disabled={isConfirmed}
                        value={rectCutSize.width}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isFinite(v)) return;
                          setRectCutSize((prev) => ({
                            ...prev,
                            width: Math.max(0.4, v),
                          }));
                        }}
                        className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                      />
                    </label>
                    <label>
                      <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">D mm</span>
                      <input
                        type="number"
                        min={0.4}
                        max={300}
                        step={0.5}
                        disabled={isConfirmed}
                        value={rectCutSize.depth}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isFinite(v)) return;
                          setRectCutSize((prev) => ({
                            ...prev,
                            depth: Math.max(0.4, v),
                          }));
                        }}
                        className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                      />
                    </label>
                    <label>
                      <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Fillet R</span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        disabled={isConfirmed}
                        value={rectCutSize.cornerRadius}
                        onChange={(e) =>
                          setRectCutSize((prev) => ({
                            ...prev,
                            cornerRadius: Math.max(0, parseFloat(e.target.value) || 0),
                          }))
                        }
                        className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                      />
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[11px] text-[#26324d] dark:text-[#e8eef9] bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/40 dark:border-[#383d46] rounded px-2 py-1 cursor-pointer">
                    <span className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        disabled={isConfirmed || rectCutSize.cornerRadius > 0.15}
                        checked={rectCutEditable && rectCutSize.cornerRadius <= 0.15}
                        onChange={(e) => setRectCutEditable(e.target.checked)}
                        className="accent-[#304bb6] dark:accent-[#a5b5ff]"
                      />
                      <span>Editable Hole Edges (Extrudable)</span>
                    </span>
                    {rectCutSize.cornerRadius > 0.15 && (
                      <span className="text-[9px] text-amber-700 dark:text-amber-300">Set Fillet R = 0</span>
                    )}
                  </label>

                  {(paperMesh.rectCutouts ?? []).map((rc) => {
                    const active = selectedPaperRect?.id === rc.id;
                    const arr = rc.arrayRepeat;
                    const totalInst =
                      Math.max(1, arr?.countX ?? 1) * Math.max(1, arr?.countZ ?? 1);
                    const isRepOpen = Boolean(openPaperRepeatIds[rc.id]) || totalInst > 1;
                    const updateArr = (patch: Partial<FoamArrayModifier>) => {
                      const baseArr: FoamArrayModifier = arr ?? {
                        countX: 1,
                        countZ: 1,
                        offsetX: Number((rc.width + 6).toFixed(1)),
                        offsetZ: Number((rc.depth + 6).toFixed(1)),
                        offsetScale: 1,
                        centered: false,
                      };
                      onChangePaperMesh(
                        updatePaperRectCutout(paperMesh, rc.id, { arrayRepeat: { ...baseArr, ...patch } })
                      );
                    };

                    return (
                      <div
                        key={rc.id}
                        onClick={() => !isConfirmed && setSelection({ kind: 'rect', id: rc.id }, true)}
                        className={`p-2 border rounded space-y-1.5 text-[11px] cursor-pointer ${
                          active ? 'bg-indigo-50 dark:bg-indigo-950/75 border-indigo-400 dark:border-indigo-500 ring-1 ring-indigo-400/40' : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1 min-w-0 flex-1">
                            <input
                              type="text"
                              disabled={isConfirmed}
                              value={rc.label ?? ''}
                              placeholder={rc.id}
                              aria-label={`Rectangular cutout name ${rc.id}`}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updatePaperRectCutout(paperMesh, rc.id, { label: e.target.value })
                                );
                              }}
                              className="w-full min-w-0 px-1.5 py-0.5 rounded border border-[#b7c3d9]/35 dark:border-[#343a44] bg-white/75 dark:bg-[#1b2439]/75 focus:bg-white dark:focus:bg-[#262b33] focus:border-indigo-500 outline-none font-semibold text-[#222d49] dark:text-white text-[11px] disabled:opacity-60"
                            />
                            {rc.foldEdgeId && (
                              <span className="shrink-0 px-1 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950/80 text-cyan-800 dark:text-cyan-200 text-[9px] font-mono">
                                Fold-Split
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[10px] text-[#46546e] dark:text-[#e0e7f4] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                disabled={isConfirmed}
                                checked={Boolean(rc.throughAll)}
                                onChange={(e) =>
                                  commitPaperMesh(
                                    updatePaperRectCutout(paperMesh, rc.id, {
                                      throughAll: e.target.checked,
                                    })
                                  )
                                }
                              />
                              <span>Thru</span>
                            </label>
                            {rc.cornerRadius <= 0.15 && !isConfirmed && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const res = convertRectCutoutToEditableHole(paperMesh, rc.id);
                                  if (res.ok) {
                                    commitPaperMesh(res.state);
                                    setSelection({ kind: 'edge', ids: res.holeEdgeIds });
                                    setHoverInfoSafe(
                                      `Converted ${rc.label || rc.id} to ${res.holeEdgeIds.length} editable hole edges`
                                    );
                                  } else {
                                    setHoverInfoSafe(
                                      res.reason ?? 'Could not convert rectangle cutout to editable edges.'
                                    );
                                  }
                                }}
                                title="Convert sharp rectangle cutout into real editable boundary edges (extrudable, movable, scalable)"
                                className="px-1 py-0.5 rounded border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[9px] font-semibold cursor-pointer"
                              >
                                To Editable Edges
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenPaperRepeatIds((prev) => ({
                                  ...prev,
                                  [rc.id]: !isRepOpen,
                                }));
                              }}
                              className={`px-1 py-0.5 rounded border text-[9px] font-semibold cursor-pointer ${
                                isRepOpen
                                  ? 'bg-indigo-100 dark:bg-indigo-900/60 border-indigo-300 dark:border-indigo-600/65 text-indigo-800 dark:text-indigo-200'
                                  : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#46546e] dark:text-[#e0e7f4]'
                              }`}
                            >
                              Array
                            </button>
                            {onChangePaperTrays && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPushHistory();
                                  onChangePaperTrays([
                                    ...paperTrays,
                                    createTrayFromRectCutout(rc, paperMesh.deckHeight, paperTrays),
                                  ]);
                                  setHoverInfoSafe(
                                    `Added hanging rectangular paper tray for ${rc.label || rc.id}`
                                  );
                                }}
                                title="Attach hanging rectangular cup paper tray with mandatory rim flap"
                                className="px-1 py-0.5 rounded border border-amber-500/60 bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/70 text-[9px] font-semibold cursor-pointer"
                              >
                                + Tray
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isConfirmed}
                              onClick={(e) => {
                                e.stopPropagation();
                                commitPaperMesh(removePaperRectCutout(paperMesh, rc.id));
                                if (active) setSelection(null);
                              }}
                              className="p-0.5 text-red-600 dark:text-red-300 hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] disabled:opacity-40 rounded cursor-pointer"
                              aria-label="Remove rectangular cutout"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-1">
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">X</span>
                            <input
                              type="number"
                              step={1}
                              disabled={isConfirmed}
                              value={rc.cx}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updatePaperRectCutout(paperMesh, rc.id, {
                                    cx: parseFloat(e.target.value) || 0,
                                  })
                                );
                              }}
                              className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Z</span>
                            <input
                              type="number"
                              step={1}
                              disabled={isConfirmed}
                              value={rc.cz}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updatePaperRectCutout(paperMesh, rc.id, {
                                    cz: parseFloat(e.target.value) || 0,
                                  })
                                );
                              }}
                              className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">W</span>
                            <input
                              type="number"
                              min={3}
                              step={1}
                              disabled={isConfirmed}
                              value={rc.width}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updatePaperRectCutout(paperMesh, rc.id, {
                                    width: Math.max(3, parseFloat(e.target.value) || 3),
                                  })
                                );
                              }}
                              className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">D</span>
                            <input
                              type="number"
                              min={3}
                              step={1}
                              disabled={isConfirmed}
                              value={rc.depth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updatePaperRectCutout(paperMesh, rc.id, {
                                    depth: Math.max(3, parseFloat(e.target.value) || 3),
                                  })
                                );
                              }}
                              className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">R</span>
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              disabled={isConfirmed}
                              value={rc.cornerRadius}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangePaperMesh(
                                  updatePaperRectCutout(paperMesh, rc.id, {
                                    cornerRadius: Math.max(0, parseFloat(e.target.value) || 0),
                                  })
                                );
                              }}
                              className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </label>
                        </div>

                        {isRepOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-100 dark:border-[#303d56] text-[10px]"
                          >
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Cnt X</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arr?.countX ?? 1}
                                onChange={(e) =>
                                  updateArr({
                                    countX: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                                  })
                                }
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Off X</span>
                              <input
                                type="number"
                                step={1}
                                value={arr?.offsetX ?? Number((rc.width + 6).toFixed(1))}
                                onChange={(e) => updateArr({ offsetX: parseFloat(e.target.value) || 0 })}
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Cnt Y</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arr?.countZ ?? 1}
                                onChange={(e) =>
                                  updateArr({
                                    countZ: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                                  })
                                }
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                            <label>
                              <span className="text-[#53627b] dark:text-[#c4cee2]">Off Y</span>
                              <input
                                type="number"
                                step={1}
                                value={arr?.offsetZ ?? Number((rc.depth + 6).toFixed(1))}
                                onChange={(e) => updateArr({ offsetZ: parseFloat(e.target.value) || 0 })}
                                className="w-full px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Corner Relief Cuts (Vertex-Centered Circular Reliefs for Clean Folding) */}
                <div className="p-2.5 rounded-lg border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e9eef9]/88 dark:bg-[#1f2329]/90 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#222d49] dark:text-white flex items-center gap-1.5">
                      <CircleDot className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                      <span>Corner Relief Cuts ({(paperMesh.cornerReliefs ?? []).length})</span>
                    </span>
                    <button
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => setTool('corner-relief')}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer disabled:opacity-40 ${
                        tool === 'corner-relief'
                          ? 'bg-amber-600 border-amber-700 text-white'
                          : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/40 dark:border-[#383e48] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                      }`}
                    >
                      {tool === 'corner-relief' ? 'Tool Active' : 'Pick Corner'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#53627b] dark:text-[#c4cee2]">
                      Click any corner vertex to punch a circular relief
                    </span>
                    <label className="inline-flex items-center gap-1 shrink-0">
                      <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4]">R mm</span>
                      <input
                        type="number"
                        min={0.5}
                        max={20}
                        step={0.5}
                        disabled={isConfirmed}
                        value={cornerReliefRadiusMm}
                        onChange={(e) =>
                          setCornerReliefRadiusMm(
                            Math.max(0.5, Math.min(20, parseFloat(e.target.value) || 2))
                          )
                        }
                        className="w-14 px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                      />
                    </label>
                  </div>
                  {(paperMesh.cornerReliefs ?? []).map((cr) => (
                    <div
                      key={cr.id}
                      className="flex items-center justify-between gap-2 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-medium text-[#222d49] dark:text-white">
                        {cr.label || `Relief R${cr.radius.toFixed(1)}`}{' '}
                        <span className="font-mono text-[9px] text-[#53627b] dark:text-[#c4cee2]">
                          ({cr.vertexId})
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="inline-flex items-center gap-1 text-[10px] text-[#46546e] dark:text-[#e0e7f4]">
                          <span>R</span>
                          <input
                            type="number"
                            min={0.5}
                            max={20}
                            step={0.5}
                            disabled={isConfirmed}
                            value={cr.radius}
                            onFocus={armContinuousHistory}
                            onBlur={disarmContinuousHistory}
                            onChange={(e) => {
                              armContinuousHistory();
                              onChangePaperMesh(
                                updateCornerRelief(paperMesh, cr.id, {
                                  radius: Math.max(0.5, Math.min(20, parseFloat(e.target.value) || 1)),
                                })
                              );
                            }}
                            className="w-12 px-1 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-white/80 dark:bg-[#1b2439]/80"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() =>
                            commitPaperMesh(removeCornerRelief(paperMesh, cr.id))
                          }
                          className="p-0.5 text-red-600 dark:text-red-300 hover:bg-[#f6dfdf] dark:hover:bg-[#4a1e1e] disabled:opacity-40 rounded cursor-pointer"
                          aria-label="Remove corner relief cut"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Active Mesh Polygon Boolean Cutouts (Non-destructive until confirmed) */}
                {(paperMesh.meshCutouts?.length ?? 0) > 0 && (
                  <div className="p-2.5 rounded border border-rose-200 dark:border-rose-800/70 bg-rose-50/40 dark:bg-rose-950/40 space-y-1.5 text-xs">
                    <span className="font-semibold text-[#222d49] dark:text-white block">
                      Imported Mesh Boolean Cuts ({paperMesh.meshCutouts.length})
                    </span>
                    {paperMesh.meshCutouts.map((mc) => (
                      <div
                        key={mc.id}
                        className="flex items-center justify-between bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded px-2 py-1 text-[11px]"
                      >
                        <span className="truncate font-medium text-[#222d49] dark:text-white">
                          {mc.label} (
                          {mc.mode === 'slice'
                            ? `Plane Y=${(mc.planeY ?? paperMesh.deckHeight).toFixed(1)}`
                            : 'Silhouette'}{' '}
                          +{mc.toleranceMm.toFixed(1)}mm)
                        </span>
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={() => commitPaperMesh(removeMeshPolygonCutout(paperMesh, mc.id))}
                          className="text-red-600 dark:text-red-300 hover:text-red-800 disabled:opacity-40 ml-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                </div>
                </CollapsiblePanel>
              </>
            ) : (
              /* Foam Cuboid Boolean Inspector */
              <>
                <CollapsiblePanel
                  panelId="compartment.foamSettings"
                  title="Foam Block & Hull Settings"
                  priority="low"
                  summary={`H=${foamState.foamHeight.toFixed(0)}mm · +${foamState.sdfToleranceMm.toFixed(1)}mm`}
                >
                <div className="space-y-2 text-xs">
                  <label className="block">
                    <div className="flex justify-between mb-1">
                      <span className="text-[#303e59] dark:text-[#f2f0ec] font-medium">Foam Block Height</span>
                      <span className="font-mono text-[#182139] dark:text-white">{fmtUnit(foamState.foamHeight)}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={cavity.cavityH}
                      step={0.5}
                      value={foamState.foamHeight}
                      onPointerDown={armContinuousHistory}
                      onPointerUp={disarmContinuousHistory}
                      onBlur={disarmContinuousHistory}
                      onChange={(e) => {
                        armContinuousHistory();
                        onChangeFoamState({
                          ...foamState,
                          foamHeight: parseFloat(e.target.value),
                        });
                      }}
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between mb-1">
                      <span className="text-[#303e59] dark:text-[#f2f0ec] font-medium">Convex Hull Offset (+Tolerance)</span>
                      <span className="font-mono text-[#182139] dark:text-white">+{foamState.sdfToleranceMm.toFixed(1)} mm</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.25}
                      value={foamState.sdfToleranceMm}
                      onPointerDown={armContinuousHistory}
                      onPointerUp={disarmContinuousHistory}
                      onBlur={disarmContinuousHistory}
                      onChange={(e) => {
                        armContinuousHistory();
                        onChangeFoamState({
                          ...foamState,
                          sdfToleranceMm: parseFloat(e.target.value),
                        });
                      }}
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                  </label>
                  <div className="pt-1.5 border-t border-[#b7c3d9]/38 dark:border-[#343a44] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#303e59] dark:text-[#f2f0ec] font-medium">Convex Hull Cut Depth</span>
                      <div className="inline-flex border border-[#b7c3d9]/40 dark:border-[#383e48] rounded overflow-hidden text-[10px]">
                        <button
                          type="button"
                          onClick={() => setFoamSdfDepthMode('auto')}
                          className={`px-2 py-0.5 font-semibold cursor-pointer ${
                            foamSdfDepthMode === 'auto'
                              ? 'bg-slate-900 text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#46546e] dark:text-[#e0e7f4]'
                          }`}
                        >
                          Auto
                        </button>
                        <button
                          type="button"
                          onClick={() => setFoamSdfDepthMode('custom')}
                          className={`px-2 py-0.5 font-semibold cursor-pointer ${
                            foamSdfDepthMode === 'custom'
                              ? 'bg-slate-900 text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#46546e] dark:text-[#e0e7f4]'
                          }`}
                        >
                          Custom
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFoamSdfDepthMode('custom');
                            setFoamSdfCutDepthMm(foamState.foamHeight);
                          }}
                          className={`px-2 py-0.5 font-semibold cursor-pointer border-l border-[#b7c3d9]/40 dark:border-[#383e48] ${
                            foamSdfDepthMode === 'custom' &&
                            Math.abs(foamSdfCutDepthMm - foamState.foamHeight) < 0.2
                              ? 'bg-blue-600 text-white'
                              : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#46546e] dark:text-[#e0e7f4]'
                          }`}
                        >
                          Through
                        </button>
                      </div>
                    </div>
                    {foamSdfDepthMode === 'custom' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0.2}
                          max={foamState.foamHeight}
                          step={0.2}
                          value={Math.min(foamState.foamHeight, foamSdfCutDepthMm)}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!Number.isFinite(v)) return;
                            setFoamSdfCutDepthMm(
                              Math.max(0.2, Math.min(foamState.foamHeight, v))
                            );
                          }}
                          className="flex-1 accent-blue-600 cursor-pointer"
                        />
                        <input
                          type="number"
                          min={0.2}
                          max={foamState.foamHeight}
                          step={0.5}
                          value={Math.min(foamState.foamHeight, foamSdfCutDepthMm)}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!Number.isFinite(v)) return;
                            setFoamSdfCutDepthMm(
                              Math.max(0.2, Math.min(foamState.foamHeight, v))
                            );
                          }}
                          className="w-16 px-1.5 py-0.5 border border-[#b7c3d9]/40 dark:border-[#383e48] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e]"
                        />
                      </div>
                    )}
                  </div>
                </div>
                </CollapsiblePanel>

                <CollapsiblePanel
                  panelId="compartment.foamSymmetrize"
                  title="Symmetrize Foam Cutouts"
                  priority="high"
                  summary="Origin X/Z = 0"
                >
                  <div className="space-y-2 text-xs">
                    <p className="text-[11px] text-[#303e59] dark:text-[#f2f0ec] leading-snug">
                      Mirror rectangular, circular, and hull cutouts across the foam center plane. Axis-straddling rectangles merge symmetrically; array repeats are expanded first.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SYMMETRIZE_DIRECTIONS.map((dir) => (
                        <button
                          key={dir.id}
                          type="button"
                          disabled={foamState.cutouts.length === 0}
                          title={dir.desc}
                          onClick={() => {
                            if (foamState.cutouts.length === 0) return;
                            commitFoamState(symmetrizeFoamCutouts(foamState, dir.id, 0));
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#b7c3d9]/38 dark:border-[#343a44] bg-[#e3e9f5] dark:bg-[#23272e] hover:bg-[#304bb6] hover:text-white text-[#182139] dark:text-white font-mono text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-45"
                        >
                          <FlipHorizontal2 className="w-3 h-3 shrink-0" />
                          <span>{dir.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </CollapsiblePanel>

                <CollapsiblePanel
                  panelId="compartment.foamCutouts"
                  title="Foam Cavity Cutouts"
                  priority="high"
                  summary={`${foamState.cutouts.length} cavities`}
                >
                <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const c: FoamCutout = {
                        id: `rect_${Date.now()}`,
                        kind: 'rect',
                        cx: 0,
                        cz: 0,
                        width: Math.min(48, Number((cavity.innerL * 0.45).toFixed(1))),
                        depth: Math.min(34, Number((cavity.innerW * 0.45).toFixed(1))),
                        cornerRadius: 4,
                        cutDepth: Math.min(foamState.foamHeight, 14),
                        label: `Rect ${foamState.cutouts.length + 1}`,
                      };
                      commitFoamState({ ...foamState, cutouts: [...foamState.cutouts, c] });
                      setSelection({ kind: 'foam-cutout', ids: [c.id] }, true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold text-[#222d49] dark:text-white bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/40 dark:border-[#383e48] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 text-blue-600 dark:text-blue-300" />
                    <span>+ Rect Cutout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const c: FoamCutout = {
                        id: `circ_${Date.now()}`,
                        kind: 'circle',
                        cx: 0,
                        cz: 0,
                        radius: Math.min(18, Number((cavity.innerW * 0.2).toFixed(1))),
                        cutDepth: Math.min(foamState.foamHeight, 16),
                        label: `Circle ${foamState.cutouts.length + 1}`,
                      };
                      commitFoamState({ ...foamState, cutouts: [...foamState.cutouts, c] });
                      setSelection({ kind: 'foam-cutout', ids: [c.id] }, true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold text-[#222d49] dark:text-white bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/40 dark:border-[#383e48] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded cursor-pointer"
                  >
                    <Circle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-300" />
                    <span>+ Circle Cutout</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {foamState.cutouts.map((c) => {
                    const arr = c.arrayRepeat;
                    const totalInst =
                      Math.max(1, arr?.countX ?? 1) * Math.max(1, arr?.countZ ?? 1);
                    const isRepeatOpen = Boolean(openFoamRepeatIds[c.id]) || totalInst > 1;
                    const baseSize = getFoamCutoutBaseSize(c);
                    const updateArray = (patch: Partial<FoamArrayModifier>) => {
                      const fallback: FoamArrayModifier = arr ?? {
                        countX: 1,
                        countZ: 1,
                        offsetX: Number((baseSize.width + 6).toFixed(1)),
                        offsetZ: Number((baseSize.depth + 6).toFixed(1)),
                        offsetScale: 1,
                        centered: false,
                      };
                      const nextArr = { ...fallback, ...patch };
                      onChangeFoamState({
                        ...foamState,
                        cutouts: foamState.cutouts.map((x) =>
                          x.id === c.id ? { ...x, arrayRepeat: nextArr } : x
                        ),
                      });
                    };

                    const isSelectedCutout =
                      selection?.kind === 'foam-cutout' && selection.ids.includes(c.id);
                    const toggleCutoutSelection = (shiftHeld: boolean) => {
                      if (shiftHeld || multiSelectMode) {
                        const prevIds = selection?.kind === 'foam-cutout' ? selection.ids : [];
                        const nextIds = prevIds.includes(c.id)
                          ? prevIds.filter((id) => id !== c.id)
                          : [...prevIds, c.id];
                        setSelection(
                          nextIds.length > 0 ? { kind: 'foam-cutout', ids: nextIds } : null,
                          true
                        );
                      } else {
                        setSelection({ kind: 'foam-cutout', ids: [c.id] }, true);
                      }
                    };
                    return (
                    <div
                      key={c.id}
                      onClick={(e) => toggleCutoutSelection(e.shiftKey)}
                      className={`p-2.5 border rounded space-y-1.5 text-[11px] cursor-pointer transition-colors ${
                        isSelectedCutout
                          ? 'bg-cyan-50/90 dark:bg-cyan-950/70 border-cyan-500 dark:border-cyan-400 ring-1 ring-cyan-400/50 text-[#182139] dark:text-white'
                          : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] hover:border-[#b7c3d9]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <input
                            type="text"
                            value={c.label}
                            placeholder="Name (e.g. product1)"
                            aria-label={`Foam cutout name ${c.id}`}
                            onClick={(e) => e.stopPropagation()}
                            onFocus={armContinuousHistory}
                            onBlur={disarmContinuousHistory}
                            onChange={(e) => {
                              armContinuousHistory();
                              onChangeFoamState({
                                ...foamState,
                                cutouts: foamState.cutouts.map((x) =>
                                  x.id === c.id ? { ...x, label: e.target.value } : x
                                ),
                              });
                            }}
                            className="w-full min-w-0 px-1.5 py-0.5 rounded border border-[#b7c3d9]/35 dark:border-[#343a44] bg-white/75 dark:bg-[#1b2439]/75 focus:bg-white dark:focus:bg-[#262b33] focus:border-indigo-500 outline-none font-semibold text-[#182139] dark:text-white text-[11px]"
                          />
                          {totalInst > 1 && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/65 border border-indigo-200 dark:border-indigo-700/60 text-[10px] font-mono text-indigo-700 dark:text-indigo-200">
                              ×{arr?.countX ?? 1}×{arr?.countZ ?? 1}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (e.shiftKey || multiSelectMode) {
                                toggleCutoutSelection(true);
                              } else {
                                setSelection(
                                  isSelectedCutout && selection?.kind === 'foam-cutout' && selection.ids.length === 1
                                    ? null
                                    : { kind: 'foam-cutout', ids: [c.id] },
                                  true
                                );
                              }
                            }}
                            title="Show 3D Move Gizmo (X/Z position, Y pocket depth)"
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                              isSelectedCutout
                                ? 'bg-cyan-600 border-cyan-700 text-white'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#26324d] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                            }`}
                          >
                            <Move className="w-3 h-3" />
                            <span>Move</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!arr && !openFoamRepeatIds[c.id]) {
                                armContinuousHistory();
                                updateArray({ countX: 2, countZ: 1 });
                                disarmContinuousHistory();
                              }
                              setOpenFoamRepeatIds((prev) => ({ ...prev, [c.id]: !isRepeatOpen }));
                            }}
                            title="Repeat Cutout Array (X / Y(Z) / Instances / Offset Scale)"
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                              isRepeatOpen
                                ? 'bg-indigo-50 dark:bg-indigo-950/65 border-indigo-300 dark:border-indigo-600/65 text-indigo-700 dark:text-indigo-200'
                                : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                            }`}
                          >
                            <Copy className="w-3 h-3" />
                            <span>Repeat</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              commitFoamState({
                                ...foamState,
                                cutouts: foamState.cutouts.filter((x) => x.id !== c.id),
                              });
                              if (isSelectedCutout && selection?.kind === 'foam-cutout') {
                                const remaining = selection.ids.filter((id) => id !== c.id);
                                setSelection(
                                  remaining.length > 0 ? { kind: 'foam-cutout', ids: remaining } : null,
                                  true
                                );
                              }
                            }}
                            className="text-red-600 dark:text-red-300 hover:text-red-800 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {c.kind === 'rect' && (
                        <div className="grid grid-cols-3 gap-1.5">
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">W (mm)</span>
                            <input
                              type="number"
                              min={0.4}
                              step={0.5}
                              value={c.width}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, width: Math.max(0.4, v) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">D (mm)</span>
                            <input
                              type="number"
                              min={0.4}
                              step={0.5}
                              value={c.depth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, depth: Math.max(0.4, v) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Depth</span>
                            <input
                              type="number"
                              min={0.2}
                              step={0.5}
                              max={foamState.foamHeight}
                              value={c.cutDepth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? {
                                          ...x,
                                          cutDepth: Math.max(
                                            0.2,
                                            Math.min(foamState.foamHeight, v)
                                          ),
                                        }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Center X</span>
                            <input
                              type="number"
                              value={c.cx}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, cx: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Center Z</span>
                            <input
                              type="number"
                              value={c.cz}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, cz: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Fillet R</span>
                            <input
                              type="number"
                              min={0}
                              value={c.cornerRadius}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, cornerRadius: Math.max(0, parseFloat(e.target.value) || 0) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                        </div>
                      )}
                      {c.kind === 'circle' && (
                        <div className="grid grid-cols-4 gap-1.5">
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">X</span>
                            <input
                              type="number"
                              value={c.cx}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'circle'
                                      ? { ...x, cx: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Z</span>
                            <input
                              type="number"
                              value={c.cz}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'circle'
                                      ? { ...x, cz: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Ø mm</span>
                            <input
                              type="number"
                              min={0.4}
                              step={0.5}
                              value={Number((c.radius * 2).toFixed(1))}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'circle'
                                      ? { ...x, radius: Math.max(0.2, v / 2) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Depth</span>
                            <input
                              type="number"
                              min={0.2}
                              step={0.5}
                              max={foamState.foamHeight}
                              value={c.cutDepth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'circle'
                                      ? {
                                          ...x,
                                          cutDepth: Math.max(
                                            0.2,
                                            Math.min(foamState.foamHeight, v)
                                          ),
                                        }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                            />
                          </label>
                        </div>
                      )}
                      {c.kind === 'sdf' && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#46546e] dark:text-[#e0e7f4]">
                              {c.contours.length} contour(s) · +{c.toleranceMm.toFixed(1)}mm tol
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                commitFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'sdf'
                                      ? { ...x, cutDepth: foamState.foamHeight }
                                      : x
                                  ),
                                });
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                Math.abs(c.cutDepth - foamState.foamHeight) < 0.2
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/40 dark:border-[#383e48] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                              }`}
                            >
                              Thru ({foamState.foamHeight.toFixed(0)}mm)
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2] shrink-0">Depth</span>
                            <input
                              type="range"
                              min={0.2}
                              max={foamState.foamHeight}
                              step={0.2}
                              value={Math.min(foamState.foamHeight, c.cutDepth)}
                              onPointerDown={armContinuousHistory}
                              onPointerUp={disarmContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                const nextD = Math.max(
                                  0.2,
                                  Math.min(foamState.foamHeight, v)
                                );
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'sdf'
                                      ? { ...x, cutDepth: nextD }
                                      : x
                                  ),
                                });
                              }}
                              className="flex-1 accent-blue-600 cursor-pointer"
                            />
                            <input
                              type="number"
                              min={0.2}
                              max={foamState.foamHeight}
                              step={0.5}
                              value={c.cutDepth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'sdf'
                                      ? {
                                          ...x,
                                          cutDepth: Math.max(
                                            0.2,
                                            Math.min(foamState.foamHeight, v)
                                          ),
                                        }
                                      : x
                                  ),
                                });
                              }}
                              className="w-14 px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                            />
                          </div>
                        </div>
                      )}

                      {/* Foam Cutout Array Repeat Controls */}
                      {isRepeatOpen && (
                        <div className="mt-1.5 pt-1.5 border-t border-indigo-100 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/45 rounded p-2 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-200">
                              Array Repeat ({totalInst} inst.)
                            </span>
                            <div className="flex items-center gap-2">
                              <label className="inline-flex items-center gap-1 text-[10px] text-[#46546e] dark:text-[#e0e7f4] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(arr?.centered)}
                                  onChange={(e) => {
                                    armContinuousHistory();
                                    updateArray({ centered: e.target.checked });
                                    disarmContinuousHistory();
                                  }}
                                  className="rounded border-[#b7c3d9]/40 dark:border-[#383e48] text-indigo-600 dark:text-indigo-300"
                                />
                                <span>Center</span>
                              </label>
                              {totalInst > 1 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      commitFoamState(bakeFoamCutoutArray(foamState, c.id))
                                    }
                                    title="Split repeated array into standalone editable cutouts"
                                    className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#e3e9f5] dark:bg-[#23272e] border border-indigo-200 dark:border-indigo-700/60 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/65 rounded cursor-pointer"
                                  >
                                    Separate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      commitFoamState({
                                        ...foamState,
                                        cutouts: foamState.cutouts.map((x) => {
                                          if (x.id !== c.id) return x;
                                          const copy = { ...x };
                                          delete copy.arrayRepeat;
                                          return copy;
                                        }),
                                      });
                                      setOpenFoamRepeatIds((prev) => ({ ...prev, [c.id]: false }));
                                    }}
                                    title="Clear array repeat back to 1×1"
                                    className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] text-[#46546e] dark:text-[#e0e7f4] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44] rounded cursor-pointer"
                                  >
                                    Reset
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <label>
                              <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Repeat X (Count)</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arr?.countX ?? 1}
                                onFocus={armContinuousHistory}
                                onBlur={disarmContinuousHistory}
                                onChange={(e) => {
                                  armContinuousHistory();
                                  updateArray({
                                    countX: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                                  });
                                }}
                                className="w-full px-1.5 py-0.5 border border-indigo-200 dark:border-indigo-700/60 rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                              />
                            </label>
                            <label>
                              <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Offset X (mm)</span>
                              <input
                                type="number"
                                step={1}
                                value={arr?.offsetX ?? Number((baseSize.width + 6).toFixed(1))}
                                onFocus={armContinuousHistory}
                                onBlur={disarmContinuousHistory}
                                onChange={(e) => {
                                  armContinuousHistory();
                                  updateArray({ offsetX: parseFloat(e.target.value) || 0 });
                                }}
                                className="w-full px-1.5 py-0.5 border border-indigo-200 dark:border-indigo-700/60 rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                              />
                            </label>
                            <label>
                              <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Repeat Y/Z (Count)</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arr?.countZ ?? 1}
                                onFocus={armContinuousHistory}
                                onBlur={disarmContinuousHistory}
                                onChange={(e) => {
                                  armContinuousHistory();
                                  updateArray({
                                    countZ: Math.max(1, Math.min(24, Math.round(parseFloat(e.target.value) || 1))),
                                  });
                                }}
                                className="w-full px-1.5 py-0.5 border border-indigo-200 dark:border-indigo-700/60 rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                              />
                            </label>
                            <label>
                              <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Offset Y/Z (mm)</span>
                              <input
                                type="number"
                                step={1}
                                value={arr?.offsetZ ?? Number((baseSize.depth + 6).toFixed(1))}
                                onFocus={armContinuousHistory}
                                onBlur={disarmContinuousHistory}
                                onChange={(e) => {
                                  armContinuousHistory();
                                  updateArray({ offsetZ: parseFloat(e.target.value) || 0 });
                                }}
                                className="w-full px-1.5 py-0.5 border border-indigo-200 dark:border-indigo-700/60 rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e]"
                              />
                            </label>
                          </div>
                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4] shrink-0">Offset Scale</span>
                            <input
                              type="range"
                              min={0.25}
                              max={3}
                              step={0.05}
                              value={arr?.offsetScale ?? 1}
                              onPointerDown={armContinuousHistory}
                              onPointerUp={disarmContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                updateArray({ offsetScale: parseFloat(e.target.value) || 1 });
                              }}
                              className="flex-1 accent-indigo-600 cursor-pointer"
                            />
                            <input
                              type="number"
                              min={0.1}
                              max={5}
                              step={0.05}
                              value={arr?.offsetScale ?? 1}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                updateArray({
                                  offsetScale: Math.max(0.05, parseFloat(e.target.value) || 1),
                                });
                              }}
                              className="w-12 px-1 py-0.5 border border-indigo-200 dark:border-indigo-700/60 rounded font-mono bg-[#e3e9f5] dark:bg-[#23272e] text-right"
                            />
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">×</span>
                          </div>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
                </div>
                </CollapsiblePanel>
              </>
            )}

            {/* Imported Reference Product Meshes */}
            {importedMeshes.length > 0 && (
              <CollapsiblePanel
                panelId="compartment.refMeshes"
                title="Reference Product Meshes"
                priority="high"
                autoReveal={true}
                summary={`${importedMeshes.length}`}
                headerActions={
                  selectedImported ? (
                    <div className="inline-flex border border-[#b7c3d9]/38 dark:border-[#343a44] rounded-md overflow-hidden text-[10px]">
                      <button
                        type="button"
                        onClick={() => setGizmoMode('translate')}
                        className={`px-1.5 py-0.5 cursor-pointer ${
                          gizmoMode === 'translate' ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white' : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                        }`}
                      >
                        Move
                      </button>
                      <button
                        type="button"
                        onClick={() => setGizmoMode('rotate')}
                        className={`px-1.5 py-0.5 cursor-pointer border-x border-[#b7c3d9]/38 dark:border-[#343a44] ${
                          gizmoMode === 'rotate' ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white' : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                        }`}
                      >
                        Rot
                      </button>
                      <button
                        type="button"
                        onClick={() => setGizmoMode('scale')}
                        className={`px-1.5 py-0.5 cursor-pointer ${
                          gizmoMode === 'scale' ? 'bg-[#304bb6] dark:bg-[#344ec0] text-white' : 'bg-[#e3e9f5] dark:bg-[#23272e] text-[#303e59] dark:text-[#f2f0ec]'
                        }`}
                      >
                        Scale
                      </button>
                    </div>
                  ) : undefined
                }
              >
              <div className="space-y-2">

                {importedMeshes.map((m) => (
                  <div key={m.id} className="p-2 bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/38 dark:border-[#343a44] rounded space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelection({ kind: 'mesh', id: m.id }, true)}
                        className={`font-semibold truncate text-left cursor-pointer ${
                          selection?.kind === 'mesh' && selection.id === m.id
                            ? 'text-indigo-700 dark:text-indigo-200 underline'
                            : 'text-[#222d49] dark:text-white'
                        }`}
                      >
                        {m.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImportedMesh(m.id)}
                        className="text-red-600 dark:text-red-300 hover:text-red-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <label>
                        <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Scale</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0.001}
                          value={m.scale}
                          onFocus={armContinuousHistory}
                          onBlur={disarmContinuousHistory}
                          onChange={(e) =>
                            updateImportedMeshTransform(
                              m.id,
                              { scale: Math.max(0.001, parseFloat(e.target.value) || 1) },
                              { continuous: true }
                            )
                          }
                          className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Rot X°</span>
                        <input
                          type="number"
                          step={15}
                          value={m.rotationDeg[0]}
                          onFocus={armContinuousHistory}
                          onBlur={disarmContinuousHistory}
                          onChange={(e) =>
                            updateImportedMeshTransform(
                              m.id,
                              {
                                rotationDeg: [
                                  parseFloat(e.target.value) || 0,
                                  m.rotationDeg[1],
                                  m.rotationDeg[2],
                                ],
                              },
                              { continuous: true }
                            )
                          }
                          className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">Rot Y°</span>
                        <input
                          type="number"
                          step={15}
                          value={m.rotationDeg[1]}
                          onFocus={armContinuousHistory}
                          onBlur={disarmContinuousHistory}
                          onChange={(e) =>
                            updateImportedMeshTransform(
                              m.id,
                              {
                                rotationDeg: [
                                  m.rotationDeg[0],
                                  parseFloat(e.target.value) || 0,
                                  m.rotationDeg[2],
                                ],
                              },
                              { continuous: true }
                            )
                          }
                          className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono"
                        />
                      </label>
                    </div>
                    {mode === 'paper' ? (
                      <div className="pt-1.5 border-t border-slate-100 dark:border-[#303d56] space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5 items-center">
                          <select
                            value={meshBoolMode}
                            onChange={(e) =>
                              setMeshBoolMode(e.target.value as 'slice' | 'silhouette')
                            }
                            className="px-1.5 py-1 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded text-[11px] bg-[#e3e9f5] dark:bg-[#23272e]"
                          >
                            <option value="slice">Exact Plane Cut</option>
                            <option value="silhouette">Full Silhouette</option>
                          </select>
                          <label className="flex items-center gap-1">
                            <span className="text-[10px] text-[#53627b] dark:text-[#c4cee2]">+Tol</span>
                            <input
                              type="number"
                              min={0}
                              max={5}
                              step={0.1}
                              value={meshBoolTolMm}
                              onChange={(e) =>
                                setMeshBoolTolMm(Math.max(0, parseFloat(e.target.value) || 0))
                              }
                              className="w-full px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono text-[11px]"
                            />
                          </label>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => seatMeshThroughPlane(m.id, activeSlicePlaneY)}
                            className="px-2 py-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/65 hover:bg-indigo-100 dark:hover:bg-indigo-900/65 border border-indigo-200 dark:border-indigo-700/60 rounded cursor-pointer whitespace-nowrap"
                          >
                            Seat @ Y
                          </button>
                          <button
                            type="button"
                            disabled={isConfirmed}
                            onClick={() => runPaperMeshBooleanCut(m.id)}
                            className="flex-1 py-1.5 px-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 rounded cursor-pointer"
                          >
                            Cut Plane with Mesh
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-1.5 border-t border-slate-100 dark:border-[#303d56] space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] text-[#46546e] dark:text-[#e0e7f4]">Cut Depth</span>
                          <div className="flex items-center gap-1">
                            <select
                              value={foamSdfDepthMode}
                              onChange={(e) =>
                                setFoamSdfDepthMode(e.target.value as 'auto' | 'custom')
                              }
                              className="px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded text-[10px] bg-[#e3e9f5] dark:bg-[#23272e]"
                            >
                              <option value="auto">Auto (Mesh Y)</option>
                              <option value="custom">Custom (mm)</option>
                            </select>
                            {foamSdfDepthMode === 'custom' && (
                              <input
                                type="number"
                                min={0.2}
                                max={foamState.foamHeight}
                                step={0.5}
                                value={Math.min(foamState.foamHeight, foamSdfCutDepthMm)}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  setFoamSdfCutDepthMm(
                                    Math.max(0.2, Math.min(foamState.foamHeight, v))
                                  );
                                }}
                                className="w-14 px-1.5 py-0.5 border border-[#b7c3d9]/38 dark:border-[#343a44] rounded font-mono text-[11px] bg-[#e3e9f5] dark:bg-[#23272e]"
                              />
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runSdfBooleanOnMesh(m.id)}
                          className="w-full py-1.5 px-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded cursor-pointer"
                        >
                          Run Convex Hull Cutout
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              </CollapsiblePanel>
            )}

            {onChangeSubContainers && onChangePaperTrays && (
              <InsertAddonsPanels
                params={params}
                deckY={paperMesh.deckHeight}
                rectCutouts={paperMesh.rectCutouts ?? []}
                subContainers={subContainers}
                onChangeSubContainers={onChangeSubContainers}
                paperTrays={paperTrays}
                onChangePaperTrays={onChangePaperTrays}
                selectedSubContainerId={selection?.kind === 'subcontainer' ? selection.id : null}
                onSelectSubContainer={(id) =>
                  setSelection(id ? { kind: 'subcontainer', id } : null, true)
                }
                gizmoMode={gizmoMode}
                onChangeGizmoMode={setGizmoMode}
                onCutMatchingTrayHoles={(tray) => {
                  const clr = Math.max(0, tray.clearanceMm ?? 0.2);
                  const w = Math.max(4, Number((tray.innerWidth + clr * 2).toFixed(2)));
                  const d = Math.max(4, Number((tray.innerDepth + clr * 2).toFixed(2)));
                  const withHole = addPaperRectCutout(
                    paperMesh,
                    tray.cx,
                    tray.cz,
                    w,
                    d,
                    1.5,
                    `${tray.name} Hole`
                  );
                  const newList = withHole.rectCutouts ?? [];
                  const created = newList[newList.length - 1];
                  if (!created) return;
                  const finalMesh = tray.arrayRepeat
                    ? updatePaperRectCutout(withHole, created.id, {
                        arrayRepeat: { ...tray.arrayRepeat },
                      })
                    : withHole;
                  commitPaperMesh(finalMesh);
                  onChangePaperTrays(
                    paperTrays.map((t) =>
                      t.id === tray.id
                        ? { ...t, sourceRectCutoutId: created.id, syncWithCutoutArray: true }
                        : t
                    )
                  );
                  setHoverInfoSafe(
                    `Cut matching ${tray.arrayRepeat?.countX ?? 1}×${tray.arrayRepeat?.countZ ?? 1} rectangular holes in deck for ${tray.name}`
                  );
                }}
                onPushHistory={() => onPushHistory()}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Expanded Real-Time Dieline Inspector Modal */}
      {dielineInspectOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setDielineInspectOpen(false)}
        >
          <div
            className="w-full max-w-6xl h-[86vh] sage-hud-surface border border-[#b7c3d9] dark:border-[#3d4450] rounded-lg shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 py-2.5 bg-[#c7d2e8] dark:bg-[#313742] border-b border-[#b7c3d9]/40 dark:border-[#383e48] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-[#182139] dark:text-white">
                  {mode === 'paper'
                    ? dielinePreviewScope === 'all' && paperBodies.length > 1
                      ? `Separated Dielines (${paperBodies.length})`
                      : 'Real-Time Unfolded Dieline Inspector'
                    : '1:1 Foam Technical Drawing Inspector'}
                </span>
                <span className="font-mono text-[11px] text-[#46546e] dark:text-[#e0e7f4] tabular-nums">
                  {fmtUnit(activeDieline.bounds.width)} × {fmtUnit(activeDieline.bounds.height)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mode === 'paper' && paperBodies.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDielinePreviewScope('active')}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                        dielinePreviewScope === 'active'
                          ? 'bg-slate-900 border-slate-900 dark:border-white text-white'
                          : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                      }`}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      onClick={() => setDielinePreviewScope('all')}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                        dielinePreviewScope === 'all'
                          ? 'bg-blue-600 border-blue-700 text-white'
                          : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/38 dark:border-[#343a44] text-[#303e59] dark:text-[#f2f0ec] hover:bg-[#cbd5e8] dark:hover:bg-[#343a44]'
                      }`}
                    >
                      All ({paperBodies.length})
                    </button>
                  </div>
                )}
                <div className="hidden md:flex items-center gap-2.5 text-[10px] font-mono text-[#303e59] dark:text-[#f2f0ec] px-2 py-0.5 rounded bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/30 dark:border-[#34425d]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-0.5 bg-[#f87171]" /> CUT
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-0.5 bg-[#60a5fa]" /> CREASE
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-0.5 bg-[#22d3ee]" /> V-GROOVE
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-0.5 bg-[#a78bfa]" /> FOLD
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDielineInspectOpen(false)}
                  title="Close expanded inspector"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#e3e9f5] dark:bg-[#23272e] hover:bg-[#cfc4ad] dark:hover:bg-[#3e4654] text-[#182139] dark:text-white text-xs font-semibold cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 bg-[#1c2621] p-2">
              <LiveDielineSvgPreview dieline={activeDieline} expanded />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LoopCutExactForm({
  axis,
  min,
  max,
  cutCount,
  cutMode,
  offsetMm,
  onApply,
}: {
  axis: LoopCutAxis;
  min: number;
  max: number;
  cutCount: number;
  cutMode: 'span' | 'offset';
  offsetMm: number;
  onApply: (coords: number[]) => void;
}) {
  const [coord, setCoord] = useState(0);
  const computeCoords = () => {
    const n = Math.max(1, Math.min(24, Math.round(cutCount || 1)));
    if (n === 1) return [coord];
    if (cutMode === 'offset') {
      return Array.from({ length: n }, (_, k) => Number((coord + k * offsetMm).toFixed(2)));
    }
    const span = max - min;
    return Array.from({ length: n }, (_, k) =>
      Number((min + ((k + 1) / (n + 1)) * span).toFixed(2))
    );
  };

  return (
    <div className="p-2 rounded border border-[#b7c3d9]/45 dark:border-[#3a6066] bg-[#e9eef9]/90 dark:bg-[#1e2629] space-y-1.5 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-[#182139] dark:text-white">
          Exact Loop Cut ({axis.toUpperCase()} axis)
        </span>
        <span className="font-mono text-[11px] text-[#53627b] dark:text-[#c4cee2]">
          [{min.toFixed(0)} .. {max.toFixed(0)}] mm
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          step={1}
          disabled={cutCount > 1 && cutMode === 'span'}
          value={coord}
          onChange={(e) => setCoord(parseFloat(e.target.value) || 0)}
          title={
            cutCount > 1 && cutMode === 'span'
              ? 'Span mode divides full width evenly'
              : 'Start coordinate in mm'
          }
          className="flex-1 px-2 py-1 border border-[#b7c3d9]/40 dark:border-[#383d46] rounded font-mono text-xs bg-[#e3e9f5] dark:bg-[#23272e] text-[#182139] dark:text-white disabled:bg-[#c7d2e8] dark:disabled:bg-[#191d22] disabled:text-[#53627b] dark:disabled:text-[#a8aeb8]"
        />
        <button
          type="button"
          onClick={() => onApply(computeCoords())}
          className="px-3 py-1 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded cursor-pointer"
        >
          {cutCount > 1 ? `Apply ${cutCount} Cuts` : 'Apply Cut'}
        </button>
      </div>
    </div>
  );
}

function LiveDielineSvgPreview({
  dieline,
  expanded = false,
}: {
  dieline: GeneratedDieline;
  expanded?: boolean;
}) {
  const { minX, minY, width, height } = dieline.sheetBounds;
  const baseW = Math.max(20, width);
  const baseH = Math.max(20, height);
  const pad = Math.max(baseW, baseH) * 0.04;
  const fullMinX = minX - pad;
  const fullMinY = minY - pad;
  const fullW = baseW + pad * 2;
  const fullH = baseH + pad * 2;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewState, setViewState] = useState<{ zoom: number; cx: number; cy: number }>({
    zoom: 1,
    cx: fullMinX + fullW * 0.5,
    cy: fullMinY + fullH * 0.5,
  });
  const [isPanning, setIsPanning] = useState(false);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    startCx: number;
    startCy: number;
  } | null>(null);

  const resetView = useCallback(() => {
    setViewState({
      zoom: 1,
      cx: fullMinX + fullW * 0.5,
      cy: fullMinY + fullH * 0.5,
    });
  }, [fullMinX, fullMinY, fullW, fullH]);

  // Keep center aligned on sheet bounds reset when zoom === 1 and bounds shift significantly
  const boundsSig = `${fullMinX.toFixed(1)}_${fullMinY.toFixed(1)}_${fullW.toFixed(1)}_${fullH.toFixed(1)}`;
  const prevBoundsSigRef = useRef(boundsSig);
  useEffect(() => {
    if (prevBoundsSigRef.current !== boundsSig) {
      prevBoundsSigRef.current = boundsSig;
      setViewState((prev) =>
        prev.zoom <= 1.02
          ? {
              zoom: 1,
              cx: fullMinX + fullW * 0.5,
              cy: fullMinY + fullH * 0.5,
            }
          : prev
      );
    }
  }, [boundsSig, fullMinX, fullMinY, fullW, fullH]);

  const vw = fullW / viewState.zoom;
  const vh = fullH / viewState.zoom;
  const vx = viewState.cx - vw * 0.5;
  const vy = viewState.cy - vh * 0.5;
  const vb = `${vx.toFixed(3)} ${vy.toFixed(3)} ${vw.toFixed(3)} ${vh.toFixed(3)}`;

  const viewStateRef = useRef(viewState);
  viewStateRef.current = viewState;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const cur = viewStateRef.current;
      const curVw = fullW / cur.zoom;
      const curVh = fullH / cur.zoom;
      // PreserveAspectRatio xMidYMid meet mapping
      const scale = Math.min(rect.width / curVw, rect.height / curVh);
      const renderedW = curVw * scale;
      const renderedH = curVh * scale;
      const offX = (rect.width - renderedW) * 0.5;
      const offY = (rect.height - renderedH) * 0.5;
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - offX) / Math.max(1, renderedW)));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top - offY) / Math.max(1, renderedH)));

      const curVx = cur.cx - curVw * 0.5;
      const curVy = cur.cy - curVh * 0.5;
      const worldX = curVx + nx * curVw;
      const worldY = curVy + ny * curVh;

      const factor = e.deltaY < 0 ? 1.22 : 1 / 1.22;
      const nextZoom = Math.max(0.6, Math.min(32, cur.zoom * factor));
      const nextVw = fullW / nextZoom;
      const nextVh = fullH / nextZoom;
      const nextVx = worldX - nx * nextVw;
      const nextVy = worldY - ny * nextVh;
      setViewState({
        zoom: nextZoom,
        cx: nextVx + nextVw * 0.5,
        cy: nextVy + nextVh * 0.5,
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [fullW, fullH]);

  const baseStroke = Math.max(0.32, Math.min(1.1, Math.max(width, height) * 0.0045));
  const stroke = baseStroke / Math.pow(Math.max(0.6, viewState.zoom), 0.85);

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        if (e.button !== 0 && e.button !== 1) return;
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        panDragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          startCx: viewState.cx,
          startCy: viewState.cy,
        };
        setIsPanning(true);
      }}
      onPointerMove={(e) => {
        const drag = panDragRef.current;
        const el = containerRef.current;
        if (!drag || !el) return;
        const rect = el.getBoundingClientRect();
        const curVw = fullW / viewStateRef.current.zoom;
        const curVh = fullH / viewStateRef.current.zoom;
        const scale = Math.min(rect.width / curVw, rect.height / curVh);
        if (scale <= 1e-6) return;
        const dxMm = (e.clientX - drag.startX) / scale;
        const dyMm = (e.clientY - drag.startY) / scale;
        setViewState((prev) => ({
          ...prev,
          cx: drag.startCx - dxMm,
          cy: drag.startCy - dyMm,
        }));
      }}
      onPointerUp={(e) => {
        if (!panDragRef.current) return;
        panDragRef.current = null;
        setIsPanning(false);
        (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      }}
      onPointerCancel={() => {
        panDragRef.current = null;
        setIsPanning(false);
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        resetView();
      }}
      title="Scroll to zoom · Drag to pan · Double-click to reset view"
      className={`relative w-full h-full select-none overflow-hidden ${
        expanded ? 'p-3' : 'p-1.5'
      } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
    >
      <svg
        viewBox={vb}
        className="w-full h-full block"
        role="img"
        aria-label="Live compartment dieline preview"
      >
        {dieline.entities.map((e, idx) => {
          if (e.kind === 'line') {
            const isCut = e.layer === 'CUT';
            const isVGroove = e.layer === 'V_GROOVE';
            const isFold = e.layer === 'FOLD';
            return (
              <line
                key={idx}
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                stroke={isCut ? '#f87171' : isVGroove ? '#22d3ee' : isFold ? '#a78bfa' : '#60a5fa'}
                strokeWidth={stroke}
                strokeDasharray={
                  isCut
                    ? undefined
                    : isVGroove
                      ? `${stroke * 4} ${stroke * 1.4} ${stroke} ${stroke * 1.4}`
                      : isFold
                        ? `${stroke * 2.2} ${stroke * 1.7}`
                        : `${stroke * 3} ${stroke * 2}`
                }
              />
            );
          }
          if (e.kind === 'circle') {
            return (
              <circle
                key={idx}
                cx={e.cx}
                cy={e.cy}
                r={e.r}
                fill="none"
                stroke="#f87171"
                strokeWidth={stroke}
              />
            );
          }
          if (e.kind === 'text') {
            return (
              <text
                key={idx}
                x={e.x}
                y={e.y}
                fontSize={Math.max(1.2, e.size / Math.pow(Math.max(1, viewState.zoom), 0.35))}
                textAnchor="middle"
                fill="#64748b"
                fontFamily="monospace"
              >
                {e.text}
              </text>
            );
          }
          return null;
        })}
      </svg>

      {/* Mini Zoom / Pan / Fit Controls Overlay */}
      <div className="absolute bottom-1.5 right-1.5 flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#101814]/85 border border-[#b7c3d9]/45 dark:border-[#3a404a] text-[#d7ead1] shadow-sm">
        <button
          type="button"
          onClick={() =>
            setViewState((prev) => ({ ...prev, zoom: Math.max(0.6, prev.zoom / 1.35) }))
          }
          title="Zoom out dieline"
          className="p-0.5 rounded hover:bg-[#304bb6]/60 cursor-pointer"
        >
          <ZoomOut className="w-3 h-3" />
        </button>
        <span className="font-mono text-[9px] px-1 tabular-nums min-w-[32px] text-center">
          {Math.round(viewState.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            setViewState((prev) => ({ ...prev, zoom: Math.min(32, prev.zoom * 1.35) }))
          }
          title="Zoom in dieline"
          className="p-0.5 rounded hover:bg-[#304bb6]/60 cursor-pointer"
        >
          <ZoomIn className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={resetView}
          title="Fit dieline to view"
          className="px-1 py-0.5 text-[9px] font-semibold rounded hover:bg-[#304bb6]/60 cursor-pointer"
        >
          Fit
        </button>
      </div>
    </div>
  );
}
