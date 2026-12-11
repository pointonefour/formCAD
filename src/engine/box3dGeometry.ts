import { BoxParams, WrapTargetId } from '../types/dieline';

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
  flapOrientation?: 'east-west' | 'north-south';
  wallFoldRad: number;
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
    flapOrientation = 'east-west',
    wallFoldRad,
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
  const tWall = wallFoldRad / (Math.PI / 2);
  const tFlap = flapFoldRad / (Math.PI / 2);

  const dir = invertZ ? -1 : 1;
  const yMin = invertZ ? -T : 0;
  const yMax = invertZ ? 0 : T;

  const nsWallX0 = isEW ? -hx - creaseStep : -hx - creaseStep + T;
  const nsWallX1 = isEW ? hx + creaseStep : hx + creaseStep - T;
  const weWallZ0 = isEW ? -hz - creaseStep + T : -hz - creaseStep;
  const weWallZ1 = isEW ? hz + creaseStep - T : hz + creaseStep;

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
  const floorInset = isVGroove ? T * tWall : 0;
  slabs.push({
    x0: -hx - creaseStep + floorInset,
    x1: hx + creaseStep - floorInset,
    y0: yMin,
    y1: yMax,
    z0: -hz - creaseStep + floorInset,
    z1: hz + creaseStep - floorInset,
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
    matMul(matTranslate(0, 0, northHingeZ), matRotX(dir * wallFoldRad))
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
    matMul(matTranslate(0, 0, southHingeZ), matRotX(-dir * wallFoldRad))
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
    matMul(matTranslate(westHingeX, 0, 0), matRotZ(-dir * wallFoldRad))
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
    matMul(matTranslate(eastHingeX, 0, 0), matRotZ(dir * wallFoldRad))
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
  const flapY0 = yMin - dir * T * tFlap;
  const flapY1 = yMax - dir * T * tFlap;

  if (isEW) {
    const westFlapX1 = Math.max(-wallExtend + 1.5, -T - 0.5);
    const westFlapX0 = Math.min(westFlapX1 - 1, -wallExtend + taper);
    const flapRootZ_N = -hz - creaseStep + T;
    const flapRootZ_S = hz + creaseStep - T;
    const nwFlapHingeZ = flapRootZ_N + T * tFlap;
    const swFlapHingeZ = flapRootZ_S - T * tFlap;

    const nwFlapMat = matMul(
      westMat,
      matMul(matTranslate(0, dir * T * tFlap, nwFlapHingeZ), matRotX(dir * flapFoldRad))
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
      matMul(matTranslate(0, dir * T * tFlap, swFlapHingeZ), matRotX(-dir * flapFoldRad))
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
      matMul(matTranslate(0, dir * T * tFlap, nwFlapHingeZ), matRotX(dir * flapFoldRad))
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
      matMul(matTranslate(0, dir * T * tFlap, swFlapHingeZ), matRotX(-dir * flapFoldRad))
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
    const westFlapHingeX = flapRootX_W + T * tFlap;
    const eastFlapHingeX = flapRootX_E - T * tFlap;

    const nwFlapMat = matMul(
      northMat,
      matMul(matTranslate(westFlapHingeX, dir * T * tFlap, 0), matRotZ(-dir * flapFoldRad))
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
      matMul(matTranslate(eastFlapHingeX, dir * T * tFlap, 0), matRotZ(dir * flapFoldRad))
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
      matMul(matTranslate(westFlapHingeX, dir * T * tFlap, 0), matRotZ(-dir * flapFoldRad))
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
      matMul(matTranslate(eastFlapHingeX, dir * T * tFlap, 0), matRotZ(dir * flapFoldRad))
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

  return { slabs, hinges };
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
} {
  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;
  const isVGroove = params.creaseMethod === 'v-groove';

  const pWalls = easeInOut(simProgress / 48);
  const pFlaps = easeInOut((simProgress - 48) / 24);
  const pAssemble = easeInOut((simProgress - 72) / 28);

  const wallFoldRad = pWalls * (Math.PI / 2);
  const flapFoldRad = pFlaps * (Math.PI / 2);

  const allSlabs: SlabSpec[] = [];
  const allHinges: HingeLineSpec[] = [];
  const flapCol = showFlapsHighlight ? '#FDE68A' : '#E2E8F0';

  if (params.style === 'telescoping') {
    const baseOuterL = params.length + 2 * T;
    const baseOuterW = params.width + 2 * T;
    const baseOuterH = params.height + T;

    const lidInnerOffset = T + wT + clear;
    const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
    const lidInnerW = params.width + 2 * lidInnerOffset;
    const lidOuterL = lidInnerL + 2 * T;

    const flatSpacing = (baseOuterL + lidOuterL) * 0.5 + baseOuterH + params.lidHeight + 40;
    const baseX = -flatSpacing * 0.5 * (1 - pAssemble);
    const lidX = flatSpacing * 0.5 * (1 - pAssemble);

    const lidFlipRad = pAssemble * Math.PI;
    const lidHoverY = Math.sin(pAssemble * Math.PI) * (baseOuterH + params.lidHeight + 35);
    const lidTargetY = baseOuterH + wT + clear;
    const lidY = pAssemble * lidTargetY + lidHoverY;

    const baseTray = buildFoldingTray({
      rootTransform: matTranslate(baseX, 0, 0),
      innerL: params.length,
      innerW: params.width,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      flapOrientation: 'east-west',
      wallFoldRad,
      flapFoldRad,
      boardColor: '#E2E8F0',
      flapColor: flapCol,
      edgeColor: '#334155',
      partGroup: 'base',
      objectPrefix: 'BASE_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...baseTray.slabs);
    allHinges.push(...baseTray.hinges);

    const lidRoot = matMul(matTranslate(lidX, lidY, 0), matRotX(lidFlipRad));
    const lidTray = buildFoldingTray({
      rootTransform: lidRoot,
      innerL: lidInnerL,
      innerW: lidInnerW,
      innerH: params.lidHeight,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      flapOrientation: 'north-south',
      wallFoldRad,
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
      sceneScaleRef: Math.max(baseOuterL + baseOuterH * 2, baseOuterW + baseOuterH * 2, 220),
      wallFoldRad,
      flapFoldRad,
    };
  }

  if (params.style === 'shoulder') {
    const neckWrapClear = wT + clear * 0.5;
    const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseOuterL = baseInnerL + 2 * T;
    const baseOuterH = params.height + T;
    const lidOuterH = params.lidHeight + T;
    const neckH = Math.max(15, params.height + params.shoulderReveal + params.lidHeight - 2.5);

    const spread = (baseOuterL + baseOuterH * 2 + 45) * (1 - pAssemble);

    const baseTray = buildFoldingTray({
      rootTransform: matTranslate(-spread, 0, 0),
      innerL: baseInnerL,
      innerW: baseInnerW,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      flapOrientation: 'east-west',
      wallFoldRad,
      flapFoldRad,
      boardColor: '#E2E8F0',
      flapColor: flapCol,
      edgeColor: '#334155',
      partGroup: 'base',
      objectPrefix: 'BASE_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...baseTray.slabs);
    allHinges.push(...baseTray.hinges);

    const neckY = pAssemble * T + Math.sin(pAssemble * Math.PI) * (baseOuterH + 25);
    const neckTray = buildFoldingTray({
      rootTransform: matTranslate(spread, neckY, 0),
      innerL: params.length,
      innerW: params.width,
      innerH: neckH,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      flapOrientation: 'east-west',
      wallFoldRad,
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

    const lidFlipRad = pAssemble * Math.PI;
    const lidY =
      pAssemble * (baseOuterH + params.shoulderReveal + lidOuterH) +
      Math.sin(pAssemble * Math.PI) * 55;
    const lidZ = (1 - pAssemble) * -(baseOuterL + lidOuterH * 2 + 40);
    const lidTray = buildFoldingTray({
      rootTransform: matMul(matTranslate(0, lidY, lidZ), matRotX(lidFlipRad)),
      innerL: baseInnerL,
      innerW: baseInnerW,
      innerH: params.lidHeight,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      flapOrientation: 'north-south',
      wallFoldRad,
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
      sceneScaleRef: Math.max(baseOuterL + baseOuterH * 2, 260),
      wallFoldRad,
      flapFoldRad,
    };
  }

  if (params.style === 'magnetic') {
    const trayOuterL = params.length + 2 * T;
    const trayOuterW = params.width + 2 * T;
    const trayOuterH = params.height + T;
    const lip = Math.max(2.5, T * 1.25);
    const coverL = trayOuterL + 2 * lip;
    const coverW = trayOuterW + lip;
    const spineW = trayOuterH + 2 * wT + T * 0.5;
    const flapW = Math.max(25, params.magneticFlap);
    const hingeGutter = 2 * T + 0.6;

    const traySpreadX = (trayOuterL + trayOuterH * 2 + 50) * (1 - pAssemble);
    const trayLiftY = pAssemble * T + Math.sin(pAssemble * Math.PI) * 35;
    const trayZ = pAssemble * (lip * 0.5);

    const innerTray = buildFoldingTray({
      rootTransform: matTranslate(traySpreadX, trayLiftY, trayZ),
      innerL: params.length,
      innerW: params.width,
      innerH: params.height,
      T,
      isVGroove,
      kFactor: params.kFactor,
      glueFlapLength: params.glueFlapLength,
      wallFoldRad,
      flapFoldRad,
      boardColor: '#E2E8F0',
      flapColor: flapCol,
      edgeColor: '#334155',
      partGroup: 'base',
      objectPrefix: 'TRAY_01',
      wrapTarget: 'base',
      wrapThickness: wT,
      wrapTurnIn: params.wrapTurnIn,
      isFlippedLid: false,
    });
    allSlabs.push(...innerTray.slabs);
    allHinges.push(...innerTray.hinges);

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

    const caseX = -traySpreadX * 0.35;
    const caseRoot = matTranslate(caseX, 0, 0);

    allSlabs.push({
      x0: -coverL / 2,
      x1: coverL / 2,
      y0: 0,
      y1: T,
      z0: -coverW / 2,
      z1: coverW / 2,
      m: caseRoot,
      color: '#CBD5E1',
      edgeColor: '#334155',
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

    const spineAngle = easeInOut(simProgress / 65) * (Math.PI / 2);
    const spineHingeZ = -coverW / 2 - hingeGutter * (1 - pAssemble * 0.6);
    const spineMat = matMul(
      caseRoot,
      matMul(matTranslate(0, pAssemble * T, spineHingeZ), matRotX(spineAngle))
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
      edgeColor: '#1E293B',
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

    const frontAngle = easeInOut((simProgress - 35) / 55) * (Math.PI / 2);
    const frontHingeZ = -spineW - hingeGutter * (1 - pAssemble * 0.6) - pAssemble * T;
    const frontMat = matMul(
      spineMat,
      matMul(matTranslate(0, 0, frontHingeZ), matRotX(frontAngle))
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

    const flapAngle = pAssemble * (Math.PI / 2);
    const flapHingeZ = -coverW - hingeGutter * (1 - pAssemble * 0.6);
    const flapMat = matMul(
      frontMat,
      matMul(matTranslate(0, 0, flapHingeZ), matRotX(flapAngle))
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
      sceneScaleRef: Math.max(coverL + trayOuterH * 2, coverW * 2 + spineW, 280),
      wallFoldRad,
      flapFoldRad,
    };
  }

  // Drawer & Rigid Sleeve
  const trayOuterL = params.length + 2 * T;
  const trayOuterW = params.width + 2 * T;
  const trayOuterH = params.height + T;
  const sleeveInnerL = trayOuterL + 2 * wT + 2 * clear;
  const sleeveInnerH = trayOuterH + 2 * wT + T + 2 * clear;
  const sleeveLength = trayOuterW + 2 * wT + 1.0;

  const bendAllowance = (Math.PI / 2) * params.kFactor * T;
  const panelTopW = isVGroove ? sleeveInnerL + 2 * T : sleeveInnerL + bendAllowance;
  const panelSideW = isVGroove ? sleeveInnerH + 2 * T : sleeveInnerH + bendAllowance;
  const gap = isVGroove ? 0 : T;
  const glueLapW = Math.max(4, params.glueFlapLength);

  const drawerSlideZ = (1 - pAssemble) * (trayOuterW + 30);
  const drawerX = (1 - pAssemble) * -(trayOuterL + 40);
  const drawerTray = buildFoldingTray({
    rootTransform: matTranslate(drawerX, T + wT + clear, drawerSlideZ),
    innerL: params.length,
    innerW: params.width,
    innerH: params.height,
    T,
    isVGroove,
    kFactor: params.kFactor,
    glueFlapLength: params.glueFlapLength,
    flapOrientation: 'east-west',
    wallFoldRad,
    flapFoldRad,
    boardColor: '#E2E8F0',
    flapColor: flapCol,
    edgeColor: '#334155',
    partGroup: 'base',
    objectPrefix: 'DRAWER_01',
    wrapTarget: 'base',
    wrapThickness: wT,
    wrapTurnIn: params.wrapTurnIn,
    isFlippedLid: false,
  });
  allSlabs.push(...drawerTray.slabs);
  allHinges.push(...drawerTray.hinges);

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

  const sleeveFold = easeInOut(simProgress / 65) * (Math.PI / 2);
  const sleeveFlapFold = easeInOut((simProgress - 50) / 25) * (Math.PI / 2);
  const sleeveX = (1 - pAssemble) * 40;
  const sleeveRoot = matTranslate(sleeveX - panelTopW / 2, 0, 0);

  allSlabs.push({
    x0: 0,
    x1: panelTopW,
    y0: 0,
    y1: T,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: sleeveRoot,
    color: '#DBEAFE',
    edgeColor: '#1D4ED8',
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

  const rMat = matMul(sleeveRoot, matMul(matTranslate(panelTopW + gap, 0, 0), matRotZ(sleeveFold)));
  allSlabs.push({
    x0: 0,
    x1: panelSideW,
    y0: 0,
    y1: T,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: rMat,
    color: '#BFDBFE',
    edgeColor: '#1D4ED8',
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

  const tMat = matMul(rMat, matMul(matTranslate(panelSideW + gap, 0, 0), matRotZ(sleeveFold)));
  allSlabs.push({
    x0: 0,
    x1: panelTopW,
    y0: 0,
    y1: T,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: tMat,
    color: '#DBEAFE',
    edgeColor: '#1D4ED8',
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

  const lMat = matMul(sleeveRoot, matMul(matTranslate(-gap, 0, 0), matRotZ(-sleeveFold)));
  allSlabs.push({
    x0: -panelSideW,
    x1: 0,
    y0: 0,
    y1: T,
    z0: -sleeveLength / 2,
    z1: sleeveLength / 2,
    m: lMat,
    color: '#BFDBFE',
    edgeColor: '#1D4ED8',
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

  const gfTuckShift = T * (sleeveFlapFold / (Math.PI / 2));
  const gfMat = matMul(
    lMat,
    matMul(matTranslate(-panelSideW + gfTuckShift, 0, 0), matRotZ(-sleeveFlapFold))
  );
  allSlabs.push({
    x0: -glueLapW,
    x1: 0,
    y0: 0,
    y1: T,
    z0: -sleeveLength / 2 + 4,
    z1: sleeveLength / 2 - 4,
    m: gfMat,
    color: flapCol,
    edgeColor: '#B45309',
    partGroup: 'flap',
    objectName: 'SLEEVE_01_GlueLap',
  });

  return {
    slabs: allSlabs,
    hinges: allHinges,
    sceneScaleRef: Math.max(trayOuterL * 2.5, sleeveLength * 1.8, 260),
    wallFoldRad,
    flapFoldRad,
  };
}
