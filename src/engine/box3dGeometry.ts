import { BoxParams, WrapTargetId } from '../types/dieline';
import {
  computeBagMetrics,
  computeCherryWingShoulderR,
  computeCrashLockMetrics,
  computeCylinderMetrics,
  computeDrawerMetrics,
  computeGableHornRadii,
  computeGableMetrics,
  computePanelWindowCutout,
  computePillowMetrics,
  computePizzaMetrics,
  computePolygonMetrics,
  computeReftMetrics,
  computeRscMetrics,
  computeRscSlotSpecs,
  computeRteMetrics,
  computeSteMetrics,
  getDefaultWindowPanel,
} from './presets';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Mat4 = number[]; // 16-element row-major 4x4 matrix

export function matIdentity(): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function matMul(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[r * 4 + c] =
        a[r * 4 + 0] * b[0 * 4 + c] +
        a[r * 4 + 1] * b[1 * 4 + c] +
        a[r * 4 + 2] * b[2 * 4 + c] +
        a[r * 4 + 3] * b[3 * 4 + c];
    }
  }
  return out;
}

export function matTranslate(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
}

export function matRotX(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
}

export function matRotY(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
}

export function matRotZ(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function transformPoint(m: Mat4, p: Vec3): Vec3 {
  return {
    x: m[0] * p.x + m[1] * p.y + m[2] * p.z + m[3],
    y: m[4] * p.x + m[5] * p.y + m[6] * p.z + m[7],
    z: m[8] * p.x + m[9] * p.y + m[10] * p.z + m[11],
  };
}

export function transformNormal(m: Mat4, n: Vec3): Vec3 {
  const x = m[0] * n.x + m[1] * n.y + m[2] * n.z;
  const y = m[4] * n.x + m[5] * n.y + m[6] * n.z;
  const z = m[8] * n.x + m[9] * n.y + m[10] * n.z;
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

export type UvQuad = [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
];

export interface FaceUvSpec {
  target: WrapTargetId;
  corners: UvQuad;
}

export interface Poly3DSpec {
  /** Ordered inner/back ring vertices in slab.m local space */
  bot: Vec3[];
  /** Ordered outer/printed ring vertices in slab.m local space (matched index-for-index with bot) */
  top: Vec3[];
  /** Optional Wrap UV coordinates [u, v] per vertex on the outer/printed face */
  uvTop?: Array<[number, number]>;
  /** Optional Wrap UV coordinates [u, v] per vertex on the bottom/back face (-Y local) */
  uvBot?: Array<[number, number]>;
  wrapTarget?: WrapTargetId;
  /** Edge indices (i -> (i+1)%n) on which non-wireframe silhouette outlines should be suppressed */
  hiddenOutlineEdges?: number[];
}

export interface SlabSpec {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  m: Mat4;
  color: string;
  edgeColor: string;
  partGroup: 'base' | 'lid' | 'neck' | 'flap' | 'case' | 'sleeve';
  objectName: string;
  /** Optional per-face UV mapping (keyed by face index 0..5) into a WrapTargetId canvas */
  uvFaces?: Partial<Record<0 | 1 | 2 | 3 | 4 | 5, FaceUvSpec>>;
  /** Optional circular punch holes in local slab XZ coordinates (through Y thickness) */
  holes?: Array<{ x: number; z: number; r: number }>;
  /** Optional rounded-rectangle cutout holes in local slab XZ coordinates (through Y thickness) */
  rectHoles?: Array<{ x: number; z: number; w: number; d: number; r?: number }>;
  /** Renders a subtle clear PET window pane inside punched holes/rectHoles */
  windowFilm?: boolean;
  /** Optional exact 3D polygon/triangle prism (in slab.m space) for seamless origami fold-flatten facets */
  poly3D?: Poly3DSpec;
}

export interface CordHandleSpec {
  points: Vec3[];
  radius: number;
  color: string;
  grommets?: Array<{ pos: Vec3; normal: Vec3; radius: number }>;
}

export interface HingeLineSpec {
  a: Vec3;
  b: Vec3;
  m: Mat4;
  color: string;
  kind?: 'crease' | 'fold';
  alwaysVisible?: boolean;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeInOut(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function attachWindowCutoutToSlab(
  slab: SlabSpec,
  params: BoxParams,
  panelW: number,
  panelH: number,
  opts?: {
    cx?: number;
    cz?: number;
    swapXZ?: boolean;
    invertX?: boolean;
    invertZ?: boolean;
  }
) {
  const cutout = computePanelWindowCutout(params, panelW, panelH);
  if (!cutout) return;

  const baseX = opts?.cx ?? (slab.x0 + slab.x1) * 0.5;
  const baseZ = opts?.cz ?? (slab.z0 + slab.z1) * 0.5;
  const sx = opts?.invertX ? -1 : 1;
  const sz = opts?.invertZ ? -1 : 1;

  const hx = opts?.swapXZ ? baseX + sx * cutout.offsetY : baseX + sx * cutout.offsetX;
  const hz = opts?.swapXZ ? baseZ + sz * cutout.offsetX : baseZ + sz * cutout.offsetY;
  const hw = opts?.swapXZ ? cutout.width : cutout.length;
  const hd = opts?.swapXZ ? cutout.length : cutout.width;

  const slabMinX = Math.min(slab.x0, slab.x1);
  const slabMaxX = Math.max(slab.x0, slab.x1);
  const slabMinZ = Math.min(slab.z0, slab.z1);
  const slabMaxZ = Math.max(slab.z0, slab.z1);

  if (cutout.shape === 'circle') {
    const maxRx = Math.min(hx - slabMinX, slabMaxX - hx) - 0.5;
    const maxRz = Math.min(hz - slabMinZ, slabMaxZ - hz) - 0.5;
    const rEff = Math.min(cutout.r, maxRx, maxRz);
    if (rEff < 1.5) return;
    slab.holes = [...(slab.holes ?? []), { x: hx, z: hz, r: rEff }];
  } else {
    const xLeft = Math.max(slabMinX + 0.5, hx - hw / 2);
    const xRight = Math.min(slabMaxX - 0.5, hx + hw / 2);
    const zTop = Math.max(slabMinZ + 0.5, hz - hd / 2);
    const zBot = Math.min(slabMaxZ - 0.5, hz + hd / 2);
    const wEff = xRight - xLeft;
    const dEff = zBot - zTop;
    if (wEff < 2 || dEff < 2) return;
    slab.rectHoles = [
      ...(slab.rectHoles ?? []),
      {
        x: (xLeft + xRight) / 2,
        z: (zTop + zBot) / 2,
        w: wEff,
        d: dEff,
        r: Math.min(cutout.cornerRadius, wEff * 0.45, dEff * 0.45),
      },
    ];
  }
  slab.windowFilm = params.windowFilm !== false;
}

/**
 * Builds a complete, kinematically folding rigid tray (Floor + 4 Walls + 4 Corner Glue Flaps)
 * matching the cut-sheet dimensions, board thickness T, and crease method.
 */
export function buildFoldingTray(opts: {
  rootTransform: Mat4;
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  isVGroove: boolean;
  kFactor: number;
  glueFlapLength: number;
  includeGlueFlaps?: boolean;
  flapOrientation?: 'east-west' | 'north-south';
  wallFoldRad: number;
  longWallFoldRad?: number;
  shortWallFoldRad?: number;
  flapFoldRad: number;
  boardColor: string;
  flapColor: string;
  edgeColor: string;
  partGroup: SlabSpec['partGroup'];
  objectPrefix: string;
  invertZ?: boolean;
  wrapTarget?: WrapTargetId;
  wrapThickness?: number;
  wrapTurnIn?: number;
  isFlippedLid?: boolean;
}): { slabs: SlabSpec[]; hinges: HingeLineSpec[] } {
  const {
    rootTransform,
    innerL,
    innerW,
    innerH,
    T,
    isVGroove,
    kFactor,
    glueFlapLength,
    includeGlueFlaps = true,
    flapOrientation = 'east-west',
    wallFoldRad,
    longWallFoldRad,
    shortWallFoldRad,
    flapFoldRad,
    boardColor,
    flapColor,
    edgeColor,
    partGroup,
    objectPrefix,
    invertZ = false,
    wrapTarget,
    wrapThickness = 0.15,
    wrapTurnIn = 16,
    isFlippedLid = false,
  } = opts;

  const slabs: SlabSpec[] = [];
  const hinges: HingeLineSpec[] = [];
  const isEW = flapOrientation === 'east-west';

  const outerL = innerL + 2 * T;
  const outerW = innerW + 2 * T;
  const wallH = innerH + T;
  const bendAllowance = (Math.PI / 2) * kFactor * T;

  const floorSpanX = isVGroove ? outerL : innerL + bendAllowance;
  const floorSpanZ = isVGroove ? outerW : innerW + bendAllowance;
  const creaseStep = isVGroove ? 0 : T;
  const wallExtend = isVGroove ? wallH : innerH + T - bendAllowance * 0.5;

  const hx = floorSpanX / 2;
  const hz = floorSpanZ / 2;
  const receivingSpan = isEW ? innerL : innerW;
  const tabLen = Math.max(4, Math.min(glueFlapLength, (receivingSpan - 2 * T - 2) * 0.45));
  const taper = Math.min(4, wallExtend * 0.15, tabLen * 0.3);

  // Longer-chain walls (carrying 2 corner glue flaps) fold before shorter-chain plain walls
  const longFold = longWallFoldRad ?? wallFoldRad;
  const shortFold = shortWallFoldRad ?? wallFoldRad;
  const nsWallRad = isEW ? shortFold : longFold;
  const weWallRad = isEW ? longFold : shortFold;
  const tNS = nsWallRad / (Math.PI / 2);
  const tWE = weWallRad / (Math.PI / 2);
  const tFlap = flapFoldRad / (Math.PI / 2);

  const dir = invertZ ? -1 : 1;
  const yMin = invertZ ? -T : 0;
  const yMax = invertZ ? 0 : T;

  const cornerEps = 0.04;
  const nsWallX0 = isEW ? -hx - creaseStep : -hx - creaseStep + T + cornerEps;
  const nsWallX1 = isEW ? hx + creaseStep : hx + creaseStep - T - cornerEps;
  const weWallZ0 = isEW ? -hz - creaseStep + T + cornerEps : -hz - creaseStep;
  const weWallZ1 = isEW ? hz + creaseStep - T - cornerEps : hz + creaseStep;

  const trayName = `${objectPrefix}_Tray`;
  const flapName = `${objectPrefix}_GlueFlaps`;

  const wrapWing = wallH + T + wrapTurnIn + wrapThickness;
  const wrapSheetW = outerL + 2 * wrapWing;
  const wrapSheetH = outerW + 2 * wrapWing;
  const toTrayUv = (xMm: number, yMm: number): [number, number] => [
    (xMm + wrapSheetW / 2) / wrapSheetW,
    (yMm + wrapSheetH / 2) / wrapSheetH,
  ];
  const makeUv = (corners: UvQuad): Partial<Record<0, FaceUvSpec>> | undefined =>
    wrapTarget ? { 0: { target: wrapTarget, corners } } : undefined;

  // 1. Floor Panel
  const floorInsetX = (T + cornerEps) * tWE;
  const floorInsetZ = (T + cornerEps) * tNS;
  slabs.push({
    x0: -hx - creaseStep + floorInsetX,
    x1: hx + creaseStep - floorInsetX,
    y0: yMin,
    y1: yMax,
    z0: -hz - creaseStep + floorInsetZ,
    z1: hz + creaseStep - floorInsetZ,
    m: rootTransform,
    color: boardColor,
    edgeColor,
    partGroup,
    objectName: trayName,
    uvFaces: makeUv(
      isFlippedLid
        ? [
            toTrayUv(-outerL / 2, outerW / 2),
            toTrayUv(outerL / 2, outerW / 2),
            toTrayUv(outerL / 2, -outerW / 2),
            toTrayUv(-outerL / 2, -outerW / 2),
          ]
        : [
            toTrayUv(-outerL / 2, -outerW / 2),
            toTrayUv(outerL / 2, -outerW / 2),
            toTrayUv(outerL / 2, outerW / 2),
            toTrayUv(-outerL / 2, outerW / 2),
          ]
    ),
  });

  // 2. North Wall (-Z)
  const northHingeZ = -hz - creaseStep;
  const northMat = matMul(
    rootTransform,
    matMul(matTranslate(0, 0, northHingeZ), matRotX(dir * nsWallRad))
  );
  slabs.push({
    x0: nsWallX0,
    x1: nsWallX1,
    y0: yMin,
    y1: yMax,
    z0: -wallExtend,
    z1: 0,
    m: northMat,
    color: boardColor,
    edgeColor,
    partGroup,
    objectName: trayName,
    uvFaces: makeUv(
      isFlippedLid
        ? [
            toTrayUv(-outerL / 2, outerW / 2 + wallH),
            toTrayUv(outerL / 2, outerW / 2 + wallH),
            toTrayUv(outerL / 2, outerW / 2),
            toTrayUv(-outerL / 2, outerW / 2),
          ]
        : [
            toTrayUv(-outerL / 2, -outerW / 2 - wallH),
            toTrayUv(outerL / 2, -outerW / 2 - wallH),
            toTrayUv(outerL / 2, -outerW / 2),
            toTrayUv(-outerL / 2, -outerW / 2),
          ]
    ),
  });
  hinges.push({
    a: { x: nsWallX0, y: yMax, z: northHingeZ },
    b: { x: nsWallX1, y: yMax, z: northHingeZ },
    m: rootTransform,
    color: isVGroove ? '#0891B2' : '#2563EB',
  });

  // 3. South Wall (+Z)
  const southHingeZ = hz + creaseStep;
  const southMat = matMul(
    rootTransform,
    matMul(matTranslate(0, 0, southHingeZ), matRotX(-dir * nsWallRad))
  );
  slabs.push({
    x0: nsWallX0,
    x1: nsWallX1,
    y0: yMin,
    y1: yMax,
    z0: 0,
    z1: wallExtend,
    m: southMat,
    color: boardColor,
    edgeColor,
    partGroup,
    objectName: trayName,
    uvFaces: makeUv(
      isFlippedLid
        ? [
            toTrayUv(-outerL / 2, -outerW / 2),
            toTrayUv(outerL / 2, -outerW / 2),
            toTrayUv(outerL / 2, -outerW / 2 - wallH),
            toTrayUv(-outerL / 2, -outerW / 2 - wallH),
          ]
        : [
            toTrayUv(-outerL / 2, outerW / 2),
            toTrayUv(outerL / 2, outerW / 2),
            toTrayUv(outerL / 2, outerW / 2 + wallH),
            toTrayUv(-outerL / 2, outerW / 2 + wallH),
          ]
    ),
  });
  hinges.push({
    a: { x: nsWallX0, y: yMax, z: southHingeZ },
    b: { x: nsWallX1, y: yMax, z: southHingeZ },
    m: rootTransform,
    color: isVGroove ? '#0891B2' : '#2563EB',
  });

  // 4. West Wall (-X)
  const westHingeX = -hx - creaseStep;
  const westMat = matMul(
    rootTransform,
    matMul(matTranslate(westHingeX, 0, 0), matRotZ(-dir * weWallRad))
  );
  slabs.push({
    x0: -wallExtend,
    x1: 0,
    y0: yMin,
    y1: yMax,
    z0: weWallZ0,
    z1: weWallZ1,
    m: westMat,
    color: boardColor,
    edgeColor,
    partGroup,
    objectName: trayName,
    uvFaces: makeUv(
      isFlippedLid
        ? [
            toTrayUv(-outerL / 2 - wallH, outerW / 2),
            toTrayUv(-outerL / 2, outerW / 2),
            toTrayUv(-outerL / 2, -outerW / 2),
            toTrayUv(-outerL / 2 - wallH, -outerW / 2),
          ]
        : [
            toTrayUv(-outerL / 2 - wallH, -outerW / 2),
            toTrayUv(-outerL / 2, -outerW / 2),
            toTrayUv(-outerL / 2, outerW / 2),
            toTrayUv(-outerL / 2 - wallH, outerW / 2),
          ]
    ),
  });
  hinges.push({
    a: { x: westHingeX, y: yMax, z: weWallZ0 },
    b: { x: westHingeX, y: yMax, z: weWallZ1 },
    m: rootTransform,
    color: isVGroove ? '#0891B2' : '#2563EB',
  });

  // 5. East Wall (+X)
  const eastHingeX = hx + creaseStep;
  const eastMat = matMul(
    rootTransform,
    matMul(matTranslate(eastHingeX, 0, 0), matRotZ(dir * weWallRad))
  );
  slabs.push({
    x0: 0,
    x1: wallExtend,
    y0: yMin,
    y1: yMax,
    z0: weWallZ0,
    z1: weWallZ1,
    m: eastMat,
    color: boardColor,
    edgeColor,
    partGroup,
    objectName: trayName,
    uvFaces: makeUv(
      isFlippedLid
        ? [
            toTrayUv(outerL / 2, outerW / 2),
            toTrayUv(outerL / 2 + wallH, outerW / 2),
            toTrayUv(outerL / 2 + wallH, -outerW / 2),
            toTrayUv(outerL / 2, -outerW / 2),
          ]
        : [
            toTrayUv(outerL / 2, -outerW / 2),
            toTrayUv(outerL / 2 + wallH, -outerW / 2),
            toTrayUv(outerL / 2 + wallH, outerW / 2),
            toTrayUv(outerL / 2, outerW / 2),
          ]
    ),
  });
  hinges.push({
    a: { x: eastHingeX, y: yMax, z: weWallZ0 },
    b: { x: eastHingeX, y: yMax, z: weWallZ1 },
    m: rootTransform,
    color: isVGroove ? '#0891B2' : '#2563EB',
  });

  // 6. Corner Glue Flaps
  if (includeGlueFlaps) {
  const flapClear = 0.08 * tFlap;
  const flapY0 = yMin - dir * T * tFlap;
  const flapY1 = yMax - dir * T * tFlap;

  if (isEW) {
    const westFlapX1 = Math.max(-wallExtend + 1.5, -T - 0.5);
    const westFlapX0 = Math.min(westFlapX1 - 1, -wallExtend + taper);
    const flapRootZ_N = -hz - creaseStep + T;
    const flapRootZ_S = hz + creaseStep - T;
    const nwFlapHingeZ = flapRootZ_N + T * tFlap + flapClear;
    const swFlapHingeZ = flapRootZ_S - T * tFlap - flapClear;

    const nwFlapMat = matMul(
      westMat,
      matMul(matTranslate(0, dir * (T * tFlap + flapClear), nwFlapHingeZ), matRotX(dir * flapFoldRad))
    );
    slabs.push({
      x0: westFlapX0,
      x1: westFlapX1,
      y0: flapY0,
      y1: flapY1,
      z0: -tabLen,
      z1: 0,
      m: nwFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });

    const swFlapMat = matMul(
      westMat,
      matMul(matTranslate(0, dir * (T * tFlap + flapClear), swFlapHingeZ), matRotX(-dir * flapFoldRad))
    );
    slabs.push({
      x0: westFlapX0,
      x1: westFlapX1,
      y0: flapY0,
      y1: flapY1,
      z0: 0,
      z1: tabLen,
      m: swFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });

    const eastFlapX0 = Math.min(wallExtend - 1.5, T + 0.5);
    const eastFlapX1 = Math.max(eastFlapX0 + 1, wallExtend - taper);
    const neFlapMat = matMul(
      eastMat,
      matMul(matTranslate(0, dir * (T * tFlap + flapClear), nwFlapHingeZ), matRotX(dir * flapFoldRad))
    );
    slabs.push({
      x0: eastFlapX0,
      x1: eastFlapX1,
      y0: flapY0,
      y1: flapY1,
      z0: -tabLen,
      z1: 0,
      m: neFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });

    const seFlapMat = matMul(
      eastMat,
      matMul(matTranslate(0, dir * (T * tFlap + flapClear), swFlapHingeZ), matRotX(-dir * flapFoldRad))
    );
    slabs.push({
      x0: eastFlapX0,
      x1: eastFlapX1,
      y0: flapY0,
      y1: flapY1,
      z0: 0,
      z1: tabLen,
      m: seFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });
  } else {
    const northFlapZ1 = Math.max(-wallExtend + 1.5, -T - 0.5);
    const northFlapZ0 = Math.min(northFlapZ1 - 1, -wallExtend + taper);
    const flapRootX_W = -hx - creaseStep + T;
    const flapRootX_E = hx + creaseStep - T;
    const westFlapHingeX = flapRootX_W + T * tFlap + flapClear;
    const eastFlapHingeX = flapRootX_E - T * tFlap - flapClear;

    const nwFlapMat = matMul(
      northMat,
      matMul(matTranslate(westFlapHingeX, dir * (T * tFlap + flapClear), 0), matRotZ(-dir * flapFoldRad))
    );
    slabs.push({
      x0: -tabLen,
      x1: 0,
      y0: flapY0,
      y1: flapY1,
      z0: northFlapZ0,
      z1: northFlapZ1,
      m: nwFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });

    const neFlapMat = matMul(
      northMat,
      matMul(matTranslate(eastFlapHingeX, dir * (T * tFlap + flapClear), 0), matRotZ(dir * flapFoldRad))
    );
    slabs.push({
      x0: 0,
      x1: tabLen,
      y0: flapY0,
      y1: flapY1,
      z0: northFlapZ0,
      z1: northFlapZ1,
      m: neFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });

    const southFlapZ0 = Math.min(wallExtend - 1.5, T + 0.5);
    const southFlapZ1 = Math.max(southFlapZ0 + 1, wallExtend - taper);
    const swFlapMat = matMul(
      southMat,
      matMul(matTranslate(westFlapHingeX, dir * (T * tFlap + flapClear), 0), matRotZ(-dir * flapFoldRad))
    );
    slabs.push({
      x0: -tabLen,
      x1: 0,
      y0: flapY0,
      y1: flapY1,
      z0: southFlapZ0,
      z1: southFlapZ1,
      m: swFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });

    const seFlapMat = matMul(
      southMat,
      matMul(matTranslate(eastFlapHingeX, dir * (T * tFlap + flapClear), 0), matRotZ(dir * flapFoldRad))
    );
    slabs.push({
      x0: 0,
      x1: tabLen,
      y0: flapY0,
      y1: flapY1,
      z0: southFlapZ0,
      z1: southFlapZ1,
      m: seFlapMat,
      color: flapColor,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: flapName,
    });
  }
  }

  return { slabs, hinges };
}

function stagedPickPlace(
  progress: number,
  tStart: number,
  tUpEnd: number,
  tTravelEnd: number,
  tDownEnd: number,
  flatPos: { x: number; y: number; z: number },
  targetPos: { x: number; y: number; z: number },
  clearY: number
): { x: number; y: number; z: number; pUp: number; pTravel: number; pDown: number } {
  const pUp = easeInOut((progress - tStart) / Math.max(1e-4, tUpEnd - tStart));
  const pTravel = easeInOut((progress - tUpEnd) / Math.max(1e-4, tTravelEnd - tUpEnd));
  const pDown = easeInOut((progress - tTravelEnd) / Math.max(1e-4, tDownEnd - tTravelEnd));

  const x = flatPos.x + (targetPos.x - flatPos.x) * pTravel;
  const z = flatPos.z + (targetPos.z - flatPos.z) * pTravel;
  const yBeforeDown = flatPos.y + (clearY - flatPos.y) * pUp;
  const y = yBeforeDown + (targetPos.y - clearY) * pDown;

  return { x, y, z, pUp, pTravel, pDown };
}

export function buildBox3DScene(
  params: BoxParams,
  simProgress: number,
  showFlapsHighlight = true
): {
  slabs: SlabSpec[];
  hinges: HingeLineSpec[];
  sceneScaleRef: number;
  wallFoldRad: number;
  flapFoldRad: number;
  cavityRootTransform: Mat4;
  drawerCavityTransforms?: Mat4[];
  compartmentSeatProgress: number;
  cordHandles?: CordHandleSpec[];
} {
  const T = params.boardThickness;
  const zSep = Math.max(0.18, T * 0.08);
  const wT = params.wrapThickness;
  const clear = params.fitClearance;
  const isVGroove = params.creaseMethod === 'v-groove';
  const hasGlueFlaps = params.includeGlueFlaps !== false;

  // Longest-chain-first rigid tray fold progression (0..54%):
  // 1) Flap-carrying walls (longer chain: wall -> 2 glue flaps) fold 90°
  // 2) Corner glue flaps tuck inward 90°
  // 3) Plain walls (shorter chain) close 90° cleanly over tucked glue flaps
  const pLongWalls = easeInOut(simProgress / 20);
  const pFlaps = easeInOut((simProgress - 18) / 18);
  const pShortWalls = easeInOut((simProgress - 36) / 18);

  const longWallFoldRad = pLongWalls * (Math.PI / 2);
  const shortWallFoldRad = pShortWalls * (Math.PI / 2);
  const wallFoldRad = ((pLongWalls + pShortWalls) * 0.5) * (Math.PI / 2);
  const flapFoldRad = pFlaps * (Math.PI / 2);

  const allSlabs: SlabSpec[] = [];
  const allHinges: HingeLineSpec[] = [];
  const flapCol = showFlapsHighlight ? '#FDE68A' : '#E2E8F0';

  if (params.style === 'rte') {
    const m = computeRteMetrics(params);
    const pLeft = easeInOut(simProgress / 16);
    const pSideGlue = easeInOut((simProgress - 14) / 14);
    const pRight = easeInOut((simProgress - 20) / 12);
    const pBack = easeInOut((simProgress - 30) / 12);

    const pBotDust = easeInOut((simProgress - 42) / 14);
    const pTopDust = easeInOut((simProgress - 44) / 14);

    const pBotTip = easeInOut((simProgress - 58) / 10);
    const pBotCover = easeInOut((simProgress - 62) / 14);

    const pTopTip = easeInOut((simProgress - 82) / 8);
    const pTopCover = easeInOut((simProgress - 86) / 14);
    const pStand = easeInOut((simProgress - 68) / 22);

    const leftRad = pLeft * (Math.PI / 2);
    const sideGlueRad = pSideGlue * (Math.PI / 2);
    const rightRad = pRight * (Math.PI / 2);
    const backRad = pBack * (Math.PI / 2);
    const botDustRad = pBotDust * (Math.PI / 2);
    const topDustRad = pTopDust * (Math.PI / 2);
    const botTipRad = pBotTip * (Math.PI / 2);
    const botCoverRad = pBotCover * (Math.PI / 2);
    const topTipRad = pTopTip * (Math.PI / 2);
    const topCoverRad = pTopCover * (Math.PI / 2);
    const standRad = pStand * (Math.PI / 2);

    const bodyZ0 = -m.bodyH / 2;
    const bodyZ1 = m.bodyH / 2;

    const cartonCol = '#F1F5F9';
    const cartonEdge = '#475569';
    const rootTransform = matRotX(standRad);

    const toCartonUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm + m.totalH / 2) / m.totalH,
    ];
    const makeCartonUv = (
      u0: number,
      u1: number,
      v0: number,
      v1: number
    ): Partial<Record<1, FaceUvSpec>> => ({
      1: {
        target: 'carton',
        corners: [
          toCartonUv(u0, v0),
          toCartonUv(u0, v1),
          toCartonUv(u1, v1),
          toCartonUv(u1, v0),
        ],
      },
    });

    // 1. Front Panel
    const frontPanelSlab: SlabSpec = {
      x0: -m.pMain / 2,
      x1: m.pMain / 2,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rootTransform,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CARTON_01_Body',
      uvFaces: makeCartonUv(m.x2, m.x3, m.y0, m.y1),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
      attachWindowCutoutToSlab(frontPanelSlab, params, m.pMain, m.bodyH, {
        cx: 0,
        cz: 0,
      });
    }
    allSlabs.push(frontPanelSlab);

    // 2. Left Side Panel
    const leftMat = matMul(
      rootTransform,
      matMul(matTranslate(-m.pMain / 2, 0, 0), matRotZ(leftRad))
    );
    allSlabs.push({
      x0: -m.pSide + (T + 0.08) * pBack,
      x1: -(T + 0.08) * pLeft,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: leftMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CARTON_01_Body',
      uvFaces: makeCartonUv(m.x1, m.x2, m.y0, m.y1),
    });
    allHinges.push({
      a: { x: -m.pMain / 2, y: 0, z: bodyZ0 },
      b: { x: -m.pMain / 2, y: 0, z: bodyZ1 },
      m: rootTransform,
      color: '#2563EB',
    });

    // 3. Side Glue Flap
    if (m.glueLap > 0) {
      const glueMat = matMul(
        leftMat,
        matMul(matTranslate(-m.pSide + (T + zSep) * pSideGlue, -(T + zSep) * pSideGlue, 0), matRotZ(sideGlueRad))
      );
      allSlabs.push({
        x0: -m.glueLap,
        x1: 0,
        y0: -T,
        y1: 0,
        z0: bodyZ0 + m.glueTaper,
        z1: bodyZ1 - m.glueTaper,
        m: glueMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'CARTON_01_GlueFlap',
      });
      allHinges.push({
        a: { x: -m.pSide, y: 0, z: bodyZ0 },
        b: { x: -m.pSide, y: 0, z: bodyZ1 },
        m: leftMat,
        color: '#2563EB',
      });
    }

    // 4. Right Side Panel
    const rightMat = matMul(
      rootTransform,
      matMul(matTranslate(m.pMain / 2, 0, 0), matRotZ(-rightRad))
    );
    allSlabs.push({
      x0: (T + 0.08) * pRight,
      x1: m.pSide - (T + 0.08) * pBack,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rightMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CARTON_01_Body',
      uvFaces: makeCartonUv(m.x3, m.x4, m.y0, m.y1),
    });
    allHinges.push({
      a: { x: m.pMain / 2, y: 0, z: bodyZ0 },
      b: { x: m.pMain / 2, y: 0, z: bodyZ1 },
      m: rootTransform,
      color: '#2563EB',
    });

    // 5. Back Panel
    const backMat = matMul(
      rightMat,
      matMul(matTranslate(m.pSide, 0, 0), matRotZ(-backRad))
    );
    allSlabs.push({
      x0: 0,
      x1: m.pMain,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: backMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CARTON_01_Body',
      uvFaces: makeCartonUv(m.x4, m.x5, m.y0, m.y1),
    });
    allHinges.push({
      a: { x: m.pSide, y: 0, z: bodyZ0 },
      b: { x: m.pSide, y: 0, z: bodyZ1 },
      m: rightMat,
      color: '#2563EB',
    });

    // 6. Four Dust Flaps
    const leftTopDustMat = matMul(
      leftMat,
      matMul(matTranslate(0, -(T + zSep) * pTopDust, bodyZ0 + (T + zSep) * pTopDust), matRotX(-topDustRad))
    );
    allSlabs.push({
      x0: -m.pSide + Math.max(m.dustRelief, (T + 0.08) * pTopDust),
      x1: -Math.max(m.dustRelief, (T + 0.08) * pTopDust),
      y0: -T,
      y1: 0,
      z0: -m.dustH,
      z1: 0,
      m: leftTopDustMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'CARTON_01_DustFlaps',
      uvFaces: makeCartonUv(m.x1 + m.dustRelief, m.x2 - m.dustRelief, m.yTopDust, m.y0),
    });

    const leftBotDustMat = matMul(
      leftMat,
      matMul(matTranslate(0, -(T + zSep) * pBotDust, bodyZ1 - (T + zSep) * pBotDust), matRotX(botDustRad))
    );
    allSlabs.push({
      x0: -m.pSide + Math.max(m.dustRelief, (T + 0.08) * pBotDust),
      x1: -Math.max(m.dustRelief, (T + 0.08) * pBotDust),
      y0: -T,
      y1: 0,
      z0: 0,
      z1: m.dustH,
      m: leftBotDustMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'CARTON_01_DustFlaps',
      uvFaces: makeCartonUv(m.x1 + m.dustRelief, m.x2 - m.dustRelief, m.y1, m.yBotDust),
    });

    const rightTopDustMat = matMul(
      rightMat,
      matMul(matTranslate(0, -(T + zSep) * pTopDust, bodyZ0 + (T + zSep) * pTopDust), matRotX(-topDustRad))
    );
    allSlabs.push({
      x0: Math.max(m.dustRelief, (T + 0.08) * pTopDust),
      x1: m.pSide - Math.max(m.dustRelief, (T + 0.08) * pTopDust),
      y0: -T,
      y1: 0,
      z0: -m.dustH,
      z1: 0,
      m: rightTopDustMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'CARTON_01_DustFlaps',
      uvFaces: makeCartonUv(m.x3 + m.dustRelief, m.x4 - m.dustRelief, m.yTopDust, m.y0),
    });

    const rightBotDustMat = matMul(
      rightMat,
      matMul(matTranslate(0, -(T + zSep) * pBotDust, bodyZ1 - (T + zSep) * pBotDust), matRotX(botDustRad))
    );
    allSlabs.push({
      x0: Math.max(m.dustRelief, (T + 0.08) * pBotDust),
      x1: m.pSide - Math.max(m.dustRelief, (T + 0.08) * pBotDust),
      y0: -T,
      y1: 0,
      z0: 0,
      z1: m.dustH,
      m: rightBotDustMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'CARTON_01_DustFlaps',
      uvFaces: makeCartonUv(m.x3 + m.dustRelief, m.x4 - m.dustRelief, m.y1, m.yBotDust),
    });

    // 7. Top Tuck Cover & Tongue
    const topCoverMat = matMul(
      backMat,
      matMul(matTranslate(0, 0, bodyZ0), matRotX(-topCoverRad))
    );
    const topCoverSlab: SlabSpec = {
      x0: (T + 0.08) * pTopCover,
      x1: m.pMain - (T + 0.08) * pTopCover,
      y0: -T,
      y1: 0,
      z0: -m.tuckCoverH + (T + 0.08) * pTopCover,
      z1: -(T + 0.08) * pTopCover,
      m: topCoverMat,
      color: '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectName: 'CARTON_01_TopTuck',
      uvFaces: makeCartonUv(m.x4, m.x5, m.yTopCover, m.y0),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
      attachWindowCutoutToSlab(topCoverSlab, params, m.pMain, m.tuckCoverH, {
        cx: m.pMain / 2,
        cz: -m.tuckCoverH / 2,
        invertX: true,
        invertZ: true,
      });
    }
    allSlabs.push(topCoverSlab);
    allHinges.push({
      a: { x: 0, y: 0, z: bodyZ0 },
      b: { x: m.pMain, y: 0, z: bodyZ0 },
      m: backMat,
      color: '#2563EB',
    });

    const topTongueMat = matMul(
      topCoverMat,
      matMul(matTranslate(0, 0, -m.tuckCoverH + (T + zSep) * pTopTip), matRotX(-topTipRad))
    );
    allSlabs.push({
      x0: m.tongueInset,
      x1: m.pMain - m.tongueInset,
      y0: -T,
      y1: 0,
      z0: -m.tongueH,
      z1: -(T + 0.08) * pTopTip,
      m: topTongueMat,
      color: '#BFDBFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectName: 'CARTON_01_TopTongue',
      uvFaces: makeCartonUv(m.x4 + m.tongueInset, m.x5 - m.tongueInset, m.yTopTip, m.yTopCover),
    });

    // 8. Bottom Closure
    const botCoverMat = matMul(
      rootTransform,
      matMul(matTranslate(-m.pMain / 2, 0, bodyZ1), matRotX(botCoverRad))
    );
    allSlabs.push({
      x0: (T + 0.08) * pBotCover,
      x1: m.pMain - (T + 0.08) * pBotCover,
      y0: -T,
      y1: 0,
      z0: (T + 0.08) * pBotCover,
      z1: m.tuckCoverH - (T + 0.08) * pBotCover,
      m: botCoverMat,
      color: '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectName: m.isBottomGlued ? 'CARTON_01_BottomSealCover' : 'CARTON_01_BottomTuck',
      uvFaces: makeCartonUv(m.x2, m.x3, m.y1, m.yBotCover),
    });
    allHinges.push({
      a: { x: -m.pMain / 2, y: 0, z: bodyZ1 },
      b: { x: m.pMain / 2, y: 0, z: bodyZ1 },
      m: rootTransform,
      color: '#2563EB',
    });

    const botTipMat = matMul(
      botCoverMat,
      matMul(matTranslate(0, 0, m.tuckCoverH - (2 * T + zSep * 2) * pBotTip), matRotX(botTipRad))
    );
    allSlabs.push({
      x0: m.tongueInset,
      x1: m.pMain - m.tongueInset,
      y0: -T,
      y1: 0,
      z0: (T + 0.08) * pBotTip,
      z1: m.isBottomGlued ? m.botGlueFlapH : m.tongueH,
      m: botTipMat,
      color: m.isBottomGlued ? flapCol : '#BFDBFE',
      edgeColor: m.isBottomGlued ? '#B45309' : '#1D4ED8',
      partGroup: m.isBottomGlued ? 'flap' : 'lid',
      objectName: m.isBottomGlued ? 'CARTON_01_BottomGlueFlap' : 'CARTON_01_BottomTongue',
      uvFaces: makeCartonUv(m.x2 + m.tongueInset, m.x3 - m.tongueInset, m.yBotCover, m.yBotTip),
    });

    // Compartment sits flat on review pad at (compPadX, 0, 0), lifts 90° up, travels over open top, drops 90° into bottom
    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 32);
    const compPos = stagedPickPlace(
      simProgress,
      58,
      66,
      74,
      82,
      { x: compPadX, y: 0, z: 0 },
      { x: 0, y: -m.bodyH / 2 + T, z: -T - m.pSide / 2 },
      m.bodyH / 2 + 32
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.85, m.bodyH + m.tuckCoverH * 1.4, 220),
      wallFoldRad: easeInOut(simProgress / 42) * (Math.PI / 2),
      flapFoldRad: topDustRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'rsc') {
    const m = computeRscMetrics(params);
    const pLeft = easeInOut(simProgress / 18);
    const pSideGlue = easeInOut((simProgress - 16) / 14);
    const pRight = easeInOut((simProgress - 22) / 14);
    const pBack = easeInOut((simProgress - 32) / 14);

    const pBotMinor = easeInOut((simProgress - 46) / 12);
    const pBotMajor = easeInOut((simProgress - 58) / 14);
    const pTopMinor = easeInOut((simProgress - 72) / 12);
    const pTopMajor = easeInOut((simProgress - 84) / 16);
    const pStand = easeInOut((simProgress - 64) / 22);

    const leftRad = pLeft * (Math.PI / 2);
    const sideGlueRad = pSideGlue * (Math.PI / 2);
    const rightRad = pRight * (Math.PI / 2);
    const backRad = pBack * (Math.PI / 2);
    const botMinorRad = pBotMinor * (Math.PI / 2);
    const botMajorRad = pBotMajor * (Math.PI / 2);
    const topMinorRad = pTopMinor * (Math.PI / 2);
    const topMajorRad = pTopMajor * (Math.PI / 2);
    const standRad = pStand * (Math.PI / 2);

    const bodyZ0 = -m.bodyH / 2;
    const bodyZ1 = m.bodyH / 2;
    const hs = m.slotW / 2;
    const cartonCol = '#D6B892';
    const cartonEdge = '#7C5A34';
    const minorCol = '#C8A579';
    const rootTransform = matRotX(standRad);

    const toUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm + m.totalH / 2) / m.totalH,
    ];
    const makeUv = (u0: number, u1: number, v0: number, v1: number): Partial<Record<1, FaceUvSpec>> => ({
      1: {
        target: 'carton',
        corners: [toUv(u0, v0), toUv(u0, v1), toUv(u1, v1), toUv(u1, v0)],
      },
    });

    // Front Panel
    const frontSlab: SlabSpec = {
      x0: -m.pMain / 2,
      x1: m.pMain / 2,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rootTransform,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'RSC_0201_Body',
      uvFaces: makeUv(m.x2, m.x3, m.y0, m.y1),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
      attachWindowCutoutToSlab(frontSlab, params, m.pMain, m.bodyH, { cx: 0, cz: 0 });
    }
    const rscSlots = computeRscSlotSpecs(params, m);
    if (rscSlots.cornerSlotsEnabled) {
      frontSlab.rectHoles = [
        ...(frontSlab.rectHoles ?? []),
        {
          x: -m.pMain / 2 + rscSlots.cornerInsetX,
          z: m.bodyH / 2 - rscSlots.cornerInsetY,
          w: rscSlots.cornerW,
          d: rscSlots.cornerH,
          r: rscSlots.cornerR,
        },
        {
          x: m.pMain / 2 - rscSlots.cornerInsetX,
          z: m.bodyH / 2 - rscSlots.cornerInsetY,
          w: rscSlots.cornerW,
          d: rscSlots.cornerH,
          r: rscSlots.cornerR,
        },
      ];
    }
    allSlabs.push(frontSlab);

    // Left Side Panel
    const leftMat = matMul(rootTransform, matMul(matTranslate(-m.pMain / 2, 0, 0), matRotZ(leftRad)));
    allSlabs.push({
      x0: -m.pSide + (T + 0.08) * pBack,
      x1: -(T + 0.08) * pLeft,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: leftMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'RSC_0201_Body',
      uvFaces: makeUv(m.x1, m.x2, m.y0, m.y1),
      ...(rscSlots.handHoldsEnabled
        ? {
            rectHoles: [
              {
                x: -m.pSide / 2,
                z: rscSlots.handleOffsetY,
                w: rscSlots.handleW,
                d: rscSlots.handleH,
                r: rscSlots.handleR,
              },
            ],
          }
        : {}),
    });

    // Glue Joint Flap
    if (m.glueLap > 0) {
      const glueMat = matMul(
        leftMat,
        matMul(matTranslate(-m.pSide + (T + zSep) * pSideGlue, -(T + zSep) * pSideGlue, 0), matRotZ(sideGlueRad))
      );
      const glueEndClear = Math.max(m.glueTaper, (2 * T + zSep + 0.5) * pSideGlue);
      allSlabs.push({
        x0: -m.glueLap,
        x1: 0,
        y0: -T,
        y1: 0,
        z0: bodyZ0 + glueEndClear,
        z1: bodyZ1 - glueEndClear,
        m: glueMat,
        color: flapCol,
        edgeColor: '#92400E',
        partGroup: 'flap',
        objectName: 'RSC_0201_GlueJoint',
      });
    }

    // Right Side Panel
    const rightMat = matMul(rootTransform, matMul(matTranslate(m.pMain / 2, 0, 0), matRotZ(-rightRad)));
    allSlabs.push({
      x0: (T + 0.08) * pRight,
      x1: m.pSide - (T + 0.08) * pBack,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rightMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'RSC_0201_Body',
      uvFaces: makeUv(m.x3, m.x4, m.y0, m.y1),
      ...(rscSlots.handHoldsEnabled
        ? {
            rectHoles: [
              {
                x: m.pSide / 2,
                z: rscSlots.handleOffsetY,
                w: rscSlots.handleW,
                d: rscSlots.handleH,
                r: rscSlots.handleR,
              },
            ],
          }
        : {}),
    });

    // Back Panel
    const backMat = matMul(rightMat, matMul(matTranslate(m.pSide, 0, 0), matRotZ(-backRad)));
    allSlabs.push({
      x0: 0,
      x1: m.pMain,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: backMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'RSC_0201_Body',
      uvFaces: makeUv(m.x4, m.x5, m.y0, m.y1),
      ...(rscSlots.cornerSlotsEnabled
        ? {
            rectHoles: [
              {
                x: rscSlots.cornerInsetX,
                z: m.bodyH / 2 - rscSlots.cornerInsetY,
                w: rscSlots.cornerW,
                d: rscSlots.cornerH,
                r: rscSlots.cornerR,
              },
              {
                x: m.pMain - rscSlots.cornerInsetX,
                z: m.bodyH / 2 - rscSlots.cornerInsetY,
                w: rscSlots.cornerW,
                d: rscSlots.cornerH,
                r: rscSlots.cornerR,
              },
            ],
          }
        : {}),
    });

    // Minor inner flaps (Left & Right, Top & Bottom) stacked strictly inside major flaps
    const minorOffset = T + zSep;
    const minTopTrimX = Math.max(hs, (T + 0.08) * pTopMinor);
    const minBotTrimX = Math.max(hs, (T + 0.08) * pBotMinor);
    allSlabs.push(
      {
        x0: -m.pSide + minTopTrimX,
        x1: -minTopTrimX,
        y0: -T,
        y1: 0,
        z0: -m.flapH,
        z1: 0,
        m: matMul(leftMat, matMul(matTranslate(0, -minorOffset * pTopMinor, bodyZ0 + minorOffset * pTopMinor), matRotX(-topMinorRad))),
        color: minorCol,
        edgeColor: cartonEdge,
        partGroup: 'flap',
        objectName: 'RSC_0201_MinorFlaps',
        uvFaces: makeUv(m.x1, m.x2 - hs, m.yTopEdge, m.y0),
        ...(rscSlots.flapHandlesEnabled && rscSlots.flapHandleFits
          ? {
              rectHoles: [
                {
                  x: (-m.pSide - hs) / 2,
                  z: -m.flapH / 2,
                  w: rscSlots.flapHandleW,
                  d: rscSlots.flapHandleH,
                  r: rscSlots.flapHandleR,
                },
              ],
            }
          : {}),
      },
      {
        x0: -m.pSide + minBotTrimX,
        x1: -minBotTrimX,
        y0: -T,
        y1: 0,
        z0: 0,
        z1: m.flapH,
        m: matMul(leftMat, matMul(matTranslate(0, -minorOffset * pBotMinor, bodyZ1 - minorOffset * pBotMinor), matRotX(botMinorRad))),
        color: minorCol,
        edgeColor: cartonEdge,
        partGroup: 'flap',
        objectName: 'RSC_0201_MinorFlaps',
        uvFaces: makeUv(m.x1, m.x2 - hs, m.y1, m.yBotEdge),
      },
      {
        x0: minTopTrimX,
        x1: m.pSide - minTopTrimX,
        y0: -T,
        y1: 0,
        z0: -m.flapH,
        z1: 0,
        m: matMul(rightMat, matMul(matTranslate(0, -minorOffset * pTopMinor, bodyZ0 + minorOffset * pTopMinor), matRotX(-topMinorRad))),
        color: minorCol,
        edgeColor: cartonEdge,
        partGroup: 'flap',
        objectName: 'RSC_0201_MinorFlaps',
        uvFaces: makeUv(m.x3 + hs, m.x4 - hs, m.yTopEdge, m.y0),
        ...(rscSlots.flapHandlesEnabled && rscSlots.flapHandleFits
          ? {
              rectHoles: [
                {
                  x: m.pSide / 2,
                  z: -m.flapH / 2,
                  w: rscSlots.flapHandleW,
                  d: rscSlots.flapHandleH,
                  r: rscSlots.flapHandleR,
                },
              ],
            }
          : {}),
      },
      {
        x0: minBotTrimX,
        x1: m.pSide - minBotTrimX,
        y0: -T,
        y1: 0,
        z0: 0,
        z1: m.flapH,
        m: matMul(rightMat, matMul(matTranslate(0, -minorOffset * pBotMinor, bodyZ1 - minorOffset * pBotMinor), matRotX(botMinorRad))),
        color: minorCol,
        edgeColor: cartonEdge,
        partGroup: 'flap',
        objectName: 'RSC_0201_MinorFlaps',
        uvFaces: makeUv(m.x3 + hs, m.x4 - hs, m.y1, m.yBotEdge),
      }
    );

    // Major outer flaps (Front & Back, Top & Bottom) — fold outside minor flaps and meet cleanly at center seam
    const majTopTrimX = Math.max(hs, (T + 0.08) * pTopMajor);
    const majBotTrimX = Math.max(hs, (T + 0.08) * pBotMajor);
    const majTopSpanZ = Math.min(m.flapH, Math.max(4, m.pSide * 0.5 - 0.06 * pTopMajor));
    const majBotSpanZ = Math.min(m.flapH, Math.max(4, m.pSide * 0.5 - 0.06 * pBotMajor));
    const frontTopFlapSlab: SlabSpec = {
      x0: -m.pMain / 2 + majTopTrimX,
      x1: m.pMain / 2 - majTopTrimX,
      y0: -T,
      y1: 0,
      z0: -majTopSpanZ,
      z1: -(T + 0.08) * pTopMajor,
      m: matMul(rootTransform, matMul(matTranslate(0, 0, bodyZ0), matRotX(-topMajorRad))),
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'lid',
      objectName: 'RSC_0201_MajorFlaps',
      uvFaces: makeUv(m.x2 + hs, m.x3 - hs, m.yTopEdge, m.y0),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
      attachWindowCutoutToSlab(frontTopFlapSlab, params, m.pMain - m.slotW, m.flapH, {
        cx: 0,
        cz: -m.flapH / 2,
      });
    }
    allSlabs.push(frontTopFlapSlab);
    allSlabs.push(
      {
        x0: -m.pMain / 2 + majBotTrimX,
        x1: m.pMain / 2 - majBotTrimX,
        y0: -T,
        y1: 0,
        z0: (T + 0.08) * pBotMajor,
        z1: majBotSpanZ,
        m: matMul(rootTransform, matMul(matTranslate(0, 0, bodyZ1), matRotX(botMajorRad))),
        color: cartonCol,
        edgeColor: cartonEdge,
        partGroup: 'lid',
        objectName: 'RSC_0201_MajorFlaps',
        uvFaces: makeUv(m.x2 + hs, m.x3 - hs, m.y1, m.yBotEdge),
      },
      {
        x0: majTopTrimX,
        x1: m.pMain - majTopTrimX,
        y0: -T,
        y1: 0,
        z0: -majTopSpanZ,
        z1: -(T + 0.08) * pTopMajor,
        m: matMul(backMat, matMul(matTranslate(0, 0, bodyZ0), matRotX(-topMajorRad))),
        color: cartonCol,
        edgeColor: cartonEdge,
        partGroup: 'lid',
        objectName: 'RSC_0201_MajorFlaps',
        uvFaces: makeUv(m.x4 + hs, m.x5, m.yTopEdge, m.y0),
      },
      {
        x0: majBotTrimX,
        x1: m.pMain - majBotTrimX,
        y0: -T,
        y1: 0,
        z0: (T + 0.08) * pBotMajor,
        z1: majBotSpanZ,
        m: matMul(backMat, matMul(matTranslate(0, 0, bodyZ1), matRotX(botMajorRad))),
        color: cartonCol,
        edgeColor: cartonEdge,
        partGroup: 'lid',
        objectName: 'RSC_0201_MajorFlaps',
        uvFaces: makeUv(m.x4 + hs, m.x5, m.y1, m.yBotEdge),
      }
    );

    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 38);
    const compPos = stagedPickPlace(
      simProgress,
      58,
      66,
      74,
      82,
      { x: compPadX, y: 0, z: 0 },
      { x: 0, y: -m.bodyH / 2 + T, z: -T - m.pSide / 2 },
      m.bodyH / 2 + 40
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.8, m.bodyH + m.flapH * 2, 260),
      wallFoldRad: easeInOut(simProgress / 46) * (Math.PI / 2),
      flapFoldRad: topMajorRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'ste') {
    const m = computeSteMetrics(params);
    const pLeft = easeInOut(simProgress / 16);
    const pSideGlue = easeInOut((simProgress - 14) / 14);
    const pRight = easeInOut((simProgress - 20) / 12);
    const pBack = easeInOut((simProgress - 30) / 12);
    const pBotDust = easeInOut((simProgress - 42) / 14);
    const pTopDust = easeInOut((simProgress - 44) / 14);
    const pBotTip = easeInOut((simProgress - 58) / 10);
    const pBotCover = easeInOut((simProgress - 62) / 14);
    const pTopTip = easeInOut((simProgress - 82) / 8);
    const pTopCover = easeInOut((simProgress - 86) / 14);
    const pStand = easeInOut((simProgress - 68) / 22);

    const leftRad = pLeft * (Math.PI / 2);
    const sideGlueRad = pSideGlue * (Math.PI / 2);
    const rightRad = pRight * (Math.PI / 2);
    const backRad = pBack * (Math.PI / 2);
    const botDustRad = pBotDust * (Math.PI / 2);
    const topDustRad = pTopDust * (Math.PI / 2);
    const botTipRad = pBotTip * (Math.PI / 2);
    const botCoverRad = pBotCover * (Math.PI / 2);
    const topTipRad = pTopTip * (Math.PI / 2);
    const topCoverRad = pTopCover * (Math.PI / 2);
    const standRad = pStand * (Math.PI / 2);

    const bodyZ0 = -m.bodyH / 2;
    const bodyZ1 = m.bodyH / 2;
    const cartonCol = '#F1F5F9';
    const cartonEdge = '#475569';
    const rootTransform = matRotX(standRad);

    const toUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm + m.totalH / 2) / m.totalH,
    ];
    const makeUv = (u0: number, u1: number, v0: number, v1: number): Partial<Record<1, FaceUvSpec>> => ({
      1: {
        target: 'carton',
        corners: [toUv(u0, v0), toUv(u0, v1), toUv(u1, v1), toUv(u1, v0)],
      },
    });

    const frontSlab: SlabSpec = {
      x0: -m.pMain / 2,
      x1: m.pMain / 2,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rootTransform,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'STE_Body',
      uvFaces: makeUv(m.x2, m.x3, m.y0, m.y1),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
      attachWindowCutoutToSlab(frontSlab, params, m.pMain, m.bodyH, { cx: 0, cz: 0 });
    }
    allSlabs.push(frontSlab);

    const leftMat = matMul(rootTransform, matMul(matTranslate(-m.pMain / 2, 0, 0), matRotZ(leftRad)));
    allSlabs.push({
      x0: -m.pSide + (T + 0.08) * pBack,
      x1: -(T + 0.08) * pLeft,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: leftMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'STE_Body',
      uvFaces: makeUv(m.x1, m.x2, m.y0, m.y1),
    });

    if (m.glueLap > 0) {
      allSlabs.push({
        x0: -m.glueLap,
        x1: 0,
        y0: -T,
        y1: 0,
        z0: bodyZ0 + m.glueTaper,
        z1: bodyZ1 - m.glueTaper,
        m: matMul(leftMat, matMul(matTranslate(-m.pSide + (T + zSep) * pSideGlue, -(T + zSep) * pSideGlue, 0), matRotZ(sideGlueRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'STE_GlueFlap',
      });
    }

    const rightMat = matMul(rootTransform, matMul(matTranslate(m.pMain / 2, 0, 0), matRotZ(-rightRad)));
    allSlabs.push({
      x0: (T + 0.08) * pRight,
      x1: m.pSide - (T + 0.08) * pBack,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rightMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'STE_Body',
      uvFaces: makeUv(m.x3, m.x4, m.y0, m.y1),
    });

    const backMat = matMul(rightMat, matMul(matTranslate(m.pSide, 0, 0), matRotZ(-backRad)));
    allSlabs.push({
      x0: 0,
      x1: m.pMain,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: backMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'STE_Body',
      uvFaces: makeUv(m.x4, m.x5, m.y0, m.y1),
    });

    // Dust flaps
    allSlabs.push(
      {
        x0: -m.pSide + Math.max(m.dustRelief, (T + 0.08) * pTopDust),
        x1: -Math.max(m.dustRelief, (T + 0.08) * pTopDust),
        y0: -T,
        y1: 0,
        z0: -m.dustH,
        z1: 0,
        m: matMul(leftMat, matMul(matTranslate(0, -(T + zSep) * pTopDust, bodyZ0 + (T + zSep) * pTopDust), matRotX(-topDustRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'STE_DustFlaps',
        uvFaces: makeUv(m.x1 + m.dustRelief, m.x2 - m.dustRelief, m.yTopDust, m.y0),
      },
      {
        x0: -m.pSide + Math.max(m.dustRelief, (T + 0.08) * pBotDust),
        x1: -Math.max(m.dustRelief, (T + 0.08) * pBotDust),
        y0: -T,
        y1: 0,
        z0: 0,
        z1: m.dustH,
        m: matMul(leftMat, matMul(matTranslate(0, -(T + zSep) * pBotDust, bodyZ1 - (T + zSep) * pBotDust), matRotX(botDustRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'STE_DustFlaps',
        uvFaces: makeUv(m.x1 + m.dustRelief, m.x2 - m.dustRelief, m.y1, m.yBotDust),
      },
      {
        x0: Math.max(m.dustRelief, (T + 0.08) * pTopDust),
        x1: m.pSide - Math.max(m.dustRelief, (T + 0.08) * pTopDust),
        y0: -T,
        y1: 0,
        z0: -m.dustH,
        z1: 0,
        m: matMul(rightMat, matMul(matTranslate(0, -(T + zSep) * pTopDust, bodyZ0 + (T + zSep) * pTopDust), matRotX(-topDustRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'STE_DustFlaps',
        uvFaces: makeUv(m.x3 + m.dustRelief, m.x4 - m.dustRelief, m.yTopDust, m.y0),
      },
      {
        x0: Math.max(m.dustRelief, (T + 0.08) * pBotDust),
        x1: m.pSide - Math.max(m.dustRelief, (T + 0.08) * pBotDust),
        y0: -T,
        y1: 0,
        z0: 0,
        z1: m.dustH,
        m: matMul(rightMat, matMul(matTranslate(0, -(T + zSep) * pBotDust, bodyZ1 - (T + zSep) * pBotDust), matRotX(botDustRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'STE_DustFlaps',
        uvFaces: makeUv(m.x3 + m.dustRelief, m.x4 - m.dustRelief, m.y1, m.yBotDust),
      }
    );

    // Top tuck cover & tongue (hinged on BACK panel)
    const topCoverMat = matMul(backMat, matMul(matTranslate(0, 0, bodyZ0), matRotX(-topCoverRad)));
    const topCoverSlab: SlabSpec = {
      x0: (T + 0.08) * pTopCover,
      x1: m.pMain - (T + 0.08) * pTopCover,
      y0: -T,
      y1: 0,
      z0: -m.tuckCoverH + (T + 0.08) * pTopCover,
      z1: -(T + 0.08) * pTopCover,
      m: topCoverMat,
      color: '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectName: 'STE_TopTuck',
      uvFaces: makeUv(m.x4, m.x5, m.yTopCover, m.y0),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
      attachWindowCutoutToSlab(topCoverSlab, params, m.pMain, m.tuckCoverH, {
        cx: m.pMain / 2,
        cz: -m.tuckCoverH / 2,
        invertX: true,
        invertZ: true,
      });
    }
    allSlabs.push(topCoverSlab);
    allSlabs.push({
      x0: m.tongueInset,
      x1: m.pMain - m.tongueInset,
      y0: -T,
      y1: 0,
      z0: -m.tongueH,
      z1: -(T + 0.08) * pTopTip,
      m: matMul(topCoverMat, matMul(matTranslate(0, 0, -m.tuckCoverH + (T + zSep) * pTopTip), matRotX(-topTipRad))),
      color: '#BFDBFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectName: 'STE_TopTongue',
      uvFaces: makeUv(m.x4 + m.tongueInset, m.x5 - m.tongueInset, m.yTopTip, m.yTopCover),
    });

    // Bottom tuck cover & tongue (ALSO hinged on BACK panel — straight tuck!)
    const botCoverMat = matMul(backMat, matMul(matTranslate(0, 0, bodyZ1), matRotX(botCoverRad)));
    allSlabs.push(
      {
        x0: (T + 0.08) * pBotCover,
        x1: m.pMain - (T + 0.08) * pBotCover,
        y0: -T,
        y1: 0,
        z0: (T + 0.08) * pBotCover,
        z1: m.tuckCoverH - (T + 0.08) * pBotCover,
        m: botCoverMat,
        color: '#DBEAFE',
        edgeColor: '#1D4ED8',
        partGroup: 'lid',
        objectName: 'STE_BottomTuck',
        uvFaces: makeUv(m.x4, m.x5, m.y1, m.yBotCover),
      },
      {
        x0: m.tongueInset,
        x1: m.pMain - m.tongueInset,
        y0: -T,
        y1: 0,
        z0: (T + 0.08) * pBotTip,
        z1: m.tongueH,
        m: matMul(botCoverMat, matMul(matTranslate(0, 0, m.tuckCoverH - (T + zSep) * pBotTip), matRotX(botTipRad))),
        color: '#BFDBFE',
        edgeColor: '#1D4ED8',
        partGroup: 'lid',
        objectName: 'STE_BottomTongue',
        uvFaces: makeUv(m.x4 + m.tongueInset, m.x5 - m.tongueInset, m.yBotCover, m.yBotTip),
      }
    );

    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 32);
    const compPos = stagedPickPlace(
      simProgress,
      58,
      66,
      74,
      82,
      { x: compPadX, y: 0, z: 0 },
      { x: 0, y: -m.bodyH / 2 + T, z: -T - m.pSide / 2 },
      m.bodyH / 2 + 32
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.85, m.bodyH + m.tuckCoverH * 1.4, 220),
      wallFoldRad: easeInOut(simProgress / 42) * (Math.PI / 2),
      flapFoldRad: topDustRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'crashlock') {
    const m = computeCrashLockMetrics(params);
    const pLeft = easeInOut(simProgress / 16);
    const pSideGlue = easeInOut((simProgress - 14) / 14);
    const pRight = easeInOut((simProgress - 20) / 12);
    const pBack = easeInOut((simProgress - 30) / 12);
    const pCrashBot = easeInOut((simProgress - 42) / 18);
    const pTopDust = easeInOut((simProgress - 58) / 12);
    const pTopTip = easeInOut((simProgress - 76) / 10);
    const pTopCover = easeInOut((simProgress - 82) / 16);
    const pStand = easeInOut((simProgress - 64) / 22);

    const leftRad = pLeft * (Math.PI / 2);
    const sideGlueRad = pSideGlue * (Math.PI / 2);
    const rightRad = pRight * (Math.PI / 2);
    const backRad = pBack * (Math.PI / 2);
    const botRad = pCrashBot * (Math.PI / 2);
    const topDustRad = pTopDust * (Math.PI / 2);
    const topTipRad = pTopTip * (Math.PI / 2);
    const topCoverRad = pTopCover * (Math.PI / 2);
    const standRad = pStand * (Math.PI / 2);

    const bodyZ0 = -m.bodyH / 2;
    const bodyZ1 = m.bodyH / 2;
    const cartonCol = '#F1F5F9';
    const cartonEdge = '#475569';
    const rootTransform = matRotX(standRad);

    const topYRef = Math.min(m.yTopTip, m.yHangTop);
    const toUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm - topYRef) / m.totalH,
    ];
    const makeUv = (u0: number, u1: number, v0: number, v1: number): Partial<Record<1, FaceUvSpec>> => ({
      1: {
        target: 'carton',
        corners: [toUv(u0, v0), toUv(u0, v1), toUv(u1, v1), toUv(u1, v0)],
      },
    });

    const frontSlab: SlabSpec = {
      x0: -m.pMain / 2,
      x1: m.pMain / 2,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rootTransform,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CLB_Body',
      uvFaces: makeUv(m.x2, m.x3, m.y0, m.y1),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
      attachWindowCutoutToSlab(frontSlab, params, m.pMain, m.bodyH, { cx: 0, cz: 0 });
    }
    allSlabs.push(frontSlab);

    const leftMat = matMul(rootTransform, matMul(matTranslate(-m.pMain / 2, 0, 0), matRotZ(leftRad)));
    allSlabs.push({
      x0: -m.pSide + (T + 0.08) * pBack,
      x1: -(T + 0.08) * pLeft,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: leftMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CLB_Body',
      uvFaces: makeUv(m.x1, m.x2, m.y0, m.y1),
    });

    if (m.glueLap > 0) {
      allSlabs.push({
        x0: -m.glueLap,
        x1: 0,
        y0: -T,
        y1: 0,
        z0: bodyZ0 + m.glueTaper,
        z1: bodyZ1 - m.glueTaper,
        m: matMul(leftMat, matMul(matTranslate(-m.pSide + (T + zSep) * pSideGlue, -(T + zSep) * pSideGlue, 0), matRotZ(sideGlueRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'CLB_GlueFlap',
      });
    }

    const rightMat = matMul(rootTransform, matMul(matTranslate(m.pMain / 2, 0, 0), matRotZ(-rightRad)));
    allSlabs.push({
      x0: (T + 0.08) * pRight,
      x1: m.pSide - (T + 0.08) * pBack,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rightMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CLB_Body',
      uvFaces: makeUv(m.x3, m.x4, m.y0, m.y1),
    });

    const backMat = matMul(rightMat, matMul(matTranslate(m.pSide, 0, 0), matRotZ(-backRad)));
    allSlabs.push({
      x0: 0,
      x1: m.pMain,
      y0: -T,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: backMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'CLB_Body',
      uvFaces: makeUv(m.x4, m.x5, m.y0, m.y1),
    });

    // Crash-lock auto-lock bottom flaps
    const botTrim = (T + 0.08) * pCrashBot;
    allSlabs.push(
      {
        x0: -m.pMain / 2 + Math.max(m.dustRelief, botTrim),
        x1: m.pMain / 2 - botTrim,
        y0: -T,
        y1: 0,
        z0: botTrim,
        z1: Math.min(m.botMainH, m.pSide * 0.62),
        m: matMul(rootTransform, matMul(matTranslate(0, 0, bodyZ1), matRotX(botRad))),
        color: '#E2E8F0',
        edgeColor: '#475569',
        partGroup: 'flap',
        objectName: 'CLB_AutoLockBase',
        uvFaces: makeUv(m.x2 + m.dustRelief, m.x3, m.y1, m.yBotMain),
      },
      {
        x0: Math.max(m.dustRelief, botTrim),
        x1: m.pMain - botTrim,
        y0: -T,
        y1: 0,
        z0: botTrim,
        z1: Math.min(m.botMainH, m.pSide * 0.62),
        m: matMul(backMat, matMul(matTranslate(0, -(2 * T + zSep * 2) * pCrashBot, bodyZ1 - (2 * T + zSep * 2) * pCrashBot), matRotX(botRad))),
        color: '#E2E8F0',
        edgeColor: '#475569',
        partGroup: 'flap',
        objectName: 'CLB_AutoLockBase',
        uvFaces: makeUv(m.x4 + m.dustRelief, m.x5, m.y1, m.yBotMain),
      },
      {
        x0: -m.pSide + botTrim,
        x1: -Math.max(m.dustRelief, botTrim),
        y0: -T,
        y1: 0,
        z0: botTrim,
        z1: m.botSideH,
        m: matMul(leftMat, matMul(matTranslate(0, -(T + zSep) * pCrashBot, bodyZ1 - (T + zSep) * pCrashBot), matRotX(botRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'CLB_AutoLockBase',
      },
      {
        x0: Math.max(m.dustRelief, botTrim),
        x1: m.pSide - botTrim,
        y0: -T,
        y1: 0,
        z0: botTrim,
        z1: m.botSideH,
        m: matMul(rightMat, matMul(matTranslate(0, -(T + zSep) * pCrashBot, bodyZ1 - (T + zSep) * pCrashBot), matRotX(botRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'CLB_AutoLockBase',
      }
    );

    // Top Dust Flaps
    const topDustTrim = Math.max(m.dustRelief, (T + 0.08) * pTopDust);
    allSlabs.push(
      {
        x0: -m.pSide + topDustTrim,
        x1: -topDustTrim,
        y0: -T,
        y1: 0,
        z0: -m.dustH,
        z1: 0,
        m: matMul(leftMat, matMul(matTranslate(0, -(T + zSep) * pTopDust, bodyZ0 + (T + zSep) * pTopDust), matRotX(-topDustRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'CLB_TopDustFlaps',
        uvFaces: makeUv(m.x1 + m.dustRelief, m.x2 - m.dustRelief, m.yTopDust, m.y0),
      },
      {
        x0: topDustTrim,
        x1: m.pSide - topDustTrim,
        y0: -T,
        y1: 0,
        z0: -m.dustH,
        z1: 0,
        m: matMul(rightMat, matMul(matTranslate(0, -(T + zSep) * pTopDust, bodyZ0 + (T + zSep) * pTopDust), matRotX(-topDustRad))),
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'CLB_TopDustFlaps',
        uvFaces: makeUv(m.x3 + m.dustRelief, m.x4 - m.dustRelief, m.yTopDust, m.y0),
      }
    );

    // Top closure & optional hanging slot header flap
    if (m.hangTabEnabled) {
      // Standing hanging header tab extending straight up above the Back panel with real cutout hole!
      const hangTabSlab: SlabSpec = {
        x0: 0,
        x1: m.pMain,
        y0: -T,
        y1: 0,
        z0: bodyZ0 - m.hangTabH,
        z1: bodyZ0 - 0.08,
        m: backMat,
        color: cartonCol,
        edgeColor: cartonEdge,
        partGroup: 'base',
        objectName: 'CLB_HangingTab',
        uvFaces: makeUv(m.x4, m.x5, m.yHangTop, m.y0),
      };
      const holeLocalZ = bodyZ0 + (m.hangHoleCy - m.y0);
      if (m.hangSlotShape === 'round') {
        hangTabSlab.holes = [{ x: m.pMain / 2, z: holeLocalZ, r: m.hangHoleR }];
      } else {
        hangTabSlab.rectHoles = [
          { x: m.pMain / 2, z: holeLocalZ, w: m.hangEuroW, d: m.hangEuroBarH, r: m.hangEuroBarH * 0.45 },
          { x: m.pMain / 2, z: holeLocalZ - m.hangEuroBarH * 0.42, w: m.hangEuroArchR * 2, d: m.hangEuroArchR * 2, r: m.hangEuroArchR },
        ];
      }
      allSlabs.push(hangTabSlab);

      // Top tuck cover hinges off Front panel and folds over to tuck behind Back / hang tab
      const topCoverMat = matMul(rootTransform, matMul(matTranslate(-m.pMain / 2, 0, bodyZ0), matRotX(-topCoverRad)));
      const topCoverSlab: SlabSpec = {
        x0: (T + 0.08) * pTopCover,
        x1: m.pMain - (T + 0.08) * pTopCover,
        y0: -T,
        y1: 0,
        z0: -m.tuckCoverH + (T + 0.08) * pTopCover,
        z1: -(T + 0.08) * pTopCover,
        m: topCoverMat,
        color: '#DBEAFE',
        edgeColor: '#1D4ED8',
        partGroup: 'lid',
        objectName: 'CLB_TopTuck',
        uvFaces: makeUv(m.x2, m.x3, m.yTopCover, m.y0),
      };
      if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
        attachWindowCutoutToSlab(topCoverSlab, params, m.pMain, m.tuckCoverH, {
          cx: m.pMain / 2,
          cz: -m.tuckCoverH / 2,
        });
      }
      allSlabs.push(topCoverSlab);
      allSlabs.push({
        x0: m.tongueInset,
        x1: m.pMain - m.tongueInset,
        y0: -T,
        y1: 0,
        z0: -m.tongueH,
        z1: -(T + 0.08) * pTopTip,
        m: matMul(topCoverMat, matMul(matTranslate(0, 0, -m.tuckCoverH + (2 * T + zSep * 2) * pTopTip), matRotX(-topTipRad))),
        color: '#BFDBFE',
        edgeColor: '#1D4ED8',
        partGroup: 'lid',
        objectName: 'CLB_TopTongue',
        uvFaces: makeUv(m.x2 + m.tongueInset, m.x3 - m.tongueInset, m.yTopTip, m.yTopCover),
      });
    } else {
      const topCoverMat = matMul(backMat, matMul(matTranslate(0, 0, bodyZ0), matRotX(-topCoverRad)));
      const topCoverSlab: SlabSpec = {
        x0: (T + 0.08) * pTopCover,
        x1: m.pMain - (T + 0.08) * pTopCover,
        y0: -T,
        y1: 0,
        z0: -m.tuckCoverH + (T + 0.08) * pTopCover,
        z1: -(T + 0.08) * pTopCover,
        m: topCoverMat,
        color: '#DBEAFE',
        edgeColor: '#1D4ED8',
        partGroup: 'lid',
        objectName: 'CLB_TopTuck',
        uvFaces: makeUv(m.x4, m.x5, m.yTopCover, m.y0),
      };
      if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
        attachWindowCutoutToSlab(topCoverSlab, params, m.pMain, m.tuckCoverH, {
          cx: m.pMain / 2,
          cz: -m.tuckCoverH / 2,
          invertX: true,
          invertZ: true,
        });
      }
      allSlabs.push(topCoverSlab);
      allSlabs.push({
        x0: m.tongueInset,
        x1: m.pMain - m.tongueInset,
        y0: -T,
        y1: 0,
        z0: -m.tongueH,
        z1: -(T + 0.08) * pTopTip,
        m: matMul(topCoverMat, matMul(matTranslate(0, 0, -m.tuckCoverH + (2 * T + zSep * 2) * pTopTip), matRotX(-topTipRad))),
        color: '#BFDBFE',
        edgeColor: '#1D4ED8',
        partGroup: 'lid',
        objectName: 'CLB_TopTongue',
        uvFaces: makeUv(m.x4 + m.tongueInset, m.x5 - m.tongueInset, m.yTopTip, m.yTopCover),
      });
    }

    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 32);
    const compPos = stagedPickPlace(
      simProgress,
      58,
      66,
      74,
      82,
      { x: compPadX, y: 0, z: 0 },
      { x: 0, y: -m.bodyH / 2 + T, z: -T - m.pSide / 2 },
      m.bodyH / 2 + 32
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.85, m.bodyH + m.tuckCoverH * 1.4 + m.hangTabH, 230),
      wallFoldRad: easeInOut(simProgress / 42) * (Math.PI / 2),
      flapFoldRad: topDustRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'bag') {
    const m = computeBagMetrics(params);

    // Phase 1 (0..28%): Fold tube panels, side glue seam & top turnover cuff
    const pRight = easeInOut(simProgress / 16);
    const pBack = easeInOut((simProgress - 6) / 14);
    const pLeft = easeInOut((simProgress - 11) / 14);
    const pGlue = easeInOut((simProgress - 14) / 12);
    const pCuff = easeInOut((simProgress - 14) / 14);

    // Phase 2 (26..44%): Thread cord handles & close gusset + bottom overlap flaps
    const pThread = easeInOut((simProgress - 26) / 12);
    const pBotSide = easeInOut((simProgress - 26) / 8);
    const pBotBack = easeInOut((simProgress - 31) / 8);
    const pBotFront = easeInOut((simProgress - 36) / 8);

    // Phase 3 (44..64%): Accordion-pinch gussets inward & fold bottom flat (Flat-Pack state at 62..66%)
    // Phase 4 (66..84%): Pop bag open upright & seat internal compartment
    const pFlattenIn = easeInOut((simProgress - 44) / 18);
    const pFlattenOut = easeInOut((simProgress - 66) / 18);
    const pFlat = Math.max(0, Math.min(1, pFlattenIn - pFlattenOut));

    const pStand = easeInOut((simProgress - 66) / 16);
    const pHandleLift = easeInOut((simProgress - 82) / 18);

    const rightRad = pRight * (Math.PI / 2);
    const backRad = pBack * (Math.PI / 2);
    const leftRad = pLeft * (Math.PI / 2);
    const glueRad = pGlue * (Math.PI / 2);
    const cuffRad = pCuff * Math.PI;
    const botSideRad = pBotSide * (Math.PI / 2);
    const botBackRad = pBotBack * (Math.PI / 2);
    const botFrontRad = pBotFront * (Math.PI / 2);
    const standRad = pStand * (Math.PI / 2);

    // Accordion gusset fold angle calibrated to keep Front & Back separated cleanly over all 6 internal plies when flattened
    const minFlatGap = Math.max(6.4 * m.T, 3.2);
    const maxAlpha = Math.acos(Math.min(0.22, minFlatGap / Math.max(1, m.pGusset)));
    const alpha = pFlat * maxAlpha;

    const bodyZ0 = -m.bodyH / 2;
    const bodyZ1 = m.bodyH / 2;
    const zFlat = Math.max(bodyZ0 + m.holeDrop + m.holeR + 4, bodyZ1 - m.halfGusset);
    const upperH = zFlat - bodyZ0;
    const lowerH = bodyZ1 - zFlat;
    const yFlatCrease = m.yTopCrease + upperH;
    const wingDx = Math.min(m.botFlapH, m.pFront * 0.48);

    const paperCol = '#F5F2EB';
    const paperEdge = '#64748B';
    const cordHandles: CordHandleSpec[] = [];

    // Lift bag center smoothly as it stands upright so bottom rests near Y=0
    const standLiftY = pStand * (m.bodyH * 0.5 + m.T);
    const standBackZ = pStand * (m.pGusset * 0.5 * (1 - pFlat * 0.85));
    const rootTransform = matMul(
      matTranslate(0, standLiftY, standBackZ),
      matRotX(standRad)
    );

    const pushPaperLine = (
      kind: 'crease' | 'fold',
      mat: Mat4,
      ax: number,
      az: number,
      bx: number,
      bz: number,
      thickness = m.T
    ) => {
      const color = kind === 'crease' ? '#2563EB' : '#7C3AED';
      allHinges.push(
        {
          a: { x: ax, y: thickness + 0.16, z: az },
          b: { x: bx, y: thickness + 0.16, z: bz },
          m: mat,
          color,
          kind,
          alwaysVisible: true,
        },
        {
          a: { x: ax, y: -0.16, z: az },
          b: { x: bx, y: -0.16, z: bz },
          m: mat,
          color,
          kind,
          alwaysVisible: true,
        }
      );
    };

    const pushPaperLine3D = (
      kind: 'crease' | 'fold',
      mat: Mat4,
      a: Vec3,
      b: Vec3,
      outNormal: Vec3,
      thickness = m.T,
      fromTop = true
    ) => {
      const color = kind === 'crease' ? '#2563EB' : '#7C3AED';
      const offTop = fromTop ? 0.18 : thickness + 0.18;
      const offBot = fromTop ? -(thickness + 0.18) : -0.18;
      allHinges.push(
        {
          a: { x: a.x + outNormal.x * offTop, y: a.y + outNormal.y * offTop, z: a.z + outNormal.z * offTop },
          b: { x: b.x + outNormal.x * offTop, y: b.y + outNormal.y * offTop, z: b.z + outNormal.z * offTop },
          m: mat,
          color,
          kind,
          alwaysVisible: true,
        },
        {
          a: { x: a.x + outNormal.x * offBot, y: a.y + outNormal.y * offBot, z: a.z + outNormal.z * offBot },
          b: { x: b.x + outNormal.x * offBot, y: b.y + outNormal.y * offBot, z: b.z + outNormal.z * offBot },
          m: mat,
          color,
          kind,
          alwaysVisible: true,
        }
      );
    };

    const vecSub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
    const vecCross = (a: Vec3, b: Vec3): Vec3 => ({
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x,
    });
    const vecNorm = (v: Vec3, fallback: Vec3): Vec3 => {
      const len = Math.hypot(v.x, v.y, v.z);
      if (len < 1e-6) return fallback;
      return { x: v.x / len, y: v.y / len, z: v.z / len };
    };
    const makePoly3DSlab = (
      objectName: string,
      partGroup: SlabSpec['partGroup'],
      color: string,
      edgeColor: string,
      bot: Vec3[],
      outNormal: Vec3,
      thickness: number,
      uvTop?: Array<[number, number]>,
      wrapTarget?: WrapTargetId,
      fromTop = false,
      hiddenOutlineEdges?: number[]
    ): SlabSpec => {
      const topPts = fromTop
        ? bot
        : bot.map((p) => ({
            x: p.x + outNormal.x * thickness,
            y: p.y + outNormal.y * thickness,
            z: p.z + outNormal.z * thickness,
          }));
      const botPts = fromTop
        ? bot.map((p) => ({
            x: p.x - outNormal.x * thickness,
            y: p.y - outNormal.y * thickness,
            z: p.z - outNormal.z * thickness,
          }))
        : bot;
      let x0 = Infinity;
      let y0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      let z1 = -Infinity;
      for (const p of [...botPts, ...topPts]) {
        if (p.x < x0) x0 = p.x;
        if (p.y < y0) y0 = p.y;
        if (p.z < z0) z0 = p.z;
        if (p.x > x1) x1 = p.x;
        if (p.y > y1) y1 = p.y;
        if (p.z > z1) z1 = p.z;
      }
      return {
        x0,
        x1,
        y0,
        y1,
        z0,
        z1,
        m: rootTransform,
        color,
        edgeColor,
        partGroup,
        objectName,
        poly3D: { bot: botPts, top: topPts, uvTop, wrapTarget, hiddenOutlineEdges },
      };
    };

    const toBagUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm + m.totalH / 2) / m.totalH,
    ];
    const makeBagUv = (
      u0: number,
      u1: number,
      v0: number,
      v1: number
    ): Partial<Record<1, FaceUvSpec>> => ({
      1: {
        target: 'bag',
        corners: [
          toBagUv(u0, v0),
          toBagUv(u0, v1),
          toBagUv(u1, v1),
          toBagUv(u1, v0),
        ],
      },
    });

    const frontHoleX = m.holeSpan / 2;
    const frontHoleZ = bodyZ0 + m.holeDrop;
    const frontHoles = [
      { x: -frontHoleX, z: frontHoleZ, r: m.holeR },
      { x: frontHoleX, z: frontHoleZ, r: m.holeR },
    ];
    const frontCuffHoles = [
      { x: -frontHoleX, z: -m.holeDrop, r: m.holeR },
      { x: frontHoleX, z: -m.holeDrop, r: m.holeR },
    ];

    const useOrigamiLower = pFlat > 0.0005;

    // 1. Front Upper Panel
    const bagFrontUpper: SlabSpec = {
      x0: -m.pFront / 2,
      x1: m.pFront / 2,
      y0: 0,
      y1: m.T,
      z0: bodyZ0,
      z1: zFlat,
      m: rootTransform,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_Front',
      uvFaces: makeBagUv(m.x1, m.x2, m.yTopCrease, yFlatCrease),
      holes: frontHoles,
    };
    if (params.windowEnabled) {
      const bodySpanH = m.bodyH - m.cuffH * 0.25;
      const winPanelCz = bodyZ0 + m.cuffH * 0.25 + bodySpanH / 2;
      attachWindowCutoutToSlab(bagFrontUpper, params, m.pFront, bodySpanH, {
        cx: 0,
        cz: winPanelCz,
      });
    }
    allSlabs.push(bagFrontUpper);
    pushPaperLine('fold', rootTransform, -m.pFront / 2, zFlat, m.pFront / 2, zFlat);

    // Front Top Turnover Cuff (folds 180 deg inward around top rim z = bodyZ0)
    const frontCuffMat = matMul(
      rootTransform,
      matMul(matTranslate(0, 0, bodyZ0), matRotX(-cuffRad))
    );
    allSlabs.push({
      x0: -m.pFront / 2,
      x1: m.pFront / 2,
      y0: 0,
      y1: m.T,
      z0: -m.cuffH,
      z1: 0,
      m: frontCuffMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_FrontCuff',
      uvFaces: makeBagUv(m.x1, m.x2, m.yTopEdge, m.yTopCrease),
      holes: frontCuffHoles,
    });
    pushPaperLine('crease', rootTransform, -m.pFront / 2, bodyZ0, m.pFront / 2, bodyZ0);

    // 2. Side Glue Flap (tucks inside Left Gusset seam and stays folded neatly inside during Flat-Pack)
    if (m.glueLap > 0) {
      const glueMat = matMul(
        rootTransform,
        matMul(
          matTranslate(
            -m.pFront / 2 + (2 * m.T + 0.08) * pGlue * (1 - pFlat),
            -1.05 * m.T * pFlat - (m.T + 0.08) * pGlue * (1 - pFlat),
            0
          ),
          matRotZ(glueRad + alpha)
        )
      );
      const glueZ1 = Math.min(
        bodyZ1 - m.glueTaper,
        zFlat + (bodyZ1 - m.glueTaper - zFlat) * (1 - pFlat)
      );
      allSlabs.push({
        x0: -m.glueLap,
        x1: 0,
        y0: 0,
        y1: m.T,
        z0: bodyZ0 + m.glueTaper,
        z1: glueZ1,
        m: glueMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'BAG_01_SideGlueFlap',
      });
      pushPaperLine('crease', rootTransform, -m.pFront / 2, bodyZ0, -m.pFront / 2, bodyZ1);
      pushPaperLine('crease', glueMat, -m.glueLap, bodyZ0 + m.glueTaper, 0, bodyZ0 + m.glueTaper);
      pushPaperLine('fold', glueMat, -m.glueLap, zFlat, 0, zFlat);
    }

    // 3. Right Gusset Upper Panels (hinged accordion centerline for Fold & Flatten kinematics)
    const rightFrontMat = matMul(
      rootTransform,
      matMul(matTranslate(m.pFront / 2, 0, 0), matRotZ(-rightRad - alpha))
    );
    const rightBackMat = matMul(
      rightFrontMat,
      matMul(matTranslate(m.halfGusset, 0, 0), matRotZ(2 * alpha))
    );

    allSlabs.push({
      x0: 0,
      x1: m.halfGusset,
      y0: 0,
      y1: m.T,
      z0: bodyZ0,
      z1: zFlat,
      m: rightFrontMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_RightGussetFront',
      uvFaces: makeBagUv(m.x2, m.xMidR, m.yTopCrease, yFlatCrease),
    });
    allSlabs.push({
      x0: 0,
      x1: m.halfGusset,
      y0: 0,
      y1: m.T,
      z0: bodyZ0,
      z1: zFlat,
      m: rightBackMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_RightGussetBack',
      uvFaces: makeBagUv(m.xMidR, m.x3, m.yTopCrease, yFlatCrease),
    });

    // Right Gusset Upper Crease & Fold Lines
    pushPaperLine('crease', rootTransform, m.pFront / 2, bodyZ0, m.pFront / 2, zFlat);
    pushPaperLine('fold', rightFrontMat, m.halfGusset, bodyZ0, m.halfGusset, zFlat);
    pushPaperLine('fold', rightFrontMat, 0, zFlat, m.halfGusset, zFlat);
    pushPaperLine('fold', rightBackMat, 0, zFlat, m.halfGusset, zFlat);

    // Right Gusset Top Turnover Cuff (tucks cleanly behind FrontCuff/BackCuff when pinched flat)
    const rightCuffFrontMat = matMul(
      rightFrontMat,
      matMul(matTranslate(0, 2.05 * m.T * pFlat, bodyZ0), matRotX(-cuffRad))
    );
    const rightCuffBackMat = matMul(
      rightBackMat,
      matMul(matTranslate(0, 2.05 * m.T * pFlat, bodyZ0), matRotX(-cuffRad))
    );
    const cuffCornerTrim = (m.T + 0.12) * pCuff;
    allSlabs.push({
      x0: cuffCornerTrim,
      x1: m.halfGusset,
      y0: 0,
      y1: m.T,
      z0: -m.cuffH,
      z1: 0,
      m: rightCuffFrontMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_RightGussetCuffFront',
      uvFaces: makeBagUv(m.x2, m.xMidR, m.yTopEdge, m.yTopCrease),
    });
    allSlabs.push({
      x0: 0,
      x1: m.halfGusset - cuffCornerTrim,
      y0: 0,
      y1: m.T,
      z0: -m.cuffH,
      z1: 0,
      m: rightCuffBackMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_RightGussetCuffBack',
      uvFaces: makeBagUv(m.xMidR, m.x3, m.yTopEdge, m.yTopCrease),
    });
    pushPaperLine('crease', rightFrontMat, 0, bodyZ0, m.halfGusset, bodyZ0);
    pushPaperLine('crease', rightBackMat, 0, bodyZ0, m.halfGusset, bodyZ0);
    pushPaperLine('fold', rightCuffFrontMat, m.halfGusset, -m.cuffH, m.halfGusset, 0);

    // 4. Back Upper Panel
    const backMat = matMul(
      rightBackMat,
      matMul(matTranslate(m.halfGusset, 0, 0), matRotZ(-backRad - alpha))
    );
    const backHoles = [
      { x: m.pFront / 2 - frontHoleX, z: frontHoleZ, r: m.holeR },
      { x: m.pFront / 2 + frontHoleX, z: frontHoleZ, r: m.holeR },
    ];
    const backCuffHoles = [
      { x: m.pFront / 2 - frontHoleX, z: -m.holeDrop, r: m.holeR },
      { x: m.pFront / 2 + frontHoleX, z: -m.holeDrop, r: m.holeR },
    ];
    allSlabs.push({
      x0: 0,
      x1: m.pFront,
      y0: 0,
      y1: m.T,
      z0: bodyZ0,
      z1: zFlat,
      m: backMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_Back',
      uvFaces: makeBagUv(m.x3, m.x4, m.yTopCrease, yFlatCrease),
      holes: backHoles,
    });
    pushPaperLine('crease', backMat, 0, bodyZ0, 0, zFlat);
    pushPaperLine('fold', backMat, 0, zFlat, m.pFront, zFlat);

    // Back Top Turnover Cuff
    const backCuffMat = matMul(
      backMat,
      matMul(matTranslate(0, 0, bodyZ0), matRotX(-cuffRad))
    );
    allSlabs.push({
      x0: 0,
      x1: m.pFront,
      y0: 0,
      y1: m.T,
      z0: -m.cuffH,
      z1: 0,
      m: backCuffMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_BackCuff',
      uvFaces: makeBagUv(m.x3, m.x4, m.yTopEdge, m.yTopCrease),
      holes: backCuffHoles,
    });
    pushPaperLine('crease', backMat, 0, bodyZ0, m.pFront, bodyZ0);

    // 5. Left Gusset Upper Panels (mirrored accordion kinematics closing seamlessly back to Front left edge)
    const leftBackMat = matMul(
      backMat,
      matMul(matTranslate(m.pFront, 0, 0), matRotZ(-leftRad - alpha))
    );
    const leftFrontMat = matMul(
      leftBackMat,
      matMul(matTranslate(m.halfGusset, 0, 0), matRotZ(2 * alpha))
    );
    allSlabs.push({
      x0: 0,
      x1: m.halfGusset,
      y0: 0,
      y1: m.T,
      z0: bodyZ0,
      z1: zFlat,
      m: leftBackMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_LeftGussetBack',
      uvFaces: makeBagUv(m.x4, m.xMidL, m.yTopCrease, yFlatCrease),
    });
    allSlabs.push({
      x0: 0,
      x1: m.halfGusset,
      y0: 0,
      y1: m.T,
      z0: bodyZ0,
      z1: zFlat,
      m: leftFrontMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_LeftGussetFront',
      uvFaces: makeBagUv(m.xMidL, m.x5, m.yTopCrease, yFlatCrease),
    });
    pushPaperLine('crease', backMat, m.pFront, bodyZ0, m.pFront, zFlat);
    pushPaperLine('fold', leftBackMat, m.halfGusset, bodyZ0, m.halfGusset, zFlat);
    pushPaperLine('fold', leftBackMat, 0, zFlat, m.halfGusset, zFlat);
    pushPaperLine('fold', leftFrontMat, 0, zFlat, m.halfGusset, zFlat);

    // Left Gusset Top Turnover Cuff (tucks cleanly behind FrontCuff/BackCuff when pinched flat)
    const leftCuffBackMat = matMul(
      leftBackMat,
      matMul(matTranslate(0, 2.05 * m.T * pFlat, bodyZ0), matRotX(-cuffRad))
    );
    const leftCuffFrontMat = matMul(
      leftFrontMat,
      matMul(matTranslate(0, 2.05 * m.T * pFlat, bodyZ0), matRotX(-cuffRad))
    );
    allSlabs.push({
      x0: cuffCornerTrim,
      x1: m.halfGusset,
      y0: 0,
      y1: m.T,
      z0: -m.cuffH,
      z1: 0,
      m: leftCuffBackMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_LeftGussetCuffBack',
      uvFaces: makeBagUv(m.x4, m.xMidL, m.yTopEdge, m.yTopCrease),
    });
    allSlabs.push({
      x0: 0,
      x1: m.halfGusset - cuffCornerTrim,
      y0: 0,
      y1: m.T,
      z0: -m.cuffH,
      z1: 0,
      m: leftCuffFrontMat,
      color: paperCol,
      edgeColor: paperEdge,
      partGroup: 'base',
      objectName: 'BAG_01_LeftGussetCuffFront',
      uvFaces: makeBagUv(m.xMidL, m.x5, m.yTopEdge, m.yTopCrease),
    });
    pushPaperLine('crease', leftBackMat, 0, bodyZ0, m.halfGusset, bodyZ0);
    pushPaperLine('crease', leftFrontMat, 0, bodyZ0, m.halfGusset, bodyZ0);
    pushPaperLine('fold', leftCuffBackMat, m.halfGusset, -m.cuffH, m.halfGusset, 0);

    // 5b. Lower Walls, 45° Gusset Triangles & Bottom Closure
    if (!useOrigamiLower) {
      // Phases 1 & 2 (0..44%) & Open State (84..100%): Panels hinge along vertical panel walls and bottom folds closed cleanly
      allSlabs.push({
        x0: -m.pFront / 2,
        x1: m.pFront / 2,
        y0: 0,
        y1: m.T,
        z0: zFlat,
        z1: bodyZ1,
        m: rootTransform,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_FrontLower',
        uvFaces: makeBagUv(m.x1, m.x2, yFlatCrease, m.yBotCrease),
      });
      pushPaperLine('crease', rootTransform, -m.pFront / 2, bodyZ1, m.pFront / 2, bodyZ1);

      const frontBotMat = matMul(
        rootTransform,
        matMul(matTranslate(0, 0, bodyZ1 + (m.T + zSep * 0.5) * pBotFront), matRotX(botFrontRad))
      );
      allSlabs.push({
        x0: -m.pFront / 2,
        x1: m.pFront / 2,
        y0: 0,
        y1: m.T,
        z0: 0,
        z1: m.botFlapH,
        m: frontBotMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_FrontBottom',
        uvFaces: makeBagUv(m.x1, m.x2, m.yBotCrease, m.yBotEdge),
      });
      pushPaperLine('fold', frontBotMat, -m.pFront / 2, 0, -m.pFront / 2 + wingDx, m.botFlapH);
      pushPaperLine('fold', frontBotMat, m.pFront / 2, 0, m.pFront / 2 - wingDx, m.botFlapH);
      pushPaperLine('fold', frontBotMat, -m.pFront / 2, m.halfGusset, m.pFront / 2, m.halfGusset);

      allSlabs.push({
        x0: 0,
        x1: m.halfGusset,
        y0: 0,
        y1: m.T,
        z0: zFlat,
        z1: bodyZ1,
        m: rightFrontMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_RightGussetLowerFront',
        uvFaces: makeBagUv(m.x2, m.xMidR, yFlatCrease, m.yBotCrease),
      });
      allSlabs.push({
        x0: 0,
        x1: m.halfGusset,
        y0: 0,
        y1: m.T,
        z0: zFlat,
        z1: bodyZ1,
        m: rightBackMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_RightGussetLowerBack',
        uvFaces: makeBagUv(m.xMidR, m.x3, yFlatCrease, m.yBotCrease),
      });
      pushPaperLine('crease', rootTransform, m.pFront / 2, zFlat, m.pFront / 2, bodyZ1);
      pushPaperLine('fold', rightFrontMat, m.halfGusset, zFlat, m.halfGusset, bodyZ1);
      pushPaperLine('fold', rightFrontMat, m.halfGusset, zFlat, 0, bodyZ1);
      pushPaperLine('fold', rightBackMat, 0, zFlat, m.halfGusset, bodyZ1);
      pushPaperLine('crease', rightFrontMat, 0, bodyZ1, m.halfGusset, bodyZ1);
      pushPaperLine('crease', rightBackMat, 0, bodyZ1, m.halfGusset, bodyZ1);

      const rightBotMat = matMul(
        rightFrontMat,
        matMul(matTranslate(0, 0, bodyZ1 - (m.T + zSep * 0.5) * pBotSide), matRotX(botSideRad))
      );
      allSlabs.push({
        x0: m.T * pBotSide,
        x1: m.pGusset - m.T * pBotSide,
        y0: 0,
        y1: m.T,
        z0: 0,
        z1: m.halfGusset,
        m: rightBotMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'BAG_01_RightBottomTuck',
        uvFaces: makeBagUv(m.x2, m.x3, m.yBotCrease, m.yBotCrease + m.halfGusset),
      });

      allSlabs.push({
        x0: 0,
        x1: m.pFront,
        y0: 0,
        y1: m.T,
        z0: zFlat,
        z1: bodyZ1,
        m: backMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_BackLower',
        uvFaces: makeBagUv(m.x3, m.x4, yFlatCrease, m.yBotCrease),
      });
      pushPaperLine('crease', backMat, 0, zFlat, 0, bodyZ1);
      pushPaperLine('crease', backMat, 0, bodyZ1, m.pFront, bodyZ1);

      const backBotMat = matMul(
        backMat,
        matMul(matTranslate(0, 0, bodyZ1), matRotX(botBackRad))
      );
      allSlabs.push({
        x0: m.T * pBotBack,
        x1: m.pFront - m.T * pBotBack,
        y0: 0,
        y1: m.T,
        z0: 0,
        z1: m.botFlapH,
        m: backBotMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_BackBottom',
        uvFaces: makeBagUv(m.x3, m.x4, m.yBotCrease, m.yBotEdge),
      });
      pushPaperLine('fold', backBotMat, 0, 0, wingDx, m.botFlapH);
      pushPaperLine('fold', backBotMat, m.pFront, 0, m.pFront - wingDx, m.botFlapH);
      pushPaperLine('fold', backBotMat, 0, m.halfGusset, m.pFront, m.halfGusset);

      allSlabs.push({
        x0: 0,
        x1: m.halfGusset,
        y0: 0,
        y1: m.T,
        z0: zFlat,
        z1: bodyZ1,
        m: leftBackMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_LeftGussetLowerBack',
        uvFaces: makeBagUv(m.x4, m.xMidL, yFlatCrease, m.yBotCrease),
      });
      allSlabs.push({
        x0: 0,
        x1: m.halfGusset,
        y0: 0,
        y1: m.T,
        z0: zFlat,
        z1: bodyZ1,
        m: leftFrontMat,
        color: paperCol,
        edgeColor: paperEdge,
        partGroup: 'base',
        objectName: 'BAG_01_LeftGussetLowerFront',
        uvFaces: makeBagUv(m.xMidL, m.x5, yFlatCrease, m.yBotCrease),
      });
      pushPaperLine('crease', backMat, m.pFront, zFlat, m.pFront, bodyZ1);
      pushPaperLine('fold', leftBackMat, m.halfGusset, zFlat, m.halfGusset, bodyZ1);
      pushPaperLine('fold', leftBackMat, m.halfGusset, zFlat, 0, bodyZ1);
      pushPaperLine('fold', leftFrontMat, 0, zFlat, m.halfGusset, bodyZ1);
      pushPaperLine('crease', leftBackMat, 0, bodyZ1, m.halfGusset, bodyZ1);
      pushPaperLine('crease', leftFrontMat, 0, bodyZ1, m.halfGusset, bodyZ1);

      const leftBotMat = matMul(
        leftBackMat,
        matMul(matTranslate(0, 0, bodyZ1 - (m.T + zSep * 0.5) * pBotSide), matRotX(botSideRad))
      );
      allSlabs.push({
        x0: m.T * pBotSide,
        x1: m.pGusset - m.T * pBotSide,
        y0: 0,
        y1: m.T,
        z0: 0,
        z1: m.halfGusset,
        m: leftBotMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'BAG_01_LeftBottomTuck',
        uvFaces: makeBagUv(m.x4, m.x5, m.yBotCrease, m.yBotCrease + m.halfGusset),
      });
    } else {
      // Exact vertex-shared origami kinematics for Fold & Flatten (44..64%) and Pop-Open (66..84%)
      const h = lowerH;
      const g = m.halfGusset;
      const G = m.pGusset;
      const w = G * Math.cos(alpha);
      const halfX = m.pFront * 0.5;
      const sinA = Math.sin(alpha);
      const cosA = Math.cos(alpha);
      const lockT = Math.min(1, pFlat * 4);
      const sideCornerXOff = m.T * cosA * (1 - lockT);

      // Exact two-circle intersection on outer printed surface:
      // |FR_hinge - U_hinge| = h and |FR_hinge - BR_hinge| = G + 2*T*(1-pFlat)
      const uHingeY = m.T;
      const brHingeY = -w - m.T * (1 - pFlat);
      const dyC = brHingeY - uHingeY;
      const dzC = h;
      const dC = Math.max(1e-4, Math.hypot(dyC, dzC));
      const r1 = h;
      const r2 = Math.min(G + 2 * m.T * (1 - pFlat), dC + r1 - 1e-4);
      const aDist = (r1 * r1 - r2 * r2 + dC * dC) / (2 * dC);
      const hPerp = Math.sqrt(Math.max(0, r1 * r1 - aDist * aDist));
      const uy = dyC / dC;
      const uz = dzC / dC;
      const yFR = uHingeY + aDist * uy + hPerp * uz;
      const zFR = zFlat + aDist * uz - hPerp * uy;

      // Shared outer-surface (_top) vertices for FrontLower, BackLower, and all 8 45° Gusset triangles
      const U_FL_top: Vec3 = { x: -halfX, y: m.T, z: zFlat };
      const U_FR_top: Vec3 = { x: halfX, y: m.T, z: zFlat };
      const FL_top: Vec3 = { x: -halfX, y: yFR, z: zFR };
      const FR_top: Vec3 = { x: halfX, y: yFR, z: zFR };

      const U_BL_top: Vec3 = { x: -halfX, y: -w - m.T, z: zFlat };
      const U_BR_top: Vec3 = { x: halfX, y: -w - m.T, z: zFlat };
      const BL_top: Vec3 = { x: -halfX, y: -w - m.T, z: bodyZ1 };
      const BR_top: Vec3 = { x: halfX, y: -w - m.T, z: bodyZ1 };

      // Gusset-aligned shared outer vertices (smoothly locking onto FrontLower & BackLower outer seams)
      const PR_top: Vec3 = { x: halfX - g * sinA + m.T * cosA, y: -g * cosA, z: zFlat };
      const PL_top: Vec3 = { x: -halfX + g * sinA - m.T * cosA, y: -g * cosA, z: zFlat };
      const gU_FR_top: Vec3 = { x: halfX + sideCornerXOff, y: m.T * lockT, z: zFlat };
      const gFR_top: Vec3 = { x: halfX + sideCornerXOff, y: yFR, z: zFR };
      const gU_BR_top: Vec3 = { x: halfX + sideCornerXOff, y: -w - m.T * lockT, z: zFlat };
      const gBR_top: Vec3 = { x: halfX + sideCornerXOff, y: -w - m.T * lockT, z: bodyZ1 };
      const gMR_top: Vec3 = {
        x: (gFR_top.x + gBR_top.x) * 0.5,
        y: (gFR_top.y + gBR_top.y) * 0.5,
        z: (gFR_top.z + gBR_top.z) * 0.5,
      };

      const gU_FL_top: Vec3 = { x: -halfX - sideCornerXOff, y: m.T * lockT, z: zFlat };
      const gFL_top: Vec3 = { x: -halfX - sideCornerXOff, y: yFR, z: zFR };
      const gU_BL_top: Vec3 = { x: -halfX - sideCornerXOff, y: -w - m.T * lockT, z: zFlat };
      const gBL_top: Vec3 = { x: -halfX - sideCornerXOff, y: -w - m.T * lockT, z: bodyZ1 };
      const gML_top: Vec3 = {
        x: (gFL_top.x + gBL_top.x) * 0.5,
        y: (gFL_top.y + gBL_top.y) * 0.5,
        z: (gFL_top.z + gBL_top.z) * 0.5,
      };

      // 1. FrontLower quad (U_FL_top, FL_top, FR_top, U_FR_top) — extrudes inward -nFrontLower so it never pierces Front
      const nFrontLower = vecNorm(
        vecCross(vecSub(FL_top, U_FL_top), vecSub(FR_top, U_FL_top)),
        { x: 0, y: 1, z: 0 }
      );
      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_FrontLower',
          'base',
          paperCol,
          paperEdge,
          [U_FL_top, FL_top, FR_top, U_FR_top],
          nFrontLower,
          m.T,
          [
            toBagUv(m.x1, yFlatCrease),
            toBagUv(m.x1, m.yBotCrease),
            toBagUv(m.x2, m.yBotCrease),
            toBagUv(m.x2, yFlatCrease),
          ],
          'bag',
          true,
          [0, 1, 2, 3]
        )
      );
      pushPaperLine3D('crease', rootTransform, FL_top, FR_top, nFrontLower, m.T, true);

      // 2. BackLower quad (U_BR_top, BR_top, BL_top, U_BL_top)
      const nBackLower: Vec3 = { x: 0, y: -1, z: 0 };
      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_BackLower',
          'base',
          paperCol,
          paperEdge,
          [U_BR_top, BR_top, BL_top, U_BL_top],
          nBackLower,
          m.T,
          [
            toBagUv(m.x3, yFlatCrease),
            toBagUv(m.x3, m.yBotCrease),
            toBagUv(m.x4, m.yBotCrease),
            toBagUv(m.x4, yFlatCrease),
          ],
          'bag',
          true,
          [0, 1, 2, 3]
        )
      );
      pushPaperLine3D('crease', rootTransform, U_BR_top, BR_top, nBackLower, m.T, true);
      pushPaperLine3D('crease', rootTransform, U_BL_top, BL_top, nBackLower, m.T, true);
      pushPaperLine3D('crease', rootTransform, BR_top, BL_top, nBackLower, m.T, true);

      // 3. RightGussetLower — 4 watertight shared-outer-vertex triangles across 45° V-folds
      const nR1 = vecNorm(vecCross(vecSub(gFR_top, gU_FR_top), vecSub(PR_top, gU_FR_top)), { x: 1, y: 0, z: 0 });
      const nR2 = vecNorm(vecCross(vecSub(gFR_top, PR_top), vecSub(gMR_top, PR_top)), { x: 1, y: 0, z: 0 });
      const nR3 = vecNorm(vecCross(vecSub(gMR_top, PR_top), vecSub(gBR_top, PR_top)), { x: 1, y: 0, z: 0 });
      const nR4 = vecNorm(vecCross(vecSub(PR_top, gU_BR_top), vecSub(gBR_top, gU_BR_top)), { x: 1, y: 0, z: 0 });

      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_RightGussetLowerFront',
          'base',
          paperCol,
          paperEdge,
          [gU_FR_top, gFR_top, PR_top],
          nR1,
          m.T,
          [
            toBagUv(m.x2, yFlatCrease),
            toBagUv(m.x2, m.yBotCrease),
            toBagUv(m.xMidR, yFlatCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        ),
        makePoly3DSlab(
          'BAG_01_RightGussetLowerFront',
          'base',
          paperCol,
          paperEdge,
          [PR_top, gFR_top, gMR_top],
          nR2,
          m.T,
          [
            toBagUv(m.xMidR, yFlatCrease),
            toBagUv(m.x2, m.yBotCrease),
            toBagUv(m.xMidR, m.yBotCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        ),
        makePoly3DSlab(
          'BAG_01_RightGussetLowerBack',
          'base',
          paperCol,
          paperEdge,
          [PR_top, gMR_top, gBR_top],
          nR3,
          m.T,
          [
            toBagUv(m.xMidR, yFlatCrease),
            toBagUv(m.xMidR, m.yBotCrease),
            toBagUv(m.x3, m.yBotCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        ),
        makePoly3DSlab(
          'BAG_01_RightGussetLowerBack',
          'base',
          paperCol,
          paperEdge,
          [gU_BR_top, PR_top, gBR_top],
          nR4,
          m.T,
          [
            toBagUv(m.x3, yFlatCrease),
            toBagUv(m.xMidR, yFlatCrease),
            toBagUv(m.x3, m.yBotCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        )
      );
      pushPaperLine3D('crease', rootTransform, gU_FR_top, gFR_top, nR1, m.T, true);
      pushPaperLine3D('fold', rootTransform, PR_top, gFR_top, nR1, m.T, true);
      pushPaperLine3D('fold', rootTransform, PR_top, gMR_top, nR2, m.T, true);
      pushPaperLine3D('fold', rootTransform, PR_top, gBR_top, nR4, m.T, true);
      pushPaperLine3D('crease', rootTransform, gFR_top, gMR_top, nR2, m.T, true);
      pushPaperLine3D('crease', rootTransform, gMR_top, gBR_top, nR3, m.T, true);

      // 4. LeftGussetLower — 4 exact mirrored watertight triangles across 45° V-folds
      const nL1 = vecNorm(vecCross(vecSub(gBL_top, gU_BL_top), vecSub(PL_top, gU_BL_top)), { x: -1, y: 0, z: 0 });
      const nL2 = vecNorm(vecCross(vecSub(gBL_top, PL_top), vecSub(gML_top, PL_top)), { x: -1, y: 0, z: 0 });
      const nL3 = vecNorm(vecCross(vecSub(gML_top, PL_top), vecSub(gFL_top, PL_top)), { x: -1, y: 0, z: 0 });
      const nL4 = vecNorm(vecCross(vecSub(PL_top, gU_FL_top), vecSub(gFL_top, gU_FL_top)), { x: -1, y: 0, z: 0 });

      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_LeftGussetLowerBack',
          'base',
          paperCol,
          paperEdge,
          [gU_BL_top, gBL_top, PL_top],
          nL1,
          m.T,
          [
            toBagUv(m.x4, yFlatCrease),
            toBagUv(m.x4, m.yBotCrease),
            toBagUv(m.xMidL, yFlatCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        ),
        makePoly3DSlab(
          'BAG_01_LeftGussetLowerBack',
          'base',
          paperCol,
          paperEdge,
          [PL_top, gBL_top, gML_top],
          nL2,
          m.T,
          [
            toBagUv(m.xMidL, yFlatCrease),
            toBagUv(m.x4, m.yBotCrease),
            toBagUv(m.xMidL, m.yBotCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        ),
        makePoly3DSlab(
          'BAG_01_LeftGussetLowerFront',
          'base',
          paperCol,
          paperEdge,
          [PL_top, gML_top, gFL_top],
          nL3,
          m.T,
          [
            toBagUv(m.xMidL, yFlatCrease),
            toBagUv(m.xMidL, m.yBotCrease),
            toBagUv(m.x5, m.yBotCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        ),
        makePoly3DSlab(
          'BAG_01_LeftGussetLowerFront',
          'base',
          paperCol,
          paperEdge,
          [gU_FL_top, PL_top, gFL_top],
          nL4,
          m.T,
          [
            toBagUv(m.x5, yFlatCrease),
            toBagUv(m.xMidL, yFlatCrease),
            toBagUv(m.x5, m.yBotCrease),
          ],
          'bag',
          true,
          [0, 1, 2]
        )
      );
      pushPaperLine3D('crease', rootTransform, gU_FL_top, gFL_top, nL4, m.T, true);
      pushPaperLine3D('fold', rootTransform, PL_top, gBL_top, nL1, m.T, true);
      pushPaperLine3D('fold', rootTransform, PL_top, gML_top, nL2, m.T, true);
      pushPaperLine3D('fold', rootTransform, PL_top, gFL_top, nL4, m.T, true);
      pushPaperLine3D('crease', rootTransform, gBL_top, gML_top, nL2, m.T, true);
      pushPaperLine3D('crease', rootTransform, gML_top, gFL_top, nL3, m.T, true);

      // 5. Bottom Closure Flaps riding flush on the moving (BR_plane -> FR_top) bottom plane
      const brPlaneOrigin: Vec3 = { x: halfX, y: -w - m.T * (1 - pFlat), z: bodyZ1 };
      const vBotVec = vecSub(FR_top, brPlaneOrigin);
      const botSpan = Math.max(1e-4, Math.hypot(vBotVec.y, vBotVec.z));
      const vBotDir: Vec3 = { x: 0, y: vBotVec.y / botSpan, z: vBotVec.z / botSpan };
      const nBot = vecNorm(vecCross({ x: 1, y: 0, z: 0 }, vBotDir), { x: 0, y: 0, z: 1 });
      const botPt = (x: number, s: number, yOff: number): Vec3 => ({
        x,
        y: brPlaneOrigin.y + s * vBotDir.y + yOff * nBot.y,
        z: brPlaneOrigin.z + s * vBotDir.z + yOff * nBot.z,
      });

      const backBotOff = m.T * pFlat;
      const backBotBL = botPt(-halfX + m.T * (1 - pFlat), 0, backBotOff);
      const backBotBR = botPt(halfX - m.T * (1 - pFlat), 0, backBotOff);
      const backBotTipR = botPt(halfX - m.T * (1 - pFlat), m.botFlapH, backBotOff);
      const backBotTipL = botPt(-halfX + m.T * (1 - pFlat), m.botFlapH, backBotOff);
      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_BackBottom',
          'base',
          paperCol,
          paperEdge,
          [backBotBL, backBotBR, backBotTipR, backBotTipL],
          nBot,
          m.T,
          [
            toBagUv(m.x4, m.yBotCrease),
            toBagUv(m.x3, m.yBotCrease),
            toBagUv(m.x3, m.yBotEdge),
            toBagUv(m.x4, m.yBotEdge),
          ],
          'bag',
          false
        )
      );
      pushPaperLine3D('fold', rootTransform, backBotBL, botPt(-halfX + wingDx, m.botFlapH, backBotOff), nBot, m.T, false);
      pushPaperLine3D('fold', rootTransform, backBotBR, botPt(halfX - wingDx, m.botFlapH, backBotOff), nBot, m.T, false);
      pushPaperLine3D('fold', rootTransform, botPt(-halfX + m.T * (1 - pFlat), g, backBotOff), botPt(halfX - m.T * (1 - pFlat), g, backBotOff), nBot, m.T, false);

      const frontBotOff = m.T * (1 + pFlat);
      const frontBotFL = botPt(-halfX, botSpan, frontBotOff);
      const frontBotTipL = botPt(-halfX, botSpan - m.botFlapH, frontBotOff);
      const frontBotTipR = botPt(halfX, botSpan - m.botFlapH, frontBotOff);
      const frontBotFR = botPt(halfX, botSpan, frontBotOff);
      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_FrontBottom',
          'base',
          paperCol,
          paperEdge,
          [frontBotFL, frontBotTipL, frontBotTipR, frontBotFR],
          nBot,
          m.T,
          [
            toBagUv(m.x1, m.yBotCrease),
            toBagUv(m.x1, m.yBotEdge),
            toBagUv(m.x2, m.yBotEdge),
            toBagUv(m.x2, m.yBotCrease),
          ],
          'bag',
          false
        )
      );
      pushPaperLine3D('fold', rootTransform, frontBotFL, botPt(-halfX + wingDx, botSpan - m.botFlapH, frontBotOff), nBot, m.T, false);
      pushPaperLine3D('fold', rootTransform, frontBotFR, botPt(halfX - wingDx, botSpan - m.botFlapH, frontBotOff), nBot, m.T, false);
      pushPaperLine3D('fold', rootTransform, botPt(-halfX, botSpan - g, frontBotOff), botPt(halfX, botSpan - g, frontBotOff), nBot, m.T, false);

      // Side bottom tucks transition smoothly from [-T, 0] (open floor) to [0, +T] (between folded gussets & BackBottom)
      const tuckYOff = -m.T * (1 - pFlat);
      const tuckS0 = m.T * pFlat;
      const tuckS1 = Math.max(tuckS0 + 1, botSpan - m.T * pFlat);
      const rTuckX0 = halfX - g;
      const rTuckX1 = halfX - 1.2 * m.T * pFlat;
      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_RightBottomTuck',
          'flap',
          flapCol,
          '#B45309',
          [
            botPt(rTuckX0, tuckS0, tuckYOff),
            botPt(rTuckX1, tuckS0, tuckYOff),
            botPt(rTuckX1, tuckS1, tuckYOff),
            botPt(rTuckX0, tuckS1, tuckYOff),
          ],
          nBot,
          m.T,
          [
            toBagUv(m.x3, m.yBotCrease + g),
            toBagUv(m.x3, m.yBotCrease),
            toBagUv(m.x2, m.yBotCrease),
            toBagUv(m.x2, m.yBotCrease + g),
          ],
          'bag',
          false
        )
      );

      const lTuckX0 = -halfX + 1.2 * m.T * pFlat;
      const lTuckX1 = -halfX + g;
      allSlabs.push(
        makePoly3DSlab(
          'BAG_01_LeftBottomTuck',
          'flap',
          flapCol,
          '#B45309',
          [
            botPt(lTuckX0, tuckS0, tuckYOff),
            botPt(lTuckX1, tuckS0, tuckYOff),
            botPt(lTuckX1, tuckS1, tuckYOff),
            botPt(lTuckX0, tuckS1, tuckYOff),
          ],
          nBot,
          m.T,
          [
            toBagUv(m.x4, m.yBotCrease),
            toBagUv(m.x4, m.yBotCrease + g),
            toBagUv(m.x5, m.yBotCrease + g),
            toBagUv(m.x5, m.yBotCrease),
          ],
          'bag',
          false
        )
      );
    }

    // 6. Twisted Cord Handles (Front & Back) — thread cleanly after cuff, stay attached & lay flat during Flat-Pack, lift when upright
    if (pThread > 0.02) {
      const archH = Math.max(72, Math.min(138, m.pFront * 0.36));
      const cordR = Math.max(1.8, Math.min(m.holeR * 0.72, 3.2));
      const threadLiftZ = -(1 - pThread) * 38;
      const yInner = -m.T - 1.8;
      const yOuter = m.T + 2.2;
      const archOutOffset = 2.0 + pHandleLift * 3.5;

      const buildArchCurve = (centerX: number, panelMat: Mat4): CordHandleSpec => {
        const lx = centerX - frontHoleX;
        const rx = centerX + frontHoleX;
        const zHole = frontHoleZ + threadLiftZ;
        const zRim = bodyZ0 + threadLiftZ;

        const ptsLocal: Vec3[] = [
          { x: lx, y: yInner, z: zHole + 5 },
          { x: lx, y: yOuter, z: zHole },
          { x: lx, y: yOuter + archOutOffset * 0.65, z: zRim - archH * 0.28 },
          { x: centerX - frontHoleX * 0.72, y: yOuter + archOutOffset * 0.9, z: zRim - archH * 0.78 },
          { x: centerX, y: yOuter + archOutOffset, z: zRim - archH },
          { x: centerX + frontHoleX * 0.72, y: yOuter + archOutOffset * 0.9, z: zRim - archH * 0.78 },
          { x: rx, y: yOuter + archOutOffset * 0.65, z: zRim - archH * 0.28 },
          { x: rx, y: yOuter, z: zHole },
          { x: rx, y: yInner, z: zHole + 5 },
        ];

        const holeGrommets =
          pThread > 0.75
            ? [
                {
                  pos: transformPoint(panelMat, { x: lx, y: m.T + 0.12, z: frontHoleZ }),
                  normal: transformNormal(panelMat, { x: 0, y: 1, z: 0 }),
                  radius: m.holeR + 1.1,
                },
                {
                  pos: transformPoint(panelMat, { x: rx, y: m.T + 0.12, z: frontHoleZ }),
                  normal: transformNormal(panelMat, { x: 0, y: 1, z: 0 }),
                  radius: m.holeR + 1.1,
                },
              ]
            : undefined;

        return {
          points: ptsLocal.map((p) => transformPoint(panelMat, p)),
          radius: cordR,
          color: m.handleColor,
          grommets: holeGrommets,
        };
      };

      cordHandles.push(buildArchCurve(0, rootTransform));
      cordHandles.push(buildArchCurve(m.pFront / 2, backMat));
    }

    // Compartment sits flat beside blank until bag pops upright, then glides into bottom floor
    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 36);
    const compPos = stagedPickPlace(
      simProgress,
      68,
      74,
      82,
      88,
      { x: compPadX, y: 0, z: 0 },
      { x: 0, y: m.T * 2 + 0.5, z: 0 },
      m.bodyH + 40
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.68, m.bodyH + 140, 320),
      wallFoldRad: pRight * (Math.PI / 2) * (1 - pFlat) + alpha,
      flapFoldRad: pGlue * (Math.PI / 2),
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
      cordHandles,
    };
  }

  if (params.style === 'reft') {
    const m = computeReftMetrics(params);
    // Stage 1 (0..14%): Front & Back walls stand up 90 deg
    const pFB = easeInOut(simProgress / 14);
    // Stage 2 (15..27%): All 4 wall dust flaps fold 90 deg inward cleanly after walls are up
    const pDust = easeInOut((simProgress - 15) / 12);
    // Stage 3 (28..52%): Left/Right roll-end wings lift, bridge over dust flaps, and click 4 tabs into base slots
    const pSideOuter = easeInOut((simProgress - 28) / 8);
    const pSideBridge = easeInOut((simProgress - 36) / 8);
    const pSideInner = easeInOut((simProgress - 44) / 8);
    // Stage 4 (52..63%): Compartment seats cleanly behind Front Lock pocket
    // Stage 5 (64..73%): Cherry Locks / Front Locking Tabs fold 90 deg inward FIRST while lid is open
    const pFrontLock = easeInOut((simProgress - 64) / 9);
    // Stage 6 (73..82%): Lid Side Dust Flaps fold 90 deg inward AFTER locks are folded
    const pEar = easeInOut((simProgress - 73) / 9);
    // Stage 7 (82..91%): Top Lid closes 90 deg down over walls, sliding Lid Dust Flaps inside rolled side walls
    const pLid = easeInOut((simProgress - 82) / 9);
    // Stage 8 (91..100%): Front Tuck Panel folds 90 deg down OVER Front Wall exterior, seating locks into slots
    const pFrontFlap = easeInOut((simProgress - 91) / 9);

    const fbRad = pFB * (Math.PI / 2);
    const dustRad = pDust * (Math.PI / 2);
    const sideOuterRad = pSideOuter * (Math.PI / 2);
    const sideBridgeRad = pSideBridge * (Math.PI / 2);
    const sideInnerRad = pSideInner * (Math.PI / 2);
    const earRad = pEar * (Math.PI / 2);
    const lidRad = pLid * (Math.PI / 2);
    const frontFlapRad = pFrontFlap * (Math.PI / 2);
    const frontLockRad = pFrontLock * (Math.PI / 2);

    const boardCol = '#F1F5F9';
    const boardEdge = '#475569';
    const lidCol = '#DBEAFE';
    const lidEdge = '#1D4ED8';
    const innerCol = '#E2E8F0';

    const toReftUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm + m.totalH / 2) / m.totalH,
    ];
    const makeReftUv = (
      u0: number,
      u1: number,
      v0: number,
      v1: number
    ): Partial<Record<0, FaceUvSpec>> => ({
      0: {
        target: 'carton',
        corners: [
          toReftUv(u0, v0),
          toReftUv(u1, v0),
          toReftUv(u1, v1),
          toReftUv(u0, v1),
        ],
      },
    });

    // Helper: sample clockwise XZ polygon with circular corner fillets for curved 3D flaps
    const sampleXZFillet = (
      pts: Array<[number, number]>,
      radii: number[],
      arcSteps = 6
    ): Array<[number, number]> => {
      const n = pts.length;
      const out: Array<[number, number]> = [];
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const r = radii[i] ?? 0;
        if (r <= 0.05) {
          out.push(p);
          continue;
        }
        const prev = pts[(i - 1 + n) % n];
        const next = pts[(i + 1) % n];
        const v1x = prev[0] - p[0];
        const v1y = prev[1] - p[1];
        const v2x = next[0] - p[0];
        const v2y = next[1] - p[1];
        const l1 = Math.hypot(v1x, v1y);
        const l2 = Math.hypot(v2x, v2y);
        if (l1 < 1e-4 || l2 < 1e-4) {
          out.push(p);
          continue;
        }
        const u1x = v1x / l1;
        const u1y = v1y / l1;
        const u2x = v2x / l2;
        const u2y = v2y / l2;
        const theta = Math.acos(Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y)));
        if (theta < 0.02 || theta > Math.PI - 0.02) {
          out.push(p);
          continue;
        }
        const halfTan = Math.tan(theta / 2);
        const d = Math.min(0.45 * Math.min(l1, l2), r / halfTan);
        const rEff = d * halfTan;
        const t1x = p[0] + u1x * d;
        const t1y = p[1] + u1y * d;
        const t2x = p[0] + u2x * d;
        const t2y = p[1] + u2y * d;
        const bx = u1x + u2x;
        const by = u1y + u2y;
        const bLen = Math.hypot(bx, by) || 1;
        const distC = rEff / Math.sin(theta / 2);
        const fcx = p[0] + (bx / bLen) * distC;
        const fcy = p[1] + (by / bLen) * distC;
        const a1 = Math.atan2(t1y - fcy, t1x - fcx);
        let diff = Math.atan2(t2y - fcy, t2x - fcx) - a1;
        while (diff <= -Math.PI) diff += 2 * Math.PI;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        for (let s = 0; s <= arcSteps; s++) {
          const ang = a1 + (diff * s) / arcSteps;
          out.push([fcx + Math.cos(ang) * rEff, fcy + Math.sin(ang) * rEff]);
        }
      }
      return out;
    };

    const makeCwPolySlab = (opts: {
      ptsXZ: Array<[number, number]>;
      m: Mat4;
      color: string;
      edgeColor: string;
      partGroup: SlabSpec['partGroup'];
      objectName: string;
      uvTop?: Array<[number, number]>;
      wrapTarget?: WrapTargetId;
    }): SlabSpec => {
      const topPts = opts.ptsXZ.map(([x, z]) => ({ x, y: 0, z }));
      const botPts = opts.ptsXZ.map(([x, z]) => ({ x, y: m.T, z }));
      let x0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let z1 = -Infinity;
      for (const [x, z] of opts.ptsXZ) {
        if (x < x0) x0 = x;
        if (z < z0) z0 = z;
        if (x > x1) x1 = x;
        if (z > z1) z1 = z;
      }
      return {
        x0,
        x1,
        y0: 0,
        y1: m.T,
        z0,
        z1,
        m: opts.m,
        color: opts.color,
        edgeColor: opts.edgeColor,
        partGroup: opts.partGroup,
        objectName: opts.objectName,
        poly3D: {
          bot: botPts,
          top: topPts,
          uvTop: opts.uvTop,
          wrapTarget: opts.wrapTarget,
        },
      };
    };

    // 1. Base Panel with 4 aligned Lock Slots
    allSlabs.push({
      x0: -m.baseHalfW,
      x1: m.baseHalfW,
      y0: 0,
      y1: m.T,
      z0: -m.baseHalfD,
      z1: m.baseHalfD,
      m: matIdentity(),
      color: boardCol,
      edgeColor: boardEdge,
      partGroup: 'base',
      objectName: 'REFT_01_Base',
      uvFaces: makeReftUv(m.xBaseLeft, m.xBaseRight, m.yBaseTop, m.yBaseBot),
      rectHoles: [
        {
          x: -m.baseHalfW + m.slotOffsetFromEdge + m.slotW / 2,
          z: (m.slot1Z0 + m.slot1Z1) / 2,
          w: m.slotW,
          d: m.slotLen,
        },
        {
          x: -m.baseHalfW + m.slotOffsetFromEdge + m.slotW / 2,
          z: (m.slot2Z0 + m.slot2Z1) / 2,
          w: m.slotW,
          d: m.slotLen,
        },
        {
          x: m.baseHalfW - m.slotOffsetFromEdge - m.slotW / 2,
          z: (m.slot1Z0 + m.slot1Z1) / 2,
          w: m.slotW,
          d: m.slotLen,
        },
        {
          x: m.baseHalfW - m.slotOffsetFromEdge - m.slotW / 2,
          z: (m.slot2Z0 + m.slot2Z1) / 2,
          w: m.slotW,
          d: m.slotLen,
        },
      ],
    });

    // 2. Front Wall (+Z) with 2 Front Lock Slots (vertical corner slots for Cherry Locks or horizontal lower slots for Tabs) & Inward-Folding Front Dust Flaps
    const isCherry = m.lockType === 'cherry';
    const frontMat = matMul(matTranslate(0, 0, m.baseHalfD), matRotX(-fbRad));
    const frontWallSlab: SlabSpec = {
      x0: -m.baseHalfW,
      x1: m.baseHalfW,
      y0: 0,
      y1: m.T,
      z0: m.T * pFB,
      z1: m.wallH,
      m: frontMat,
      color: boardCol,
      edgeColor: boardEdge,
      partGroup: 'base',
      objectName: 'REFT_01_FrontWall',
      uvFaces: makeReftUv(m.xBaseLeft, m.xBaseRight, m.yBaseBot, m.yFrontEnd),
      rectHoles: isCherry
        ? [
            {
              x: -m.cherryHingeX + m.T / 2,
              z: m.cherrySlotCenterZ,
              w: m.cherrySlotW,
              d: m.cherrySlotH,
            },
            {
              x: m.cherryHingeX - m.T / 2,
              z: m.cherrySlotCenterZ,
              w: m.cherrySlotW,
              d: m.cherrySlotH,
            },
          ]
        : [
            {
              x: -m.frontSlotCenterX,
              z: m.frontSlotDistFromBottom + m.T / 2,
              w: m.frontSlotW,
              d: m.frontSlotH,
            },
            {
              x: m.frontSlotCenterX,
              z: m.frontSlotDistFromBottom + m.T / 2,
              w: m.frontSlotW,
              d: m.frontSlotH,
            },
          ],
    };
    const activeWindowPanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (params.windowEnabled && activeWindowPanel === 'front') {
      attachWindowCutoutToSlab(frontWallSlab, params, m.baseW, m.wallH, {
        cx: 0,
        cz: m.wallH / 2,
        invertZ: false,
      });
    }
    allSlabs.push(frontWallSlab);
    allHinges.push({
      a: { x: -m.baseHalfW, y: m.T, z: m.baseHalfD },
      b: { x: m.baseHalfW, y: m.T, z: m.baseHalfD },
      m: matIdentity(),
      color: '#2563EB',
    });

    const pDustLift = easeInOut(Math.min(1, pDust / 0.35));
    const pDustSlide = easeInOut((pDust - 0.38) / 0.62);
    const dustShiftY = (m.T + zSep) * pDustLift;
    const dustShiftX =
      -m.T * Math.sin(dustRad) * (1 - pDustSlide) + (m.T + zSep) * pDustSlide;
    const dustBotTrim = Math.max(m.dustInsetTop, m.T * pFB + 0.15);

    const frontDustLMat = matMul(
      frontMat,
      matMul(
        matTranslate(-m.baseHalfW + dustShiftX, dustShiftY, 0),
        matRotZ(-dustRad)
      )
    );
    allSlabs.push({
      x0: -m.dustW,
      x1: 0,
      y0: 0,
      y1: m.T,
      z0: dustBotTrim,
      z1: m.wallH - (m.T + 0.15) * pDust,
      m: frontDustLMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'REFT_01_DustFlaps',
      uvFaces: makeReftUv(m.xBaseLeft - m.dustW, m.xBaseLeft, m.yBaseBot + m.dustInsetTop, m.yFrontEnd),
    });
    const frontDustRMat = matMul(
      frontMat,
      matMul(
        matTranslate(m.baseHalfW - dustShiftX, dustShiftY, 0),
        matRotZ(dustRad)
      )
    );
    allSlabs.push({
      x0: 0,
      x1: m.dustW,
      y0: 0,
      y1: m.T,
      z0: dustBotTrim,
      z1: m.wallH - (m.T + 0.15) * pDust,
      m: frontDustRMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'REFT_01_DustFlaps',
      uvFaces: makeReftUv(m.xBaseRight, m.xBaseRight + m.dustW, m.yBaseBot + m.dustInsetTop, m.yFrontEnd),
    });

    // 3. Back Wall (-Z) & Inward-Folding Back Dust Flaps
    const backMat = matMul(matTranslate(0, 0, -m.baseHalfD), matRotX(fbRad));
    allSlabs.push({
      x0: -m.baseHalfW,
      x1: m.baseHalfW,
      y0: 0,
      y1: m.T,
      z0: -m.wallH,
      z1: -m.T * pFB,
      m: backMat,
      color: boardCol,
      edgeColor: boardEdge,
      partGroup: 'base',
      objectName: 'REFT_01_BackWall',
      uvFaces: makeReftUv(m.xBaseLeft, m.xBaseRight, m.yBackEnd, m.yBaseTop),
    });
    allHinges.push({
      a: { x: -m.baseHalfW, y: m.T, z: -m.baseHalfD },
      b: { x: m.baseHalfW, y: m.T, z: -m.baseHalfD },
      m: matIdentity(),
      color: '#2563EB',
    });

    const backDustLMat = matMul(
      backMat,
      matMul(
        matTranslate(-m.baseHalfW + dustShiftX, dustShiftY, 0),
        matRotZ(-dustRad)
      )
    );
    allSlabs.push({
      x0: -m.dustW,
      x1: 0,
      y0: 0,
      y1: m.T,
      z0: -m.wallH + (m.T + 0.15) * pDust,
      z1: -dustBotTrim,
      m: backDustLMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'REFT_01_DustFlaps',
      uvFaces: makeReftUv(m.xBaseLeft - m.dustW, m.xBaseLeft, m.yBackEnd + m.dustInsetTop, m.yBaseTop - m.dustInsetTop),
    });
    const backDustRMat = matMul(
      backMat,
      matMul(
        matTranslate(m.baseHalfW - dustShiftX, dustShiftY, 0),
        matRotZ(dustRad)
      )
    );
    allSlabs.push({
      x0: 0,
      x1: m.dustW,
      y0: 0,
      y1: m.T,
      z0: -m.wallH + (m.T + 0.15) * pDust,
      z1: -dustBotTrim,
      m: backDustRMat,
      color: flapCol,
      edgeColor: '#B45309',
      partGroup: 'flap',
      objectName: 'REFT_01_DustFlaps',
      uvFaces: makeReftUv(m.xBaseRight, m.xBaseRight + m.dustW, m.yBackEnd + m.dustInsetTop, m.yBaseTop - m.dustInsetTop),
    });

    // 4. Left & Right Roll-End Side Wings (trap & lock the 4 folded Dust Flaps inside double walls via 4 Base Slots)
    const wingZ0 = -m.baseHalfD + m.wallTrimZ;
    const wingZ1 = m.baseHalfD - m.wallTrimZ;
    const innerWingZ0 = -m.baseHalfD + m.innerWingTrimZ;
    const innerWingZ1 = m.baseHalfD - m.innerWingTrimZ;
    const tabTrim = 0.6;
    const tabSeatRetract = easeInOut((pSideInner - 0.85) / 0.15);
    const activeTabDepth =
      m.tabDepth - Math.max(0, m.tabDepth - Math.max(0.2, m.T - 0.12)) * tabSeatRetract;

    const buildRollWing = (side: -1 | 1) => {
      const outerHingeX = side * m.baseHalfW;
      const outerMat = matMul(matTranslate(outerHingeX, 0, 0), matRotZ(side * sideOuterRad));
      allSlabs.push({
        x0: side < 0 ? -m.wallH + (m.T + 0.14) * pSideBridge : m.T * pSideOuter,
        x1: side < 0 ? -m.T * pSideOuter : m.wallH - (m.T + 0.14) * pSideBridge,
        y0: 0,
        y1: m.T,
        z0: wingZ0,
        z1: wingZ1,
        m: outerMat,
        color: boardCol,
        edgeColor: boardEdge,
        partGroup: 'base',
        objectName: side < 0 ? 'REFT_01_LeftWing' : 'REFT_01_RightWing',
        uvFaces:
          side < 0
            ? makeReftUv(m.xLRoll1, m.xBaseLeft, m.yBaseTop + m.wallTrimZ, m.yBaseBot - m.wallTrimZ)
            : makeReftUv(m.xBaseRight, m.xRRoll1, m.yBaseTop + m.wallTrimZ, m.yBaseBot - m.wallTrimZ),
      });
      allHinges.push({
        a: { x: outerHingeX, y: m.T, z: wingZ0 },
        b: { x: outerHingeX, y: m.T, z: wingZ1 },
        m: matIdentity(),
        color: '#2563EB',
      });

      const bridgeHingeX = side * m.wallH;
      const bridgeMat = matMul(
        outerMat,
        matMul(
          matTranslate(bridgeHingeX - side * 0.06 * pLid, 0.06 * pSideBridge, 0),
          matRotZ(side * sideBridgeRad)
        )
      );
      const bridgePtsXZ: Array<[number, number]> =
        side < 0
          ? [
              [-m.rollBridge, innerWingZ0],
              [0, wingZ0],
              [0, wingZ1],
              [-m.rollBridge, innerWingZ1],
            ]
          : [
              [0, wingZ0],
              [m.rollBridge, innerWingZ0],
              [m.rollBridge, innerWingZ1],
              [0, wingZ1],
            ];
      allSlabs.push(
        makeCwPolySlab({
          ptsXZ: bridgePtsXZ,
          m: bridgeMat,
          color: innerCol,
          edgeColor: boardEdge,
          partGroup: 'base',
          objectName: side < 0 ? 'REFT_01_LeftWing' : 'REFT_01_RightWing',
        })
      );

      const innerHingeX = side * m.rollBridge;
      const innerMat = matMul(
        bridgeMat,
        matMul(matTranslate(innerHingeX, 0, 0), matRotZ(side * sideInnerRad))
      );
      allSlabs.push({
        x0: side < 0 ? -m.innerSideH : (m.T + 0.06) * pSideInner,
        x1: side < 0 ? -(m.T + 0.06) * pSideInner : m.innerSideH,
        y0: 0,
        y1: m.T,
        z0: innerWingZ0,
        z1: innerWingZ1,
        m: innerMat,
        color: innerCol,
        edgeColor: boardEdge,
        partGroup: 'base',
        objectName: side < 0 ? 'REFT_01_LeftWing' : 'REFT_01_RightWing',
      });

      // 2 Locking Tabs aligned 1:1 with the 2 Base Slots on each side
      for (const [sz0, sz1] of [
        [m.slot1Z0 + tabTrim, m.slot1Z1 - tabTrim],
        [m.slot2Z0 + tabTrim, m.slot2Z1 - tabTrim],
      ]) {
        allSlabs.push({
          x0: side < 0 ? -m.innerSideH - activeTabDepth : m.innerSideH,
          x1: side < 0 ? -m.innerSideH : m.innerSideH + activeTabDepth,
          y0: 0,
          y1: m.T,
          z0: sz0,
          z1: sz1,
          m: innerMat,
          color: flapCol,
          edgeColor: '#B45309',
          partGroup: 'flap',
          objectName: 'REFT_01_LockTabs',
        });
      }
    };
    buildRollWing(-1);
    buildRollWing(1);

    // 5. Top Lid (spans over Front Wall: lidDepth = baseD + T), Lid Side Dust Flaps, Front Tuck Panel & 2 Front Locking Tabs
    const lidMat = matMul(
      backMat,
      matMul(matTranslate(0, 0, -m.wallH - m.T * pLid), matRotX(lidRad))
    );
    const lidSlab: SlabSpec = {
      x0: -m.baseHalfW,
      x1: m.baseHalfW,
      y0: 0,
      y1: m.T,
      z0: -m.lidDepth,
      z1: 0,
      m: lidMat,
      color: lidCol,
      edgeColor: lidEdge,
      partGroup: 'lid',
      objectName: 'REFT_01_TopLid',
      uvFaces: makeReftUv(m.xBaseLeft, m.xBaseRight, m.yLidEnd, m.yBackEnd),
    };
    if (params.windowEnabled && activeWindowPanel === 'top') {
      attachWindowCutoutToSlab(lidSlab, params, m.baseW, m.lidDepth, {
        cx: 0,
        cz: -m.lidDepth / 2,
        invertZ: false,
      });
    }
    allSlabs.push(lidSlab);
    allHinges.push({
      a: { x: -m.baseHalfW, y: 0, z: -m.wallH },
      b: { x: m.baseHalfW, y: 0, z: -m.wallH },
      m: backMat,
      color: '#2563EB',
    });

    // Lid Side Dust Flaps: fold 90 deg inward AFTER Cherry/Front Locks fold, then slide inside rolled side walls when lid closes
    const earFrontClear = 2 * m.T + 0.5;
    const earBackClear = m.T + 0.5;
    const earTopCornerR = Math.min(4.5, m.earW * 0.28);
    const earBotCornerR = Math.min(12, m.earW * 0.6, m.lidDepth * 0.14);
    const pEarLift = easeInOut(Math.min(1, pEar / 0.35));
    const pEarSlide = easeInOut((pEar - 0.38) / 0.62);
    const earShiftY = (m.T + zSep) * pEarLift;
    const earShiftX =
      -m.T * Math.sin(earRad) * (1 - pEarSlide) + (m.rollBridge + 0.35) * pEarSlide;

    const leftEarPolyXZ = sampleXZFillet(
      [
        [0, -earBackClear],
        [-m.earW, -earBackClear - m.earShoulder],
        [-m.earW, -m.lidDepth + earFrontClear + m.earTopDrop],
        [0, -m.lidDepth + earFrontClear],
      ],
      [0, earBotCornerR, earTopCornerR, 0],
      6
    );
    const leftEarMat = matMul(
      lidMat,
      matMul(
        matTranslate(-m.baseHalfW + earShiftX, earShiftY, 0),
        matRotZ(-earRad)
      )
    );
    allSlabs.push(
      makeCwPolySlab({
        ptsXZ: leftEarPolyXZ,
        m: leftEarMat,
        color: flapCol,
        edgeColor: lidEdge,
        partGroup: 'lid',
        objectName: 'REFT_01_LidDustFlaps',
        uvTop: leftEarPolyXZ.map(([x, z]) => toReftUv(m.xBaseLeft + x, m.yBackEnd + z)),
        wrapTarget: 'carton',
      })
    );

    const rightEarPolyXZ = sampleXZFillet(
      [
        [0, -m.lidDepth + earFrontClear],
        [m.earW, -m.lidDepth + earFrontClear + m.earTopDrop],
        [m.earW, -earBackClear - m.earShoulder],
        [0, -earBackClear],
      ],
      [0, earTopCornerR, earBotCornerR, 0],
      6
    );
    const rightEarMat = matMul(
      lidMat,
      matMul(
        matTranslate(m.baseHalfW - earShiftX, earShiftY, 0),
        matRotZ(earRad)
      )
    );
    allSlabs.push(
      makeCwPolySlab({
        ptsXZ: rightEarPolyXZ,
        m: rightEarMat,
        color: flapCol,
        edgeColor: lidEdge,
        partGroup: 'lid',
        objectName: 'REFT_01_LidDustFlaps',
        uvTop: rightEarPolyXZ.map(([x, z]) => toReftUv(m.xBaseRight + x, m.yBackEnd + z)),
        wrapTarget: 'carton',
      })
    );

    // Front Tuck Panel: folds 90 deg down OVER the Front Wall exterior (World Z in [baseHalfD, baseHalfD + T])
    const flapL = isCherry ? -m.cherryHingeX : -m.baseHalfW + m.frontFlapInset;
    const flapR = isCherry ? m.cherryHingeX : m.baseHalfW - m.frontFlapInset;
    const frontFlapMat = matMul(
      lidMat,
      matMul(matTranslate(0, 0, -m.lidDepth), matRotX(frontFlapRad))
    );
    const frontFlapSlab: SlabSpec = {
      x0: flapL,
      x1: flapR,
      y0: 0,
      y1: m.T,
      z0: -m.frontFlapH,
      z1: -m.T * easeInOut(Math.min(1, pFrontFlap / 0.35)),
      m: frontFlapMat,
      color: lidCol,
      edgeColor: lidEdge,
      partGroup: 'lid',
      objectName: 'REFT_01_FrontFlap',
      uvFaces: makeReftUv(flapL, flapR, m.yFrontFlapEnd, m.yLidEnd),
    };
    if (params.windowEnabled && activeWindowPanel === 'front') {
      attachWindowCutoutToSlab(frontFlapSlab, params, m.baseW, m.wallH, {
        cx: 0,
        cz: -(m.wallH / 2 + m.T),
        invertZ: false,
      });
    }
    allSlabs.push(frontFlapSlab);
    allHinges.push({
      a: { x: flapL, y: 0, z: -m.lidDepth },
      b: { x: flapR, y: 0, z: -m.lidDepth },
      m: lidMat,
      color: '#2563EB',
    });

    // 2 Cherry Lock Side Wings OR 2 Front Locking Tabs: fold 90 deg inward cleanly BEFORE Lid Dust Flaps
    const pLockLift = easeInOut(Math.min(1, pFrontLock / 0.35));
    const pLockSlide = easeInOut((pFrontLock - 0.38) / 0.62);
    const lockShiftY = (m.T + zSep) * pLockLift;
    const lockOutwardClear = -m.T * Math.sin(frontLockRad) * (1 - pLockSlide);
    if (isCherry) {
      const cherryShR = computeCherryWingShoulderR(m);
      const cherryArcH = Math.max(2, m.frontFlapH - m.cherryTopClear - cherryShR);

      const leftCherryPolyXZ: Array<[number, number]> = [
        [0, -m.cherryTopClear],
        [-m.cherryLockW + cherryShR, -m.cherryTopClear],
      ];
      for (let i = 1; i <= 8; i++) {
        const ang = Math.PI / 2 + (Math.PI / 2) * (i / 8);
        leftCherryPolyXZ.push([
          -m.cherryLockW + cherryShR + cherryShR * Math.cos(ang),
          -m.cherryTopClear - cherryShR + cherryShR * Math.sin(ang),
        ]);
      }
      for (let i = 1; i <= 14; i++) {
        const t = (Math.PI / 2) * (i / 14);
        leftCherryPolyXZ.push([
          -m.cherryLockW * Math.cos(t),
          -m.cherryTopClear - cherryShR - cherryArcH * Math.sin(t),
        ]);
      }
      const leftCherryMat = matMul(
        frontFlapMat,
        matMul(
          matTranslate(-m.cherryHingeX + lockOutwardClear, lockShiftY, 0),
          matRotZ(-frontLockRad)
        )
      );
      allSlabs.push(
        makeCwPolySlab({
          ptsXZ: leftCherryPolyXZ,
          m: leftCherryMat,
          color: flapCol,
          edgeColor: lidEdge,
          partGroup: 'flap',
          objectName: 'REFT_01_CherryLocks',
          uvTop: leftCherryPolyXZ.map(([x, z]) => toReftUv(-m.cherryHingeX + x, m.yLidEnd + z)),
          wrapTarget: 'carton',
        })
      );
      allHinges.push({
        a: { x: -m.cherryHingeX, y: m.T, z: -m.frontFlapH },
        b: { x: -m.cherryHingeX, y: m.T, z: -m.cherryTopClear },
        m: frontFlapMat,
        color: '#2563EB',
      });

      const rightCherryPolyXZ: Array<[number, number]> = [[0, -m.frontFlapH]];
      for (let i = 1; i <= 14; i++) {
        const t = (Math.PI / 2) * (1 - i / 14);
        rightCherryPolyXZ.push([
          m.cherryLockW * Math.cos(t),
          -m.cherryTopClear - cherryShR - cherryArcH * Math.sin(t),
        ]);
      }
      for (let i = 1; i <= 8; i++) {
        const ang = (Math.PI / 2) * (i / 8);
        rightCherryPolyXZ.push([
          m.cherryLockW - cherryShR + cherryShR * Math.cos(ang),
          -m.cherryTopClear - cherryShR + cherryShR * Math.sin(ang),
        ]);
      }
      rightCherryPolyXZ.push([0, -m.cherryTopClear]);
      const rightCherryMat = matMul(
        frontFlapMat,
        matMul(
          matTranslate(m.cherryHingeX - lockOutwardClear, lockShiftY, 0),
          matRotZ(frontLockRad)
        )
      );
      allSlabs.push(
        makeCwPolySlab({
          ptsXZ: rightCherryPolyXZ,
          m: rightCherryMat,
          color: flapCol,
          edgeColor: lidEdge,
          partGroup: 'flap',
          objectName: 'REFT_01_CherryLocks',
          uvTop: rightCherryPolyXZ.map(([x, z]) => toReftUv(m.cherryHingeX + x, m.yLidEnd + z)),
          wrapTarget: 'carton',
        })
      );
      allHinges.push({
        a: { x: m.cherryHingeX, y: m.T, z: -m.frontFlapH },
        b: { x: m.cherryHingeX, y: m.T, z: -m.cherryTopClear },
        m: frontFlapMat,
        color: '#2563EB',
      });
    } else {
      const frontLockMat = matMul(
        frontFlapMat,
        matMul(
          matTranslate(0, lockShiftY, -m.frontFlapH + lockOutwardClear),
          matRotX(frontLockRad)
        )
      );
      const tabTipR = Math.min(3.5, m.frontLockTabDepth * 0.55, m.frontLockTabW * 0.2);
      for (const slotCenterX of [-m.frontSlotCenterX, m.frontSlotCenterX]) {
        const tabL = slotCenterX - m.frontLockTabW / 2;
        const tabR = slotCenterX + m.frontLockTabW / 2;
        const tabPolyXZ = sampleXZFillet(
          [
            [tabL, 0],
            [tabL + 0.8, -m.frontLockTabDepth],
            [tabR - 0.8, -m.frontLockTabDepth],
            [tabR, 0],
          ],
          [0, tabTipR, tabTipR, 0],
          5
        );
        allSlabs.push(
          makeCwPolySlab({
            ptsXZ: tabPolyXZ,
            m: frontLockMat,
            color: flapCol,
            edgeColor: lidEdge,
            partGroup: 'flap',
            objectName: 'REFT_01_FrontLockTabs',
            uvTop: tabPolyXZ.map(([x, z]) => toReftUv(x, m.yFrontFlapEnd + z)),
            wrapTarget: 'carton',
          })
        );
        allHinges.push({
          a: { x: tabL, y: m.T, z: -m.frontFlapH },
          b: { x: tabR, y: m.T, z: -m.frontFlapH },
          m: frontFlapMat,
          color: '#2563EB',
        });
      }
    }

    // Compartment seats cleanly behind Front Lock pocket (52..63%)
    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 32);
    const compPos = stagedPickPlace(
      simProgress,
      52,
      55,
      60,
      63,
      { x: compPadX, y: 0, z: -m.frontLockClear / 2 },
      { x: 0, y: m.T, z: -m.frontLockClear / 2 },
      m.wallH + 30
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.88, m.totalH * 0.72, 260),
      wallFoldRad: sideOuterRad,
      flapFoldRad: dustRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  const getCutoutSpanAt = (
    cutout: NonNullable<ReturnType<typeof computePanelWindowCutout>>,
    s: number,
    center: number,
    minBound: number,
    maxBound: number
  ): [number, number] | null => {
    let half = 0;
    if (cutout.shape === 'circle') {
      const dx = s - cutout.offsetX;
      if (Math.abs(dx) >= cutout.r) return null;
      half = Math.sqrt(Math.max(0, cutout.r * cutout.r - dx * dx));
    } else {
      const dx = Math.abs(s - cutout.offsetX);
      const hw = cutout.length * 0.5;
      const hh = cutout.width * 0.5;
      if (dx >= hw) return null;
      const rx = Math.min(cutout.cornerRadius, cutout.length * 0.45, cutout.width * 0.45);
      const dxCorner = Math.max(0, dx - (hw - rx));
      half =
        rx > 0.1
          ? hh - rx + Math.sqrt(Math.max(0, rx * rx - dxCorner * dxCorner))
          : hh;
    }
    const lo = Math.max(minBound, center - half);
    const hi = Math.min(maxBound, center + half);
    return hi - lo > 0.6 ? [lo, hi] : null;
  };

  if (params.style === 'cylinder') {
    const m = computeCylinderMetrics(params);
    const slabs: SlabSpec[] = [];
    const hinges: HingeLineSpec[] = [];
    const segs = 40;
    const winPanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    const frontCutout =
      params.windowEnabled && winPanel === 'front'
        ? computePanelWindowCutout(params, m.circBase, m.bodyH)
        : null;
    const topCutout =
      params.windowEnabled && winPanel === 'top'
        ? computePanelWindowCutout(params, m.rLidIn * 2, m.rLidIn * 2)
        : null;
    const wallSegs = frontCutout ? 64 : segs;
    const pWrap = easeInOut(simProgress / 62);
    const pLidClose = easeInOut((simProgress - 55) / 45);
    const baseCol = '#e9e2d6';
    const lidCol = '#dfd7ca';
    const edgeCol = '#6b6257';

    // Helper: extruded curved arc wall prism for a cylinder facet
    const pushCylWallFacet = (
      rIn: number,
      rOut: number,
      yBot: number,
      yTop: number,
      a0: number,
      a1: number,
      u0: number,
      u1: number,
      v0: number,
      v1: number,
      partGroup: 'base' | 'lid',
      color: string,
      wrapTarget: WrapTargetId
    ) => {
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: matIdentity(),
        color,
        edgeColor: edgeCol,
        partGroup,
        objectName: partGroup === 'base' ? 'CYL_BASE_Wall' : 'CYL_LID_Wall',
        poly3D: {
          bot: [
            { x: rIn * c0, y: yBot, z: rIn * s0 },
            { x: rIn * c1, y: yBot, z: rIn * s1 },
            { x: rIn * c1, y: yTop, z: rIn * s1 },
            { x: rIn * c0, y: yTop, z: rIn * s0 },
          ],
          top: [
            { x: rOut * c0, y: yBot, z: rOut * s0 },
            { x: rOut * c1, y: yBot, z: rOut * s1 },
            { x: rOut * c1, y: yTop, z: rOut * s1 },
            { x: rOut * c0, y: yTop, z: rOut * s0 },
          ],
          uvTop: [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
          ],
          wrapTarget,
          hiddenOutlineEdges: [1, 3],
        },
      });
    };

    const emitBaseWallBand = (
      i: number,
      u0: number,
      u1: number,
      yBot: number,
      yTop: number
    ) => {
      if (yTop - yBot < 0.25) return;
      const v0 = 1 - (yBot - m.T) / Math.max(1, m.bodyH);
      const v1 = 1 - (yTop - m.T) / Math.max(1, m.bodyH);
      const cylSheetW = m.circBase + Math.max(2, params.bleed || 3) * 2;
      const cylSheetH = m.bodyH + Math.max(2, params.bleed || 3) * 2;
      const cylBleed = Math.max(2, params.bleed || 3);
      const tu0 = (cylBleed + u0 * m.circBase) / cylSheetW;
      const tu1 = (cylBleed + u1 * m.circBase) / cylSheetW;
      const tv0 = (cylBleed + v0 * m.bodyH) / cylSheetH;
      const tv1 = (cylBleed + v1 * m.bodyH) / cylSheetH;
      if (pWrap > 0.04) {
        const arcSpan = Math.PI * 2 * pWrap;
        const a0 = -Math.PI / 2 - arcSpan / 2 + u0 * arcSpan;
        const a1 = -Math.PI / 2 - arcSpan / 2 + u1 * arcSpan;
        const rMid = (m.rIn + m.rBaseOut) / 2;
        const rCurIn = rMid / Math.max(0.08, pWrap) - m.T / 2;
        const rCurOut = rCurIn + m.T;
        if (pWrap > 0.92) {
          pushCylWallFacet(
            m.rIn,
            m.rBaseOut,
            yBot,
            yTop,
            u0 * Math.PI * 2,
            u1 * Math.PI * 2,
            tu0,
            tu1,
            tv0,
            tv1,
            'base',
            baseCol,
            'base'
          );
        } else {
          // Smooth chorded cylinder roll approximation
          const zShift = -rCurIn;
          const c0 = Math.cos(a0);
          const s0 = Math.sin(a0);
          const c1 = Math.cos(a1);
          const s1 = Math.sin(a1);
          slabs.push({
            x0: 0,
            x1: 0,
            y0: 0,
            y1: 0,
            z0: 0,
            z1: 0,
            m: matIdentity(),
            color: baseCol,
            edgeColor: edgeCol,
            partGroup: 'base',
            objectName: 'CYL_BASE_Wall',
            poly3D: {
              bot: [
                { x: rCurIn * c0, y: yBot, z: rCurIn * s0 + zShift },
                { x: rCurIn * c1, y: yBot, z: rCurIn * s1 + zShift },
                { x: rCurIn * c1, y: yTop, z: rCurIn * s1 + zShift },
                { x: rCurIn * c0, y: yTop, z: rCurIn * s0 + zShift },
              ],
              top: [
                { x: rCurOut * c0, y: yBot, z: rCurOut * s0 + zShift },
                { x: rCurOut * c1, y: yBot, z: rCurOut * s1 + zShift },
                { x: rCurOut * c1, y: yTop, z: rCurOut * s1 + zShift },
                { x: rCurOut * c0, y: yTop, z: rCurOut * s0 + zShift },
              ],
              uvTop: [
                [tu0, tv0],
                [tu1, tv0],
                [tu1, tv1],
                [tu0, tv1],
              ],
              wrapTarget: 'base',
              hiddenOutlineEdges: [1, 3],
            },
          });
        }
      } else {
        const x0 = -m.circBase / 2 + u0 * m.circBase;
        const x1 = -m.circBase / 2 + u1 * m.circBase;
        const z0 = m.bodyH / 2 - (yTop - m.T);
        const z1 = m.bodyH / 2 - (yBot - m.T);
        slabs.push({
          x0,
          x1,
          y0: 0,
          y1: m.T,
          z0,
          z1,
          m: matIdentity(),
          color: baseCol,
          edgeColor: edgeCol,
          partGroup: 'base',
          objectName: `CYL_BASE_Wall_${i}`,
          uvFaces: {
            1: {
              target: 'base',
              corners: [
                [tu0, tv1],
                [tu0, tv0],
                [tu1, tv0],
                [tu1, tv1],
              ],
            },
          },
        });
      }
    };

    const baseWallBotY = m.T + 0.06 * pWrap;
    const baseWallTopY = m.T + m.bodyH - 0.06 * pLidClose;
    for (let i = 0; i < wallSegs; i++) {
      const u0 = i / wallSegs;
      const u1 = (i + 1) / wallSegs;
      if (frontCutout) {
        const uMid = (u0 + u1) * 0.5;
        // u = 0.25 corresponds to angle +PI/2 (+Z front face)
        const du = ((uMid - 0.25 + 1.5) % 1) - 0.5;
        const sMid = du * m.circBase;
        const winCy = m.T + m.bodyH * 0.5 - frontCutout.offsetY;
        const span = getCutoutSpanAt(frontCutout, sMid, winCy, baseWallBotY + 1.0, baseWallTopY - 1.0);
        if (span) {
          emitBaseWallBand(i, u0, u1, baseWallBotY, span[0]);
          emitBaseWallBand(i, u0, u1, span[1], baseWallTopY);
          continue;
        }
      }
      emitBaseWallBand(i, u0, u1, baseWallBotY, baseWallTopY);
    }

    // Solid circular base disc
    const baseBotRing: Vec3[] = [];
    const baseTopRing: Vec3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      baseBotRing.push({ x: m.rBaseOut * Math.cos(a), y: 0, z: m.rBaseOut * Math.sin(a) });
      baseTopRing.push({ x: m.rBaseOut * Math.cos(a), y: m.T, z: m.rBaseOut * Math.sin(a) });
    }
    slabs.push({
      x0: 0,
      x1: 0,
      y0: 0,
      y1: 0,
      z0: 0,
      z1: 0,
      m: matIdentity(),
      color: baseCol,
      edgeColor: edgeCol,
      partGroup: 'base',
      objectName: 'CYL_BASE_Disc',
      poly3D: { bot: baseBotRing, top: baseTopRing },
    });

    // Telescoping lid lifts off cleanly when simProgress < 100
    const lidLiftY = (1 - pLidClose) * (m.lidH * 1.45 + 36);
    const lidYBot = m.T + m.bodyH - m.lidH + lidLiftY;
    const lidYTop = m.T + m.bodyH + m.T + lidLiftY;

    const cylLidBleed = Math.max(2, params.bleed || 3);
    const cylLidSheetW = m.circLid + cylLidBleed * 2;
    const cylLidSheetH = m.lidH + cylLidBleed * 2;
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      pushCylWallFacet(
        m.rLidIn,
        m.rLidOut,
        lidYBot,
        lidYTop - m.T - 0.06,
        u0 * Math.PI * 2,
        u1 * Math.PI * 2,
        (cylLidBleed + u0 * m.circLid) / cylLidSheetW,
        (cylLidBleed + u1 * m.circLid) / cylLidSheetW,
        (cylLidBleed + m.lidH) / cylLidSheetH,
        cylLidBleed / cylLidSheetH,
        'lid',
        lidCol,
        'lid'
      );
    }

    // Circular lid top disc (solid, or pierced annular ring when Top Lid die-cut window is enabled)
    if (topCutout) {
      const discSegs = 48;
      const maxWinR = Math.max(4, m.rLidIn - 2.0);
      const wcx = topCutout.offsetX;
      const wcz = topCutout.offsetY;
      const sampleInnerPt = (a: number): { x: number; z: number } => {
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        let px = 0;
        let pz = 0;
        if (topCutout.shape === 'circle') {
          px = topCutout.r * dx;
          pz = topCutout.r * dz;
        } else {
          const hw = topCutout.length * 0.5;
          const hh = topCutout.width * 0.5;
          const rx = Math.min(topCutout.cornerRadius, hw * 0.9, hh * 0.9);
          const tx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : 1e9;
          const tz = Math.abs(dz) > 1e-6 ? hh / Math.abs(dz) : 1e9;
          let t = Math.min(tx, tz);
          px = t * dx;
          pz = t * dz;
          const cx0 = hw - rx;
          const cz0 = hh - rx;
          if (rx > 0.2 && Math.abs(px) > cx0 && Math.abs(pz) > cz0) {
            const ox = -Math.sign(px) * cx0;
            const oz = -Math.sign(pz) * cz0;
            const b = ox * dx + oz * dz;
            const c = ox * ox + oz * oz - rx * rx;
            const disc = Math.max(0, b * b - c);
            t = -b + Math.sqrt(disc);
            px = t * dx;
            pz = t * dz;
          }
        }
        let ix = wcx + px;
        let iz = wcz + pz;
        const dist = Math.hypot(ix, iz);
        if (dist > maxWinR) {
          const scale = maxWinR / dist;
          ix *= scale;
          iz *= scale;
        }
        return { x: ix, z: iz };
      };
      for (let i = 0; i < discSegs; i++) {
        const a0 = (i / discSegs) * Math.PI * 2;
        const a1 = ((i + 1) / discSegs) * Math.PI * 2;
        const in0 = sampleInnerPt(a0);
        const in1 = sampleInnerPt(a1);
        const out0 = { x: m.rLidOut * Math.cos(a0), z: m.rLidOut * Math.sin(a0) };
        const out1 = { x: m.rLidOut * Math.cos(a1), z: m.rLidOut * Math.sin(a1) };
        slabs.push({
          x0: 0,
          x1: 0,
          y0: 0,
          y1: 0,
          z0: 0,
          z1: 0,
          m: matIdentity(),
          color: lidCol,
          edgeColor: edgeCol,
          partGroup: 'lid',
          objectName: 'CYL_LID_Disc',
          poly3D: {
            bot: [
              { x: in0.x, y: lidYTop - m.T, z: in0.z },
              { x: out0.x, y: lidYTop - m.T, z: out0.z },
              { x: out1.x, y: lidYTop - m.T, z: out1.z },
              { x: in1.x, y: lidYTop - m.T, z: in1.z },
            ],
            top: [
              { x: in0.x, y: lidYTop, z: in0.z },
              { x: out0.x, y: lidYTop, z: out0.z },
              { x: out1.x, y: lidYTop, z: out1.z },
              { x: in1.x, y: lidYTop, z: in1.z },
            ],
            hiddenOutlineEdges: [0, 2],
          },
        });
      }
    } else {
      const lidBotRing: Vec3[] = [];
      const lidTopRing: Vec3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        lidBotRing.push({ x: m.rLidOut * Math.cos(a), y: lidYTop - m.T, z: m.rLidOut * Math.sin(a) });
        lidTopRing.push({ x: m.rLidOut * Math.cos(a), y: lidYTop, z: m.rLidOut * Math.sin(a) });
      }
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: matIdentity(),
        color: lidCol,
        edgeColor: edgeCol,
        partGroup: 'lid',
        objectName: 'CYL_LID_Disc',
        poly3D: { bot: lidBotRing, top: lidTopRing },
      });
    }

    return {
      slabs,
      hinges,
      sceneScaleRef: Math.max(m.diameter * 2.2, m.bodyH * 1.9, 260),
      wallFoldRad: pWrap * (Math.PI / 2),
      flapFoldRad: pLidClose * (Math.PI / 2),
      cavityRootTransform: matTranslate(0, m.T, 0),
      compartmentSeatProgress: pWrap,
    };
  }

  if (params.style === 'pillow') {
    const m = computePillowMetrics(params);
    const slabs: SlabSpec[] = [];
    const segs = 20;
    const pillowCutout = params.windowEnabled
      ? computePanelWindowCutout(params, m.panelW * 0.85, Math.max(18, m.bodyL - m.arcSag * 2.2))
      : null;
    const pForm = easeInOut(clamp01(simProgress / 66));
    // Tuck flaps begin folding naturally as the cylindrical body deforms, then seal completely
    const pFlap = clamp01(pForm * 0.42 + easeInOut(clamp01((simProgress - 50) / 50)) * 0.58);
    const col = '#eee8dd';
    const flapCol = '#e5dfd3';
    const edgeCol = '#6b6257';

    // Solve exact circular-arc curvature half-angle thetaMax so constant arc length = m.panelW
    // matches target crown height m.depthH / 2
    const targetHalfH = Math.max(4, Math.min(m.panelW * 0.31, m.depthH / 2));
    let lo = 0.08;
    let hi = 1.54;
    for (let it = 0; it < 16; it++) {
      const mid = (lo + hi) * 0.5;
      const crown = (m.panelW * (1 - Math.cos(mid))) / (2 * mid);
      if (crown < targetHalfH) lo = mid;
      else hi = mid;
    }
    const thetaMax = (lo + hi) * 0.5;
    const theta = Math.max(1e-4, thetaMax * pForm);
    const R = m.panelW / (2 * theta);
    const halfChord = theta < 1e-3 ? m.panelW * 0.5 : R * Math.sin(theta);
    const crownMax = theta < 1e-3 ? 0 : R * (1 - Math.cos(theta));
    const halfL = m.bodyL * 0.5;

    // Sample cross-section arc for normalized u in [-1, 1]
    const arcPt = (u: number): { x: number; y: number } => {
      if (theta < 1e-3) return { x: u * m.panelW * 0.5, y: 0 };
      const a = u * theta;
      return { x: R * Math.sin(a), y: R * (Math.cos(a) - Math.cos(theta)) };
    };

    // Center the flat 2-panel sheet at 0% and glide seamlessly onto x = 0 as back wraps under
    const sheetShiftX = -(m.panelW * 0.5) * (1 - pForm);
    const liftY = crownMax + m.T;
    const frontRoot = matTranslate(sheetShiftX, liftY, 0);
    // Back panel hinges along the right seam edge (+halfChord, 0) and swings 180 deg underneath
    const wrapAngle = Math.PI * pForm;
    const backRoot = matMul(
      frontRoot,
      matMul(matTranslate(halfChord, 0, 0), matMul(matRotZ(-wrapAngle), matTranslate(halfChord, 0, 0)))
    );

    const addPanelAndFlaps = (
      rootMat: Mat4,
      uvOffset: number,
      labelPrefix: string,
      cutout: ReturnType<typeof computePanelWindowCutout>
    ) => {
      const bodySegs = cutout ? 44 : segs;
      // Body shell strips (constant arc length, zero stretching)
      for (let i = 0; i < bodySegs; i++) {
        const t0 = i / bodySegs;
        const t1 = (i + 1) / bodySegs;
        const u0 = -1 + t0 * 2;
        const u1 = -1 + t1 * 2;
        const p0 = arcPt(u0);
        const p1 = arcPt(u1);

        // Concave curved crease on the flat sheet bows inward by arcSag*(1 - u^2)
        const creaseOff0 = m.arcSag * (1 - u0 * u0);
        const creaseOff1 = m.arcSag * (1 - u1 * u1);
        const zN0 = -halfL + creaseOff0;
        const zN1 = -halfL + creaseOff1;
        const zP0 = halfL - creaseOff0;
        const zP1 = halfL - creaseOff1;

        const nAng0 = u0 * theta;
        const nAng1 = u1 * theta;
        const n0x = Math.sin(nAng0);
        const n0y = Math.cos(nAng0);
        const n1x = Math.sin(nAng1);
        const n1y = Math.cos(nAng1);

        const pillowBleed = Math.max(2, params.bleed || 3);
        const pillowSheetW = m.totalBlankW + pillowBleed * 2;
        const pillowSheetH = m.totalBlankH + pillowBleed * 2;
        const toPillowUv = (xBlank: number, yBlank: number): [number, number] => [
          (xBlank + pillowSheetW * 0.5) / pillowSheetW,
          (yBlank + pillowSheetH * 0.5) / pillowSheetH,
        ];
        const pxBase = -m.totalBlankW * 0.5 + m.glueLap + (uvOffset > 0.25 ? m.panelW : 0);

        const pushBodyBand = (zA0: number, zA1: number, zB0: number, zB1: number) => {
          if (Math.min(zB0 - zA0, zB1 - zA1) < 0.25) return;
          slabs.push({
            x0: 0,
            x1: 0,
            y0: 0,
            y1: 0,
            z0: 0,
            z1: 0,
            m: rootMat,
            color: col,
            edgeColor: edgeCol,
            partGroup: 'case',
            objectName: `${labelPrefix}_Body_${i}`,
            poly3D: {
              bot: [
                { x: p0.x - n0x * m.T, y: p0.y - n0y * m.T, z: zA0 },
                { x: p1.x - n1x * m.T, y: p1.y - n1y * m.T, z: zA1 },
                { x: p1.x - n1x * m.T, y: p1.y - n1y * m.T, z: zB1 },
                { x: p0.x - n0x * m.T, y: p0.y - n0y * m.T, z: zB0 },
              ],
              top: [
                { x: p0.x, y: p0.y, z: zA0 },
                { x: p1.x, y: p1.y, z: zA1 },
                { x: p1.x, y: p1.y, z: zB1 },
                { x: p0.x, y: p0.y, z: zB0 },
              ],
              uvTop: [
                toPillowUv(pxBase + t0 * m.panelW, zA0),
                toPillowUv(pxBase + t1 * m.panelW, zA1),
                toPillowUv(pxBase + t1 * m.panelW, zB1),
                toPillowUv(pxBase + t0 * m.panelW, zB0),
              ],
              wrapTarget: 'carton',
              hiddenOutlineEdges: [1, 3],
            },
          });
        };

        if (cutout) {
          const sMid = ((u0 + u1) * 0.5) * (m.panelW * 0.5);
          const zSafeMin = Math.max(zN0, zN1) + 1.5;
          const zSafeMax = Math.min(zP0, zP1) - 1.5;
          const span = getCutoutSpanAt(cutout, sMid, cutout.offsetY, zSafeMin, zSafeMax);
          if (span) {
            pushBodyBand(zN0, zN1, span[0], span[0]);
            pushBodyBand(span[1], span[1], zP0, zP1);
            continue;
          }
        }
        pushBodyBand(zN0, zN1, zP0, zP1);
      }

      // Curved end tuck flaps attached along BOTH curved end creases (zSign = -1, +1)
      // They unfold completely flat onto the sheet at 0% and fold inward along the arc as the body deforms!
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const u0 = -1 + t0 * 2;
        const u1 = -1 + t1 * 2;
        const p0 = arcPt(u0);
        const p1 = arcPt(u1);
        const creaseOff0 = m.arcSag * (1 - u0 * u0);
        const creaseOff1 = m.arcSag * (1 - u1 * u1);
        const flapLen0 = 2 * creaseOff0;
        const flapLen1 = 2 * creaseOff1;
        if (flapLen0 < 0.08 && flapLen1 < 0.08) continue;

        const foldRad = pFlap * (Math.PI * 0.5);
        const cF = Math.cos(foldRad);
        const sF = Math.sin(foldRad);

        const nAng0 = u0 * theta;
        const nAng1 = u1 * theta;
        const n0x = Math.sin(nAng0);
        const n0y = Math.cos(nAng0);
        const n1x = Math.sin(nAng1);
        const n1y = Math.cos(nAng1);
        const rInOff = (2 * m.T + 0.16) * sF;
        const p0In = { x: p0.x - n0x * rInOff, y: Math.max(0, p0.y - n0y * rInOff) };
        const p1In = { x: p1.x - n1x * rInOff, y: Math.max(0, p1.y - n1y * rInOff) };

        for (const zSign of [-1, 1] as const) {
          const zShiftIn = -zSign * (m.T + 0.08) * sF;
          const zBase0 = zSign * (halfL - creaseOff0) + zShiftIn;
          const zBase1 = zSign * (halfL - creaseOff1) + zShiftIn;
          // Clamp inward Y swing so front/back flaps kiss cleanly at y = 0 (midplane)
          const tipOut0 = {
            x: p0In.x,
            y: Math.max(0, p0In.y - flapLen0 * sF),
            z: zBase0 + zSign * flapLen0 * cF,
          };
          const tipOut1 = {
            x: p1In.x,
            y: Math.max(0, p1In.y - flapLen1 * sF),
            z: zBase1 + zSign * flapLen1 * cF,
          };
          const zNudge = zSign * m.T * sF;
          const yNudge0 = -n0y * m.T * cF;
          const yNudge1 = -n1y * m.T * cF;
          const xNudge0 = -n0x * m.T * cF;
          const xNudge1 = -n1x * m.T * cF;

          slabs.push({
            x0: 0,
            x1: 0,
            y0: 0,
            y1: 0,
            z0: 0,
            z1: 0,
            m: rootMat,
            color: flapCol,
            edgeColor: edgeCol,
            partGroup: 'flap',
            objectName: `${labelPrefix}_Flap_${zSign > 0 ? 'P' : 'N'}_${i}`,
            poly3D: {
              bot: [
                { x: p0In.x + xNudge0, y: p0In.y + yNudge0, z: zBase0 + zNudge },
                { x: p1In.x + xNudge1, y: p1In.y + yNudge1, z: zBase1 + zNudge },
                { x: tipOut1.x + xNudge1, y: tipOut1.y + yNudge1, z: tipOut1.z + zNudge },
                { x: tipOut0.x + xNudge0, y: tipOut0.y + yNudge0, z: tipOut0.z + zNudge },
              ],
              top: [
                { x: p0In.x, y: p0In.y, z: zBase0 },
                { x: p1In.x, y: p1In.y, z: zBase1 },
                tipOut1,
                tipOut0,
              ],
              hiddenOutlineEdges: [1, 3],
            },
          });
        }
      }
    };

    addPanelAndFlaps(frontRoot, 0, 'PILLOW_Front', pillowCutout);
    addPanelAndFlaps(backRoot, 0.5, 'PILLOW_Back', null);

    // Curved glue flap on left seam edge of Front panel: unfolds flat left at 0%,
    // rolls smoothly inward to laminate flush inside the curved Back shell at 100%.
    if (m.glueLap > 0) {
      const glueSegs = 6;
      const ds = m.glueLap / glueSegs;
      const dThetaTotal = (m.glueLap / Math.max(1, m.panelW)) * 2 * theta;
      let gx = -halfChord;
      let gy = 0;
      const ptsOuter: Array<{ x: number; y: number; nx: number; ny: number }> = [];
      for (let gi = 0; gi <= glueSegs; gi++) {
        const frac = gi / glueSegs;
        const localAlpha = pForm * (Math.PI - Math.max(0.02, theta - frac * dThetaTotal));
        // Local (0, -1) rotated by localAlpha -> (sin, -cos) points inward into cavity when folded
        const nx = Math.sin(localAlpha);
        const ny = -Math.cos(localAlpha);
        ptsOuter.push({ x: gx, y: gy, nx, ny });
        if (gi < glueSegs) {
          const midFrac = (gi + 0.5) / glueSegs;
          const stepAlpha = pForm * (Math.PI - Math.max(0.02, theta - midFrac * dThetaTotal));
          gx += -ds * Math.cos(stepAlpha);
          gy += -ds * Math.sin(stepAlpha);
        }
      }
      const offIn = m.T * (0.05 + 0.95 * pForm);
      for (let gi = 0; gi < glueSegs; gi++) {
        const p0 = ptsOuter[gi];
        const p1 = ptsOuter[gi + 1];
        const zInset0 = (gi / glueSegs) * 8;
        const zInset1 = ((gi + 1) / glueSegs) * 8;
        slabs.push({
          x0: 0,
          x1: 0,
          y0: 0,
          y1: 0,
          z0: 0,
          z1: 0,
          m: frontRoot,
          color: '#dfd8ca',
          edgeColor: edgeCol,
          partGroup: 'flap',
          objectName: 'PILLOW_GlueLap',
          poly3D: {
            bot: [
              { x: p0.x + p0.nx * offIn, y: p0.y + p0.ny * offIn, z: -halfL + zInset0 },
              { x: p1.x + p1.nx * offIn, y: p1.y + p1.ny * offIn, z: -halfL + zInset1 },
              { x: p1.x + p1.nx * offIn, y: p1.y + p1.ny * offIn, z: halfL - zInset1 },
              { x: p0.x + p0.nx * offIn, y: p0.y + p0.ny * offIn, z: halfL - zInset0 },
            ],
            top: [
              { x: p0.x + p0.nx * (offIn + m.T), y: p0.y + p0.ny * (offIn + m.T), z: -halfL + zInset0 },
              { x: p1.x + p1.nx * (offIn + m.T), y: p1.y + p1.ny * (offIn + m.T), z: -halfL + zInset1 },
              { x: p1.x + p1.nx * (offIn + m.T), y: p1.y + p1.ny * (offIn + m.T), z: halfL - zInset1 },
              { x: p0.x + p0.nx * (offIn + m.T), y: p0.y + p0.ny * (offIn + m.T), z: halfL - zInset0 },
            ],
            hiddenOutlineEdges: [1, 3],
          },
        });
      }
    }

    return {
      slabs,
      hinges: [],
      sceneScaleRef: Math.max(m.totalBlankW * 0.85, m.totalBlankH * 0.85, 220),
      wallFoldRad: theta * 2,
      flapFoldRad: pFlap * (Math.PI / 2),
      cavityRootTransform: matTranslate(0, m.T, 0),
      compartmentSeatProgress: pForm,
    };
  }

  if (params.style === 'polygon') {
    const m = computePolygonMetrics(params);
    const slabs: SlabSpec[] = [];
    const hinges: HingeLineSpec[] = [];
    const N = m.sides;
    const pWalls = easeInOut(clamp01(simProgress / 56));
    const pStand = easeInOut(clamp01((simProgress - 8) / 50));
    const pDust = easeInOut(clamp01((simProgress - 50) / 22));
    const pBase = easeInOut(clamp01((simProgress - 56) / 24));
    const pLid = easeInOut(clamp01((simProgress - 68) / 26));
    const pTuck = easeInOut(clamp01((simProgress - 84) / 16));
    const turnRad = ((2 * Math.PI) / N) * pWalls;
    const col = '#eee8dd';
    const flapCol = '#e2dbce';
    const edgeCol = '#6b6257';

    // Center wall stands upright around (0, y, +apothem) when pStand = 1 and lies flat on XZ when pStand = 0
    const rootMat = matTranslate(0, (m.bodyH * 0.5) * pStand + m.T, m.apothem * pStand);
    const centerMat = matMul(rootMat, matRotX(pStand * (Math.PI / 2)));

    const addDustFlaps = (panelMat: Mat4, x0: number, x1: number, idx: number) => {
      if (idx === m.centerIdx || Math.abs(idx - m.centerIdx) === 1) return;
      const taper = Math.min(8, m.faceW * 0.16);
      const wallClear = (m.T + 0.08) * pDust;
      const dustYOff = -(m.T + zSep) * pDust;
      const topDustMat = matMul(
        panelMat,
        matMul(matTranslate((x0 + x1) * 0.5, dustYOff, -m.bodyH * 0.5 + wallClear), matRotX(-pDust * (Math.PI / 2)))
      );
      const botDustMat = matMul(
        panelMat,
        matMul(matTranslate((x0 + x1) * 0.5, dustYOff, m.bodyH * 0.5 - wallClear), matRotX(pDust * (Math.PI / 2)))
      );
      const hw = (x1 - x0) * 0.5 - wallClear;
      const tipInset = Math.min(hw - 1, Math.max(taper, m.dustH * Math.tan(Math.PI / N) + 0.25) * pDust + taper * (1 - pDust));
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: topDustMat,
        color: flapCol,
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: `POLY_TopDust_${idx}`,
        poly3D: {
          bot: [
            { x: -hw, y: -m.T, z: 0 },
            { x: hw, y: -m.T, z: 0 },
            { x: hw - tipInset, y: -m.T, z: -m.dustH },
            { x: -hw + tipInset, y: -m.T, z: -m.dustH },
          ],
          top: [
            { x: -hw, y: 0, z: 0 },
            { x: hw, y: 0, z: 0 },
            { x: hw - tipInset, y: 0, z: -m.dustH },
            { x: -hw + tipInset, y: 0, z: -m.dustH },
          ],
        },
      });
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: botDustMat,
        color: flapCol,
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: `POLY_BotDust_${idx}`,
        poly3D: {
          bot: [
            { x: -hw, y: -m.T, z: 0 },
            { x: hw, y: -m.T, z: 0 },
            { x: hw - tipInset, y: -m.T, z: m.dustH },
            { x: -hw + tipInset, y: -m.T, z: m.dustH },
          ],
          top: [
            { x: -hw, y: 0, z: 0 },
            { x: hw, y: 0, z: 0 },
            { x: hw - tipInset, y: 0, z: m.dustH },
            { x: -hw + tipInset, y: 0, z: m.dustH },
          ],
        },
      });
    };

    // Wrap Studio UV mapping for polygon box (matches wrapUvLayout.ts exactly)
    const polyBleed = Math.max(2, params.bleed || 3);
    const polyTotalH = m.bodyH + m.apothem * 4 + m.tuckH;
    const polySheetW = m.totalStripW + polyBleed * 2;
    const polySheetH = polyTotalH + polyBleed * 2;
    const polyStripX = -m.totalStripW / 2 + m.glueLap;
    const polyYTop = -polyTotalH / 2 + m.apothem * 2 + m.tuckH;
    const polyYBot = polyYTop + m.bodyH;
    const toPolyUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + polySheetW * 0.5) / polySheetW,
      (yMm + polySheetH * 0.5) / polySheetH,
    ];
    const makeMiterWall = (
      mat: Mat4,
      x0: number,
      x1: number,
      fIdx: number,
      name: string
    ): SlabSpec => {
      const miter = m.T * Math.tan(turnRad * 0.5) + 0.04 * pWalls;
      const u0 = polyStripX + fIdx * m.faceW;
      const u1 = polyStripX + (fIdx + 1) * m.faceW;
      return {
        x0,
        x1,
        y0: -m.T,
        y1: 0,
        z0: -m.bodyH / 2,
        z1: m.bodyH / 2,
        m: mat,
        color: col,
        edgeColor: edgeCol,
        partGroup: 'case',
        objectName: name,
        poly3D: {
          bot: [
            { x: x0 + miter, y: -m.T, z: -m.bodyH / 2 },
            { x: x1 - miter, y: -m.T, z: -m.bodyH / 2 },
            { x: x1 - miter, y: -m.T, z: m.bodyH / 2 },
            { x: x0 + miter, y: -m.T, z: m.bodyH / 2 },
          ],
          top: [
            { x: x0, y: 0, z: -m.bodyH / 2 },
            { x: x1, y: 0, z: -m.bodyH / 2 },
            { x: x1, y: 0, z: m.bodyH / 2 },
            { x: x0, y: 0, z: m.bodyH / 2 },
          ],
          uvBot: [
            toPolyUv(u0, polyYTop),
            toPolyUv(u1, polyYTop),
            toPolyUv(u1, polyYBot),
            toPolyUv(u0, polyYBot),
          ],
          wrapTarget: 'carton',
        },
      };
    };

    const cIdx = m.centerIdx;
    slabs.push(makeMiterWall(centerMat, -m.faceW / 2, m.faceW / 2, cIdx, 'POLY_Wall_Center'));

    // Chain panels around prism's local Z axis (inward toward -Y!)
    const rightCount = N - 1 - cIdx;
    let rMat = matMul(centerMat, matTranslate(m.faceW / 2, 0, 0));
    for (let s = 0; s < rightCount; s++) {
      rMat = matMul(rMat, matRotZ(-turnRad));
      const fIdx = cIdx + 1 + s;
      slabs.push(makeMiterWall(rMat, 0, m.faceW, fIdx, `POLY_Wall_R_${s}`));
      addDustFlaps(rMat, 0, m.faceW, fIdx);
      rMat = matMul(rMat, matTranslate(m.faceW, 0, 0));
    }

    const leftCount = cIdx;
    let lMat = matMul(centerMat, matTranslate(-m.faceW / 2, 0, 0));
    for (let s = 0; s < leftCount; s++) {
      lMat = matMul(lMat, matRotZ(turnRad));
      const fIdx = cIdx - 1 - s;
      slabs.push(makeMiterWall(lMat, -m.faceW, 0, fIdx, `POLY_Wall_L_${s}`));
      addDustFlaps(lMat, -m.faceW, 0, fIdx);
      lMat = matMul(lMat, matTranslate(-m.faceW, 0, 0));
    }

    // Glue flap on outer left wall
    if (m.glueLap > 0) {
      const glueMat = matMul(
        lMat,
        matMul(matTranslate((m.T + 0.08) * pWalls, -(m.T + zSep) * pWalls, 0), matRotZ(pWalls * Math.PI * 0.5))
      );
      const polyGlueEnd = Math.max(4, (2 * m.T + zSep * 2 + 0.5) * pWalls);
      slabs.push({
        x0: -m.glueLap,
        x1: 0,
        y0: -m.T,
        y1: 0,
        z0: -m.bodyH / 2 + polyGlueEnd,
        z1: m.bodyH / 2 - polyGlueEnd,
        m: glueMat,
        color: '#dfd8ca',
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: 'POLY_GlueLap',
      });
    }

    // Regular N-gon lid (z = -bodyH/2, folds INWARD via RotX(-foldRad)) & base (z = +bodyH/2, folds INWARD via RotX(+foldRad))
    const polyCenterCx = polyStripX + (cIdx + 0.5) * m.faceW;
    const makePolygonSlab = (
      hingeZ: number,
      dirZ: -1 | 1,
      foldRad: number,
      name: string,
      group: 'lid' | 'base',
      includeTuck: boolean
    ) => {
      const pCapFold = foldRad / (Math.PI / 2);
      const capRadialScale = 1 - Math.min(0.45, ((m.T + 0.08) / Math.max(1, m.apothem)) * pCapFold);
      const hm = matMul(
        centerMat,
        matMul(matTranslate(0, 0, hingeZ - dirZ * 0.06 * pCapFold), matRotX(dirZ * foldRad))
      );
      const cy = m.apothem;
      const startAng = Math.atan2(-cy, -m.faceW / 2);
      const endAng = Math.atan2(-cy, m.faceW / 2);
      let dAng = endAng - startAng;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const stepAng = ((dAng >= 0 ? 1 : -1) * Math.PI * 2) / N;
      const bot: Vec3[] = [];
      const top: Vec3[] = [];
      const uvBot: Array<[number, number]> = [];
      const hingeYBlank = dirZ < 0 ? polyYTop : polyYBot;
      for (let i = 0; i < N; i++) {
        const a = startAng + i * stepAng;
        const px = Math.cos(a) * m.circumR * capRadialScale;
        const pz = dirZ * (cy + Math.sin(a) * m.circumR * capRadialScale);
        bot.push({ x: px, y: -m.T, z: pz });
        top.push({ x: px, y: 0, z: pz });
        uvBot.push(toPolyUv(polyCenterCx + px, hingeYBlank + pz));
      }
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: hm,
        color: group === 'lid' ? '#e3dcd0' : '#dad2c4',
        edgeColor: edgeCol,
        partGroup: group,
        objectName: name,
        poly3D: { bot, top, uvBot, wrapTarget: 'carton' },
      });

      if (includeTuck) {
        const oppZ = dirZ * (m.apothem * (1 + capRadialScale) - (m.T + zSep) * pTuck);
        const tuckHalfW = m.faceW * 0.5 * capRadialScale - (m.T + 0.08) * pTuck;
        const tuckInset = Math.min(5, tuckHalfW * 0.25);
        const tuckMat = matMul(hm, matMul(matTranslate(0, 0, oppZ), matRotX(dirZ * pTuck * (Math.PI / 2))));
        const tuckRootZ = dirZ * (m.T + 0.08) * pTuck;
        const tuckPts: Array<[number, number]> = [
          [-tuckHalfW, tuckRootZ],
          [tuckHalfW, tuckRootZ],
          [tuckHalfW - tuckInset, dirZ * m.tuckH],
          [-tuckHalfW + tuckInset, dirZ * m.tuckH],
        ];
        slabs.push({
          x0: 0,
          x1: 0,
          y0: 0,
          y1: 0,
          z0: 0,
          z1: 0,
          m: tuckMat,
          color: flapCol,
          edgeColor: edgeCol,
          partGroup: 'flap',
          objectName: 'POLY_LidTuck',
          poly3D: {
            bot: tuckPts.map(([px, pz]) => ({ x: px, y: -m.T, z: pz })),
            top: tuckPts.map(([px, pz]) => ({ x: px, y: 0, z: pz })),
            uvBot: tuckPts.map(([px, pz]) => toPolyUv(polyCenterCx + px, polyYTop - 2 * m.apothem + pz)),
            wrapTarget: 'carton',
          },
        });
      }
    };

    makePolygonSlab(-m.bodyH / 2, -1, pLid * (Math.PI / 2), 'POLY_Lid', 'lid', true);
    makePolygonSlab(m.bodyH / 2, 1, pBase * (Math.PI / 2), 'POLY_Base', 'base', false);

    return {
      slabs,
      hinges,
      sceneScaleRef: Math.max(m.totalStripW * 0.72, m.bodyH * 2.2, 240),
      wallFoldRad: turnRad,
      flapFoldRad: pLid * (Math.PI / 2),
      cavityRootTransform: matTranslate(0, m.T, 0),
      compartmentSeatProgress: pWalls,
    };
  }

  if (params.style === 'pizza') {
    const m = computePizzaMetrics(params);
    const isSelfLock = m.variant === 'self-locking';
    const slabs: SlabSpec[] = [];
    const hinges: HingeLineSpec[] = [];
    // Clash-free self-locking sequence:
    // 1. Base side walls + rear wall + dust tabs fold in (0..32%)
    // 2. Outer front wall stands up outside dust tabs (24..46%)
    // 3. Double-crease roll-over bridge folds 90° over dust tabs (44..62%)
    // 4. Inner front roll-over wall folds 90° down inside dust tabs, plugging twin lock tabs into floor slots (56..78%)
    // 5. Lid swings closed with its side wings tucked inside base walls & rounded front flap catching the thumb hole (62..100%)
    const pBaseWalls = isSelfLock
      ? easeInOut(clamp01(simProgress / 30))
      : easeInOut(clamp01(simProgress / 42));
    const pDust = isSelfLock
      ? easeInOut(clamp01((simProgress - 10) / 24))
      : pBaseWalls;
    const pFrontOuter = isSelfLock
      ? easeInOut(clamp01((simProgress - 24) / 22))
      : pBaseWalls;
    const pRollBridge = easeInOut(clamp01((simProgress - 44) / 18));
    const pFrontInner = easeInOut(clamp01((simProgress - 56) / 22));
    const pLidWings = isSelfLock
      ? easeInOut(clamp01((simProgress - 48) / 24))
      : easeInOut(clamp01((simProgress - 35) / 35));
    const pLid = isSelfLock
      ? easeInOut(clamp01((simProgress - 64) / 36))
      : easeInOut(clamp01((simProgress - 48) / 52));
    const wallRad = pBaseWalls * (Math.PI / 2);
    const rearRad = pBaseWalls * (Math.PI / 2);
    const lidRad = pLid * (Math.PI / 2);
    const wingRad = pLidWings * (Math.PI / 2);
    const col = '#d8be98';
    const edgeCol = '#6e583a';

    // Wrap Studio UV mapping for pizza box (matches wrapUvLayout.ts exactly)
    const pizzaBleed = Math.max(2, params.bleed || 3);
    const pizzaSheetW = m.totalBlankW + pizzaBleed * 2;
    const pizzaSheetH = m.totalBlankH + pizzaBleed * 2;
    const pXL = -m.L / 2;
    const pXR = m.L / 2;
    const pYLidTop = -m.totalBlankH / 2 + m.frontFlapH;
    const pYRearTop = pYLidTop + m.lidW;
    const pYBaseTop = pYRearTop + m.rearH;
    const pYBaseBot = pYBaseTop + m.W;
    const pYFrontOuterEnd = pYBaseBot + m.H;
    const pYFrontInnerStart = pYFrontOuterEnd + m.rollBridge;
    const toPizzaUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + pizzaSheetW * 0.5) / pizzaSheetW,
      (yMm + pizzaSheetH * 0.5) / pizzaSheetH,
    ];
    const makePizzaUvBot = (u0: number, u1: number, v0: number, v1: number): Partial<Record<0, FaceUvSpec>> => ({
      0: {
        target: 'carton',
        corners: [
          toPizzaUv(u0, v0),
          toPizzaUv(u1, v0),
          toPizzaUv(u1, v1),
          toPizzaUv(u0, v1),
        ],
      },
    });

    // Base panel flat on XZ plane — with 2 real rectangular locking slots along the front crease!
    const baseSlab: SlabSpec = {
      x0: -m.L / 2,
      x1: m.L / 2,
      y0: 0,
      y1: m.T,
      z0: -m.W / 2,
      z1: m.W / 2,
      m: matIdentity(),
      color: col,
      edgeColor: edgeCol,
      partGroup: 'base',
      objectName: 'PIZZA_Base',
      uvFaces: makePizzaUvBot(pXL, pXR, pYBaseTop, pYBaseBot),
      rectHoles: [
        { x: -m.lockSlotOffsetX, z: m.W / 2 - m.lockSlotH * 0.55, w: m.lockSlotW, d: m.lockSlotH, r: 0.8 },
        { x: m.lockSlotOffsetX, z: m.W / 2 - m.lockSlotH * 0.55, w: m.lockSlotW, d: m.lockSlotH, r: 0.8 },
      ],
    };
    slabs.push(baseSlab);

    // Left & right base side walls
    const lWallMat = matMul(matTranslate(-m.L / 2, m.T, 0), matRotZ(-wallRad));
    slabs.push({
      x0: -m.H,
      x1: 0,
      y0: -m.T,
      y1: 0,
      z0: -m.W / 2,
      z1: m.W / 2,
      m: lWallMat,
      color: col,
      edgeColor: edgeCol,
      partGroup: 'base',
      objectName: 'PIZZA_SideL',
      uvFaces: makePizzaUvBot(pXL - m.H, pXL, pYBaseTop, pYBaseBot),
    });
    const rWallMat = matMul(matTranslate(m.L / 2, m.T, 0), matRotZ(wallRad));
    slabs.push({
      x0: 0,
      x1: m.H,
      y0: -m.T,
      y1: 0,
      z0: -m.W / 2,
      z1: m.W / 2,
      m: rWallMat,
      color: col,
      edgeColor: edgeCol,
      partGroup: 'base',
      objectName: 'PIZZA_SideR',
      uvFaces: makePizzaUvBot(pXR, pXR + m.H, pYBaseTop, pYBaseBot),
    });

    // Front & rear corner dust flaps attached to the side walls
    const dustAng = pDust * (Math.PI / 2);
    for (const sSign of [-1, 1] as const) {
      const sideMat = sSign < 0 ? lWallMat : rWallMat;
      const sideTrim = Math.max(1, (m.T + 0.1) * pDust);
      const sx0 = sSign < 0 ? -m.H + sideTrim : sideTrim;
      const sx1 = sSign < 0 ? -sideTrim : m.H - sideTrim;
      const frontTabZ = isSelfLock
        ? m.W / 2 - (m.T + zSep * 0.8) * pDust
        : m.W / 2 - (m.T + zSep) * pDust;
      const tabFMat = matMul(
        sideMat,
        matMul(matTranslate(0, 0.08 * pDust, frontTabZ), matRotX(-dustAng))
      );
      if (isSelfLock) {
        // Tapered triangular-wedge front dust flaps that tuck cleanly between outer & inner front roll-over walls!
        const innerTip = sSign < 0 ? -m.H * 0.42 : m.H * 0.42;
        const innerRoot = sSign < 0 ? -sideTrim : sideTrim;
        const outerEdge = sSign < 0 ? -m.H + sideTrim : m.H - sideTrim;
        slabs.push({
          x0: 0,
          x1: 0,
          y0: 0,
          y1: 0,
          z0: 0,
          z1: 0,
          m: tabFMat,
          color: '#b89668',
          edgeColor: edgeCol,
          partGroup: 'flap',
          objectName: sSign < 0 ? 'PIZZA_LockTabFL' : 'PIZZA_LockTabFR',
          poly3D: {
            bot: [
              { x: innerRoot, y: -m.T, z: 0 },
              { x: outerEdge, y: -m.T, z: 0 },
              { x: outerEdge, y: -m.T, z: m.dustTabLen * 0.92 },
              { x: innerTip, y: -m.T, z: m.dustTabLen * 0.56 },
            ],
            top: [
              { x: innerRoot, y: 0, z: 0 },
              { x: outerEdge, y: 0, z: 0 },
              { x: outerEdge, y: 0, z: m.dustTabLen * 0.92 },
              { x: innerTip, y: 0, z: m.dustTabLen * 0.56 },
            ],
          },
        });
      } else {
        slabs.push({
          x0: sx0,
          x1: sx1,
          y0: -m.T,
          y1: 0,
          z0: 0,
          z1: m.dustTabLen,
          m: tabFMat,
          color: '#cdb087',
          edgeColor: edgeCol,
          partGroup: 'flap',
          objectName: sSign < 0 ? 'PIZZA_LockTabFL' : 'PIZZA_LockTabFR',
        });
      }
      // Rear corner lock tab
      const tabRMat = matMul(
        sideMat,
        matMul(matTranslate(0, 0.08 * pDust, -m.W / 2 + (m.T + zSep) * pDust), matRotX(dustAng))
      );
      slabs.push({
        x0: sx0,
        x1: sx1,
        y0: -m.T,
        y1: 0,
        z0: -m.dustTabLen,
        z1: 0,
        m: tabRMat,
        color: '#cdb087',
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: sSign < 0 ? 'PIZZA_LockTabRL' : 'PIZZA_LockTabRR',
      });
    }

    // Front wall — single roll-over wall on standard 0426; double-crease roll-over locking wall on self-locking!
    const frontMat = matMul(matTranslate(0, m.T, m.W / 2), matRotX(-pFrontOuter * (Math.PI / 2)));
    if (isSelfLock) {
      // 1. Outer front wall (folds up 90° outside the front angled dust flaps)
      slabs.push({
        x0: -m.L / 2 + 0.5,
        x1: m.L / 2 - 0.5,
        y0: -m.T,
        y1: 0,
        z0: 0,
        z1: m.H,
        m: frontMat,
        color: col,
        edgeColor: edgeCol,
        partGroup: 'base',
        objectName: 'PIZZA_Front',
        uvFaces: makePizzaUvBot(pXL + 0.5, pXR - 0.5, pYBaseBot, pYFrontOuterEnd),
      });

      // 2. Double-crease top roll-over bridge (folds 90° inward over tops of dust flaps) with centered circular thumb hole!
      const bridgeMat = matMul(frontMat, matMul(matTranslate(0, 0, m.H), matRotX(-pRollBridge * (Math.PI / 2))));
      slabs.push({
        x0: -m.L / 2 + 0.5,
        x1: m.L / 2 - 0.5,
        y0: -m.T,
        y1: 0,
        z0: 0,
        z1: m.rollBridge,
        m: bridgeMat,
        color: '#d2b48a',
        edgeColor: edgeCol,
        partGroup: 'base',
        objectName: 'PIZZA_FrontBridge',
        uvFaces: makePizzaUvBot(pXL + 0.5, pXR - 0.5, pYFrontOuterEnd, pYFrontInnerStart),
        holes: [{ x: 0, z: m.rollBridge * 0.5, r: Math.min(m.frontThumbR, m.rollBridge * 0.42) }],
      });

      // 3. Inner roll-over locking wall (folds 90° down inside the dust flaps — 180° total!)
      const innerInset = Math.min(3.0, m.T * 1.4);
      const innerMat = matMul(bridgeMat, matMul(matTranslate(0, 0, m.rollBridge), matRotX(-pFrontInner * (Math.PI / 2))));
      const innerPts: Array<[number, number]> = [
        [-m.L / 2 + innerInset, 0],
        [m.L / 2 - innerInset, 0],
        [m.L / 2 - innerInset - 1.5, m.innerFrontH],
        [-m.L / 2 + innerInset + 1.5, m.innerFrontH],
      ];
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: innerMat,
        color: '#c9aa7f',
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: 'PIZZA_FrontInner',
        poly3D: {
          bot: innerPts.map(([px, pz]) => ({ x: px, y: -m.T, z: pz })),
          top: innerPts.map(([px, pz]) => ({ x: px, y: 0, z: pz })),
          uvBot: innerPts.map(([px, pz]) => toPizzaUv(px, pYFrontInnerStart + pz)),
          wrapTarget: 'carton',
        },
      });

      // Twin front locking tabs at bottom of inner roll-over wall plugging directly into base floor slots!
      const lockTabW = m.lockSlotW * 0.86;
      for (const sSign of [-1, 1] as const) {
        const cxTab = sSign * m.lockSlotOffsetX;
        slabs.push({
          x0: cxTab - lockTabW / 2,
          x1: cxTab + lockTabW / 2,
          y0: -m.T,
          y1: 0,
          z0: m.innerFrontH + 0.06 * pFrontInner,
          z1: m.innerFrontH + m.frontTabH,
          m: innerMat,
          color: '#bfa074',
          edgeColor: edgeCol,
          partGroup: 'flap',
          objectName: sSign < 0 ? 'PIZZA_FrontLockTabL' : 'PIZZA_FrontLockTabR',
        });
      }
    } else {
      slabs.push({
        x0: -m.L / 2,
        x1: m.L / 2,
        y0: -m.T,
        y1: 0,
        z0: 0,
        z1: m.H,
        m: frontMat,
        color: col,
        edgeColor: edgeCol,
        partGroup: 'base',
        objectName: 'PIZZA_Front',
        uvFaces: makePizzaUvBot(pXL, pXR, pYBaseBot, pYFrontOuterEnd),
      });
    }

    // Rear hinge wall — with 2 circular steam vent holes!
    const rearMat = matMul(matTranslate(0, m.T, -m.W / 2), matRotX(rearRad));
    slabs.push({
      x0: -m.L / 2,
      x1: m.L / 2,
      y0: -m.T,
      y1: 0,
      z0: -m.rearH,
      z1: 0,
      m: rearMat,
      color: col,
      edgeColor: edgeCol,
      partGroup: 'lid',
      objectName: 'PIZZA_RearHinge',
      uvFaces: makePizzaUvBot(pXL, pXR, pYRearTop, pYBaseTop),
      holes: m.ventHolesEnabled
        ? [
            { x: -m.ventOffsetX, z: -m.rearH * 0.5, r: m.ventR },
            { x: m.ventOffsetX, z: -m.rearH * 0.5, r: m.ventR },
          ]
        : undefined,
    });

    // Hinged lid top panel
    const lidMat = matMul(rearMat, matMul(matTranslate(0, 0, -m.rearH), matRotX(lidRad)));
    const lidSlab: SlabSpec = {
      x0: -m.L / 2,
      x1: m.L / 2,
      y0: -m.T,
      y1: 0,
      z0: -m.lidW,
      z1: 0,
      m: lidMat,
      color: '#dfc6a2',
      edgeColor: edgeCol,
      partGroup: 'lid',
      objectName: 'PIZZA_LidTop',
      uvFaces: makePizzaUvBot(pXL, pXR, pYLidTop, pYRearTop),
    };
    if (params.windowEnabled) {
      attachWindowCutoutToSlab(lidSlab, params, m.L, m.lidW, { cx: 0, cz: -m.lidW / 2 });
    }
    slabs.push(lidSlab);

    // Left & right lid tuck wings (stepped inside base side walls cleanly on both variants)
    const lidWingInset = (m.T + zSep) * pLidWings;
    const lidWingZ0 = -m.lidW / 2 + (isSelfLock ? m.rollBridge + m.T + 4 : m.T + 4);
    const lidWingZ1 = m.lidW / 2 - (m.T + 4);
    const lidWingLMat = matMul(lidMat, matMul(matTranslate(-m.L / 2 + lidWingInset, 0, -m.lidW / 2), matRotZ(-wingRad)));
    slabs.push({
      x0: -m.wingW + (m.T + 0.08) * pLidWings,
      x1: 0,
      y0: -m.T,
      y1: 0,
      z0: lidWingZ0,
      z1: lidWingZ1,
      m: lidWingLMat,
      color: '#d4b88f',
      edgeColor: edgeCol,
      partGroup: 'flap',
      objectName: 'PIZZA_LidWingL',
      uvFaces: makePizzaUvBot(pXL - m.wingW, pXL, pYLidTop + 4, pYRearTop - 4),
    });
    const lidWingRMat = matMul(lidMat, matMul(matTranslate(m.L / 2 - lidWingInset, 0, -m.lidW / 2), matRotZ(wingRad)));
    slabs.push({
      x0: 0,
      x1: m.wingW - (m.T + 0.08) * pLidWings,
      y0: -m.T,
      y1: 0,
      z0: lidWingZ0,
      z1: lidWingZ1,
      m: lidWingRMat,
      color: '#d4b88f',
      edgeColor: edgeCol,
      partGroup: 'flap',
      objectName: 'PIZZA_LidWingR',
      uvFaces: makePizzaUvBot(pXR, pXR + m.wingW, pYLidTop + 4, pYRearTop - 4),
    });

    // Lid front tuck flap (rounded corners + small centered semicircular catch tongue on self-locking variant)
    const lidFrontZClear = isSelfLock
      ? (m.T + zSep * 1.5) * pLidWings
      : (2 * m.T + zSep * 2) * pLidWings;
    const lidFrontMat = matMul(lidMat, matMul(matTranslate(0, 0, -m.lidW + lidFrontZClear), matRotX(wingRad)));
    if (isSelfLock) {
      const rC = m.lidCornerR;
      const hx = m.L / 2 - lidWingInset;
      const zEnd = -m.frontFlapH;
      const pts: Vec3[] = [];
      // Left straight -> rounded front-left corner
      for (let i = 0; i <= 5; i++) {
        const a = Math.PI + (i / 5) * (Math.PI * 0.5);
        pts.push({ x: -hx + rC + Math.cos(a) * rC, y: 0, z: zEnd + rC + Math.sin(a) * rC });
      }
      // Small centered semicircular catch tongue
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        pts.push({ x: Math.cos(a) * m.lidTongueR, y: 0, z: zEnd + Math.sin(a) * m.lidTongueR * 0.72 });
      }
      // Rounded front-right corner
      for (let i = 0; i <= 5; i++) {
        const a = Math.PI * 1.5 + (i / 5) * (Math.PI * 0.5);
        pts.push({ x: hx - rC + Math.cos(a) * rC, y: 0, z: zEnd + rC + Math.sin(a) * rC });
      }
      const lidFrontRootZ = -(m.T + 0.06) * pLidWings;
      pts.push({ x: hx, y: 0, z: lidFrontRootZ }, { x: -hx, y: 0, z: lidFrontRootZ });
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: lidFrontMat,
        color: '#d4b88f',
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: 'PIZZA_LidFrontFlap',
        poly3D: {
          top: pts,
          bot: pts.map((p) => ({ x: p.x, y: -m.T, z: p.z })),
          uvBot: pts.map((p) => toPizzaUv(p.x, pYLidTop + p.z)),
          wrapTarget: 'carton',
        },
      });
    } else {
      const stdPts: Array<[number, number]> = [
        [-m.L / 2 + 2, 0],
        [m.L / 2 - 2, 0],
        [m.L / 2 - 6, -m.frontFlapH],
        [-m.L / 2 + 6, -m.frontFlapH],
      ];
      slabs.push({
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        z0: 0,
        z1: 0,
        m: lidFrontMat,
        color: '#d4b88f',
        edgeColor: edgeCol,
        partGroup: 'flap',
        objectName: 'PIZZA_LidFrontFlap',
        poly3D: {
          bot: stdPts.map(([px, pz]) => ({ x: px, y: -m.T, z: pz })),
          top: stdPts.map(([px, pz]) => ({ x: px, y: 0, z: pz })),
          uvBot: stdPts.map(([px, pz]) => toPizzaUv(px, pYLidTop + pz)),
          wrapTarget: 'carton',
        },
      });
    }

    return {
      slabs,
      hinges,
      sceneScaleRef: Math.max(m.totalBlankW * 0.85, m.totalBlankH * 0.72, 320),
      wallFoldRad: wallRad,
      flapFoldRad: lidRad,
      cavityRootTransform: matTranslate(0, m.T, 0),
      compartmentSeatProgress: pBaseWalls,
    };
  }

  if (params.style === 'gable') {
    const m = computeGableMetrics(params);
    const gT = m.T;

    // Clash-free sequential fold hierarchy (0..100%):
    // 1. Glue flap tucks inward first (0..8%) before Left wall sweeps cleanly over it (16..24%)
    // 2. Box stands upright (22..32%)
    // 3. Bottom flaps close strictly layered: Side flaps (32..38%) -> Back main (38..43%) -> Front main (43..48%)
    // 4. Compartment seats into open top (48..60%)
    // 5. Front & Back sloped roofs meet at ridge (60..76%) while handle panels stand upright back-to-back (62..78%)
    // 6. Side end triangles fold inward LAST (78..98%), sliding tall vertical slits cleanly over BOTH lock horns
    const pGlue = easeInOut(simProgress / 8);
    const pRight = easeInOut((simProgress - 2) / 8);
    const pBack = easeInOut((simProgress - 8) / 8);
    const pLeft = easeInOut((simProgress - 16) / 8);
    const pStand = easeInOut((simProgress - 22) / 10);
    const pBotSide = easeInOut((simProgress - 32) / 6);
    const pBotMainBack = easeInOut((simProgress - 38) / 5);
    const pBotMainFront = easeInOut((simProgress - 43) / 5);
    const pRoof = easeInOut((simProgress - 60) / 16);
    const pHandle = easeInOut((simProgress - 62) / 16);
    const pEndTri = easeInOut((simProgress - 78) / 20);

    const rightRad = pRight * (Math.PI / 2);
    const backRad = pBack * (Math.PI / 2);
    const leftRad = pLeft * (Math.PI / 2);
    const glueRad = pGlue * (Math.PI / 2);
    const standRad = pStand * (Math.PI / 2);
    const botSideRad = pBotSide * (Math.PI / 2);
    const botMainBackRad = pBotMainBack * (Math.PI / 2);
    const botMainFrontRad = pBotMainFront * (Math.PI / 2);

    // Roof inward run leaves >= 2*T + 0.24mm clearance between Front & Back handle inner faces
    const effHalfRun = Math.max(4, m.pSide / 2 - gT - 0.12);
    const effRoofTiltRad = Math.asin(Math.min(0.99, effHalfRun / Math.max(1, m.gableSlant)));
    const effEndTiltRad = Math.atan2(Math.max(2, m.roofTaper - 0.15), m.gableRise);
    const roofFoldRad = effRoofTiltRad * pRoof;
    const handleFoldRad = effRoofTiltRad * pHandle;
    const endTriFoldRad = effEndTiltRad * pEndTri;

    const bodyZ0 = -m.bodyH / 2;
    const bodyZ1 = m.bodyH / 2;

    const cartonCol = '#F1F5F9';
    const cartonEdge = '#475569';
    const roofCol = '#E2E8F0';
    const handleCol = '#DBEAFE';
    const handleEdge = '#1D4ED8';
    const rootTransform = matMul(matTranslate(0, 0, (m.pSide / 2) * pStand), matRotX(standRad));

    const toGableUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + m.totalW / 2) / m.totalW,
      (yMm + m.totalH / 2) / m.totalH,
    ];
    const makeGableUv = (
      u0: number,
      u1: number,
      v0: number,
      v1: number
    ): Partial<Record<1, FaceUvSpec>> => ({
      1: {
        target: 'carton',
        corners: [
          toGableUv(u0, v0),
          toGableUv(u0, v1),
          toGableUv(u1, v1),
          toGableUv(u1, v0),
        ],
      },
    });

    const sampleGableFillet = (
      pts: Array<[number, number]>,
      radii: number[],
      closed: boolean,
      arcSteps = 6
    ): Array<[number, number]> => {
      const n = pts.length;
      if (n < 3) return pts;
      const out: Array<[number, number]> = [];
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const r = radii[i] ?? 0;
        if (r <= 0.05 || (!closed && (i === 0 || i === n - 1))) {
          out.push(p);
          continue;
        }
        const prev = pts[(i - 1 + n) % n];
        const next = pts[(i + 1) % n];
        const v1x = prev[0] - p[0];
        const v1y = prev[1] - p[1];
        const v2x = next[0] - p[0];
        const v2y = next[1] - p[1];
        const l1 = Math.hypot(v1x, v1y);
        const l2 = Math.hypot(v2x, v2y);
        if (l1 < 1e-4 || l2 < 1e-4) {
          out.push(p);
          continue;
        }
        const u1x = v1x / l1;
        const u1y = v1y / l1;
        const u2x = v2x / l2;
        const u2y = v2y / l2;
        const theta = Math.acos(Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y)));
        if (theta < 0.02 || theta > Math.PI - 0.02) {
          out.push(p);
          continue;
        }
        const halfTan = Math.tan(theta / 2);
        const d = Math.min(0.45 * Math.min(l1, l2), r / halfTan);
        const rEff = d * halfTan;
        const t1x = p[0] + u1x * d;
        const t1y = p[1] + u1y * d;
        const bx = u1x + u2x;
        const by = u1y + u2y;
        const bLen = Math.hypot(bx, by) || 1;
        const distC = rEff / Math.sin(theta / 2);
        const fcx = p[0] + (bx / bLen) * distC;
        const fcy = p[1] + (by / bLen) * distC;
        const a1 = Math.atan2(t1y - fcy, t1x - fcx);
        let diff = Math.atan2(p[1] + u2y * d - fcy, p[0] + u2x * d - fcx) - a1;
        while (diff <= -Math.PI) diff += 2 * Math.PI;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        for (let s = 0; s <= arcSteps; s++) {
          const ang = a1 + (diff * s) / arcSteps;
          out.push([fcx + Math.cos(ang) * rEff, fcy + Math.sin(ang) * rEff]);
        }
      }
      return out;
    };

    // Builds an XZ-planar polygon slab extruded downward (top=0 outer/+Y face, bot=-T inner face) directly from sheet pts
    const makeSheetPolySlab = (opts: {
      sheetPts: Array<[number, number]>;
      xRef: number;
      yRef: number;
      m: Mat4;
      color: string;
      edgeColor: string;
      partGroup: SlabSpec['partGroup'];
      objectName: string;
    }): SlabSpec => {
      let ring = opts.sheetPts.map(([sx, sy]) => ({
        xz: [sx - opts.xRef, sy - opts.yRef] as [number, number],
        uv: toGableUv(sx, sy),
      }));
      // Ensure CCW in (x, z) so (p1-p0)x(p2-p0) points +Y outward on top(y=0)
      let area2 = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i].xz;
        const b = ring[(i + 1) % ring.length].xz;
        area2 += a[0] * b[1] - b[0] * a[1];
      }
      if (area2 > 0) {
        ring = [...ring].reverse();
      }
      const topPts = ring.map((r) => ({ x: r.xz[0], y: 0, z: r.xz[1] }));
      const botPts = ring.map((r) => ({ x: r.xz[0], y: -gT, z: r.xz[1] }));
      const uvTop = ring.map((r) => r.uv);
      let x0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let z1 = -Infinity;
      for (const p of topPts) {
        if (p.x < x0) x0 = p.x;
        if (p.z < z0) z0 = p.z;
        if (p.x > x1) x1 = p.x;
        if (p.z > z1) z1 = p.z;
      }
      return {
        x0,
        x1,
        y0: -gT,
        y1: 0,
        z0,
        z1,
        m: opts.m,
        color: opts.color,
        edgeColor: opts.edgeColor,
        partGroup: opts.partGroup,
        objectName: opts.objectName,
        poly3D: {
          bot: botPts,
          top: topPts,
          uvTop,
          wrapTarget: 'carton',
        },
      };
    };

    const frontMidSheetX = (m.x1 + m.x2) / 2;
    const sheetMidBodyY = (m.yEavesTop + m.yBotCrease) / 2;

    // 1. Front Wall Panel (with optional front preview window)
    const frontWallSlab: SlabSpec = {
      x0: -m.pMain / 2,
      x1: m.pMain / 2,
      y0: -gT,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rootTransform,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'GABLE_01_Front',
      uvFaces: makeGableUv(m.x1, m.x2, m.yEavesTop, m.yBotCrease),
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
      attachWindowCutoutToSlab(frontWallSlab, params, m.pMain, m.bodyH, {
        cx: 0,
        cz: 0,
      });
    }
    allSlabs.push(frontWallSlab);

    // 2. Side Glue Flap (Left edge of Front, folds inside Left Wall)
    if (m.glueLap > 0) {
      const glueMat = matMul(
        rootTransform,
        matMul(
          matTranslate(-m.pMain / 2 + (gT + zSep) * pGlue, -(gT + zSep * 0.5) * pGlue, 0),
          matRotZ(glueRad)
        )
      );
      allSlabs.push(
        makeSheetPolySlab({
          sheetPts: [
            [m.x1, m.yEavesTop],
            [m.x0, m.yEavesTop + m.glueTaper],
            [m.x0, m.yBotCrease - m.glueTaper],
            [m.x1, m.yBotCrease],
          ],
          xRef: m.x1,
          yRef: sheetMidBodyY,
          m: glueMat,
          color: flapCol,
          edgeColor: '#B45309',
          partGroup: 'flap',
          objectName: 'GABLE_01_GlueFlap',
        })
      );
      allHinges.push({
        a: { x: -m.pMain / 2, y: 0, z: bodyZ0 },
        b: { x: -m.pMain / 2, y: 0, z: bodyZ1 },
        m: rootTransform,
        color: '#2563EB',
      });
    }

    // 3. Right Side Panel
    const rightMat = matMul(
      rootTransform,
      matMul(matTranslate(m.pMain / 2, 0, 0), matRotZ(-rightRad))
    );
    allSlabs.push({
      x0: (gT + 0.08) * pRight,
      x1: m.pSide - (gT + 0.08) * pBack,
      y0: -gT,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: rightMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'GABLE_01_Right',
      uvFaces: makeGableUv(m.x2, m.x3, m.yEavesTop, m.yBotCrease),
    });
    allHinges.push({
      a: { x: m.pMain / 2, y: 0, z: bodyZ0 },
      b: { x: m.pMain / 2, y: 0, z: bodyZ1 },
      m: rootTransform,
      color: '#2563EB',
    });

    // 4. Back Wall Panel
    const backMat = matMul(
      rightMat,
      matMul(matTranslate(m.pSide, 0, 0), matRotZ(-backRad))
    );
    allSlabs.push({
      x0: 0,
      x1: m.pMain,
      y0: -gT,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: backMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'GABLE_01_Back',
      uvFaces: makeGableUv(m.x3, m.x4, m.yEavesTop, m.yBotCrease),
    });
    allHinges.push({
      a: { x: m.pSide, y: 0, z: bodyZ0 },
      b: { x: m.pSide, y: 0, z: bodyZ1 },
      m: rightMat,
      color: '#2563EB',
    });

    // 5. Left Side Panel
    const leftMat = matMul(
      backMat,
      matMul(matTranslate(m.pMain, 0, 0), matRotZ(-leftRad))
    );
    allSlabs.push({
      x0: (gT + 0.08) * pLeft,
      x1: m.pSide - (gT + 0.08) * pLeft,
      y0: -gT,
      y1: 0,
      z0: bodyZ0,
      z1: bodyZ1,
      m: leftMat,
      color: cartonCol,
      edgeColor: cartonEdge,
      partGroup: 'base',
      objectName: 'GABLE_01_Left',
      uvFaces: makeGableUv(m.x4, m.x5, m.yEavesTop, m.yBotCrease),
    });
    allHinges.push({
      a: { x: m.pMain, y: 0, z: bodyZ0 },
      b: { x: m.pMain, y: 0, z: bodyZ1 },
      m: backMat,
      color: '#2563EB',
    });

    // 6. Crash-Lock Bottom Flaps (Front outer face sits flush at y=-bodyH/2; Back & Side tuck cleanly inside)
    const botSideTrim = (gT + 0.08) * pBotSide;
    const rightBotMat = matMul(
      rightMat,
      matMul(matTranslate(0, 0, bodyZ1 - (2 * gT + zSep * 2) * pBotSide), matRotX(botSideRad))
    );
    allSlabs.push(
      makeSheetPolySlab({
        sheetPts: [
          [m.x2 + Math.max(0.4, botSideTrim), m.yBotCrease + botSideTrim],
          [m.x3 - botSideTrim, m.yBotCrease + botSideTrim],
          [m.x3 - Math.max(m.botSideChamfer, botSideTrim), m.yBotSideEdge],
          [m.x2 + Math.max(0.8, botSideTrim), m.yBotSideEdge],
        ],
        xRef: m.x2,
        yRef: m.yBotCrease,
        m: rightBotMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'GABLE_01_BottomFlaps',
      })
    );

    const leftBotMat = matMul(
      leftMat,
      matMul(matTranslate(0, 0, bodyZ1 - (2 * gT + zSep * 2) * pBotSide), matRotX(botSideRad))
    );
    allSlabs.push(
      makeSheetPolySlab({
        sheetPts: [
          [m.x4 + Math.max(0.4, botSideTrim), m.yBotCrease + botSideTrim],
          [m.x5 - botSideTrim, m.yBotCrease + botSideTrim],
          [m.x5 - Math.max(m.botSideChamfer, botSideTrim), m.yBotSideEdge],
          [m.x4 + Math.max(0.8, botSideTrim), m.yBotSideEdge],
        ],
        xRef: m.x4,
        yRef: m.yBotCrease,
        m: leftBotMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: 'GABLE_01_BottomFlaps',
      })
    );

    const notchMid3 = m.x4 - m.botNotchApexOffsetFromRight;
    const botBackTrim = (gT + 0.08) * pBotMainBack;
    const backBotMat = matMul(
      backMat,
      matMul(matTranslate(0, 0, bodyZ1 - (gT + zSep) * pBotMainBack), matRotX(botMainBackRad))
    );
    allSlabs.push(
      makeSheetPolySlab({
        sheetPts: [
          [m.x3 + botBackTrim, m.yBotCrease + botBackTrim],
          [m.x4 - botBackTrim, m.yBotCrease + botBackTrim],
          [m.x4 - Math.max(0.3, botBackTrim), m.yBotMainEdge],
          [notchMid3 + m.botNotchSpan * 0.5, m.yBotMainEdge],
          [notchMid3, m.yBotMainEdge - m.botNotchDepth],
          [notchMid3 - m.botNotchSpan * 0.5, m.yBotMainEdge],
          [m.x3 + Math.max(0.3, botBackTrim), m.yBotMainEdge],
        ],
        xRef: m.x3,
        yRef: m.yBotCrease,
        m: backBotMat,
        color: roofCol,
        edgeColor: cartonEdge,
        partGroup: 'base',
        objectName: 'GABLE_01_BottomLock',
      })
    );
    allHinges.push({
      a: { x: m.pMain, y: 0.1, z: 0 },
      b: { x: notchMid3 - m.x3, y: 0.1, z: m.botMainH - m.botNotchDepth },
      m: backBotMat,
      color: '#2563EB',
    });

    const notchMid1 = m.x2 - m.botNotchApexOffsetFromRight;
    const botFrontTrim = (gT + 0.08) * pBotMainFront;
    const frontBotMat = matMul(
      rootTransform,
      matMul(matTranslate(0, 0, bodyZ1), matRotX(botMainFrontRad))
    );
    allSlabs.push(
      makeSheetPolySlab({
        sheetPts: [
          [m.x1 + botFrontTrim, m.yBotCrease + botFrontTrim],
          [m.x2 - botFrontTrim, m.yBotCrease + botFrontTrim],
          [m.x2 - Math.max(0.3, botFrontTrim), m.yBotMainEdge],
          [notchMid1 + m.botNotchSpan * 0.5, m.yBotMainEdge],
          [notchMid1, m.yBotMainEdge - m.botNotchDepth],
          [notchMid1 - m.botNotchSpan * 0.5, m.yBotMainEdge],
          [m.x1 + Math.max(0.3, botFrontTrim), m.yBotMainEdge],
        ],
        xRef: frontMidSheetX,
        yRef: m.yBotCrease,
        m: frontBotMat,
        color: roofCol,
        edgeColor: cartonEdge,
        partGroup: 'base',
        objectName: 'GABLE_01_BottomLock',
      })
    );
    allHinges.push({
      a: { x: m.pMain / 2, y: 0.1, z: 0 },
      b: { x: notchMid1 - frontMidSheetX, y: 0.1, z: m.botMainH - m.botNotchDepth },
      m: frontBotMat,
      color: '#2563EB',
    });

    // 7. Left & Right Rounded Triangular End Roofs (with vertical handle-locking slits)
    const buildEndTriangle = (
      wallMat: Mat4,
      sheetLeftX: number,
      sheetRightX: number,
      objName: string
    ) => {
      const triMat = matMul(
        wallMat,
        matMul(matTranslate(0, 0, bodyZ0), matRotX(-endTriFoldRad))
      );
      const midSheetX = (sheetLeftX + sheetRightX) / 2;
      const triRaw: Array<[number, number]> = [
        [sheetLeftX, m.yEavesTop],
        [sheetRightX, m.yEavesTop],
        [midSheetX, m.yEavesTop - m.triApexH],
      ];
      const triFilleted = sampleGableFillet(triRaw, [0, 0, m.triApexR], true, 6);
      const triSlab = makeSheetPolySlab({
        sheetPts: triFilleted,
        xRef: sheetLeftX,
        yRef: m.yEavesTop,
        m: triMat,
        color: flapCol,
        edgeColor: '#B45309',
        partGroup: 'flap',
        objectName: objName,
      });
      triSlab.rectHoles = [
        {
          x: m.pSide / 2,
          z: -m.triSlotDistFromEaves - m.triSlotH / 2,
          w: m.triSlotW,
          d: m.triSlotH,
        },
      ];
      allSlabs.push(triSlab);
      allHinges.push({
        a: { x: 0, y: 0, z: bodyZ0 },
        b: { x: m.pSide, y: 0, z: bodyZ0 },
        m: wallMat,
        color: '#2563EB',
      });
    };

    buildEndTriangle(rightMat, m.x2, m.x3, 'GABLE_01_EndTriangleR');
    buildEndTriangle(leftMat, m.x4, m.x5, 'GABLE_01_EndTriangleL');

    // 8. Front & Back Sloped Roofs + Handle Panels (with Pill Cutout & Locking Ears)
    const buildRoofAndHandle = (
      wallMat: Mat4,
      panelL: number,
      panelR: number,
      xRef: number,
      isFront: boolean
    ) => {
      const roofMat = matMul(
        wallMat,
        matMul(matTranslate(0, 0, bodyZ0), matRotX(-roofFoldRad))
      );
      const ridgeL = panelL + m.roofTaper;
      const ridgeR = panelR - m.roofTaper;
      const roofSlab = makeSheetPolySlab({
        sheetPts: [
          [panelL, m.yEavesTop],
          [panelR, m.yEavesTop],
          [ridgeR, m.yRidgeTop],
          [ridgeL, m.yRidgeTop],
        ],
        xRef,
        yRef: m.yEavesTop,
        m: roofMat,
        color: roofCol,
        edgeColor: cartonEdge,
        partGroup: 'lid',
        objectName: isFront ? 'GABLE_01_FrontRoof' : 'GABLE_01_BackRoof',
      });

      if (
        isFront &&
        params.windowEnabled &&
        (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top'
      ) {
        attachWindowCutoutToSlab(roofSlab, params, m.ridgeW, m.gableSlant, {
          cx: 0,
          cz: -m.gableSlant / 2,
        });
      }
      allSlabs.push(roofSlab);
      allHinges.push({
        a: { x: panelL - xRef, y: 0, z: bodyZ0 },
        b: { x: panelR - xRef, y: 0, z: bodyZ0 },
        m: wallMat,
        color: '#2563EB',
      });

      // Carry Handle Panel hinged at Ridge (bold rounded lock horns match reference dieline)
      const handleMat = matMul(
        roofMat,
        matMul(matTranslate(0, 0, -m.gableSlant), matRotX(handleFoldRad))
      );
      const hornBaseY = m.yRidgeTop - m.hornShoulderH;
      const handleRaw: Array<[number, number]> = [
        [ridgeL, m.yRidgeTop],
        [ridgeR, m.yRidgeTop],
        [ridgeR, hornBaseY],
        [ridgeR + m.earStepOut, m.yHandleTop],
        [ridgeR - m.notchInset, m.yHandleBar],
        [ridgeL + m.notchInset, m.yHandleBar],
        [ridgeL - m.earStepOut, m.yHandleTop],
        [ridgeL, hornBaseY],
      ];
      const { neckR, tipR, valleyR } = computeGableHornRadii(m);
      const handleRadii = [0, 0, neckR, tipR, valleyR, valleyR, tipR, neckR];
      const handleFilleted = sampleGableFillet(handleRaw, handleRadii, true, 10);
      const handleSlab = makeSheetPolySlab({
        sheetPts: handleFilleted,
        xRef,
        yRef: m.yRidgeTop,
        m: handleMat,
        color: handleCol,
        edgeColor: handleEdge,
        partGroup: 'lid',
        objectName: isFront ? 'GABLE_01_FrontHandle' : 'GABLE_01_BackHandle',
      });
      handleSlab.rectHoles = [
        {
          x: (panelL + panelR) / 2 - xRef,
          z: -m.handHoleCenterOffset,
          w: m.handHoleW,
          d: m.handHoleH,
          r: m.handHoleR,
        },
      ];
      allSlabs.push(handleSlab);
      allHinges.push({
        a: { x: ridgeL - xRef, y: 0, z: -m.gableSlant },
        b: { x: ridgeR - xRef, y: 0, z: -m.gableSlant },
        m: roofMat,
        color: '#2563EB',
      });
    };

    buildRoofAndHandle(rootTransform, m.x1, m.x2, frontMidSheetX, true);
    buildRoofAndHandle(backMat, m.x3, m.x4, m.x3, false);

    // 9. Compartment Insert Pick & Place (seats cleanly while roof is open: 48..60%)
    const compPadX = -(m.totalW * 0.5 + params.length * 0.5 + 32);
    const compPos = stagedPickPlace(
      simProgress,
      48,
      52,
      56,
      60,
      { x: compPadX, y: -m.bodyH / 2 + 3 * gT + 0.12, z: 0 },
      { x: 0, y: -m.bodyH / 2 + 3 * gT + 0.12, z: 0 },
      m.bodyH / 2 + 28
    );

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(m.totalW * 0.72, m.bodyH + m.gableRise + m.handleH + 80, 260),
      wallFoldRad: Math.max(rightRad, leftRad),
      flapFoldRad: roofFoldRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'telescoping') {
    const baseOuterL = params.length + 2 * T;
    const baseOuterW = params.width + 2 * T;
    const baseOuterH = params.height + T;

    const lidInnerOffset = T + wT + clear;
    const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
    const lidInnerW = params.width + 2 * lidInnerOffset;
    const lidOuterL = lidInnerL + 2 * T;
    const lidOuterH = params.lidHeight + T;

    // Review layout on Y=0: Base centered at (0,0,0), Compartment on left (-X), Lid on right (+X)
    const baseFlatHalfL = baseOuterL * 0.5 + baseOuterH;
    const lidFlatHalfL = lidOuterL * 0.5 + lidOuterH;
    const lidFlatX = baseFlatHalfL + lidFlatHalfL + 36;
    const compFlatX = -(baseFlatHalfL + params.length * 0.5 + 36);

    const baseTray = buildFoldingTray({
      rootTransform: matTranslate(0, 0, 0),
      innerL: params.length,
      innerW: params.width,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      flapOrientation: 'east-west',
      wallFoldRad,
      longWallFoldRad,
      shortWallFoldRad,
      flapFoldRad,
      boardColor: '#E2E8F0',
      flapColor: flapCol,
      edgeColor: '#475569',
      partGroup: 'base',
      objectPrefix: 'BASE_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...baseTray.slabs);
    allHinges.push(...baseTray.hinges);

    // Compartment: lifts 90° UP -> travels horizontally along +X -> drops 90° DOWN into base
    const compClearY = baseOuterH + 22;
    const compPos = stagedPickPlace(
      simProgress,
      52,
      58,
      67,
      74,
      { x: compFlatX, y: 0, z: 0 },
      { x: 0, y: T, z: 0 },
      compClearY
    );

    // Lid: lifts 90° UP -> travels horizontally along -X (flipping 180° upright cleanly clear of base) -> drops 90° DOWN onto box
    const lidClearY = baseOuterH + lidOuterH + 30;
    const lidTargetY = baseOuterH + wT + clear;
    const lidPos = stagedPickPlace(
      simProgress,
      72,
      78,
      90,
      100,
      { x: lidFlatX, y: 0, z: 0 },
      { x: 0, y: lidTargetY, z: 0 },
      lidClearY
    );
    const lidFlipRad = lidPos.pTravel * Math.PI;
    const lidRoot = matMul(matTranslate(lidPos.x, lidPos.y, lidPos.z), matRotX(lidFlipRad));

    const lidTray = buildFoldingTray({
      rootTransform: lidRoot,
      innerL: lidInnerL,
      innerW: lidInnerW,
      innerH: params.lidHeight,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      flapOrientation: 'north-south',
      wallFoldRad,
      longWallFoldRad,
      shortWallFoldRad,
      flapFoldRad,
      boardColor: '#DBEAFE',
      flapColor: showFlapsHighlight ? '#BFDBFE' : '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectPrefix: 'LID_01',
      wrapTarget: 'lid',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: true,
    });
    if (params.windowEnabled) {
      const lidOuterL = lidInnerL + 2 * T;
      const lidOuterW = lidInnerW + 2 * T;
      const lidWallH = params.lidHeight + T;
      const activeWinPanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
      const targetSlab = lidTray.slabs.find((_, i) => i === (activeWinPanel === 'top' ? 0 : 2));
      if (targetSlab) {
        if (activeWinPanel === 'top') {
          attachWindowCutoutToSlab(targetSlab, params, lidOuterL, lidOuterW, {
            cx: 0,
            cz: 0,
            invertZ: true,
          });
        } else {
          attachWindowCutoutToSlab(targetSlab, params, lidOuterL, lidWallH, {
            cx: 0,
            cz: lidWallH / 2,
          });
        }
      }
    }
    allSlabs.push(...lidTray.slabs);
    allHinges.push(...lidTray.hinges);

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(
        baseOuterL + lidOuterL + baseOuterH * 2 + 60,
        baseOuterW + baseOuterH * 2 + 40,
        280
      ),
      wallFoldRad,
      flapFoldRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'shoulder') {
    const neckWrapClear = wT + clear * 0.5;
    const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseOuterL = baseInnerL + 2 * T;
    const baseOuterW = baseInnerW + 2 * T;
    const baseOuterH = params.height + T;
    const lidOuterH = params.lidHeight + T;
    const neckH = Math.max(15, params.height + params.shoulderReveal + params.lidHeight - 2.5);

    const baseFlatHalfL = baseOuterL * 0.5 + baseOuterH;
    const baseFlatHalfW = baseOuterW * 0.5 + baseOuterH;
    const neckFlatX = -(baseFlatHalfL + params.length * 0.5 + neckH + 34);
    const lidFlatX = +(baseFlatHalfL + baseOuterL * 0.5 + lidOuterH + 34);
    const compFlatZ = +(baseFlatHalfW + params.width * 0.5 + 34);

    // Base stays grounded at origin
    const baseTray = buildFoldingTray({
      rootTransform: matTranslate(0, 0, 0),
      innerL: baseInnerL,
      innerW: baseInnerW,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      flapOrientation: 'east-west',
      wallFoldRad,
      longWallFoldRad,
      shortWallFoldRad,
      flapFoldRad,
      boardColor: '#E2E8F0',
      flapColor: flapCol,
      edgeColor: '#475569',
      partGroup: 'base',
      objectPrefix: 'BASE_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...baseTray.slabs);
    allHinges.push(...baseTray.hinges);

    // Neck: lifts 90° UP -> travels horizontally from -X to 0 -> drops 90° DOWN into Base
    const neckPos = stagedPickPlace(
      simProgress,
      50,
      55,
      62,
      68,
      { x: neckFlatX, y: 0, z: 0 },
      { x: 0, y: T, z: 0 },
      baseOuterH + 24
    );
    const neckTray = buildFoldingTray({
      rootTransform: matTranslate(neckPos.x, neckPos.y, neckPos.z),
      innerL: params.length,
      innerW: params.width,
      innerH: neckH,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      flapOrientation: 'east-west',
      wallFoldRad,
      longWallFoldRad,
      shortWallFoldRad,
      flapFoldRad,
      boardColor: '#FEF3C7',
      flapColor: '#FDE68A',
      edgeColor: '#B45309',
      partGroup: 'neck',
      objectPrefix: 'NECK_01',
      wrapTarget: 'neck',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...neckTray.slabs);
    allHinges.push(...neckTray.hinges);

    // Compartment / Foam: lifts 90° UP -> travels along -Z over Neck -> drops 90° DOWN inside Neck
    const compPos = stagedPickPlace(
      simProgress,
      66,
      71,
      77,
      82,
      { x: 0, y: 0, z: compFlatZ },
      { x: 0, y: 2 * T, z: 0 },
      T + neckH + 26
    );

    // Lid: lifts 90° UP -> travels horizontally while flipping 180° -> drops 90° DOWN onto Shoulder
    const lidTargetY = baseOuterH + params.shoulderReveal + lidOuterH;
    const lidPos = stagedPickPlace(
      simProgress,
      80,
      85,
      93,
      100,
      { x: lidFlatX, y: 0, z: 0 },
      { x: 0, y: lidTargetY, z: 0 },
      lidTargetY + 32
    );
    const lidFlipRad = lidPos.pTravel * Math.PI;
    const lidTray = buildFoldingTray({
      rootTransform: matMul(matTranslate(lidPos.x, lidPos.y, lidPos.z), matRotX(lidFlipRad)),
      innerL: baseInnerL,
      innerW: baseInnerW,
      innerH: params.lidHeight,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      flapOrientation: 'north-south',
      wallFoldRad,
      longWallFoldRad,
      shortWallFoldRad,
      flapFoldRad,
      boardColor: '#DBEAFE',
      flapColor: showFlapsHighlight ? '#BFDBFE' : '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectPrefix: 'LID_01',
      wrapTarget: 'lid',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: true,
    });
    if (params.windowEnabled) {
      const shOuterL = baseInnerL + 2 * T;
      const shOuterW = baseInnerW + 2 * T;
      const shLidWallH = params.lidHeight + T;
      const activeWinPanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
      const targetSlab = lidTray.slabs.find((_, i) => i === (activeWinPanel === 'top' ? 0 : 2));
      if (targetSlab) {
        if (activeWinPanel === 'top') {
          attachWindowCutoutToSlab(targetSlab, params, shOuterL, shOuterW, {
            cx: 0,
            cz: 0,
            invertZ: true,
          });
        } else {
          attachWindowCutoutToSlab(targetSlab, params, shOuterL, shLidWallH, {
            cx: 0,
            cz: shLidWallH / 2,
          });
        }
      }
    }
    allSlabs.push(...lidTray.slabs);
    allHinges.push(...lidTray.hinges);

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(baseOuterL * 2.6 + baseOuterH * 2, baseOuterW * 2.2, 320),
      wallFoldRad,
      flapFoldRad,
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  if (params.style === 'magnetic') {
    const trayOuterL = params.length + 2 * T;
    const trayOuterW = params.width + 2 * T;
    const trayOuterH = params.height + T;
    const lip = Math.max(4.0, T + 2 * wT + clear + 1.2);
    const coverL = trayOuterL + 2 * lip;
    const coverW = trayOuterW + lip;
    const spineW = trayOuterH + 2 * T + 2 * wT + clear;
    const flapW = Math.max(25, params.magneticFlap);
    const hingeGutter = Math.max(3.2, 2 * T + 0.6);
    const wrapBridgeT = Math.max(0.4, wT * 2.4);

    // Book Case panels stay anchored at X = 0, flat along -Z at 0%
    const trayFlatX = coverL * 0.5 + trayOuterL * 0.5 + trayOuterH + 34;
    const compFlatX = -(coverL * 0.5 + params.length * 0.5 + 34);
    const seatedTrayZ = -coverW * 0.5 + trayOuterW * 0.5 + wT;

    const pTrayLong = easeInOut(simProgress / 18);
    const pTrayFlap = easeInOut((simProgress - 16) / 16);
    const pTrayShort = easeInOut((simProgress - 32) / 18);

    // Inner Tray: lifts 90° UP from +X pad -> travels over BackCover (flush to Spine) -> drops 90° DOWN onto BackCover
    const trayPos = stagedPickPlace(
      simProgress,
      50,
      54,
      61,
      66,
      { x: trayFlatX, y: 0, z: 0 },
      { x: 0, y: T, z: seatedTrayZ },
      trayOuterH + 24
    );

    const innerTray = buildFoldingTray({
      rootTransform: matTranslate(trayPos.x, trayPos.y, trayPos.z),
      innerL: params.length,
      innerW: params.width,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      wallFoldRad: ((pTrayLong + pTrayShort) * 0.5) * (Math.PI / 2),
      longWallFoldRad: pTrayLong * (Math.PI / 2),
      shortWallFoldRad: pTrayShort * (Math.PI / 2),
      flapFoldRad: pTrayFlap * (Math.PI / 2),
      boardColor: '#E2E8F0',
      flapColor: flapCol,
      edgeColor: '#475569',
      partGroup: 'base',
      objectPrefix: 'TRAY_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...innerTray.slabs);
    allHinges.push(...innerTray.hinges);

    // Compartment / Foam: lifts 90° UP from -X pad -> travels over seated Inner Tray -> drops 90° inside
    const compPos = stagedPickPlace(
      simProgress,
      64,
      68,
      73,
      78,
      { x: compFlatX, y: 0, z: 0 },
      { x: 0, y: 2 * T, z: seatedTrayZ },
      trayOuterH + 30
    );

    const turnIn = params.wrapTurnIn;
    const totalCaseBoardH =
      coverW + hingeGutter + spineW + hingeGutter + coverW + hingeGutter + flapW;
    const caseSheetW = coverL + 2 * turnIn;
    const caseSheetH = totalCaseBoardH + 2 * turnIn;
    const cWy0 = -caseSheetH / 2;
    const cBx0 = -coverL / 2;
    const cBx1 = coverL / 2;
    const backY0 = cWy0 + turnIn;
    const backY1 = backY0 + coverW;
    const spineY0 = backY1 + hingeGutter;
    const spineY1 = spineY0 + spineW;
    const frontY0 = spineY1 + hingeGutter;
    const frontY1 = frontY0 + coverW;
    const flapY0 = frontY1 + hingeGutter;
    const flapY1 = flapY0 + flapW;
    const toCaseUv = (xMm: number, yMm: number): [number, number] => [
      (xMm + caseSheetW / 2) / caseSheetW,
      (yMm + caseSheetH / 2) / caseSheetH,
    ];

    const caseRoot = matTranslate(0, 0, 0);

    // 1. Back Cover
    allSlabs.push({
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: T,
      z0: -coverW / 2,
      z1: coverW / 2,
      m: caseRoot,
      color: '#CBD5E1',
      edgeColor: '#475569',
      partGroup: 'case',
      objectName: 'CASE_01_BookCover',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, backY0),
            toCaseUv(cBx1, backY0),
            toCaseUv(cBx1, backY1),
            toCaseUv(cBx0, backY1),
          ],
        },
      },
    });

    // Joined Hinge Liner #1 (BackCover <-> Spine): bridges gutter smoothly with zero floating gap
    const pSpine = easeInOut((simProgress - 28) / 28);
    const pFrontCover = easeInOut((simProgress - 78) / 12);
    const pMagFlap = easeInOut((simProgress - 90) / 10);

    const spineAngle = pSpine * (Math.PI / 2);
    const hinge1Span = hingeGutter * (1 - pSpine) + T * pSpine;
    allSlabs.push({
      x0: -coverL / 2 + 0.06 * pSpine,
      x1: coverL / 2 - 0.06 * pSpine,
      y0: -(wrapBridgeT + 0.04) * pSpine,
      y1: -0.04 * pSpine + wrapBridgeT * (1 - pSpine),
      z0: -coverW / 2 - hinge1Span,
      z1: -coverW / 2,
      m: caseRoot,
      color: '#94A3B8',
      edgeColor: '#64748B',
      partGroup: 'case',
      objectName: 'CASE_01_HingeLiner',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, backY1),
            toCaseUv(cBx1, backY1),
            toCaseUv(cBx1, spineY0),
            toCaseUv(cBx0, spineY0),
          ],
        },
      },
    });

    // 2. Spine (flush against BackCover -Z edge at p=1)
    const spineMat = matMul(
      caseRoot,
      matMul(matTranslate(0, 0, -coverW / 2 - hinge1Span), matRotX(spineAngle))
    );
    const spineSlab: SlabSpec = {
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: T,
      z0: -spineW,
      z1: 0,
      m: spineMat,
      color: '#94A3B8',
      edgeColor: '#334155',
      partGroup: 'case',
      objectName: 'CASE_01_BookCover',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, spineY1),
            toCaseUv(cBx1, spineY1),
            toCaseUv(cBx1, spineY0),
            toCaseUv(cBx0, spineY0),
          ],
        },
      },
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
      attachWindowCutoutToSlab(spineSlab, params, coverL, spineW, {
        cx: 0,
        cz: -spineW / 2,
        invertZ: true,
      });
    }
    allSlabs.push(spineSlab);

    // Joined Hinge Liner #2 (Spine <-> FrontCover): tracks exact vector from Spine outer edge to FrontCover hinge
    const frontAngle = pFrontCover * (Math.PI / 2);
    const h2Dy = pFrontCover * T;
    const h2Dz = hingeGutter * (1 - pFrontCover);
    const h2Len = Math.max(0.4, Math.hypot(h2Dy, h2Dz));
    const h2Pitch = Math.atan2(h2Dy, h2Dz);
    const h2Mat = matMul(spineMat, matMul(matTranslate(0, 0, -spineW), matRotX(h2Pitch)));
    allSlabs.push({
      x0: -coverL / 2 + 0.06 * pFrontCover,
      x1: coverL / 2 - 0.06 * pFrontCover,
      y0: -(wrapBridgeT + 0.04) * pFrontCover,
      y1: -0.04 * pFrontCover + wrapBridgeT * (1 - pFrontCover),
      z0: -h2Len,
      z1: 0,
      m: h2Mat,
      color: '#94A3B8',
      edgeColor: '#64748B',
      partGroup: 'case',
      objectName: 'CASE_01_HingeLiner',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, frontY0),
            toCaseUv(cBx1, frontY0),
            toCaseUv(cBx1, spineY1),
            toCaseUv(cBx0, spineY1),
          ],
        },
      },
    });

    // 3. Front Cover
    const frontMat = matMul(
      spineMat,
      matMul(matTranslate(0, h2Dy, -spineW - h2Dz), matRotX(frontAngle))
    );
    const magFrontLidSlab: SlabSpec = {
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: T,
      z0: -coverW,
      z1: 0,
      m: frontMat,
      color: '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'case',
      objectName: 'CASE_01_FrontLid',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, frontY1),
            toCaseUv(cBx1, frontY1),
            toCaseUv(cBx1, frontY0),
            toCaseUv(cBx0, frontY0),
          ],
        },
      },
    };
    if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
      attachWindowCutoutToSlab(magFrontLidSlab, params, coverL, coverW, {
        cx: 0,
        cz: -coverW / 2,
        invertZ: true,
      });
    }
    allSlabs.push(magFrontLidSlab);

    // Joined Hinge Liner #3 (FrontCover <-> MagneticFlap)
    const flapAngle = pMagFlap * (Math.PI / 2);
    const h3Dy = pMagFlap * T;
    const h3Dz = hingeGutter * (1 - pMagFlap) + (T + 0.12) * pMagFlap;
    const h3Len = Math.max(0.4, Math.hypot(h3Dy, h3Dz));
    const h3Pitch = Math.atan2(h3Dy, h3Dz);
    const h3Mat = matMul(frontMat, matMul(matTranslate(0, 0, -coverW), matRotX(h3Pitch)));
    allSlabs.push({
      x0: -coverL / 2 + 0.06 * pMagFlap,
      x1: coverL / 2 - 0.06 * pMagFlap,
      y0: -(wrapBridgeT + 0.04) * pMagFlap,
      y1: -0.04 * pMagFlap + wrapBridgeT * (1 - pMagFlap),
      z0: -h3Len,
      z1: 0,
      m: h3Mat,
      color: '#94A3B8',
      edgeColor: '#64748B',
      partGroup: 'case',
      objectName: 'CASE_01_HingeLiner',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, flapY0),
            toCaseUv(cBx1, flapY0),
            toCaseUv(cBx1, frontY1),
            toCaseUv(cBx0, frontY1),
          ],
        },
      },
    });

    // 4. Magnetic Flap
    const flapMat = matMul(
      frontMat,
      matMul(matTranslate(0, h3Dy, -coverW - h3Dz), matRotX(flapAngle))
    );
    allSlabs.push({
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: T,
      z0: -flapW,
      z1: 0,
      m: flapMat,
      color: '#BFDBFE',
      edgeColor: '#1D4ED8',
      partGroup: 'flap',
      objectName: 'CASE_01_MagneticFlap',
      uvFaces: {
        0: {
          target: 'case',
          corners: [
            toCaseUv(cBx0, flapY1),
            toCaseUv(cBx1, flapY1),
            toCaseUv(cBx1, flapY0),
            toCaseUv(cBx0, flapY0),
          ],
        },
      },
    });

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(coverL + trayOuterL + trayOuterH * 2 + 60, totalCaseBoardH + 40, 320),
      wallFoldRad: ((pTrayLong + pTrayShort) * 0.5) * (Math.PI / 2),
      flapFoldRad: pTrayFlap * (Math.PI / 2),
      cavityRootTransform: matTranslate(compPos.x, compPos.y, compPos.z),
      compartmentSeatProgress: compPos.pDown,
    };
  }

  // Drawer & Rigid Sleeve (Single or Multi-Drawer with Clash-Free Staged Choreography):
  const dm = computeDrawerMetrics(params);
  const {
    count: drawerCount,
    trayOuterL,
    trayOuterW,
    trayOuterH,
    sleeveInnerL,
    sleeveInnerH,
    sleeveLength,
    slotOffsets,
    dividers,
  } = dm;

  const glueLapW = hasGlueFlaps ? Math.max(4, params.glueFlapLength) : 0;

  // Sleeve folds grounded at X=0, Z=0 (0..38% when multi-drawer, 0..54% when single drawer)
  const sleeveEnd = drawerCount > 1 ? 38 : 54;
  const sScale = sleeveEnd / 54;
  const sleeveLeftFold = easeInOut(simProgress / (18 * sScale)) * (Math.PI / 2);
  const sleeveFlapFold = easeInOut((simProgress - 16 * sScale) / (16 * sScale)) * (Math.PI / 2);
  const sleeveRightFold = easeInOut((simProgress - 30 * sScale) / (12 * sScale)) * (Math.PI / 2);
  const sleeveTopFold = easeInOut((simProgress - 40 * sScale) / (14 * sScale)) * (Math.PI / 2);
  const tLeft = sleeveLeftFold / (Math.PI / 2);
  const tRight = sleeveRightFold / (Math.PI / 2);
  const tTop = sleeveTopFold / (Math.PI / 2);
  const tFlap = sleeveFlapFold / (Math.PI / 2);
  const sleeveEps = Math.max(0.18, T * 0.08);
  const sleeveRoot = matIdentity();

  // Flat-fold staging geometry (guaranteed zero overlap between adjacent drawers & sleeve)
  const trayFlatHalfW = trayOuterL * 0.5 + trayOuterH;
  const drawerStepX = trayOuterL + 2 * trayOuterH + 18;
  const drawerBaseFlatX = -(sleeveInnerL * 0.5 + sleeveInnerH + glueLapW + trayFlatHalfW + 30);

  const compStepX = params.length + 24;
  const compBaseFlatX = +(sleeveInnerL * 0.5 + sleeveInnerH + sleeveInnerL + params.length * 0.5 + 30);

  const sleeveClearZ = sleeveLength + 28;
  const drawerCavityTransforms: Mat4[] = [];

  let avgLong = 0;
  let avgShort = 0;
  let avgFlap = 0;
  let lastSeatProgress = 0;

  if (drawerCount === 1) {
    // Exact classic single-drawer timing
    const drawerFlatX = drawerBaseFlatX;
    const compFlatX = compBaseFlatX;

    const pDrLong = easeInOut(simProgress / 18);
    const pDrFlap = easeInOut((simProgress - 16) / 16);
    const pDrShort = easeInOut((simProgress - 32) / 18);
    avgLong = pDrLong;
    avgShort = pDrShort;
    avgFlap = pDrFlap;

    const compPos = stagedPickPlace(
      simProgress,
      48,
      53,
      59,
      64,
      { x: compFlatX, y: 0, z: 0 },
      { x: drawerFlatX, y: T, z: 0 },
      Math.max(trayOuterH, sleeveInnerH) + 28
    );

    const pOutLane = easeInOut((simProgress - 64) / 9);
    const pAlignX = easeInOut((simProgress - 73) / 9);
    const pAxialSlideIn = easeInOut((simProgress - 82) / 18);

    const drawerX = drawerFlatX * (1 - pAlignX);
    const drawerY = (T + wT + clear) * pAlignX;
    const drawerZ = sleeveClearZ * pOutLane * (1 - pAxialSlideIn);

    const drawerTray = buildFoldingTray({
      rootTransform: matTranslate(drawerX, drawerY, drawerZ),
      innerL: params.length,
      innerW: params.width,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      includeGlueFlaps: hasGlueFlaps,
      flapOrientation: 'east-west',
      wallFoldRad: ((pDrLong + pDrShort) * 0.5) * (Math.PI / 2),
      longWallFoldRad: pDrLong * (Math.PI / 2),
      shortWallFoldRad: pDrShort * (Math.PI / 2),
      flapFoldRad: pDrFlap * (Math.PI / 2),
      boardColor: '#e2d8c8',
      flapColor: flapCol,
      edgeColor: '#5c5246',
      partGroup: 'base',
      objectPrefix: 'DRAWER_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...drawerTray.slabs);
    allHinges.push(...drawerTray.hinges);

    const activeCompX = compPos.pDown < 1 ? compPos.x : drawerX;
    const activeCompY = compPos.pDown < 1 ? compPos.y : drawerY + T;
    const activeCompZ = compPos.pDown < 1 ? compPos.z : drawerZ;
    drawerCavityTransforms.push(matTranslate(activeCompX, activeCompY, activeCompZ));
    lastSeatProgress = compPos.pDown;
  } else {
    // Multi-drawer clash-free choreography:
    //  - 0..30%:  All N drawers fold simultaneously on non-overlapping -X staging lanes
    //  - 0..38%:  Outer sleeve folds around X=0, Y=0, Z=0
    //  - 34..42%: Internal divider shelves slide straight in from -Z (opposite side of drawers!)
    //  - 28..56%: Each compartment lifts high over the sleeve one-by-one (0..N-1) and seats inside its drawer
    //  - 56..100%: Drawers enter strictly sequentially (0..N-1):
    //      Phase A: pull straight forward +Z to sleeveClearZ (clear of all parked drawers & sleeve!)
    //      Phase B: glide +X to slotOffsets[i].x and lift Y to slotOffsets[i].y (at Z = sleeveClearZ)
    //      Phase C: slide strictly -Z along its own dedicated bay straight into the sleeve
    const compWinStart = 28;
    const compWinSpan = 28 / drawerCount;
    const slideWinStart = 56;
    const slideWinSpan = 44 / drawerCount;

    const pDrLong = easeInOut(simProgress / 12);
    const pDrFlap = easeInOut((simProgress - 10) / 10);
    const pDrShort = easeInOut((simProgress - 18) / 12);
    avgLong = pDrLong;
    avgShort = pDrShort;
    avgFlap = pDrFlap;

    const drawerCols = Math.min(2, drawerCount);
    const compCols = Math.min(2, drawerCount);

    for (let i = 0; i < drawerCount; i++) {
      // Dedicated non-overlapping X lane (never crosses another drawer when pulling +Z)
      const drawerFlatX = drawerBaseFlatX - i * drawerStepX;
      // Compact compartment grid on +X (lifts straight up over everything)
      const compCol = i % compCols;
      const compRow = Math.floor(i / compCols);
      const compFlatX = compBaseFlatX + compCol * compStepX;
      const compFlatZ = (compRow - (Math.ceil(drawerCount / compCols) - 1) * 0.5) * (params.width + 24);
      // Slight elevation separation per compartment index prevents any mid-air graze
      const liftY = Math.max(trayOuterH, sleeveInnerH) + 30 + (i % drawerCols) * 16;

      const cw0 = compWinStart + i * compWinSpan;
      const compPos = stagedPickPlace(
        simProgress,
        cw0,
        cw0 + compWinSpan * 0.28,
        cw0 + compWinSpan * 0.72,
        cw0 + compWinSpan,
        { x: compFlatX, y: 0, z: compFlatZ },
        { x: drawerFlatX, y: T, z: 0 },
        liftY
      );

      const sw0 = slideWinStart + i * slideWinSpan;
      const pOutLane = easeInOut((simProgress - sw0) / (slideWinSpan * 0.28));
      const pAlign = easeInOut((simProgress - (sw0 + slideWinSpan * 0.28)) / (slideWinSpan * 0.30));
      const pAxialSlideIn = easeInOut((simProgress - (sw0 + slideWinSpan * 0.58)) / (slideWinSpan * 0.42));

      const slot = slotOffsets[i] ?? { x: 0, y: T + wT + clear };
      const drawerX = drawerFlatX + (slot.x - drawerFlatX) * pAlign;
      const drawerY = slot.y * pAlign;
      const drawerZ = sleeveClearZ * pOutLane * (1 - pAxialSlideIn);

      const drawerTray = buildFoldingTray({
        rootTransform: matTranslate(drawerX, drawerY, drawerZ),
        innerL: params.length,
        innerW: params.width,
        innerH: params.height,
        T,
        isVGroove,
        kFactor: params.kFactor,
        glueFlapLength: params.glueFlapLength,
        includeGlueFlaps: hasGlueFlaps,
        flapOrientation: 'east-west',
        wallFoldRad: ((pDrLong + pDrShort) * 0.5) * (Math.PI / 2),
        longWallFoldRad: pDrLong * (Math.PI / 2),
        shortWallFoldRad: pDrShort * (Math.PI / 2),
        flapFoldRad: pDrFlap * (Math.PI / 2),
        boardColor: i % 2 === 0 ? '#e2d8c8' : '#d8cebe',
        flapColor: flapCol,
        edgeColor: '#5c5246',
        partGroup: 'base',
        objectPrefix: `DRAWER_0${i + 1}`,
        wrapTarget: 'base',
        wrapThickness: wT,
        wrapTurnIn: params.wrapTurnIn,
        isFlippedLid: false,
      });
      allSlabs.push(...drawerTray.slabs);
      allHinges.push(...drawerTray.hinges);

      const activeCompX = compPos.pDown < 1 ? compPos.x : drawerX;
      const activeCompY = compPos.pDown < 1 ? compPos.y : drawerY + T;
      const activeCompZ = compPos.pDown < 1 ? compPos.z : drawerZ;
      drawerCavityTransforms.push(matTranslate(activeCompX, activeCompY, activeCompZ));
      lastSeatProgress = compPos.pDown;
    }

    // Internal rigid divider shelves / walls slide in gently from -Z (34..46%) — zero clash with +Z drawers!
    const pDivSlide = easeInOut((simProgress - 34) / 12);
    const divBackZ = -(sleeveLength + 24) * (1 - pDivSlide);
    for (const d of dividers) {
      allSlabs.push({
        x0: d.x0,
        x1: d.x1,
        y0: d.y0,
        y1: d.y1,
        z0: d.z0 + divBackZ,
        z1: d.z1 + divBackZ,
        m: matIdentity(),
        color: '#cec3b1',
        edgeColor: '#5c5246',
        partGroup: 'sleeve',
        objectName: d.label,
      });
    }
  }

  const sTopW = sleeveInnerL + 2 * T;
  const sSideW = sleeveInnerH + 2 * T;
  const sCoreW = sTopW + sSideW + sTopW + sSideW;
  const sTurnIn = params.wrapTurnIn;
  const sSheetW = sCoreW + 2 * sTurnIn;
  const sSheetH = sleeveLength + 2 * sTurnIn;
  const sx0 = -sCoreW / 2;
  const sx1 = sx0 + sTopW;
  const sx2 = sx1 + sSideW;
  const sx3 = sx2 + sTopW;
  const sx4 = sx3 + sSideW;
  const sy0 = -sleeveLength / 2;
  const sy1 = sleeveLength / 2;
  const toSleeveUv = (xMm: number, yMm: number): [number, number] => [
    (xMm + sSheetW / 2) / sSheetW,
    (yMm + sSheetH / 2) / sSheetH,
  ];

  // Exact inner-corner butt-joint kinematics for drawer sleeve (zero corner overlap in BOTH V-groove & double-crease):
  // - At 0% flat: all 4 panels + glue lap lie strictly edge-to-edge on Y ∈ [0, T].
  // - At 100% closed: exact outer shell [-sleeveInnerL/2 - T, +sleeveInnerL/2 + T] × [0, 2*T + sleeveInnerH]
  //   with exact inner cavity [-sleeveInnerL/2, +sleeveInnerL/2] × [T, T + sleeveInnerH].
  const halfInnerL = sleeveInnerL * 0.5;

  // Bottom panel: expands outward by T on each side as the side walls fold up 90° so it butt-caps both walls cleanly
  allSlabs.push({
    x0: -halfInnerL - T * tLeft,
    x1: halfInnerL + T * tRight,
    y0: 0,
    y1: T,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: sleeveRoot,
    color: '#dad0bf',
    edgeColor: '#5c5246',
    partGroup: 'sleeve',
    objectName: 'SLEEVE_01_Outer',
    uvFaces: {
      0: {
        target: 'sleeve',
        corners: [
          toSleeveUv(sx2, sy0),
          toSleeveUv(sx3, sy0),
          toSleeveUv(sx3, sy1),
          toSleeveUv(sx2, sy1),
        ],
      },
    },
  });

  // Right wall: hinged at inner bottom-right corner (+halfInnerL, T), sits strictly between Y = T+eps and Y = T+sleeveInnerH-eps
  const rMat = matMul(sleeveRoot, matMul(matTranslate(halfInnerL, T, 0), matRotZ(sleeveRightFold)));
  const sleeveRightSlab: SlabSpec = {
    x0: sleeveEps * tRight,
    x1: sleeveInnerH - sleeveEps * tTop,
    y0: -T,
    y1: 0,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: rMat,
    color: '#cfc4b2',
    edgeColor: '#5c5246',
    partGroup: 'sleeve',
    objectName: 'SLEEVE_01_Outer',
    uvFaces: {
      0: {
        target: 'sleeve',
        corners: [
          toSleeveUv(sx2, sy0),
          toSleeveUv(sx1, sy0),
          toSleeveUv(sx1, sy1),
          toSleeveUv(sx2, sy1),
        ],
      },
    },
  };
  if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'front') {
    attachWindowCutoutToSlab(sleeveRightSlab, params, sSideW, sleeveLength, {
      cx: sleeveInnerH / 2,
      cz: 0,
      invertX: true,
    });
  }
  allSlabs.push(sleeveRightSlab);

  // Top panel: hinged at Right wall inner top-right corner, expands ±T along X when closed to cap both walls cleanly
  const tMat = matMul(rMat, matMul(matTranslate(sleeveInnerH, 0, 0), matRotZ(sleeveTopFold)));
  const sleeveTopSlab: SlabSpec = {
    x0: -T * tTop,
    x1: sleeveInnerL + T * tTop,
    y0: -T,
    y1: 0,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: tMat,
    color: '#dad0bf',
    edgeColor: '#5c5246',
    partGroup: 'sleeve',
    objectName: 'SLEEVE_01_Outer',
    uvFaces: {
      0: {
        target: 'sleeve',
        corners: [
          toSleeveUv(sx1, sy0),
          toSleeveUv(sx0, sy0),
          toSleeveUv(sx0, sy1),
          toSleeveUv(sx1, sy1),
        ],
      },
    },
  };
  if (params.windowEnabled && (params.windowPanel ?? getDefaultWindowPanel(params.style)) === 'top') {
    attachWindowCutoutToSlab(sleeveTopSlab, params, sTopW, sleeveLength, {
      cx: sleeveInnerL / 2,
      cz: 0,
      invertX: true,
    });
  }
  allSlabs.push(sleeveTopSlab);

  // Left wall: hinged at inner bottom-left corner (-halfInnerL, T), sits strictly between Y = T+eps and Y = T+sleeveInnerH-eps
  const lMat = matMul(sleeveRoot, matMul(matTranslate(-halfInnerL, T, 0), matRotZ(-sleeveLeftFold)));
  allSlabs.push({
    x0: -sleeveInnerH + sleeveEps * tTop,
    x1: -sleeveEps * tLeft,
    y0: -T,
    y1: 0,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: lMat,
    color: '#cfc4b2',
    edgeColor: '#5c5246',
    partGroup: 'sleeve',
    objectName: 'SLEEVE_01_Outer',
    uvFaces: {
      0: {
        target: 'sleeve',
        corners: [
          toSleeveUv(sx4, sy0),
          toSleeveUv(sx3, sy0),
          toSleeveUv(sx3, sy1),
          toSleeveUv(sx4, sy1),
        ],
      },
    },
  });

  // Glue lap: tucks strictly inside top-left corner beneath Top panel (Y ∈ [sleeveInnerH-0.08, T+sleeveInnerH-0.08])
  if (hasGlueFlaps) {
    const lapClear = zSep * tFlap;
    const gfMat = matMul(
      lMat,
      matMul(matTranslate(-sleeveInnerH + T * tFlap + lapClear, 0, 0), matRotZ(-sleeveFlapFold))
    );
    allSlabs.push({
      x0: -glueLapW,
      x1: -lapClear,
      y0: -T,
      y1: 0,
      z0: -sleeveLength / 2 + 4,
      z1: sleeveLength / 2 - 4,
      m: gfMat,
      color: flapCol,
      edgeColor: '#8c6b32',
      partGroup: 'flap',
      objectName: 'SLEEVE_01_GlueLap',
    });
  }

  const spreadX =
    drawerCount > 1
      ? Math.abs(drawerBaseFlatX - (drawerCount - 1) * drawerStepX) + compBaseFlatX + params.length * 1.5
      : sCoreW + trayOuterL * 2 + 120;

  return {
    slabs: allSlabs,
    hinges: allHinges,
    sceneScaleRef: Math.max(spreadX * 0.78, sleeveInnerH * 2.4, sleeveLength * 2.2, 340),
    wallFoldRad: ((avgLong + avgShort) * 0.5) * (Math.PI / 2),
    flapFoldRad: avgFlap * (Math.PI / 2),
    cavityRootTransform: drawerCavityTransforms[0] ?? matIdentity(),
    drawerCavityTransforms,
    compartmentSeatProgress: lastSeatProgress,
  };
}
