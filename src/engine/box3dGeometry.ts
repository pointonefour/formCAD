import { BoxParams, WrapTargetId } from '../types/dieline';
import { computeDrawerMetrics, computeRteMetrics } from './presets';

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
}

export interface HingeLineSpec {
  a: Vec3;
  b: Vec3;
  m: Mat4;
  color: string;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeInOut(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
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
  const floorInsetX = isVGroove ? (T + cornerEps) * tWE : 0;
  const floorInsetZ = isVGroove ? (T + cornerEps) * tNS : 0;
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
} {
  const T = params.boardThickness;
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
    allSlabs.push({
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
    });

    // 2. Left Side Panel
    const leftMat = matMul(
      rootTransform,
      matMul(matTranslate(-m.pMain / 2, 0, 0), matRotZ(leftRad))
    );
    allSlabs.push({
      x0: -m.pSide,
      x1: 0,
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
        matMul(matTranslate(-m.pSide + T * pSideGlue, -T * pSideGlue, 0), matRotZ(sideGlueRad))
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
      x0: 0,
      x1: m.pSide,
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
      matMul(matTranslate(0, -T * pTopDust, bodyZ0 + T * pTopDust), matRotX(-topDustRad))
    );
    allSlabs.push({
      x0: -m.pSide + m.dustRelief,
      x1: -m.dustRelief,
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
      matMul(matTranslate(0, -T * pBotDust, bodyZ1 - T * pBotDust), matRotX(botDustRad))
    );
    allSlabs.push({
      x0: -m.pSide + m.dustRelief,
      x1: -m.dustRelief,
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
      matMul(matTranslate(0, -T * pTopDust, bodyZ0 + T * pTopDust), matRotX(-topDustRad))
    );
    allSlabs.push({
      x0: m.dustRelief,
      x1: m.pSide - m.dustRelief,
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
      matMul(matTranslate(0, -T * pBotDust, bodyZ1 - T * pBotDust), matRotX(botDustRad))
    );
    allSlabs.push({
      x0: m.dustRelief,
      x1: m.pSide - m.dustRelief,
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
    allSlabs.push({
      x0: 0,
      x1: m.pMain,
      y0: -T,
      y1: 0,
      z0: -m.tuckCoverH,
      z1: 0,
      m: topCoverMat,
      color: '#DBEAFE',
      edgeColor: '#1D4ED8',
      partGroup: 'lid',
      objectName: 'CARTON_01_TopTuck',
      uvFaces: makeCartonUv(m.x4, m.x5, m.yTopCover, m.y0),
    });
    allHinges.push({
      a: { x: 0, y: 0, z: bodyZ0 },
      b: { x: m.pMain, y: 0, z: bodyZ0 },
      m: backMat,
      color: '#2563EB',
    });

    const topTongueMat = matMul(
      topCoverMat,
      matMul(matTranslate(0, 0, -m.tuckCoverH + T * pTopTip), matRotX(-topTipRad))
    );
    allSlabs.push({
      x0: m.tongueInset,
      x1: m.pMain - m.tongueInset,
      y0: -T,
      y1: 0,
      z0: -m.tongueH,
      z1: 0,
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
      x0: 0,
      x1: m.pMain,
      y0: -T,
      y1: 0,
      z0: 0,
      z1: m.tuckCoverH,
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
      matMul(matTranslate(0, 0, m.tuckCoverH - T * pBotTip), matRotX(botTipRad))
    );
    allSlabs.push({
      x0: m.tongueInset,
      x1: m.pMain - m.tongueInset,
      y0: -T,
      y1: 0,
      z0: 0,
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
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: wrapBridgeT,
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
    allSlabs.push({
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
    });

    // Joined Hinge Liner #2 (Spine <-> FrontCover): tracks exact vector from Spine outer edge to FrontCover hinge
    const frontAngle = pFrontCover * (Math.PI / 2);
    const h2Dy = pFrontCover * T;
    const h2Dz = hingeGutter * (1 - pFrontCover);
    const h2Len = Math.max(0.4, Math.hypot(h2Dy, h2Dz));
    const h2Pitch = Math.atan2(h2Dy, h2Dz);
    const h2Mat = matMul(spineMat, matMul(matTranslate(0, 0, -spineW), matRotX(h2Pitch)));
    allSlabs.push({
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: wrapBridgeT,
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
    allSlabs.push({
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
    });

    // Joined Hinge Liner #3 (FrontCover <-> MagneticFlap)
    const flapAngle = pMagFlap * (Math.PI / 2);
    const h3Dy = pMagFlap * T;
    const h3Dz = hingeGutter * (1 - pMagFlap);
    const h3Len = Math.max(0.4, Math.hypot(h3Dy, h3Dz));
    const h3Pitch = Math.atan2(h3Dy, h3Dz);
    const h3Mat = matMul(frontMat, matMul(matTranslate(0, 0, -coverW), matRotX(h3Pitch)));
    allSlabs.push({
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: wrapBridgeT,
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
  const sleeveEps = 0.04;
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
  allSlabs.push({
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
  });

  // Top panel: hinged at Right wall inner top-right corner, expands ±T along X when closed to cap both walls cleanly
  const tMat = matMul(rMat, matMul(matTranslate(sleeveInnerH, 0, 0), matRotZ(sleeveTopFold)));
  allSlabs.push({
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
  });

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
    const lapClear = 0.08 * tFlap;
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
