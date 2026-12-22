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
  reftLockType: 'tabs',
  drawerCount: 1,
  drawerLayout: 'vertical',
  bagHandleDrop: 22,
  bagHandleSpacing: 110,
  bagHandleHoleRadius: 3.0,
  bagBottomOverlap: 20,
  bagHandleColor: '#7c2d12',
  windowEnabled: false,
  windowShape: 'rect',
  windowPanel: 'top',
  windowLength: 75,
  windowWidth: 45,
  windowOffsetX: 0,
  windowOffsetY: 0,
  windowFilm: true,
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
  {
    id: 'preset-luxury-bag',
    name: 'Luxury Boutique Paper Bag',
    description: '300 × 130 × 420 mm · 0.35mm Art Paper · Gusseted Tote & Cord Handles',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'bag',
      length: 300,
      width: 130,
      height: 420,
      bagHandleDrop: 22,
      bagHandleSpacing: 110,
      bagHandleHoleRadius: 3.0,
      bagBottomOverlap: 20,
      bagHandleColor: '#7c2d12',
      boardThickness: 0.35,
      creaseMethod: 'double-crease',
      glueFlapLength: 24,
      includeGlueFlaps: true,
      wrapThickness: 0.08,
      wrapTurnIn: 42,
      fitClearance: 0.25,
      bleed: 3.0,
      includeWrap: true,
      partName: 'Luxury Boutique Paper Shopping Bag',
      partNumber: 'FC-BAG-601',
      materialLabel: '270gsm Coated Kraft Paper (0.35mm) + Twisted Cord Handles',
    },
  },
  {
    id: 'preset-mailer-reft',
    name: 'Roll-End Front Tuck Mailer',
    description: '220 × 150 × 65 mm · 1.5mm E-Flute Mailer · Front Lock Tabs or Cherry Locks',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'reft',
      reftLockType: 'tabs',
      length: 220,
      width: 150,
      height: 65,
      windowEnabled: false,
      windowShape: 'rect',
      windowPanel: 'top',
      windowLength: 110,
      windowWidth: 65,
      windowOffsetX: 0,
      windowOffsetY: 0,
      windowFilm: true,
      boardThickness: 1.5,
      creaseMethod: 'double-crease',
      glueFlapLength: 16,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.4,
      bleed: 3.0,
      includeWrap: false,
      partName: 'E-Flute Roll-End Front Tuck Mailer',
      partNumber: 'FC-REFT-701',
      materialLabel: '1.5mm E-Flute Corrugated Board · Direct Print',
    },
  },
  {
    id: 'preset-bakery-gable',
    name: 'Bakery & Gift Gable Box',
    description: '180 × 110 × 135 mm · 0.45mm FBB Gable Carry Box · Die-Cut Window',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'gable',
      length: 180,
      width: 110,
      height: 135,
      gablePeakHeight: 52,
      gableHandleHeight: 52,
      gableHandleHoleWidth: 92,
      gableHandleHoleHeight: 24,
      windowEnabled: true,
      windowShape: 'rect',
      windowPanel: 'front',
      windowLength: 108,
      windowWidth: 68,
      windowOffsetX: 0,
      windowOffsetY: 0,
      windowFilm: true,
      boardThickness: 0.45,
      creaseMethod: 'double-crease',
      glueFlapLength: 16,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.35,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Bakery & Gift Carry Gable Box',
      partNumber: 'FC-GBL-801',
      materialLabel: '350gsm FBB Folding Carton (0.45mm) + Clear PET Window',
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

export const MAILER_GRADES = [
  { label: '0.50 mm · 380gsm Heavy Folding Carton', thickness: 0.5 },
  { label: '0.80 mm · 550gsm Thick Kraft Board', thickness: 0.8 },
  { label: '1.20 mm · F-Flute Micro Corrugated', thickness: 1.2 },
  { label: '1.50 mm · E-Flute Corrugated Mailer', thickness: 1.5 },
  { label: '2.00 mm · Heavy E-Flute Board', thickness: 2.0 },
  { label: '3.00 mm · B-Flute Corrugated Mailer', thickness: 3.0 },
];

export const BAG_GRADES = [
  { label: '0.20 mm · 160gsm Kraft Shopping Paper', thickness: 0.20 },
  { label: '0.30 mm · 230gsm Coated Art Paper', thickness: 0.30 },
  { label: '0.35 mm · 270gsm Luxury Boutique Board', thickness: 0.35 },
  { label: '0.45 mm · 350gsm Rigid Card Tote', thickness: 0.45 },
  { label: '0.65 mm · 450gsm Heavy Duplex Bag', thickness: 0.65 },
  { label: '1.00 mm · 650gsm Structural Tote Board', thickness: 1.00 },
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

export interface BagMetrics {
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  pFront: number;
  pGusset: number;
  halfGusset: number;
  bodyH: number;
  cuffH: number;
  botOverlap: number;
  botFlapH: number;
  glueLap: number;
  glueTaper: number;
  holeDrop: number;
  holeSpan: number;
  holeR: number;
  handleColor: string;
  totalW: number;
  totalH: number;
  x0: number;
  x1: number;
  x2: number;
  x3: number;
  x4: number;
  x5: number;
  xMidR: number;
  xMidL: number;
  yTopEdge: number;
  yTopCrease: number;
  yGussetFlat: number;
  yBotCrease: number;
  yBotEdge: number;
}

/**
 * Shared Gusseted Paper Shopping Bag geometry metrics centered at (0, 0),
 * synchronized across 2D CAD dieline, Wrap UV layout, and 3D folding animation.
 */
export function computeBagMetrics(params: BoxParams): BagMetrics {
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = Math.max(0.12, params.boardThickness);

  // Thickness compensation: external fold widths include sheet caliper T
  const pFront = innerL + T;
  const pGusset = innerW + T;
  const halfGusset = pGusset / 2;
  const bodyH = innerH + T;

  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const glueLap = hasGlueFlaps ? Math.max(10, Math.min(params.glueFlapLength || 24, innerW * 0.85, 55)) : 0;
  const glueTaper = hasGlueFlaps ? Math.min(6, glueLap * 0.25) : 0;

  const rawCuff = params.wrapTurnIn > 5 ? params.wrapTurnIn : 42;
  const cuffH = Math.max(18, Math.min(rawCuff, bodyH * 0.35, 80));

  const rawOverlap = params.bagBottomOverlap ?? 20;
  const botOverlap = hasGlueFlaps
    ? Math.max(8, Math.min(rawOverlap, halfGusset * 0.95, 45))
    : Math.max(8, Math.min(16, halfGusset * 0.5));
  const botFlapH = halfGusset + botOverlap;

  const holeDrop = Math.max(8, Math.min(params.bagHandleDrop ?? 22, cuffH - 5, bodyH * 0.2));
  const holeSpan = Math.max(28, Math.min(params.bagHandleSpacing ?? Math.min(110, innerL * 0.42), pFront - 28));
  const holeR = Math.max(1.6, Math.min(params.bagHandleHoleRadius ?? 3.0, 6.5));
  const handleColor = params.bagHandleColor || '#7c2d12';

  const totalW = glueLap + pFront + pGusset + pFront + pGusset;
  const x0 = -totalW / 2;
  const x1 = x0 + glueLap;
  const x2 = x1 + pFront;
  const x3 = x2 + pGusset;
  const x4 = x3 + pFront;
  const x5 = x4 + pGusset;
  const xMidR = (x2 + x3) / 2;
  const xMidL = (x4 + x5) / 2;

  const totalH = cuffH + bodyH + botFlapH;
  const yTopEdge = -totalH / 2;
  const yTopCrease = yTopEdge + cuffH;
  const yBotCrease = yTopCrease + bodyH;
  const yGussetFlat = yBotCrease - halfGusset;
  const yBotEdge = yBotCrease + botFlapH;

  return {
    innerL,
    innerW,
    innerH,
    T,
    pFront,
    pGusset,
    halfGusset,
    bodyH,
    cuffH,
    botOverlap,
    botFlapH,
    glueLap,
    glueTaper,
    holeDrop,
    holeSpan,
    holeR,
    handleColor,
    totalW,
    totalH,
    x0,
    x1,
    x2,
    x3,
    x4,
    x5,
    xMidR,
    xMidL,
    yTopEdge,
    yTopCrease,
    yGussetFlat,
    yBotCrease,
    yBotEdge,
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

export interface ReftMetrics {
  lockType: 'tabs' | 'cherry';
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  rollBridge: number;
  frontLockClear: number;
  baseW: number;
  baseD: number;
  baseHalfW: number;
  baseHalfD: number;
  wallH: number;
  innerSideH: number;
  dustW: number;
  dustInsetTop: number;
  wallTrimZ: number;
  innerWingTrimZ: number;
  slotW: number;
  slotLen: number;
  slotGapZ: number;
  slot1Z0: number;
  slot1Z1: number;
  slot2Z0: number;
  slot2Z1: number;
  slotOffsetFromEdge: number;
  tabDepth: number;
  lidDepth: number;
  earW: number;
  earShoulder: number;
  earTopDrop: number;
  frontSlotDistFromBottom: number;
  frontFlapH: number;
  frontFlapInset: number;
  frontLockTabW: number;
  frontLockTabDepth: number;
  frontSlotW: number;
  frontSlotH: number;
  frontSlotCenterX: number;
  // Cherry-lock parameters (when lockType === 'cherry')
  cherryInset: number;
  cherryHingeX: number;
  cherryLockW: number;
  cherryTopClear: number;
  cherrySlotW: number;
  cherrySlotH: number;
  cherrySlotCenterZ: number;
  totalW: number;
  totalH: number;
  // Sheet-centered X coords (-totalW/2 .. +totalW/2)
  xLTab: number;
  xLInnerEnd: number;
  xLRoll2: number;
  xLRoll1: number;
  xBaseLeft: number;
  xBaseRight: number;
  xRRoll1: number;
  xRRoll2: number;
  xRInnerEnd: number;
  xRTab: number;
  // Sheet-centered Y coords (-totalH/2 .. +totalH/2)
  yFrontLockEnd: number;
  yFrontFlapEnd: number;
  yLidEnd: number;
  yBackEnd: number;
  yBaseTop: number;
  yBaseBot: number;
  yFrontEnd: number;
}

/**
 * Shared Roll-End Front Tuck (REFT / FEFCO 0427 Mailer Box with Locking Dust Flaps & Front Tabs or Cherry Locks)
 * centered at (0, 0), synchronized across 2D CAD dieline, Wrap UV sheet, and 3D folding kinematics.
 */
export function computeReftMetrics(params: BoxParams): ReftMetrics {
  const lockType: 'tabs' | 'cherry' = params.reftLockType === 'cherry' ? 'cherry' : 'tabs';
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = Math.max(0.25, params.boardThickness);

  // Double roll-end side cavity houses: Outer Wall (T) + Dust Flap (T) + 0.4mm fold relief + Inner Wall (T)
  const rollBridge = 3 * T + 0.4;
  // Front wall lock pocket allowance so front-tuck tabs lock cleanly inside front wall without encroaching on innerW
  const frontLockClear = lockType === 'cherry' ? Math.max(3.5, T * 2.0) : Math.max(5.5, T * 3.2);
  const baseW = innerL + 2 * rollBridge;
  const baseD = innerW + 2 * T + frontLockClear;
  const baseHalfW = baseW / 2;
  const baseHalfD = baseD / 2;

  const wallH = innerH + T;
  const innerSideH = Math.max(8, innerH - 0.35);
  const maxSafeDustW = Math.max(6, (baseD - 2 * (T + 0.15) - 2.0) / 2);
  const dustW = Math.min(maxSafeDustW, Math.max(12, Math.min(innerW * 0.4, 50)));
  const dustInsetTop = Math.max(0.45, T * 0.45);
  const wallTrimZ = Math.max(0.6, T + 0.15);
  const innerWingTrimZ = Math.max(1.4, T + 0.7);

  const slotW = Math.max(1.3, T + 0.4);
  const tabDepth = Math.max(3.5, Math.min(8, T * 3.5));
  const slotLen = Math.max(10, Math.min(28, baseD * 0.22));
  const slotGapZ = Math.max(10, Math.min(44, (baseD - 2 * innerWingTrimZ - 2 * slotLen) * 0.42));
  const slot1Z0 = -slotGapZ / 2 - slotLen;
  const slot1Z1 = -slotGapZ / 2;
  const slot2Z0 = slotGapZ / 2;
  const slot2Z1 = slotGapZ / 2 + slotLen;
  // Center base lock slots directly beneath Inner Roll Wall (at X = ±(baseHalfW - rollBridge + T/2))
  const slotOffsetFromEdge = Math.max(0.8, rollBridge - T - 0.2);

  // Top lid extends across outer front wall (baseD + T) and hinges down over the Front Wall
  const lidDepth = baseD + T;
  const earW = Math.max(16, Math.min(innerH * 0.78, 42));
  const earShoulder = Math.max(5.0, Math.min(12, earW * 0.32));
  const earTopDrop = Math.max(4.0, Math.min(10, earW * 0.24));

  // Front Wall Lock Slots + Front Tuck Panel + 2 Locking Tabs OR Cherry Locks
  const frontSlotDistFromBottom =
    lockType === 'cherry'
      ? Math.max(2.6, Math.min(5.0, wallH * 0.07))
      : Math.max(10, Math.min(18, wallH * 0.28));
  const frontFlapH = Math.max(12, wallH + T - frontSlotDistFromBottom);
  const cherryInset = rollBridge + T + 0.7;
  const cherryHingeX = Math.max(12, baseHalfW - cherryInset);
  const cherryLockW = Math.max(14, Math.min(26, frontFlapH * 0.42, innerW * 0.28));
  const cherryTopClear = T + 2.2;
  const cherrySlotW = Math.max(1.4, T + 0.55);
  const cherrySlotTop = Math.max(frontSlotDistFromBottom + 4, wallH - 1.7);
  const cherrySlotBot = Math.max(1.8, frontSlotDistFromBottom - 0.5);
  const cherrySlotH = Math.max(6, cherrySlotTop - cherrySlotBot);
  const cherrySlotCenterZ = (cherrySlotTop + cherrySlotBot) / 2;

  const frontFlapInset =
    lockType === 'cherry' ? cherryInset : Math.min(3.5, Math.max(0.8, T * 0.8));
  const frontLockTabW = Math.max(16, Math.min(46, (baseW - 2 * rollBridge) * 0.24));
  const frontLockTabDepth =
    lockType === 'cherry'
      ? 0
      : Math.max(5.0, Math.min(frontSlotDistFromBottom - 1.5, frontLockClear + T - 0.4));
  const frontSlotW = frontLockTabW + 2.0;
  const frontSlotH = Math.max(1.4, T + 0.5);
  const frontSlotCenterX = Math.max(
    frontLockTabW * 0.72,
    Math.min((baseW - 2 * rollBridge) * 0.25, baseHalfW - rollBridge - frontSlotW * 0.6 - 4)
  );

  const xBaseLeft = -baseHalfW;
  const xBaseRight = baseHalfW;
  const xLRoll1 = xBaseLeft - wallH;
  const xLRoll2 = xLRoll1 - rollBridge;
  const xLInnerEnd = xLRoll2 - innerSideH;
  const xLTab = xLInnerEnd - tabDepth;
  const xRRoll1 = xBaseRight + wallH;
  const xRRoll2 = xRRoll1 + rollBridge;
  const xRInnerEnd = xRRoll2 + innerSideH;
  const xRTab = xRInnerEnd + tabDepth;
  const totalW = Math.max(
    xRTab - xLTab,
    baseW + 2 * Math.max(dustW, earW),
    lockType === 'cherry' ? (cherryHingeX + cherryLockW) * 2 : 0
  );

  const rawTop = -baseHalfD - wallH - lidDepth - frontFlapH - frontLockTabDepth;
  const rawBot = baseHalfD + wallH;
  const sheetMidY = (rawTop + rawBot) / 2;

  const yFrontLockEnd = rawTop - sheetMidY;
  const yFrontFlapEnd = -baseHalfD - wallH - lidDepth - frontFlapH - sheetMidY;
  const yLidEnd = -baseHalfD - wallH - lidDepth - sheetMidY;
  const yBackEnd = -baseHalfD - wallH - sheetMidY;
  const yBaseTop = -baseHalfD - sheetMidY;
  const yBaseBot = baseHalfD - sheetMidY;
  const yFrontEnd = rawBot - sheetMidY;
  const totalH = yFrontEnd - yFrontLockEnd;

  return {
    lockType,
    innerL,
    innerW,
    innerH,
    T,
    rollBridge,
    frontLockClear,
    baseW,
    baseD,
    baseHalfW,
    baseHalfD,
    wallH,
    innerSideH,
    dustW,
    dustInsetTop,
    wallTrimZ,
    innerWingTrimZ,
    slotW,
    slotLen,
    slotGapZ,
    slot1Z0,
    slot1Z1,
    slot2Z0,
    slot2Z1,
    slotOffsetFromEdge,
    tabDepth,
    lidDepth,
    earW,
    earShoulder,
    earTopDrop,
    frontSlotDistFromBottom,
    frontFlapH,
    frontFlapInset,
    frontLockTabW,
    frontLockTabDepth,
    frontSlotW,
    frontSlotH,
    frontSlotCenterX,
    cherryInset,
    cherryHingeX,
    cherryLockW,
    cherryTopClear,
    cherrySlotW,
    cherrySlotH,
    cherrySlotCenterZ,
    totalW,
    totalH,
    xLTab,
    xLInnerEnd,
    xLRoll2,
    xLRoll1,
    xBaseLeft,
    xBaseRight,
    xRRoll1,
    xRRoll2,
    xRInnerEnd,
    xRTab,
    yFrontLockEnd,
    yFrontFlapEnd,
    yLidEnd,
    yBackEnd,
    yBaseTop,
    yBaseBot,
    yFrontEnd,
  };
}

export interface GableMetrics {
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  pMain: number;
  pSide: number;
  bodyH: number;
  glueLap: number;
  glueTaper: number;
  gableRise: number;
  halfRun: number;
  gableSlant: number;
  roofTiltRad: number;
  roofTaper: number;
  ridgeW: number;
  triSlant: number;
  triApexH: number;
  triApexR: number;
  endTiltRad: number;
  triSlotW: number;
  triSlotH: number;
  triSlotDistFromEaves: number;
  handleH: number;
  hornShoulderH: number;
  earStepOut: number;
  earTopDip: number;
  notchInset: number;
  handHoleW: number;
  handHoleH: number;
  handHoleR: number;
  handHoleCenterOffset: number;
  handleTopStrap: number;
  handleBotBridge: number;
  maxHandHoleW: number;
  maxHandHoleH: number;
  botMainH: number;
  botSideH: number;
  botNotchDepth: number;
  botNotchSpan: number;
  botNotchApexOffsetFromRight: number;
  botSideChamfer: number;
  totalW: number;
  totalH: number;
  // Sheet-centered X coordinates (-totalW/2 .. +totalW/2)
  x0: number; // outer glue flap edge
  x1: number; // Front left crease
  x2: number; // Front/Right crease
  x3: number; // Right/Back crease
  x4: number; // Back/Left crease
  x5: number; // Left outer edge
  // Sheet-centered Y coordinates (-totalH/2 .. +totalH/2)
  yHandleTop: number;
  yHandleBar: number;
  yRidgeTop: number;
  yEavesTop: number;
  yBotCrease: number;
  yBotMainEdge: number;
  yBotSideEdge: number;
}

/**
 * Shared Gable Box geometry metrics centered at (0, 0),
 * synchronized across 2D CAD dieline, Print UV sheet, and 3D folding animation.
 */
export function computeGableMetrics(params: BoxParams): GableMetrics {
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = Math.max(0.25, params.boardThickness);

  const pMain = innerL + T;
  const pSide = innerW + T;
  const bodyH = innerH + T;

  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const glueLap = hasGlueFlaps ? Math.max(10, Math.min(params.glueFlapLength || 15, innerW * 0.8, 36)) : 0;
  const glueTaper = hasGlueFlaps ? Math.min(6, glueLap * 0.35) : 0;

  const defaultRise = Math.round(Math.max(24, Math.min(innerW * 0.52, 65)));
  const gableRise = Math.max(
    18,
    Math.min(params.gablePeakHeight ?? defaultRise, Math.max(48, innerW * 1.1), 130)
  );
  const halfRun = Math.max(5, pSide / 2 - 0.15);
  const gableSlant = Math.hypot(halfRun, gableRise);
  const roofTiltRad = Math.atan2(halfRun, gableRise);

  const roofTaper = Math.min(Math.max(7, pMain * 0.115), pMain * 0.18, 28);
  const ridgeW = Math.max(24, pMain - 2 * roofTaper);
  const triSlant = Math.hypot(roofTaper, gableRise);
  const endTiltRad = Math.atan2(roofTaper, gableRise);
  const cosEnd = Math.max(0.25, Math.cos(endTiltRad));

  const defaultHandleH = Math.round(Math.max(36, Math.min(58, gableRise * 0.96, ridgeW * 0.42)));
  const handleH = Math.max(26, Math.min(params.gableHandleHeight ?? defaultHandleH, 90));
  const hornShoulderH = Math.min(handleH * 0.44, 28);
  // Bold lock horn flared generously past ridge edge while staying inside pMain/2 during roof fold
  const earStepOut = Math.min(
    Math.max(2.5, roofTaper - 2.0),
    Math.max(8.5, roofTaper * 0.62, pMain * 0.085)
  );
  // Gentler top dip yields a flatter, wider, more comfortable carrying bar
  const earTopDip = Math.max(4, Math.min(8.5, handleH * 0.14));
  const notchInset = Math.min(earStepOut * 0.65 + 3, ridgeW * 0.16);

  // End triangle rises cleanly past the handle bar so the tall lock slit captures both handles & horns
  const triApexR = Math.min(7.5, Math.max(3.5, pSide * 0.068));
  const slotBotDist = Math.max(4, triSlant - 1.5);
  const slotTopDist = triSlant + Math.max(8, handleH - earTopDip * 0.7) / cosEnd;
  const triApexH = slotTopDist + Math.max(16, triApexR * 2.8);
  const triSlotW = Math.max(2.0, 2 * T + 1.4);
  const triSlotH = Math.max(12, slotTopDist - slotBotDist);
  // Distance from eaves crease to the bottom edge of the vertical lock slit
  const triSlotDistFromEaves = slotBotDist;

  // Ergonomic pill grip cutout: wider opening + thicker top carrying strap above the hole
  const usableGripH = Math.max(14, handleH - earTopDip);
  const maxHandHoleW = Math.max(20, Math.round(ridgeW - 2 * Math.max(11, notchInset * 0.72)));
  const defaultHoleW = Math.round(Math.max(24, Math.min(maxHandHoleW, ridgeW * 0.68, 96)));
  const handHoleW = Math.max(18, Math.min(params.gableHandleHoleWidth ?? defaultHoleW, maxHandHoleW));

  const minTopStrap = Math.max(8, Math.min(11, usableGripH * 0.24));
  const minBotBridge = Math.max(5.5, Math.min(8, usableGripH * 0.16));
  const maxHandHoleH = Math.max(10, Math.floor(usableGripH - minTopStrap - minBotBridge));
  const defaultHoleH = Math.round(Math.max(10, Math.min(maxHandHoleH, usableGripH * 0.54, 28)));
  const handHoleH = Math.max(10, Math.min(params.gableHandleHoleHeight ?? defaultHoleH, maxHandHoleH));
  const handHoleR = handHoleH / 2;
  const extraGripH = Math.max(0, usableGripH - handHoleH);
  const handleTopStrap = Math.max(minTopStrap, extraGripH * 0.62);
  const handleBotBridge = Math.max(0, extraGripH - handleTopStrap);
  const handHoleCenterOffset = handleBotBridge + handHoleH / 2;

  // Fully closed crash-lock bottom flaps (no fixed height cap, guaranteed overlap even at V-notch)
  const botNotchDepth = Math.min(14, Math.max(4, pSide * 0.08));
  const botMainH = Math.max(
    18,
    Math.min(pSide * 0.92, Math.max(pSide * 0.56 + botNotchDepth, pSide * 0.64))
  );
  const botSideH = Math.max(14, Math.min(pSide * 0.68, pMain * 0.48));
  const botNotchSpan = Math.min(pMain * 0.30, Math.max(16, botNotchDepth * 2.4));
  const botNotchApexOffsetFromRight = Math.min(pMain * 0.48, Math.max(botNotchSpan * 0.65, pMain * 0.32));
  const botSideChamfer = Math.min(pSide * 0.58, botSideH * 0.92);

  const totalW = glueLap + pMain + pSide + pMain + pSide;
  const x0 = -totalW / 2;
  const x1 = x0 + glueLap;
  const x2 = x1 + pMain;
  const x3 = x2 + pSide;
  const x4 = x3 + pMain;
  const x5 = x4 + pSide;

  const rawTop = -bodyH / 2 - Math.max(gableSlant + handleH, triApexH);
  const rawBot = bodyH / 2 + botMainH;
  const sheetMidY = (rawTop + rawBot) / 2;

  const yHandleTop = -bodyH / 2 - gableSlant - handleH - sheetMidY;
  const yHandleBar = yHandleTop + earTopDip;
  const yRidgeTop = yHandleTop + handleH;
  const yEavesTop = yRidgeTop + gableSlant;
  const yBotCrease = yEavesTop + bodyH;
  const yBotMainEdge = yBotCrease + botMainH;
  const yBotSideEdge = yBotCrease + botSideH;
  const totalH = Math.max(yBotMainEdge - yHandleTop, yBotMainEdge - (yEavesTop - triApexH));

  return {
    innerL,
    innerW,
    innerH,
    T,
    pMain,
    pSide,
    bodyH,
    glueLap,
    glueTaper,
    gableRise,
    halfRun,
    gableSlant,
    roofTiltRad,
    roofTaper,
    ridgeW,
    triSlant,
    triApexH,
    triApexR,
    endTiltRad,
    triSlotW,
    triSlotH,
    triSlotDistFromEaves,
    handleH,
    hornShoulderH,
    earStepOut,
    earTopDip,
    notchInset,
    handHoleW,
    handHoleH,
    handHoleR,
    handHoleCenterOffset,
    handleTopStrap,
    handleBotBridge,
    maxHandHoleW,
    maxHandHoleH,
    botMainH,
    botSideH,
    botNotchDepth,
    botNotchSpan,
    botNotchApexOffsetFromRight,
    botSideChamfer,
    totalW,
    totalH,
    x0,
    x1,
    x2,
    x3,
    x4,
    x5,
    yHandleTop,
    yHandleBar,
    yRidgeTop,
    yEavesTop,
    yBotCrease,
    yBotMainEdge,
    yBotSideEdge,
  };
}

export interface ComputedWindowCutout {
  shape: 'rect' | 'circle';
  panel: 'top' | 'front';
  length: number;
  width: number;
  offsetX: number;
  offsetY: number;
  r: number;
  cornerRadius: number;
}

export function getDefaultWindowPanel(style: BoxParams['style']): 'top' | 'front' {
  return style === 'rte' || style === 'bag' || style === 'gable' ? 'front' : 'top';
}

export function getEffectiveWindowPanelSize(params: BoxParams): {
  panel: 'top' | 'front';
  panelW: number;
  panelH: number;
} {
  const rawPanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
  const panel: 'top' | 'front' = params.style === 'bag' ? 'front' : rawPanel;
  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;

  if (params.style === 'reft') {
    const m = computeReftMetrics(params);
    return panel === 'top'
      ? { panel, panelW: m.baseW, panelH: m.lidDepth }
      : { panel, panelW: m.baseW, panelH: m.wallH };
  }
  if (params.style === 'rte') {
    const m = computeRteMetrics(params);
    return panel === 'top'
      ? { panel, panelW: m.pMain, panelH: m.tuckCoverH }
      : { panel, panelW: m.pMain, panelH: m.bodyH };
  }
  if (params.style === 'bag') {
    const m = computeBagMetrics(params);
    return { panel: 'front', panelW: m.pFront, panelH: m.bodyH - m.cuffH * 0.25 };
  }
  if (params.style === 'gable') {
    const m = computeGableMetrics(params);
    return panel === 'top'
      ? { panel, panelW: m.ridgeW, panelH: m.gableSlant }
      : { panel, panelW: m.pMain, panelH: m.bodyH };
  }
  if (params.style === 'telescoping') {
    const off = T + wT + clear;
    const lidInnerL = params.length + 2 * off + 2 * T;
    const lidInnerW = params.width + 2 * off;
    return panel === 'top'
      ? { panel, panelW: lidInnerL + 2 * T, panelH: lidInnerW + 2 * T }
      : { panel, panelW: lidInnerL + 2 * T, panelH: params.lidHeight + T };
  }
  if (params.style === 'shoulder') {
    const neckWrapClear = wT + clear * 0.5;
    const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
    return panel === 'top'
      ? { panel, panelW: baseInnerL + 2 * T, panelH: baseInnerW + 2 * T }
      : { panel, panelW: baseInnerL + 2 * T, panelH: params.lidHeight + T };
  }
  if (params.style === 'magnetic') {
    const trayOuterL = params.length + 2 * T;
    const trayOuterW = params.width + 2 * T;
    const trayOuterH = params.height + T;
    const lip = Math.max(4.0, T + 2 * wT + clear + 1.2);
    const coverL = trayOuterL + 2 * lip;
    const coverW = trayOuterW + lip;
    const spineW = trayOuterH + 2 * T + 2 * wT + clear;
    return panel === 'top'
      ? { panel, panelW: coverL, panelH: coverW }
      : { panel, panelW: coverL, panelH: spineW };
  }
  // Drawer sleeve
  const dm = computeDrawerMetrics(params);
  return panel === 'top'
    ? { panel, panelW: dm.panelTopOuter, panelH: dm.sleeveLength }
    : { panel, panelW: dm.panelSideOuter, panelH: dm.sleeveLength };
}

/**
 * Computes safe clamped preview window geometry inside a panel frame of size (panelW × panelH).
 * Center (0, 0) corresponds to panel center; offsetX is along panel width, offsetY along panel height.
 */
export function computePanelWindowCutout(
  params: BoxParams,
  panelW: number,
  panelH: number,
  marginMm = 5
): ComputedWindowCutout | null {
  if (!params.windowEnabled) return null;
  const effMargin = Math.min(marginMm, panelW * 0.18, panelH * 0.18);
  const maxLen = Math.max(6, panelW - effMargin * 2);
  const maxWid = Math.max(6, panelH - effMargin * 2);

  const shape: 'rect' | 'circle' = params.windowShape === 'circle' ? 'circle' : 'rect';
  const rawLen = Math.max(6, params.windowLength ?? Math.min(75, maxLen * 0.6));
  const rawWid = Math.max(6, params.windowWidth ?? Math.min(45, maxWid * 0.6));

  let length = Math.min(maxLen, rawLen);
  let width = Math.min(maxWid, rawWid);
  let r = 0;
  if (shape === 'circle') {
    const dia = Math.max(6, Math.min(length, width, maxLen, maxWid));
    length = dia;
    width = dia;
    r = dia / 2;
  }

  const maxOffX = Math.max(0, (panelW - length) / 2 - effMargin);
  const maxOffY = Math.max(0, (panelH - width) / 2 - effMargin);
  const offsetX = Math.max(-maxOffX, Math.min(maxOffX, params.windowOffsetX ?? 0));
  const offsetY = Math.max(-maxOffY, Math.min(maxOffY, params.windowOffsetY ?? 0));
  const cornerRadius =
    shape === 'rect' ? Math.min(3.5, length * 0.12, width * 0.12) : r;

  return {
    shape,
    panel: params.windowPanel ?? getDefaultWindowPanel(params.style),
    length,
    width,
    offsetX,
    offsetY,
    r,
    cornerRadius,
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
