/**
 * Creaser Pure UV Panel Layout & Mapping Engine
 *
 * Strictly zero DOM, React, or Canvas dependencies.
 * Safe to bundle into Figma plugins, Node.js CLI, and pure CAD core.
 */

import {
  BoxParams,
  BoxStyle,
  WrapDesignMap,
  WrapElement,
  WrapSurfaceDesign,
  WrapTargetId,
} from '../types/dieline';
import { computeContentBlockGeometry } from './wrapBlockGeometry';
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
  computeRteMetrics,
  computeSteMetrics,
  getDefaultWindowPanel,
} from './presets';

export interface WrapUvPanel {
  id: string;
  label: string;
  role:
    | 'top'
    | 'bottom'
    | 'front'
    | 'back'
    | 'left'
    | 'right'
    | 'spine'
    | 'flap';
  /** Top-left X in mm relative to wrap sheet center (0,0) */
  x: number;
  /** Top-left Y in mm relative to wrap sheet center (0,0) */
  y: number;
  w: number;
  h: number;
  advertInset: number;
  /** Default text rotation (degrees) so text on this panel reads upright when box is assembled */
  uprightRotation: number;
}

export interface WrapShadowZone {
  id: string;
  label: string;
  kind: 'turn-in' | 'glue' | 'tuck' | 'fold-under';
  rect?: { x: number; y: number; w: number; h: number };
  polygon?: Array<[number, number]>;
}

export interface WrapTemplateLayout {
  targetId: WrapTargetId;
  title: string;
  partCode: string;
  sheetWidth: number;
  sheetHeight: number;
  bleed: number;
  turnIn: number;
  /** Outer WRAP_CUT contour in mm relative to center (0,0) */
  wrapOutline: Array<[number, number]>;
  /** Fold / crease segments in mm relative to center (0,0) */
  foldLines: Array<[number, number, number, number]>;
  /** Named panels with UV bounds */
  panels: WrapUvPanel[];
  /** Regions hidden inside or behind board flaps upon final box assembly */
  shadowZones?: WrapShadowZone[];
}

export function createDefaultWrapDesigns(): WrapDesignMap {
  return {
    lid: {
      paperColor: '#F8FAFC',
      paperFinish: 'matte',
      elements: [],
    },
    base: {
      paperColor: '#E2E8F0',
      paperFinish: 'matte',
      elements: [],
    },
    neck: {
      paperColor: '#FEF3C7',
      paperFinish: 'satin',
      elements: [],
    },
    case: {
      paperColor: '#1E293B',
      paperFinish: 'matte',
      elements: [],
    },
    sleeve: {
      paperColor: '#F8FAFC',
      paperFinish: 'matte',
      elements: [],
    },
    carton: {
      paperColor: '#F8FAFC',
      paperFinish: 'matte',
      elements: [],
    },
    bag: {
      paperColor: '#F3EFE6',
      paperFinish: 'matte',
      elements: [],
    },
  };
}

export function getAvailableWrapTargets(
  style: BoxStyle
): Array<{ id: WrapTargetId; label: string; partCode: string }> {
  if (style === 'rte') {
    return [{ id: 'carton', label: 'Carton Print Sheet', partCode: 'CARTON-01' }];
  }
  if (style === 'rsc') {
    return [{ id: 'carton', label: 'RSC Shipping Sheet', partCode: 'RSC-0201' }];
  }
  if (style === 'ste') {
    return [{ id: 'carton', label: 'STE Carton Sheet', partCode: 'CARTON-STE' }];
  }
  if (style === 'crashlock') {
    return [{ id: 'carton', label: 'Crash-Lock Carton Sheet', partCode: 'CARTON-CLB' }];
  }
  if (style === 'reft') {
    return [{ id: 'carton', label: 'Roll-End Print Sheet', partCode: 'REFT-01' }];
  }
  if (style === 'gable') {
    return [{ id: 'carton', label: 'Gable Box Print Sheet', partCode: 'GABLE-01' }];
  }
  if (style === 'cylinder') {
    return [
      { id: 'base', label: 'Base Tube Wrap', partCode: 'CYL-BASE' },
      { id: 'lid', label: 'Lid Tube Wrap', partCode: 'CYL-LID' },
    ];
  }
  if (style === 'pillow') {
    return [{ id: 'carton', label: 'Pillow Box Print Sheet', partCode: 'PILLOW-01' }];
  }
  if (style === 'polygon') {
    return [{ id: 'carton', label: 'Polygon Box Print Sheet', partCode: 'POLY-01' }];
  }
  if (style === 'pizza') {
    return [{ id: 'carton', label: 'Pizza Box Print Sheet', partCode: 'PIZZA-01' }];
  }
  if (style === 'bag') {
    return [{ id: 'bag', label: 'Paper Bag Sheet', partCode: 'BAG-01' }];
  }
  if (style === 'telescoping') {
    return [
      { id: 'lid', label: 'Lid Outer Wrap', partCode: 'LID-01' },
      { id: 'base', label: 'Base Tray Wrap', partCode: 'BASE-01' },
    ];
  }
  if (style === 'shoulder') {
    return [
      { id: 'lid', label: 'Flush Lid Wrap', partCode: 'LID-01' },
      { id: 'neck', label: 'Shoulder Neck', partCode: 'NECK-01' },
      { id: 'base', label: 'Base Tray Wrap', partCode: 'BASE-01' },
    ];
  }
  if (style === 'magnetic') {
    return [
      { id: 'case', label: 'Book Case Wrap', partCode: 'CASE-01' },
      { id: 'base', label: 'Inner Tray Wrap', partCode: 'TRAY-01' },
    ];
  }
  return [
    { id: 'sleeve', label: 'Outer Sleeve Wrap', partCode: 'SLEEVE-01' },
    { id: 'base', label: 'Drawer Tray Wrap', partCode: 'DRAWER-01' },
  ];
}

export function getDefaultWrapTargetForStyle(style: BoxStyle): WrapTargetId {
  return getAvailableWrapTargets(style)[0].id;
}

function buildTrayWrapLayout(
  targetId: WrapTargetId,
  title: string,
  partCode: string,
  innerL: number,
  innerW: number,
  innerH: number,
  params: BoxParams,
  isFlippedLid: boolean
): WrapTemplateLayout {
  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const turnIn = params.wrapTurnIn;

  const outerL = innerL + 2 * T;
  const outerW = innerW + 2 * T;
  const wallH = innerH + T;

  const wrapWing = wallH + T + turnIn + wT;
  const wingEar = Math.min(18, Math.max(10, turnIn));
  const miterTrim = T * 1.2 + 1.5;

  const sheetWidth = outerL + 2 * wrapWing;
  const sheetHeight = outerW + 2 * wrapWing;

  const wfX0 = -outerL / 2;
  const wfX1 = outerL / 2;
  const wfY0 = -outerW / 2;
  const wfY1 = outerW / 2;

  const wbX0 = wfX0 - wrapWing;
  const wbX1 = wfX1 + wrapWing;
  const wbY0 = wfY0 - wrapWing;
  const wbY1 = wfY1 + wrapWing;

  const wrapOutline: Array<[number, number]> = [
    [wfX0 + miterTrim, wbY0],
    [wfX1 - miterTrim, wbY0],
    [wfX1, wfY0 - T],
    [wfX1 + miterTrim, wfY0 - wingEar],
    [wbX1, wfY0 - wingEar + 4],
    [wbX1, wfY1 + wingEar - 4],
    [wfX1 + miterTrim, wfY1 + wingEar],
    [wfX1, wfY1 + T],
    [wfX1 - miterTrim, wbY1],
    [wfX0 + miterTrim, wbY1],
    [wfX0, wfY1 + T],
    [wfX0 - miterTrim, wfY1 + wingEar],
    [wbX0, wfY1 + wingEar - 4],
    [wbX0, wfY0 - wingEar + 4],
    [wfX0 - miterTrim, wfY0 - wingEar],
    [wfX0, wfY0 - T],
  ];

  const foldLines: Array<[number, number, number, number]> = [
    [wfX0, wfY0, wfX1, wfY0],
    [wfX1, wfY0, wfX1, wfY1],
    [wfX1, wfY1, wfX0, wfY1],
    [wfX0, wfY1, wfX0, wfY0],
    // Outer wall edges (rim fold lines)
    [wfX0, wfY0 - wallH, wfX1, wfY0 - wallH],
    [wfX0, wfY1 + wallH, wfX1, wfY1 + wallH],
    [wfX0 - wallH, wfY0, wfX0 - wallH, wfY1],
    [wfX1 + wallH, wfY0, wfX1 + wallH, wfY1],
    // Turn-in score lines
    [wfX0 + miterTrim, wbY0 + turnIn, wfX1 - miterTrim, wbY0 + turnIn],
    [wfX0 + miterTrim, wbY1 - turnIn, wfX1 - miterTrim, wbY1 - turnIn],
    [wbX0 + turnIn, wfY0, wbX0 + turnIn, wfY1],
    [wbX1 - turnIn, wfY0, wbX1 - turnIn, wfY1],
  ];

  const advMargin = Math.min(3.0, Math.max(1.5, wallH * 0.12));

  // For a flipped lid, South wing (+Y) folds down into the Front wall (+Z) upright!
  // For an upright base tray, South wing (+Y) folds UP into the Front wall, so top is outward (+Y).
  const panels: WrapUvPanel[] = isFlippedLid
    ? [
        {
          id: 'top',
          label: 'Lid Top Face',
          role: 'top',
          x: wfX0,
          y: wfY0,
          w: outerL,
          h: outerW,
          advertInset: advMargin,
          uprightRotation: 0,
        },
        {
          id: 'front',
          label: 'Front Wall',
          role: 'front',
          x: wfX0,
          y: wfY1,
          w: outerL,
          h: wallH,
          advertInset: advMargin,
          uprightRotation: 0,
        },
        {
          id: 'back',
          label: 'Back Wall',
          role: 'back',
          x: wfX0,
          y: wfY0 - wallH,
          w: outerL,
          h: wallH,
          advertInset: advMargin,
          uprightRotation: 180,
        },
        {
          id: 'left',
          label: 'Left Wall',
          role: 'left',
          x: wfX0 - wallH,
          y: wfY0,
          w: wallH,
          h: outerW,
          advertInset: advMargin,
          uprightRotation: 90,
        },
        {
          id: 'right',
          label: 'Right Wall',
          role: 'right',
          x: wfX1,
          y: wfY0,
          w: wallH,
          h: outerW,
          advertInset: advMargin,
          uprightRotation: -90,
        },
      ]
    : [
        {
          id: 'bottom',
          label: 'Tray Bottom',
          role: 'bottom',
          x: wfX0,
          y: wfY0,
          w: outerL,
          h: outerW,
          advertInset: advMargin,
          uprightRotation: 0,
        },
        {
          id: 'front',
          label: 'Front Wall',
          role: 'front',
          x: wfX0,
          y: wfY1,
          w: outerL,
          h: wallH,
          advertInset: advMargin,
          uprightRotation: 180,
        },
        {
          id: 'back',
          label: 'Back Wall',
          role: 'back',
          x: wfX0,
          y: wfY0 - wallH,
          w: outerL,
          h: wallH,
          advertInset: advMargin,
          uprightRotation: 0,
        },
        {
          id: 'left',
          label: 'Left Wall',
          role: 'left',
          x: wfX0 - wallH,
          y: wfY0,
          w: wallH,
          h: outerW,
          advertInset: advMargin,
          uprightRotation: -90,
        },
        {
          id: 'right',
          label: 'Right Wall',
          role: 'right',
          x: wfX1,
          y: wfY0,
          w: wallH,
          h: outerW,
          advertInset: advMargin,
          uprightRotation: 90,
        },
      ];

  const shadowZones: WrapShadowZone[] = [
    {
      id: 'turn-in-top',
      label: 'Turn-In (Inside)',
      kind: 'turn-in',
      rect: { x: wfX0, y: wbY0, w: outerL, h: turnIn + wT + T },
    },
    {
      id: 'turn-in-bottom',
      label: 'Turn-In (Inside)',
      kind: 'turn-in',
      rect: { x: wfX0, y: wfY1 + wallH, w: outerL, h: turnIn + wT + T },
    },
    {
      id: 'turn-in-left',
      label: 'Turn-In (Inside)',
      kind: 'turn-in',
      rect: { x: wbX0, y: wfY0, w: turnIn + wT + T, h: outerW },
    },
    {
      id: 'turn-in-right',
      label: 'Turn-In (Inside)',
      kind: 'turn-in',
      rect: { x: wfX1 + wallH, y: wfY0, w: turnIn + wT + T, h: outerW },
    },
  ];

  return {
    targetId,
    title,
    partCode,
    sheetWidth,
    sheetHeight,
    bleed: params.bleed,
    turnIn,
    wrapOutline,
    foldLines,
    panels,
    shadowZones,
  };
}

export function getWrapTemplateLayout(
  params: BoxParams,
  targetId: WrapTargetId
): WrapTemplateLayout {
  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;
  const turnIn = params.wrapTurnIn;

  if (params.style === 'rte') {
    const m = computeRteMetrics(params);
    const botGlueTaper = Math.min(4, m.botGlueFlapH * 0.25);
    return {
      targetId: 'carton',
      title: m.isBottomGlued
        ? 'Carton Print Sheet (Top Tuck + Glued Bottom)'
        : 'Reverse Tuck Carton (Direct Print)',
      partCode: 'CARTON-01',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: 0,
      wrapOutline: [
        ...(m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper] as [number, number]] : []),
        [m.x1, m.y0],
        [m.x1, m.yTopDust],
        [m.x2 - m.dustRelief - m.dustTaper, m.yTopDust],
        [m.x2 - m.dustRelief, m.y0],
        [m.x3 + m.dustRelief, m.y0],
        [m.x3 + m.dustRelief + m.dustTaper, m.yTopDust],
        [m.x4 - m.dustRelief, m.yTopDust],
        [m.x4 - m.dustRelief, m.y0],
        [m.x4, m.y0],
        [m.x4, m.yTopCover],
        [m.x4 + m.tongueInset, m.yTopCover],
        [m.x4 + m.tongueInset, m.yTopTip],
        [m.x5 - m.tongueInset, m.yTopTip],
        [m.x5 - m.tongueInset, m.yTopCover],
        [m.x5, m.yTopCover],
        [m.x5, m.y1],
        [m.x4 - m.dustRelief, m.y1],
        [m.x4 - m.dustRelief, m.yBotDust],
        [m.x3 + m.dustRelief + m.dustTaper, m.yBotDust],
        [m.x3 + m.dustRelief, m.y1],
        [m.x3, m.y1],
        [m.x3, m.yBotCover],
        [m.x3 - m.tongueInset, m.yBotCover],
        [m.x3 - m.tongueInset - (m.isBottomGlued ? botGlueTaper : 0), m.yBotTip],
        [m.x2 + m.tongueInset + (m.isBottomGlued ? botGlueTaper : 0), m.yBotTip],
        [m.x2 + m.tongueInset, m.yBotCover],
        [m.x2, m.yBotCover],
        [m.x2, m.y1],
        [m.x2 - m.dustRelief, m.y1],
        [m.x2 - m.dustRelief - m.dustTaper, m.yBotDust],
        [m.x1, m.yBotDust],
        [m.x1, m.y1],
        ...(m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper] as [number, number]] : []),
      ],
      foldLines: [
        ...(m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1] as [number, number, number, number]] : []),
        [m.x2, m.y0, m.x2, m.y1],
        [m.x3, m.y0, m.x3, m.y1],
        [m.x4, m.y0, m.x4, m.y1],
        [m.x1, m.y0, m.x2 - m.dustRelief, m.y0],
        [m.x3 + m.dustRelief, m.y0, m.x4 - m.dustRelief, m.y0],
        [m.x4, m.y0, m.x5, m.y0],
        [m.x1, m.y1, m.x2 - m.dustRelief, m.y1],
        [m.x2, m.y1, m.x3, m.y1],
        [m.x3 + m.dustRelief, m.y1, m.x4 - m.dustRelief, m.y1],
        [m.x4 + m.tongueInset + m.lockLen, m.yTopCover, m.x5 - m.tongueInset - m.lockLen, m.yTopCover],
        m.isBottomGlued
          ? [m.x2 + m.tongueInset, m.yBotCover, m.x3 - m.tongueInset, m.yBotCover]
          : [m.x2 + m.tongueInset + m.lockLen, m.yBotCover, m.x3 - m.tongueInset - m.lockLen, m.yBotCover],
      ],
      panels: [
        {
          id: 'front',
          label: 'Front Panel',
          role: 'front',
          x: m.x2,
          y: m.y0,
          w: m.pMain,
          h: m.bodyH,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'back',
          label: 'Back Panel',
          role: 'back',
          x: m.x4,
          y: m.y0,
          w: m.pMain,
          h: m.bodyH,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'left',
          label: 'Left Side',
          role: 'left',
          x: m.x1,
          y: m.y0,
          w: m.pSide,
          h: m.bodyH,
          advertInset: 2.5,
          uprightRotation: 0,
        },
        {
          id: 'right',
          label: 'Right Side',
          role: 'right',
          x: m.x3,
          y: m.y0,
          w: m.pSide,
          h: m.bodyH,
          advertInset: 2.5,
          uprightRotation: 0,
        },
        {
          id: 'top',
          label: 'Top Tuck Lid',
          role: 'top',
          x: m.x4,
          y: m.yTopCover,
          w: m.pMain,
          h: m.tuckCoverH,
          advertInset: 2.5,
          uprightRotation: 180,
        },
        {
          id: 'bottom',
          label: m.isBottomGlued ? 'Bottom Seal Cover' : 'Bottom Tuck Lid',
          role: 'bottom',
          x: m.x2,
          y: m.y1,
          w: m.pMain,
          h: m.tuckCoverH,
          advertInset: 2.5,
          uprightRotation: 0,
        },
        ...(m.glueLap > 0
          ? [
              {
                id: 'glue',
                label: 'Side Glue Flap',
                role: 'flap' as const,
                x: m.x0,
                y: m.y0,
                w: m.glueLap,
                h: m.bodyH,
                advertInset: 1.5,
                uprightRotation: 0,
              },
            ]
          : []),
        ...(m.isBottomGlued
          ? [
              {
                id: 'bot-glue',
                label: 'Bottom Glue Flap',
                role: 'flap' as const,
                x: m.x2 + m.tongueInset,
                y: m.yBotCover,
                w: m.pMain - 2 * m.tongueInset,
                h: m.botGlueFlapH,
                advertInset: 1.5,
                uprightRotation: 0,
              },
            ]
          : []),
      ],
      shadowZones: [
        ...(m.glueLap > 0
          ? [
              {
                id: 'rte-glue',
                label: 'Glue Seam (Hidden)',
                kind: 'glue' as const,
                rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH },
              },
            ]
          : []),
        {
          id: 'rte-dust-top-l',
          label: 'Dust Flap (Tucked)',
          kind: 'tuck',
          rect: { x: m.x1, y: m.yTopDust, w: m.x2 - m.x1, h: m.y0 - m.yTopDust },
        },
        {
          id: 'rte-dust-top-r',
          label: 'Dust Flap (Tucked)',
          kind: 'tuck',
          rect: { x: m.x3, y: m.yTopDust, w: m.x4 - m.x3, h: m.y0 - m.yTopDust },
        },
        {
          id: 'rte-tuck-top',
          label: 'Tuck Tongue (Inside)',
          kind: 'tuck',
          rect: { x: m.x4, y: m.yTopTip, w: m.pMain, h: m.yTopCover - m.yTopTip },
        },
        {
          id: 'rte-dust-bot-l',
          label: 'Dust Flap (Tucked)',
          kind: 'tuck',
          rect: { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.yBotDust - m.y1 },
        },
        {
          id: 'rte-dust-bot-r',
          label: 'Dust Flap (Tucked)',
          kind: 'tuck',
          rect: { x: m.x3, y: m.y1, w: m.x4 - m.x3, h: m.yBotDust - m.y1 },
        },
        {
          id: 'rte-tuck-bot',
          label: m.isBottomGlued ? 'Bottom Glue Flap (Hidden)' : 'Bottom Tongue (Inside)',
          kind: m.isBottomGlued ? 'glue' : 'tuck',
          rect: { x: m.x2, y: m.yBotCover, w: m.pMain, h: m.yBotTip - m.yBotCover },
        },
      ],
    };
  }

  if (params.style === 'rsc') {
    const m = computeRscMetrics(params);
    const hs = m.slotW / 2;
    return {
      targetId: 'carton',
      title: 'RSC Shipping Carton (FEFCO 0201)',
      partCode: 'RSC-0201',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: 0,
      wrapOutline: [
        ...(m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper] as [number, number]] : []),
        [m.x1, m.y0],
        [m.x1, m.yTopEdge],
        [m.x2 - hs, m.yTopEdge],
        [m.x2 - hs, m.y0],
        [m.x2 + hs, m.y0],
        [m.x2 + hs, m.yTopEdge],
        [m.x3 - hs, m.yTopEdge],
        [m.x3 - hs, m.y0],
        [m.x3 + hs, m.y0],
        [m.x3 + hs, m.yTopEdge],
        [m.x4 - hs, m.yTopEdge],
        [m.x4 - hs, m.y0],
        [m.x4 + hs, m.y0],
        [m.x4 + hs, m.yTopEdge],
        [m.x5, m.yTopEdge],
        [m.x5, m.yBotEdge],
        [m.x4 + hs, m.yBotEdge],
        [m.x4 + hs, m.y1],
        [m.x4 - hs, m.y1],
        [m.x4 - hs, m.yBotEdge],
        [m.x3 + hs, m.yBotEdge],
        [m.x3 + hs, m.y1],
        [m.x3 - hs, m.y1],
        [m.x3 - hs, m.yBotEdge],
        [m.x2 + hs, m.yBotEdge],
        [m.x2 + hs, m.y1],
        [m.x2 - hs, m.y1],
        [m.x2 - hs, m.yBotEdge],
        [m.x1, m.yBotEdge],
        [m.x1, m.y1],
        ...(m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper] as [number, number]] : []),
      ],
      foldLines: [
        ...(m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1] as [number, number, number, number]] : []),
        [m.x2, m.y0, m.x2, m.y1],
        [m.x3, m.y0, m.x3, m.y1],
        [m.x4, m.y0, m.x4, m.y1],
        [m.x1, m.y0, m.x2 - hs, m.y0],
        [m.x2 + hs, m.y0, m.x3 - hs, m.y0],
        [m.x3 + hs, m.y0, m.x4 - hs, m.y0],
        [m.x4 + hs, m.y0, m.x5, m.y0],
        [m.x1, m.y1, m.x2 - hs, m.y1],
        [m.x2 + hs, m.y1, m.x3 - hs, m.y1],
        [m.x3 + hs, m.y1, m.x4 - hs, m.y1],
        [m.x4 + hs, m.y1, m.x5, m.y1],
      ],
      panels: [
        { id: 'front', label: 'Front Panel', role: 'front', x: m.x2, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
        { id: 'back', label: 'Back Panel', role: 'back', x: m.x4, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
        { id: 'left', label: 'Left Side', role: 'left', x: m.x1, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
        { id: 'right', label: 'Right Side', role: 'right', x: m.x3, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
        { id: 'top-front', label: 'Top Flap (Front)', role: 'top', x: m.x2 + hs, y: m.yTopEdge, w: m.pMain - m.slotW, h: m.flapH, advertInset: 3, uprightRotation: 0 },
        { id: 'top-back', label: 'Top Flap (Back)', role: 'flap', x: m.x4 + hs, y: m.yTopEdge, w: m.pMain - hs, h: m.flapH, advertInset: 3, uprightRotation: 180 },
        { id: 'bot-front', label: 'Bottom Flap (Front)', role: 'bottom', x: m.x2 + hs, y: m.y1, w: m.pMain - m.slotW, h: m.flapH, advertInset: 3, uprightRotation: 0 },
        ...(m.glueLap > 0
          ? [{ id: 'glue', label: 'Glue Joint', role: 'flap' as const, x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH, advertInset: 2, uprightRotation: 0 }]
          : []),
      ],
      shadowZones: [
        ...(m.glueLap > 0
          ? [{ id: 'rsc-glue', label: 'Glue Joint (Hidden)', kind: 'glue' as const, rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH } }]
          : []),
        { id: 'rsc-top-l', label: 'Minor Flap (Under)', kind: 'fold-under', rect: { x: m.x1, y: m.yTopEdge, w: m.x2 - hs - m.x1, h: m.flapH } },
        { id: 'rsc-top-r', label: 'Minor Flap (Under)', kind: 'fold-under', rect: { x: m.x3 + hs, y: m.yTopEdge, w: m.x4 - hs - (m.x3 + hs), h: m.flapH } },
        { id: 'rsc-bot-l', label: 'Minor Flap (Under)', kind: 'fold-under', rect: { x: m.x1, y: m.y1, w: m.x2 - hs - m.x1, h: m.flapH } },
        { id: 'rsc-bot-r', label: 'Minor Flap (Under)', kind: 'fold-under', rect: { x: m.x3 + hs, y: m.y1, w: m.x4 - hs - (m.x3 + hs), h: m.flapH } },
      ],
    };
  }

  if (params.style === 'ste') {
    const m = computeSteMetrics(params);
    return {
      targetId: 'carton',
      title: 'Straight Tuck End Carton (STE)',
      partCode: 'CARTON-STE',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: 0,
      wrapOutline: [
        ...(m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper] as [number, number]] : []),
        [m.x1, m.y0],
        [m.x1, m.yTopDust],
        [m.x2 - m.dustRelief - m.dustTaper, m.yTopDust],
        [m.x2 - m.dustRelief, m.y0],
        [m.x3 + m.dustRelief, m.y0],
        [m.x3 + m.dustRelief + m.dustTaper, m.yTopDust],
        [m.x4 - m.dustRelief, m.yTopDust],
        [m.x4 - m.dustRelief, m.y0],
        [m.x4, m.y0],
        [m.x4, m.yTopCover],
        [m.x4 + m.tongueInset, m.yTopCover],
        [m.x4 + m.tongueInset, m.yTopTip],
        [m.x5 - m.tongueInset, m.yTopTip],
        [m.x5 - m.tongueInset, m.yTopCover],
        [m.x5, m.yTopCover],
        [m.x5, m.yBotCover],
        [m.x5 - m.tongueInset, m.yBotCover],
        [m.x5 - m.tongueInset, m.yBotTip],
        [m.x4 + m.tongueInset, m.yBotTip],
        [m.x4 + m.tongueInset, m.yBotCover],
        [m.x4, m.yBotCover],
        [m.x4, m.y1],
        [m.x4 - m.dustRelief, m.y1],
        [m.x4 - m.dustRelief, m.yBotDust],
        [m.x3 + m.dustRelief + m.dustTaper, m.yBotDust],
        [m.x3 + m.dustRelief, m.y1],
        [m.x2 - m.dustRelief, m.y1],
        [m.x2 - m.dustRelief - m.dustTaper, m.yBotDust],
        [m.x1, m.yBotDust],
        [m.x1, m.y1],
        ...(m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper] as [number, number]] : []),
      ],
      foldLines: [
        ...(m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1] as [number, number, number, number]] : []),
        [m.x2, m.y0, m.x2, m.y1],
        [m.x3, m.y0, m.x3, m.y1],
        [m.x4, m.y0, m.x4, m.y1],
        [m.x1, m.y0, m.x2 - m.dustRelief, m.y0],
        [m.x3 + m.dustRelief, m.y0, m.x4 - m.dustRelief, m.y0],
        [m.x4, m.y0, m.x5, m.y0],
        [m.x1, m.y1, m.x2 - m.dustRelief, m.y1],
        [m.x3 + m.dustRelief, m.y1, m.x4 - m.dustRelief, m.y1],
        [m.x4, m.y1, m.x5, m.y1],
        [m.x4 + m.tongueInset + m.lockLen, m.yTopCover, m.x5 - m.tongueInset - m.lockLen, m.yTopCover],
        [m.x4 + m.tongueInset + m.lockLen, m.yBotCover, m.x5 - m.tongueInset - m.lockLen, m.yBotCover],
      ],
      panels: [
        { id: 'front', label: 'Front Panel', role: 'front', x: m.x2, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
        { id: 'back', label: 'Back Panel', role: 'back', x: m.x4, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
        { id: 'left', label: 'Left Side', role: 'left', x: m.x1, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
        { id: 'right', label: 'Right Side', role: 'right', x: m.x3, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
        { id: 'top', label: 'Top Tuck Lid', role: 'top', x: m.x4, y: m.yTopCover, w: m.pMain, h: m.tuckCoverH, advertInset: 2.5, uprightRotation: 180 },
        { id: 'bottom', label: 'Bottom Tuck Lid', role: 'bottom', x: m.x4, y: m.y1, w: m.pMain, h: m.tuckCoverH, advertInset: 2.5, uprightRotation: 0 },
        ...(m.glueLap > 0
          ? [{ id: 'glue', label: 'Side Glue Flap', role: 'flap' as const, x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH, advertInset: 1.5, uprightRotation: 0 }]
          : []),
      ],
      shadowZones: [
        ...(m.glueLap > 0
          ? [{ id: 'ste-glue', label: 'Glue Seam (Hidden)', kind: 'glue' as const, rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH } }]
          : []),
        { id: 'ste-dust-top-l', label: 'Dust Flap (Tucked)', kind: 'tuck', rect: { x: m.x1, y: m.yTopDust, w: m.x2 - m.x1, h: m.y0 - m.yTopDust } },
        { id: 'ste-dust-top-r', label: 'Dust Flap (Tucked)', kind: 'tuck', rect: { x: m.x3, y: m.yTopDust, w: m.x4 - m.x3, h: m.y0 - m.yTopDust } },
        { id: 'ste-tuck-top', label: 'Top Tongue (Inside)', kind: 'tuck', rect: { x: m.x4, y: m.yTopTip, w: m.pMain, h: m.yTopCover - m.yTopTip } },
        { id: 'ste-dust-bot-l', label: 'Dust Flap (Tucked)', kind: 'tuck', rect: { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.yBotDust - m.y1 } },
        { id: 'ste-dust-bot-r', label: 'Dust Flap (Tucked)', kind: 'tuck', rect: { x: m.x3, y: m.y1, w: m.x4 - m.x3, h: m.yBotDust - m.y1 } },
        { id: 'ste-tuck-bot', label: 'Bottom Tongue (Inside)', kind: 'tuck', rect: { x: m.x4, y: m.yBotCover, w: m.pMain, h: m.yBotTip - m.yBotCover } },
      ],
    };
  }

  if (params.style === 'crashlock') {
    const m = computeCrashLockMetrics(params);
    const backNotchX = m.x4 + m.pMain * 0.34;
    const frontNotchX = m.x2 + m.pMain * 0.34;
    const diagBackEnd = Math.min(m.botMainH, m.pMain * 0.48);
    const diagFrontEnd = Math.min(m.botMainH, m.pMain * 0.48);
    return {
      targetId: 'carton',
      title: m.hangTabEnabled
        ? 'Crash-Lock Bottom Carton (w/ Hang Slot)'
        : 'Crash-Lock / Auto-Lock Bottom Carton',
      partCode: 'CARTON-CLB',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: 0,
      wrapOutline: [
        ...(m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper] as [number, number]] : []),
        [m.x1, m.y0],
        [m.x1, m.yTopDust],
        [m.x2 - m.dustRelief - m.dustTaper, m.yTopDust],
        [m.x2 - m.dustRelief, m.y0],
        ...(m.hangTabEnabled
          ? ([
              [m.x2, m.y0],
              [m.x2, m.yTopCover],
              [m.x2 + m.tongueInset, m.yTopCover],
              [m.x2 + m.tongueInset, m.yTopTip],
              [m.x3 - m.tongueInset, m.yTopTip],
              [m.x3 - m.tongueInset, m.yTopCover],
              [m.x3, m.yTopCover],
              [m.x3, m.y0],
            ] as Array<[number, number]>)
          : []),
        [m.x3 + m.dustRelief, m.y0],
        [m.x3 + m.dustRelief + m.dustTaper, m.yTopDust],
        [m.x4 - m.dustRelief, m.yTopDust],
        [m.x4 - m.dustRelief, m.y0],
        ...(m.hangTabEnabled
          ? ([
              [m.x4, m.y0],
              [m.x4, m.yHangTop],
              [m.x5, m.yHangTop],
              [m.x5, m.y0],
            ] as Array<[number, number]>)
          : ([
              [m.x4, m.y0],
              [m.x4, m.yTopCover],
              [m.x4 + m.tongueInset, m.yTopCover],
              [m.x4 + m.tongueInset, m.yTopTip],
              [m.x5 - m.tongueInset, m.yTopTip],
              [m.x5 - m.tongueInset, m.yTopCover],
              [m.x5, m.yTopCover],
              [m.x5, m.y0],
            ] as Array<[number, number]>)),
        [m.x5, m.y1],
        [m.x5 - m.botHookInset, m.yBotMain],
        [backNotchX + m.botNotchSpan / 2, m.yBotMain],
        [backNotchX, m.yBotMain - m.botNotchDepth],
        [backNotchX - m.botNotchSpan * 0.45, m.yBotMain],
        [m.x4 + m.dustRelief, m.yBotMain - m.botNotchDepth * 0.55],
        [m.x4 + m.dustRelief, m.y1],
        [m.x4 - m.dustRelief, m.y1],
        [m.x4 - m.dustRelief, m.yBotSide - m.botSideChamfer * 0.25],
        [m.x3 + m.botSideChamfer, m.yBotSide],
        [m.x3 + m.dustRelief, m.yBotSide - m.botSideChamfer * 0.65],
        [m.x3 + m.dustRelief, m.y1],
        [m.x3, m.y1],
        [m.x3 - m.botHookInset, m.yBotMain],
        [frontNotchX + m.botNotchSpan / 2, m.yBotMain],
        [frontNotchX, m.yBotMain - m.botNotchDepth],
        [frontNotchX - m.botNotchSpan * 0.45, m.yBotMain],
        [m.x2 + m.dustRelief, m.yBotMain - m.botNotchDepth * 0.55],
        [m.x2 + m.dustRelief, m.y1],
        [m.x2 - m.dustRelief, m.y1],
        [m.x2 - m.dustRelief, m.yBotSide - m.botSideChamfer * 0.25],
        [m.x1 + m.botSideChamfer, m.yBotSide],
        [m.x1, m.yBotSide - m.botSideChamfer * 0.65],
        [m.x1, m.y1],
        ...(m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper] as [number, number]] : []),
      ],
      foldLines: [
        ...(m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1] as [number, number, number, number]] : []),
        [m.x2, m.y0, m.x2, m.y1],
        [m.x3, m.y0, m.x3, m.y1],
        [m.x4, m.y0, m.x4, m.y1],
        [m.x1, m.y0, m.x2 - m.dustRelief, m.y0],
        [m.x3 + m.dustRelief, m.y0, m.x4 - m.dustRelief, m.y0],
        [m.x4, m.y0, m.x5, m.y0],
        ...(m.hangTabEnabled
          ? ([
              [m.x2, m.y0, m.x3, m.y0],
              [m.x2 + m.tongueInset + m.lockLen, m.yTopCover, m.x3 - m.tongueInset - m.lockLen, m.yTopCover],
            ] as Array<[number, number, number, number]>)
          : ([
              [m.x4 + m.tongueInset + m.lockLen, m.yTopCover, m.x5 - m.tongueInset - m.lockLen, m.yTopCover],
            ] as Array<[number, number, number, number]>)),
        [m.x1, m.y1, m.x2 - m.dustRelief, m.y1],
        [m.x2 + m.dustRelief, m.y1, m.x3, m.y1],
        [m.x3 + m.dustRelief, m.y1, m.x4 - m.dustRelief, m.y1],
        [m.x4 + m.dustRelief, m.y1, m.x5, m.y1],
        [m.x3, m.y1, m.x3 - diagFrontEnd, m.y1 + diagFrontEnd],
        [m.x5, m.y1, m.x5 - diagBackEnd, m.y1 + diagBackEnd],
      ],
      panels: [
        { id: 'front', label: 'Front Panel', role: 'front', x: m.x2, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
        { id: 'back', label: 'Back Panel', role: 'back', x: m.x4, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
        { id: 'left', label: 'Left Side', role: 'left', x: m.x1, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
        { id: 'right', label: 'Right Side', role: 'right', x: m.x3, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
        {
          id: 'top',
          label: 'Top Tuck Lid',
          role: 'top',
          x: m.hangTabEnabled ? m.x2 : m.x4,
          y: m.yTopCover,
          w: m.pMain,
          h: m.tuckCoverH,
          advertInset: 2.5,
          uprightRotation: m.hangTabEnabled ? 0 : 180,
        },
        ...(m.hangTabEnabled
          ? [{ id: 'hang-tab', label: 'Hanging Header', role: 'flap' as const, x: m.x4, y: m.yHangTop, w: m.pMain, h: m.hangTabH, advertInset: 2, uprightRotation: 0 }]
          : []),
        ...(m.glueLap > 0
          ? [{ id: 'glue', label: 'Side Glue Flap', role: 'flap' as const, x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH, advertInset: 1.5, uprightRotation: 0 }]
          : []),
      ],
      shadowZones: [
        ...(m.glueLap > 0
          ? [{ id: 'clb-glue', label: 'Glue Seam (Hidden)', kind: 'glue' as const, rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH } }]
          : []),
        { id: 'clb-dust-top-l', label: 'Dust Flap (Tucked)', kind: 'tuck', rect: { x: m.x1, y: m.yTopDust, w: m.x2 - m.x1, h: m.y0 - m.yTopDust } },
        { id: 'clb-dust-top-r', label: 'Dust Flap (Tucked)', kind: 'tuck', rect: { x: m.x3, y: m.yTopDust, w: m.x4 - m.x3, h: m.y0 - m.yTopDust } },
        {
          id: 'clb-tuck-top',
          label: 'Tuck Tongue (Inside)',
          kind: 'tuck',
          rect: { x: m.hangTabEnabled ? m.x2 : m.x4, y: m.yTopTip, w: m.pMain, h: m.yTopCover - m.yTopTip },
        },
        {
          id: 'clb-auto-front',
          label: 'Auto-Lock Glue Tab',
          kind: 'glue',
          polygon: [
            [m.x3, m.y1],
            [m.x3 - m.botHookInset, m.yBotMain],
            [m.x3 - diagFrontEnd, m.y1 + diagFrontEnd],
          ],
        },
        {
          id: 'clb-auto-back',
          label: 'Auto-Lock Glue Tab',
          kind: 'glue',
          polygon: [
            [m.x5, m.y1],
            [m.x5 - m.botHookInset, m.yBotMain],
            [m.x5 - diagBackEnd, m.y1 + diagBackEnd],
          ],
        },
        { id: 'clb-bot-l', label: 'Crash-Lock Base', kind: 'fold-under', rect: { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.botSideH } },
        { id: 'clb-bot-r', label: 'Crash-Lock Base', kind: 'fold-under', rect: { x: m.x3, y: m.y1, w: m.x4 - m.x3, h: m.botSideH } },
      ],
    };
  }

  if (params.style === 'bag') {
    const m = computeBagMetrics(params);
    const wingDx = Math.min(m.botFlapH, m.pFront * 0.48);
    const xLeftCrease = m.glueLap > 0 ? m.x0 : m.x1;
    const outline: Array<[number, number]> =
      m.glueLap > 0
        ? [
            [m.x0, m.yTopEdge + m.glueTaper],
            [m.x1, m.yTopEdge],
            [m.x5, m.yTopEdge],
            [m.x5, m.yBotEdge],
            [m.x1, m.yBotEdge],
            [m.x0, m.yBotEdge - m.glueTaper],
          ]
        : [
            [m.x1, m.yTopEdge],
            [m.x5, m.yTopEdge],
            [m.x5, m.yBotEdge],
            [m.x1, m.yBotEdge],
          ];

    return {
      targetId: 'bag',
      title: 'Gusseted Paper Bag Sheet',
      partCode: 'BAG-01',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: m.cuffH,
      wrapOutline: outline,
      foldLines: [
        ...(m.glueLap > 0
          ? [[m.x1, m.yTopEdge, m.x1, m.yBotEdge] as [number, number, number, number]]
          : []),
        [m.x2, m.yTopEdge, m.x2, m.yBotEdge],
        [m.x3, m.yTopEdge, m.x3, m.yBotEdge],
        [m.x4, m.yTopEdge, m.x4, m.yBotEdge],
        [m.xMidR, m.yTopEdge, m.xMidR, m.yBotEdge],
        [m.xMidL, m.yTopEdge, m.xMidL, m.yBotEdge],
        [xLeftCrease, m.yTopCrease, m.x5, m.yTopCrease],
        [xLeftCrease, m.yGussetFlat, m.x5, m.yGussetFlat],
        [xLeftCrease, m.yBotCrease, m.x5, m.yBotCrease],
        [m.xMidR, m.yGussetFlat, m.x2, m.yBotCrease],
        [m.xMidR, m.yGussetFlat, m.x3, m.yBotCrease],
        [m.x2, m.yBotCrease, m.x2 - wingDx, m.yBotEdge],
        [m.x3, m.yBotCrease, m.x3 + wingDx, m.yBotEdge],
        [m.xMidL, m.yGussetFlat, m.x4, m.yBotCrease],
        [m.xMidL, m.yGussetFlat, m.x5, m.yBotCrease],
        [m.x4, m.yBotCrease, m.x4 - wingDx, m.yBotEdge],
        [m.x1, m.yBotCrease, m.x1 + wingDx, m.yBotEdge],
      ],
      panels: [
        {
          id: 'front',
          label: 'Front Face',
          role: 'front',
          x: m.x1,
          y: m.yTopCrease,
          w: m.pFront,
          h: m.bodyH,
          advertInset: 6,
          uprightRotation: 0,
        },
        {
          id: 'right',
          label: 'Right Gusset',
          role: 'right',
          x: m.x2,
          y: m.yTopCrease,
          w: m.pGusset,
          h: m.bodyH,
          advertInset: 4,
          uprightRotation: 0,
        },
        {
          id: 'back',
          label: 'Back Face',
          role: 'back',
          x: m.x3,
          y: m.yTopCrease,
          w: m.pFront,
          h: m.bodyH,
          advertInset: 6,
          uprightRotation: 0,
        },
        {
          id: 'left',
          label: 'Left Gusset',
          role: 'left',
          x: m.x4,
          y: m.yTopCrease,
          w: m.pGusset,
          h: m.bodyH,
          advertInset: 4,
          uprightRotation: 0,
        },
        {
          id: 'cuff',
          label: 'Top Cuff',
          role: 'top',
          x: m.x1,
          y: m.yTopEdge,
          w: m.pFront,
          h: m.cuffH,
          advertInset: 3,
          uprightRotation: 180,
        },
        {
          id: 'bottom',
          label: 'Bottom Flap',
          role: 'bottom',
          x: m.x1,
          y: m.yBotCrease,
          w: m.pFront,
          h: m.botFlapH,
          advertInset: 3,
          uprightRotation: 0,
        },
        ...(m.glueLap > 0
          ? [
              {
                id: 'glue',
                label: 'Side Glue Flap',
                role: 'flap' as const,
                x: m.x0,
                y: m.yTopCrease,
                w: m.glueLap,
                h: m.bodyH,
                advertInset: 2,
                uprightRotation: 0,
              },
            ]
          : []),
      ],
      shadowZones: [
        ...(m.glueLap > 0
          ? [
              {
                id: 'bag-glue',
                label: 'Side Glue Lap (Hidden)',
                kind: 'glue' as const,
                rect: { x: m.x0, y: m.yTopEdge, w: m.glueLap, h: m.yBotEdge - m.yTopEdge },
              },
            ]
          : []),
        {
          id: 'bag-cuff',
          label: 'Turn-Down Cuff (Inside)',
          kind: 'turn-in',
          rect: { x: m.x1, y: m.yTopEdge, w: m.x5 - m.x1, h: m.cuffH },
        },
        {
          id: 'bag-bot-fold',
          label: 'Base Interlock Fold (Underneath)',
          kind: 'fold-under',
          rect: { x: m.x1, y: m.yBotCrease, w: m.x5 - m.x1, h: m.botFlapH },
        },
      ],
    };
  }

  if (params.style === 'reft') {
    const m = computeReftMetrics(params);
    const outerWingTop = m.yBaseTop + m.wallTrimZ;
    const outerWingBot = m.yBaseBot - m.wallTrimZ;
    const innerWingTop = m.yBaseTop + m.innerWingTrimZ;
    const innerWingBot = m.yBaseBot - m.innerWingTrimZ;
    const earFrontClear = 2 * m.T + 0.5;
    const earBackClear = m.T + 0.5;
    const isCherry = m.lockType === 'cherry';
    const flapL = isCherry ? -m.cherryHingeX : m.xBaseLeft + m.frontFlapInset;
    const flapR = isCherry ? m.cherryHingeX : m.xBaseRight - m.frontFlapInset;
    const tabL0 = -m.frontSlotCenterX - m.frontLockTabW / 2;
    const tabL1 = -m.frontSlotCenterX + m.frontLockTabW / 2;
    const tabR0 = m.frontSlotCenterX - m.frontLockTabW / 2;
    const tabR1 = m.frontSlotCenterX + m.frontLockTabW / 2;
    const yCherryTop = m.yLidEnd - m.cherryTopClear;
    const cherryShR = computeCherryWingShoulderR(m);

    const tuckOutline: Array<[number, number]> = [];
    if (isCherry) {
      tuckOutline.push([m.xBaseLeft, m.yLidEnd], [flapL, m.yLidEnd], [flapL, yCherryTop]);
      tuckOutline.push([flapL - m.cherryLockW + cherryShR, yCherryTop]);
      for (let i = 1; i <= 8; i++) {
        const ang = Math.PI / 2 + (Math.PI / 2) * (i / 8);
        tuckOutline.push([
          flapL - m.cherryLockW + cherryShR + cherryShR * Math.cos(ang),
          yCherryTop - cherryShR + cherryShR * Math.sin(ang),
        ]);
      }
      const cherryArcH = Math.max(2, yCherryTop - cherryShR - m.yFrontFlapEnd);
      for (let i = 1; i <= 14; i++) {
        const t = (Math.PI / 2) * (i / 14);
        tuckOutline.push([
          flapL - m.cherryLockW * Math.cos(t),
          yCherryTop - cherryShR - cherryArcH * Math.sin(t),
        ]);
      }
      for (let i = 1; i <= 14; i++) {
        const t = (Math.PI / 2) * (1 - i / 14);
        tuckOutline.push([
          flapR + m.cherryLockW * Math.cos(t),
          yCherryTop - cherryShR - cherryArcH * Math.sin(t),
        ]);
      }
      for (let i = 1; i <= 8; i++) {
        const ang = (Math.PI / 2) * (i / 8);
        tuckOutline.push([
          flapR + m.cherryLockW - cherryShR + cherryShR * Math.cos(ang),
          yCherryTop - cherryShR + cherryShR * Math.sin(ang),
        ]);
      }
      tuckOutline.push([flapR, yCherryTop], [flapR, m.yLidEnd], [m.xBaseRight, m.yLidEnd]);
    } else {
      tuckOutline.push(
        [m.xBaseLeft, m.yLidEnd],
        [flapL, m.yLidEnd],
        [flapL, m.yFrontFlapEnd],
        [tabL0, m.yFrontFlapEnd],
        [tabL0 + 0.8, m.yFrontLockEnd],
        [tabL1 - 0.8, m.yFrontLockEnd],
        [tabL1, m.yFrontFlapEnd],
        [tabR0, m.yFrontFlapEnd],
        [tabR0 + 0.8, m.yFrontLockEnd],
        [tabR1 - 0.8, m.yFrontLockEnd],
        [tabR1, m.yFrontFlapEnd],
        [flapR, m.yFrontFlapEnd],
        [flapR, m.yLidEnd],
        [m.xBaseRight, m.yLidEnd]
      );
    }

    const outline: Array<[number, number]> = [
      ...tuckOutline,
      [m.xBaseRight, m.yLidEnd + earFrontClear],
      [m.xBaseRight + m.earW, m.yLidEnd + earFrontClear + m.earTopDrop],
      [m.xBaseRight + m.earW, m.yBackEnd - earBackClear - m.earShoulder],
      [m.xBaseRight, m.yBackEnd - earBackClear],
      [m.xBaseRight, m.yBackEnd],
      [m.xBaseRight + m.dustW, m.yBackEnd + m.dustInsetTop],
      [m.xBaseRight + m.dustW, m.yBaseTop - m.dustInsetTop],
      [m.xBaseRight, outerWingTop],
      [m.xRRoll1, outerWingTop],
      [m.xRRoll2, innerWingTop],
      [m.xRTab, innerWingTop],
      [m.xRTab, innerWingBot],
      [m.xRRoll2, innerWingBot],
      [m.xRRoll1, outerWingBot],
      [m.xBaseRight, outerWingBot],
      [m.xBaseRight + m.dustW, m.yBaseBot + m.dustInsetTop],
      [m.xBaseRight + m.dustW, m.yFrontEnd],
      [m.xBaseLeft - m.dustW, m.yFrontEnd],
      [m.xBaseLeft - m.dustW, m.yBaseBot + m.dustInsetTop],
      [m.xBaseLeft, outerWingBot],
      [m.xLRoll1, outerWingBot],
      [m.xLRoll2, innerWingBot],
      [m.xLTab, innerWingBot],
      [m.xLTab, innerWingTop],
      [m.xLRoll2, innerWingTop],
      [m.xLRoll1, outerWingTop],
      [m.xBaseLeft, outerWingTop],
      [m.xBaseLeft - m.dustW, m.yBaseTop - m.dustInsetTop],
      [m.xBaseLeft - m.dustW, m.yBackEnd + m.dustInsetTop],
      [m.xBaseLeft, m.yBackEnd],
      [m.xBaseLeft, m.yBackEnd - earBackClear],
      [m.xBaseLeft - m.earW, m.yBackEnd - earBackClear - m.earShoulder],
      [m.xBaseLeft - m.earW, m.yLidEnd + earFrontClear + m.earTopDrop],
      [m.xBaseLeft, m.yLidEnd + earFrontClear],
    ];

    return {
      targetId: 'carton',
      title: 'Roll-End Front Tuck (REFT) Print Sheet',
      partCode: 'REFT-01',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: 0,
      wrapOutline: outline,
      foldLines: [
        [m.xBaseLeft, m.yBaseBot, m.xBaseRight, m.yBaseBot],
        [m.xBaseLeft, m.yBaseTop, m.xBaseRight, m.yBaseTop],
        [m.xBaseLeft, m.yBackEnd, m.xBaseRight, m.yBackEnd],
        [flapL, m.yLidEnd, flapR, m.yLidEnd],
        ...(isCherry
          ? ([
              [flapL, yCherryTop, flapL, m.yFrontFlapEnd],
              [flapR, yCherryTop, flapR, m.yFrontFlapEnd],
            ] as Array<[number, number, number, number]>)
          : ([
              [tabL0, m.yFrontFlapEnd, tabL1, m.yFrontFlapEnd],
              [tabR0, m.yFrontFlapEnd, tabR1, m.yFrontFlapEnd],
            ] as Array<[number, number, number, number]>)),
        [m.xBaseLeft, outerWingTop, m.xBaseLeft, outerWingBot],
        [m.xBaseRight, outerWingTop, m.xBaseRight, outerWingBot],
        [m.xLRoll1, outerWingTop, m.xLRoll1, outerWingBot],
        [m.xLRoll2, innerWingTop, m.xLRoll2, innerWingBot],
        [m.xRRoll1, outerWingTop, m.xRRoll1, outerWingBot],
        [m.xRRoll2, innerWingTop, m.xRRoll2, innerWingBot],
        [m.xBaseLeft, m.yBaseBot + m.dustInsetTop, m.xBaseLeft, m.yFrontEnd],
        [m.xBaseRight, m.yBaseBot + m.dustInsetTop, m.xBaseRight, m.yFrontEnd],
        [m.xBaseLeft, m.yBackEnd + m.dustInsetTop, m.xBaseLeft, m.yBaseTop - m.dustInsetTop],
        [m.xBaseRight, m.yBackEnd + m.dustInsetTop, m.xBaseRight, m.yBaseTop - m.dustInsetTop],
        [m.xBaseLeft, m.yLidEnd + earFrontClear, m.xBaseLeft, m.yBackEnd - earBackClear],
        [m.xBaseRight, m.yLidEnd + earFrontClear, m.xBaseRight, m.yBackEnd - earBackClear],
      ],
      panels: [
        {
          id: 'top',
          label: 'Top Lid',
          role: 'top',
          x: m.xBaseLeft,
          y: m.yLidEnd,
          w: m.baseW,
          h: m.lidDepth,
          advertInset: 4,
          uprightRotation: 180,
        },
        {
          id: 'front',
          label: 'Front Wall',
          role: 'front',
          x: m.xBaseLeft,
          y: m.yBaseBot,
          w: m.baseW,
          h: m.wallH,
          advertInset: 3,
          uprightRotation: 180,
        },
        {
          id: 'back',
          label: 'Back Wall',
          role: 'back',
          x: m.xBaseLeft,
          y: m.yBackEnd,
          w: m.baseW,
          h: m.wallH,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'left',
          label: 'Left Side Wall',
          role: 'left',
          x: m.xLRoll1,
          y: outerWingTop,
          w: m.wallH,
          h: outerWingBot - outerWingTop,
          advertInset: 3,
          uprightRotation: -90,
        },
        {
          id: 'right',
          label: 'Right Side Wall',
          role: 'right',
          x: m.xBaseRight,
          y: outerWingTop,
          w: m.wallH,
          h: outerWingBot - outerWingTop,
          advertInset: 3,
          uprightRotation: 90,
        },
        {
          id: 'bottom',
          label: 'Box Base',
          role: 'bottom',
          x: m.xBaseLeft,
          y: m.yBaseTop,
          w: m.baseW,
          h: m.baseD,
          advertInset: 4,
          uprightRotation: 0,
        },
        {
          id: 'tuck',
          label: 'Front Tuck Flap',
          role: 'flap',
          x: flapL,
          y: m.yFrontFlapEnd,
          w: flapR - flapL,
          h: m.frontFlapH,
          advertInset: 2,
          uprightRotation: 180,
        },
      ],
      shadowZones: [
        {
          id: 'reft-tuck',
          label: 'Front Tuck (Hidden Inside)',
          kind: 'tuck',
          rect: { x: flapL, y: m.yFrontLockEnd, w: flapR - flapL, h: m.yLidEnd - m.yFrontLockEnd },
        },
        {
          id: 'reft-ear-l',
          label: 'Lid Ear (Tucked)',
          kind: 'tuck',
          rect: { x: m.xBaseLeft - m.earW, y: m.yLidEnd, w: m.earW, h: m.yBackEnd - m.yLidEnd },
        },
        {
          id: 'reft-ear-r',
          label: 'Lid Ear (Tucked)',
          kind: 'tuck',
          rect: { x: m.xBaseRight, y: m.yLidEnd, w: m.earW, h: m.yBackEnd - m.yLidEnd },
        },
        {
          id: 'reft-roll-l',
          label: 'Roll-Over Inner Wall (Inside)',
          kind: 'fold-under',
          rect: { x: m.xLTab, y: outerWingTop, w: m.xLRoll1 - m.xLTab, h: outerWingBot - outerWingTop },
        },
        {
          id: 'reft-roll-r',
          label: 'Roll-Over Inner Wall (Inside)',
          kind: 'fold-under',
          rect: { x: m.xRRoll1, y: outerWingTop, w: m.xRTab - m.xRRoll1, h: outerWingBot - outerWingTop },
        },
        {
          id: 'reft-dust-fl',
          label: 'Dust Flap (Tucked)',
          kind: 'tuck',
          rect: { x: m.xBaseLeft - m.dustW, y: m.yBaseBot, w: m.dustW, h: m.yFrontEnd - m.yBaseBot },
        },
        {
          id: 'reft-dust-fr',
          label: 'Dust Flap (Tucked)',
          kind: 'tuck',
          rect: { x: m.xBaseRight, y: m.yBaseBot, w: m.dustW, h: m.yFrontEnd - m.yBaseBot },
        },
      ],
    };
  }

  if (params.style === 'cylinder') {
    const m = computeCylinderMetrics(params);
    const isLid = targetId === 'lid';
    const w = isLid ? m.circLid : m.circBase;
    const h = isLid ? m.lidH : m.bodyH;
    const bleed = Math.max(2, params.bleed || 3);
    const hw = w / 2;
    const hh = h / 2;
    return {
      targetId: isLid ? 'lid' : 'base',
      title: isLid ? 'Cylinder Lid Wrap' : 'Cylinder Base Wrap',
      partCode: isLid ? 'TUBE-LID' : 'TUBE-BASE',
      sheetWidth: w + bleed * 2,
      sheetHeight: h + bleed * 2,
      bleed,
      turnIn: 0,
      wrapOutline: [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ],
      foldLines: [[0, -hh, 0, hh]],
      panels: [
        {
          id: isLid ? 'cyl-lid-front' : 'cyl-base-front',
          label: isLid ? 'Lid Front Arc' : 'Base Front Arc',
          role: 'front',
          x: -hw,
          y: -hh,
          w: hw,
          h,
          uprightRotation: 0,
          advertInset: 0,
        },
        {
          id: isLid ? 'cyl-lid-back' : 'cyl-base-back',
          label: isLid ? 'Lid Back Arc' : 'Base Back Arc',
          role: 'back',
          x: 0,
          y: -hh,
          w: hw,
          h,
          uprightRotation: 0,
          advertInset: 0,
        },
      ],
    };
  }

  if (params.style === 'pillow') {
    const m = computePillowMetrics(params);
    const bleed = Math.max(2, params.bleed || 3);
    const x0 = -m.totalBlankW / 2;
    const x1 = x0 + m.glueLap;
    const x2 = x1 + m.panelW;
    const yTop = -m.bodyL / 2;
    const yBot = m.bodyL / 2;
    const hw = m.totalBlankW / 2;
    const hh = m.totalBlankH / 2;
    return {
      targetId: 'carton',
      title: 'Pillow Gift Box',
      partCode: 'PILLOW',
      sheetWidth: m.totalBlankW + bleed * 2,
      sheetHeight: m.totalBlankH + bleed * 2,
      bleed,
      turnIn: 0,
      wrapOutline: [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ],
      foldLines: [
        [x1, yTop, x1, yBot],
        [x2, yTop, x2, yBot],
      ],
      panels: [
        {
          id: 'pillow-front',
          label: 'Front Face',
          role: 'front',
          x: x1,
          y: yTop,
          w: m.panelW,
          h: m.bodyL,
          uprightRotation: 0,
          advertInset: 0,
        },
        {
          id: 'pillow-back',
          label: 'Back Face',
          role: 'back',
          x: x2,
          y: yTop,
          w: m.panelW,
          h: m.bodyL,
          uprightRotation: 0,
          advertInset: 0,
        },
      ],
    };
  }

  if (params.style === 'polygon') {
    const m = computePolygonMetrics(params);
    const bleed = Math.max(2, params.bleed || 3);
    const totalH = m.bodyH + m.apothem * 4 + m.tuckH;
    const hw = m.totalStripW / 2;
    const hh = totalH / 2;
    const stripX = -hw + m.glueLap;
    const yTop = -hh + m.apothem * 2 + m.tuckH;
    const yBot = yTop + m.bodyH;
    const foldLines: Array<[number, number, number, number]> = [];
    for (let i = 0; i < m.sides; i++) {
      foldLines.push([stripX + i * m.faceW, yTop, stripX + i * m.faceW, yBot]);
    }
    const panels: WrapUvPanel[] = Array.from({ length: m.sides }, (_, i) => ({
      id: `poly-face-${i + 1}`,
      label: `Face ${i + 1}`,
      role: i === m.centerIdx ? 'front' : i < m.centerIdx ? 'left' : 'right',
      x: stripX + i * m.faceW,
      y: yTop,
      w: m.faceW,
      h: m.bodyH,
      uprightRotation: 0,
      advertInset: 0,
    }));
    return {
      targetId: 'carton',
      title: m.sides === 8 ? 'Octagon Folding Box' : 'Hexagon Folding Box',
      partCode: m.sides === 8 ? 'OCT-8' : 'HEX-6',
      sheetWidth: m.totalStripW + bleed * 2,
      sheetHeight: totalH + bleed * 2,
      bleed,
      turnIn: 0,
      wrapOutline: [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ],
      foldLines,
      panels,
    };
  }

  if (params.style === 'pizza') {
    const m = computePizzaMetrics(params);
    const bleed = Math.max(2, params.bleed || 3);
    const hw = m.totalBlankW / 2;
    const hh = m.totalBlankH / 2;
    const xL = -m.L / 2;
    const xR = m.L / 2;
    const yLidTop = -hh + m.frontFlapH;
    const yRearTop = yLidTop + m.lidW;
    const yBaseTop = yRearTop + m.rearH;
    const yBaseBot = yBaseTop + m.W;
    return {
      targetId: 'carton',
      title: 'Flat Hinged Pizza Box (FEFCO 0426)',
      partCode: 'FEFCO-0426',
      sheetWidth: m.totalBlankW + bleed * 2,
      sheetHeight: m.totalBlankH + bleed * 2,
      bleed,
      turnIn: 0,
      wrapOutline: [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ],
      foldLines: [
        [xL, yLidTop, xR, yLidTop],
        [xL, yRearTop, xR, yRearTop],
        [xL, yBaseTop, xR, yBaseTop],
        [xL, yBaseBot, xR, yBaseBot],
        [xL, yLidTop, xL, yRearTop],
        [xR, yLidTop, xR, yRearTop],
        [xL, yBaseTop, xL, yBaseBot],
        [xR, yBaseTop, xR, yBaseBot],
      ],
      panels: [
        {
          id: 'pizza-lid-top',
          label: 'Lid Top Panel',
          role: 'top',
          x: xL,
          y: yLidTop,
          w: m.L,
          h: m.lidW,
          uprightRotation: 0,
          advertInset: 0,
        },
        {
          id: 'pizza-rear-wall',
          label: 'Rear Hinge Wall',
          role: 'back',
          x: xL,
          y: yRearTop,
          w: m.L,
          h: m.rearH,
          uprightRotation: 0,
          advertInset: 0,
        },
        {
          id: 'pizza-base',
          label: 'Base Panel',
          role: 'bottom',
          x: xL,
          y: yBaseTop,
          w: m.L,
          h: m.W,
          uprightRotation: 0,
          advertInset: 0,
        },
        {
          id: 'pizza-front-wall',
          label: 'Front Wall',
          role: 'front',
          x: xL,
          y: yBaseBot,
          w: m.L,
          h: m.H,
          uprightRotation: 0,
          advertInset: 0,
        },
      ],
    };
  }

  if (params.style === 'gable') {
    const m = computeGableMetrics(params);
    const hornBaseY = m.yRidgeTop - m.hornShoulderH;
    const { neckR, tipR, valleyR } = computeGableHornRadii(m);
    const sampleOpenFillet = (
      pts: Array<[number, number]>,
      radii: number[],
      segs = 8
    ): Array<[number, number]> => {
      const out: Array<[number, number]> = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const next = pts[i + 1];
        const r = radii[i] ?? 0;
        const v1x = prev[0] - curr[0];
        const v1y = prev[1] - curr[1];
        const v2x = next[0] - curr[0];
        const v2y = next[1] - curr[1];
        const l1 = Math.hypot(v1x, v1y);
        const l2 = Math.hypot(v2x, v2y);
        if (r < 0.05 || l1 < 0.05 || l2 < 0.05) {
          out.push(curr);
          continue;
        }
        const u1x = v1x / l1;
        const u1y = v1y / l1;
        const u2x = v2x / l2;
        const u2y = v2y / l2;
        const dot = Math.max(-0.9999, Math.min(0.9999, u1x * u2x + u1y * u2y));
        const half = Math.acos(dot) / 2;
        const tanHalf = Math.tan(half);
        if (tanHalf < 1e-4) {
          out.push(curr);
          continue;
        }
        const maxT = Math.min(l1, l2) * 0.45;
        const t = Math.min(r / tanHalf, maxT);
        const effR = t * tanHalf;
        const dCenter = effR / Math.sin(half);
        let bx = u1x + u2x;
        let by = u1y + u2y;
        const bl = Math.hypot(bx, by);
        if (bl < 1e-5) {
          out.push(curr);
          continue;
        }
        bx /= bl;
        by /= bl;
        const cx = curr[0] + bx * dCenter;
        const cy = curr[1] + by * dCenter;
        const p1x = curr[0] + u1x * t;
        const p1y = curr[1] + u1y * t;
        const p2x = curr[0] + u2x * t;
        const p2y = curr[1] + u2y * t;
        const a1 = Math.atan2(p1y - cy, p1x - cx);
        const a2 = Math.atan2(p2y - cy, p2x - cx);
        let dAng = a2 - a1;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        for (let s = 0; s <= segs; s++) {
          const ang = a1 + dAng * (s / segs);
          out.push([cx + Math.cos(ang) * effR, cy + Math.sin(ang) * effR]);
        }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    const topLoop = (panelL: number, panelR: number): Array<[number, number]> => {
      const ridgeL = panelL + m.roofTaper;
      const ridgeR = panelR - m.roofTaper;
      const pts: Array<[number, number]> = [
        [panelL, m.yEavesTop],
        [ridgeL, m.yRidgeTop],
        [ridgeL, hornBaseY],
        [ridgeL - m.earStepOut, m.yHandleTop],
        [ridgeL + m.notchInset, m.yHandleBar],
        [ridgeR - m.notchInset, m.yHandleBar],
        [ridgeR + m.earStepOut, m.yHandleTop],
        [ridgeR, hornBaseY],
        [ridgeR, m.yRidgeTop],
        [panelR, m.yEavesTop],
      ];
      return sampleOpenFillet(pts, [0, 0, neckR, tipR, valleyR, valleyR, tipR, neckR, 0, 0], 8);
    };
    const rightMidX = (m.x2 + m.x3) / 2;
    const leftMidX = (m.x4 + m.x5) / 2;
    const notchMid3 = m.x4 - m.botNotchApexOffsetFromRight;
    const notchL3 = notchMid3 - m.botNotchSpan * 0.5;
    const notchR3 = notchMid3 + m.botNotchSpan * 0.5;
    const notchMid1 = m.x2 - m.botNotchApexOffsetFromRight;
    const notchL1 = notchMid1 - m.botNotchSpan * 0.5;
    const notchR1 = notchMid1 + m.botNotchSpan * 0.5;

    const wrapOutline: Array<[number, number]> = [
      ...topLoop(m.x1, m.x2),
      [rightMidX, m.yEavesTop - m.triApexH],
      ...topLoop(m.x3, m.x4),
      [leftMidX, m.yEavesTop - m.triApexH],
      [m.x5, m.yEavesTop],
      [m.x5, m.yBotCrease],
      [m.x5 - m.botSideChamfer, m.yBotSideEdge],
      [m.x4 + 0.8, m.yBotSideEdge],
      [m.x4 + 0.4, m.yBotCrease],
      [m.x4, m.yBotCrease],
      [m.x4 - 0.3, m.yBotMainEdge],
      [notchR3, m.yBotMainEdge],
      [notchMid3, m.yBotMainEdge - m.botNotchDepth],
      [notchL3, m.yBotMainEdge],
      [m.x3 + 0.3, m.yBotMainEdge],
      [m.x3, m.yBotCrease],
      [m.x3 - m.botSideChamfer, m.yBotSideEdge],
      [m.x2 + 0.8, m.yBotSideEdge],
      [m.x2 + 0.4, m.yBotCrease],
      [m.x2, m.yBotCrease],
      [m.x2 - 0.3, m.yBotMainEdge],
      [notchR1, m.yBotMainEdge],
      [notchMid1, m.yBotMainEdge - m.botNotchDepth],
      [notchL1, m.yBotMainEdge],
      [m.x1 + 0.3, m.yBotMainEdge],
      [m.x1, m.yBotCrease],
      ...(m.glueLap > 0
        ? ([
            [m.x0, m.yBotCrease - m.glueTaper],
            [m.x0, m.yEavesTop + m.glueTaper],
          ] as Array<[number, number]>)
        : []),
    ];

    return {
      targetId: 'carton',
      title: 'Gable Box Direct Print Sheet',
      partCode: 'GABLE-01',
      sheetWidth: m.totalW,
      sheetHeight: m.totalH,
      bleed: params.bleed,
      turnIn: 0,
      wrapOutline,
      foldLines: [
        ...(m.glueLap > 0 ? [[m.x1, m.yEavesTop, m.x1, m.yBotCrease] as [number, number, number, number]] : []),
        [m.x2, m.yEavesTop, m.x2, m.yBotCrease],
        [m.x3, m.yEavesTop, m.x3, m.yBotCrease],
        [m.x4, m.yEavesTop, m.x4, m.yBotCrease],
        [m.x1, m.yEavesTop, m.x5, m.yEavesTop],
        [m.x1, m.yBotCrease, m.x5, m.yBotCrease],
        [m.x1 + m.roofTaper, m.yRidgeTop, m.x2 - m.roofTaper, m.yRidgeTop],
        [m.x3 + m.roofTaper, m.yRidgeTop, m.x4 - m.roofTaper, m.yRidgeTop],
        [m.x2, m.yBotCrease, notchMid1, m.yBotMainEdge - m.botNotchDepth],
        [m.x4, m.yBotCrease, notchMid3, m.yBotMainEdge - m.botNotchDepth],
      ],
      panels: [
        {
          id: 'front',
          label: 'Front Panel',
          role: 'front',
          x: m.x1,
          y: m.yEavesTop,
          w: m.pMain,
          h: m.bodyH,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'front-roof',
          label: 'Front Gable Roof',
          role: 'top',
          x: m.x1 + m.roofTaper,
          y: m.yRidgeTop,
          w: m.ridgeW,
          h: m.gableSlant,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'right',
          label: 'Right End Panel',
          role: 'right',
          x: m.x2,
          y: m.yEavesTop,
          w: m.pSide,
          h: m.bodyH,
          advertInset: 2.5,
          uprightRotation: 0,
        },
        {
          id: 'back',
          label: 'Back Panel',
          role: 'back',
          x: m.x3,
          y: m.yEavesTop,
          w: m.pMain,
          h: m.bodyH,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'left',
          label: 'Left End Panel',
          role: 'left',
          x: m.x4,
          y: m.yEavesTop,
          w: m.pSide,
          h: m.bodyH,
          advertInset: 2.5,
          uprightRotation: 0,
        },
        ...(m.glueLap > 0
          ? [
              {
                id: 'glue',
                label: 'Side Glue Flap',
                role: 'flap' as const,
                x: m.x0,
                y: m.yEavesTop,
                w: m.glueLap,
                h: m.bodyH,
                advertInset: 1.5,
                uprightRotation: 0,
              },
            ]
          : []),
      ],
      shadowZones: [
        ...(m.glueLap > 0
          ? [
              {
                id: 'gable-glue',
                label: 'Glue Seam (Hidden)',
                kind: 'glue' as const,
                rect: { x: m.x0, y: m.yEavesTop, w: m.glueLap, h: m.bodyH },
              },
            ]
          : []),
        {
          id: 'gable-gusset-r',
          label: 'Side Gusset (Folded In)',
          kind: 'fold-under',
          polygon: [
            [m.x2, m.yEavesTop],
            [rightMidX, m.yEavesTop - m.triApexH],
            [m.x3, m.yEavesTop],
          ],
        },
        {
          id: 'gable-gusset-l',
          label: 'Side Gusset (Folded In)',
          kind: 'fold-under',
          polygon: [
            [m.x4, m.yEavesTop],
            [leftMidX, m.yEavesTop - m.triApexH],
            [m.x5, m.yEavesTop],
          ],
        },
        {
          id: 'gable-bot',
          label: 'Bottom Interlock Flaps (Underneath)',
          kind: 'fold-under',
          rect: { x: m.x1, y: m.yBotCrease, w: m.x5 - m.x1, h: m.yBotMainEdge - m.yBotCrease },
        },
      ],
    };
  }

  if (params.style === 'telescoping') {
    if (targetId === 'lid') {
      const lidInnerOffset = T + wT + clear;
      const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
      const lidInnerW = params.width + 2 * lidInnerOffset;
      return buildTrayWrapLayout(
        'lid',
        'Telescoping Lid Wrap',
        'LID-01',
        lidInnerL,
        lidInnerW,
        params.lidHeight,
        params,
        true
      );
    }
    return buildTrayWrapLayout(
      'base',
      'Base Rigid Tray Wrap',
      'BASE-01',
      params.length,
      params.width,
      params.height,
      params,
      false
    );
  }

  if (params.style === 'shoulder') {
    const neckWrapClear = wT + clear * 0.5;
    const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
    if (targetId === 'lid') {
      return buildTrayWrapLayout(
        'lid',
        'Flush Shoulder Lid Wrap',
        'LID-01',
        baseInnerL,
        baseInnerW,
        params.lidHeight,
        params,
        true
      );
    }
    if (targetId === 'neck') {
      const neckH = Math.max(
        15,
        params.height + params.shoulderReveal + params.lidHeight - 2.5
      );
      return buildTrayWrapLayout(
        'neck',
        'Shoulder Neck Collar Wrap',
        'NECK-01',
        params.length,
        params.width,
        neckH,
        params,
        false
      );
    }
    return buildTrayWrapLayout(
      'base',
      'Shoulder Base Tray Wrap',
      'BASE-01',
      baseInnerL,
      baseInnerW,
      params.height,
      params,
      false
    );
  }

  if (params.style === 'magnetic' && targetId === 'case') {
    const trayOuterL = params.length + 2 * T;
    const trayOuterW = params.width + 2 * T;
    const trayOuterH = params.height + T;
    const lip = Math.max(4.0, T + 2 * wT + params.fitClearance + 1.2);
    const coverL = trayOuterL + 2 * lip;
    const coverW = trayOuterW + lip;
    const spineW = trayOuterH + 2 * T + 2 * wT + params.fitClearance;
    const flapW = Math.max(25, params.magneticFlap);
    const hingeGutter = 2 * T + 0.6;

    const totalBoardH =
      coverW + hingeGutter + spineW + hingeGutter + coverW + hingeGutter + flapW;
    const sheetWidth = coverL + 2 * turnIn;
    const sheetHeight = totalBoardH + 2 * turnIn;

    const wx0 = -sheetWidth / 2;
    const wx1 = sheetWidth / 2;
    const wy0 = -sheetHeight / 2;
    const wy1 = sheetHeight / 2;
    const cTrim = 4;

    const bx0 = -coverL / 2;
    const bx1 = coverL / 2;
    const backY0 = wy0 + turnIn;
    const backY1 = backY0 + coverW;
    const spineY0 = backY1 + hingeGutter;
    const spineY1 = spineY0 + spineW;
    const frontY0 = spineY1 + hingeGutter;
    const frontY1 = frontY0 + coverW;
    const flapY0 = frontY1 + hingeGutter;
    const flapY1 = flapY0 + flapW;

    return {
      targetId: 'case',
      title: 'Magnetic Book Case Wrap',
      partCode: 'CASE-01',
      sheetWidth,
      sheetHeight,
      bleed: params.bleed,
      turnIn,
      wrapOutline: [
        [wx0 + cTrim, wy0],
        [wx1 - cTrim, wy0],
        [wx1, wy0 + cTrim],
        [wx1, wy1 - cTrim],
        [wx1 - cTrim, wy1],
        [wx0 + cTrim, wy1],
        [wx0, wy1 - cTrim],
        [wx0, wy0 + cTrim],
      ],
      foldLines: [
        [bx0, backY0, bx1, backY0],
        [bx0, backY1, bx1, backY1],
        [wx0, backY1 + hingeGutter / 2, wx1, backY1 + hingeGutter / 2],
        [bx0, spineY0, bx1, spineY0],
        [bx0, spineY1, bx1, spineY1],
        [wx0, spineY1 + hingeGutter / 2, wx1, spineY1 + hingeGutter / 2],
        [bx0, frontY0, bx1, frontY0],
        [bx0, frontY1, bx1, frontY1],
        [wx0, frontY1 + hingeGutter / 2, wx1, frontY1 + hingeGutter / 2],
        [bx0, flapY0, bx1, flapY0],
        [bx0, flapY1, bx1, flapY1],
        [bx0, backY0, bx0, flapY1],
        [bx1, backY0, bx1, flapY1],
      ],
      panels: [
        {
          id: 'front',
          label: 'Front Cover',
          role: 'top',
          x: bx0,
          y: frontY0,
          w: coverL,
          h: coverW,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'spine',
          label: 'Spine',
          role: 'spine',
          x: bx0,
          y: spineY0,
          w: coverL,
          h: spineW,
          advertInset: 3,
          uprightRotation: 180,
        },
        {
          id: 'back',
          label: 'Back Cover',
          role: 'bottom',
          x: bx0,
          y: backY0,
          w: coverL,
          h: coverW,
          advertInset: 3,
          uprightRotation: 180,
        },
        {
          id: 'flap',
          label: 'Magnetic Flap',
          role: 'flap',
          x: bx0,
          y: flapY0,
          w: coverL,
          h: flapW,
          advertInset: 3,
          uprightRotation: 0,
        },
      ],
      shadowZones: [
        {
          id: 'case-turn-top',
          label: 'Turn-In (Covered by Liner)',
          kind: 'turn-in',
          rect: { x: wx0, y: wy0, w: sheetWidth, h: turnIn },
        },
        {
          id: 'case-turn-bot',
          label: 'Turn-In (Covered by Liner)',
          kind: 'turn-in',
          rect: { x: wx0, y: wy1 - turnIn, w: sheetWidth, h: turnIn },
        },
        {
          id: 'case-turn-left',
          label: 'Turn-In (Covered by Liner)',
          kind: 'turn-in',
          rect: { x: wx0, y: wy0 + turnIn, w: turnIn, h: sheetHeight - 2 * turnIn },
        },
        {
          id: 'case-turn-right',
          label: 'Turn-In (Covered by Liner)',
          kind: 'turn-in',
          rect: { x: wx1 - turnIn, y: wy0 + turnIn, w: turnIn, h: sheetHeight - 2 * turnIn },
        },
      ],
    };
  }

  if (params.style === 'drawer' && targetId === 'sleeve') {
    const dm = computeDrawerMetrics(params);
    const { sleeveLength, panelTopOuter: pTop, panelSideOuter: pSide } = dm;
    const coreW = pTop + pSide + pTop + pSide;
    const sheetWidth = coreW + 2 * turnIn;
    const sheetHeight = sleeveLength + 2 * turnIn;

    const xBase = -coreW / 2;
    const x0 = xBase;
    const x1 = x0 + pTop; // Sleeve Top
    const x2 = x1 + pSide; // Right Side
    const x3 = x2 + pTop; // Sleeve Base
    const x4 = x3 + pSide; // Left Side

    const y0 = -sleeveLength / 2;
    const y1 = sleeveLength / 2;
    const wx0 = -sheetWidth / 2;
    const wx1 = sheetWidth / 2;
    const wy0 = -sheetHeight / 2;
    const wy1 = sheetHeight / 2;

    return {
      targetId: 'sleeve',
      title: 'Drawer Outer Sleeve Wrap',
      partCode: 'SLEEVE-01',
      sheetWidth,
      sheetHeight,
      bleed: params.bleed,
      turnIn,
      wrapOutline: [
        [wx0, wy0],
        [wx1, wy0],
        [wx1, wy1],
        [wx0, wy1],
      ],
      foldLines: [
        [x0, y0, x4, y0],
        [x0, y1, x4, y1],
        [x0, y0, x0, y1],
        [x1, y0, x1, y1],
        [x2, y0, x2, y1],
        [x3, y0, x3, y1],
        [x4, y0, x4, y1],
      ],
      panels: [
        {
          id: 'top',
          label: 'Sleeve Top',
          role: 'top',
          x: x0,
          y: y0,
          w: pTop,
          h: sleeveLength,
          advertInset: 3,
          uprightRotation: 0,
        },
        {
          id: 'right',
          label: 'Right Wall',
          role: 'right',
          x: x1,
          y: y0,
          w: pSide,
          h: sleeveLength,
          advertInset: 3,
          uprightRotation: -90,
        },
        {
          id: 'bottom',
          label: 'Sleeve Base',
          role: 'bottom',
          x: x2,
          y: y0,
          w: pTop,
          h: sleeveLength,
          advertInset: 3,
          uprightRotation: 180,
        },
        {
          id: 'left',
          label: 'Left Wall',
          role: 'left',
          x: x3,
          y: y0,
          w: pSide,
          h: sleeveLength,
          advertInset: 3,
          uprightRotation: 90,
        },
      ],
      shadowZones: [
        {
          id: 'sleeve-turn-top',
          label: 'Turn-In Cuff (Inside Sleeve)',
          kind: 'turn-in',
          rect: { x: wx0, y: wy0, w: sheetWidth, h: turnIn },
        },
        {
          id: 'sleeve-turn-bot',
          label: 'Turn-In Cuff (Inside Sleeve)',
          kind: 'turn-in',
          rect: { x: wx0, y: y1, w: sheetWidth, h: turnIn },
        },
        {
          id: 'sleeve-turn-left',
          label: 'Wrap Overlap Margin',
          kind: 'glue',
          rect: { x: wx0, y: y0, w: turnIn, h: sleeveLength },
        },
        {
          id: 'sleeve-turn-right',
          label: 'Wrap Overlap Margin',
          kind: 'glue',
          rect: { x: x4, y: y0, w: turnIn, h: sleeveLength },
        },
      ],
    };
  }

  // Inner Tray for Magnetic or Drawer
  return buildTrayWrapLayout(
    'base',
    params.style === 'magnetic' ? 'Magnetic Inner Tray Wrap' : 'Drawer Inner Tray Wrap',
    params.style === 'magnetic' ? 'TRAY-01' : 'DRAWER-01',
    params.length,
    params.width,
    params.height,
    params,
    false
  );
}

/**
 * Generates sample packaging brand artwork for the selected wrap template
 * so users can test UV mapping across panels immediately.
 */
export function buildSampleWrapDesign(
  params: BoxParams,
  layout: WrapTemplateLayout
): WrapSurfaceDesign {
  const isCartonFrontHero =
    params.style === 'rte' ||
    params.style === 'ste' ||
    params.style === 'crashlock' ||
    params.style === 'rsc' ||
    params.style === 'bag';
  const heroPanel =
    (isCartonFrontHero
      ? layout.panels.find((p) => p.role === 'front')
      : layout.panels.find((p) => p.role === 'top')) ??
    layout.panels.find((p) => p.role === 'front') ??
    layout.panels[0];

  const frontPanel = layout.panels.find(
    (p) =>
      (params.style === 'rte' || params.style === 'ste' || params.style === 'crashlock' || params.style === 'rsc'
        ? p.role === 'top'
        : params.style === 'bag'
          ? p.role === 'back'
          : p.role === 'front') && p.id !== heroPanel?.id
  );
  const spinePanel = layout.panels.find((p) => p.role === 'spine');

  const elements: WrapElement[] = [];

  if (heroPanel) {
    const cx = heroPanel.x + heroPanel.w / 2;
    const cy = heroPanel.y + heroPanel.h / 2;
    const minSpan = Math.min(heroPanel.w, heroPanel.h);

    elements.push({
      id: `el-${Date.now()}-border`,
      kind: 'rect',
      x: cx,
      y: cy,
      width: Math.max(12, heroPanel.w - 14),
      height: Math.max(12, heroPanel.h - 14),
      rotation: 0,
      opacity: 0.9,
      color: '#D4AF37',
      borderRadius: 0,
      label: 'Gold Foil Trim Band',
    });

    elements.push({
      id: `el-${Date.now()}-card`,
      kind: 'rect',
      x: cx,
      y: cy,
      width: Math.max(10, heroPanel.w - 16),
      height: Math.max(10, heroPanel.h - 16),
      rotation: 0,
      opacity: 1,
      color: '#0F172A',
      borderRadius: 0,
      label: 'Inner Matte Field',
    });

    elements.push({
      id: `el-${Date.now()}-brand`,
      kind: 'text',
      x: cx,
      y: cy - minSpan * 0.08,
      width: heroPanel.w * 0.8,
      height: 16,
      rotation: heroPanel.uprightRotation,
      opacity: 1,
      color: '#F8FAFC',
      text: params.partName.split(' ')[0]?.toUpperCase() || 'ATELIER',
      fontSize: Math.max(6, Math.min(18, minSpan * 0.14)),
      fontFamily: 'Georgia, serif',
      fontWeight: '700',
      letterSpacing: 1.6,
      label: 'Brand Wordmark',
    });

    elements.push({
      id: `el-${Date.now()}-sub`,
      kind: 'text',
      x: cx,
      y: cy + minSpan * 0.14,
      width: heroPanel.w * 0.75,
      height: 10,
      rotation: heroPanel.uprightRotation,
      opacity: 0.85,
      color: '#D4AF37',
      text: `${Math.round(params.length)} × ${Math.round(params.width)} MM · EDITION`,
      fontSize: Math.max(3.5, Math.min(6, minSpan * 0.055)),
      fontFamily: 'JetBrains Mono, monospace',
      fontWeight: '600',
      letterSpacing: 0.8,
      label: 'Subtitle Copy',
    });
  }

  if (frontPanel) {
    const cx = frontPanel.x + frontPanel.w / 2;
    const cy = frontPanel.y + frontPanel.h / 2;
    elements.push({
      id: `el-${Date.now()}-front`,
      kind: 'text',
      x: cx,
      y: cy,
      width: frontPanel.w * 0.8,
      height: 10,
      rotation: frontPanel.uprightRotation,
      opacity: 0.9,
      color: '#D4AF37',
      text: params.partNumber || 'FC-RB-101',
      fontSize: Math.max(3.5, Math.min(8, frontPanel.h * 0.28)),
      fontFamily: 'JetBrains Mono, monospace',
      fontWeight: '600',
      letterSpacing: 1.2,
      label: 'Front Wall Stamp',
    });
  }

  if (spinePanel) {
    const cx = spinePanel.x + spinePanel.w / 2;
    const cy = spinePanel.y + spinePanel.h / 2;
    elements.push({
      id: `el-${Date.now()}-spine`,
      kind: 'text',
      x: cx,
      y: cy,
      width: spinePanel.w * 0.8,
      height: 10,
      rotation: spinePanel.uprightRotation,
      opacity: 0.95,
      color: '#F8FAFC',
      text: params.partName.toUpperCase(),
      fontSize: Math.max(3.5, Math.min(7, spinePanel.h * 0.35)),
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      fontWeight: '600',
      letterSpacing: 1.0,
      label: 'Spine Title',
    });
  }

  return {
    paperColor: '#0F172A',
    paperFinish: 'matte',
    elements,
  };
}
