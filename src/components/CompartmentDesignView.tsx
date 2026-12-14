import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import {
  AlertTriangle,
  Box as BoxIcon,
  CheckCircle2,
  Circle,
  Download,
  Layers,
  Lock,
  MousePointer,
  Move,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Square,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  BoxParams,
  CompartmentHistorySnapshot,
  CompartmentMeshState,
  CompartmentMode,
  CompartmentTool,
  CompartmentUnfoldResult,
  FoamCutout,
  FoamDesignState,
  GeneratedDieline,
  ImportedMeshMeta,
  MeshPolygonCutout,
} from '../types/dieline';
import {
  addCircleCutout,
  applyLoopCut,
  cloneCompartmentState,
  computeFaceBasis3D,
  createInitialCompartmentMesh,
  deleteEdgesBatch,
  deleteFacesBatch,
  extrudeEdgesBatch,
  extrudeFacesBatch,
  getActualDeckY,
  getCavityInteriorBounds,
  getFaceCutoutsInLocal2D,
  getSelectionCentroid,
  getSelectionVertexIds,
  getSmallestEnclosingLoopIndex2D,
  moveSelectionVertices,
  removeCircleCutout,
  removeMeshPolygonCutout,
  setCompartmentConfirmed,
  setDeckElevation,
  toggleCutEdge,
  toggleCutEdgesBatch,
  updateCircleCutout,
  upsertMeshPolygonCutout,
} from '../engine/compartmentMeshEngine';
import {
  buildCircleContour,
  buildRoundedRectContour,
  extractExactPlaneIntersectionContours,
  extractMeshSdfCutouts,
  extractSdfContoursFromTriangles,
} from '../engine/foamBooleanEngine';

interface CompartmentDesignViewProps {
  params: BoxParams;
  mode: CompartmentMode;
  onChangeMode: (mode: CompartmentMode) => void;
  paperMesh: CompartmentMeshState;
  onChangePaperMesh: (next: CompartmentMeshState) => void;
  foamState: FoamDesignState;
  onChangeFoamState: (next: FoamDesignState) => void;
  importedMeshes: ImportedMeshMeta[];
  onChangeImportedMeshes: (next: ImportedMeshMeta[]) => void;
  importedMeshObjectsRef: React.MutableRefObject<Map<string, THREE.Group>>;
  canUndo: boolean;
  canRedo: boolean;
  onPushHistory: (baseSnapshot?: CompartmentHistorySnapshot) => void;
  onUndo: () => void;
  onRedo: () => void;
  unfoldResult: CompartmentUnfoldResult;
  foamDieline: GeneratedDieline;
  onExportCompartment: () => void;
}

type Selection =
  | { kind: 'face'; ids: string[] }
  | { kind: 'edge'; ids: string[] }
  | { kind: 'circle'; id: string }
  | { kind: 'mesh'; id: string }
  | null;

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

const PAPER_TOOLS: Array<{
  id: CompartmentTool;
  label: string;
  shortHint: string;
}> = [
  { id: 'select', label: 'Select', shortHint: 'Click face/edge/hole (Shift+Click for multi-select), right-click for menu' },
  { id: 'loop-cut', label: 'Loop Cut (Auto)', shortHint: 'Hover edge to preview complementary cut, left-click confirms' },
  { id: 'move', label: 'Move 3D', shortHint: 'Select one or more faces/edges (Shift+Click) & drag gizmo' },
  { id: 'extrude-face', label: 'Extrude Face', shortHint: 'Select one or more faces (Shift+Click) to push/pull unified pocket' },
  { id: 'extrude-edge', label: 'Extrude Edge', shortHint: 'Select one or more edges (Shift+Click) to pull skirt/flange' },
  { id: 'cut-edge', label: 'Cut Here', shortHint: 'Click interior edge to toggle CUT seam (or multi-select & batch)' },
  { id: 'circle-cut', label: 'Circle Cut', shortHint: 'Click deck to place movable circular cutout' },
];

export function CompartmentDesignView({
  params,
  mode,
  onChangeMode,
  paperMesh,
  onChangePaperMesh,
  foamState,
  onChangeFoamState,
  importedMeshes,
  onChangeImportedMeshes,
  importedMeshObjectsRef,
  canUndo,
  canRedo,
  onPushHistory,
  onUndo,
  onRedo,
  unfoldResult,
  foamDieline,
  onExportCompartment,
}: CompartmentDesignViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<CompartmentTool>('select');
  const [selection, setSelection] = useState<Selection>(null);
  const [snapMm, setSnapMm] = useState<number>(1);
  const [extrudeDepthMm, setExtrudeDepthMm] = useState<number>(-14);
  const [extrudeOpenBottom, setExtrudeOpenBottom] = useState<boolean>(false);
  const [edgeExtrudeDelta, setEdgeExtrudeDelta] = useState<{ x: number; y: number; z: number }>({
    x: 0,
    y: -paperMesh.deckHeight,
    z: 0,
  });
  const [circleDiameterMm, setCircleDiameterMm] = useState<number>(28);
  const [hoverInfo, setHoverInfo] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate'>('translate');
  const [showCavityGhost, setShowCavityGhost] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<'perspective' | 'orthographic'>('perspective');
  const [loopAxisOverride, setLoopAxisOverride] = useState<'auto' | 'x' | 'z'>('auto');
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

  const isConfirmed = Boolean(paperMesh.isConfirmed);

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
  const selectionRef = useRef(selection);
  const paperMeshRef = useRef(paperMesh);
  const foamStateRef = useRef(foamState);
  const snapMmRef = useRef(snapMm);
  const circleDiameterRef = useRef(circleDiameterMm);
  const cavityRef = useRef(cavity);
  const gizmoModeRef = useRef(gizmoMode);
  const loopAxisOverrideRef = useRef(loopAxisOverride);
  const cameraModeRef = useRef(cameraMode);
  const multiSelectModeRef = useRef(multiSelectMode);
  const lockRefMeshesRef = useRef(lockRefMeshes);
  const didTransformDragRef = useRef(false);
  const lastLoopPreviewRef = useRef<{ axis: 'x' | 'z'; coord: number; edgeId?: string } | null>(null);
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

  toolRef.current = tool;
  modeRef.current = mode;
  selectionRef.current = selection;
  paperMeshRef.current = paperMesh;
  foamStateRef.current = foamState;
  snapMmRef.current = snapMm;
  circleDiameterRef.current = circleDiameterMm;
  cavityRef.current = cavity;
  gizmoModeRef.current = gizmoMode;
  loopAxisOverrideRef.current = loopAxisOverride;
  cameraModeRef.current = cameraMode;
  multiSelectModeRef.current = multiSelectMode;
  lockRefMeshesRef.current = lockRefMeshes;

  const importedMeshesRef = useRef(importedMeshes);
  importedMeshesRef.current = importedMeshes;
  const onChangeImportedMeshesRef = useRef(onChangeImportedMeshes);
  onChangeImportedMeshesRef.current = onChangeImportedMeshes;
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
    orbit: OrbitControls;
    transform: TransformControls;
    isSoftwareGl: boolean;
    boxGroup: THREE.Group;
    paperGroup: THREE.Group;
    foamGroup: THREE.Group;
    importedGroup: THREE.Group;
    previewGroup: THREE.Group;
    slicePreviewGroup: THREE.Group;
    movePivot: THREE.Object3D;
    circlePivot: THREE.Object3D;
    loadedMeshes: Map<string, LoadedMeshRecord>;
    paperMaterials: {
      faceDefault: THREE.MeshStandardMaterial;
      faceSelected: THREE.MeshStandardMaterial;
      edgeCut: THREE.LineBasicMaterial;
      edgeCrease: THREE.LineDashedMaterial;
      edgeUncutLoop: THREE.LineBasicMaterial;
      edgeSelected: THREE.LineBasicMaterial;
      circleDefault: THREE.MeshBasicMaterial;
      circleSelected: THREE.MeshBasicMaterial;
    };
    requestRender: () => void;
    invalidateShadows: () => void;
    disposeGroup: (g: THREE.Group) => void;
  } | null>(null);

  const commitPaperMeshRef = useRef(commitPaperMesh);
  commitPaperMeshRef.current = commitPaperMesh;
  const onChangePaperMeshRef = useRef(onChangePaperMesh);
  onChangePaperMeshRef.current = onChangePaperMesh;

  // Keep movePivot, circlePivot & mesh snapshots synced during TransformControls dragging
  const moveStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    vertexIds: string[];
    startPos: THREE.Vector3;
  } | null>(null);
  const circleStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    circleId: string;
  } | null>(null);
  const meshStartSnapshotRef = useRef<{
    baseSnapshot: CompartmentHistorySnapshot;
    meshId: string;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && !inInput) {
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

      if (!inInput && (e.key === 'Delete' || e.key === 'Backspace')) {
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
      }

      if (e.key === 'Escape') {
        setContextMenu((prev) => {
          if (prev) return null;
          setSelection(null);
          return null;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /* ======================================================================== */
  /* Initialize Three.js Scene Once                                           */
  /* ======================================================================== */
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;
    const aspect = width / height;

    const perspCamera = new THREE.PerspectiveCamera(42, aspect, 0.5, 4000);
    const camSpan = Math.max(cavityRef.current.cavityL, cavityRef.current.cavityW, 140);
    perspCamera.position.set(camSpan * 0.95, camSpan * 0.9, camSpan * 1.15);

    const orthoHalfH = camSpan * 0.65;
    const orthoCamera = new THREE.OrthographicCamera(
      -orthoHalfH * aspect,
      orthoHalfH * aspect,
      orthoHalfH,
      -orthoHalfH,
      -1000,
      4000
    );
    orthoCamera.position.copy(perspCamera.position);

    const camera = perspCamera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_DEBUG_RENDERER_INFO');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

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
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Studio key + cool hemisphere fill lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(160, 260, 140);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 20;
      keyLight.shadow.camera.far = 800;
      const d = 220;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
    rimLight.position.set(-140, 120, -160);
    scene.add(rimLight);

    // Subtle CAD floor grid
    const grid = new THREE.GridHelper(600, 30, 0x94a3b8, 0xcbd5e1);
    grid.position.y = -0.25;
    scene.add(grid);

    const boxGroup = new THREE.Group();
    const paperGroup = new THREE.Group();
    const foamGroup = new THREE.Group();
    const importedGroup = new THREE.Group();
    const previewGroup = new THREE.Group();
    const slicePreviewGroup = new THREE.Group();
    const movePivot = new THREE.Object3D();
    const circlePivot = new THREE.Object3D();

    scene.add(
      boxGroup,
      paperGroup,
      foamGroup,
      importedGroup,
      previewGroup,
      slicePreviewGroup,
      movePivot,
      circlePivot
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
    let renderRequested = false;
    let updatingOrbit = false;

    const loadedMeshes = new Map<string, LoadedMeshRecord>();

    const getActiveCam = (): THREE.Camera =>
      sceneRefs.current ? sceneRefs.current.activeCamera : camera;

    const requestRender = () => {
      if (renderRequested) return;
      renderRequested = true;
      rafId = requestAnimationFrame(doRender);
    };

    const doRender = () => {
      renderRequested = false;
      if (orbit.enableDamping && orbit.enabled && !transform.dragging) {
        updatingOrbit = true;
        const moved = orbit.update();
        updatingOrbit = false;
        if (moved) requestRender();
      }
      renderer.render(scene, getActiveCam());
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
      if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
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
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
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
      edgeCut: new THREE.LineBasicMaterial({ color: 0xdc2626 }),
      edgeCrease: new THREE.LineDashedMaterial({ color: 0x2563eb, dashSize: 3, gapSize: 2 }),
      edgeUncutLoop: new THREE.LineBasicMaterial({ color: 0xf97316 }),
      edgeSelected: new THREE.LineBasicMaterial({ color: 0x10b981 }),
      circleDefault: new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
      circleSelected: new THREE.MeshBasicMaterial({
        color: 0x4f46e5,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    };

    sceneRefs.current = {
      scene,
      perspCamera,
      orthoCamera,
      activeCamera: perspCamera,
      renderer,
      orbit,
      transform,
      isSoftwareGl,
      boxGroup,
      paperGroup,
      foamGroup,
      importedGroup,
      previewGroup,
      slicePreviewGroup,
      movePivot,
      circlePivot,
      loadedMeshes,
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
      paperMesh: cloneCompartmentState(paperMeshRef.current),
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
    });

    let pendingPaperState: CompartmentMeshState | null = null;
    let paperCommitRaf = 0;
    let sliceDragTimer: ReturnType<typeof setTimeout> | null = null;
    let lastSliceDragTick = 0;
    let lastShadowDragTick = 0;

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

    transform.addEventListener('dragging-changed', (ev) => {
      orbit.enabled = !ev.value;
      const dragging = Boolean(ev.value);
      if (dragging) {
        didTransformDragRef.current = true;
      }
      const sel = selectionRef.current;

      if (!dragging) {
        flushPendingPaperCommit();
      }

      if (dragging && sel && (sel.kind === 'face' || sel.kind === 'edge') && toolRef.current === 'move') {
        const vids = getSelectionVertexIds(paperMeshRef.current, sel);
        moveStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          vertexIds: vids,
          startPos: movePivot.position.clone(),
        };
      } else if (!dragging && moveStartSnapshotRef.current) {
        const snap = moveStartSnapshotRef.current;
        moveStartSnapshotRef.current = null;
        onPushHistoryRef.current(snap.baseSnapshot);
        invalidateShadows();
      }

      if (dragging && sel?.kind === 'circle') {
        circleStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          circleId: sel.id,
        };
      } else if (!dragging && circleStartSnapshotRef.current) {
        const snap = circleStartSnapshotRef.current;
        circleStartSnapshotRef.current = null;
        onPushHistoryRef.current(snap.baseSnapshot);
      }

      if (dragging && sel?.kind === 'mesh') {
        meshStartSnapshotRef.current = {
          baseSnapshot: captureCurrentSnapshot(),
          meshId: sel.id,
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
          };
          rec.meta = nextMeta;
          onChangeImportedMeshesRef.current(
            importedMeshesRef.current.map((m) => (m.id === nextMeta.id ? nextMeta : m))
          );
          liveSliceUpdateRef.current?.();
          invalidateShadows();
        }
      }
    });

    transform.addEventListener('objectChange', () => {
      const sel = selectionRef.current;
      if (
        sel &&
        (sel.kind === 'face' || sel.kind === 'edge') &&
        toolRef.current === 'move' &&
        moveStartSnapshotRef.current
      ) {
        const snap = moveStartSnapshotRef.current;
        const dx = movePivot.position.x - snap.startPos.x;
        const dy = movePivot.position.y - snap.startPos.y;
        const dz = movePivot.position.z - snap.startPos.z;
        const next = moveSelectionVertices(
          snap.baseSnapshot.paperMesh,
          snap.vertexIds,
          { x: dx, y: dy, z: dz },
          cavityRef.current.cavityH
        );
        schedulePaperCommit(next);
        requestRender();
      } else if (sel?.kind === 'circle' && circleStartSnapshotRef.current) {
        const snap = circleStartSnapshotRef.current;
        const next = updateCircleCutout(snap.baseSnapshot.paperMesh, snap.circleId, {
          cx: Number(circlePivot.position.x.toFixed(2)),
          cz: Number(circlePivot.position.z.toFixed(2)),
        });
        schedulePaperCommit(next);
        requestRender();
      } else if (sel?.kind === 'mesh') {
        const rec = loadedMeshes.get(sel.id);
        if (rec) {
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

    const updateLineThresholdForCamera = () => {
      const cam = getActiveCam();
      let spanScale = 180;
      if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) {
        spanScale = Math.max(25, cam.position.distanceTo(orbit.target));
      } else {
        const oc = cam as THREE.OrthographicCamera;
        spanScale = Math.max(25, Math.abs(oc.top - oc.bottom) / Math.max(0.1, oc.zoom));
      }
      raycaster.params.Line.threshold = Math.max(2.0, Math.min(8.0, spanScale * 0.02));
    };

    const snapCoord = (val: number) => {
      const step = snapMmRef.current;
      if (!step || step <= 0) return Number(val.toFixed(2));
      return Number((Math.round(val / step) * step).toFixed(2));
    };

    const distPointToSegXZ = (
      px: number,
      pz: number,
      ax: number,
      az: number,
      bx: number,
      bz: number
    ) => {
      const vx = bx - ax;
      const vz = bz - az;
      const len2 = vx * vx + vz * vz;
      if (len2 < 1e-8) return Math.hypot(px - ax, pz - az);
      const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2));
      return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
    };

    const isEdgePreferred = (
      edgeHits: THREE.Intersection[],
      faceHits: THREE.Intersection[]
    ) =>
      edgeHits.length > 0 &&
      (faceHits.length === 0 || edgeHits[0].distance <= faceHits[0].distance + 1.15);

    const computeLoopCutFromRay = (): {
      axis: 'x' | 'z';
      coord: number;
      edgeId?: string;
      hitPt: THREE.Vector3;
    } | null => {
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

      if (isEdgePreferred(edgeHits, faceHits)) {
        hitPt = edgeHits[0].point;
        targetEdgeId = edgeHits[0].object.userData.id as string;
      } else if (faceHits.length > 0) {
        hitPt = faceHits[0].point;
        const fid = faceHits[0].object.userData.id as string;
        const face = paperMeshRef.current.faces[fid];
        if (face) {
          let bestD = Infinity;
          for (let i = 0; i < face.vertexIds.length; i++) {
            const aId = face.vertexIds[i];
            const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
            const va = paperMeshRef.current.vertices[aId];
            const vb = paperMeshRef.current.vertices[bId];
            if (!va || !vb) continue;
            const d = distPointToSegXZ(hitPt.x, hitPt.z, va.x, va.z, vb.x, vb.z);
            if (d < bestD) {
              bestD = d;
              targetEdgeId = `e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`;
            }
          }
        }
      }

      if (!hitPt) return null;

      let axis: 'x' | 'z' = 'x';
      const edgeObj = targetEdgeId ? paperMeshRef.current.edges[targetEdgeId] : undefined;

      if (loopAxisOverrideRef.current !== 'auto') {
        axis = loopAxisOverrideRef.current;
      } else if (edgeObj) {
        const va = paperMeshRef.current.vertices[edgeObj.v0];
        const vb = paperMeshRef.current.vertices[edgeObj.v1];
        if (va && vb) {
          const edgeDx = Math.abs(vb.x - va.x);
          const edgeDz = Math.abs(vb.z - va.z);
          axis = edgeDx >= edgeDz ? 'x' : 'z';
        }
      }

      const coord = snapCoord(axis === 'x' ? hitPt.x : hitPt.z);
      return { axis, coord, edgeId: targetEdgeId, hitPt };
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
      };

      if (modeRef.current === 'paper' && !paperMeshRef.current.isConfirmed) {
        const currentTool = toolRef.current;

        if (currentTool === 'loop-cut') {
          lastLoopPreviewRef.current = null;
          const target = computeLoopCutFromRay();

          if (target) {
            const { innerL, innerW } = cavityRef.current;
            const { axis, coord, edgeId: targetEdgeId, hitPt } = target;
            const edgeObj = targetEdgeId ? paperMeshRef.current.edges[targetEdgeId] : undefined;
            lastLoopPreviewRef.current = { axis, coord, edgeId: targetEdgeId };
            const sig = `loop:${axis}:${coord.toFixed(2)}:${targetEdgeId ?? ''}`;

            if (sig !== lastHoverSigRef.current) {
              disposeGroup(previewGroup);
              lastHoverSigRef.current = sig;

              if (edgeObj) {
                const va = paperMeshRef.current.vertices[edgeObj.v0];
                const vb = paperMeshRef.current.vertices[edgeObj.v1];
                if (va && vb) {
                  const edgeGeom = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(va.x, va.y + 0.35, va.z),
                    new THREE.Vector3(vb.x, vb.y + 0.35, vb.z),
                  ]);
                  previewGroup.add(
                    new THREE.Line(edgeGeom, new THREE.LineBasicMaterial({ color: 0xf59e0b }))
                  );
                }
              }

              const cutPts =
                axis === 'x'
                  ? [
                      new THREE.Vector3(coord, hitPt.y + 0.45, -innerW / 2 - 4),
                      new THREE.Vector3(coord, hitPt.y + 0.45, innerW / 2 + 4),
                    ]
                  : [
                      new THREE.Vector3(-innerL / 2 - 4, hitPt.y + 0.45, coord),
                      new THREE.Vector3(innerL / 2 + 4, hitPt.y + 0.45, coord),
                    ];
              const cutGeom = new THREE.BufferGeometry().setFromPoints(cutPts);
              previewGroup.add(
                new THREE.Line(cutGeom, new THREE.LineBasicMaterial({ color: 0x06b6d4 }))
              );
              requestRender();
            }
            renderer.domElement.style.cursor = 'crosshair';
            setHoverInfoSafe(
              `Auto Loop Cut (${axis === 'x' ? 'across X-edge' : 'across Y/Z-edge'}): ${axis.toUpperCase()} = ${coord.toFixed(1)} mm — Left-click to split`
            );
            return;
          }

          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('');
          return;
        }

        if (currentTool === 'circle-cut') {
          lastLoopPreviewRef.current = null;
          const faceHits = raycaster.intersectObjects(
            paperGroup.children.filter((c) => c.userData.kind === 'face'),
            false
          );
          if (faceHits.length > 0) {
            const pt = faceHits[0].point;
            const sx = snapCoord(pt.x);
            const sz = snapCoord(pt.z);
            const r = circleDiameterRef.current / 2;
            const sig = `circ:${sx.toFixed(2)}:${sz.toFixed(2)}:${r.toFixed(2)}`;
            if (sig !== lastHoverSigRef.current) {
              disposeGroup(previewGroup);
              lastHoverSigRef.current = sig;
              const ringPts: THREE.Vector3[] = [];
              for (let i = 0; i <= 40; i++) {
                const a = (i / 40) * Math.PI * 2;
                ringPts.push(new THREE.Vector3(sx + Math.cos(a) * r, pt.y + 0.4, sz + Math.sin(a) * r));
              }
              const geom = new THREE.BufferGeometry().setFromPoints(ringPts);
              const mat = new THREE.LineBasicMaterial({ color: 0xdc2626 });
              previewGroup.add(new THREE.LineLoop(geom, mat));
              requestRender();
            }
            renderer.domElement.style.cursor = 'crosshair';
            setHoverInfoSafe(`Place Circle @ (${sx.toFixed(1)}, ${sz.toFixed(1)}) · Ø${(r * 2).toFixed(1)} mm`);
            return;
          }
          clearHoverPreviewIfNeeded();
          renderer.domElement.style.cursor = '';
          setHoverInfoSafe('');
          return;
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
            setHoverInfoSafe(
              `Edge ${eid} (${e.faceIds.length <= 1 ? 'Boundary CUT' : e.isCut ? 'CUT HERE' : 'FOLD CREASE'})${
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
          setSelection({ kind: 'edge', ids });
          setContextMenu({ x: menuX, y: menuY, kind: 'edge', ids });
          return;
        }
        if (faceHits.length > 0) {
          const id = faceHits[0].object.userData.id as string;
          const ids = curSel?.kind === 'face' && curSel.ids.includes(id) ? curSel.ids : [id];
          setSelection({ kind: 'face', ids });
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

      // Check circle cutout handles first so users can freely pick & drag cutouts in draft mode
      if (modeRef.current === 'paper' && !paperMeshRef.current.isConfirmed) {
        const circleHits = raycaster.intersectObjects(
          paperGroup.children.filter((c) => c.userData.kind === 'circle-cutout'),
          false
        );
        if (circleHits.length > 0 && toolRef.current !== 'loop-cut' && toolRef.current !== 'cut-edge') {
          setSelection({ kind: 'circle', id: circleHits[0].object.userData.id as string });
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

      // Check imported reference meshes (allow mesh pick in foam mode, or in unlocked select tool when mesh is clearly closer or outside paper)
      const importedHits =
        modeRef.current === 'foam' || (!lockRefMeshesRef.current && toolRef.current === 'select' && !additive)
          ? raycaster.intersectObjects(importedGroup.children, true)
          : [];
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
          setSelection({ kind: 'mesh', id: obj.userData.importedMeshId });
          return;
        }
      }

      if (modeRef.current !== 'paper') {
        if (importedHits.length === 0) setSelection(null);
        return;
      }

      if (paperMeshRef.current.isConfirmed) {
        return;
      }

      const curTool = toolRef.current;

      if (curTool === 'loop-cut') {
        const target = computeLoopCutFromRay() ?? lastLoopPreviewRef.current;
        if (target) {
          const { axis, coord } = target;
          const { state, splitCount } = applyLoopCut(paperMeshRef.current, axis, coord);
          if (splitCount > 0) {
            lastHoverSigRef.current = '';
            commitPaperMeshRef.current(state);
          }
        }
        return;
      }

      if (curTool === 'circle-cut') {
        if (faceHitsAll.length > 0) {
          const pt = faceHitsAll[0].point;
          const sx = snapCoord(pt.x);
          const sz = snapCoord(pt.z);
          const r = circleDiameterRef.current / 2;
          const next = addCircleCutout(paperMeshRef.current, sx, sz, r);
          const added = next.cutouts[next.cutouts.length - 1];
          commitPaperMeshRef.current(next);
          if (added) setSelection({ kind: 'circle', id: added.id });
        }
        return;
      }

      if (curTool === 'cut-edge') {
        if (edgeHitsAll.length > 0) {
          const eid = edgeHitsAll[0].object.userData.id as string;
          if (additive) {
            setSelection(toggleMultiIdSelection(selectionRef.current, 'edge', eid, true));
          } else {
            commitPaperMeshRef.current(toggleCutEdge(paperMeshRef.current, eid));
            setSelection({ kind: 'edge', ids: [eid] });
          }
        } else if (!additive) {
          setSelection(null);
        }
        return;
      }

      if (curTool === 'extrude-edge') {
        if (edgeHitsAll.length > 0) {
          const eid = edgeHitsAll[0].object.userData.id as string;
          setSelection(toggleMultiIdSelection(selectionRef.current, 'edge', eid, additive));
        } else if (!additive) {
          setSelection(null);
        }
        return;
      }

      if (curTool === 'extrude-face') {
        if (faceHitsAll.length > 0) {
          const fid = faceHitsAll[0].object.userData.id as string;
          setSelection(toggleMultiIdSelection(selectionRef.current, 'face', fid, additive));
        } else if (!additive) {
          setSelection(null);
        }
        return;
      }

      // 'select' or 'move' -> prioritize edges slightly over faces if clicked close to an edge
      if (isEdgePreferred(edgeHitsAll, faceHitsAll)) {
        const eid = edgeHitsAll[0].object.userData.id as string;
        setSelection(toggleMultiIdSelection(selectionRef.current, 'edge', eid, additive));
      } else if (faceHitsAll.length > 0) {
        const fid = faceHitsAll[0].object.userData.id as string;
        setSelection(toggleMultiIdSelection(selectionRef.current, 'face', fid, additive));
      } else if (!additive) {
        setSelection(null);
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
      disposeGroup(foamGroup);
      // Detach imported meshes WITHOUT disposing geometry/materials so revisiting this bench keeps them loaded
      while (importedGroup.children.length > 0) {
        importedGroup.remove(importedGroup.children[0]);
      }
      loadedMeshes.clear();
      disposeGroup(previewGroup);
      disposeGroup(slicePreviewGroup);
      Object.values(paperMaterials).forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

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
  /* Sync Paper Compartment 3D Geometry (Shared Materials, No Selection Churn)*/
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.disposeGroup(refs.paperGroup);

    if (mode !== 'paper') {
      refs.invalidateShadows();
      return;
    }

    const uncutSet = new Set(unfoldResult.uncutLoopEdgeIds);

    for (const face of Object.values(paperMesh.faces)) {
      const { basis, clipped } = getFaceCutoutsInLocal2D(paperMesh, face);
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
      let geom: THREE.ShapeGeometry;
      try {
        geom = new THREE.ShapeGeometry(shapes, 20);
      } catch {
        continue;
      }

      const mesh = new THREE.Mesh(geom, refs.paperMaterials.faceDefault);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Orient ShapeGeometry (XY plane) into face's exact 3D basis (origin, uAxis, vAxis, normal)
      const basisMat = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(basis.uAxis.x, basis.uAxis.y, basis.uAxis.z),
        new THREE.Vector3(basis.vAxis.x, basis.vAxis.y, basis.vAxis.z),
        new THREE.Vector3(basis.normal.x, basis.normal.y, basis.normal.z)
      );
      mesh.quaternion.setFromRotationMatrix(basisMat);
      mesh.position.set(basis.origin.x, basis.origin.y, basis.origin.z);
      mesh.userData = { kind: 'face', id: face.id, sharedMat: true };
      refs.paperGroup.add(mesh);
    }

    // Render edges cleanly with shared materials
    for (const edge of Object.values(paperMesh.edges)) {
      const va = paperMesh.vertices[edge.v0];
      const vb = paperMesh.vertices[edge.v1];
      if (!va || !vb) continue;

      const isUncutLoop = uncutSet.has(edge.id);
      const lineGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(va.x, va.y + 0.08, va.z),
        new THREE.Vector3(vb.x, vb.y + 0.08, vb.z),
      ]);

      const lineMat = isUncutLoop
        ? refs.paperMaterials.edgeUncutLoop
        : edge.isCut
          ? refs.paperMaterials.edgeCut
          : refs.paperMaterials.edgeCrease;

      const line = new THREE.Line(lineGeom, lineMat);
      line.computeLineDistances();
      line.userData = {
        kind: 'edge',
        id: edge.id,
        isCut: edge.isCut,
        isUncutLoop,
        sharedMat: true,
      };
      refs.paperGroup.add(line);
    }

    // Render interactive handles for non-destructive Circular Cutouts in Draft mode
    if (!paperMesh.isConfirmed) {
      const deckYNow = getActualDeckY(paperMesh);
      for (const c of paperMesh.cutouts) {
        const ringGeom = new THREE.RingGeometry(Math.max(1, c.radius - 1.4), c.radius + 1.4, 36);
        ringGeom.rotateX(-Math.PI / 2);
        const ringMesh = new THREE.Mesh(ringGeom, refs.paperMaterials.circleDefault);
        ringMesh.position.set(c.cx, deckYNow + 0.35, c.cz);
        ringMesh.userData = { kind: 'circle-cutout', id: c.id, sharedMat: true };
        refs.paperGroup.add(ringMesh);
      }
    }

    refs.invalidateShadows();
  }, [mode, paperMesh, unfoldResult.uncutLoopEdgeIds]);

  /* ======================================================================== */
  /* Fast In-Place Selection Highlighting (Zero Geometry / Boolean Rebuild)   */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || mode !== 'paper') return;

    const selectedFaceIds = new Set(selection?.kind === 'face' ? selection.ids : []);
    const selectedEdgeIds = new Set(selection?.kind === 'edge' ? selection.ids : []);
    const selectedCircleId = selection?.kind === 'circle' ? selection.id : null;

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
            : refs.paperMaterials.edgeCrease;
        }
      } else if (kind === 'circle-cutout') {
        (child as THREE.Mesh).material =
          selectedCircleId === id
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
    const hx = innerL / 2;
    const hz = innerW / 2;

    // Shape in 2D (X, -Z) because ExtrudeGeometry extrudes along +Z, and rotating X by -PI/2 maps (x, y, z) -> (x, z, -y)
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-hx, -hz);
    outerShape.lineTo(hx, -hz);
    outerShape.lineTo(hx, hz);
    outerShape.lineTo(-hx, hz);
    outerShape.closePath();

    const pocketContours: Array<{ contour: Array<[number, number]>; cutDepth: number }> = [];

    for (const c of foamState.cutouts) {
      if (c.kind === 'rect') {
        const pts = buildRoundedRectContour(c.cx, c.cz, c.width, c.depth, c.cornerRadius);
        const hole = new THREE.Path();
        pts.forEach(([px, pz], idx) => {
          if (idx === 0) hole.moveTo(px, -pz);
          else hole.lineTo(px, -pz);
        });
        hole.closePath();
        outerShape.holes.push(hole);
        pocketContours.push({ contour: pts, cutDepth: c.cutDepth });
      } else if (c.kind === 'circle') {
        const pts = buildCircleContour(c.cx, c.cz, c.radius);
        const hole = new THREE.Path();
        hole.absarc(c.cx, -c.cz, c.radius, 0, Math.PI * 2, true);
        outerShape.holes.push(hole);
        pocketContours.push({ contour: pts, cutDepth: c.cutDepth });
      } else {
        for (const loop of c.contours) {
          if (loop.length < 3) continue;
          const hole = new THREE.Path();
          loop.forEach(([px, pz], idx) => {
            if (idx === 0) hole.moveTo(px, -pz);
            else hole.lineTo(px, -pz);
          });
          hole.closePath();
          outerShape.holes.push(hole);
          pocketContours.push({ contour: loop, cutDepth: c.cutDepth });
        }
      }
    }

    const foamMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.88,
      metalness: 0.04,
    });

    let wallGeom: THREE.BufferGeometry;
    try {
      wallGeom = new THREE.ExtrudeGeometry(outerShape, {
        depth: foamH,
        bevelEnabled: pocketContours.length <= 6,
        bevelThickness: 0.35,
        bevelSize: 0.3,
        bevelSegments: 1,
        curveSegments: 8,
      });
      wallGeom.rotateX(-Math.PI / 2);
    } catch {
      wallGeom = new THREE.BoxGeometry(innerL, foamH, innerW);
      wallGeom.translate(0, foamH / 2, 0);
    }

    const wallMesh = new THREE.Mesh(wallGeom, foamMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    refs.foamGroup.add(wallMesh);

    const wellFloorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.92,
      metalness: 0.02,
    });

    for (const p of pocketContours) {
      const floorH = foamH - p.cutDepth;
      if (floorH <= 0.4 || p.contour.length < 3) continue;
      const floorShape = new THREE.Shape();
      p.contour.forEach(([px, pz], idx) => {
        if (idx === 0) floorShape.moveTo(px, -pz);
        else floorShape.lineTo(px, -pz);
      });
      floorShape.closePath();

      try {
        const floorGeom = new THREE.ExtrudeGeometry(floorShape, {
          depth: floorH,
          bevelEnabled: false,
          curveSegments: 8,
        });
        floorGeom.rotateX(-Math.PI / 2);
        const floorMesh = new THREE.Mesh(floorGeom, wellFloorMat);
        floorMesh.receiveShadow = true;
        refs.foamGroup.add(floorMesh);
      } catch {
        // Skip malformed floor cutout cleanly
      }
    }

    refs.invalidateShadows();
  }, [mode, foamState, cavity]);

  /* ======================================================================== */
  /* Sync TransformControls Attachment (Mesh, Face/Edge Move, Circle Cutout)  */
  /* ======================================================================== */
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    refs.transform.showX = true;
    refs.transform.showY = true;
    refs.transform.showZ = true;

    if (selection?.kind === 'mesh') {
      const rec = refs.loadedMeshes.get(selection.id);
      if (rec) {
        refs.transform.setMode(gizmoMode);
        refs.transform.attach(rec.group);
        refs.requestRender();
        return;
      }
    }

    if (mode === 'paper' && !paperMesh.isConfirmed && selection?.kind === 'circle') {
      const circle = paperMesh.cutouts.find((c) => c.id === selection.id);
      if (circle) {
        if (!circleStartSnapshotRef.current) {
          refs.circlePivot.position.set(circle.cx, getActualDeckY(paperMesh), circle.cz);
        }
        refs.transform.setMode('translate');
        refs.transform.showY = false; // Free XZ placement on plane
        refs.transform.attach(refs.circlePivot);
        refs.requestRender();
        return;
      }
    }

    if (
      mode === 'paper' &&
      !paperMesh.isConfirmed &&
      tool === 'move' &&
      selection &&
      (selection.kind === 'face' || selection.kind === 'edge')
    ) {
      const vids = getSelectionVertexIds(paperMesh, selection);
      const cent = getSelectionCentroid(paperMesh, vids);
      if (cent) {
        if (!moveStartSnapshotRef.current) {
          refs.movePivot.position.set(cent.x, cent.y, cent.z);
        }
        refs.transform.setMode('translate');
        refs.transform.attach(refs.movePivot);
        refs.requestRender();
        return;
      }
    }

    refs.transform.detach();
    refs.requestRender();
  }, [mode, tool, selection, paperMesh, gizmoMode]);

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
        ? Math.max(2, Math.min(foamState.foamHeight, foamSdfCutDepthMm))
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
    refs.requestRender();
  };

  const setCameraPreset = (preset: 'iso' | 'top' | 'front' | 'side') => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const span = Math.max(cavity.cavityL, cavity.cavityW, 130);
    const centerY =
      preset === 'front' || preset === 'side'
        ? cavity.cavityH * 0.45
        : Math.min(20, cavity.cavityH * 0.35);
    const target = new THREE.Vector3(0, centerY, 0);

    const pos =
      preset === 'iso'
        ? new THREE.Vector3(span * 0.9, span * 0.85, span * 1.1)
        : preset === 'top'
          ? new THREE.Vector3(0, span * 1.45, 0.001)
          : preset === 'front'
            ? new THREE.Vector3(0, centerY, span * 1.35)
            : new THREE.Vector3(span * 1.35, centerY, 0);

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
    refs.requestRender();
  };

  const activeDieline = mode === 'paper' ? unfoldResult.dieline : foamDieline;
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
    if (!selection || selection.kind === 'mesh' || selection.kind === 'circle') return null;
    return getSelectionCentroid(paperMesh, getSelectionVertexIds(paperMesh, selection));
  }, [paperMesh, selection]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-100">
      {/* Top Engineering Tool Ribbon */}
      <div className="bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          {/* Paper vs Foam Mode Toggle */}
          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-md">
            <button
              type="button"
              onClick={() => {
                onChangeMode('paper');
                setSelection(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                mode === 'paper'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paper Compartment (Folded)
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeMode('foam');
                setSelection(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                mode === 'foam'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Foam Cuboid (Boolean)
            </button>
          </div>

          <span className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded px-2 py-1">
            Cavity: {fmtUnit(cavity.cavityL)} × {fmtUnit(cavity.cavityW)} × {fmtUnit(cavity.cavityH)}
          </span>

          {params.style === 'rte' && (
            <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
              RTE Carton active (inserts are typically used in rigid boxes)
            </span>
          )}
        </div>

        {/* Camera + Reference Importer + Confirm Design + Export */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Perspective / Orthographic Switch */}
          <div className="inline-flex border border-slate-200 rounded overflow-hidden bg-white text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => handleToggleCameraMode('perspective')}
              className={`px-2.5 py-1 cursor-pointer border-r border-slate-200 ${
                cameraMode === 'perspective'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Persp
            </button>
            <button
              type="button"
              onClick={() => handleToggleCameraMode('orthographic')}
              className={`px-2.5 py-1 cursor-pointer ${
                cameraMode === 'orthographic'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Ortho
            </button>
          </div>

          <div className="inline-flex border border-slate-200 rounded overflow-hidden bg-white text-[11px] font-medium">
            {(['iso', 'top', 'front', 'side'] as const).map((cam) => (
              <button
                key={cam}
                type="button"
                onClick={() => setCameraPreset(cam)}
                className="px-2.5 py-1 text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-r last:border-r-0 border-slate-200 uppercase cursor-pointer"
              >
                {cam}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 px-2 py-1 bg-white border border-slate-200 rounded cursor-pointer">
            <input
              type="checkbox"
              checked={showCavityGhost}
              onChange={(e) => setShowCavityGhost(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            <span>Box Volume</span>
          </label>

          {importedMeshes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setLockRefMeshes((prev) => {
                  const next = !prev;
                  if (next && selection?.kind === 'mesh') setSelection(null);
                  return next;
                });
              }}
              title="Ignore reference mesh clicks so paper edges & faces underneath select cleanly"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                lockRefMeshes
                  ? 'bg-indigo-600 border-indigo-700 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {lockRefMeshes ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{lockRefMeshes ? 'Ref Locked' : 'Lock Ref'}</span>
            </button>
          )}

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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-blue-600" />
            <span>Import 3D Mesh (.GLB/.OBJ/.STL)</span>
          </button>

          <div className="inline-flex border border-slate-200 rounded overflow-hidden bg-white">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 border-r border-slate-200 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
          </div>

          {mode === 'paper' && (
            <>
              <button
                type="button"
                disabled={isConfirmed}
                onClick={() => {
                  commitPaperMesh(createInitialCompartmentMesh(params));
                  setSelection(null);
                  setContextMenu(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Plane</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  commitPaperMesh(setCompartmentConfirmed(paperMesh, !isConfirmed));
                  setContextMenu(null);
                  if (!isConfirmed) setSelection(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer transition-colors ${
                  isConfirmed
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100'
                }`}
              >
                {isConfirmed ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Confirmed (Unlock Draft)</span>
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export 1:1 Dieline</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Grid: Left Tool Palette (Paper) + 3D Canvas + Right Inspector & Live Dieline */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Paper Tool Palette */}
        {mode === 'paper' && (
          <aside className="w-full lg:w-44 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto shrink-0">
            <div className="hidden lg:flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1.5 pb-1">
              <span>3D Mesh Tools</span>
              {isConfirmed && <Lock className="w-3 h-3 text-emerald-600" />}
            </div>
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
                  className={`flex items-center gap-2 px-2.5 py-2 text-left rounded border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                    active
                      ? 'bg-blue-50 border-blue-600 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.id === 'select' && <MousePointer className="w-3.5 h-3.5 shrink-0" />}
                  {t.id === 'loop-cut' && <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />}
                  {t.id === 'move' && <Move className="w-3.5 h-3.5 shrink-0" />}
                  {t.id === 'extrude-face' && <Layers className="w-3.5 h-3.5 shrink-0" />}
                  {t.id === 'extrude-edge' && <BoxIcon className="w-3.5 h-3.5 shrink-0" />}
                  {t.id === 'cut-edge' && <Scissors className="w-3.5 h-3.5 shrink-0 text-red-600" />}
                  {t.id === 'circle-cut' && <Circle className="w-3.5 h-3.5 shrink-0" />}
                  <span>{t.label}</span>
                </button>
              );
            })}

            {/* Multi-Select Tool Toggle & Quick Helpers */}
            <div className="pt-1 lg:pt-2 lg:border-t border-slate-200 flex lg:flex-col gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isConfirmed}
                onClick={() => {
                  setMultiSelectMode((prev) => !prev);
                  setContextMenu(null);
                }}
                title="Toggle Multi-Select mode (or hold Shift while clicking faces/edges)"
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left rounded border text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                  multiSelectMode
                    ? 'bg-indigo-600 border-indigo-700 text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>Multi-Select</span>
                <span
                  className={`text-[10px] font-mono px-1 rounded ${
                    multiSelectMode ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-100 text-slate-500'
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
                      setSelection({ kind: 'face', ids: Object.keys(paperMesh.faces) })
                    }
                    className="px-1.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                  >
                    All Faces
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelection(null)}
                    disabled={!selection}
                    className="px-1.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Clear Sel
                  </button>
                </div>
              )}
            </div>

            <div className="hidden lg:block mt-auto pt-3 border-t border-slate-200 space-y-2 text-[11px] text-slate-600 px-1">
              <div className="flex items-center justify-between">
                <span>Grid Snap</span>
                <select
                  value={snapMm}
                  onChange={(e) => setSnapMm(Number(e.target.value))}
                  className="border border-slate-300 rounded px-1.5 py-0.5 text-[11px] bg-white font-mono"
                >
                  <option value={0.5}>0.5 mm</option>
                  <option value={1}>1.0 mm</option>
                  <option value={2.5}>2.5 mm</option>
                  <option value={5}>5.0 mm</option>
                  <option value={0}>Free</option>
                </select>
              </div>
              <div className="space-y-1 text-[10px] text-slate-500">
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
          </aside>
        )}

        {/* Center 3D CAD Canvas + Floating Right-Click Menu */}
        <div className="relative flex-1 min-h-[380px] bg-slate-100 overflow-hidden">
          <div ref={mountRef} className="absolute inset-0 overflow-hidden" />

          {webglLost && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/80 p-4">
              <div className="bg-white border border-slate-300 rounded-md shadow-lg px-4 py-3 max-w-sm text-center space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  3D Graphics Context Paused
                </p>
                <p className="text-[11px] text-slate-600">
                  Your browser reclaimed the WebGL context. Wait a moment for automatic recovery or reload if needed.
                </p>
              </div>
            </div>
          )}

          {/* Static CAD HUD Overlay (No backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
            <div className="bg-white/95 border border-slate-200 rounded px-2.5 py-1.5 text-[11px] text-slate-700 shadow-xs">
              <span className="font-semibold text-slate-900">
                {mode === 'paper'
                  ? isConfirmed
                    ? 'Confirmed Compartment (Locked)'
                    : PAPER_TOOLS.find((t) => t.id === tool)?.label
                  : 'Foam Boolean Cuboid'}
              </span>
              {(selection?.kind === 'face' || selection?.kind === 'edge') && selection.ids.length > 1 && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold text-[10px]">
                  {selection.ids.length} {selection.kind === 'face' ? 'faces' : 'edges'} selected
                </span>
              )}
              <span className="text-slate-500 ml-2">
                {hoverInfo ||
                  (mode === 'paper'
                    ? isConfirmed
                      ? 'Non-destructive draft locked. Click "Confirmed (Unlock Draft)" to revise cutouts or topology.'
                      : PAPER_TOOLS.find((t) => t.id === tool)?.shortHint
                    : 'Import a 3D product mesh for SDF cutout or add Rect/Circle cutouts')}
              </span>
            </div>
            {importError && (
              <div className="bg-red-50 border border-red-300 text-red-800 rounded px-2.5 py-1 text-[11px] font-medium">
                {importError}
              </div>
            )}
          </div>

          {/* Left-Select -> Right-Click Floating Context Menu for Edge(s) & Face(s) */}
          {contextMenu && mode === 'paper' && !isConfirmed && (
            <div
              style={{ left: contextMenu.x, top: contextMenu.y }}
              className="absolute z-30 w-56 bg-white border border-slate-300 rounded-md shadow-lg py-1.5 text-xs"
            >
              <div className="px-3 py-1 border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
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
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelection({ kind: contextMenu.kind, ids: contextMenu.ids });
                  setTool('move');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-blue-50 text-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Move className="w-3.5 h-3.5 text-blue-600" />
                <span>
                  Move {contextMenu.kind === 'edge' ? 'Edge' : 'Face'}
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
                className="w-full px-3 py-1.5 text-left hover:bg-blue-50 text-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Extrude {contextMenu.kind === 'edge' ? 'Edge' : 'Face'}
                  {contextMenu.ids.length > 1 ? `s (${contextMenu.ids.length})` : ''}
                </span>
              </button>

              {contextMenu.showExtrude && (
                <div className="px-3 py-2 bg-slate-50 border-y border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600">ΔY mm:</span>
                    <input
                      type="number"
                      step={1}
                      value={contextMenu.kind === 'face' ? extrudeDepthMm : edgeExtrudeDelta.y}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value) || 0;
                        if (contextMenu.kind === 'face') setExtrudeDepthMm(v);
                        else setEdgeExtrudeDelta((prev) => ({ ...prev, y: v }));
                      }}
                      className="w-16 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-xs bg-white"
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
                    className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-700 flex items-center gap-2 cursor-pointer"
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
                    className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-700 flex items-center gap-2 cursor-pointer"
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
                  className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-700 flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    Delete {contextMenu.ids.length > 1 ? `${contextMenu.ids.length} Faces` : 'Face'}
                  </span>
                </button>
              )}

              <div className="border-t border-slate-100 mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelection(null);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-slate-100 text-slate-600 flex items-center gap-2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Selection</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Inspector + Live Real-Time Unfolded Dieline */}
        <aside className="w-full lg:w-[390px] bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col min-h-0 shrink-0">
          <div className="p-3.5 border-b border-slate-200 overflow-y-auto max-h-[48vh] space-y-3.5">
            {mode === 'paper' ? (
              <>
                {/* Contextual Tool Actions */}
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Real-Unit Tool Inspector
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    {Object.keys(paperMesh.faces).length} faces · {Object.keys(paperMesh.edges).length} edges
                  </span>
                </div>

                {/* Base Deck Elevation (= Actual Plane Y) */}
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">Base Deck / Plane Y</span>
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
                        className="w-16 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-xs bg-white text-right"
                      />
                      <span className="font-mono text-[11px] text-slate-500">mm ({fmtUnit(actualDeckY)})</span>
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
                    className="w-full accent-blue-600 disabled:opacity-45 cursor-pointer"
                  />
                </div>

                {/* Prominent Exact Plane Intersection & Mesh Boolean Cut */}
                {activeTargetMesh && (
                  <div className="p-2.5 rounded border border-indigo-300 bg-indigo-50/70 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-indigo-950">
                        3D Mesh Boolean Cut (Plane / Silhouette)
                      </span>
                      {importedMeshes.length > 1 ? (
                        <select
                          value={activeTargetMesh.id}
                          onChange={(e) => setSelection({ kind: 'mesh', id: e.target.value })}
                          className="max-w-[130px] px-1.5 py-0.5 text-[10px] font-mono text-indigo-800 bg-white border border-indigo-200 rounded"
                        >
                          {importedMeshes.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[10px] font-mono text-indigo-700 truncate max-w-[125px]">
                          {activeTargetMesh.name}
                        </span>
                      )}
                    </div>

                    {meshBoolMode === 'slice' && activeTargetYRange && (
                      <div className="flex items-center justify-between text-[10px] font-mono px-2 py-1 rounded bg-white border border-indigo-200">
                        <span className="text-slate-600">
                          Mesh Y [{activeTargetYRange.minY.toFixed(1)}..{activeTargetYRange.maxY.toFixed(1)}] mm
                        </span>
                        {activeSlicePlaneY >= activeTargetYRange.minY - 0.05 &&
                        activeSlicePlaneY <= activeTargetYRange.maxY + 0.05 ? (
                          <span className="text-emerald-700 font-semibold">Intersects Plane Y</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Misses Plane Y</span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1 p-0.5 bg-white border border-indigo-200 rounded">
                      <button
                        type="button"
                        onClick={() => setMeshBoolMode('slice')}
                        className={`py-1 px-2 rounded text-[11px] font-semibold cursor-pointer ${
                          meshBoolMode === 'slice'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-700 hover:bg-slate-50'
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
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Full Silhouette
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 items-end">
                      {meshBoolMode === 'slice' ? (
                        <div className="px-2 py-1 bg-white border border-indigo-200 rounded text-[10px] space-y-0.5">
                          <div className="flex items-center justify-between text-slate-500">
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
                                  className="text-indigo-700 underline cursor-pointer"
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
                        <div className="text-[10px] text-slate-600 pb-1">
                          Projects full top-down silhouette onto deck
                        </div>
                      )}

                      <label className="block">
                        <span className="text-[10px] text-slate-600 block mb-0.5">+Tolerance (mm)</span>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          step={0.1}
                          value={meshBoolTolMm}
                          onChange={(e) =>
                            setMeshBoolTolMm(Math.max(0, parseFloat(e.target.value) || 0))
                          }
                          className="w-full px-2 py-1 border border-indigo-200 rounded font-mono text-xs bg-white"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => seatMeshThroughPlane(activeTargetMesh.id, activeSlicePlaneY)}
                        title="Center mesh vertically across Plane Y"
                        className="px-2 py-1.5 text-[11px] font-semibold text-indigo-800 bg-white border border-indigo-300 hover:bg-indigo-100 rounded cursor-pointer whitespace-nowrap"
                      >
                        Seat Through
                      </button>
                      <button
                        type="button"
                        onClick={() => restMeshOnY(activeTargetMesh.id, activeSlicePlaneY)}
                        title="Place lowest visible mesh surface flush on Plane Y"
                        className="px-2 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                      >
                        Rest @ Y
                      </button>
                      <button
                        type="button"
                        disabled={isConfirmed}
                        onClick={() => runPaperMeshBooleanCut(activeTargetMesh.id)}
                        className="flex-1 py-1.5 px-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 rounded cursor-pointer whitespace-nowrap"
                      >
                        Cut Plane with Mesh
                      </button>
                    </div>
                  </div>
                )}

                {/* Auto Loop Cut Settings & Exact Split */}
                {tool === 'loop-cut' && (
                  <div className="p-2.5 rounded border border-cyan-200 bg-cyan-50/50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">Loop Cut Detection</span>
                      <div className="inline-flex border border-cyan-300 rounded overflow-hidden text-[10px]">
                        {(['auto', 'x', 'z'] as const).map((ax) => (
                          <button
                            key={ax}
                            type="button"
                            onClick={() => setLoopAxisOverride(ax)}
                            className={`px-2 py-0.5 uppercase font-semibold cursor-pointer ${
                              loopAxisOverride === ax
                                ? 'bg-cyan-700 text-white'
                                : 'bg-white text-slate-700'
                            }`}
                          >
                            {ax === 'auto' ? 'Auto Edge' : `${ax} Cut`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <LoopCutExactForm
                      axis={loopAxisOverride === 'z' ? 'z' : 'x'}
                      min={
                        loopAxisOverride === 'z'
                          ? -cavity.innerW / 2 + 2
                          : -cavity.innerL / 2 + 2
                      }
                      max={
                        loopAxisOverride === 'z'
                          ? cavity.innerW / 2 - 2
                          : cavity.innerL / 2 - 2
                      }
                      onApply={(coord) => {
                        if (isConfirmed) return;
                        const { state, splitCount } = applyLoopCut(
                          paperMesh,
                          loopAxisOverride === 'z' ? 'z' : 'x',
                          coord
                        );
                        if (splitCount > 0) commitPaperMesh(state);
                      }}
                    />
                  </div>
                )}

                {/* Extrude Face(s) Batch Controls */}
                {selectedFaces.length > 0 && (
                  <div className="p-2.5 rounded border border-blue-200 bg-blue-50/50 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {selectedFaces.length > 1
                          ? `Selected Faces (${selectedFaces.length})`
                          : `Selected Face (${selectedFaces[0].id})`}
                      </span>
                      {Object.keys(paperMesh.faces).length > 1 && (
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
                          className="text-[11px] text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete {selectedFaces.length > 1 ? `(${selectedFaces.length})` : 'Face'}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 items-center text-xs">
                      <label className="block">
                        <span className="text-[11px] text-slate-600 block mb-0.5">Extrude Y (mm)</span>
                        <input
                          type="number"
                          step={1}
                          value={extrudeDepthMm}
                          onChange={(e) => setExtrudeDepthMm(parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs bg-white"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-700 pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={extrudeOpenBottom}
                          onChange={(e) => setExtrudeOpenBottom(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600"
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
                        className="flex-1 py-1.5 px-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded cursor-pointer"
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
                        className="py-1.5 px-2 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                      >
                        To Floor
                      </button>
                    </div>
                  </div>
                )}

                {/* Selected Edge(s) Batch Controls (Toggle Cut Here + Extrude Edge) */}
                {selectedEdges.length > 0 && (
                  <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50/40 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {selectedEdges.length > 1
                          ? `Selected Edges (${selectedEdges.length})`
                          : `Edge ${selectedEdges[0].id}`}
                      </span>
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
                            className="text-[11px] text-red-600 hover:text-red-800 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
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
                              ? 'bg-red-100 text-red-700'
                              : selectedEdges.every((e) => !e.isCut)
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {selectedEdges.every((e) => e.faceIds.length <= 1)
                            ? 'OUTER CUT'
                            : selectedEdges.every((e) => e.isCut)
                              ? 'CUT HERE'
                              : selectedEdges.every((e) => !e.isCut)
                                ? 'FOLD CREASE'
                                : 'MIXED'}
                        </span>
                      </div>
                    </div>

                    {selectedEdges.some((e) => e.faceIds.length > 1) && (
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
                          className="py-1.5 px-2 text-xs font-semibold rounded border border-red-300 bg-white text-red-700 hover:bg-red-50 cursor-pointer"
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
                          className="py-1.5 px-2 text-xs font-semibold rounded border border-blue-300 bg-white text-blue-700 hover:bg-blue-50 cursor-pointer"
                        >
                          Fold Crease
                        </button>
                      </div>
                    )}

                    <div className="pt-1 border-t border-emerald-200/70 space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-700 block">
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
                            className="px-2 py-1 border border-slate-300 rounded font-mono text-xs bg-white"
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
                  </div>
                )}

                {/* Move Selection Real-Unit Readout & Exact Nudge */}
                {(selection?.kind === 'face' || selection?.kind === 'edge') && selectedCentroid && (
                  <div className="p-2.5 rounded border border-slate-200 bg-white space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">
                        {selection.ids.length > 1
                          ? `${selection.ids.length} Selected Center (mm)`
                          : 'Selection Position (mm)'}
                      </span>
                      <span className="font-mono text-slate-600">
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
                          className="py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono font-semibold text-slate-700 cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Circular Cutout Boolean Controls (Non-destructive free drag until confirmed) */}
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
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
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Center Hole
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500">
                      {isConfirmed
                        ? 'Locked (Confirmed)'
                        : 'Click hole ring in 3D to drag freely'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600">Ø mm</span>
                      <input
                        type="number"
                        min={4}
                        max={200}
                        step={1}
                        disabled={isConfirmed}
                        value={circleDiameterMm}
                        onChange={(e) =>
                          setCircleDiameterMm(Math.max(4, parseFloat(e.target.value) || 10))
                        }
                        className="w-16 px-2 py-0.5 border border-slate-300 rounded font-mono text-xs bg-white"
                      />
                    </div>
                  </div>
                  {paperMesh.cutouts.map((c) => {
                    const active = selectedCircle?.id === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => !isConfirmed && setSelection({ kind: 'circle', id: c.id })}
                        className={`p-2 border rounded grid grid-cols-4 gap-1.5 items-center text-[11px] cursor-pointer ${
                          active
                            ? 'bg-indigo-50 border-indigo-400'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <label className="block">
                          <span className="text-[10px] text-slate-400 block">X</span>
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
                            className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono bg-white"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-400 block">Z</span>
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
                            className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono bg-white"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-400 block">Ø mm</span>
                          <input
                            type="number"
                            min={4}
                            step={1}
                            disabled={isConfirmed}
                            value={Number((c.radius * 2).toFixed(1))}
                            onFocus={armContinuousHistory}
                            onBlur={disarmContinuousHistory}
                            onChange={(e) => {
                              armContinuousHistory();
                              onChangePaperMesh(
                                updateCircleCutout(paperMesh, c.id, {
                                  radius: Math.max(2, (parseFloat(e.target.value) || 4) / 2),
                                })
                              );
                            }}
                            className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono bg-white"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={isConfirmed}
                          onClick={(e) => {
                            e.stopPropagation();
                            commitPaperMesh(removeCircleCutout(paperMesh, c.id));
                            if (active) setSelection(null);
                          }}
                          className="mt-3 p-1 text-red-600 hover:bg-red-50 disabled:opacity-40 rounded justify-self-end cursor-pointer"
                          aria-label="Remove circular cutout"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Active Mesh Polygon Boolean Cutouts (Non-destructive until confirmed) */}
                {(paperMesh.meshCutouts?.length ?? 0) > 0 && (
                  <div className="p-2.5 rounded border border-rose-200 bg-rose-50/40 space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-800 block">
                      Imported Mesh Boolean Cuts ({paperMesh.meshCutouts.length})
                    </span>
                    {paperMesh.meshCutouts.map((mc) => (
                      <div
                        key={mc.id}
                        className="flex items-center justify-between bg-white border border-slate-200 rounded px-2 py-1 text-[11px]"
                      >
                        <span className="truncate font-medium text-slate-800">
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
                          className="text-red-600 hover:text-red-800 disabled:opacity-40 ml-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              /* Foam Cuboid Boolean Inspector */
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Foam Block &amp; Boolean Cutouts
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    {foamState.cutouts.length} cavities
                  </span>
                </div>

                <div className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-2 text-xs">
                  <label className="block">
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 font-medium">Foam Block Height</span>
                      <span className="font-mono text-slate-900">{fmtUnit(foamState.foamHeight)}</span>
                    </div>
                    <input
                      type="range"
                      min={6}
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
                      <span className="text-slate-700 font-medium">SDF Silhouette Offset (+Tolerance)</span>
                      <span className="font-mono text-slate-900">+{foamState.sdfToleranceMm.toFixed(1)} mm</span>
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
                  <div className="pt-1.5 border-t border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-700 font-medium">SDF Silhouette Cut Depth</span>
                      <div className="inline-flex border border-slate-300 rounded overflow-hidden text-[10px]">
                        <button
                          type="button"
                          onClick={() => setFoamSdfDepthMode('auto')}
                          className={`px-2 py-0.5 font-semibold cursor-pointer ${
                            foamSdfDepthMode === 'auto'
                              ? 'bg-slate-900 text-white'
                              : 'bg-white text-slate-600'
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
                              : 'bg-white text-slate-600'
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
                          className={`px-2 py-0.5 font-semibold cursor-pointer border-l border-slate-300 ${
                            foamSdfDepthMode === 'custom' &&
                            Math.abs(foamSdfCutDepthMm - foamState.foamHeight) < 0.2
                              ? 'bg-blue-600 text-white'
                              : 'bg-white text-slate-600'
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
                          min={2}
                          max={foamState.foamHeight}
                          step={0.5}
                          value={Math.min(foamState.foamHeight, foamSdfCutDepthMm)}
                          onChange={(e) =>
                            setFoamSdfCutDepthMm(
                              Math.max(2, Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2))
                            )
                          }
                          className="flex-1 accent-blue-600 cursor-pointer"
                        />
                        <input
                          type="number"
                          min={2}
                          max={foamState.foamHeight}
                          step={0.5}
                          value={Math.min(foamState.foamHeight, foamSdfCutDepthMm)}
                          onChange={(e) =>
                            setFoamSdfCutDepthMm(
                              Math.max(2, Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2))
                            )
                          }
                          className="w-16 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-xs bg-white"
                        />
                      </div>
                    )}
                  </div>
                </div>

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
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 text-blue-600" />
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
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <Circle className="w-3.5 h-3.5 text-blue-600" />
                    <span>+ Circle Cutout</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {foamState.cutouts.map((c) => (
                    <div key={c.id} className="p-2.5 border border-slate-200 rounded bg-white space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{c.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            commitFoamState({
                              ...foamState,
                              cutouts: foamState.cutouts.filter((x) => x.id !== c.id),
                            })
                          }
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {c.kind === 'rect' && (
                        <div className="grid grid-cols-3 gap-1.5">
                          <label>
                            <span className="text-[10px] text-slate-400">W (mm)</span>
                            <input
                              type="number"
                              value={c.width}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, width: Math.max(4, parseFloat(e.target.value) || 4) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">D (mm)</span>
                            <input
                              type="number"
                              value={c.depth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? { ...x, depth: Math.max(4, parseFloat(e.target.value) || 4) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Depth</span>
                            <input
                              type="number"
                              max={foamState.foamHeight}
                              value={c.cutDepth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'rect'
                                      ? {
                                          ...x,
                                          cutDepth: Math.max(
                                            2,
                                            Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2)
                                          ),
                                        }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Center X</span>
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
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Center Z</span>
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
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Fillet R</span>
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
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                        </div>
                      )}
                      {c.kind === 'circle' && (
                        <div className="grid grid-cols-4 gap-1.5">
                          <label>
                            <span className="text-[10px] text-slate-400">X</span>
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
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Z</span>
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
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Ø mm</span>
                            <input
                              type="number"
                              min={4}
                              value={Number((c.radius * 2).toFixed(1))}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'circle'
                                      ? { ...x, radius: Math.max(2, (parseFloat(e.target.value) || 4) / 2) }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[10px] text-slate-400">Depth</span>
                            <input
                              type="number"
                              max={foamState.foamHeight}
                              value={c.cutDepth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'circle'
                                      ? {
                                          ...x,
                                          cutDepth: Math.max(
                                            2,
                                            Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2)
                                          ),
                                        }
                                      : x
                                  ),
                                });
                              }}
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                            />
                          </label>
                        </div>
                      )}
                      {c.kind === 'sdf' && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-600">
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
                                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              Thru ({foamState.foamHeight.toFixed(0)}mm)
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-500 shrink-0">Depth</span>
                            <input
                              type="range"
                              min={2}
                              max={foamState.foamHeight}
                              step={0.5}
                              value={Math.min(foamState.foamHeight, c.cutDepth)}
                              onPointerDown={armContinuousHistory}
                              onPointerUp={disarmContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                const nextD = Math.max(
                                  2,
                                  Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2)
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
                              min={2}
                              max={foamState.foamHeight}
                              step={0.5}
                              value={c.cutDepth}
                              onFocus={armContinuousHistory}
                              onBlur={disarmContinuousHistory}
                              onChange={(e) => {
                                armContinuousHistory();
                                onChangeFoamState({
                                  ...foamState,
                                  cutouts: foamState.cutouts.map((x) =>
                                    x.id === c.id && x.kind === 'sdf'
                                      ? {
                                          ...x,
                                          cutDepth: Math.max(
                                            2,
                                            Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2)
                                          ),
                                        }
                                      : x
                                  ),
                                });
                              }}
                              className="w-14 px-1.5 py-0.5 border border-slate-200 rounded font-mono bg-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Imported Reference Product Meshes */}
            {importedMeshes.length > 0 && (
              <div className="p-2.5 rounded border border-indigo-200 bg-indigo-50/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Reference Product Meshes ({importedMeshes.length})
                  </span>
                  {selectedImported && (
                    <div className="inline-flex border border-indigo-200 rounded overflow-hidden text-[10px]">
                      <button
                        type="button"
                        onClick={() => setGizmoMode('translate')}
                        className={`px-2 py-0.5 cursor-pointer ${
                          gizmoMode === 'translate' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700'
                        }`}
                      >
                        Move
                      </button>
                      <button
                        type="button"
                        onClick={() => setGizmoMode('rotate')}
                        className={`px-2 py-0.5 cursor-pointer ${
                          gizmoMode === 'rotate' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700'
                        }`}
                      >
                        Rotate
                      </button>
                    </div>
                  )}
                </div>

                {importedMeshes.map((m) => (
                  <div key={m.id} className="p-2 bg-white border border-slate-200 rounded space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelection({ kind: 'mesh', id: m.id })}
                        className={`font-semibold truncate text-left cursor-pointer ${
                          selection?.kind === 'mesh' && selection.id === m.id
                            ? 'text-indigo-700 underline'
                            : 'text-slate-800'
                        }`}
                      >
                        {m.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImportedMesh(m.id)}
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <label>
                        <span className="text-[10px] text-slate-400">Scale</span>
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
                          className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-slate-400">Rot X°</span>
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
                          className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-slate-400">Rot Y°</span>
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
                          className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono"
                        />
                      </label>
                    </div>
                    {mode === 'paper' ? (
                      <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5 items-center">
                          <select
                            value={meshBoolMode}
                            onChange={(e) =>
                              setMeshBoolMode(e.target.value as 'slice' | 'silhouette')
                            }
                            className="px-1.5 py-1 border border-slate-200 rounded text-[11px] bg-white"
                          >
                            <option value="slice">Exact Plane Cut</option>
                            <option value="silhouette">Full Silhouette</option>
                          </select>
                          <label className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-500">+Tol</span>
                            <input
                              type="number"
                              min={0}
                              max={5}
                              step={0.1}
                              value={meshBoolTolMm}
                              onChange={(e) =>
                                setMeshBoolTolMm(Math.max(0, parseFloat(e.target.value) || 0))
                              }
                              className="w-full px-1.5 py-0.5 border border-slate-200 rounded font-mono text-[11px]"
                            />
                          </label>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => seatMeshThroughPlane(m.id, activeSlicePlaneY)}
                            className="px-2 py-1.5 text-[11px] font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded cursor-pointer whitespace-nowrap"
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
                      <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] text-slate-600">Cut Depth</span>
                          <div className="flex items-center gap-1">
                            <select
                              value={foamSdfDepthMode}
                              onChange={(e) =>
                                setFoamSdfDepthMode(e.target.value as 'auto' | 'custom')
                              }
                              className="px-1.5 py-0.5 border border-slate-200 rounded text-[10px] bg-white"
                            >
                              <option value="auto">Auto (Mesh Y)</option>
                              <option value="custom">Custom (mm)</option>
                            </select>
                            {foamSdfDepthMode === 'custom' && (
                              <input
                                type="number"
                                min={2}
                                max={foamState.foamHeight}
                                step={0.5}
                                value={Math.min(foamState.foamHeight, foamSdfCutDepthMm)}
                                onChange={(e) =>
                                  setFoamSdfCutDepthMm(
                                    Math.max(2, Math.min(foamState.foamHeight, parseFloat(e.target.value) || 2))
                                  )
                                }
                                className="w-14 px-1.5 py-0.5 border border-slate-200 rounded font-mono text-[11px] bg-white"
                              />
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runSdfBooleanOnMesh(m.id)}
                          className="w-full py-1.5 px-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded cursor-pointer"
                        >
                          Run SDF Silhouette Boolean
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Half: Live Real-Time 2D Dieline / Technical Drawing */}
          <div className="flex-1 flex flex-col min-h-[240px] p-3.5 bg-slate-50">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <h4 className="text-xs font-bold text-slate-800">
                  {mode === 'paper' ? 'Real-Time Unfolded Dieline' : '1:1 Foam Technical Drawing'}
                </h4>
                <p className="text-[11px] font-mono text-slate-500">
                  {fmtUnit(activeDieline.bounds.width)} × {fmtUnit(activeDieline.bounds.height)}
                </p>
              </div>
              {mode === 'paper' && (
                <div className="flex items-center gap-1.5">
                  {unfoldResult.uncutLoopEdgeIds.length > 0 || unfoldResult.overlapCount > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                      <AlertTriangle className="w-3 h-3" />
                      {unfoldResult.uncutLoopEdgeIds.length > 0
                        ? `${unfoldResult.uncutLoopEdgeIds.length} uncut loop`
                        : `${unfoldResult.overlapCount} overlap`}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      Clean Unfold
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 bg-white border border-slate-200 rounded overflow-hidden flex items-center justify-center p-2">
              <LiveDielineSvgPreview dieline={activeDieline} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function LoopCutExactForm({
  axis,
  min,
  max,
  onApply,
}: {
  axis: 'x' | 'z';
  min: number;
  max: number;
  onApply: (coord: number) => void;
}) {
  const [coord, setCoord] = useState(0);
  return (
    <div className="p-2.5 rounded border border-cyan-200 bg-cyan-50/50 space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-900">
          Exact Loop Cut ({axis.toUpperCase()} axis)
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          [{min.toFixed(0)} .. {max.toFixed(0)}] mm
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          step={1}
          value={coord}
          onChange={(e) => setCoord(parseFloat(e.target.value) || 0)}
          className="flex-1 px-2 py-1 border border-slate-300 rounded font-mono text-xs bg-white"
        />
        <button
          type="button"
          onClick={() => onApply(coord)}
          className="px-3 py-1 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded cursor-pointer"
        >
          Apply Cut
        </button>
      </div>
    </div>
  );
}

function LiveDielineSvgPreview({ dieline }: { dieline: GeneratedDieline }) {
  const { minX, minY, width, height } = dieline.sheetBounds;
  const vb = `${minX.toFixed(1)} ${minY.toFixed(1)} ${Math.max(20, width).toFixed(1)} ${Math.max(
    20,
    height
  ).toFixed(1)}`;
  const stroke = Math.max(0.35, Math.min(1.1, Math.max(width, height) * 0.0045));

  return (
    <svg viewBox={vb} className="w-full h-full max-h-[260px]" role="img" aria-label="Live compartment dieline preview">
      {dieline.entities.map((e, idx) => {
        if (e.kind === 'line') {
          const isCut = e.layer === 'CUT';
          return (
            <line
              key={idx}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke={isCut ? '#dc2626' : '#2563eb'}
              strokeWidth={stroke}
              strokeDasharray={isCut ? undefined : `${stroke * 3} ${stroke * 2}`}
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
              stroke="#dc2626"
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
              fontSize={Math.max(2.6, e.size)}
              textAnchor="middle"
              fill="#475569"
              fontFamily="monospace"
            >
              {e.text}
            </text>
          );
        }
        return null;
      })}
    </svg>
  );
}
