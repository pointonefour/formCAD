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
  crashlockHangTab: true,
  crashlockHangTabHeight: 28,
  crashlockHangSlotShape: 'round',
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
  {
    id: 'preset-shipping-rsc',
    name: 'RSC Shipping Carton (FEFCO 0201)',
    description: '300 × 200 × 180 mm · 3.0mm B-Flute Corrugated · Regular Slotted',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'rsc',
      length: 300,
      width: 200,
      height: 180,
      boardThickness: 3.0,
      creaseMethod: 'double-crease',
      glueFlapLength: 32,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.5,
      bleed: 3.0,
      includeWrap: false,
      partName: 'RSC Shipping Carton (FEFCO 0201)',
      partNumber: 'FC-RSC-0201',
      materialLabel: '3.0mm B-Flute Corrugated Board · Direct Print',
    },
  },
  {
    id: 'preset-retail-ste',
    name: 'Straight Tuck End Carton (STE)',
    description: '85 × 50 × 135 mm · 0.45mm FBB Carton · Same-Side Tuck Flaps',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'ste',
      length: 85,
      width: 50,
      height: 135,
      thumbNotchRadius: 8,
      boardThickness: 0.45,
      creaseMethod: 'double-crease',
      glueFlapLength: 14,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.3,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Straight Tuck End Carton (STE)',
      partNumber: 'FC-STE-502',
      materialLabel: '350gsm FBB Folding Carton (0.45mm) · Direct Print',
    },
  },
  {
    id: 'preset-retail-crashlock',
    name: 'Crash-Lock Bottom Retail Carton',
    description: '95 × 55 × 130 mm · 0.45mm FBB · Auto-Lock Base & Hang Slot',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'crashlock',
      length: 95,
      width: 55,
      height: 130,
      thumbNotchRadius: 8,
      crashlockHangTab: true,
      crashlockHangTabHeight: 28,
      crashlockHangSlotShape: 'round',
      boardThickness: 0.45,
      creaseMethod: 'double-crease',
      glueFlapLength: 15,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.3,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Crash-Lock Bottom Retail Carton',
      partNumber: 'FC-CLB-503',
      materialLabel: '350gsm FBB Folding Carton (0.45mm) · Auto-Lock Base',
    },
  },
  {
    id: 'preset-cylinder-tube',
    name: 'Round / Cylinder Rigid Tube',
    description: 'Ø100 × 140 mm · 2.0mm Spiral-Wound Board · Telescoping Lid',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'cylinder',
      length: 100,
      width: 100,
      height: 140,
      lidHeight: 50,
      boardThickness: 2.0,
      creaseMethod: 'double-crease',
      glueFlapLength: 16,
      includeGlueFlaps: true,
      wrapThickness: 0.15,
      wrapTurnIn: 14,
      fitClearance: 0.4,
      bleed: 3.0,
      includeWrap: true,
      partName: 'Round Rigid Cylinder Tube',
      partNumber: 'FC-CYL-901',
      materialLabel: '2.0mm Spiral-Wound Rigid Tube + 120gsm Art Wrap',
    },
  },
  {
    id: 'preset-pillow-box',
    name: 'Pillow Gift Box',
    description: '140 × 90 × 32 mm · 0.40mm FBB · Curved End Tuck Flaps',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'pillow',
      length: 140,
      width: 90,
      height: 32,
      thumbNotchRadius: 9,
      boardThickness: 0.4,
      creaseMethod: 'double-crease',
      glueFlapLength: 12,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.2,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Curved Pillow Gift Box',
      partNumber: 'FC-PLW-902',
      materialLabel: '300gsm FBB Folding Carton (0.40mm) · Direct Print',
    },
  },
  {
    id: 'preset-polygon-hex',
    name: 'Hexagon Gift Box',
    description: 'Ø100 × 75 mm · 6-Sided Folding Carton · Hinged Lid',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'polygon',
      polygonSides: 6,
      length: 100,
      width: 100,
      height: 75,
      boardThickness: 0.45,
      creaseMethod: 'double-crease',
      glueFlapLength: 12,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.3,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Hexagon Candle & Gift Box',
      partNumber: 'FC-HEX-903',
      materialLabel: '350gsm FBB Folding Carton (0.45mm) · Direct Print',
    },
  },
  {
    id: 'preset-pizza-0426',
    name: 'Pizza / Flat Hinged Box (0426)',
    description: '260 × 260 × 42 mm · 1.5mm E-Flute · Self-Locking Hinged Lid',
    createdAt: '2026-01-15',
    params: {
      ...DEFAULT_BOX_PARAMS,
      style: 'pizza',
      length: 260,
      width: 260,
      height: 42,
      thumbNotchRadius: 12,
      boardThickness: 1.5,
      creaseMethod: 'double-crease',
      glueFlapLength: 15,
      includeGlueFlaps: true,
      wrapThickness: 0,
      wrapTurnIn: 0,
      fitClearance: 0.4,
      bleed: 3.0,
      includeWrap: false,
      partName: 'Flat Hinged Pizza Box (FEFCO 0426)',
      partNumber: 'FC-PZZ-904',
      materialLabel: '1.5mm E-Flute Corrugated Board · Direct Print',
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

export interface RscMetrics {
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
  pMain: number;
  pSide: number;
  bodyH: number;
  flapH: number;
  slotW: number;
  glueLap: number;
  glueTaper: number;
  totalW: number;
  totalH: number;
  x0: number;
  x1: number;
  x2: number;
  x3: number;
  x4: number;
  x5: number;
  yTopEdge: number;
  y0: number;
  y1: number;
  yBotEdge: number;
}

/**
 * Shared Regular Slotted Carton (RSC / FEFCO 0201) geometry metrics centered at (0, 0),
 * synchronized across 2D CAD dieline, UV artwork studio, and 3D folding simulation.
 */
export function computeRscMetrics(params: BoxParams): RscMetrics {
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = Math.max(0.4, params.boardThickness);

  const pMain = innerL + T;
  const pSide = innerW + T;
  const bodyH = innerH + T;
  const flapH = pSide / 2;
  const slotW = Math.max(2.0, Math.min(8.0, T * 1.4));

  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const glueLap = hasGlueFlaps
    ? Math.max(18, Math.min(Math.max(params.glueFlapLength || 32, 28), innerW * 0.65, 50))
    : 0;
  const glueTaper = hasGlueFlaps ? Math.min(6, glueLap * 0.22) : 0;

  const totalW = glueLap + pSide + pMain + pSide + pMain;
  const x0 = -totalW / 2;
  const x1 = x0 + glueLap;
  const x2 = x1 + pSide;
  const x3 = x2 + pMain;
  const x4 = x3 + pSide;
  const x5 = x4 + pMain;

  const totalH = bodyH + 2 * flapH;
  const yTopEdge = -totalH / 2;
  const y0 = yTopEdge + flapH;
  const y1 = y0 + bodyH;
  const yBotEdge = y1 + flapH;

  return {
    innerL,
    innerW,
    innerH,
    T,
    pMain,
    pSide,
    bodyH,
    flapH,
    slotW,
    glueLap,
    glueTaper,
    totalW,
    totalH,
    x0,
    x1,
    x2,
    x3,
    x4,
    x5,
    yTopEdge,
    y0,
    y1,
    yBotEdge,
  };
}

export interface RscSlotSpecs {
  handHoldsEnabled: boolean;
  flapHandlesEnabled: boolean;
  handleW: number;
  handleH: number;
  handleR: number;
  handleOffsetY: number;
  maxHandleW: number;
  maxHandleH: number;
  minHandleOffsetY: number;
  maxHandleOffsetY: number;
  flapHandleFits: boolean;
  flapHandleW: number;
  flapHandleH: number;
  flapHandleR: number;
  cornerSlotsEnabled: boolean;
  cornerW: number;
  cornerH: number;
  cornerR: number;
  cornerInsetX: number;
  cornerInsetY: number;
  maxCornerW: number;
  maxCornerH: number;
  minCornerInsetX: number;
  maxCornerInsetX: number;
  minCornerInsetY: number;
  maxCornerInsetY: number;
}

/**
 * Shared FEFCO 0201 (RSC) hand-hold slot, top minor-flap carry slot, and long-face
 * bottom corner slot dimensions & clamped positions, kept identical across 2D CAD,
 * interactive drag gizmos, and 3D folding slabs.
 */
export function computeRscSlotSpecs(params: BoxParams, metrics?: RscMetrics): RscSlotSpecs {
  const m = metrics ?? computeRscMetrics(params);
  const handHoldsEnabled = params.rscHandHoldsEnabled !== false;
  const flapHandlesEnabled = params.rscFlapHandlesEnabled !== false;
  const cornerSlotsEnabled = params.rscCornerSlotsEnabled !== false;

  const sideMargin = Math.max(8, Math.min(18, m.pSide * 0.12));
  const vertMargin = Math.max(8, Math.min(18, m.bodyH * 0.1));
  const maxHandleW = Math.max(20, m.pSide - sideMargin * 2);
  const maxHandleH = Math.max(10, Math.min(54, m.bodyH - vertMargin * 2));
  const defaultHandleW = Math.max(20, Math.min(maxHandleW, Math.min(72, m.pSide * 0.36)));
  const defaultHandleH = Math.max(10, Math.min(maxHandleH, Math.min(24, m.bodyH * 0.14)));

  const handleW = Math.max(20, Math.min(maxHandleW, params.rscHandleWidth ?? defaultHandleW));
  const handleH = Math.max(10, Math.min(maxHandleH, params.rscHandleHeight ?? defaultHandleH));
  const handleR = Math.min(handleH * 0.44, handleW * 0.25);

  const minHandleOffsetY = Math.min(0, -(m.bodyH / 2 - handleH / 2 - vertMargin));
  const maxHandleOffsetY = Math.max(0, m.bodyH / 2 - handleH / 2 - vertMargin);
  const defaultOffsetY = -m.bodyH * 0.14;
  const handleOffsetY = Math.max(
    minHandleOffsetY,
    Math.min(maxHandleOffsetY, params.rscHandleOffsetY ?? defaultOffsetY)
  );

  // Top inner minor flap matching carry cutouts
  const flapUsableW = m.pSide - m.slotW;
  const flapMargin = Math.max(6, Math.min(14, m.flapH * 0.16));
  const flapHandleFits = flapUsableW >= 30 && m.flapH >= 24;
  const flapHandleW = flapHandleFits ? Math.max(18, Math.min(handleW, flapUsableW - 14)) : 0;
  const flapHandleH = flapHandleFits ? Math.max(10, Math.min(handleH, m.flapH - flapMargin * 2)) : 0;
  const flapHandleR = Math.min(flapHandleH * 0.44, flapHandleW * 0.25);

  // Long-face bottom-left and bottom-right grip/interlock slots
  const cornerMargin = Math.max(6, Math.min(12, m.pMain * 0.04, m.bodyH * 0.06));
  const maxCornerW = Math.max(14, Math.min(100, m.pMain * 0.34));
  const maxCornerH = Math.max(8, Math.min(44, m.bodyH * 0.28));
  const defaultCornerW = Math.max(14, Math.min(maxCornerW, Math.min(34, m.pMain * 0.12)));
  const defaultCornerH = Math.max(8, Math.min(maxCornerH, Math.min(14, m.bodyH * 0.09)));

  const cornerW = Math.max(14, Math.min(maxCornerW, params.rscCornerSlotWidth ?? defaultCornerW));
  const cornerH = Math.max(8, Math.min(maxCornerH, params.rscCornerSlotHeight ?? defaultCornerH));
  const cornerR = Math.min(cornerH * 0.42, cornerW * 0.25);

  const minCornerInsetX = cornerW / 2 + cornerMargin;
  const maxCornerInsetX = Math.max(minCornerInsetX, m.pMain / 2 - cornerW / 2 - 8);
  const minCornerInsetY = cornerH / 2 + cornerMargin;
  const maxCornerInsetY = Math.max(minCornerInsetY, m.bodyH - cornerH / 2 - cornerMargin);

  const defaultInsetX = Math.max(minCornerInsetX, Math.min(maxCornerInsetX, cornerW / 2 + 18));
  const defaultInsetY = Math.max(minCornerInsetY, Math.min(maxCornerInsetY, cornerH / 2 + 18));

  const cornerInsetX = Math.max(
    minCornerInsetX,
    Math.min(maxCornerInsetX, params.rscCornerSlotInsetX ?? defaultInsetX)
  );
  const cornerInsetY = Math.max(
    minCornerInsetY,
    Math.min(maxCornerInsetY, params.rscCornerSlotInsetY ?? defaultInsetY)
  );

  return {
    handHoldsEnabled,
    flapHandlesEnabled,
    handleW,
    handleH,
    handleR,
    handleOffsetY,
    maxHandleW,
    maxHandleH,
    minHandleOffsetY,
    maxHandleOffsetY,
    flapHandleFits,
    flapHandleW,
    flapHandleH,
    flapHandleR,
    cornerSlotsEnabled,
    cornerW,
    cornerH,
    cornerR,
    cornerInsetX,
    cornerInsetY,
    maxCornerW,
    maxCornerH,
    minCornerInsetX,
    maxCornerInsetX,
    minCornerInsetY,
    maxCornerInsetY,
  };
}

export interface SteMetrics {
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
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
  yBotTip: number;
}

/**
 * Shared Straight Tuck End (STE) carton geometry metrics centered at (0, 0).
 * Unlike RTE, both top and bottom tuck covers hinge from the same Back panel (x4..x5),
 * leaving the Front display panel (x2..x3) clean at both ends.
 */
export function computeSteMetrics(params: BoxParams): SteMetrics {
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = Math.max(0.2, params.boardThickness);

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

  const totalH = bodyH + 2 * (tuckCoverH + tongueH);
  const yTopTip = -totalH / 2;
  const yTopCover = yTopTip + tongueH;
  const y0 = yTopCover + tuckCoverH;
  const yTopDust = y0 - dustH;
  const y1 = y0 + bodyH;
  const yBotDust = y1 + dustH;
  const yBotCover = y1 + tuckCoverH;
  const yBotTip = yBotCover + tongueH;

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
    dustH,
    dustRelief,
    dustTaper,
    tuckCoverH,
    tongueH,
    tongueInset,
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
    yBotTip,
  };
}

export interface CrashLockMetrics {
  innerL: number;
  innerW: number;
  innerH: number;
  T: number;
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
  lockLen: number;
  notchR: number;
  hangTabEnabled: boolean;
  hangTabH: number;
  hangTabCornerR: number;
  hangSlotShape: 'round' | 'euro';
  hangHoleR: number;
  hangHoleCy: number; // sheet-centered Y of the hanging hole/slot center
  hangEuroW: number;
  hangEuroBarH: number;
  hangEuroArchR: number;
  botMainH: number;
  botSideH: number;
  botHookInset: number;
  botNotchDepth: number;
  botNotchSpan: number;
  botSideChamfer: number;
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
  yHangTop: number;
  yBotSide: number;
  yBotMain: number;
}

/**
 * Shared Crash-Lock / Auto-Lock Bottom carton geometry metrics centered at (0, 0).
 * Top uses tuck closure (with optional retail peg hanging slot flap on the Back panel).
 * Bottom uses interlocked pre-glued auto-lock flaps with 45° diagonal fold creases.
 */
export function computeCrashLockMetrics(params: BoxParams): CrashLockMetrics {
  const innerL = params.length;
  const innerW = params.width;
  const innerH = params.height;
  const T = Math.max(0.2, params.boardThickness);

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
  const lockLen = Math.min(6, pMain * 0.08);
  const notchR =
    params.thumbNotchRadius > 1
      ? Math.min(params.thumbNotchRadius, pMain * 0.16, bodyH * 0.18)
      : 0;

  const hangTabEnabled = params.crashlockHangTab !== false;
  const hangTabH = hangTabEnabled
    ? Math.max(16, Math.min(params.crashlockHangTabHeight ?? 28, 65))
    : 0;
  const hangTabCornerR = hangTabEnabled ? Math.min(8, hangTabH * 0.28, pMain * 0.12) : 0;
  const hangSlotShape: 'round' | 'euro' =
    params.crashlockHangSlotShape === 'euro' ? 'euro' : 'round';
  const hangHoleR = hangTabEnabled
    ? Math.max(3.5, Math.min(6.5, hangTabH * 0.2, pMain * 0.075))
    : 0;
  const hangEuroW = hangTabEnabled
    ? Math.max(18, Math.min(34, pMain * 0.36))
    : 0;
  const hangEuroBarH = hangTabEnabled ? Math.max(5.5, Math.min(8, hangTabH * 0.24)) : 0;
  const hangEuroArchR = hangTabEnabled ? Math.max(4.0, Math.min(6.0, hangTabH * 0.18)) : 0;

  // Crash-lock bottom flaps: major panels overlap past center with diagonal glue triangle & hook notch
  const botMainH = Math.max(18, Math.min(pSide * 0.88, Math.max(pSide * 0.62, 22)));
  const botSideH = Math.max(14, Math.min(pSide * 0.56, pMain * 0.45));
  const botHookInset = Math.min(pMain * 0.16, Math.max(6, botMainH * 0.22));
  const botNotchDepth = Math.min(12, Math.max(4, botMainH * 0.2));
  const botNotchSpan = Math.min(pMain * 0.28, Math.max(14, botNotchDepth * 2.2));
  const botSideChamfer = Math.min(pSide * 0.5, botSideH * 0.85);

  const totalW = glueLap + pSide + pMain + pSide + pMain;
  const x0 = -totalW / 2;
  const x1 = x0 + glueLap;
  const x2 = x1 + pSide;
  const x3 = x2 + pMain;
  const x4 = x3 + pSide;
  const x5 = x4 + pMain;

  const topExtent = Math.max(tuckCoverH + tongueH, hangTabH);
  const rawTop = -bodyH / 2 - topExtent;
  const rawBot = bodyH / 2 + botMainH;
  const sheetMidY = (rawTop + rawBot) / 2;

  const y0 = -bodyH / 2 - sheetMidY;
  const y1 = bodyH / 2 - sheetMidY;
  const yTopDust = y0 - dustH;
  const yTopCover = y0 - tuckCoverH;
  const yTopTip = yTopCover - tongueH;
  const yHangTop = y0 - hangTabH;
  const hangHoleCy = hangTabEnabled ? y0 - hangTabH * 0.56 : y0;
  const yBotSide = y1 + botSideH;
  const yBotMain = y1 + botMainH;
  const totalH = yBotMain - Math.min(yTopTip, yHangTop);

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
    dustH,
    dustRelief,
    dustTaper,
    tuckCoverH,
    tongueH,
    tongueInset,
    lockLen,
    notchR,
    hangTabEnabled,
    hangTabH,
    hangTabCornerR,
    hangSlotShape,
    hangHoleR,
    hangHoleCy,
    hangEuroW,
    hangEuroBarH,
    hangEuroArchR,
    botMainH,
    botSideH,
    botHookInset,
    botNotchDepth,
    botNotchSpan,
    botSideChamfer,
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
    yHangTop,
    yBotSide,
    yBotMain,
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

/**
 * Shared corner radius for REFT cherry lock wings.
 * Generously rounds the outer catch corner while strictly preserving >50% flat
 * horizontal locking shoulder along yCherryTop so the wing stays locked in the side slot.
 */
export function computeCherryWingShoulderR(m: ReftMetrics): number {
  const yCherryTop = m.yLidEnd - m.cherryTopClear;
  const wingSpanH = Math.max(4, yCherryTop - m.yFrontFlapEnd);
  return Math.min(9.5, m.cherryLockW * 0.48, Math.max(2.5, wingSpanH * 0.36));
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

/**
 * Shared corner radii for Gable box carry-handle lock horns.
 * Rounds outer horn tips, root shoulders, and inner handle valleys organically while
 * keeping straight angled shoulder engagement and hand-hole strap clearance intact.
 */
export function computeGableHornRadii(m: GableMetrics): {
  neckR: number;
  tipR: number;
  valleyR: number;
} {
  const legShoulder = Math.hypot(m.earStepOut, Math.max(1, m.handleH - m.hornShoulderH));
  const legTop = Math.hypot(m.earStepOut + m.notchInset, Math.max(1, m.yHandleBar - m.yHandleTop));
  const barHalf = Math.max(4, (m.ridgeW - 2 * m.notchInset) * 0.45);
  return {
    neckR: Math.min(5.2, m.hornShoulderH * 0.36, legShoulder * 0.28),
    tipR: Math.min(10.0, legShoulder * 0.40, legTop * 0.40),
    valleyR: Math.min(6.0, legTop * 0.32, barHalf * 0.45),
  };
}

export interface CylinderMetrics {
  diameter: number;
  rIn: number;
  rBaseOut: number;
  rLidIn: number;
  rLidOut: number;
  T: number;
  wT: number;
  clear: number;
  bodyH: number;
  lidH: number;
  circBase: number;
  circLid: number;
  glueLap: number;
  baseSheetW: number;
  lidSheetW: number;
}

export function computeCylinderMetrics(params: BoxParams): CylinderMetrics {
  const T = Math.max(0.3, params.boardThickness || 2.0);
  const wT = params.includeWrap ? Math.max(0, params.wrapThickness || 0) : 0;
  const clear = Math.max(0.15, params.fitClearance ?? 0.4);
  const diameter = Math.max(20, (params.length + params.width) / 2);
  const rIn = diameter / 2;
  const rBaseOut = rIn + T;
  const rLidIn = rBaseOut + wT + clear;
  const rLidOut = rLidIn + T;
  const bodyH = Math.max(20, params.height);
  const lidH = Math.max(15, Math.min(bodyH, params.lidHeight > 0 ? params.lidHeight : bodyH * 0.4));
  const circBase = 2 * Math.PI * (rIn + T * 0.5);
  const circLid = 2 * Math.PI * (rLidIn + T * 0.5);
  const glueLap = params.includeGlueFlaps !== false ? Math.max(8, Math.min(30, params.glueFlapLength || 16)) : 0;
  return {
    diameter,
    rIn,
    rBaseOut,
    rLidIn,
    rLidOut,
    T,
    wT,
    clear,
    bodyH,
    lidH,
    circBase,
    circLid,
    glueLap,
    baseSheetW: circBase + glueLap,
    lidSheetW: circLid + glueLap,
  };
}

export interface PillowMetrics {
  bodyL: number;
  panelW: number;
  depthH: number;
  T: number;
  arcSag: number;
  arcR: number;
  glueLap: number;
  notchR: number;
  totalBlankW: number;
  totalBlankH: number;
}

export function computePillowMetrics(params: BoxParams): PillowMetrics & { minArcR: number; maxArcR: number } {
  const T = Math.max(0.2, Math.min(1.5, params.boardThickness || 0.4));
  const panelW = Math.max(30, params.width);
  const bodyL = Math.max(40, params.length);
  const depthH = Math.max(12, Math.min(panelW * 0.72, params.height || 30));
  const defaultSag = Math.max(8, Math.min(panelW * 0.34, depthH * 0.52));
  const minArcR = Math.round(panelW * 0.56);
  const maxArcR = Math.round(panelW * 3.5);
  const halfW = panelW / 2;
  let arcSag = defaultSag;
  let arcR = (halfW * halfW + defaultSag * defaultSag) / (2 * defaultSag);
  if (typeof params.pillowArcRadius === 'number' && Number.isFinite(params.pillowArcRadius)) {
    const clampedR = Math.max(minArcR, Math.min(maxArcR, params.pillowArcRadius));
    const disc = Math.max(0, clampedR * clampedR - halfW * halfW);
    const rawSag = clampedR - Math.sqrt(disc);
    arcSag = Math.max(6, Math.min(panelW * 0.42, bodyL * 0.36, rawSag));
    arcR = (halfW * halfW + arcSag * arcSag) / (2 * arcSag);
  }
  const glueLap = params.includeGlueFlaps !== false ? Math.max(6, Math.min(24, params.glueFlapLength || 12)) : 0;
  const notchR = Math.max(0, Math.min(14, panelW * 0.14, arcSag * 0.72, params.thumbNotchRadius ?? 9));
  return {
    bodyL,
    panelW,
    depthH,
    T,
    arcSag,
    arcR,
    minArcR,
    maxArcR,
    glueLap,
    notchR,
    totalBlankW: glueLap + panelW * 2,
    totalBlankH: bodyL + arcSag * 2,
  };
}

export interface PolygonMetrics {
  sides: 6 | 8;
  diameter: number;
  circumR: number;
  apothem: number;
  faceW: number;
  bodyH: number;
  T: number;
  glueLap: number;
  tuckH: number;
  dustH: number;
  centerIdx: number;
  totalStripW: number;
}

export function computePolygonMetrics(params: BoxParams): PolygonMetrics {
  const sides: 6 | 8 = params.polygonSides === 8 ? 8 : 6;
  const T = Math.max(0.2, Math.min(2.5, params.boardThickness || 0.45));
  const diameter = Math.max(36, (params.length + params.width) / 2);
  const circumR = diameter / 2;
  const apothem = circumR * Math.cos(Math.PI / sides);
  const faceW = 2 * circumR * Math.sin(Math.PI / sides);
  const bodyH = Math.max(20, params.height || 75);
  const glueLap = params.includeGlueFlaps !== false ? Math.max(7, Math.min(22, params.glueFlapLength || 12)) : 0;
  const tuckH = Math.max(10, Math.min(22, apothem * 0.34));
  const dustH = Math.max(8, Math.min(apothem * 0.55, faceW * 0.48));
  const centerIdx = Math.floor(sides / 2);
  return {
    sides,
    diameter,
    circumR,
    apothem,
    faceW,
    bodyH,
    T,
    glueLap,
    tuckH,
    dustH,
    centerIdx,
    totalStripW: glueLap + sides * faceW,
  };
}

export interface PizzaMetrics {
  variant: 'standard' | 'self-locking';
  L: number;
  W: number;
  H: number;
  T: number;
  rearH: number;
  lidW: number;
  wingW: number;
  frontFlapH: number;
  dustTabLen: number;
  notchR: number;
  ventHolesEnabled: boolean;
  ventR: number;
  ventOffsetX: number;
  lockSlotW: number;
  lockSlotH: number;
  lockSlotOffsetX: number;
  cornerChamfer: number;
  wingBumpR: number;
  rollBridge: number;
  innerFrontH: number;
  frontThumbR: number;
  frontTabH: number;
  lidTongueR: number;
  lidCornerR: number;
  totalBlankW: number;
  totalBlankH: number;
}

export function computePizzaMetrics(params: BoxParams): PizzaMetrics {
  const variant: 'standard' | 'self-locking' =
    params.pizzaVariant === 'self-locking' ? 'self-locking' : 'standard';
  const isSelfLock = variant === 'self-locking';
  const T = Math.max(0.4, Math.min(5.0, params.boardThickness || 1.5));
  const L = Math.max(60, params.length || 260);
  const W = Math.max(60, params.width || 260);
  const H = Math.max(18, Math.min(120, params.height || 42));
  const rearH = H + T;
  const lidW = W + T;
  const wingW = Math.max(12, H - 1.5);
  const frontFlapH = Math.max(12, H - 1.5);
  const dustTabLen = Math.max(14, Math.min(H * 0.92, W * 0.32));
  const notchR = Math.max(0, Math.min(16, L * 0.1, H * 0.42, params.thumbNotchRadius ?? 12));
  const ventHolesEnabled = params.pizzaVentHoles !== false;
  const ventR = Math.max(4, Math.min(13, rearH * 0.27, L * 0.045));
  const ventOffsetX = Math.max(ventR * 2.2, Math.min(L * 0.3, L * 0.24));
  const lockSlotW = Math.max(18, Math.min(54, L * 0.17));
  const lockSlotH = Math.max(3.5, Math.min(8, T * 2.5 + 1.5));
  const lockSlotOffsetX = Math.max(lockSlotW * 0.85, Math.min(L * 0.29, L * 0.24));
  const cornerChamfer = isSelfLock ? Math.max(14, Math.min(36, H * 0.78, L * 0.12)) : 0;
  const wingBumpR = Math.max(6, Math.min(14, wingW * 0.34));
  const rollBridge = isSelfLock ? Math.max(3.2, Math.min(8.5, T * 2.2 + 0.5)) : 0;
  const innerFrontH = isSelfLock ? Math.max(12, H - 1.5) : 0;
  const frontThumbR = isSelfLock ? Math.max(5.5, Math.min(13, H * 0.24, L * 0.045)) : 0;
  const frontTabH = isSelfLock ? Math.max(3.5, Math.min(7, lockSlotH * 0.8 + 1.8)) : 0;
  const lidTongueR = isSelfLock ? Math.max(4.5, Math.min(10, frontThumbR * 0.85)) : 0;
  const lidCornerR = isSelfLock ? Math.max(10, Math.min(24, frontFlapH * 0.45, H * 0.48)) : 0;
  return {
    variant,
    L,
    W,
    H,
    T,
    rearH,
    lidW,
    wingW,
    frontFlapH,
    dustTabLen,
    notchR,
    ventHolesEnabled,
    ventR,
    ventOffsetX,
    lockSlotW,
    lockSlotH,
    lockSlotOffsetX,
    cornerChamfer,
    wingBumpR,
    rollBridge,
    innerFrontH,
    frontThumbR,
    frontTabH,
    lidTongueR,
    lidCornerR,
    totalBlankW: L + H * 2,
    totalBlankH: frontFlapH + lidW + rearH + W + H + rollBridge + innerFrontH,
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
  return style === 'rte' ||
    style === 'ste' ||
    style === 'crashlock' ||
    style === 'rsc' ||
    style === 'bag' ||
    style === 'gable'
    ? 'front'
    : 'top';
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
  if (params.style === 'ste') {
    const m = computeSteMetrics(params);
    return panel === 'top'
      ? { panel, panelW: m.pMain, panelH: m.tuckCoverH }
      : { panel, panelW: m.pMain, panelH: m.bodyH };
  }
  if (params.style === 'crashlock') {
    const m = computeCrashLockMetrics(params);
    return panel === 'top'
      ? { panel, panelW: m.pMain, panelH: m.tuckCoverH }
      : { panel, panelW: m.pMain, panelH: m.bodyH };
  }
  if (params.style === 'rsc') {
    const m = computeRscMetrics(params);
    return panel === 'top'
      ? { panel, panelW: m.pMain, panelH: m.flapH }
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
  if (params.style === 'pizza') {
    const m = computePizzaMetrics(params);
    return { panel: 'top', panelW: m.L, panelH: m.lidW };
  }
  if (params.style === 'cylinder') {
    const m = computeCylinderMetrics(params);
    return panel === 'top'
      ? { panel: 'top', panelW: m.rLidIn * 2, panelH: m.rLidIn * 2 }
      : { panel: 'front', panelW: m.circBase, panelH: m.bodyH };
  }
  if (params.style === 'pillow') {
    const m = computePillowMetrics(params);
    return {
      panel: 'front',
      panelW: m.panelW * 0.85,
      panelH: Math.max(18, m.bodyL - m.arcSag * 2.2),
    };
  }
  if (params.style === 'polygon') {
    const m = computePolygonMetrics(params);
    return { panel: 'front', panelW: m.faceW, panelH: m.bodyH };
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
