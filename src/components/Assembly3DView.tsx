import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Box,
  Layers,
  Eye,
} from 'lucide-react';
import { BoxParams } from '../types/dieline';
import { formatDim } from '../engine/presets';

interface Assembly3DViewProps {
  params: BoxParams;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

type Mat4 = number[]; // 16-element row-major 4x4 matrix

function matIdentity(): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function matMul(a: Mat4, b: Mat4): Mat4 {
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

function matTranslate(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
}

function matRotX(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
}

function matRotY(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
}

function matRotZ(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function transformPoint(m: Mat4, p: Vec3): Vec3 {
  return {
    x: m[0] * p.x + m[1] * p.y + m[2] * p.z + m[3],
    y: m[4] * p.x + m[5] * p.y + m[6] * p.z + m[7],
    z: m[8] * p.x + m[9] * p.y + m[10] * p.z + m[11],
  };
}

interface SlabSpec {
  // Local box bounds relative to transform `m`
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  m: Mat4;
  color: string; // base RGB hex
  edgeColor: string;
  partGroup: 'base' | 'lid' | 'neck' | 'flap' | 'case' | 'sleeve';
}

interface HingeLineSpec {
  a: Vec3;
  b: Vec3;
  m: Mat4;
  color: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOut(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clampByte(r * factor)}, ${clampByte(g * factor)}, ${clampByte(b * factor)})`;
}

/**
 * Builds a complete, kinematically folding rigid tray (Floor + 4 Walls + 4 Corner Glue Flaps)
 * matching the cut-sheet dimensions, board thickness T, and crease method.
 */
function buildFoldingTray(opts: {
  rootTransform: Mat4;
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  isVGroove: boolean;
  kFactor: number;
  glueFlapLength: number;
  flapOrientation?: 'east-west' | 'north-south';
  wallFoldRad: number; // 0 to +PI/2 (or -PI/2 when inverted for lid)
  flapFoldRad: number; // 0 to +PI/2
  boardColor: string;
  flapColor: string;
  edgeColor: string;
  partGroup: SlabSpec['partGroup'];
  invertZ?: boolean;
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
    invertZ = false,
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

  const dir = invertZ ? -1 : 1; // +1 folds toward +Y, -1 folds toward -Y (for inverted lid)
  const yMin = invertZ ? -T : 0;
  const yMax = invertZ ? 0 : T;

  // Shorten flap-bearing walls by T on both ends so adjacent walls butt edge-to-face with zero corner overlap
  const nsWallX0 = isEW ? -hx - creaseStep : -hx - creaseStep + T;
  const nsWallX1 = isEW ? hx + creaseStep : hx + creaseStep - T;
  const weWallZ0 = isEW ? -hz - creaseStep + T : -hz - creaseStep;
  const weWallZ1 = isEW ? hz + creaseStep - T : hz + creaseStep;

  // 1. Floor Panel (insets by T in V-groove as walls fold so walls enclose the floor rim with zero Z-overlap)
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
  });
  hinges.push({
    a: { x: eastHingeX, y: yMax, z: weWallZ0 },
    b: { x: eastHingeX, y: yMax, z: weWallZ1 },
    m: rootTransform,
    color: isVGroove ? '#0891B2' : '#2563EB',
  });

  // 6. Corner Glue Flaps (East-West walls OR North-South walls so Lid & Base never collide!)
  // Flap pivot translates around the inner wall face (dir * T * tFlap) so folded flaps start cleanly inside parent walls
  const flapY0 = yMin - dir * T * tFlap;
  const flapY1 = yMax - dir * T * tFlap;

  if (isEW) {
    // NW & SW Flaps (attached to West Wall) + NE & SE Flaps (attached to East Wall)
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
    });
  } else {
    // North-South Glue Flaps (NW & NE on North Wall, SW & SE on South Wall)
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
    });
  }

  return { slabs, hinges };
}

export function Assembly3DView({ params }: Assembly3DViewProps) {
  const [yaw, setYaw] = useState(38);
  const [pitch, setPitch] = useState(28);
  const [zoom, setZoom] = useState(1);
  // 0 = completely flat cut sheet, 100 = fully folded & assembled box
  const [simProgress, setSimProgress] = useState(100);
  const [isPlaying, setIsPlaying] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [showFlapsHighlight, setShowFlapsHighlight] = useState(true);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  // Smooth folding animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setSimProgress((prev) => {
        const next = prev + dt * 22; // ~4.5 seconds full flat-to-assembled cycle
        if (next >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;
  const isVGroove = params.creaseMethod === 'v-groove';

  // Simulation kinematics derived from simProgress (0..100)
  // Phase 1 (0..48%): Walls fold 0° -> 90°
  // Phase 2 (48..72%): Corner glue flaps fold 0° -> 90° inward
  // Phase 3 (72..100%): Components translate / close into final assembled position
  const pWalls = easeInOut(simProgress / 48);
  const pFlaps = easeInOut((simProgress - 48) / 24);
  const pAssemble = easeInOut((simProgress - 72) / 28);

  const wallFoldRad = pWalls * (Math.PI / 2);
  const flapFoldRad = pFlaps * (Math.PI / 2);

  const { slabs, hinges, sceneScaleRef } = useMemo(() => {
    const allSlabs: SlabSpec[] = [];
    const allHinges: HingeLineSpec[] = [];
    const flapCol = showFlapsHighlight ? '#FDE68A' : '#E2E8F0';

    if (params.style === 'telescoping') {
      const baseOuterL = params.length + 2 * T;
      const baseOuterW = params.width + 2 * T;
      const baseOuterH = params.height + T;

      // Lid uses North-South glue flaps (2*T folded inside East/West walls) so it never collides with Base's East-West flaps
      const lidInnerOffset = T + wT + clear;
      const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
      const lidInnerW = params.width + 2 * lidInnerOffset;
      const lidOuterL = lidInnerL + 2 * T;

      // When flat (pAssemble = 0), Base & Lid sit side by side on the cut sheet!
      // When assembled (pAssemble = 1), Base centers at X=0 and Lid lowers over Base.
      const flatSpacing = (baseOuterL + lidOuterL) * 0.5 + baseOuterH + params.lidHeight + 40;
      const baseX = -flatSpacing * 0.5 * (1 - pAssemble);
      const lidX = flatSpacing * 0.5 * (1 - pAssemble);

      // Lid flips 180° around X and lowers onto Base during Phase 3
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
      });
      allSlabs.push(...lidTray.slabs);
      allHinges.push(...lidTray.hinges);

      return {
        slabs: allSlabs,
        hinges: allHinges,
        sceneScaleRef: Math.max(baseOuterL + baseOuterH * 2, baseOuterW + baseOuterH * 2, 220),
      };
    }

    if (params.style === 'shoulder') {
      const neckWrapClear = wT + clear * 0.5;
      // Add +2*T so Base (E/W flaps) & Lid (N/S flaps) both clear Neck + folded flaps while staying flush externally
      const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
      const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
      const baseOuterL = baseInnerL + 2 * T;
      const baseOuterH = params.height + T;
      const lidOuterH = params.lidHeight + T;
      const neckH = Math.max(15, params.height + params.shoulderReveal + params.lidHeight - 2.5);

      const spread = (baseOuterL + baseOuterH * 2 + 45) * (1 - pAssemble);

      // Base (East-West glue flaps)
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
      });
      allSlabs.push(...baseTray.slabs);
      allHinges.push(...baseTray.hinges);

      // Inner Shoulder Neck (drops into Base)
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
      });
      allSlabs.push(...neckTray.slabs);
      allHinges.push(...neckTray.hinges);

      // Flush Lid (North-South glue flaps, flips 180° and lowers onto shoulder reveal)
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
      });
      allSlabs.push(...lidTray.slabs);
      allHinges.push(...lidTray.hinges);

      return {
        slabs: allSlabs,
        hinges: allHinges,
        sceneScaleRef: Math.max(baseOuterL + baseOuterH * 2, 260),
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

      // Inner Tray folds in Phase 1-2, then seats onto Back Cover in Phase 3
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
      });
      allSlabs.push(...innerTray.slabs);
      allHinges.push(...innerTray.hinges);

      // Book Case Boards (Back Cover -> Spine -> Front Cover -> Magnetic Flap)
      const caseX = -traySpreadX * 0.35;
      const caseRoot = matTranslate(caseX, 0, 0);

      // Back Cover (stationary base)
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
      });

      // Spine folds 90° UP from back edge (-Z) of Back Cover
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
      });

      // Front Cover folds 90° over the top of the spine during Phase 2-3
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
      });

      // Magnetic Flap folds 90° down over the front tray wall in Phase 3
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
      });

      return {
        slabs: allSlabs,
        hinges: allHinges,
        sceneScaleRef: Math.max(coverL + trayOuterH * 2, coverW * 2 + spineW, 280),
      };
    }

    // Drawer & Rigid Sleeve (Sleeve adds +T height allowance for its internal folded glue lap)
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

    // Inner Drawer Tray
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
    });
    allSlabs.push(...drawerTray.slabs);
    allHinges.push(...drawerTray.hinges);

    // Outer 4-panel Rigid Sleeve + Glue Flap folding around Z axis!
    const sleeveFold = easeInOut(simProgress / 65) * (Math.PI / 2);
    const sleeveFlapFold = easeInOut((simProgress - 50) / 25) * (Math.PI / 2);
    const sleeveX = (1 - pAssemble) * 40;
    const sleeveRoot = matTranslate(sleeveX - panelTopW / 2, 0, 0);

    // Bottom panel (stationary)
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
    });

    // Right Side Wall (folds +90° around Z)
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
    });

    // Top Panel (folds +90° from Right Side Wall)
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
    });

    // Left Side Wall (folds -90° from Bottom Panel)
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
    });

    // Sleeve Glue Flap (attached to Left Side Wall, setback by T so it tucks cleanly under Top Panel)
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
    });

    return {
      slabs: allSlabs,
      hinges: allHinges,
      sceneScaleRef: Math.max(trayOuterL * 2.5, sleeveLength * 1.8, 260),
    };
  }, [params, T, wT, clear, isVGroove, wallFoldRad, flapFoldRad, pAssemble, simProgress, showFlapsHighlight]);

  // Project slabs to sorted shaded 2D faces + hinge lines
  const { renderedFaces, renderedHinges } = useMemo(() => {
    const camYaw = (yaw * Math.PI) / 180;
    const camPitch = (pitch * Math.PI) / 180;
    const viewMat = matMul(matRotX(camPitch), matRotY(camYaw));
    const scale = (360 / sceneScaleRef) * zoom;
    const camDist = 1100;

    // Light direction in camera space
    const lx = 0.42;
    const ly = 0.72;
    const lz = 0.55;

    const faces: Array<{
      points: string;
      depth: number;
      fill: string;
      stroke: string;
    }> = [];

    const faceOrder: Array<{ idx: [number, number, number, number]; isEdge: boolean }> = [
      { idx: [0, 1, 2, 3], isEdge: false }, // Bottom (-Y)
      { idx: [4, 7, 6, 5], isEdge: false }, // Top (+Y)
      { idx: [0, 4, 5, 1], isEdge: true },  // Back (-Z)
      { idx: [3, 2, 6, 7], isEdge: true },  // Front (+Z)
      { idx: [0, 3, 7, 4], isEdge: true },  // Left (-X)
      { idx: [1, 5, 6, 2], isEdge: true },  // Right (+X)
    ];

    for (const slab of slabs) {
      const mv = matMul(viewMat, slab.m);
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

      const camVerts = localCorners.map((v) => transformPoint(mv, v));

      for (const f of faceOrder) {
        const p0 = camVerts[f.idx[0]];
        const p1 = camVerts[f.idx[1]];
        const p2 = camVerts[f.idx[2]];
        const p3 = camVerts[f.idx[3]];

        // Outward face normal in camera space
        const ux = p1.x - p0.x;
        const uy = p1.y - p0.y;
        const uz = p1.z - p0.z;
        const vx = p2.x - p0.x;
        const vy = p2.y - p0.y;
        const vz = p2.z - p0.z;

        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;

        // Back-face cull in solid mode (camera at +Z looking toward origin)
        if (!wireframe && nz <= 0) continue;

        const nLen = Math.hypot(nx, ny, nz) || 1;
        const ndotl = Math.max(0, (nx * lx + ny * ly + nz * lz) / nLen);
        const shade = (f.isEdge ? 0.72 : 0.8) + ndotl * 0.24;

        const proj = [p0, p1, p2, p3].map((p) => {
          const persp = camDist / Math.max(200, camDist - p.z);
          return {
            sx: 480 + p.x * scale * persp,
            sy: 300 - p.y * scale * persp,
            z: p.z,
          };
        });

        const avgZ = (proj[0].z + proj[1].z + proj[2].z + proj[3].z) / 4;
        const maxZ = Math.max(proj[0].z, proj[1].z, proj[2].z, proj[3].z);

        faces.push({
          points: proj.map((pt) => `${pt.sx.toFixed(1)},${pt.sy.toFixed(1)}`).join(' '),
          depth: avgZ * 0.75 + maxZ * 0.25,
          fill: wireframe ? 'none' : shadeHex(slab.color, shade),
          stroke: slab.edgeColor,
        });
      }
    }

    faces.sort((a, b) => a.depth - b.depth);

    const hingeLines = hinges.map((h) => {
      const mv = matMul(viewMat, h.m);
      const pa = transformPoint(mv, h.a);
      const pb = transformPoint(mv, h.b);
      const pA = camDist / Math.max(200, camDist - pa.z);
      const pB = camDist / Math.max(200, camDist - pb.z);
      return {
        x1: 480 + pa.x * scale * pA,
        y1: 300 - pa.y * scale * pA,
        x2: 480 + pb.x * scale * pB,
        y2: 300 - pb.y * scale * pB,
        color: h.color,
      };
    });

    return { renderedFaces: faces, renderedHinges: hingeLines };
  }, [slabs, hinges, yaw, pitch, zoom, sceneScaleRef, wireframe]);

  const handleMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setYaw(dragRef.current.yaw + dx * 0.5);
    setPitch(Math.max(-85, Math.min(85, dragRef.current.pitch + dy * 0.45)));
  };

  const handleMouseUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.45, Math.min(2.8, z * (e.deltaY > 0 ? 0.92 : 1.09))));
  };

  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (simProgress >= 99) setSimProgress(0);
      setIsPlaying(true);
    }
  };

  const phaseLabel =
    simProgress < 48
      ? 'Phase 1 · Folding Box Walls'
      : simProgress < 72
        ? 'Phase 2 · Tucking Corner Glue Flaps'
        : simProgress < 100
          ? 'Phase 3 · Component Assembly'
          : 'Assembled Rigid Box';

  return (
    <div className="flex-1 flex flex-col bg-slate-50 h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Top Toolbar */}
      <div className="h-11 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-semibold text-slate-900">
            3D Folding &amp; Assembly Simulation
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-xs font-mono text-blue-700 font-medium tabular-nums">
            {phaseLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Camera Views */}
          <div className="hidden xl:flex items-center gap-1 p-0.5 bg-slate-100 rounded border border-slate-200">
            {[
              { label: 'Iso', y: 38, p: 28 },
              { label: 'Top', y: 0, p: 82 },
              { label: 'Front', y: 0, p: 12 },
              { label: 'Corner', y: 45, p: 36 },
            ].map((cam) => (
              <button
                key={cam.label}
                type="button"
                onClick={() => {
                  setYaw(cam.y);
                  setPitch(cam.p);
                  setZoom(cam.label === 'Corner' ? 1.45 : 1);
                }}
                className="px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-white rounded-sm transition-colors cursor-pointer"
              >
                {cam.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowFlapsHighlight((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors whitespace-nowrap ${
              showFlapsHighlight
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Glue Flaps</span>
          </button>

          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors whitespace-nowrap ${
              wireframe
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{wireframe ? 'Wireframe' : 'Solid Board'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setYaw(38);
              setPitch(28);
              setZoom(1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Camera</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div
        className="flex-1 relative select-none cursor-grab active:cursor-grabbing bg-slate-100 overflow-hidden"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <svg viewBox="0 0 960 600" className="w-full h-full block">
          <defs>
            <pattern id="iso-grid-3d" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="960" height="600" fill="url(#iso-grid-3d)" />

          {renderedFaces.map((f, i) => (
            <polygon
              key={i}
              points={f.points}
              fill={f.fill}
              fillOpacity={wireframe ? 0 : 0.96}
              stroke={f.stroke}
              strokeWidth={wireframe ? 0.95 : 0.85}
              strokeLinejoin="round"
            />
          ))}

          {/* Score / V-Groove Hinge Axes on flat/partially-folded sheets */}
          {simProgress < 96 &&
            renderedHinges.map((h, i) => (
              <line
                key={`hinge-${i}`}
                x1={h.x1}
                y1={h.y1}
                x2={h.x2}
                y2={h.y2}
                stroke={h.color}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            ))}
        </svg>

        {/* Top-left Live Kinematic Telemetry Card */}
        <div className="absolute top-3 left-3 bg-white/95 border border-slate-200 rounded-md px-3.5 py-2.5 text-xs shadow-xs pointer-events-none">
          <div className="font-semibold text-slate-900 mb-1.5 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span>Cut-Sheet Fold Kinematics</span>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-1 font-mono text-[11px] tabular-nums">
            <span className="text-slate-500">Board Caliper T:</span>
            <span className="text-slate-900 font-medium text-right">
              {formatDim(T, params.unit, 2)} {params.unit}
            </span>
            <span className="text-slate-500">Score Method:</span>
            <span className="text-slate-900 font-medium text-right">
              {isVGroove ? `${params.vGrooveAngle}° V-Groove` : `2× Crease (K=${params.kFactor})`}
            </span>
            <span className="text-slate-500">Wall Fold Angle:</span>
            <span className="text-blue-700 font-semibold text-right">
              {((wallFoldRad * 180) / Math.PI).toFixed(1)}°
            </span>
            <span className="text-slate-500">Glue Flap Angle:</span>
            <span className="text-amber-700 font-semibold text-right">
              {((flapFoldRad * 180) / Math.PI).toFixed(1)}°
            </span>
            <span className="text-slate-500">Fit Clearance:</span>
            <span className="text-slate-900 font-medium text-right">
              {formatDim(clear, params.unit, 2)} {params.unit}
            </span>
          </div>
        </div>

        {/* Orbit Hint */}
        <div className="absolute bottom-3 left-3 bg-white/90 border border-slate-200 rounded px-2.5 py-1 text-[11px] text-slate-600 font-mono tabular-nums pointer-events-none">
          Drag to orbit · Scroll to zoom ({Math.round(zoom * 100)}%)
        </div>
      </div>

      {/* Bottom Folding Sequence Control Bar */}
      <div className="bg-white border-t border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors cursor-pointer shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : simProgress >= 99 ? 'Replay Fold' : 'Simulate Fold'}</span>
          </button>

          <input
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={simProgress}
            onChange={(e) => {
              setIsPlaying(false);
              setSimProgress(Number(e.target.value));
            }}
            aria-label="Folding simulation progress"
            className="flex-1 accent-blue-600 cursor-pointer"
          />

          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums w-11 text-right">
            {Math.round(simProgress)}%
          </span>
        </div>

        {/* Phase Jump Presets */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded border border-slate-200 shrink-0">
          {[
            { label: '0% Flat Sheet', val: 0 },
            { label: '48% Walls 90°', val: 48 },
            { label: '72% Flaps Tucked', val: 72 },
            { label: '100% Assembled', val: 100 },
          ].map((step) => {
            const active = Math.abs(simProgress - step.val) < 3;
            return (
              <button
                key={step.val}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setSimProgress(step.val);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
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
