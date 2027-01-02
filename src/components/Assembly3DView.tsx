import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Play,
  Pause,
  RotateCcw,
  Box,
  Layers,
  Eye,
  Download,
  Palette,
  PackageOpen,
  Camera,
  Package,
  SlidersHorizontal,
  Grid3x3,
  Sun,
  Maximize2,
  PanelRightClose,
  PanelRightOpen,
  X,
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
import {
  BoxParams,
  CompartmentMeshState,
  CompartmentMode,
  DrawerCompartmentConfig,
  FoamDesignState,
  ImportedMeshMeta,
  PaperCompartmentBody,
  PaperFinish,
  PaperTrayConfig,
  SubContainerConfig,
  WrapDesignMap,
  WrapTargetId,
} from '../types/dieline';
import { formatDim } from '../engine/presets';
import { buildPaperTrayGroup3D, buildSubContainerGroup3D } from '../engine/insertAddons3d';
import {
  AxisViewDirection,
  CameraOrientationGizmo,
  CameraOrientationGizmoHandle,
} from './CameraOrientationGizmo';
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
  buildBox3DScene,
  Mat4,
  SlabSpec,
  transformNormal,
  transformPoint,
  UvQuad,
  Vec3,
} from '../engine/box3dGeometry';
import {
  computeFaceBasis3D,
  getCavityInteriorBounds,
  getFaceCutoutsInLocal2D,
  getSmallestEnclosingLoopIndex2D,
  isEdgeCoplanar,
} from '../engine/compartmentMeshEngine';
import {
  buildSolidifiedFaceGeometry,
  clipEdgeIntervalsOutsideCutouts3D,
  computeSheetSolidifyOffsets,
} from '../engine/compartmentSolidify';
import { buildFoamBooleanTiers } from '../engine/foamBooleanEngine';
import {
  getAvailableWrapTargets,
  getWrapTemplateLayout,
  renderWrapPrintMaskToCanvas,
  renderWrapTextureToCanvas,
} from '../engine/wrapUvEngine';
import {
  createPaperPbrTextures,
  createStudioSoftboxEnvironment,
  PaperPbrTextureSet,
} from '../engine/paperMaterials';
import {
  FC_STOCHASTIC_GLSL_COMMON,
  getFinishMacroNoiseStrength,
  getFinishPbrTextures,
  getFinishStochasticRotate,
  getFlatNormalTexture,
  getSurfaceFinishSpec,
  SURFACE_FINISH_LIST,
} from '../engine/surfaceTextures';
import {
  AaMode,
  AaPipelineController,
  createAaPipeline,
} from '../utils/threeAaComposer';
import {
  CLEAR_CACHES_EVENT,
  getMinFrameIntervalMs,
  useAppSettings,
  VSyncMode,
} from '../utils/appSettings';
import { CollapsiblePanel, PinnableDropdown } from './ui/CollapsiblePanel';
import { Freestyle3DPreview } from './Freestyle3DPreview';

interface Assembly3DViewProps {
  params: BoxParams;
  simProgress: number;
  onChangeSimProgress: React.Dispatch<React.SetStateAction<number>>;
  onExport3D: () => void;
  wrapDesigns: WrapDesignMap;
  onOpenWrapStudio: () => void;
  onChangeSurfaceFinish?: (finish: PaperFinish) => void;
  compartmentMode?: CompartmentMode;
  paperBodies?: PaperCompartmentBody[];
  paperMesh?: CompartmentMeshState;
  foamState?: FoamDesignState;
  drawerCompartments?: DrawerCompartmentConfig[];
  importedMeshes?: ImportedMeshMeta[];
  importedMeshObjectsRef?: React.MutableRefObject<Map<string, THREE.Group>>;
  subContainers?: SubContainerConfig[];
  paperTrays?: PaperTrayConfig[];
  compact?: boolean;
  onExpand3D?: () => void;
}

type OutlineMode = 'fine' | 'minimal' | 'off';
type CameraProjectionMode = 'persp' | 'ortho';

interface CameraPreset {
  label: string;
  yawDeg: number;
  pitchDeg: number;
  distFactor: number;
}

const CAMERA_PRESETS: CameraPreset[] = [
  { label: 'Iso', yawDeg: 36, pitchDeg: 28, distFactor: 1.48 },
  { label: 'Top', yawDeg: 0, pitchDeg: 86, distFactor: 1.45 },
  { label: 'Front', yawDeg: 0, pitchDeg: 10, distFactor: 1.45 },
  { label: 'Side', yawDeg: 90, pitchDeg: 12, distFactor: 1.45 },
  { label: 'Corner', yawDeg: 45, pitchDeg: 34, distFactor: 1.05 },
];

const FACE_ORDER: Array<{
  faceIdx: 0 | 1 | 2 | 3 | 4 | 5;
  idx: [number, number, number, number];
  isEdge: boolean;
}> = [
  { faceIdx: 0, idx: [0, 1, 2, 3], isEdge: false }, // Bottom (-Y)
  { faceIdx: 1, idx: [4, 7, 6, 5], isEdge: false }, // Top (+Y)
  { faceIdx: 2, idx: [0, 4, 5, 1], isEdge: true },  // Back (-Z)
  { faceIdx: 3, idx: [3, 2, 6, 7], isEdge: true },  // Front (+Z)
  { faceIdx: 4, idx: [0, 3, 7, 4], isEdge: true },  // Left (-X)
  { faceIdx: 5, idx: [1, 5, 6, 2], isEdge: true },  // Right (+X)
];

const SLAB_EDGE_PAIRS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const LOCAL_FACE_NORMALS: ReadonlyArray<Vec3> = [
  { x: 0, y: -1, z: 0 }, // 0: Bottom (-Y)
  { x: 0, y: 1, z: 0 },  // 1: Top (+Y)
  { x: 0, y: 0, z: -1 }, // 2: Back (-Z)
  { x: 0, y: 0, z: 1 },  // 3: Front (+Z)
  { x: -1, y: 0, z: 0 }, // 4: Left (-X)
  { x: 1, y: 0, z: 0 },  // 5: Right (+X)
];

function bilerpUv(corners: UvQuad, s: number, t: number): [number, number] {
  const w00 = (1 - s) * (1 - t);
  const w10 = s * (1 - t);
  const w11 = s * t;
  const w01 = (1 - s) * t;
  return [
    corners[0][0] * w00 + corners[1][0] * w10 + corners[2][0] * w11 + corners[3][0] * w01,
    corners[0][1] * w00 + corners[1][1] * w10 + corners[2][1] * w11 + corners[3][1] * w01,
  ];
}

interface BevelEdgeTopology {
  cornerA: number;
  cornerB: number;
  faceA: 0 | 1 | 2 | 3 | 4 | 5;
  slotA0: number;
  slotA1: number;
  faceB: 0 | 1 | 2 | 3 | 4 | 5;
  slotB0: number;
  slotB1: number;
  outwardLocal: Vec3;
}

interface BevelCornerTopology {
  corner: number;
  faces: Array<{ faceIdx: 0 | 1 | 2 | 3 | 4 | 5; slot: number }>;
  outwardLocal: Vec3;
}

const { BEVEL_EDGES, BEVEL_CORNERS } = (() => {
  const edges: BevelEdgeTopology[] = [];
  const edgeMap = new Map<
    string,
    Array<{ faceIdx: 0 | 1 | 2 | 3 | 4 | 5; slot0: number; slot1: number }>
  >();

  for (const f of FACE_ORDER) {
    for (let s = 0; s < 4; s++) {
      const sNext = (s + 1) % 4;
      const ca = f.idx[s];
      const cb = f.idx[sNext];
      const minC = Math.min(ca, cb);
      const maxC = Math.max(ca, cb);
      const key = `${minC}:${maxC}`;
      let list = edgeMap.get(key);
      if (!list) {
        list = [];
        edgeMap.set(key, list);
      }
      list.push({
        faceIdx: f.faceIdx,
        slot0: ca === minC ? s : sNext,
        slot1: ca === minC ? sNext : s,
      });
    }
  }

  edgeMap.forEach((list, key) => {
    if (list.length !== 2) return;
    const [caStr, cbStr] = key.split(':');
    const a = list[0];
    const b = list[1];
    const nA = LOCAL_FACE_NORMALS[a.faceIdx];
    const nB = LOCAL_FACE_NORMALS[b.faceIdx];
    edges.push({
      cornerA: Number(caStr),
      cornerB: Number(cbStr),
      faceA: a.faceIdx,
      slotA0: a.slot0,
      slotA1: a.slot1,
      faceB: b.faceIdx,
      slotB0: b.slot0,
      slotB1: b.slot1,
      outwardLocal: { x: nA.x + nB.x, y: nA.y + nB.y, z: nA.z + nB.z },
    });
  });

  const corners: BevelCornerTopology[] = [];
  for (let c = 0; c < 8; c++) {
    const faces: Array<{ faceIdx: 0 | 1 | 2 | 3 | 4 | 5; slot: number }> = [];
    let ox = 0;
    let oy = 0;
    let oz = 0;
    for (const f of FACE_ORDER) {
      const slot = f.idx.indexOf(c);
      if (slot >= 0) {
        faces.push({ faceIdx: f.faceIdx, slot });
        const n = LOCAL_FACE_NORMALS[f.faceIdx];
        ox += n.x;
        oy += n.y;
        oz += n.z;
      }
    }
    corners.push({ corner: c, faces, outwardLocal: { x: ox, y: oy, z: oz } });
  }

  return { BEVEL_EDGES: edges, BEVEL_CORNERS: corners };
})();

function mat4ToThree(m: Mat4, out: THREE.Matrix4): THREE.Matrix4 {
  return out.set(
    m[0], m[1], m[2], m[3],
    m[4], m[5], m[6], m[7],
    m[8], m[9], m[10], m[11],
    m[12], m[13], m[14], m[15]
  );
}

function disposeObjectChildren(group: THREE.Group, preserveMaterials = true) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      if (!preserveMaterials) {
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      }
    });
  }
}

export function Assembly3DView(props: Assembly3DViewProps) {
  if (props.compact) {
    return <Freestyle3DPreview {...props} />;
  }
  return <FullAssembly3DView {...props} />;
}

function FullAssembly3DView({
  params,
  simProgress,
  onChangeSimProgress,
  onExport3D,
  wrapDesigns,
  onOpenWrapStudio,
  onChangeSurfaceFinish,
  compartmentMode = 'paper',
  paperBodies,
  paperMesh,
  foamState,
  drawerCompartments,
  importedMeshes = [],
  importedMeshObjectsRef,
  subContainers = [],
  paperTrays = [],
  compact = false,
  onExpand3D,
}: Assembly3DViewProps) {
  const [isXlViewport, setIsXlViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)');
    const onChange = () => {
      setIsXlViewport(mq.matches);
      if (!mq.matches) {
        setInspectorOpen(false);
      }
    };
    setIsXlViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<0.5 | 1 | 2>(1);
  const [wireframe, setWireframe] = useState(false);
  const [outlineMode, setOutlineMode] = useState<OutlineMode>('off');
  const [showPaperCraftLines, setShowPaperCraftLines] = useState(true);
  const [projectionMode, setProjectionMode] = useState<CameraProjectionMode>(() =>
    loadPreferredCameraProjection() === 'orthographic' ? 'ortho' : 'persp'
  );
  const [showFlapsHighlight, setShowFlapsHighlight] = useState(true);
  const [showWrapArtwork, setShowWrapArtwork] = useState(true);
  const [showCompartment, setShowCompartment] = useState(true);
  const [showProducts, setShowProducts] = useState(true);
  const [hideLidForPeek, setHideLidForPeek] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [textureRevision, setTextureRevision] = useState(0);
  const [surfaceTexRev, setSurfaceTexRev] = useState(0);
  const [shellFinish, setShellFinish] = useState<PaperFinish>(() => {
    try {
      const saved = localStorage.getItem('foldcraft_shell_finish_v1');
      if (saved) return getSurfaceFinishSpec(saved).id;
    } catch {
      // ignore storage errors
    }
    return 'cardboard';
  });
  const [webglError, setWebglError] = useState<string | null>(null);
  const { settings } = useAppSettings();
  const aaMode: AaMode = settings.antiAliasing;
  const [studio, setStudio] = useState<StudioSceneSettings>(loadInitialStudioSettings);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const wrapTexturesRef = useRef<Map<WrapTargetId, THREE.CanvasTexture>>(new Map());
  const printMaskTexturesRef = useRef<Map<WrapTargetId, THREE.CanvasTexture>>(new Map());
  const wrapMaterialsRef = useRef<Map<WrapTargetId, THREE.MeshPhysicalMaterial>>(new Map());
  const gizmoRef = useRef<CameraOrientationGizmoHandle | null>(null);
  const [cameraPresetState, setCameraPresetState] = useState<{
    active: 'iso' | 'corner' | AxisViewDirection;
    topDir: '+y' | '-y';
    frontDir: '+z' | '-z';
    sideDir: '+x' | '-x';
  }>({
    active: 'iso',
    topDir: '+y',
    frontDir: '+z',
    sideDir: '+x',
  });

  const T = params.boardThickness;
  const clear = params.fitClearance;
  const isVGroove = params.creaseMethod === 'v-groove';

  const {
    slabs: rawSlabs,
    hinges,
    sceneScaleRef,
    wallFoldRad,
    flapFoldRad,
    cavityRootTransform,
    drawerCavityTransforms,
    cordHandles = [],
  } = useMemo(
    () => buildBox3DScene(params, simProgress, showFlapsHighlight),
    [params, simProgress, showFlapsHighlight]
  );

  const slabs = useMemo(() => {
    if (!hideLidForPeek) return rawSlabs;
    return rawSlabs.filter(
      (s) =>
        s.partGroup !== 'lid' &&
        s.partGroup !== 'sleeve' &&
        s.objectName !== 'CASE_01_FrontLid' &&
        s.objectName !== 'CASE_01_MagneticFlap'
    );
  }, [rawSlabs, hideLidForPeek]);

  const threeCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    aaPipeline: AaPipelineController;
    scene: THREE.Scene;
    perspCam: THREE.PerspectiveCamera;
    orthoCam: THREE.OrthographicCamera;
    activeCam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
    controls: OrbitControls;
    boxGroup: THREE.Group;
    outlineGroup: THREE.Group;
    hingeGroup: THREE.Group;
    cavityGroup: THREE.Group;
    productsGroup: THREE.Group;
    floorMesh: THREE.Mesh;
    floorMat: THREE.ShadowMaterial;
    depthFloor: DepthFloorHandle;
    bgGradientTex: THREE.DataTexture;
    gridHelper: THREE.GridHelper;
    hemiLight: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    boardMat: THREE.MeshPhysicalMaterial;
    paperMat: THREE.MeshPhysicalMaterial;
    dynamicPaperMaterials: THREE.Material[];
    foamMat: THREE.MeshPhysicalMaterial;
    foamFloorMat: THREE.MeshPhysicalMaterial;
    paperPbr: PaperPbrTextureSet;
    boardLineMat: THREE.LineBasicMaterial;
    flapLineMat: THREE.LineBasicMaterial;
    compEdgeMat: THREE.LineBasicMaterial;
    paperCutMat: THREE.LineBasicMaterial;
    paperCreaseMat: THREE.LineBasicMaterial;
    hingeLineMat: THREE.LineDashedMaterial;
    bagCreaseLineMat: THREE.LineDashedMaterial;
    bagFoldLineMat: THREE.LineDashedMaterial;
    pmremGen: THREE.PMREMGenerator;
    envRt: THREE.WebGLRenderTarget;
    isSoftwareGl: boolean;
    camAnim: {
      goalPos: THREE.Vector3;
      goalTarget: THREE.Vector3;
    } | null;
    baseCamDist: number;
    lastScaleRef: number;
    requestRender: () => void;
    syncOrthoFrustum: (w: number, h: number) => void;
  } | null>(null);

  const animTargetRef = useRef<number | null>(null);
  const projectionModeRef = useRef<CameraProjectionMode>(projectionMode);
  projectionModeRef.current = projectionMode;
  const aaModeRef = useRef<AaMode>(aaMode);
  aaModeRef.current = aaMode;
  const vsyncModeRef = useRef<VSyncMode>(settings.vsyncMode);
  vsyncModeRef.current = settings.vsyncMode;
  const pixelRatioCapRef = useRef<number>(settings.pixelRatioCap);
  pixelRatioCapRef.current = settings.pixelRatioCap;
  const shadowsEnabledRef = useRef<boolean>(settings.shadowsEnabled);
  shadowsEnabledRef.current = settings.shadowsEnabled;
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

  // Initialize Three.js Studio Renderer, Lighting, Environment, and OrbitControls
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context could not be initialized.');
      return;
    }

    const glCtx = renderer.getContext();
    const dbgInfo = glCtx.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbgInfo
      ? String(glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(glCtx.getParameter(glCtx.RENDERER) || '');
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|software|mesa/i.test(rendererStr);

    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.round(rect.width || 960));
    const initH = Math.max(1, Math.round(rect.height || 600));

    const initStudio = studioRef.current;
    const isLightPreview = isSoftwareGl || compact;
    renderer.setPixelRatio(
      isLightPreview ? 1 : Math.min(window.devicePixelRatio || 1, pixelRatioCapRef.current)
    );
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initStudio.exposure;
    renderer.shadowMap.enabled = !isLightPreview && shadowsEnabledRef.current;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgGradientTex = createSceneBackgroundGradientTexture(
      initStudio.bgColor,
      initStudio.bgColor2
    );
    scene.background = bgGradientTex;
    scene.fog = initStudio.fogEnabled
      ? new THREE.Fog(initStudio.bgColor2, sceneScaleRef * 5.2, sceneScaleRef * 14)
      : null;

    const pmremGen = new THREE.PMREMGenerator(renderer);
    const envRt = createStudioSoftboxEnvironment(pmremGen);
    scene.environment = envRt.texture;
    scene.environmentIntensity = initStudio.envIntensity;

    const aspect = initW / initH;
    const perspCam = new THREE.PerspectiveCamera(
      36,
      aspect,
      Math.max(3, sceneScaleRef * 0.04),
      Math.max(2500, sceneScaleRef * 8)
    );
    const orthoCam = new THREE.OrthographicCamera(
      -200 * aspect,
      200 * aspect,
      200,
      -200,
      -sceneScaleRef * 4,
      sceneScaleRef * 6
    );
    const activeCam = projectionModeRef.current === 'ortho' ? orthoCam : perspCam;

    const baseCamDist = Math.max(240, sceneScaleRef * 1.48);
    const initYaw = THREE.MathUtils.degToRad(36);
    const initPitch = THREE.MathUtils.degToRad(28);
    const initPos = new THREE.Vector3(
      baseCamDist * Math.cos(initPitch) * Math.sin(initYaw),
      baseCamDist * Math.sin(initPitch),
      baseCamDist * Math.cos(initPitch) * Math.cos(initYaw)
    );
    perspCam.position.copy(initPos);
    orthoCam.position.copy(initPos);

    const aaPipeline = createAaPipeline(
      renderer,
      scene,
      activeCam,
      initW,
      initH,
      isLightPreview,
      compact ? 'off' : aaModeRef.current,
      {
        enabled: !compact,
        radius: Math.max(10, Math.min(44, sceneScaleRef * 0.14)),
        intensity: 0.54,
      }
    );

    const controls = new OrbitControls(activeCam, renderer.domElement);
    controls.target.set(0, 12, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.085;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.78;
    controls.zoomSpeed = 0.92;
    controls.panSpeed = 0.85;
    controls.minDistance = Math.max(30, sceneScaleRef * 0.22);
    controls.maxDistance = Math.max(2000, sceneScaleRef * 6.5);
    controls.maxPolarAngle = Math.PI;
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x383838, initStudio.ambientIntensity);
    scene.add(hemiLight);

    const az = THREE.MathUtils.degToRad(initStudio.keyAzimuthDeg);
    const el = THREE.MathUtils.degToRad(initStudio.keyElevationDeg);
    const lightDist = sceneScaleRef * 1.8;
    const keyLight = new THREE.DirectionalLight(initStudio.keyColor, initStudio.keyIntensity);
    keyLight.position.set(
      lightDist * Math.cos(el) * Math.sin(az),
      lightDist * Math.sin(el),
      lightDist * Math.cos(el) * Math.cos(az)
    );
    keyLight.castShadow = !isLightPreview && shadowsEnabledRef.current;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.radius = initStudio.shadowRadius;
    keyLight.shadow.bias = -0.00018;
    keyLight.shadow.normalBias = 0.045;
    const sc = sceneScaleRef * 1.25;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = sceneScaleRef * 5;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef1f5, initStudio.fillIntensity);
    fillLight.position.set(
      -lightDist * 0.72 * Math.cos(el * 0.65) * Math.sin(az + 0.9),
      lightDist * 0.48,
      -lightDist * 0.72 * Math.cos(el * 0.65) * Math.cos(az + 0.9)
    );
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, initStudio.rimIntensity);
    rimLight.position.set(
      -lightDist * 0.8 * Math.sin(az),
      lightDist * 0.65,
      -lightDist * 0.8 * Math.cos(az)
    );
    scene.add(rimLight);

    const depthFloor = createDepthMappedFloor(Math.max(1200, sceneScaleRef * 5.2));
    depthFloor.update({
      color1Hex: initStudio.bgColor,
      color2Hex: initStudio.bgColor2,
      keyAzimuthDeg: initStudio.keyAzimuthDeg,
      keyIntensity: initStudio.keyIntensity,
      ambientIntensity: initStudio.ambientIntensity,
      radius: Math.max(1200, sceneScaleRef * 5.2),
      centerY: -0.42,
    });
    scene.add(depthFloor.mesh);

    const floorGeo = new THREE.PlaneGeometry(8000, 8000);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ opacity: initStudio.shadowOpacity });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.35;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridSize = Math.max(800, Math.ceil((sceneScaleRef * 2.5) / 50) * 50);
    const gridHelper = new THREE.GridHelper(gridSize, 28, 0x6f6556, 0x4d463c);
    gridHelper.position.y = -0.6;
    gridHelper.visible = initStudio.showGrid;
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.55;
      m.depthWrite = false;
    });
    scene.add(gridHelper);

    const boxGroup = new THREE.Group();
    const outlineGroup = new THREE.Group();
    const hingeGroup = new THREE.Group();
    const cavityGroup = new THREE.Group();
    const productsGroup = new THREE.Group();
    cavityGroup.add(productsGroup);
    scene.add(boxGroup, outlineGroup, hingeGroup, cavityGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const paperPbr = createPaperPbrTextures(maxAniso);

    const initShellSpec = getSurfaceFinishSpec(shellFinish);
    const boardMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initShellSpec.swatchHex),
      vertexColors: false,
      roughness: initShellSpec.baseRoughness,
      normalMap: getFlatNormalTexture(),
      normalScale: new THREE.Vector2(0, 0),
      metalness: 0.0,
      ior: initShellSpec.ior,
      specularIntensity: initShellSpec.specularIntensity,
      clearcoat: initShellSpec.clearcoat,
      clearcoatRoughness: initShellSpec.clearcoatRoughness,
      sheen: initStudio.paperSheen * initShellSpec.sheen * 3.0,
      sheenRoughness: initShellSpec.sheenRoughness,
      sheenColor: new THREE.Color('#f4efe6'),
      envMapIntensity: initStudio.envIntensity,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const fcBoardUniforms = {
      uBoardHasTex: { value: initShellSpec.textureUrl ? 1.0 : 0.0 },
      uBoardStochRotate: { value: getFinishStochasticRotate(shellFinish) },
      uBoardMacroStrength: { value: getFinishMacroNoiseStrength(shellFinish) },
    };
    boardMat.userData.fcBoardUniforms = fcBoardUniforms;
    boardMat.customProgramCacheKey = () => 'foldcraft-board-stochastic-v1';
    boardMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, fcBoardUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uBoardHasTex;
uniform float uBoardStochRotate;
uniform float uBoardMacroStrength;
${FC_STOCHASTIC_GLSL_COMMON}`
        )
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
  vec2 fcBoardUv = vMapUv;
  vec2 fcBoardDdx = dFdx(fcBoardUv);
  vec2 fcBoardDdy = dFdy(fcBoardUv);
  FcStoch fcBoardSt;
  if (uBoardHasTex > 0.5) {
    fcBoardSt = fcBuildStoch(fcBoardUv, fcBoardDdx, fcBoardDdy, uBoardStochRotate);
    vec3 fcBoardCol = fcStochColor(map, fcBoardSt, uBoardStochRotate > 0.5 ? 0.65 : 0.35);
    fcBoardCol *= clamp(1.0 + fcBoardSt.macro * uBoardMacroStrength * 0.55, 0.84, 1.16);
    diffuseColor.rgb *= fcBoardCol;
  } else {
    vec4 sampledDiffuseColor = texture2D( map, vMapUv );
    diffuseColor *= sampledDiffuseColor;
  }
#endif`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  #ifdef USE_MAP
    if (uBoardHasTex > 0.5) {
      float fcBoardR = fcStochGreen(roughnessMap, fcBoardSt, uBoardStochRotate > 0.5 ? 0.55 : 0.25);
      roughnessFactor *= clamp(fcBoardR + fcBoardSt.macro * uBoardMacroStrength * 0.28, 0.06, 0.99);
    } else {
      vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
      roughnessFactor *= texelRoughness.g;
    }
  #else
    vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
    roughnessFactor *= texelRoughness.g;
  #endif
#endif`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_TANGENTSPACE
  vec3 mapN;
  #ifdef USE_MAP
    if (uBoardHasTex > 0.5) {
      vec2 fcBNxy = fcStochNormalXY(normalMap, fcBoardSt, uBoardStochRotate > 0.5 ? 0.65 : 0.3);
      mapN = vec3(fcBNxy, 1.0);
    } else {
      mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
      #if defined( USE_PACKED_NORMALMAP )
        mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
      #endif
    }
  #else
    mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
    #if defined( USE_PACKED_NORMALMAP )
      mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
    #endif
  #endif
  mapN.xy *= normalScale;
  normal = normalize( tbn * mapN );
#endif`
        );
    };
    const paperMat = new THREE.MeshPhysicalMaterial({
      color: 0xfaf7ef,
      roughness: 0.82,
      metalness: 0.0,
      ior: 1.45,
      specularIntensity: 0.14,
      sheen: initStudio.paperSheen * 0.45,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color('#f7f2e8'),
      envMapIntensity: initStudio.envIntensity,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const foamMat = new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      roughness: 0.96,
      metalness: 0.0,
      specularIntensity: 0.1,
      sheen: 0.04,
      sheenRoughness: 0.92,
      envMapIntensity: initStudio.envIntensity * 0.7,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const foamFloorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.97,
      metalness: 0.0,
      specularIntensity: 0.08,
      envMapIntensity: initStudio.envIntensity * 0.65,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    const boardLineMat = new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const flapLineMat = new THREE.LineBasicMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const compEdgeMat = new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const paperCutMat = new THREE.LineBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const paperCreaseMat = new THREE.LineBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const hingeLineMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 4,
      gapSize: 3,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const bagCreaseLineMat = new THREE.LineDashedMaterial({
      color: 0x2563eb,
      dashSize: 5.5,
      gapSize: 3.2,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const bagFoldLineMat = new THREE.LineDashedMaterial({
      color: 0x7c3aed,
      dashSize: 2.6,
      gapSize: 2.0,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const syncOrthoFrustum = (w: number, h: number) => {
      const ctx = threeCtxRef.current;
      const cam = ctx ? ctx.activeCam : perspCam;
      const target = controls.target;
      const dist = Math.max(20, cam.position.distanceTo(target));
      const halfH = dist * Math.tan(THREE.MathUtils.degToRad(perspCam.fov * 0.5));
      const halfW = halfH * (w / Math.max(1, h));
      orthoCam.left = -halfW;
      orthoCam.right = halfW;
      orthoCam.top = halfH;
      orthoCam.bottom = -halfH;
      orthoCam.near = -sceneScaleRef * 4;
      orthoCam.far = sceneScaleRef * 6;
      orthoCam.updateProjectionMatrix();
    };
    if (activeCam === orthoCam) {
      syncOrthoFrustum(initW, initH);
    }

    let rafId = 0;
    let swTimer = 0;
    let pendingRender = false;
    let lastClock = performance.now();
    let lastRenderMs = 0;
    let lastZoomReported = 100;

    const tmpPos = new THREE.Vector3();
    const tmpTarget = new THREE.Vector3();

    const renderFrame = (now: number) => {
      rafId = 0;
      pendingRender = false;
      const ctx = threeCtxRef.current;
      if (!ctx) return;

      const minInterval = getMinFrameIntervalMs(vsyncModeRef.current);
      if (minInterval > 0 && lastRenderMs > 0 && now - lastRenderMs < minInterval - 0.5) {
        scheduleNext();
        return;
      }

      const dt = Math.min(0.05, (now - lastClock) / 1000);
      lastClock = now;
      lastRenderMs = now;

      let needsMore = false;
      if (ctx.camAnim) {
        const lambda = 11;
        ctx.activeCam.position.x = THREE.MathUtils.damp(
          ctx.activeCam.position.x,
          ctx.camAnim.goalPos.x,
          lambda,
          dt
        );
        ctx.activeCam.position.y = THREE.MathUtils.damp(
          ctx.activeCam.position.y,
          ctx.camAnim.goalPos.y,
          lambda,
          dt
        );
        ctx.activeCam.position.z = THREE.MathUtils.damp(
          ctx.activeCam.position.z,
          ctx.camAnim.goalPos.z,
          lambda,
          dt
        );
        ctx.controls.target.x = THREE.MathUtils.damp(
          ctx.controls.target.x,
          ctx.camAnim.goalTarget.x,
          lambda,
          dt
        );
        ctx.controls.target.y = THREE.MathUtils.damp(
          ctx.controls.target.y,
          ctx.camAnim.goalTarget.y,
          lambda,
          dt
        );
        ctx.controls.target.z = THREE.MathUtils.damp(
          ctx.controls.target.z,
          ctx.camAnim.goalTarget.z,
          lambda,
          dt
        );

        const posErr = ctx.activeCam.position.distanceTo(ctx.camAnim.goalPos);
        const tgtErr = ctx.controls.target.distanceTo(ctx.camAnim.goalTarget);
        if (posErr < 0.25 && tgtErr < 0.25) {
          ctx.activeCam.position.copy(ctx.camAnim.goalPos);
          ctx.controls.target.copy(ctx.camAnim.goalTarget);
          ctx.camAnim = null;
        } else {
          needsMore = true;
        }
      }

      tmpPos.copy(ctx.activeCam.position);
      tmpTarget.copy(ctx.controls.target);

      const dampingChanged = ctx.controls.update();
      if (ctx.activeCam === ctx.orthoCam) {
        const domRect = renderer.domElement.getBoundingClientRect();
        syncOrthoFrustum(domRect.width || initW, domRect.height || initH);
      }

      const curDist = Math.max(10, ctx.activeCam.position.distanceTo(ctx.controls.target));
      const zPct = Math.round((ctx.baseCamDist / curDist) * 100);
      if (Math.abs(zPct - lastZoomReported) >= 2) {
        lastZoomReported = zPct;
        setZoomPercent(zPct);
      }

      if (compact) {
        ctx.renderer.render(ctx.scene, ctx.activeCam);
      } else {
        ctx.aaPipeline.render(ctx.activeCam);
        gizmoRef.current?.syncQuaternion(ctx.activeCam.quaternion);
      }

      const moved =
        tmpPos.distanceToSquared(ctx.activeCam.position) > 1e-4 ||
        tmpTarget.distanceToSquared(ctx.controls.target) > 1e-4;
      if (needsMore || (dampingChanged && moved)) {
        scheduleNext();
      }
    };

    const scheduleNext = () => {
      if (pendingRender) return;
      pendingRender = true;
      if (isSoftwareGl) {
        swTimer = window.setTimeout(() => {
          swTimer = 0;
          rafId = requestAnimationFrame(renderFrame);
        }, 16);
      } else if (vsyncModeRef.current === 'uncapped') {
        swTimer = window.setTimeout(() => {
          swTimer = 0;
          renderFrame(performance.now());
        }, 0);
      } else {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handleControlStart = () => {
      if (threeCtxRef.current) {
        threeCtxRef.current.camAnim = null;
      }
    };
    const handleControlChange = () => {
      scheduleNext();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D viewport context was lost.');
    };
    const handleRestored = () => {
      setWebglError(null);
      scheduleNext();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    let resizeRaf = 0;
    let compactResizeTimer = 0;
    const applyResize = () => {
      const r = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      if (w < 8 || h < 8) return;
      renderer.setSize(w, h);
      if (!compact) aaPipeline.resize(w, h);
      perspCam.aspect = w / h;
      perspCam.updateProjectionMatrix();
      syncOrthoFrustum(w, h);
      scheduleNext();
    };
    const ro = new ResizeObserver(() => {
      if (compact) {
        if (compactResizeTimer) window.clearTimeout(compactResizeTimer);
        compactResizeTimer = window.setTimeout(() => {
          compactResizeTimer = 0;
          applyResize();
        }, 90);
        return;
      }
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        applyResize();
      });
    });
    ro.observe(container);

    threeCtxRef.current = {
      renderer,
      aaPipeline,
      scene,
      perspCam,
      orthoCam,
      activeCam,
      controls,
      boxGroup,
      outlineGroup,
      hingeGroup,
      cavityGroup,
      productsGroup,
      floorMesh,
      floorMat,
      depthFloor,
      bgGradientTex,
      gridHelper,
      hemiLight,
      keyLight,
      fillLight,
      rimLight,
      boardMat,
      paperMat,
      dynamicPaperMaterials: [],
      foamMat,
      foamFloorMat,
      paperPbr,
      boardLineMat,
      flapLineMat,
      compEdgeMat,
      paperCutMat,
      paperCreaseMat,
      hingeLineMat,
      bagCreaseLineMat,
      bagFoldLineMat,
      pmremGen,
      envRt,
      isSoftwareGl,
      camAnim: null,
      baseCamDist,
      lastScaleRef: sceneScaleRef,
      requestRender: scheduleNext,
      syncOrthoFrustum,
    };

    scheduleNext();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (swTimer) clearTimeout(swTimer);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (compactResizeTimer) clearTimeout(compactResizeTimer);
      ro.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);

      disposeObjectChildren(boxGroup, true);
      disposeObjectChildren(outlineGroup, true);
      disposeObjectChildren(hingeGroup, true);
      productsGroup.clear();
      disposeObjectChildren(cavityGroup, true);
      floorGeo.dispose();
      floorMat.dispose();
      depthFloor.dispose();
      bgGradientTex.dispose();
      gridHelper.geometry.dispose();
      gridMats.forEach((m) => m.dispose());

      boardMat.dispose();
      paperMat.dispose();
      threeCtxRef.current?.dynamicPaperMaterials.forEach((m) => m.dispose());
      foamMat.dispose();
      foamFloorMat.dispose();
      paperPbr.dispose();
      boardLineMat.dispose();
      flapLineMat.dispose();
      compEdgeMat.dispose();
      paperCutMat.dispose();
      paperCreaseMat.dispose();
      hingeLineMat.dispose();
      bagCreaseLineMat.dispose();
      bagFoldLineMat.dispose();

      wrapMaterialsRef.current.forEach((m) => m.dispose());
      wrapMaterialsRef.current.clear();
      wrapTexturesRef.current.forEach((t) => t.dispose());
      wrapTexturesRef.current.clear();
      printMaskTexturesRef.current.forEach((t) => t.dispose());
      printMaskTexturesRef.current.clear();

      aaPipeline.dispose();
      envRt.dispose();
      pmremGen.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      threeCtxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Runtime Anti-Aliasing mode switcher synced from App Settings
  useEffect(() => {
    const ctx = threeCtxRef.current;
    if (!ctx || compact) return;
    ctx.aaPipeline.setMode(aaMode);
    ctx.requestRender();
  }, [aaMode, compact]);

  // Sync pixel ratio cap, shadows, and V-Sync mode from App Settings
  useEffect(() => {
    const ctx = threeCtxRef.current;
    if (!ctx) return;
    const isLightPreview = ctx.isSoftwareGl || compact;
    const nextPr = isLightPreview ? 1 : Math.min(window.devicePixelRatio || 1, settings.pixelRatioCap);
    ctx.renderer.setPixelRatio(nextPr);
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || 960));
    const h = Math.max(1, Math.round(rect.height || 600));
    if (!compact) {
      ctx.aaPipeline.resize(w, h);
    }
    const enableShadows = !isLightPreview && settings.shadowsEnabled;
    ctx.renderer.shadowMap.enabled = enableShadows;
    ctx.keyLight.castShadow = enableShadows;
    ctx.floorMesh.visible = enableShadows;
    ctx.requestRender();
  }, [settings.pixelRatioCap, settings.shadowsEnabled, settings.vsyncMode, compact]);

  // Clear decoded artwork image caches when user clears transient caches in Settings
  useEffect(() => {
    const onClear = () => {
      imageCacheRef.current.clear();
    };
    window.addEventListener(CLEAR_CACHES_EVENT, onClear);
    return () => window.removeEventListener(CLEAR_CACHES_EVENT, onClear);
  }, []);

  // Live Studio Scene, Background, Grid, Lighting, Shadows & Exposure sync
  useEffect(() => {
    const ctx = threeCtxRef.current;
    if (!ctx) return;

    updateSceneBackgroundGradientTexture(
      ctx.bgGradientTex,
      studio.bgColor,
      studio.bgColor2
    );
    ctx.scene.fog = studio.fogEnabled
      ? new THREE.Fog(studio.bgColor2, sceneScaleRef * 5.2, sceneScaleRef * 14)
      : null;
    ctx.scene.environmentIntensity = studio.envIntensity;
    ctx.renderer.toneMappingExposure = studio.exposure;

    ctx.gridHelper.visible = studio.showGrid;
    const isLightBg = isLightHexColor(studio.bgColor2);
    const gridMats = Array.isArray(ctx.gridHelper.material)
      ? ctx.gridHelper.material
      : [ctx.gridHelper.material];
    if (gridMats.length >= 2) {
      (gridMats[0] as THREE.LineBasicMaterial).color.setHex(isLightBg ? 0x64748b : 0x5c5c5c);
      (gridMats[1] as THREE.LineBasicMaterial).color.setHex(isLightBg ? 0x94a3b8 : 0x3a3a3a);
      gridMats.forEach((m) => {
        m.opacity = isLightBg ? 0.42 : 0.55;
      });
    } else if (gridMats[0]) {
      (gridMats[0] as THREE.LineBasicMaterial).color.setHex(isLightBg ? 0x64748b : 0x525252);
    }

    ctx.hemiLight.intensity = studio.ambientIntensity;
    ctx.hemiLight.color.set(isLightBg ? 0xffffff : 0xf4f6f8);
    ctx.hemiLight.groundColor.set(isLightBg ? 0x9ca3af : 0x2e2e2e);

    const az = THREE.MathUtils.degToRad(studio.keyAzimuthDeg);
    const el = THREE.MathUtils.degToRad(studio.keyElevationDeg);
    const lightDist = sceneScaleRef * 1.8;
    ctx.keyLight.color.set(studio.keyColor);
    ctx.keyLight.intensity = studio.keyIntensity;
    ctx.keyLight.position.set(
      lightDist * Math.cos(el) * Math.sin(az),
      lightDist * Math.sin(el),
      lightDist * Math.cos(el) * Math.cos(az)
    );
    ctx.keyLight.shadow.radius = studio.shadowRadius;
    ctx.keyLight.shadow.bias = -0.00018;
    ctx.keyLight.shadow.normalBias = 0.045;

    ctx.fillLight.intensity = studio.fillIntensity;
    ctx.fillLight.position.set(
      -lightDist * 0.72 * Math.cos(el * 0.65) * Math.sin(az + 0.9),
      lightDist * 0.48,
      -lightDist * 0.72 * Math.cos(el * 0.65) * Math.cos(az + 0.9)
    );

    ctx.rimLight.intensity = studio.rimIntensity;
    ctx.rimLight.position.set(
      -lightDist * 0.8 * Math.sin(az),
      lightDist * 0.65,
      -lightDist * 0.8 * Math.cos(az)
    );

    ctx.floorMat.opacity = studio.shadowOpacity;
    ctx.depthFloor.update({
      color1Hex: studio.bgColor,
      color2Hex: studio.bgColor2,
      keyAzimuthDeg: studio.keyAzimuthDeg,
      keyIntensity: studio.keyIntensity,
      ambientIntensity: studio.ambientIntensity,
      radius: Math.max(1200, sceneScaleRef * 5.2),
      centerY: ctx.floorMesh.position.y - 0.08,
    });

    const activeShellSpec = getSurfaceFinishSpec(shellFinish);
    ctx.boardMat.envMapIntensity =
      activeShellSpec.clearcoat > 0.15 ? studio.envIntensity * 1.18 : studio.envIntensity;
    ctx.boardMat.sheen = Math.min(1, activeShellSpec.sheen * (studio.paperSheen / 0.14 || 1));
    ctx.paperMat.envMapIntensity = studio.envIntensity;
    ctx.paperMat.sheen = studio.paperSheen * 0.45;
    ctx.dynamicPaperMaterials.forEach((m) => {
      const pm = m as THREE.MeshPhysicalMaterial;
      if (typeof pm.sheen === 'number' && !pm.userData?.isGrommet) {
        pm.sheen = studio.paperSheen * 0.45;
      }
      pm.envMapIntensity = studio.envIntensity;
    });
    ctx.foamMat.envMapIntensity = studio.envIntensity * 0.7;
    ctx.foamFloorMat.envMapIntensity = studio.envIntensity * 0.65;
    wrapMaterialsRef.current.forEach((mat) => {
      const finId = (mat.userData?.fcFinishId as PaperFinish | undefined) ?? 'matte';
      const finSpec = getSurfaceFinishSpec(finId);
      const isGlossyFinish = finSpec.clearcoat > 0.12 || finSpec.baseRoughness < 0.45;
      mat.envMapIntensity =
        isGlossyFinish || studio.printGloss > 0.25
          ? studio.envIntensity * 1.18
          : studio.envIntensity;
      const u = mat.userData?.fcUniforms as
        | {
            uPrintRoughness: { value: number };
            uPrintGloss: { value: number };
            uPrintRelief: { value: number };
            uPaperSheen: { value: number };
            uBaseClearcoat: { value: number };
            uBaseClearcoatRoughness: { value: number };
          }
        | undefined;
      if (u) {
        u.uPrintRoughness.value = studio.printRoughness;
        u.uPrintGloss.value = studio.printGloss;
        u.uPrintRelief.value = studio.printRelief;
        u.uPaperSheen.value = Math.min(1, finSpec.sheen * (studio.paperSheen / 0.14 || 1));
        u.uBaseClearcoat.value = finSpec.clearcoat;
        u.uBaseClearcoatRoughness.value = finSpec.clearcoatRoughness;
      }
    });

    if (Math.abs(ctx.lastScaleRef - sceneScaleRef) > 1) {
      ctx.lastScaleRef = sceneScaleRef;
      ctx.baseCamDist = Math.max(240, sceneScaleRef * 1.48);
      ctx.perspCam.near = Math.max(3, sceneScaleRef * 0.04);
      ctx.perspCam.far = Math.max(2500, sceneScaleRef * 8);
      ctx.perspCam.updateProjectionMatrix();
      const sc = sceneScaleRef * 1.25;
      ctx.keyLight.shadow.camera.left = -sc;
      ctx.keyLight.shadow.camera.right = sc;
      ctx.keyLight.shadow.camera.top = sc;
      ctx.keyLight.shadow.camera.bottom = -sc;
      ctx.keyLight.shadow.camera.far = sceneScaleRef * 5;
      ctx.keyLight.shadow.camera.updateProjectionMatrix();
      ctx.controls.minDistance = Math.max(30, sceneScaleRef * 0.22);
      ctx.controls.maxDistance = Math.max(2000, sceneScaleRef * 6.5);
      ctx.aaPipeline.setAoRadius(Math.max(10, Math.min(44, sceneScaleRef * 0.14)));
    }

    ctx.requestRender();
  }, [studio, sceneScaleRef, shellFinish]);

  // Sync edge/shell finish whenever Wrap Studio changes the active box's paperFinish
  useEffect(() => {
    const targets = getAvailableWrapTargets(params.style);
    const activeFinish = targets.map((t) => wrapDesigns[t.id]?.paperFinish).find(Boolean);
    if (activeFinish && activeFinish !== shellFinish) {
      setShellFinish(activeFinish);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrapDesigns, params.style]);

  // Persist and apply physically calibrated PBR finish textures to the 3D box shell
  useEffect(() => {
    try {
      localStorage.setItem('foldcraft_shell_finish_v1', shellFinish);
    } catch {
      // ignore storage errors
    }
    const ctx = threeCtxRef.current;
    if (!ctx) return;

    const spec = getSurfaceFinishSpec(shellFinish);
    const maxAniso = ctx.renderer.capabilities.getMaxAnisotropy();
    const texSet = getFinishPbrTextures(shellFinish, 0, maxAniso, () => {
      setSurfaceTexRev((r) => r + 1);
    });
    const uvScale = 32 / spec.tileMm;

    if (texSet.albedo) {
      texSet.albedo.repeat.set(uvScale, uvScale);
      texSet.normal.repeat.set(uvScale, uvScale);
      texSet.roughness.repeat.set(uvScale, uvScale);
    }

    const mat = ctx.boardMat;
    const prevHasMap = Boolean(mat.map);
    const nextHasMap = Boolean(texSet.albedo);
    const prevVC = mat.vertexColors;

    mat.map = texSet.albedo;
    mat.vertexColors = false;
    mat.color.set(texSet.albedo ? spec.shellTintHex : spec.swatchHex);

    if (texSet.albedo && spec.normalScale > 0) {
      mat.roughness = 1.0;
      mat.roughnessMap = texSet.roughness;
      mat.normalMap = texSet.normal;
      mat.normalScale.set(spec.normalScale, spec.normalScale);
    } else {
      mat.roughness = spec.baseRoughness;
      mat.roughnessMap = null;
      mat.normalMap = getFlatNormalTexture();
      mat.normalScale.set(0, 0);
    }

    mat.ior = spec.ior;
    mat.specularIntensity = spec.specularIntensity;
    mat.clearcoat = spec.clearcoat;
    mat.clearcoatRoughness = spec.clearcoatRoughness;
    const curStudio = studioRef.current;
    mat.sheen = Math.min(1, spec.sheen * (curStudio.paperSheen / 0.14 || 1));
    mat.sheenRoughness = spec.sheenRoughness;
    mat.envMapIntensity =
      spec.clearcoat > 0.15 ? curStudio.envIntensity * 1.18 : curStudio.envIntensity;

    const bu = mat.userData?.fcBoardUniforms as
      | {
          uBoardHasTex: { value: number };
          uBoardStochRotate: { value: number };
          uBoardMacroStrength: { value: number };
        }
      | undefined;
    if (bu) {
      bu.uBoardHasTex.value = texSet.albedo ? 1.0 : 0.0;
      bu.uBoardStochRotate.value = getFinishStochasticRotate(shellFinish);
      bu.uBoardMacroStrength.value = getFinishMacroNoiseStrength(shellFinish);
    }

    if (prevHasMap !== nextHasMap || prevVC !== false) {
      mat.needsUpdate = true;
    }
    ctx.requestRender();
  }, [shellFinish, surfaceTexRev]);

  // Toggle Perspective / Orthographic seamlessly without jumping zoom
  useEffect(() => {
    const ctx = threeCtxRef.current;
    if (!ctx) return;
    const prevCam = ctx.activeCam;
    const nextCam = projectionMode === 'ortho' ? ctx.orthoCam : ctx.perspCam;
    if (prevCam === nextCam) return;

    nextCam.position.copy(prevCam.position);
    nextCam.quaternion.copy(prevCam.quaternion);

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    ctx.activeCam = nextCam;
    if (nextCam === ctx.orthoCam) {
      ctx.syncOrthoFrustum(rect.width || 960, rect.height || 600);
    } else {
      ctx.perspCam.aspect = (rect.width || 960) / Math.max(1, rect.height || 600);
      ctx.perspCam.updateProjectionMatrix();
    }

    ctx.controls.object = nextCam;
    ctx.controls.update();
    ctx.requestRender();
    savePreferredCameraProjection(projectionMode === 'ortho' ? 'orthographic' : 'perspective');
  }, [projectionMode]);

  // Upload wrap artwork CanvasTextures whenever wrapDesigns or params update
  useEffect(() => {
    const ctx = threeCtxRef.current;
    if (!ctx || !showWrapArtwork) return;

    let cancelled = false;
    const targets = getAvailableWrapTargets(params.style);
    const maxAniso = ctx.renderer.capabilities.getMaxAnisotropy();
    const maxGpuTex = ctx.renderer.capabilities.maxTextureSize || 2048;
    const effectiveRes = compact
      ? Math.min(512, maxGpuTex)
      : ctx.isSoftwareGl
        ? Math.min(2048, studio.wrapResolution, maxGpuTex)
        : Math.min(studio.wrapResolution, maxGpuTex);

    const ensureTextures = async () => {
      const pendingUrls: string[] = [];
      for (const t of targets) {
        const d = wrapDesigns[t.id];
        if (!d) continue;
        for (const el of d.elements) {
          if (el.kind === 'image' && el.imageDataUrl && !imageCacheRef.current.has(el.imageDataUrl)) {
            pendingUrls.push(el.imageDataUrl);
          }
        }
      }

      if (pendingUrls.length > 0) {
        await Promise.all(
          pendingUrls.map(
            (url) =>
              new Promise<void>((resolve) => {
                const img = new window.Image();
                img.onload = () => {
                  imageCacheRef.current.set(url, img);
                  resolve();
                };
                img.onerror = () => resolve();
                img.src = url;
              })
          )
        );
      }

      if (cancelled) return;

      for (const t of targets) {
        const design = wrapDesigns[t.id];
        if (!design) continue;
        const layout = getWrapTemplateLayout(params, t.id);

        let tex = wrapTexturesRef.current.get(t.id);
        let texCanvas: HTMLCanvasElement;
        if (!tex) {
          texCanvas = document.createElement('canvas');
          renderWrapTextureToCanvas(texCanvas, layout, design, imageCacheRef.current, effectiveRes);
          tex = new THREE.CanvasTexture(texCanvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.flipY = false;
          tex.generateMipmaps = true;
          tex.anisotropy = maxAniso;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          wrapTexturesRef.current.set(t.id, tex);
        } else {
          texCanvas = tex.image as HTMLCanvasElement;
          const prevW = texCanvas.width;
          const prevH = texCanvas.height;
          renderWrapTextureToCanvas(texCanvas, layout, design, imageCacheRef.current, effectiveRes);
          if (texCanvas.width !== prevW || texCanvas.height !== prevH) {
            // Recreate CanvasTexture when dimensions change so WebGL reallocates full resolution storage
            tex.dispose();
            tex = new THREE.CanvasTexture(texCanvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.flipY = false;
            tex.generateMipmaps = true;
            tex.anisotropy = maxAniso;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            wrapTexturesRef.current.set(t.id, tex);
          } else {
            tex.anisotropy = maxAniso;
            tex.needsUpdate = true;
          }
        }

        const maskRes = Math.min(2048, effectiveRes);
        let maskTex = printMaskTexturesRef.current.get(t.id);
        let maskCanvas: HTMLCanvasElement;
        if (!maskTex) {
          maskCanvas = document.createElement('canvas');
          renderWrapPrintMaskToCanvas(maskCanvas, layout, design, imageCacheRef.current, maskRes);
          maskTex = new THREE.CanvasTexture(maskCanvas);
          maskTex.colorSpace = THREE.NoColorSpace;
          maskTex.flipY = false;
          maskTex.generateMipmaps = true;
          maskTex.anisotropy = maxAniso;
          maskTex.minFilter = THREE.LinearMipmapLinearFilter;
          maskTex.magFilter = THREE.LinearFilter;
          printMaskTexturesRef.current.set(t.id, maskTex);
        } else {
          maskCanvas = maskTex.image as HTMLCanvasElement;
          const prevW = maskCanvas.width;
          const prevH = maskCanvas.height;
          renderWrapPrintMaskToCanvas(maskCanvas, layout, design, imageCacheRef.current, maskRes);
          if (maskCanvas.width !== prevW || maskCanvas.height !== prevH) {
            maskTex.dispose();
            maskTex = new THREE.CanvasTexture(maskCanvas);
            maskTex.colorSpace = THREE.NoColorSpace;
            maskTex.flipY = false;
            maskTex.generateMipmaps = true;
            maskTex.anisotropy = maxAniso;
            maskTex.minFilter = THREE.LinearMipmapLinearFilter;
            maskTex.magFilter = THREE.LinearFilter;
            printMaskTexturesRef.current.set(t.id, maskTex);
          } else {
            maskTex.anisotropy = maxAniso;
            maskTex.needsUpdate = true;
          }
        }

        const finSpec = getSurfaceFinishSpec(design.paperFinish);
        const finTex = getFinishPbrTextures(design.paperFinish, 1, maxAniso, () => {
          setSurfaceTexRev((r) => r + 1);
        });
        const finUvScale = 32 / finSpec.tileMm;
        const hasSurfaceMask = finTex.ready && finSpec.maskStrength > 0.001 && Boolean(finTex.albedo) ? 1.0 : 0.0;
        const finStochRotate = getFinishStochasticRotate(design.paperFinish);
        const finMacroStrength = getFinishMacroNoiseStrength(design.paperFinish);

        const finishRoughnessMap = finTex.roughness;
        const finishNormalMap = finTex.normal;
        const normAmt = finTex.ready ? finSpec.normalScale : 0;
        const curStudio = studioRef.current;
        const isGlossyFinish = finSpec.clearcoat > 0.12 || finSpec.baseRoughness < 0.45;
        const envMul =
          isGlossyFinish || curStudio.printGloss > 0.25
            ? curStudio.envIntensity * 1.18
            : curStudio.envIntensity;
        const baseClearcoat = finSpec.clearcoat;
        const baseClearcoatRoughness = finSpec.clearcoatRoughness;
        const hasPrintMask = design.elements.length > 0 ? 1.0 : 0.0;
        const paperSheenEff = Math.min(1, finSpec.sheen * (curStudio.paperSheen / 0.14 || 1));

        let mat = wrapMaterialsRef.current.get(t.id);
        if (!mat) {
          const fcUniforms = {
            uPrintMaskMap: { value: maskTex as THREE.Texture },
            uHasPrintMask: { value: hasPrintMask },
            uPrintRoughness: { value: curStudio.printRoughness },
            uPrintGloss: { value: curStudio.printGloss },
            uPrintRelief: { value: curStudio.printRelief },
            uPaperSheen: { value: paperSheenEff },
            uBaseClearcoat: { value: baseClearcoat },
            uBaseClearcoatRoughness: { value: baseClearcoatRoughness },
            uPaperSheenColor: { value: new THREE.Color('#f5f0e6') },
            uMaskTexelSize: { value: new THREE.Vector2(1 / maskCanvas.width, 1 / maskCanvas.height) },
            uSurfaceMaskMap: { value: finTex.mask as THREE.Texture },
            uHasSurfaceMask: { value: hasSurfaceMask },
            uSurfaceMaskUvScale: { value: finUvScale },
            uSurfaceMaskStrength: { value: finSpec.maskStrength },
            uSurfaceStochRotate: { value: finStochRotate },
            uSurfaceMacroStrength: { value: finMacroStrength },
          };

          mat = new THREE.MeshPhysicalMaterial({
            map: tex,
            roughness: 1.0,
            roughnessMap: finishRoughnessMap,
            normalMap: finishNormalMap,
            normalScale: new THREE.Vector2(normAmt, normAmt),
            metalness: 0.0,
            ior: finSpec.ior,
            specularIntensity: finSpec.specularIntensity,
            clearcoat: 0.01, // keep USE_CLEARCOAT compiled so lamination & print mask control gloss per-pixel
            clearcoatRoughness: baseClearcoatRoughness,
            sheen: 0.01, // keep USE_SHEEN compiled so tinted paper/fabric sheen stays live
            sheenRoughness: finSpec.sheenRoughness,
            sheenColor: new THREE.Color('#f5f0e6'),
            envMapIntensity: envMul,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
          });
          mat.userData.fcUniforms = fcUniforms;
          mat.userData.fcFinishId = finSpec.id;
          mat.customProgramCacheKey = () => 'foldcraft-wrap-stochastic-v4';
          mat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, fcUniforms);

            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
#ifndef USE_UV1
  attribute vec2 uv1;
#endif
varying vec2 vFcWorldUv;`
              )
              .replace(
                '#include <uv_vertex>',
                `#include <uv_vertex>
vFcWorldUv = uv1;`
              );

            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
varying vec2 vFcWorldUv;
uniform sampler2D uPrintMaskMap;
uniform float uHasPrintMask;
uniform float uPrintRoughness;
uniform float uPrintGloss;
uniform float uPrintRelief;
uniform float uPaperSheen;
uniform float uBaseClearcoat;
uniform float uBaseClearcoatRoughness;
uniform vec3 uPaperSheenColor;
uniform vec2 uMaskTexelSize;
uniform sampler2D uSurfaceMaskMap;
uniform float uHasSurfaceMask;
uniform float uSurfaceMaskUvScale;
uniform float uSurfaceMaskStrength;
uniform float uSurfaceStochRotate;
uniform float uSurfaceMacroStrength;
${FC_STOCHASTIC_GLSL_COMMON}`
              )
              .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
float fcPrintMask = 0.0;
float fcInkGradX = 0.0;
float fcInkGradY = 0.0;
#ifdef USE_MAP
  if (uHasPrintMask > 0.5) {
    fcPrintMask = clamp(texture2D(uPrintMaskMap, vMapUv).r, 0.0, 1.0);
    if (uPrintRelief > 0.001) {
      float hL = texture2D(uPrintMaskMap, vMapUv - vec2(uMaskTexelSize.x, 0.0)).r;
      float hR = texture2D(uPrintMaskMap, vMapUv + vec2(uMaskTexelSize.x, 0.0)).r;
      float hD = texture2D(uPrintMaskMap, vMapUv - vec2(0.0, uMaskTexelSize.y)).r;
      float hU = texture2D(uPrintMaskMap, vMapUv + vec2(0.0, uMaskTexelSize.y)).r;
      fcInkGradX = (hL - hR) * uPrintRelief * 2.2;
      fcInkGradY = (hU - hD) * uPrintRelief * 2.2;
    }
  }
#endif
vec2 fcTileUv = vFcWorldUv * uSurfaceMaskUvScale;
vec2 fcTileDdx = dFdx(fcTileUv);
vec2 fcTileDdy = dFdy(fcTileUv);
FcStoch fcSt;
if (uHasSurfaceMask > 0.5) {
  fcSt = fcBuildStoch(fcTileUv, fcTileDdx, fcTileDdy, uSurfaceStochRotate);
  float fcMaskLum = fcStochScalar(uSurfaceMaskMap, fcSt, 0.5, uSurfaceStochRotate > 0.5 ? 0.72 : 0.35);
  float fcRelief = (fcMaskLum - 0.5) * 2.0 + fcSt.macro * uSurfaceMacroStrength * 1.45;
  float fcMaskWeight = uSurfaceMaskStrength * (1.0 - fcPrintMask * 0.84);
  float fcTexFactor = clamp(1.0 + fcRelief * fcMaskWeight * 0.52, 0.44, 1.3);
  diffuseColor.rgb *= fcTexFactor;
}`
              )
              .replace(
                '#include <roughnessmap_fragment>',
                `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  if (uHasSurfaceMask > 0.5) {
    float fcStochR = fcStochGreen(roughnessMap, fcSt, uSurfaceStochRotate > 0.5 ? 0.55 : 0.25);
    roughnessFactor *= clamp(fcStochR + fcSt.macro * uSurfaceMacroStrength * 0.32, 0.06, 0.99);
  } else {
    vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
    roughnessFactor *= texelRoughness.g;
  }
#endif
roughnessFactor = mix(roughnessFactor, clamp(uPrintRoughness, 0.04, 0.85), fcPrintMask);`
              )
              .replace(
                '#include <normal_fragment_maps>',
                `#ifdef USE_NORMALMAP_TANGENTSPACE
  vec3 mapN;
  if (uHasSurfaceMask > 0.5) {
    vec2 fcNxy = fcStochNormalXY(normalMap, fcSt, uSurfaceStochRotate > 0.5 ? 0.68 : 0.3);
    mapN = vec3(fcNxy, 1.0);
  } else {
    mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
    #if defined( USE_PACKED_NORMALMAP )
      mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
    #endif
  }
  mapN.xy *= normalScale;
  mapN.xy *= mix(1.0, 0.16, fcPrintMask);
  mapN.x += fcInkGradX;
  mapN.y += fcInkGradY;
  normal = normalize( tbn * mapN );
#endif`
              )
              .replace(
                '#include <clearcoat_normal_fragment_maps>',
                `#include <clearcoat_normal_fragment_maps>
#if defined( USE_CLEARCOAT ) && defined( USE_NORMALMAP_TANGENTSPACE )
  if (fcPrintMask > 0.01 && uPrintRelief > 0.001) {
    clearcoatNormal = normalize( tbn * vec3(fcInkGradX * 0.65, fcInkGradY * 0.65, 1.0) );
  }
#endif`
              )
              .replace(
                '#include <lights_physical_fragment>',
                `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat = clamp(mix(uBaseClearcoat, max(uBaseClearcoat, uPrintGloss), fcPrintMask), 0.0, 1.0);
  material.clearcoatRoughness = clamp(mix(uBaseClearcoatRoughness, min(uBaseClearcoatRoughness, max(0.045, uPrintRoughness * 0.72)), fcPrintMask), 0.045, 1.0);
#endif
#ifdef USE_SHEEN
  vec3 fcTintedSheen = mix(diffuseColor.rgb * 1.18, uPaperSheenColor, 0.24);
  material.sheenColor = fcTintedSheen * (uPaperSheen * (1.0 - fcPrintMask * 0.92));
  material.sheenRoughness = mix(${finSpec.sheenRoughness.toFixed(2)}, 0.25, fcPrintMask);
#endif
material.specularColor = mix(material.specularColor, vec3(0.052), fcPrintMask * 0.85);
material.specularF90 = mix(material.specularF90, 1.0, fcPrintMask * 0.85);
material.specularColorBlended = mix(material.specularColor, material.diffuseColor, material.metalness);`
              );
          };
          wrapMaterialsRef.current.set(t.id, mat);
        } else {
          mat.roughness = 1.0;
          mat.roughnessMap = finishRoughnessMap;
          mat.normalMap = finishNormalMap;
          mat.normalScale.set(normAmt, normAmt);
          mat.ior = finSpec.ior;
          mat.specularIntensity = finSpec.specularIntensity;
          mat.clearcoat = 0.01;
          mat.clearcoatRoughness = baseClearcoatRoughness;
          mat.sheen = 0.01;
          mat.sheenRoughness = finSpec.sheenRoughness;
          mat.envMapIntensity = envMul;
          mat.map = tex;
          mat.userData.fcFinishId = finSpec.id;
          const u = mat.userData.fcUniforms as
            | {
                uPrintMaskMap: { value: THREE.Texture };
                uHasPrintMask: { value: number };
                uPrintRoughness: { value: number };
                uPrintGloss: { value: number };
                uPrintRelief: { value: number };
                uPaperSheen: { value: number };
                uBaseClearcoat: { value: number };
                uBaseClearcoatRoughness: { value: number };
                uMaskTexelSize: { value: THREE.Vector2 };
                uSurfaceMaskMap: { value: THREE.Texture };
                uHasSurfaceMask: { value: number };
                uSurfaceMaskUvScale: { value: number };
                uSurfaceMaskStrength: { value: number };
                uSurfaceStochRotate: { value: number };
                uSurfaceMacroStrength: { value: number };
              }
            | undefined;
          if (u) {
            u.uPrintMaskMap.value = maskTex;
            u.uHasPrintMask.value = hasPrintMask;
            u.uPrintRoughness.value = curStudio.printRoughness;
            u.uPrintGloss.value = curStudio.printGloss;
            u.uPrintRelief.value = curStudio.printRelief;
            u.uPaperSheen.value = paperSheenEff;
            u.uBaseClearcoat.value = baseClearcoat;
            u.uBaseClearcoatRoughness.value = baseClearcoatRoughness;
            u.uMaskTexelSize.value.set(1 / maskCanvas.width, 1 / maskCanvas.height);
            u.uSurfaceMaskMap.value = finTex.mask;
            u.uHasSurfaceMask.value = hasSurfaceMask;
            u.uSurfaceMaskUvScale.value = finUvScale;
            u.uSurfaceMaskStrength.value = finSpec.maskStrength;
            u.uSurfaceStochRotate.value = finStochRotate;
            u.uSurfaceMacroStrength.value = finMacroStrength;
          }
          mat.needsUpdate = true;
        }
      }

      if (!cancelled) {
        revRaf = requestAnimationFrame(() => {
          revRaf = 0;
          if (!cancelled) {
            setTextureRevision((r) => r + 1);
          }
        });
      }
    };

    let revRaf = 0;
    let texDebounce = 0;
    if (compact) {
      texDebounce = window.setTimeout(() => {
        texDebounce = 0;
        if (!cancelled) void ensureTextures();
      }, 180);
    } else {
      void ensureTextures();
    }
    return () => {
      cancelled = true;
      if (texDebounce) window.clearTimeout(texDebounce);
      if (revRaf) cancelAnimationFrame(revRaf);
    };
  }, [wrapDesigns, params, showWrapArtwork, studio.wrapResolution, studio.envIntensity, compact, surfaceTexRev]);

  const simProgressRef = useRef(simProgress);
  simProgressRef.current = simProgress;

  // Smooth folding & flattening animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    let current = simProgressRef.current;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = animTargetRef.current;

      if (target !== null) {
        const dir = target >= current ? 1 : -1;
        const next = current + dir * dt * 24 * playSpeed;
        if ((dir > 0 && next >= target) || (dir < 0 && next <= target)) {
          current = target;
          animTargetRef.current = null;
          onChangeSimProgress(target);
          setIsPlaying(false);
          return;
        }
        current = next;
        onChangeSimProgress(next);
        rafId = requestAnimationFrame(step);
        return;
      }

      const next = current + dt * 18 * playSpeed;
      if (next >= 100) {
        current = 100;
        onChangeSimProgress(100);
        setIsPlaying(false);
        return;
      }
      current = next;
      onChangeSimProgress(next);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playSpeed, onChangeSimProgress]);

  // Rebuild merged Three.js box, outline, hinge, compartment, and imported product meshes
  useEffect(() => {
    const ctx = threeCtxRef.current;
    if (!ctx) return;

    disposeObjectChildren(ctx.boxGroup, true);
    disposeObjectChildren(ctx.outlineGroup, true);
    disposeObjectChildren(ctx.hingeGroup, true);
    ctx.productsGroup.clear();
    disposeObjectChildren(ctx.cavityGroup, true);
    ctx.dynamicPaperMaterials.forEach((m) => m.dispose());
    ctx.dynamicPaperMaterials = [];
    ctx.cavityGroup.add(ctx.productsGroup);

    // Outline opacity / wireframe weights
    const boardEdgeOpacity = wireframe ? 0.68 : outlineMode === 'fine' ? 0.22 : outlineMode === 'minimal' ? 0.1 : 0;
    const flapEdgeOpacity = wireframe ? 0.72 : outlineMode === 'fine' ? 0.3 : outlineMode === 'minimal' ? 0.13 : 0;
    const compEdgeOpacity = wireframe ? 0.65 : outlineMode === 'fine' ? 0.22 : outlineMode === 'minimal' ? 0.1 : 0;

    ctx.boardLineMat.opacity = boardEdgeOpacity;
    ctx.flapLineMat.opacity = flapEdgeOpacity;
    ctx.compEdgeMat.opacity = compEdgeOpacity;

    // 1. Build merged Box Slabs (with subtle micro-bevels) & Fine Edge Outlines
    const untexturedPos: number[] = [];
    const untexturedNorm: number[] = [];
    const untexturedCol: number[] = [];
    const texturedBuckets = new Map<
      WrapTargetId,
      { pos: number[]; norm: number[]; uv: number[]; uv1: number[] }
    >();
    const boardLinePos: number[] = [];
    const flapLinePos: number[] = [];

    const tmpCol = new THREE.Color();
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const nVec = new THREE.Vector3();
    let minWorldY = 0;

    const untexturedUv: number[] = [];
    const boardUvScale = 32; // 32mm per tile for crisp 512px cellulose & board grain

    const pushTriplanarUv = (target: number[], p: Vec3, nx: number, ny: number, nz: number) => {
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      const az = Math.abs(nz);
      if (ay >= ax && ay >= az) {
        target.push(p.x / boardUvScale, p.z / boardUvScale);
      } else if (ax >= az) {
        target.push(p.z / boardUvScale, p.y / boardUvScale);
      } else {
        target.push(p.x / boardUvScale, p.y / boardUvScale);
      }
    };

    const pushUntexturedTri = (
      a: Vec3,
      b: Vec3,
      c: Vec3,
      nx: number,
      ny: number,
      nz: number,
      r: number,
      g: number,
      bl: number
    ) => {
      untexturedPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      untexturedNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      untexturedCol.push(r, g, bl, r, g, bl, r, g, bl);
      pushTriplanarUv(untexturedUv, a, nx, ny, nz);
      pushTriplanarUv(untexturedUv, b, nx, ny, nz);
      pushTriplanarUv(untexturedUv, c, nx, ny, nz);
    };

    const pushTexturedTri = (
      bucket: { pos: number[]; norm: number[]; uv: number[]; uv1: number[] },
      a: Vec3,
      b: Vec3,
      c: Vec3,
      nx: number,
      ny: number,
      nz: number,
      uva: [number, number],
      uvb: [number, number],
      uvc: [number, number]
    ) => {
      bucket.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      bucket.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      bucket.uv.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
      pushTriplanarUv(bucket.uv1, a, nx, ny, nz);
      pushTriplanarUv(bucket.uv1, b, nx, ny, nz);
      pushTriplanarUv(bucket.uv1, c, nx, ny, nz);
    };

    const getBucket = (target: WrapTargetId) => {
      let bucket = texturedBuckets.get(target);
      if (!bucket) {
        bucket = { pos: [], norm: [], uv: [], uv1: [] };
        texturedBuckets.set(target, bucket);
      }
      return bucket;
    };

    const emitOrientedTri = (
      a: Vec3,
      b: Vec3,
      c: Vec3,
      outwardHint: Vec3,
      uvTarget: WrapTargetId | null,
      uva: [number, number] | null,
      uvb: [number, number] | null,
      uvc: [number, number] | null,
      cr: number,
      cg: number,
      cb: number
    ) => {
      pA.set(a.x, a.y, a.z);
      pB.set(b.x, b.y, b.z);
      pC.set(c.x, c.y, c.z);
      e1.subVectors(pB, pA);
      e2.subVectors(pC, pA);
      nVec.crossVectors(e1, e2);
      const len = nVec.length();
      if (len < 1e-6) return;
      nVec.divideScalar(len);

      let v1 = b;
      let v2 = c;
      let uv1 = uvb;
      let uv2 = uvc;
      const dot = nVec.x * outwardHint.x + nVec.y * outwardHint.y + nVec.z * outwardHint.z;
      if (dot < 0) {
        nVec.negate();
        v1 = c;
        v2 = b;
        uv1 = uvc;
        uv2 = uvb;
      }

      if (uvTarget && uva && uv1 && uv2 && wrapMaterialsRef.current.has(uvTarget)) {
        pushTexturedTri(getBucket(uvTarget), a, v1, v2, nVec.x, nVec.y, nVec.z, uva, uv1, uv2);
      } else {
        pushUntexturedTri(a, v1, v2, nVec.x, nVec.y, nVec.z, cr, cg, cb);
      }
    };

    const pushSlabOutline = (slab: SlabSpec, corners: Vec3[]) => {
      if (!wireframe && outlineMode === 'off') return;
      const isMinimal = !wireframe && outlineMode === 'minimal';
      if (isMinimal && slab.objectName === 'CASE_01_HingeLiner') return;
      const targetArr =
        slab.partGroup === 'flap' && showFlapsHighlight ? flapLinePos : boardLinePos;
      for (const [ia, ib] of SLAB_EDGE_PAIRS) {
        const va = corners[ia];
        const vb = corners[ib];
        targetArr.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
      }
    };

    // Sample rounded-rectangle 2D path points clockwise in (x, -z) for cutouts
    const sampleRectHole2D = (rh: { x: number; z: number; w: number; d: number; r?: number }): Array<[number, number]> => {
      const hx0 = rh.x - rh.w / 2;
      const hx1 = rh.x + rh.w / 2;
      const hy0 = -rh.z - rh.d / 2;
      const hy1 = -rh.z + rh.d / 2;
      const rr = Math.min(rh.r ?? 0, rh.w * 0.48, rh.d * 0.48);
      if (rr <= 0.1) {
        return [
          [hx0, hy1],
          [hx1, hy1],
          [hx1, hy0],
          [hx0, hy0],
        ];
      }
      const pts: Array<[number, number]> = [];
      const arcSteps = 6;
      const corners: Array<{ cx: number; cy: number; a0: number; a1: number }> = [
        { cx: hx1 - rr, cy: hy1 - rr, a0: Math.PI * 0.5, a1: 0 },
        { cx: hx1 - rr, cy: hy0 + rr, a0: 0, a1: -Math.PI * 0.5 },
        { cx: hx0 + rr, cy: hy0 + rr, a0: -Math.PI * 0.5, a1: -Math.PI },
        { cx: hx0 + rr, cy: hy1 - rr, a0: Math.PI, a1: Math.PI * 0.5 },
      ];
      for (const c of corners) {
        for (let s = 0; s <= arcSteps; s++) {
          const ang = c.a0 + ((c.a1 - c.a0) * s) / arcSteps;
          pts.push([c.cx + Math.cos(ang) * rr, c.cy + Math.sin(ang) * rr]);
        }
      }
      return pts;
    };

    const emitCutoutOutlines = (slab: SlabSpec, hyA: number, hyB: number) => {
      if (!wireframe && outlineMode === 'off') return;
      const segs = 24;
      if (slab.holes) {
        for (const h of slab.holes) {
          for (const hy of [hyA, hyB]) {
            for (let i = 0; i < segs; i++) {
              const a0 = (i / segs) * Math.PI * 2;
              const a1 = ((i + 1) / segs) * Math.PI * 2;
              const p0 = transformPoint(slab.m, {
                x: h.x + Math.cos(a0) * h.r,
                y: hy,
                z: h.z + Math.sin(a0) * h.r,
              });
              const p1 = transformPoint(slab.m, {
                x: h.x + Math.cos(a1) * h.r,
                y: hy,
                z: h.z + Math.sin(a1) * h.r,
              });
              boardLinePos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
            }
          }
        }
      }
      if (slab.rectHoles) {
        for (const rh of slab.rectHoles) {
          const ring2D = sampleRectHole2D(rh);
          for (const hy of [hyA, hyB]) {
            for (let i = 0; i < ring2D.length; i++) {
              const [xA, yA] = ring2D[i];
              const [xB, yB] = ring2D[(i + 1) % ring2D.length];
              const p0 = transformPoint(slab.m, { x: xA, y: hy, z: -yA });
              const p1 = transformPoint(slab.m, { x: xB, y: hy, z: -yB });
              boardLinePos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
            }
          }
        }
      }
    };

    const emitWindowFilm = (slab: SlabSpec, midY: number) => {
      if (!slab.windowFilm) return;
      const filmShapes: THREE.Shape[] = [];
      if (slab.holes) {
        for (const h of slab.holes) {
          const s = new THREE.Shape();
          s.absarc(h.x, -h.z, Math.max(0.5, h.r + 0.15), 0, Math.PI * 2, false);
          filmShapes.push(s);
        }
      }
      if (slab.rectHoles) {
        for (const rh of slab.rectHoles) {
          const ring2D = sampleRectHole2D(rh);
          if (ring2D.length >= 3) {
            const s = new THREE.Shape();
            const last = ring2D.length - 1;
            s.moveTo(ring2D[last][0], ring2D[last][1]);
            for (let i = last - 1; i >= 0; i--) {
              s.lineTo(ring2D[i][0], ring2D[i][1]);
            }
            s.closePath();
            filmShapes.push(s);
          }
        }
      }

      if (filmShapes.length > 0) {
        const filmGeo = new THREE.ShapeGeometry(filmShapes, 20);
        filmGeo.rotateX(-Math.PI / 2);
        filmGeo.translate(0, midY, 0);
        const filmMat4 = new THREE.Matrix4();
        mat4ToThree(slab.m, filmMat4);
        filmGeo.applyMatrix4(filmMat4);

        const filmMat = new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.15,
          roughness: 0.06,
          metalness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          depthWrite: false,
          side: THREE.DoubleSide,
          envMapIntensity: studioRef.current.envIntensity * 1.4,
        });
        ctx.dynamicPaperMaterials.push(filmMat);
        const filmMesh = new THREE.Mesh(filmGeo, filmMat);
        filmMesh.renderOrder = 3;
        ctx.boxGroup.add(filmMesh);
      }
    };

    for (const slab of slabs) {
      if (slab.poly3D) {
        const poly = slab.poly3D;
        const nPts = poly.bot.length;
        const wBot = poly.bot.map((pt) => {
          const w = transformPoint(slab.m, pt);
          if (w.y < minWorldY) minWorldY = w.y;
          return w;
        });
        const wTop = poly.top.map((pt) => {
          const w = transformPoint(slab.m, pt);
          if (w.y < minWorldY) minWorldY = w.y;
          return w;
        });

        const hasCutouts =
          (slab.holes && slab.holes.length > 0) || (slab.rectHoles && slab.rectHoles.length > 0);

        if (wireframe || outlineMode !== 'off') {
          const targetArr =
            slab.partGroup === 'flap' && showFlapsHighlight ? flapLinePos : boardLinePos;
          const hiddenSet =
            !wireframe && poly.hiddenOutlineEdges ? new Set(poly.hiddenOutlineEdges) : null;
          for (let i = 0; i < nPts; i++) {
            if (hiddenSet && hiddenSet.has(i)) continue;
            const j = (i + 1) % nPts;
            targetArr.push(wBot[i].x, wBot[i].y, wBot[i].z, wBot[j].x, wBot[j].y, wBot[j].z);
            targetArr.push(wTop[i].x, wTop[i].y, wTop[i].z, wTop[j].x, wTop[j].y, wTop[j].z);
            if (!hiddenSet) {
              targetArr.push(wBot[i].x, wBot[i].y, wBot[i].z, wTop[i].x, wTop[i].y, wTop[i].z);
            }
          }
          if (hasCutouts && nPts >= 3) {
            emitCutoutOutlines(slab, poly.bot[0].y, poly.top[0].y);
          }
        }

        if (!wireframe && nPts >= 3) {
          tmpCol.set(slab.color);
          const yTop0 = poly.top[0].y;
          const yBot0 = poly.bot[0].y;
          const isPlanarXZ =
            Math.abs(yTop0 - yBot0) > 0.01 &&
            poly.top.every(
              (pt, idx) =>
                Math.abs(pt.y - yTop0) < 1e-3 &&
                Math.abs(poly.bot[idx].y - yBot0) < 1e-3 &&
                Math.abs(pt.x - poly.bot[idx].x) < 1e-3 &&
                Math.abs(pt.z - poly.bot[idx].z) < 1e-3
            );

          if (isPlanarXZ && (hasCutouts || nPts > 4)) {
            const pts2D = poly.top.map((pt) => new THREE.Vector2(pt.x, -pt.z));
            if (THREE.ShapeUtils.isClockWise(pts2D)) {
              pts2D.reverse();
            }
            const polyShape = new THREE.Shape(pts2D);

            if (slab.holes) {
              for (const h of slab.holes) {
                const holePath = new THREE.Path();
                holePath.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true);
                polyShape.holes.push(holePath);
              }
            }
            if (slab.rectHoles) {
              for (const rh of slab.rectHoles) {
                const ring2D = sampleRectHole2D(rh);
                if (ring2D.length >= 3) {
                  const holePath = new THREE.Path();
                  holePath.moveTo(ring2D[0][0], ring2D[0][1]);
                  for (let i = 1; i < ring2D.length; i++) {
                    holePath.lineTo(ring2D[i][0], ring2D[i][1]);
                  }
                  holePath.closePath();
                  polyShape.holes.push(holePath);
                }
              }
            }

            const minY = Math.min(yTop0, yBot0);
            const rawGeo = new THREE.ExtrudeGeometry(polyShape, {
              depth: Math.max(0.08, Math.abs(yTop0 - yBot0)),
              bevelEnabled: false,
              curveSegments: 24,
            });
            rawGeo.rotateX(-Math.PI / 2);
            rawGeo.translate(0, minY, 0);
            const polyGeo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
            if (polyGeo !== rawGeo) {
              rawGeo.dispose();
            }

            const hasWrapUv = Boolean(
              showWrapArtwork &&
                poly.uvTop &&
                poly.uvTop.length === nPts &&
                poly.wrapTarget &&
                wrapMaterialsRef.current.has(poly.wrapTarget)
            );

            // Solve exact 2D affine mapping from (la.x, la.z) -> uvTop using best-conditioned triangle
            let affineOk = false;
            let ax0 = 0;
            let az0 = 0;
            let adx1 = 1;
            let adz1 = 0;
            let adx2 = 0;
            let adz2 = 1;
            let aDet = 1;
            let au0 = 0;
            let av0 = 0;
            let adu1 = 0;
            let adv1 = 0;
            let adu2 = 0;
            let adv2 = 0;
            if (hasWrapUv && poly.uvTop) {
              let bestI1 = 1;
              let bestDist = 0;
              for (let k = 1; k < nPts; k++) {
                const d = Math.hypot(
                  poly.top[k].x - poly.top[0].x,
                  poly.top[k].z - poly.top[0].z
                );
                if (d > bestDist) {
                  bestDist = d;
                  bestI1 = k;
                }
              }
              let bestI2 = 2;
              let bestArea = 0;
              for (let k = 1; k < nPts; k++) {
                const det =
                  (poly.top[bestI1].x - poly.top[0].x) * (poly.top[k].z - poly.top[0].z) -
                  (poly.top[k].x - poly.top[0].x) * (poly.top[bestI1].z - poly.top[0].z);
                if (Math.abs(det) > bestArea) {
                  bestArea = Math.abs(det);
                  bestI2 = k;
                }
              }
              if (bestArea > 1e-4) {
                ax0 = poly.top[0].x;
                az0 = poly.top[0].z;
                adx1 = poly.top[bestI1].x - ax0;
                adz1 = poly.top[bestI1].z - az0;
                adx2 = poly.top[bestI2].x - ax0;
                adz2 = poly.top[bestI2].z - az0;
                aDet = adx1 * adz2 - adx2 * adz1;
                au0 = poly.uvTop[0][0];
                av0 = poly.uvTop[0][1];
                adu1 = poly.uvTop[bestI1][0] - au0;
                adv1 = poly.uvTop[bestI1][1] - av0;
                adu2 = poly.uvTop[bestI2][0] - au0;
                adv2 = poly.uvTop[bestI2][1] - av0;
                affineOk = true;
              }
            }

            const computeAffineUv = (lx: number, lz: number): [number, number] => {
              const bx = lx - ax0;
              const bz = lz - az0;
              const s = (bx * adz2 - bz * adx2) / aDet;
              const t = (adx1 * bz - adz1 * bx) / aDet;
              return [au0 + s * adu1 + t * adu2, av0 + s * adv1 + t * adv2];
            };

            const outerBucket =
              affineOk && poly.wrapTarget ? getBucket(poly.wrapTarget) : null;
            const topPositive = yTop0 > yBot0;
            const posAttr = polyGeo.getAttribute('position');

            for (let i = 0; i < posAttr.count; i += 3) {
              const la: Vec3 = { x: posAttr.getX(i), y: posAttr.getY(i), z: posAttr.getZ(i) };
              const lb: Vec3 = { x: posAttr.getX(i + 1), y: posAttr.getY(i + 1), z: posAttr.getZ(i + 1) };
              const lc: Vec3 = { x: posAttr.getX(i + 2), y: posAttr.getY(i + 2), z: posAttr.getZ(i + 2) };

              pA.set(la.x, la.y, la.z);
              pB.set(lb.x, lb.y, lb.z);
              pC.set(lc.x, lc.y, lc.z);
              e1.subVectors(pB, pA);
              e2.subVectors(pC, pA);
              nVec.crossVectors(e1, e2);
              const len = nVec.length();
              if (len < 1e-6) continue;
              const localNy = nVec.y / len;

              const wa = transformPoint(slab.m, la);
              const wb = transformPoint(slab.m, lb);
              const wc = transformPoint(slab.m, lc);
              pA.set(wa.x, wa.y, wa.z);
              pB.set(wb.x, wb.y, wb.z);
              pC.set(wc.x, wc.y, wc.z);
              e1.subVectors(pB, pA);
              e2.subVectors(pC, pA);
              nVec.crossVectors(e1, e2);
              const wLen = nVec.length();
              if (wLen < 1e-6) continue;
              nVec.divideScalar(wLen);

              const isOuterFace = topPositive ? localNy > 0.5 : localNy < -0.5;
              if (isOuterFace && outerBucket) {
                pushTexturedTri(
                  outerBucket,
                  wa,
                  wb,
                  wc,
                  nVec.x,
                  nVec.y,
                  nVec.z,
                  computeAffineUv(la.x, la.z),
                  computeAffineUv(lb.x, lb.z),
                  computeAffineUv(lc.x, lc.z)
                );
              } else {
                const edgeMul = Math.abs(localNy) < 0.5 ? 0.985 : 1.0;
                pushUntexturedTri(
                  wa,
                  wb,
                  wc,
                  nVec.x,
                  nVec.y,
                  nVec.z,
                  tmpCol.r * edgeMul,
                  tmpCol.g * edgeMul,
                  tmpCol.b * edgeMul
                );
              }
            }
            polyGeo.dispose();

            if (hasCutouts) {
              emitWindowFilm(slab, (yTop0 + yBot0) * 0.5);
            }
          } else {
            pA.set(wTop[0].x, wTop[0].y, wTop[0].z);
            pB.set(wTop[1].x, wTop[1].y, wTop[1].z);
            pC.set(wTop[2].x, wTop[2].y, wTop[2].z);
            e1.subVectors(pB, pA);
            e2.subVectors(pC, pA);
            nVec.crossVectors(e1, e2);
            const nLen = nVec.length();
            if (nLen >= 1e-6) {
              nVec.divideScalar(nLen);
              const hasWrapUvTop = Boolean(
                showWrapArtwork &&
                  poly.uvTop &&
                  poly.uvTop.length === nPts &&
                  poly.wrapTarget &&
                  wrapMaterialsRef.current.has(poly.wrapTarget)
              );
              const hasWrapUvBot = Boolean(
                showWrapArtwork &&
                  poly.uvBot &&
                  poly.uvBot.length === nPts &&
                  poly.wrapTarget &&
                  wrapMaterialsRef.current.has(poly.wrapTarget)
              );
              const bucketTop = hasWrapUvTop && poly.wrapTarget ? getBucket(poly.wrapTarget) : null;
              const bucketBot = hasWrapUvBot && poly.wrapTarget ? getBucket(poly.wrapTarget) : null;

              for (let i = 1; i < nPts - 1; i++) {
                if (bucketTop && poly.uvTop) {
                  pushTexturedTri(
                    bucketTop,
                    wTop[0],
                    wTop[i],
                    wTop[i + 1],
                    nVec.x,
                    nVec.y,
                    nVec.z,
                    poly.uvTop[0],
                    poly.uvTop[i],
                    poly.uvTop[i + 1]
                  );
                } else {
                  pushUntexturedTri(
                    wTop[0],
                    wTop[i],
                    wTop[i + 1],
                    nVec.x,
                    nVec.y,
                    nVec.z,
                    tmpCol.r,
                    tmpCol.g,
                    tmpCol.b
                  );
                }
                if (bucketBot && poly.uvBot) {
                  pushTexturedTri(
                    bucketBot,
                    wBot[0],
                    wBot[i + 1],
                    wBot[i],
                    -nVec.x,
                    -nVec.y,
                    -nVec.z,
                    poly.uvBot[0],
                    poly.uvBot[i + 1],
                    poly.uvBot[i]
                  );
                } else {
                  pushUntexturedTri(
                    wBot[0],
                    wBot[i + 1],
                    wBot[i],
                    -nVec.x,
                    -nVec.y,
                    -nVec.z,
                    tmpCol.r,
                    tmpCol.g,
                    tmpCol.b
                  );
                }
              }

              const crE = tmpCol.r * 0.985;
              const cgE = tmpCol.g * 0.985;
              const cbE = tmpCol.b * 0.985;
              for (let i = 0; i < nPts; i++) {
                const j = (i + 1) % nPts;
                pA.set(wBot[i].x, wBot[i].y, wBot[i].z);
                pB.set(wBot[j].x, wBot[j].y, wBot[j].z);
                pC.set(wTop[j].x, wTop[j].y, wTop[j].z);
                e1.subVectors(pB, pA);
                e2.subVectors(pC, pA);
                nVec.crossVectors(e1, e2);
                const sLen = nVec.length();
                if (sLen < 1e-6) continue;
                nVec.divideScalar(sLen);
                pushUntexturedTri(wBot[i], wBot[j], wTop[j], nVec.x, nVec.y, nVec.z, crE, cgE, cbE);
                pushUntexturedTri(wBot[i], wTop[j], wTop[i], nVec.x, nVec.y, nVec.z, crE, cgE, cbE);
              }
            }
          }
        }
        continue;
      }

      const localCorners: Vec3[] = [
        { x: slab.x0, y: slab.y0, z: slab.z0 },
        { x: slab.x1, y: slab.y0, z: slab.z0 },
        { x: slab.x1, y: slab.y0, z: slab.z1 },
        { x: slab.x0, y: slab.y0, z: slab.z1 },
        { x: slab.x0, y: slab.y1, z: slab.z0 },
        { x: slab.x1, y: slab.y1, z: slab.z0 },
        { x: slab.x1, y: slab.y1, z: slab.z1 },
        { x: slab.x0, y: slab.y1, z: slab.z1 },
      ];
      const worldCorners = localCorners.map((pt) => {
        const w = transformPoint(slab.m, pt);
        if (w.y < minWorldY) minWorldY = w.y;
        return w;
      });

      pushSlabOutline(slab, worldCorners);

      const hasCutouts =
        (slab.holes && slab.holes.length > 0) || (slab.rectHoles && slab.rectHoles.length > 0);

      if (hasCutouts) {
        emitCutoutOutlines(slab, slab.y0, slab.y1);

        if (wireframe) continue;

        const minY = Math.min(slab.y0, slab.y1);
        const shape = new THREE.Shape();
        shape.moveTo(slab.x0, -slab.z1);
        shape.lineTo(slab.x1, -slab.z1);
        shape.lineTo(slab.x1, -slab.z0);
        shape.lineTo(slab.x0, -slab.z0);
        shape.closePath();

        if (slab.holes) {
          for (const h of slab.holes) {
            const holePath = new THREE.Path();
            holePath.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true);
            shape.holes.push(holePath);
          }
        }
        if (slab.rectHoles) {
          for (const rh of slab.rectHoles) {
            const ring2D = sampleRectHole2D(rh);
            if (ring2D.length >= 3) {
              const holePath = new THREE.Path();
              holePath.moveTo(ring2D[0][0], ring2D[0][1]);
              for (let i = 1; i < ring2D.length; i++) {
                holePath.lineTo(ring2D[i][0], ring2D[i][1]);
              }
              holePath.closePath();
              shape.holes.push(holePath);
            }
          }
        }

        const rawGeo = new THREE.ExtrudeGeometry(shape, {
          depth: Math.max(0.08, Math.abs(slab.y1 - slab.y0)),
          bevelEnabled: false,
          curveSegments: 24,
        });
        rawGeo.rotateX(-Math.PI / 2);
        rawGeo.translate(0, minY, 0);
        const holeGeo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
        if (holeGeo !== rawGeo) {
          rawGeo.dispose();
        }

        const posAttr = holeGeo.getAttribute('position');
        const uvSpec0 = showWrapArtwork ? slab.uvFaces?.[0] : undefined;
        const uvSpec1 = showWrapArtwork ? slab.uvFaces?.[1] : undefined;
        const hasUv0 = Boolean(uvSpec0 && wrapMaterialsRef.current.has(uvSpec0.target));
        const hasUv1 = Boolean(uvSpec1 && wrapMaterialsRef.current.has(uvSpec1.target));
        const dxSpan = Math.max(1e-4, slab.x1 - slab.x0);
        const dzSpan = Math.max(1e-4, slab.z1 - slab.z0);

        for (let i = 0; i < posAttr.count; i += 3) {
          const la: Vec3 = { x: posAttr.getX(i), y: posAttr.getY(i), z: posAttr.getZ(i) };
          const lb: Vec3 = { x: posAttr.getX(i + 1), y: posAttr.getY(i + 1), z: posAttr.getZ(i + 1) };
          const lc: Vec3 = { x: posAttr.getX(i + 2), y: posAttr.getY(i + 2), z: posAttr.getZ(i + 2) };

          pA.set(la.x, la.y, la.z);
          pB.set(lb.x, lb.y, lb.z);
          pC.set(lc.x, lc.y, lc.z);
          e1.subVectors(pB, pA);
          e2.subVectors(pC, pA);
          nVec.crossVectors(e1, e2);
          const len = nVec.length();
          if (len < 1e-6) continue;
          const localNy = nVec.y / len;

          const wa = transformPoint(slab.m, la);
          const wb = transformPoint(slab.m, lb);
          const wc = transformPoint(slab.m, lc);
          pA.set(wa.x, wa.y, wa.z);
          pB.set(wb.x, wb.y, wb.z);
          pC.set(wc.x, wc.y, wc.z);
          e1.subVectors(pB, pA);
          e2.subVectors(pC, pA);
          nVec.crossVectors(e1, e2);
          const wLen = nVec.length();
          if (wLen < 1e-6) continue;
          nVec.divideScalar(wLen);

          if (localNy > 0.5 && hasUv1 && uvSpec1) {
            const bucket = getBucket(uvSpec1.target);
            const uva = bilerpUv(uvSpec1.corners, (la.z - slab.z0) / dzSpan, (la.x - slab.x0) / dxSpan);
            const uvb = bilerpUv(uvSpec1.corners, (lb.z - slab.z0) / dzSpan, (lb.x - slab.x0) / dxSpan);
            const uvc = bilerpUv(uvSpec1.corners, (lc.z - slab.z0) / dzSpan, (lc.x - slab.x0) / dxSpan);
            pushTexturedTri(bucket, wa, wb, wc, nVec.x, nVec.y, nVec.z, uva, uvb, uvc);
          } else if (localNy < -0.5 && hasUv0 && uvSpec0) {
            const bucket = getBucket(uvSpec0.target);
            const uva = bilerpUv(uvSpec0.corners, (la.x - slab.x0) / dxSpan, (la.z - slab.z0) / dzSpan);
            const uvb = bilerpUv(uvSpec0.corners, (lb.x - slab.x0) / dxSpan, (lb.z - slab.z0) / dzSpan);
            const uvc = bilerpUv(uvSpec0.corners, (lc.x - slab.x0) / dxSpan, (lc.z - slab.z0) / dzSpan);
            pushTexturedTri(bucket, wa, wb, wc, nVec.x, nVec.y, nVec.z, uva, uvb, uvc);
          } else {
            const edgeMul = Math.abs(localNy) < 0.5 ? 0.985 : 1.0;
            pushUntexturedTri(
              wa,
              wb,
              wc,
              nVec.x,
              nVec.y,
              nVec.z,
              tmpCol.r * edgeMul,
              tmpCol.g * edgeMul,
              tmpCol.b * edgeMul
            );
          }
        }
        holeGeo.dispose();

        // Clear PET window film pane seated inside cutout mid-plane
        emitWindowFilm(slab, (slab.y0 + slab.y1) * 0.5);
        continue;
      }

      if (wireframe) continue;

      tmpCol.set(slab.color);
      const sx = Math.abs(slab.x1 - slab.x0);
      const sy = Math.abs(slab.y1 - slab.y0);
      const sz = Math.abs(slab.z1 - slab.z0);
      const minDim = Math.min(sx, sy, sz);

      if (minDim < 0.65) {
        // Ultra-thin sheets/liners use exact 6-quad slabs to avoid sub-pixel bevels
        for (const f of FACE_ORDER) {
          const w0 = worldCorners[f.idx[0]];
          const w1 = worldCorners[f.idx[1]];
          const w2 = worldCorners[f.idx[2]];
          const w3 = worldCorners[f.idx[3]];

          pA.set(w0.x, w0.y, w0.z);
          pB.set(w1.x, w1.y, w1.z);
          pC.set(w2.x, w2.y, w2.z);
          e1.subVectors(pB, pA);
          e2.subVectors(pC, pA);
          nVec.crossVectors(e1, e2);
          const len = nVec.length();
          if (len < 1e-6) continue;
          nVec.divideScalar(len);

          const uvSpec = showWrapArtwork ? slab.uvFaces?.[f.faceIdx] : undefined;
          if (uvSpec && wrapMaterialsRef.current.has(uvSpec.target)) {
            const bucket = getBucket(uvSpec.target);
            const [uv0, uv1, uv2, uv3] = uvSpec.corners;
            pushTexturedTri(bucket, w0, w1, w2, nVec.x, nVec.y, nVec.z, uv0, uv1, uv2);
            pushTexturedTri(bucket, w0, w2, w3, nVec.x, nVec.y, nVec.z, uv0, uv2, uv3);
          } else {
            const edgeMul = f.isEdge ? 0.985 : 1.0;
            const cr = tmpCol.r * edgeMul;
            const cg = tmpCol.g * edgeMul;
            const cb = tmpCol.b * edgeMul;
            pushUntexturedTri(w0, w1, w2, nVec.x, nVec.y, nVec.z, cr, cg, cb);
            pushUntexturedTri(w0, w2, w3, nVec.x, nVec.y, nVec.z, cr, cg, cb);
          }
        }
        continue;
      }

      // Micro-beveled slab (~0.22 mm chamfer catches real studio edge highlights)
      const bevel = Math.min(0.22, minDim * 0.14);
      const bx = slab.x1 >= slab.x0 ? bevel : -bevel;
      const by = slab.y1 >= slab.y0 ? bevel : -bevel;
      const bz = slab.z1 >= slab.z0 ? bevel : -bevel;

      const faceInsetPts: Vec3[][] = new Array(6);
      const faceInsetUvs: Array<Array<[number, number]> | null> = new Array(6).fill(null);
      const faceOuterUvs: Array<Array<[number, number]> | null> = new Array(6).fill(null);

      for (const f of FACE_ORDER) {
        const pts: Vec3[] = [];
        for (let s = 0; s < 4; s++) {
          const lc = localCorners[f.idx[s]];
          let lx = lc.x;
          let ly = lc.y;
          let lz = lc.z;
          if (f.faceIdx !== 4 && f.faceIdx !== 5) {
            lx = lc.x === slab.x0 ? slab.x0 + bx : slab.x1 - bx;
          }
          if (f.faceIdx !== 0 && f.faceIdx !== 1) {
            ly = lc.y === slab.y0 ? slab.y0 + by : slab.y1 - by;
          }
          if (f.faceIdx !== 2 && f.faceIdx !== 3) {
            lz = lc.z === slab.z0 ? slab.z0 + bz : slab.z1 - bz;
          }
          pts.push(transformPoint(slab.m, { x: lx, y: ly, z: lz }));
        }
        faceInsetPts[f.faceIdx] = pts;

        const uvSpec = showWrapArtwork ? slab.uvFaces?.[f.faceIdx] : undefined;
        if (uvSpec && wrapMaterialsRef.current.has(uvSpec.target)) {
          const c0 = localCorners[f.idx[0]];
          const c1 = localCorners[f.idx[1]];
          const c3 = localCorners[f.idx[3]];
          const lenU = Math.max(0.5, Math.hypot(c1.x - c0.x, c1.y - c0.y, c1.z - c0.z));
          const lenV = Math.max(0.5, Math.hypot(c3.x - c0.x, c3.y - c0.y, c3.z - c0.z));
          const du = Math.min(0.45, bevel / lenU);
          const dv = Math.min(0.45, bevel / lenV);
          faceInsetUvs[f.faceIdx] = [
            bilerpUv(uvSpec.corners, du, dv),
            bilerpUv(uvSpec.corners, 1 - du, dv),
            bilerpUv(uvSpec.corners, 1 - du, 1 - dv),
            bilerpUv(uvSpec.corners, du, 1 - dv),
          ];
          faceOuterUvs[f.faceIdx] = uvSpec.corners;
        }

        // Main flat face quad
        const [q0, q1, q2, q3] = pts;
        pA.set(q0.x, q0.y, q0.z);
        pB.set(q1.x, q1.y, q1.z);
        pC.set(q2.x, q2.y, q2.z);
        e1.subVectors(pB, pA);
        e2.subVectors(pC, pA);
        nVec.crossVectors(e1, e2);
        const len = nVec.length();
        if (len >= 1e-6) {
          nVec.divideScalar(len);
          const inUvs = faceInsetUvs[f.faceIdx];
          if (uvSpec && inUvs) {
            const bucket = getBucket(uvSpec.target);
            pushTexturedTri(bucket, q0, q1, q2, nVec.x, nVec.y, nVec.z, inUvs[0], inUvs[1], inUvs[2]);
            pushTexturedTri(bucket, q0, q2, q3, nVec.x, nVec.y, nVec.z, inUvs[0], inUvs[2], inUvs[3]);
          } else {
            const edgeMul = f.isEdge ? 0.985 : 1.0;
            const cr = tmpCol.r * edgeMul;
            const cg = tmpCol.g * edgeMul;
            const cb = tmpCol.b * edgeMul;
            pushUntexturedTri(q0, q1, q2, nVec.x, nVec.y, nVec.z, cr, cg, cb);
            pushUntexturedTri(q0, q2, q3, nVec.x, nVec.y, nVec.z, cr, cg, cb);
          }
        }
      }

      // 12 chamfer bevel strips
      const bevColMul = 0.992;
      const bCr = tmpCol.r * bevColMul;
      const bCg = tmpCol.g * bevColMul;
      const bCb = tmpCol.b * bevColMul;

      for (const edge of BEVEL_EDGES) {
        const pA0 = faceInsetPts[edge.faceA][edge.slotA0];
        const pA1 = faceInsetPts[edge.faceA][edge.slotA1];
        const pB1 = faceInsetPts[edge.faceB][edge.slotB1];
        const pB0 = faceInsetPts[edge.faceB][edge.slotB0];
        const hint = transformNormal(slab.m, edge.outwardLocal);

        const uvA = showWrapArtwork ? slab.uvFaces?.[edge.faceA] : undefined;
        const uvB = showWrapArtwork ? slab.uvFaces?.[edge.faceB] : undefined;
        const preferB =
          Boolean(uvB && wrapMaterialsRef.current.has(uvB.target)) &&
          (!uvA || !wrapMaterialsRef.current.has(uvA.target) || (edge.faceB < 2 && edge.faceA >= 2));

        let chosenTarget: WrapTargetId | null = null;
        let ua0: [number, number] | null = null;
        let ua1: [number, number] | null = null;
        let ub1: [number, number] | null = null;
        let ub0: [number, number] | null = null;

        if (preferB && uvB && faceInsetUvs[edge.faceB] && faceOuterUvs[edge.faceB]) {
          chosenTarget = uvB.target;
          ub0 = faceInsetUvs[edge.faceB]![edge.slotB0];
          ub1 = faceInsetUvs[edge.faceB]![edge.slotB1];
          ua0 = faceOuterUvs[edge.faceB]![edge.slotB0];
          ua1 = faceOuterUvs[edge.faceB]![edge.slotB1];
        } else if (uvA && wrapMaterialsRef.current.has(uvA.target) && faceInsetUvs[edge.faceA] && faceOuterUvs[edge.faceA]) {
          chosenTarget = uvA.target;
          ua0 = faceInsetUvs[edge.faceA]![edge.slotA0];
          ua1 = faceInsetUvs[edge.faceA]![edge.slotA1];
          ub0 = faceOuterUvs[edge.faceA]![edge.slotA0];
          ub1 = faceOuterUvs[edge.faceA]![edge.slotA1];
        }

        emitOrientedTri(pA0, pA1, pB1, hint, chosenTarget, ua0, ua1, ub1, bCr, bCg, bCb);
        emitOrientedTri(pA0, pB1, pB0, hint, chosenTarget, ua0, ub1, ub0, bCr, bCg, bCb);
      }

      // 8 corner bevel triangles
      for (const corner of BEVEL_CORNERS) {
        const f0 = corner.faces[0];
        const f1 = corner.faces[1];
        const f2 = corner.faces[2];
        const p0 = faceInsetPts[f0.faceIdx][f0.slot];
        const p1 = faceInsetPts[f1.faceIdx][f1.slot];
        const p2 = faceInsetPts[f2.faceIdx][f2.slot];
        const hint = transformNormal(slab.m, corner.outwardLocal);

        let chosenTarget: WrapTargetId | null = null;
        let cornerUv: [number, number] | null = null;
        if (showWrapArtwork) {
          for (const cf of corner.faces) {
            const spec = slab.uvFaces?.[cf.faceIdx];
            if (spec && wrapMaterialsRef.current.has(spec.target) && faceOuterUvs[cf.faceIdx]) {
              chosenTarget = spec.target;
              cornerUv = faceOuterUvs[cf.faceIdx]![cf.slot];
              if (cf.faceIdx < 2) break;
            }
          }
        }
        emitOrientedTri(p0, p1, p2, hint, chosenTarget, cornerUv, cornerUv, cornerUv, bCr, bCg, bCb);
      }
    }

    if (!wireframe && untexturedPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(untexturedPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(untexturedNorm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(untexturedCol, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(untexturedUv, 2));
      const mesh = new THREE.Mesh(geo, ctx.boardMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      ctx.boxGroup.add(mesh);
    }

    if (!wireframe) {
      texturedBuckets.forEach((bucket, target) => {
        if (bucket.pos.length === 0) return;
        const mat = wrapMaterialsRef.current.get(target);
        if (!mat) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.norm, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
        geo.setAttribute('uv1', new THREE.Float32BufferAttribute(bucket.uv1, 2));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        ctx.boxGroup.add(mesh);
      });
    }

    if (cordHandles.length > 0) {
      const zAxis = new THREE.Vector3(0, 0, 1);
      for (const ch of cordHandles) {
        if (ch.points.length < 2) continue;
        for (const pt of ch.points) {
          if (pt.y < minWorldY) minWorldY = pt.y;
        }
        const curve = new THREE.CatmullRomCurve3(
          ch.points.map((p) => new THREE.Vector3(p.x, p.y, p.z))
        );
        const tubeGeo = new THREE.TubeGeometry(curve, 36, ch.radius, 12, false);
        if (!wireframe) {
          const cordMat = new THREE.MeshPhysicalMaterial({
            color: ch.color,
            roughness: 0.84,
            metalness: 0.0,
            sheen: Math.max(0.35, studioRef.current.paperSheen),
            sheenRoughness: 0.78,
            sheenColor: new THREE.Color('#f7f2e8'),
            envMapIntensity: studioRef.current.envIntensity,
          });
          ctx.dynamicPaperMaterials.push(cordMat);
          const tubeMesh = new THREE.Mesh(tubeGeo, cordMat);
          tubeMesh.castShadow = true;
          tubeMesh.receiveShadow = true;
          ctx.boxGroup.add(tubeMesh);

          if (ch.grommets && ch.grommets.length > 0) {
            const gromMat = new THREE.MeshPhysicalMaterial({
              color: '#d4af37',
              roughness: 0.28,
              metalness: 0.78,
              envMapIntensity: studioRef.current.envIntensity * 1.15,
            });
            gromMat.userData.isGrommet = true;
            ctx.dynamicPaperMaterials.push(gromMat);
            for (const g of ch.grommets) {
              const gromGeo = new THREE.TorusGeometry(g.radius, 0.55, 8, 20);
              const gromMesh = new THREE.Mesh(gromGeo, gromMat);
              gromMesh.position.set(g.pos.x, g.pos.y, g.pos.z);
              const norm = new THREE.Vector3(g.normal.x, g.normal.y, g.normal.z).normalize();
              gromMesh.quaternion.setFromUnitVectors(zAxis, norm);
              gromMesh.castShadow = true;
              gromMesh.receiveShadow = true;
              ctx.boxGroup.add(gromMesh);
            }
          }
        } else {
          const eGeo = new THREE.EdgesGeometry(tubeGeo, 25);
          ctx.outlineGroup.add(new THREE.LineSegments(eGeo, ctx.boardLineMat));
          tubeGeo.dispose();
        }
      }
    }

    if (boardLinePos.length > 0 && boardEdgeOpacity > 0) {
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute('position', new THREE.Float32BufferAttribute(boardLinePos, 3));
      const lines = new THREE.LineSegments(lGeo, ctx.boardLineMat);
      lines.renderOrder = 10;
      ctx.outlineGroup.add(lines);
    }
    if (flapLinePos.length > 0 && flapEdgeOpacity > 0) {
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute('position', new THREE.Float32BufferAttribute(flapLinePos, 3));
      const lines = new THREE.LineSegments(lGeo, ctx.flapLineMat);
      lines.renderOrder = 10;
      ctx.outlineGroup.add(lines);
    }

    // 2. 3D Hinge Axes, Crease Lines & Paper-Craft Folding Lines
    if (hinges.length > 0) {
      const hPos: number[] = [];
      const creasePos: number[] = [];
      const foldPos: number[] = [];
      for (const h of hinges) {
        if (h.alwaysVisible) {
          if (!showPaperCraftLines) continue;
          const pa = transformPoint(h.m, h.a);
          const pb = transformPoint(h.m, h.b);
          if (h.kind === 'fold') {
            foldPos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
          } else {
            creasePos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
          }
        } else if (simProgress < 96) {
          const pa = transformPoint(h.m, h.a);
          const pb = transformPoint(h.m, h.b);
          hPos.push(pa.x, pa.y + 0.08, pa.z, pb.x, pb.y + 0.08, pb.z);
        }
      }
      if (hPos.length > 0) {
        const hGeo = new THREE.BufferGeometry();
        hGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
        const hLines = new THREE.LineSegments(hGeo, ctx.hingeLineMat);
        hLines.computeLineDistances();
        hLines.renderOrder = 10;
        ctx.hingeGroup.add(hLines);
      }
      if (creasePos.length > 0) {
        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute('position', new THREE.Float32BufferAttribute(creasePos, 3));
        const cLines = new THREE.LineSegments(cGeo, ctx.bagCreaseLineMat);
        cLines.computeLineDistances();
        cLines.renderOrder = 11;
        ctx.hingeGroup.add(cLines);
      }
      if (foldPos.length > 0) {
        const fGeo = new THREE.BufferGeometry();
        fGeo.setAttribute('position', new THREE.Float32BufferAttribute(foldPos, 3));
        const fLines = new THREE.LineSegments(fGeo, ctx.bagFoldLineMat);
        fLines.computeLineDistances();
        fLines.renderOrder = 12;
        ctx.hingeGroup.add(fLines);
      }
    }

    // 3. Internal Compartment(s) (Single or Multi-Drawer Per-Slot Paper/Foam) across all 0..100% phases
    ctx.cavityGroup.matrixAutoUpdate = true;
    ctx.cavityGroup.matrix.identity();
    ctx.cavityGroup.position.set(0, 0, 0);
    ctx.cavityGroup.rotation.set(0, 0, 0);
    ctx.cavityGroup.scale.set(1, 1, 1);
    ctx.cavityGroup.updateMatrixWorld(true);

    const buildSlotList = (): Array<{
      transform: Mat4;
      mode: CompartmentMode;
      bodies?: PaperCompartmentBody[];
      fallbackMesh?: CompartmentMeshState;
      foam?: FoamDesignState;
      products: ImportedMeshMeta[];
      subContainers: SubContainerConfig[];
      paperTrays: PaperTrayConfig[];
    }> => {
      if (
        params.style === 'drawer' &&
        drawerCompartments &&
        drawerCompartments.length > 0 &&
        drawerCavityTransforms &&
        drawerCavityTransforms.length > 0
      ) {
        return drawerCavityTransforms.map((tMat, idx) => {
          const cfg = drawerCompartments[idx] ?? drawerCompartments[0];
          return {
            transform: tMat,
            mode: cfg.mode,
            bodies: cfg.paperBodies,
            fallbackMesh: cfg.paperBodies[0]?.mesh,
            foam: cfg.foamState,
            products: cfg.importedMeshes ?? [],
            subContainers: cfg.subContainers ?? [],
            paperTrays: cfg.paperTrays ?? [],
          };
        });
      }
      return [
        {
          transform: cavityRootTransform,
          mode: compartmentMode,
          bodies: paperBodies,
          fallbackMesh: paperMesh,
          foam: foamState,
          products: importedMeshes,
          subContainers,
          paperTrays,
        },
      ];
    };

    if (showCompartment) {
      const slotList = buildSlotList();
      const { innerL, innerW } = getCavityInteriorBounds(params);

      for (const slot of slotList) {
        const slotGroup = new THREE.Group();
        const slotMat4 = new THREE.Matrix4();
        mat4ToThree(slot.transform, slotMat4);
        slotGroup.matrixAutoUpdate = false;
        slotGroup.matrix.copy(slotMat4);
        ctx.cavityGroup.add(slotGroup);

        const activeBodies: Array<{ colorHex: string; mesh: CompartmentMeshState }> =
          slot.mode === 'paper'
            ? slot.bodies && slot.bodies.length > 0
              ? slot.bodies.filter((b) => b.visible)
              : slot.fallbackMesh
                ? [{ colorHex: '#f5ebd6', mesh: slot.fallbackMesh }]
                : []
            : [];

        if (slot.mode === 'paper' && activeBodies.length > 0) {
          const cutSegs: number[] = [];
          const creaseSegs: number[] = [];

          for (const body of activeBodies) {
            const bodyMesh = body.mesh;
            const bodyIsSolid = Boolean(bodyMesh.isSolidified ?? bodyMesh.isConfirmed ?? false);
            const paperT = Math.max(
              0.2,
              Math.min(6.0, bodyMesh.paperThicknessMm ?? Math.min(params.boardThickness, 3.0))
            );
            const useSolidify = bodyIsSolid && paperT >= 0.15;
            const solidifyMap = useSolidify ? computeSheetSolidifyOffsets(bodyMesh, paperT) : null;
            const bodyMat = new THREE.MeshPhysicalMaterial({
              color: body.colorHex,
              roughness: 0.84,
              metalness: 0.0,
              ior: 1.45,
              specularIntensity: 0.14,
              sheen: studioRef.current.paperSheen * 0.45,
              sheenRoughness: 0.72,
              sheenColor: new THREE.Color('#f7f2e8'),
              envMapIntensity: studioRef.current.envIntensity,
              side: useSolidify ? THREE.FrontSide : THREE.DoubleSide,
              polygonOffset: true,
              polygonOffsetFactor: 1,
              polygonOffsetUnits: 1,
            });
            ctx.dynamicPaperMaterials.push(bodyMat);

            for (const face of Object.values(bodyMesh.faces)) {
              const { basis, clipped } = getFaceCutoutsInLocal2D(bodyMesh, face, slot.bodies);
              const validLoops = clipped.outerLoops.filter((loop) => loop.length >= 3);
              if (validLoops.length === 0) continue;

              if (!wireframe) {
                let sheetGeo: THREE.BufferGeometry | null = null;
                if (useSolidify && solidifyMap) {
                  sheetGeo = buildSolidifiedFaceGeometry(
                    bodyMesh,
                    face,
                    solidifyMap,
                    paperT,
                    slot.bodies,
                    true
                  );
                } else {
                  const shapes: THREE.Shape[] = validLoops.map((loop) => {
                    const s = new THREE.Shape();
                    s.moveTo(loop[0].x, loop[0].y);
                    for (let i = 1; i < loop.length; i++) s.lineTo(loop[i].x, loop[i].y);
                    s.closePath();
                    return s;
                  });
                  for (const hole of clipped.holes) {
                    const ownerIdx = getSmallestEnclosingLoopIndex2D(hole.center, validLoops);
                    if (ownerIdx >= 0) {
                      const p = new THREE.Path();
                      p.absarc(hole.center.x, hole.center.y, hole.r, 0, Math.PI * 2, true);
                      shapes[ownerIdx].holes.push(p);
                    }
                  }
                  for (const pHole of clipped.polyHoles) {
                    if (pHole.ring.length < 3) continue;
                    const ownerIdx = getSmallestEnclosingLoopIndex2D(pHole.ring[0], validLoops);
                    if (ownerIdx >= 0) {
                      const p = new THREE.Path();
                      p.moveTo(pHole.ring[0].x, pHole.ring[0].y);
                      for (let i = 1; i < pHole.ring.length; i++) p.lineTo(pHole.ring[i].x, pHole.ring[i].y);
                      p.closePath();
                      shapes[ownerIdx].holes.push(p);
                    }
                  }
                  sheetGeo = new THREE.ShapeGeometry(shapes, 20);
                  const posAttr = sheetGeo.getAttribute('position');
                  for (let i = 0; i < posAttr.count; i++) {
                    const lx = posAttr.getX(i);
                    const ly = posAttr.getY(i);
                    const lz = posAttr.getZ(i);
                    posAttr.setXYZ(
                      i,
                      basis.origin.x + basis.uAxis.x * lx + basis.vAxis.x * ly + basis.normal.x * lz,
                      basis.origin.y + basis.uAxis.y * lx + basis.vAxis.y * ly + basis.normal.y * lz,
                      basis.origin.z + basis.uAxis.z * lx + basis.vAxis.z * ly + basis.normal.z * lz
                    );
                  }
                  posAttr.needsUpdate = true;
                  sheetGeo.computeVertexNormals();
                  const normAttr = sheetGeo.getAttribute('normal');
                  const uv1Arr = new Float32Array(posAttr.count * 2);
                  for (let i = 0; i < posAttr.count; i++) {
                    const px = posAttr.getX(i);
                    const py = posAttr.getY(i);
                    const pz = posAttr.getZ(i);
                    const nx = normAttr ? Math.abs(normAttr.getX(i)) : 0;
                    const ny = normAttr ? Math.abs(normAttr.getY(i)) : 1;
                    const nz = normAttr ? Math.abs(normAttr.getZ(i)) : 0;
                    if (ny >= nx && ny >= nz) {
                      uv1Arr[i * 2] = px / 32;
                      uv1Arr[i * 2 + 1] = pz / 32;
                    } else if (nx >= nz) {
                      uv1Arr[i * 2] = pz / 32;
                      uv1Arr[i * 2 + 1] = py / 32;
                    } else {
                      uv1Arr[i * 2] = px / 32;
                      uv1Arr[i * 2 + 1] = py / 32;
                    }
                  }
                  sheetGeo.setAttribute('uv1', new THREE.BufferAttribute(uv1Arr, 2));
                }
                if (sheetGeo) {
                  const fMesh = new THREE.Mesh(sheetGeo, bodyMat);
                  fMesh.position.y += 0.15;
                  fMesh.castShadow = true;
                  fMesh.receiveShadow = true;
                  slotGroup.add(fMesh);
                }
              }

              const halfT = useSolidify ? paperT * 0.5 : 0;
              const nLift = halfT + 0.14;
              const liftSigns = useSolidify ? [1, -1] : [1];
              const local2DTo3D = (lx: number, ly: number, sign = 1): [number, number, number] => [
                basis.origin.x + basis.uAxis.x * lx + basis.vAxis.x * ly + basis.normal.x * (nLift * sign),
                basis.origin.y + basis.uAxis.y * lx + basis.vAxis.y * ly + basis.normal.y * (nLift * sign),
                basis.origin.z + basis.uAxis.z * lx + basis.vAxis.z * ly + basis.normal.z * (nLift * sign),
              ];

              for (const hole of clipped.holes) {
                const segs = 28;
                for (const sign of liftSigns) {
                  for (let s = 0; s < segs; s++) {
                    const a0 = (s / segs) * Math.PI * 2;
                    const a1 = ((s + 1) / segs) * Math.PI * 2;
                    cutSegs.push(
                      ...local2DTo3D(hole.center.x + Math.cos(a0) * hole.r, hole.center.y + Math.sin(a0) * hole.r, sign),
                      ...local2DTo3D(hole.center.x + Math.cos(a1) * hole.r, hole.center.y + Math.sin(a1) * hole.r, sign)
                    );
                  }
                }
              }
              for (const pHole of clipped.polyHoles) {
                if (pHole.ring.length < 3) continue;
                for (const sign of liftSigns) {
                  for (let i = 0; i < pHole.ring.length; i++) {
                    const va = pHole.ring[i];
                    const vb = pHole.ring[(i + 1) % pHole.ring.length];
                    cutSegs.push(...local2DTo3D(va.x, va.y, sign), ...local2DTo3D(vb.x, vb.y, sign));
                  }
                }
              }
            }

            if (wireframe || outlineMode !== 'off') {
              const halfT = useSolidify ? paperT * 0.5 : 0;
              const liftSigns = useSolidify ? [1, -1] : [1];
              for (const edge of Object.values(bodyMesh.edges)) {
                const va = bodyMesh.vertices[edge.v0];
                const vb = bodyMesh.vertices[edge.v1];
                if (!va || !vb) continue;

                const intervals = clipEdgeIntervalsOutsideCutouts3D(bodyMesh, va, vb, slot.bodies);
                if (intervals.length === 0) continue;

                let nx = 0;
                let ny = 0;
                let nz = 0;
                for (const fid of edge.faceIds) {
                  const f = bodyMesh.faces[fid];
                  if (!f) continue;
                  const b = computeFaceBasis3D(bodyMesh, f);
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
                  const f = bodyMesh.faces[fid];
                  if (!f) continue;
                  const b = computeFaceBasis3D(bodyMesh, f);
                  const d = Math.abs(nx * b.normal.x + ny * b.normal.y + nz * b.normal.z);
                  if (d > 0.25 && d < minDot) minDot = d;
                }
                const cornerLift = useSolidify ? halfT / minDot + 0.14 : 0.14;
                const isCoplanarJoin =
                  !edge.isCut && edge.faceIds.length === 2 && isEdgeCoplanar(bodyMesh, edge);
                if (!isCoplanarJoin) {
                  const target = edge.isCut ? cutSegs : creaseSegs;
                  for (const [t0, t1] of intervals) {
                    const paX = va.x + (vb.x - va.x) * t0;
                    const paY = va.y + (vb.y - va.y) * t0;
                    const paZ = va.z + (vb.z - va.z) * t0;
                    const pbX = va.x + (vb.x - va.x) * t1;
                    const pbY = va.y + (vb.y - va.y) * t1;
                    const pbZ = va.z + (vb.z - va.z) * t1;
                    for (const sign of liftSigns) {
                      const l = sign * cornerLift;
                      target.push(
                        paX + nx * l,
                        paY + ny * l,
                        paZ + nz * l,
                        pbX + nx * l,
                        pbY + ny * l,
                        pbZ + nz * l
                      );
                    }
                  }
                }
              }
            }
          }

          if (cutSegs.length > 0 && (wireframe || outlineMode !== 'off')) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(cutSegs, 3));
            const cutLines = new THREE.LineSegments(g, ctx.paperCutMat);
            cutLines.renderOrder = 10;
            slotGroup.add(cutLines);
          }
          if (creaseSegs.length > 0 && (wireframe || outlineMode !== 'off')) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(creaseSegs, 3));
            const creaseLines = new THREE.LineSegments(g, ctx.paperCreaseMat);
            creaseLines.renderOrder = 10;
            slotGroup.add(creaseLines);
          }
        } else if (slot.mode === 'foam' && slot.foam) {
          const tiers = buildFoamBooleanTiers(slot.foam, innerL, innerW);

          for (const tier of tiers) {
            if (tier.elevationY <= 0.2) continue;
            const mat = tier.cutDepth === 0 ? ctx.foamMat : ctx.foamFloorMat;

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
                const tierGeom = new THREE.ExtrudeGeometry(shape, {
                  depth: tier.elevationY,
                  bevelEnabled: false,
                  curveSegments: 8,
                });
                tierGeom.rotateX(-Math.PI / 2);

                if (!wireframe) {
                  const tierMesh = new THREE.Mesh(tierGeom, mat);
                  tierMesh.position.y = 0.15;
                  tierMesh.castShadow = tier.cutDepth === 0;
                  tierMesh.receiveShadow = true;
                  slotGroup.add(tierMesh);
                }

                if (wireframe || compEdgeOpacity > 0) {
                  const edgesGeo = new THREE.EdgesGeometry(tierGeom, 28);
                  const edgesObj = new THREE.LineSegments(edgesGeo, ctx.compEdgeMat);
                  edgesObj.position.y = 0.15;
                  edgesObj.renderOrder = 10;
                  slotGroup.add(edgesObj);
                }

                if (wireframe) {
                  tierGeom.dispose();
                }
              } catch {
                // Skip malformed tier polygon cleanly
              }
            }
          }
        }

        // Straight Tuck End (STE) sub-containers inside this cavity
        if (slot.subContainers && slot.subContainers.length > 0) {
          for (const sub of slot.subContainers) {
            if (!sub.visible) continue;
            slotGroup.add(buildSubContainerGroup3D(sub));
          }
        }

        // Hanging rectangular paper trays with mandatory extended rim flaps
        if (slot.paperTrays && slot.paperTrays.length > 0) {
          const refBodyMesh = activeBodies[0]?.mesh ?? slot.fallbackMesh;
          const refDeckY = refBodyMesh ? refBodyMesh.deckHeight : Math.max(12, params.height * 0.5);
          const refRects = refBodyMesh ? refBodyMesh.rectCutouts : [];
          for (const tray of slot.paperTrays) {
            if (!tray.visible) continue;
            slotGroup.add(buildPaperTrayGroup3D(tray, refRects, refDeckY));
          }
        }

        // Optional imported product reference meshes riding inside this compartment slot
        if (showProducts && slot.products.length > 0 && importedMeshObjectsRef) {
          const prodContainer = new THREE.Group();
          prodContainer.matrixAutoUpdate = false;
          prodContainer.matrix.copy(slotMat4);
          ctx.productsGroup.add(prodContainer);
          for (const meta of slot.products) {
            const srcGroup = importedMeshObjectsRef.current.get(meta.id);
            if (!srcGroup) continue;
            const clone = srcGroup.clone(true);
            clone.position.set(meta.position[0], meta.position[1], meta.position[2]);
            clone.rotation.set(
              THREE.MathUtils.degToRad(meta.rotationDeg[0]),
              THREE.MathUtils.degToRad(meta.rotationDeg[1]),
              THREE.MathUtils.degToRad(meta.rotationDeg[2])
            );
            clone.scale.setScalar(meta.scale);
            prodContainer.add(clone);
          }
        }
      }
    }

    // Keep ground floor cleanly beneath lowest slab with wider gap to grid to prevent depth fighting
    const groundY = Math.min(0, minWorldY) - 0.35;
    ctx.floorMesh.position.y = groundY;
    ctx.depthFloor.mesh.position.y = groundY - 0.08;
    ctx.gridHelper.position.y = groundY - 0.25;

    ctx.requestRender();
  }, [
    slabs,
    hinges,
    cordHandles,
    cavityRootTransform,
    drawerCavityTransforms,
    simProgress,
    wireframe,
    outlineMode,
    showPaperCraftLines,
    showFlapsHighlight,
    showWrapArtwork,
    showCompartment,
    showProducts,
    compartmentMode,
    paperBodies,
    paperMesh,
    foamState,
    drawerCompartments,
    params,
    importedMeshes,
    importedMeshObjectsRef,
    subContainers,
    paperTrays,
    textureRevision,
  ]);

  const animateToPreset = useCallback(
    (preset: CameraPreset) => {
      const ctx = threeCtxRef.current;
      if (!ctx) return;
      const dist = Math.max(80, sceneScaleRef * preset.distFactor);
      const yaw = THREE.MathUtils.degToRad(preset.yawDeg);
      const pitch = THREE.MathUtils.degToRad(preset.pitchDeg);
      const goalTarget = new THREE.Vector3(0, 12, 0);
      const goalPos = new THREE.Vector3(
        goalTarget.x + dist * Math.cos(pitch) * Math.sin(yaw),
        goalTarget.y + dist * Math.sin(pitch),
        goalTarget.z + dist * Math.cos(pitch) * Math.cos(yaw)
      );
      ctx.camAnim = { goalPos, goalTarget };
      ctx.requestRender();
    },
    [sceneScaleRef]
  );

  const animateToAxisView = useCallback(
    (view: 'iso' | 'corner' | AxisViewDirection) => {
      const map: Record<'iso' | 'corner' | AxisViewDirection, CameraPreset> = {
        iso: CAMERA_PRESETS[0],
        corner: CAMERA_PRESETS[4],
        '+y': { label: 'Top', yawDeg: 0, pitchDeg: 86, distFactor: 1.45 },
        '-y': { label: 'Bottom', yawDeg: 0, pitchDeg: -86, distFactor: 1.45 },
        '+z': { label: 'Front', yawDeg: 0, pitchDeg: 8, distFactor: 1.45 },
        '-z': { label: 'Back', yawDeg: 180, pitchDeg: 8, distFactor: 1.45 },
        '+x': { label: 'Side R', yawDeg: 90, pitchDeg: 10, distFactor: 1.45 },
        '-x': { label: 'Side L', yawDeg: -90, pitchDeg: 10, distFactor: 1.45 },
      };
      animateToPreset(map[view]);
      setCameraPresetState((prev) => ({
        active: view,
        topDir: view === '+y' || view === '-y' ? view : prev.topDir,
        frontDir: view === '+z' || view === '-z' ? view : prev.frontDir,
        sideDir: view === '+x' || view === '-x' ? view : prev.sideDir,
      }));
    },
    [animateToPreset]
  );

  const handleTogglePresetGroup = useCallback(
    (group: 'iso' | 'top' | 'front' | 'side' | 'corner') => {
      if (group === 'iso' || group === 'corner') {
        animateToAxisView(group);
        return;
      }
      if (group === 'top') {
        const next: '+y' | '-y' =
          cameraPresetState.active === '+y'
            ? '-y'
            : cameraPresetState.active === '-y'
              ? '+y'
              : cameraPresetState.topDir;
        animateToAxisView(next);
        return;
      }
      if (group === 'front') {
        const next: '+z' | '-z' =
          cameraPresetState.active === '+z'
            ? '-z'
            : cameraPresetState.active === '-z'
              ? '+z'
              : cameraPresetState.frontDir;
        animateToAxisView(next);
        return;
      }
      const next: '+x' | '-x' =
        cameraPresetState.active === '+x'
          ? '-x'
          : cameraPresetState.active === '-x'
            ? '+x'
            : cameraPresetState.sideDir;
      animateToAxisView(next);
    },
    [animateToAxisView, cameraPresetState]
  );

  const togglePlay = () => {
    animTargetRef.current = null;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (simProgress >= 99) onChangeSimProgress(0);
      setIsPlaying(true);
    }
  };

  const triggerBagFlattenAnim = () => {
    const isNearFlatPack = Math.abs(simProgress - 64) < 6;
    if (isNearFlatPack) {
      animTargetRef.current = 100;
    } else {
      animTargetRef.current = 64;
    }
    setIsPlaying(true);
  };

  const cycleOutlineMode = () => {
    setOutlineMode((prev) => (prev === 'fine' ? 'minimal' : prev === 'minimal' ? 'off' : 'fine'));
  };

  const phaseLabel =
    params.style === 'bag'
      ? simProgress < 28
        ? 'Phase 1 · Folding Bag Tube, Cuff & Side Seam'
        : simProgress < 44
          ? 'Phase 2 · Threading Handles & Closing Bottom'
          : simProgress < 66
            ? 'Phase 3 · Folding & Flattening Gussets (Flat-Pack)'
            : simProgress < 84
              ? 'Phase 4 · Pop-Open Upright & Seating Insert'
              : simProgress < 100
                ? 'Phase 5 · Lifting Cord Handles'
                : 'Assembled Gusseted Paper Bag'
      : params.style === 'reft'
        ? simProgress < 28
          ? 'Phase 1 · Folding Front/Back Walls & Dust Flaps'
          : simProgress < 53
            ? 'Phase 2 · Rolling Side Wings & Locking Dust Flaps'
            : simProgress < 64
              ? 'Phase 3 · Seating Insert'
              : simProgress < 82
                ? (params.reftLockType ?? 'tabs') === 'cherry'
                  ? 'Phase 4 · Folding Cherry Locks & Lid Dust Flaps'
                  : 'Phase 4 · Folding Front Lock Tabs & Lid Dust Flaps'
                : simProgress < 100
                  ? (params.reftLockType ?? 'tabs') === 'cherry'
                    ? 'Phase 5 · Closing Lid & Engaging Cherry Locks'
                    : 'Phase 5 · Closing Lid & Seating Front Lock Tabs'
                  : 'Assembled Roll-End Front Tuck Box'
        : params.style === 'gable'
          ? simProgress < 24
            ? 'Phase 1 · Tucking Glue Flap & Wrapping Tube'
            : simProgress < 48
              ? 'Phase 2 · Standing Upright & Crash-Locking Bottom'
              : simProgress < 60
                ? 'Phase 3 · Seating Insert'
                : simProgress < 78
                  ? 'Phase 4 · Closing Roof & Meeting Carry Handles'
                  : simProgress < 100
                    ? 'Phase 5 · Locking End Triangles Over Handle Horns'
                    : 'Assembled Gable Carry Box'
          : params.style === 'cylinder'
            ? simProgress < 45
              ? 'Phase 1 · Exploded Lid & Base Tube'
              : simProgress < 100
                ? 'Phase 2 · Telescoping Lid onto Base'
                : 'Assembled Round Rigid Tube'
            : params.style === 'pillow'
              ? simProgress < 50
                ? 'Phase 1 · Curving Pillow Body'
                : simProgress < 100
                  ? 'Phase 2 · Folding Curved End Flaps'
                  : 'Assembled Pillow Gift Box'
              : params.style === 'polygon'
                ? simProgress < 55
                  ? `Phase 1 · Wrapping ${params.polygonSides === 8 ? 'Octagonal' : 'Hexagonal'} Walls`
                  : simProgress < 100
                    ? 'Phase 2 · Closing Base & Top Flaps'
                    : `Assembled ${params.polygonSides === 8 ? 'Octagon' : 'Hexagon'} Box`
                : params.style === 'pizza'
                  ? simProgress < 35
                    ? 'Phase 1 · Raising Side & Back Walls'
                    : simProgress < 72
                      ? 'Phase 2 · Folding Lid Wings & Front Lock'
                      : simProgress < 100
                        ? 'Phase 3 · Closing Hinged Lid'
                        : 'Assembled Pizza / Flat Hinged Box'
          : params.style === 'rsc'
            ? simProgress < 46
              ? 'Phase 1 · Folding Tube & Glue Joint'
              : simProgress < 72
                ? 'Phase 2 · Folding Bottom Slotted Flaps'
                : simProgress < 100
                  ? 'Phase 3 · Closing Top Slotted Flaps'
                  : 'Assembled RSC Carton (0201)'
            : params.style === 'ste'
              ? simProgress < 42
                ? 'Phase 1 · Folding Tube & Side Glue Flap'
                : simProgress < 58
                  ? 'Phase 2 · Tucking Dust Flaps'
                  : simProgress < 74
                    ? 'Phase 3 · Closing Bottom Straight Tuck'
                    : simProgress < 100
                      ? 'Phase 4 · Closing Top Straight Tuck'
                      : 'Assembled STE Carton'
              : params.style === 'crashlock'
                ? simProgress < 42
                  ? 'Phase 1 · Folding Tube & Pre-Glued Side Seam'
                  : simProgress < 60
                    ? 'Phase 2 · Snapping Auto-Lock Bottom'
                    : simProgress < 76
                      ? 'Phase 3 · Tucking Top Dust Flaps'
                      : simProgress < 100
                        ? 'Phase 4 · Closing Top Tuck Cover'
                        : params.crashlockHangTab !== false
                          ? 'Assembled Crash-Lock Carton (Hang Slot)'
                          : 'Assembled Crash-Lock Carton'
                : params.style === 'rte'
                  ? simProgress < 42
                    ? 'Phase 1 · Folding Tube & Side Glue Flap'
                    : simProgress < 58
                      ? 'Phase 2 · Tucking Dust Flaps'
                      : simProgress < 74
                        ? 'Phase 3 · Seating Insert & Bottom Closure'
                        : simProgress < 100
                          ? 'Phase 4 · Closing Top Tuck Lid'
                          : params.rteBottomSeal === 'glued'
                            ? 'Assembled Glued-Bottom Carton'
                            : 'Assembled RTE Carton'
            : params.style === 'drawer'
              ? simProgress < 48
                ? 'Phase 1 · Folding Drawer & Rigid Sleeve'
                : simProgress < 64
                  ? 'Phase 2 · Staged Lift & Seat Insert'
                  : simProgress < 82
                    ? 'Phase 3 · Exiting & Aligning Normal to Opening'
                    : simProgress < 100
                      ? 'Phase 4 · Sliding Drawer 90° Into Sleeve'
                      : 'Assembled Drawer & Sleeve'
              : params.style === 'magnetic'
                ? simProgress < 50
                  ? 'Phase 1 · Folding Inner Tray & Spine Hinges'
                  : simProgress < 78
                    ? 'Phase 2 · Seating Tray & Insert'
                    : simProgress < 100
                      ? 'Phase 3 · Closing Book Cover & Magnetic Flap'
                      : 'Assembled Magnetic Book Box'
                : simProgress < 50
                  ? 'Phase 1 · Folding Trays on Review Plane'
                  : simProgress < 78
                    ? 'Phase 2 · 90° Lift & Travel Component Assembly'
                    : simProgress < 100
                      ? 'Phase 3 · Flipping & Seating Lid 90° Down'
                      : 'Assembled Rigid Box';

  const outlineButtonLabel =
    outlineMode === 'fine' ? 'Outlines: Fine' : outlineMode === 'minimal' ? 'Outlines: Light' : 'Outlines: Off';

  if (compact) {
    return (
      <div
        className="relative flex-1 min-w-0 min-h-0 h-full overflow-hidden select-none"
        style={{
          background: `linear-gradient(180deg, ${studio.bgColor} 0%, ${studio.bgColor2} 100%)`,
        }}
      >
        <div
          ref={viewportRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />

        {/* Quiet top-left label */}
        <div className="absolute top-3 left-3 studio-dock rounded-lg px-2.5 py-1.5 text-xs text-[#182139] dark:text-white font-medium flex items-center gap-2 pointer-events-none z-10">
          <span>3D Preview</span>
          <span className="text-[#a8b6d0] dark:text-[#9ca3af]" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-[#43516a] dark:text-[#dbe4f5] tabular-nums">
            {Math.round(simProgress)}% folded
          </span>
        </div>

        {/* Quiet top-right controls (open/peek lid + expand to full 3D workbench) */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          {!['rte', 'ste', 'crashlock', 'rsc', 'reft', 'gable', 'bag', 'pillow', 'polygon'].includes(params.style) && (
            <button
              type="button"
              onClick={() => setHideLidForPeek((v) => !v)}
              title="Toggle open lid / peek inside"
              aria-pressed={hideLidForPeek}
              className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                hideLidForPeek
                  ? 'bg-[#304bb6] border-[#304bb6] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-white dark:text-[#17191c]'
                  : 'studio-dock text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
              }`}
            >
              <PackageOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">{hideLidForPeek ? 'Close' : 'Peek'}</span>
            </button>
          )}
          {onExpand3D && (
            <button
              type="button"
              onClick={onExpand3D}
              title="Open full 3D workbench with scene controls"
              aria-label="Open full 3D workbench"
              className="h-8 px-2.5 studio-dock inline-flex items-center gap-1.5 text-xs font-medium text-[#182139] dark:text-white hover:border-[#304bb6] dark:hover:border-[#a5b5ff] hover:text-[#304bb6] dark:hover:text-[#a5b5ff] rounded-lg transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Full 3D</span>
            </button>
          )}
        </div>

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#202a42] dark:bg-[#141a2b] text-[#e8efe9] text-sm p-6 z-20">
            {webglError}
          </div>
        )}

        {/* Slim floating bottom fold scrub bar */}
        <div className="absolute bottom-[72px] left-1/2 -translate-x-1/2 z-20 w-[min(320px,calc(100%-24px))]">
          <div className="studio-dock fc-fold-dock rounded-xl px-2.5 py-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying && animTargetRef.current === null ? 'Pause fold animation' : 'Play fold animation'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#304bb6] hover:bg-[#263b94] dark:bg-[#a5b5ff] dark:hover:bg-[#bdcaff] text-white dark:text-[#17191c] transition-colors shrink-0 cursor-pointer"
            >
              {isPlaying && animTargetRef.current === null ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={simProgress}
              onChange={(e) => {
                animTargetRef.current = null;
                setIsPlaying(false);
                onChangeSimProgress(Number(e.target.value));
              }}
              aria-label="Folding simulation progress"
              style={{ '--fc-slider-pct': `${Math.max(0, Math.min(100, simProgress))}%` } as React.CSSProperties}
              className="fc-fold-slider flex-1 min-w-0"
            />
            <span className="font-mono text-xs font-semibold text-[#182139] dark:text-white tabular-nums w-10 text-right shrink-0">
              {Math.round(simProgress)}%
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-3 xl:gap-0 min-w-0 min-h-0 lg:h-full">
      {/* Upper Row: Center 3D Stage (with Floating Toolbar) + Right Sliding Inspector Panel */}
      <div className="flex-1 flex flex-col xl:flex-row gap-3 xl:gap-0 min-w-0 min-h-0 overflow-hidden">
        {/* Center Stage */}
        <div
          data-silhouette-region="assembly3d-stage"
          className="flex-1 flex flex-col gap-2 xl:gap-0 min-w-0 min-h-[200px] sm:min-h-[260px] xl:min-h-0"
        >
          {/* Top-center Floating Pill Toolbar */}
          <div className="flex items-center justify-center shrink-0 z-20 xl:py-1.5 xl:px-3 xl:border-b-[0.5px] xl:border-[#cbd4e5]/70 xl:dark:border-[#303d56]">
            <div className="pdf-mint-pill rounded-[14px] px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-1.5 max-w-full">
              <button
                type="button"
                onClick={() => setHideLidForPeek((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                  hideLidForPeek
                    ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                    : 'bg-[#d2dcf0]/75 dark:bg-[#23272e] border-[#303e59]/35 dark:border-[#3e434d] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#e9eef9] dark:hover:bg-[#2b3038] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
                }`}
              >
                <PackageOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Lid</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCompartment((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                  showCompartment
                    ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                    : 'bg-[#d2dcf0]/75 dark:bg-[#23272e] border-[#303e59]/35 dark:border-[#3e434d] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#e9eef9] dark:hover:bg-[#2b3038] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Insert</span>
              </button>

              <button
                type="button"
                onClick={() => setShowWrapArtwork((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                  showWrapArtwork
                    ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                    : 'bg-[#d2dcf0]/75 dark:bg-[#23272e] border-[#303e59]/35 dark:border-[#3e434d] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#e9eef9] dark:hover:bg-[#2b3038] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wrap</span>
              </button>

              <button
                type="button"
                onClick={() => updateStudio({ showGrid: !studio.showGrid })}
                title={studio.showGrid ? 'Hide floor grid' : 'Show floor grid'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                  studio.showGrid
                    ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                    : 'bg-[#d2dcf0]/75 dark:bg-[#23272e] border-[#303e59]/35 dark:border-[#3e434d] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#e9eef9] dark:hover:bg-[#2b3038] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Grid</span>
              </button>

              {importedMeshes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowProducts((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                    showProducts
                      ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                      : 'bg-[#d2dcf0]/75 dark:bg-[#23272e] border-[#303e59]/35 dark:border-[#3e434d] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#e9eef9] dark:hover:bg-[#2b3038] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Products ({importedMeshes.length})</span>
                </button>
              )}

              <PinnableDropdown
                panelId="assembly3d.cameraRender"
                label="View"
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                overWebGL={true}
                onMintPill={true}
                widthClass="w-72"
              >
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-medium text-[#303e59] dark:text-[#dbe4f5]">Projection</span>
                      <button
                        type="button"
                        onClick={() => setProjectionMode((m) => (m === 'persp' ? 'ortho' : 'persp'))}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border cursor-pointer ${
                          projectionMode === 'ortho'
                            ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                            : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/35 dark:border-[#383d46] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                        }`}
                      >
                        <Camera className="w-3 h-3" />
                        <span>{projectionMode === 'persp' ? 'Perspective' : 'Orthographic'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={cycleOutlineMode}
                        className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/35 dark:border-[#383d46] text-[#182139] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a] cursor-pointer text-left"
                      >
                        {outlineButtonLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWireframe((w) => !w)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer ${
                          wireframe
                            ? 'bg-[#c5d1e6] dark:bg-[#283554] border-[#303e59]/55 dark:border-[#a5b5ff]/50 text-[#182139] dark:text-[#f5deb8]'
                            : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/35 dark:border-[#383d46] text-[#182139] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                        }`}
                      >
                        <Box className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{wireframe ? 'Wireframe' : 'Solid PBR'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFlapsHighlight((v) => !v)}
                        className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer text-left ${
                          showFlapsHighlight
                            ? 'bg-[#f5ecd1] dark:bg-[#362c1c] border-[#b89543]/55 dark:border-[#a5b5ff]/50 text-[#6c4f13] dark:text-[#f3d18d]'
                            : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/35 dark:border-[#383d46] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                        }`}
                      >
                        Highlight Flaps
                      </button>
                      <button
                        type="button"
                        onClick={() => animateToPreset(CAMERA_PRESETS[0])}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#303e59] dark:text-[#e8eef9] bg-[#e3e9f5] dark:bg-[#23272e] border border-[#b7c3d9]/35 dark:border-[#383d46] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a] rounded-md cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset Camera</span>
                      </button>
                    </div>
                  </div>
                </div>
              </PinnableDropdown>

              <button
                type="button"
                onClick={onExport3D}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-[#f3f6fc] dark:text-[#17191c] bg-[#304bb6] hover:bg-[#263b94] dark:bg-[#a5b5ff] dark:hover:bg-[#bdcaff] border border-[#26397e] dark:border-[#a5b5ff] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export 3D</span>
              </button>

              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                aria-expanded={inspectorOpen}
                title={inspectorOpen ? 'Hide scene controls' : 'Show scene controls'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                  inspectorOpen
                    ? 'bg-[#e2e9fa] dark:bg-[#2c3038] border-[#9db0e0] dark:border-[#4b515e] text-[#304bb6] dark:text-[#b7c5ff]'
                    : 'bg-[#dce4f2] dark:bg-[#23272e] border-[#b5c3de] dark:border-[#383d46] text-[#43516a] dark:text-[#e8eef9] hover:text-[#182139] dark:hover:text-[#f5f1e8]'
                }`}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Controls</span>
              </button>
            </div>
          </div>

          {/* Interactive Three.js Viewport */}
          <div
            className="flex-1 relative select-none overflow-hidden"
            style={{
              background: `linear-gradient(180deg, ${studio.bgColor} 0%, ${studio.bgColor2} 100%)`,
            }}
          >
            <div
              ref={viewportRef}
              className="w-full h-full cursor-grab active:cursor-grabbing"
            />

            {/* Phase Badge in top-left corner */}
            <div className="absolute top-3 left-3 sage-hud-surface border rounded-md px-2.5 py-1 text-[11px] font-mono text-[#182139] dark:text-white font-medium tabular-nums pointer-events-none">
              {phaseLabel}
            </div>

            {/* Interactive 3D Camera Orientation Gizmo */}
            <div className="absolute top-3 right-3 z-20">
              <CameraOrientationGizmo
                ref={gizmoRef}
                onSelectAxis={(ax) => animateToAxisView(ax)}
                size={92}
              />
            </div>

            {webglError && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#202a42] dark:bg-[#141a2b] text-[#e8efe9] text-sm p-6">
                {webglError}
              </div>
            )}

            {/* Orbit Hint */}
            <div className="hidden sm:block absolute bottom-2.5 left-2.5 sage-hud-surface border rounded-md px-2.5 py-1 text-[11px] text-[#303e59] dark:text-[#dbe4f5] font-mono tabular-nums pointer-events-none">
              Left drag: orbit · Right drag: pan · Scroll: zoom ({zoomPercent}%)
            </div>
          </div>
        </div>

        {/* Backdrop for slide-over Controls drawer below xl */}
        {!isXlViewport && inspectorOpen && (
          <button
            type="button"
            aria-label="Close scene controls"
            onClick={() => setInspectorOpen(false)}
            className="fixed inset-0 z-40 bg-[#182139]/35 dark:bg-black/60 backdrop-blur-[1px] cursor-pointer"
          />
        )}

        {/* Right Sliding Inspector Panel (inline at xl+, slide-over drawer below xl) */}
        <div
          data-silhouette-region={isXlViewport && inspectorOpen ? 'assembly3d-inspector' : undefined}
          aria-label="3D scene and advanced controls"
          aria-hidden={!inspectorOpen}
          style={
            isXlViewport
              ? {
                  width: inspectorOpen ? 276 : 0,
                  opacity: inspectorOpen ? 1 : 0,
                  transform: inspectorOpen ? 'translateX(0)' : 'translateX(28px)',
                }
              : {
                  transform: inspectorOpen ? 'translateX(0)' : 'translateX(100%)',
                }
          }
          className={
            isXlViewport
              ? `flex shrink-0 h-full overflow-hidden fc-slide-panel ${
                  inspectorOpen ? 'pointer-events-auto' : 'pointer-events-none'
                }`
              : `fixed inset-y-0 right-0 z-50 w-[min(320px,90vw)] max-w-full bg-[#f5f7fc] dark:bg-[#192136] shadow-2xl border-l-[0.5px] border-[#cbd4e5] dark:border-[#303d56] flex flex-col overflow-hidden fc-slide-drawer ${
                  inspectorOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
                }`
          }
        >
          <aside className="w-full xl:w-[276px] shrink-0 bg-transparent xl:border-l-[0.5px] border-[#cbd4e5]/70 dark:border-[#303d56] flex flex-col min-h-0 h-full overflow-x-hidden overflow-y-auto">
          {!isXlViewport && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b-[0.5px] border-[#cbd4e5] dark:border-[#303d56] fc-window-band shrink-0">
              <span className="text-xs font-semibold text-[#182139] dark:text-white">
                Scene & Controls
              </span>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                aria-label="Close scene controls"
                className="p-1 rounded-md text-[#43516a] dark:text-[#e8eef9] hover:bg-[#dce4f2] dark:hover:bg-[#293650] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <CollapsiblePanel
            panelId="assembly3d.kinematics"
            title="Fold Kinematics"
            priority="high"
            summary={`${((wallFoldRad * 180) / Math.PI).toFixed(0)}°`}
            headerActions={<Eye className="w-3.5 h-3.5 text-[#304bb6] dark:text-[#a5b5ff] mr-0.5" aria-hidden="true" />}
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[11px] tabular-nums">
              <span className="text-[#53627b] dark:text-[#c4cee2]">Board Caliper T</span>
              <span className="text-[#182139] dark:text-white font-semibold text-right">
                {formatDim(T, params.unit, 2)} {params.unit}
              </span>
              <span className="text-[#53627b] dark:text-[#c4cee2]">Score Method</span>
              <span className="text-[#182139] dark:text-white font-semibold text-right">
                {params.style === 'rte' ||
                params.style === 'ste' ||
                params.style === 'crashlock' ||
                params.style === 'rsc' ||
                params.style === 'bag' ||
                params.style === 'reft' ||
                params.style === 'gable' ||
                params.style === 'pillow' ||
                params.style === 'polygon' ||
                params.style === 'pizza'
                  ? 'Steel-Rule Die'
                  : params.style === 'cylinder'
                    ? 'Spiral / Rigid Tube'
                    : isVGroove
                      ? `${params.vGrooveAngle}° V-Groove`
                      : `2× Crease (K=${params.kFactor})`}
              </span>
              <span className="text-[#53627b] dark:text-[#c4cee2]">
                {params.style === 'bag'
                  ? 'Gusset Fold'
                  : params.style === 'rte' ||
                      params.style === 'ste' ||
                      params.style === 'crashlock' ||
                      params.style === 'rsc' ||
                      params.style === 'gable' ||
                      params.style === 'pillow' ||
                      params.style === 'polygon' ||
                      params.style === 'pizza'
                    ? 'Body Fold'
                    : params.style === 'reft'
                      ? 'Side Roll Fold'
                      : params.style === 'cylinder'
                        ? 'Lid Travel'
                        : 'Wall Fold'}
              </span>
              <span className="text-[#304bb6] dark:text-[#a5b5ff] font-semibold text-right">
                {((wallFoldRad * 180) / Math.PI).toFixed(1)}°
              </span>
              <span className="text-[#53627b] dark:text-[#c4cee2]">
                {params.style === 'rte' ||
                params.style === 'ste' ||
                params.style === 'crashlock' ||
                params.style === 'reft' ||
                params.style === 'pizza'
                  ? 'Dust Flap'
                  : params.style === 'rsc'
                    ? 'Major Flap'
                    : params.style === 'gable'
                      ? 'Roof Slope'
                      : params.style === 'pillow'
                        ? 'End Arc'
                        : params.style === 'polygon'
                          ? 'Lid Flap'
                          : 'Glue Flap'}
              </span>
              <span className="text-[#8a6116] dark:text-[#e6b86a] font-semibold text-right">
                {((flapFoldRad * 180) / Math.PI).toFixed(1)}°
              </span>
              <span className="text-[#53627b] dark:text-[#c4cee2]">Fit Clearance</span>
              <span className="text-[#182139] dark:text-white font-semibold text-right">
                {formatDim(clear, params.unit, 2)} {params.unit}
              </span>
            </div>
          </CollapsiblePanel>

          <CollapsiblePanel
            panelId="assembly3d.cameraPresets"
            title="Camera Views"
            priority="high"
            summary={projectionMode === 'ortho' ? 'Ortho' : 'Persp'}
          >
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'iso', label: 'Iso', title: 'Isometric View', isActive: cameraPresetState.active === 'iso' },
                  {
                    id: 'top',
                    label: cameraPresetState.active === '-y' ? 'Bottom' : 'Top',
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
                  {
                    id: 'corner',
                    label: 'Corner',
                    title: 'Corner Inspection View',
                    isActive: cameraPresetState.active === 'corner',
                  },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  title={cam.title}
                  onClick={() => handleTogglePresetGroup(cam.id)}
                  className={`py-1.5 px-2 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                    cam.isActive
                      ? 'bg-[#c5d1e6] dark:bg-[#283554] border-[#303e59]/55 dark:border-[#a5b5ff]/55 text-[#182139] dark:text-[#f5deb8] font-semibold'
                      : 'bg-[#e9eef9] dark:bg-[#23272e] border-[#b7c3d9]/30 dark:border-[#383d46] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => animateToPreset(CAMERA_PRESETS[0])}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-medium rounded-md border bg-[#e9eef9] dark:bg-[#23272e] border-[#b7c3d9]/30 dark:border-[#383d46] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a] cursor-pointer"
                title="Reset camera view"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 pt-2.5 border-t border-[#b7c3d9]/20 dark:border-[#31353d]">
              <span className="text-[11px] text-[#53627b] dark:text-[#c4cee2]">Surface artwork</span>
              <button
                type="button"
                onClick={onOpenWrapStudio}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#182139] dark:text-[#f5deb8] bg-[#c5d1e6] dark:bg-[#283554] hover:bg-[#cbc0a9] dark:hover:bg-[#493e2e] border border-[#303e59]/45 dark:border-[#a5b5ff]/45 rounded-md cursor-pointer"
              >
                Wrap Studio
              </button>
            </div>
          </CollapsiblePanel>

          <CollapsiblePanel
            panelId="assembly3d.surfaceMaterial"
            title="Surface Material"
            priority="high"
            summary={getSurfaceFinishSpec(shellFinish).shortLabel}
          >
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {SURFACE_FINISH_LIST.map((spec) => {
                  const active = shellFinish === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      title={spec.label}
                      onClick={() => {
                        setShellFinish(spec.id);
                        onChangeSurfaceFinish?.(spec.id);
                      }}
                      className={`flex items-center gap-1.5 px-1.5 py-1.5 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#c5d1e6] dark:bg-[#283554] border-[#303e59]/60 dark:border-[#a5b5ff]/65 text-[#182139] dark:text-[#f5deb8] font-semibold'
                          : 'bg-[#e9eef9] dark:bg-[#23272e] border-[#b7c3d9]/30 dark:border-[#383d46] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-black/25 dark:border-white/25 shrink-0"
                        style={{ backgroundColor: spec.swatchHex }}
                      />
                      <span className="truncate">{spec.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-[#53627b] dark:text-[#c4cee2] leading-tight">
                Applies the material mask to both main box faces and edges. Change stock color or graphics anytime in Wrap Studio.
              </p>
            </div>
          </CollapsiblePanel>

          <CollapsiblePanel
            panelId="assembly3d.sceneLighting"
            title="Scene & Lighting"
            priority="high"
            summary={
              studio.presetId === 'custom'
                ? 'Custom'
                : STUDIO_PRESETS[studio.presetId].label
            }
            headerActions={<Sun className="w-3.5 h-3.5 text-[#304bb6] dark:text-[#a5b5ff] mr-0.5" aria-hidden="true" />}
          >
            <StudioSceneControls
              studio={studio}
              onUpdateStudio={updateStudio}
              onApplyPreset={applyStudioPreset}
              showWrapQuality
            />
          </CollapsiblePanel>

          {compartmentMode === 'paper' && showCompartment && paperBodies && paperBodies.length > 1 && (
            <CollapsiblePanel
              panelId="assembly3d.legend"
              title="Insert Assembly"
              priority="high"
              summary={`${paperBodies.filter((b) => b.visible).length}/${paperBodies.length}`}
            >
              <div className="flex flex-col gap-1.5 text-[11px]">
                {paperBodies.map((b) => (
                  <div
                    key={b.id}
                    className={`flex items-center gap-2 px-2 py-1 rounded bg-[#e9eef9] dark:bg-[#23272e] border border-[#b7c3d9]/25 dark:border-[#383d46] ${
                      b.visible ? 'text-[#182139] dark:text-white' : 'text-[#786d5c] dark:text-[#7c766c] line-through opacity-70'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs border border-black/25 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: b.colorHex }}
                    />
                    <span className="font-medium truncate">{b.name}</span>
                  </div>
                ))}
              </div>
            </CollapsiblePanel>
          )}
          </aside>
        </div>
      </div>

      {/* Slim Floating Bottom Playback Bar (included in silhouette so mask never hides it) */}
      <div
        data-silhouette-region="assembly3d-playback"
        className="relative z-20 pdf-bottom-bar fc-fold-dock rounded-lg xl:rounded-none xl:border-x-0 xl:border-b-0 xl:border-t-[0.5px] xl:border-[#cbd4e5]/70 xl:dark:border-[#303d56] px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0"
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 flex-1 min-w-0 w-full sm:w-auto sm:min-w-[260px]">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-[#f3f6fc] dark:text-[#17191c] bg-[#304bb6] hover:bg-[#263b94] dark:bg-[#a5b5ff] dark:hover:bg-[#bdcaff] rounded-md transition-colors cursor-pointer shrink-0"
          >
            {isPlaying && animTargetRef.current === null ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>
              {isPlaying && animTargetRef.current === null
                ? 'Pause'
                : simProgress >= 99
                  ? 'Replay Fold'
                  : 'Simulate Fold'}
            </span>
          </button>

          {params.style === 'bag' && (
            <>
              <button
                type="button"
                onClick={triggerBagFlattenAnim}
                title="Animate bag folding flat along gusset & flat-pack creases or expanding back open"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer shrink-0 ${
                  Math.abs(simProgress - 64) < 6
                    ? 'bg-[#c5d1e6] dark:bg-[#283554] border-[#303e59]/50 dark:border-[#a5b5ff]/50 text-[#182139] dark:text-[#f5deb8]'
                    : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/45 dark:border-[#383d46] text-[#182139] dark:text-white hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                }`}
              >
                <span>{Math.abs(simProgress - 64) < 6 ? 'Pop Open' : 'Fold & Flatten'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPaperCraftLines((v) => !v)}
                title="Toggle 3D Crease (Blue) & Folding (Violet) lines on paper bag"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer shrink-0 ${
                  showPaperCraftLines
                    ? 'bg-[#304bb6] border-[#26397e] dark:bg-[#a5b5ff] dark:border-[#a5b5ff] text-[#f3f6fc] dark:text-[#17191c]'
                    : 'bg-[#e3e9f5] dark:bg-[#23272e] border-[#b7c3d9]/45 dark:border-[#383d46] text-[#303e59] dark:text-[#e8eef9] hover:bg-[#cbd5e8] dark:hover:bg-[#2c313a]'
                }`}
              >
                <span className="inline-flex items-center gap-0.5">
                  <span className="w-2 h-0.5 bg-[#60a5fa] inline-block" />
                  <span className="w-2 h-0.5 bg-[#c4b5fd] inline-block" />
                </span>
                <span>Crease & Fold</span>
              </button>
            </>
          )}

          <div className="flex items-center gap-0.5 p-0.5 bg-[#d2dcf0] dark:bg-[#23272e] rounded-md border border-[#b7c3d9]/35 dark:border-[#383d46] shrink-0">
            {([0.5, 1, 2] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setPlaySpeed(spd)}
                className={`px-2 py-0.5 text-[11px] font-mono rounded cursor-pointer transition-colors ${
                  playSpeed === spd
                    ? 'bg-[#c5d1e6] dark:bg-[#283554] text-[#182139] dark:text-[#f5deb8] font-semibold'
                    : 'text-[#303e59] dark:text-[#dbe4f5] hover:text-[#182139] dark:hover:text-[#ece8df]'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-1 min-w-[160px]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#43516a] dark:text-[#dbe4f5] shrink-0 hidden sm:inline">
              Fold
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={simProgress}
              onChange={(e) => {
                animTargetRef.current = null;
                setIsPlaying(false);
                onChangeSimProgress(Number(e.target.value));
              }}
              aria-label="Folding simulation progress"
              style={{ '--fc-slider-pct': `${Math.max(0, Math.min(100, simProgress))}%` } as React.CSSProperties}
              className="fc-fold-slider flex-1 min-w-[100px]"
            />
            <span className="font-mono text-xs font-bold text-[#182139] dark:text-white tabular-nums w-11 text-right shrink-0">
              {Math.round(simProgress)}%
            </span>
          </div>
        </div>

        {/* Phase Jump Presets */}
        <div className="flex items-center gap-0.5 p-0.5 bg-[#d2dcf0] dark:bg-[#23272e] rounded-md border border-[#b7c3d9]/35 dark:border-[#383d46] max-w-full overflow-x-auto no-scrollbar shrink-0">
          {(params.style === 'bag'
            ? [
                { label: '0% Blank', val: 0 },
                { label: '32% Formed', val: 32 },
                { label: '64% Flattened', val: 64 },
                { label: '100% Open', val: 100 },
              ]
            : params.style === 'reft'
              ? [
                  { label: '0% Flat', val: 0 },
                  { label: '27% Dust Flaps', val: 27 },
                  { label: '73% Locks Ready', val: 73 },
                  { label: '100% Locked', val: 100 },
                ]
              : params.style === 'gable'
                ? [
                    { label: '0% Flat', val: 0 },
                    { label: '48% Base Locked', val: 48 },
                    { label: '78% Roof & Horns', val: 78 },
                    { label: '100% Locked', val: 100 },
                  ]
                : params.style === 'pizza'
                  ? [
                      { label: '0% Flat', val: 0 },
                      { label: '35% Tray Walls', val: 35 },
                      { label: '72% Lid Ready', val: 72 },
                      { label: '100% Closed', val: 100 },
                    ]
                  : params.style === 'pillow' || params.style === 'polygon'
                    ? [
                        { label: '0% Flat', val: 0 },
                        { label: '50% Formed', val: 50 },
                        { label: '100% Closed', val: 100 },
                      ]
                    : params.style === 'cylinder'
                      ? [
                          { label: '0% Open', val: 0 },
                          { label: '50% Lowering', val: 50 },
                          { label: '100% Closed', val: 100 },
                        ]
                : params.style === 'rsc'
                  ? [
                      { label: '0% Flat', val: 0 },
                      { label: '46% Tube', val: 46 },
                      { label: '72% Base Closed', val: 72 },
                      { label: '100% Sealed', val: 100 },
                    ]
                  : params.style === 'ste'
                    ? [
                        { label: '0% Flat', val: 0 },
                        { label: '42% Tube', val: 42 },
                        { label: '76% Closed', val: 76 },
                        { label: '100% Done', val: 100 },
                      ]
                    : params.style === 'crashlock'
                      ? [
                          { label: '0% Flat', val: 0 },
                          { label: '42% Tube', val: 42 },
                          { label: '60% Base Lock', val: 60 },
                          { label: '100% Ready', val: 100 },
                        ]
                      : params.style === 'rte'
                        ? [
                            { label: '0% Flat', val: 0 },
                            { label: '42% Tube', val: 42 },
                            {
                              label: params.rteBottomSeal === 'glued' ? '76% Sealed' : '76% Closed',
                              val: 76,
                            },
                            { label: '100% Done', val: 100 },
                          ]
                : params.style === 'drawer'
                    ? (params.drawerCount ?? 1) > 1
                      ? [
                          { label: '0% Flat', val: 0 },
                          { label: '38% Sleeve', val: 38 },
                          { label: '56% Loaded', val: 56 },
                          { label: '100% Done', val: 100 },
                        ]
                      : [
                          { label: '0% Flat', val: 0 },
                          { label: '48% Formed', val: 48 },
                          { label: '82% Aligned', val: 82 },
                          { label: '100% Done', val: 100 },
                        ]
                    : [
                        { label: '0% Flat', val: 0 },
                        { label: '50% Trays', val: 50 },
                        { label: '76% Seated', val: 76 },
                        { label: '100% Done', val: 100 },
                      ]
          ).map((step) => {
            const active = Math.abs(simProgress - step.val) < 3;
            return (
              <button
                key={step.val}
                type="button"
                onClick={() => {
                  animTargetRef.current = null;
                  setIsPlaying(false);
                  onChangeSimProgress(step.val);
                }}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#c5d1e6] dark:bg-[#283554] text-[#182139] dark:text-[#f5deb8] font-semibold'
                    : 'text-[#303e59] dark:text-[#dbe4f5] hover:text-[#182139] dark:hover:text-[#ece8df]'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
