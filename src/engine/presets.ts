import { BoxParams, SavedPreset } from '../types/dieline';

export const DEFAULT_BOX_PARAMS: BoxParams = {
  style: 'telescoping',
  unit: 'mm',
  length: 180,
  width: 120,
  height: 55,
  lidHeight: 35,
  shoulderReveal: 12,
  magneticFlap: 45,
  thumbNotchRadius: 10,
  rteBottomSeal: 'tuck',
  drawerCount: 1,
  drawerLayout: 'vertical',
  boardThickness: 2.0,
  creaseMethod: 'v-groove',
  vGrooveAngle: 90,
  vGrooveWeb: 0.35,
  kFactor: 0.45,
  glueFlapLength: 15,
  includeGlueFlaps: true,
  wrapThickness: 0.15,
  wrapTurnIn: 16,
  fitClearance: 0.6,
  bleed: 3.0,
  includeWrap: true,
  partName: 'Luxury Fragrance Rigid Box',
  partNumber: 'FC-RB-101',
  materialLabel: '1200gsm Greyboard (2.0mm) + 157gsm Coated Art Wrap',
};

export const BUILTIN_PRESETS: SavedPreset[] = [
  {
    id: 'preset-fragrance-tele',
    name: 'Luxury Fragrance Telescoping',
    description: '180 × 120 × 55 mm · 2.0mm Greyboard · 90° V-Groove',
    createdAt: '2026-01-15',
    params: { ...DEFAULT_BOX_PARAMS },
  },
  {
    id: 'preset-watch-shoulder',
    name: 'Chronograph Shoulder Box',
    description: '115 × 115 × 72 mm · 2.5mm Greyboard · 14mm Neck Reveal',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'shoulder',
      length: 115,
      width: 115,
      height: 52,
      lidHeight: 36,
      shoulderReveal: 14,
      boardThickness: 2.5,
      vGrooveWeb: 0.4,
      fitClearance: 0.5,
      partName: 'Chronograph Neck & Shoulder Box',
      partNumber: 'FC-SH-204',
      materialLabel: '1550gsm Greyboard (2.5mm) + Linen Textured Wrap',
    },
  },
  {
    id: 'preset-tech-magnetic',
    name: 'Device Magnetic Clamshell',
    description: '210 × 140 × 44 mm · 2.0mm Greyboard · Hinged Spine',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'magnetic',
      length: 210,
      width: 140,
      height: 44,
      magneticFlap: 48,
      boardThickness: 2.0,
      vGrooveAngle: 90,
      partName: 'Electronic Device Magnetic Clamshell',
      partNumber: 'FC-MG-308',
      materialLabel: '1200gsm Greyboard (2.0mm) + Matte Laminate Wrap',
    },
  },
  {
    id: 'preset-jewelry-drawer',
    name: 'Jewelry Drawer & Sleeve',
    description: '100 × 90 × 32 mm · 1.5mm Greyboard · Double-Crease',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'drawer',
      length: 100,
      width: 90,
      height: 32,
      thumbNotchRadius: 9,
      boardThickness: 1.5,
      creaseMethod: 'double-crease',
      kFactor: 0.45,
      fitClearance: 0.65,
      partName: 'Jewelry Slide Drawer & Rigid Sleeve',
      partNumber: 'FC-DR-412',
      materialLabel: '950gsm Greyboard (1.5mm) + Soft-Touch Wrap',
    },
  },
  {
    id: 'preset-cosmetic-rte',
    name: 'Serum Reverse Tuck Carton (RTE)',
    description: '70 × 45 × 125 mm · 0.45mm FBB Carton · Friction-Lock Tuck',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'rte',
      length: 70,
      width: 45,
      height: 125,
      thumbNotchRadius: 8,
      rteBottomSeal: 'tuck',
      boardThickness: 0.45,
      creaseMethod: 'double-crease',
      glueFlapLength: 14,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.3,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Botanical Serum Carton (RTE)',
      partNumber: 'FC-RTE-501',
      materialLabel: '350gsm FBB Folding Carton (0.45mm) · Direct Print',
    },
  },
];

export const BOARD_GRADES = [
  { label: '1.0 mm · 650gsm Chipboard', thickness: 1.0 },
  { label: '1.5 mm · 950gsm Greyboard', thickness: 1.5 },
  { label: '2.0 mm · 1200gsm Greyboard', thickness: 2.0 },
  { label: '2.5 mm · 1550gsm Rigid Board', thickness: 2.5 },
  { label: '3.0 mm · 1800gsm Heavy Board', thickness: 3.0 },
];

export const CARTON_GRADES = [
  { label: '0.35 mm · 280gsm SBS Carton Board', thickness: 0.35 },
  { label: '0.45 mm · 350gsm FBB Folding Boxboard', thickness: 0.45 },
  { label: '0.55 mm · 400gsm Heavy Kraft Carton', thickness: 0.55 },
  { label: '0.65 mm · 450gsm Heavy Duplex Board', thickness: 0.65 },
];

export interface RteMetrics {
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  isBottomGlued: boolean;
  pMain: number;
  pSide: number;
  bodyH: number;
  glueLap: number;
  glueTaper: number;
  dustH: number;
  dustRelief: number;
  dustTaper: number;
  tuckCoverH: number;
  tongueH: number;
  tongueInset: number;
  botGlueFlapH: number;
  lockLen: number;
  notchR: number;
  totalW: number;
  totalH: number;
  x0: number;
  x1: number;
  x2: number;
  x3: number;
  x4: number;
  x5: number;
  y0: number;
  y1: number;
  yTopDust: number;
  yTopCover: number;
  yTopTip: number;
  yBotDust: number;
  yBotCover: number;
  yBotGlue: number;
  yBotTip: number;
}

/**
 * Shared Reverse Tuck End (RTE) folding carton geometry metrics centered at (0, 0),
 * synchronized across 2D CAD dieline, UV artwork studio, and 3D folding simulation.
 */
export function computeRteMetrics(params: BoxParams): RteMetrics {
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = params.boardThickness;
  const isBottomGlued = params.rteBottomSeal === 'glued';

  const pMain = innerL + T;
  const pSide = innerW + T;
  const bodyH = innerH + 2 * T;

  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const glueLap = hasGlueFlaps ? Math.max(8, Math.min(params.glueFlapLength, innerW * 0.85)) : 0;
  const glueTaper = hasGlueFlaps ? Math.min(4, glueLap * 0.3) : 0;
  const dustH = Math.max(10, Math.min(innerW * 0.58, 45));
  const dustRelief = Math.max(1.2, T * 2.5);
  const dustTaper = Math.min(6, dustH * 0.25);
  const tuckCoverH = innerW + T;
  const tongueH = Math.max(10, Math.min(22, innerW * 0.38, innerH * 0.35));
  const tongueInset = Math.max(1.0, T * 2.5);
  const botGlueFlapH = isBottomGlued
    ? Math.max(10, Math.min(Math.max(params.glueFlapLength, 14), innerH * 0.45, innerW * 0.55))
    : 0;
  const lockLen = Math.min(6, pMain * 0.08);
  const notchR =
    params.thumbNotchRadius > 1
      ? Math.min(params.thumbNotchRadius, pMain * 0.16, bodyH * 0.18)
      : 0;

  const totalW = glueLap + pSide + pMain + pSide + pMain;
  const x0 = -totalW / 2;
  const x1 = x0 + glueLap;
  const x2 = x1 + pSide;
  const x3 = x2 + pMain;
  const x4 = x3 + pSide;
  const x5 = x4 + pMain;

  const rawTopTip = -bodyH / 2 - tuckCoverH - tongueH;
  const rawBotTip = bodyH / 2 + tuckCoverH + (isBottomGlued ? botGlueFlapH : tongueH);
  const sheetMidY = (rawTopTip + rawBotTip) / 2;

  const y0 = -bodyH / 2 - sheetMidY;
  const y1 = bodyH / 2 - sheetMidY;
  const yTopDust = y0 - dustH;
  const yTopCover = y0 - tuckCoverH;
  const yTopTip = yTopCover - tongueH;
  const yBotDust = y1 + dustH;
  const yBotCover = y1 + tuckCoverH;
  const yBotGlue = yBotCover + botGlueFlapH;
  const yBotTip = isBottomGlued ? yBotGlue : yBotCover + tongueH;
  const totalH = yBotTip - yTopTip;

  return {
    innerL,
    innerW,
    innerH,
    T,
    isBottomGlued,
    pMain,
    pSide,
    bodyH,
    glueLap,
    glueTaper,
    dustH,
    dustRelief,
    dustTaper,
    tuckCoverH,
    tongueH,
    tongueInset,
    botGlueFlapH,
    lockLen,
    notchR,
    totalW,
    totalH,
    x0,
    x1,
    x2,
    x3,
    x4,
    x5,
    y0,
    y1,
    yTopDust,
    yTopCover,
    yTopTip,
    yBotDust,
    yBotCover,
    yBotGlue,
    yBotTip,
  };
}

export function getDrawerCount(params: Pick<BoxParams, 'style' | 'drawerCount'>): number {
  if (params.style !== 'drawer') return 1;
  return Math.max(1, Math.min(6, Math.round(params.drawerCount ?? 1)));
}

export interface DrawerMetrics {
  count: number;
  layout: 'vertical' | 'horizontal';
  T: number;
  wT: number;
  clear: number;
  trayOuterL: number;
  trayOuterW: number;
  trayOuterH: number;
  trayWrappedL: number;
  trayWrappedH: number;
  dividerT: number;
  sleeveInnerL: number;
  sleeveInnerH: number;
  sleeveLength: number;
  panelTopOuter: number;
  panelSideOuter: number;
  slotOffsets: Array<{ x: number; y: number }>;
  dividers: Array<{
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    z0: number;
    z1: number;
    label: string;
  }>;
}

/**
 * Shared multi-drawer sleeve geometry metrics synchronized across
 * 2D CAD dieline, Wrap UV layout, and clash-free 3D assembly animation.
 */
export function computeDrawerMetrics(params: BoxParams): DrawerMetrics {
  const count = getDrawerCount(params);
  const layout: 'vertical' | 'horizontal' =
    params.drawerLayout === 'horizontal' ? 'horizontal' : 'vertical';
  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;

  const trayOuterL = params.length + 2 * T;
  const trayOuterW = params.width + 2 * T;
  const trayOuterH = params.height + T;
  const trayWrappedL = trayOuterL + 2 * wT;
  const trayWrappedH = trayOuterH + 2 * wT;
  const dividerT = count > 1 ? T : 0;

  let sleeveInnerL: number;
  let sleeveInnerH: number;
  const sleeveLength = trayOuterW + 2 * wT + 1.0;

  const slotOffsets: Array<{ x: number; y: number }> = [];
  const dividers: DrawerMetrics['dividers'] = [];

  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const sleeveLapT = hasGlueFlaps ? T : 0;

  if (layout === 'horizontal') {
    sleeveInnerL =
      count * trayWrappedL + (count - 1) * dividerT + (count + 1) * clear;
    sleeveInnerH = trayWrappedH + sleeveLapT + 2 * clear;

    const pitchX = trayWrappedL + clear + dividerT;
    const startX = -sleeveInnerL / 2 + clear + trayWrappedL / 2;
    const slotY = T + wT + clear;

    for (let i = 0; i < count; i++) {
      const cx = startX + i * pitchX;
      slotOffsets.push({ x: cx, y: slotY });
      if (i < count - 1) {
        const dx0 = cx + trayWrappedL / 2 + clear * 0.5;
        dividers.push({
          x0: dx0,
          x1: dx0 + dividerT,
          y0: T + 0.08,
          y1: T + sleeveInnerH - 0.08,
          z0: -sleeveLength / 2 + 1,
          z1: sleeveLength / 2 - 1,
          label: `DIVIDER_V_${i + 1}`,
        });
      }
    }
  } else {
    // Vertical stack (default): N drawers stacked along Y inside a single tall rigid sleeve
    sleeveInnerL = trayWrappedL + 2 * clear;
    sleeveInnerH =
      count * trayWrappedH + (count - 1) * dividerT + (count + 1) * clear + sleeveLapT;

    const pitchY = trayWrappedH + clear + dividerT;
    const startY = T + wT + clear;

    for (let i = 0; i < count; i++) {
      const sy = startY + i * pitchY;
      slotOffsets.push({ x: 0, y: sy });
      if (i < count - 1) {
        const dy0 = T + clear + (i + 1) * trayWrappedH + i * (dividerT + clear) + clear * 0.5;
        dividers.push({
          x0: -sleeveInnerL / 2 + 0.3,
          x1: sleeveInnerL / 2 - 0.3,
          y0: dy0,
          y1: dy0 + dividerT,
          z0: -sleeveLength / 2 + 1,
          z1: sleeveLength / 2 - 1,
          label: `DIVIDER_H_${i + 1}`,
        });
      }
    }
  }

  const panelTopOuter = sleeveInnerL + 2 * T;
  const panelSideOuter = sleeveInnerH + 2 * T;

  return {
    count,
    layout,
    T,
    wT,
    clear,
    trayOuterL,
    trayOuterW,
    trayOuterH,
    trayWrappedL,
    trayWrappedH,
    dividerT,
    sleeveInnerL,
    sleeveInnerH,
    sleeveLength,
    panelTopOuter,
    panelSideOuter,
    slotOffsets,
    dividers,
  };
}

export function formatDim(mm: number, unit: 'mm' | 'in', decimals?: number): string {
  if (unit === 'in') {
    const val = mm / 25.4;
    return val.toFixed(decimals ?? 3);
  }
  return mm.toFixed(decimals ?? 2);
}

export function fromUnit(val: number, unit: 'mm' | 'in'): number {
  return unit === 'in' ? val * 25.4 : val;
}

export function toUnit(mm: number, unit: 'mm' | 'in'): number {
  return unit === 'in' ? mm / 25.4 : mm;
}
