import {
  BoxParams,
  BoxStyle,
  WrapDesignMap,
  WrapElement,
  WrapSurfaceDesign,
  WrapTargetId,
} from '../types/dieline';
import { getAdjustedImageCanvas, hasActiveImageAdjustments } from './imageAdjustments';
import { computeContentBlockGeometry } from './wrapBlockGeometry';
import { fillCurrentPathWithSpec, resolveFillSpec } from './wrapFillEngine';
import {
  computeBagMetrics,
  computeDrawerMetrics,
  computeGableMetrics,
  computePanelWindowCutout,
  computeReftMetrics,
  computeRteMetrics,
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
  if (style === 'reft') {
    return [{ id: 'carton', label: 'Roll-End Print Sheet', partCode: 'REFT-01' }];
  }
  if (style === 'gable') {
    return [{ id: 'carton', label: 'Gable Box Print Sheet', partCode: 'GABLE-01' }];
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
    const cherryShR = Math.min(
      3.5,
      m.cherryLockW * 0.22,
      Math.max(2.0, (yCherryTop - m.yFrontFlapEnd) * 0.22)
    );

    const tuckOutline: Array<[number, number]> = [];
    if (isCherry) {
      tuckOutline.push([m.xBaseLeft, m.yLidEnd], [flapL, m.yLidEnd], [flapL, yCherryTop]);
      tuckOutline.push([flapL - m.cherryLockW + cherryShR, yCherryTop]);
      for (let i = 1; i <= 4; i++) {
        const ang = Math.PI / 2 + (Math.PI / 2) * (i / 4);
        tuckOutline.push([
          flapL - m.cherryLockW + cherryShR + cherryShR * Math.cos(ang),
          yCherryTop - cherryShR + cherryShR * Math.sin(ang),
        ]);
      }
      const cherryArcH = Math.max(2, yCherryTop - cherryShR - m.yFrontFlapEnd);
      for (let i = 1; i <= 10; i++) {
        const t = (Math.PI / 2) * (i / 10);
        tuckOutline.push([
          flapL - m.cherryLockW * Math.cos(t),
          yCherryTop - cherryShR - cherryArcH * Math.sin(t),
        ]);
      }
      for (let i = 1; i <= 10; i++) {
        const t = (Math.PI / 2) * (1 - i / 10);
        tuckOutline.push([
          flapR + m.cherryLockW * Math.cos(t),
          yCherryTop - cherryShR - cherryArcH * Math.sin(t),
        ]);
      }
      for (let i = 1; i <= 4; i++) {
        const ang = (Math.PI / 2) * (i / 4);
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

  if (params.style === 'gable') {
    const m = computeGableMetrics(params);
    const hornBaseY = m.yRidgeTop - m.hornShoulderH;
    const topLoop = (panelL: number, panelR: number): Array<[number, number]> => {
      const ridgeL = panelL + m.roofTaper;
      const ridgeR = panelR - m.roofTaper;
      return [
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
  const heroPanel =
    (params.style === 'rte' || params.style === 'bag'
      ? layout.panels.find((p) => p.role === 'front')
      : layout.panels.find((p) => p.role === 'top')) ??
    layout.panels.find((p) => p.role === 'front') ??
    layout.panels[0];

  const frontPanel = layout.panels.find(
    (p) =>
      (params.style === 'rte'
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

/**
 * Renders the WrapSurfaceDesign UV map to an offscreen/target HTML5 Canvas
 * where (0, 0) top-left -> (-sheetWidth/2, -sheetHeight/2) and
 * (canvas.width, canvas.height) bottom-right -> (+sheetWidth/2, +sheetHeight/2).
 */
export function renderWrapTextureToCanvas(
  canvas: HTMLCanvasElement,
  layout: WrapTemplateLayout,
  design: WrapSurfaceDesign,
  imageMap: Map<string, HTMLImageElement>,
  maxResolution = 2048
): void {
  const aspect = layout.sheetWidth / Math.max(1, layout.sheetHeight);
  let pxW: number;
  let pxH: number;
  if (aspect >= 1) {
    pxW = maxResolution;
    pxH = Math.max(64, Math.round(maxResolution / aspect));
  } else {
    pxH = maxResolution;
    pxW = Math.max(64, Math.round(maxResolution * aspect));
  }

  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const pxPerMm = pxW / layout.sheetWidth;

  // Base wrap paper fill (supports solid, normal gradient, and progressive Bezier spline)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, pxW, pxH);
  fillCurrentPathWithSpec(ctx, design.paperFill, design.paperColor || '#F8FAFC', 0, 0, pxW, pxH);

  // Subtle physical paper finish texture
  if (design.paperFinish === 'kraft') {
    const fleckCount = Math.min(2600, Math.round((layout.sheetWidth * layout.sheetHeight) / 35));
    for (let i = 0; i < fleckCount; i++) {
      const rx = (((i * 7919 + 104729) % 99991) / 99991) * pxW;
      const ry = (((i * 15485863 + 224737) % 99989) / 99989) * pxH;
      const dark = i % 3 !== 0;
      const alpha = dark ? 0.028 : 0.022;
      ctx.fillStyle = dark ? `rgba(74, 48, 22, ${alpha})` : `rgba(218, 194, 158, ${alpha})`;
      const lenPx = Math.max(1, pxPerMm * (0.25 + (i % 5) * 0.14));
      const thickPx = Math.max(0.75, pxPerMm * 0.14);
      if (i % 4 === 0) {
        ctx.fillRect(rx, ry, thickPx, lenPx);
      } else {
        ctx.fillRect(rx, ry, lenPx, thickPx);
      }
    }
  } else if (design.paperFinish === 'linen') {
    const pitch = Math.max(3, pxPerMm * 0.52);
    const dashLen = pitch * 0.72;
    ctx.lineWidth = Math.max(0.75, pitch * 0.28);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
    ctx.beginPath();
    for (let row = 0, y = 0; y < pxH; y += pitch, row++) {
      const shift = (row % 2) * pitch;
      for (let x = shift; x < pxW; x += pitch * 2) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + dashLen, y);
      }
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.026)';
    ctx.beginPath();
    for (let col = 0, x = 0; x < pxW; x += pitch, col++) {
      const shift = (col % 2) * pitch;
      for (let y = shift; y < pxH; y += pitch * 2) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dashLen);
      }
    }
    ctx.stroke();
  }

  // Transform to centered mm coordinates
  ctx.translate(pxW / 2, pxH / 2);
  ctx.scale(pxPerMm, pxPerMm);

  const applyTextTransform = (str: string, mode?: WrapElement['textTransform']) => {
    if (mode === 'uppercase') return str.toUpperCase();
    if (mode === 'lowercase') return str.toLowerCase();
    if (mode === 'capitalize') {
      return str.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
    return str;
  };

  for (const el of design.elements) {
    if (el.hidden) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    ctx.translate(el.x, el.y);
    ctx.rotate(((el.rotation || 0) * Math.PI) / 180);

    if (el.kind === 'rect') {
      const hw = el.width / 2;
      const hh = el.height / 2;
      const r = el.borderRadius ?? 0;
      const traceRectPath = () => {
        ctx.beginPath();
        if (r > 0) {
          const rr = Math.min(r, hw, hh);
          ctx.moveTo(-hw + rr, -hh);
          ctx.lineTo(hw - rr, -hh);
          ctx.quadraticCurveTo(hw, -hh, hw, -hh + rr);
          ctx.lineTo(hw, hh - rr);
          ctx.quadraticCurveTo(hw, hh, hw - rr, hh);
          ctx.lineTo(-hw + rr, hh);
          ctx.quadraticCurveTo(-hw, hh, -hw, hh - rr);
          ctx.lineTo(-hw, -hh + rr);
          ctx.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
          ctx.closePath();
        } else {
          ctx.rect(-hw, -hh, el.width, el.height);
        }
      };

      if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
        traceRectPath();
        fillCurrentPathWithSpec(
          ctx,
          el.fill,
          el.color,
          -hw,
          -hh,
          el.width,
          el.height
        );
        ctx.restore();
      }
      if (el.strokeWidth && el.strokeWidth > 0 && el.strokeColor) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.strokeOpacity ?? 1));
        traceRectPath();
        ctx.strokeStyle = el.strokeColor;
        ctx.lineWidth = el.strokeWidth;
        ctx.stroke();
        ctx.restore();
      }
      if (el.contentBlock) {
        const blockGeo = computeContentBlockGeometry(el);
        if (blockGeo) {
          ctx.save();
          ctx.globalAlpha = 1;
          for (const ln of blockGeo.lines) {
            ctx.save();
            ctx.globalAlpha = ln.opacity;
            ctx.strokeStyle = blockGeo.textColor;
            ctx.lineWidth = ln.strokeWidth;
            ctx.beginPath();
            ctx.moveTo(ln.x1, ln.y1);
            ctx.lineTo(ln.x2, ln.y2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.scale(1 / pxPerMm, 1 / pxPerMm);
          for (const t of blockGeo.texts) {
            ctx.save();
            ctx.globalAlpha = t.opacity ?? 1;
            ctx.fillStyle = blockGeo.textColor;
            ctx.font = `${t.fontWeight} ${Math.max(3, t.fontSize * pxPerMm).toFixed(2)}px ${t.fontFamily}`;
            ctx.textAlign = t.align;
            ctx.textBaseline = 'middle';
            ctx.fillText(t.text, t.x * pxPerMm, t.y * pxPerMm);
            ctx.restore();
          }
          ctx.restore();
        }
      }
    } else if (el.kind === 'ellipse') {
      const rx = Math.max(0.5, el.width / 2);
      const ry = Math.max(0.5, el.height / 2);
      if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        fillCurrentPathWithSpec(
          ctx,
          el.fill,
          el.color,
          -rx,
          -ry,
          rx * 2,
          ry * 2
        );
        ctx.restore();
      }
      if (el.strokeWidth && el.strokeWidth > 0 && el.strokeColor) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, el.strokeOpacity ?? 1));
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = el.strokeColor;
        ctx.lineWidth = el.strokeWidth;
        ctx.stroke();
        ctx.restore();
      }
    } else if (el.kind === 'line') {
      ctx.strokeStyle = el.color || '#0F172A';
      ctx.lineWidth = Math.max(0.25, el.height || el.strokeWidth || 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-el.width / 2, 0);
      ctx.lineTo(el.width / 2, 0);
      ctx.stroke();
    } else if (el.kind === 'image' && el.imageDataUrl) {
      const img = imageMap.get(el.imageDataUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const source = hasActiveImageAdjustments(el.imageAdjustments)
          ? getAdjustedImageCanvas(img, el.imageAdjustments) ?? img
          : img;
        ctx.drawImage(source, -el.width / 2, -el.height / 2, el.width, el.height);
      }
    } else if (el.kind === 'text' && el.text) {
      ctx.scale(1 / pxPerMm, 1 / pxPerMm);
      const fontSizeMm = Math.max(1.5, el.fontSize ?? 10);
      const fontSizePx = Math.max(4, fontSizeMm * pxPerMm);
      const weight = el.fontWeight ?? '600';
      const family = el.fontFamily ?? 'Plus Jakarta Sans, sans-serif';
      const align = el.textAlign ?? 'center';
      const lh = fontSizePx * (el.lineHeight ?? 1.2);
      const transformed = applyTextTransform(el.text, el.textTransform);
      const lines = transformed.split('\n');
      const totalH = (lines.length - 1) * lh;
      const anchorX =
        align === 'left'
          ? -(el.width / 2) * pxPerMm
          : align === 'right'
            ? (el.width / 2) * pxPerMm
            : 0;
      ctx.fillStyle = el.color;
      ctx.font = `${weight} ${fontSizePx.toFixed(2)}px ${family}`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';

      const spacingPx = (el.letterSpacing ?? 0) * pxPerMm;
      lines.forEach((lineStr, li) => {
        const yOff = -totalH / 2 + li * lh;
        if (Math.abs(spacingPx) > 0.25) {
          const chars = Array.from(lineStr);
          const widths = chars.map((c) => ctx.measureText(c).width);
          const totalW =
            widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
          let cursor =
            align === 'left' ? anchorX : align === 'right' ? anchorX - totalW : -totalW / 2;
          ctx.textAlign = 'center';
          for (let i = 0; i < chars.length; i++) {
            ctx.fillText(chars[i], cursor + widths[i] / 2, yOff);
            cursor += widths[i] + spacingPx;
          }
          ctx.textAlign = align;
        } else {
          ctx.fillText(lineStr, anchorX, yOff);
        }
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

const imageSilhouetteMaskCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getAlphaSilhouetteCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth <= 0) return null;
  const cached = imageSilhouetteMaskCache.get(img);
  if (cached) return cached;

  const maxSpan = 1024;
  const scale = Math.min(1, maxSpan / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const mctx = mask.getContext('2d');
  if (!mctx) return null;

  mctx.drawImage(img, 0, 0, w, h);
  mctx.globalCompositeOperation = 'source-in';
  mctx.fillStyle = '#ffffff';
  mctx.fillRect(0, 0, w, h);
  mctx.globalCompositeOperation = 'source-over';
  imageSilhouetteMaskCache.set(img, mask);
  return mask;
}

/**
 * Renders a grayscale coverage mask of printed ink elements (images, logos, SVGs, text, bands)
 * on UV channel 0 so 3D PBR shaders give printed areas a plasticy low-roughness clearcoat
 * and subtle raised relief while leaving bare paper natural and fibrous.
 */
export function renderWrapPrintMaskToCanvas(
  canvas: HTMLCanvasElement,
  layout: WrapTemplateLayout,
  design: WrapSurfaceDesign,
  imageMap: Map<string, HTMLImageElement>,
  maxResolution = 1024
): void {
  const aspect = layout.sheetWidth / Math.max(1, layout.sheetHeight);
  let pxW: number;
  let pxH: number;
  if (aspect >= 1) {
    pxW = maxResolution;
    pxH = Math.max(64, Math.round(maxResolution / aspect));
  } else {
    pxH = maxResolution;
    pxW = Math.max(64, Math.round(maxResolution * aspect));
  }

  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, pxW, pxH);

  if (design.elements.length === 0) {
    ctx.restore();
    return;
  }

  const pxPerMm = pxW / layout.sheetWidth;
  ctx.translate(pxW / 2, pxH / 2);
  ctx.scale(pxPerMm, pxPerMm);

  for (const el of design.elements) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    ctx.translate(el.x, el.y);
    ctx.rotate(((el.rotation || 0) * Math.PI) / 180);

    if (el.hidden) {
      ctx.restore();
      continue;
    }
    if (el.kind === 'rect') {
      ctx.fillStyle = '#ffffff';
      const r = el.borderRadius ?? 0;
      if (r > 0) {
        const hw = el.width / 2;
        const hh = el.height / 2;
        const rr = Math.min(r, hw, hh);
        ctx.beginPath();
        ctx.moveTo(-hw + rr, -hh);
        ctx.lineTo(hw - rr, -hh);
        ctx.quadraticCurveTo(hw, -hh, hw, -hh + rr);
        ctx.lineTo(hw, hh - rr);
        ctx.quadraticCurveTo(hw, hh, hw - rr, hh);
        ctx.lineTo(-hw + rr, hh);
        ctx.quadraticCurveTo(-hw, hh, -hw, hh - rr);
        ctx.lineTo(-hw, -hh + rr);
        ctx.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
        ctx.closePath();
        ctx.fill();
      } else if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.fillRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
      if (el.strokeWidth && el.strokeWidth > 0 && el.strokeColor) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = el.strokeWidth;
        ctx.strokeRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
    } else if (el.kind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.5, el.width / 2), Math.max(0.5, el.height / 2), 0, 0, Math.PI * 2);
      if (el.fill || (el.color && el.color !== 'transparent')) {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      if (el.strokeWidth && el.strokeWidth > 0 && el.strokeColor) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = el.strokeWidth;
        ctx.stroke();
      }
    } else if (el.kind === 'line') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.25, el.height || el.strokeWidth || 0.6);
      ctx.beginPath();
      ctx.moveTo(-el.width / 2, 0);
      ctx.lineTo(el.width / 2, 0);
      ctx.stroke();
    } else if (el.kind === 'image' && el.imageDataUrl) {
      const img = imageMap.get(el.imageDataUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        const silhouette = getAlphaSilhouetteCanvas(img);
        if (silhouette) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(silhouette, -el.width / 2, -el.height / 2, el.width, el.height);
        }
      }
    } else if (el.kind === 'text' && el.text) {
      ctx.scale(1 / pxPerMm, 1 / pxPerMm);
      const fontSizeMm = Math.max(1.5, el.fontSize ?? 10);
      const fontSizePx = Math.max(4, fontSizeMm * pxPerMm);
      const weight = el.fontWeight ?? '600';
      const family = el.fontFamily ?? 'Plus Jakarta Sans, sans-serif';
      const lines = el.text.split('\n');
      const lh = fontSizePx * (el.lineHeight ?? 1.2);
      const totalH = (lines.length - 1) * lh;
      ctx.fillStyle = '#ffffff';
      ctx.font = `${weight} ${fontSizePx.toFixed(2)}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const spacingPx = (el.letterSpacing ?? 0) * pxPerMm;
      lines.forEach((lineStr, li) => {
        const yOff = -totalH / 2 + li * lh;
        if (Math.abs(spacingPx) > 0.25) {
          const chars = Array.from(lineStr);
          const widths = chars.map((c) => ctx.measureText(c).width);
          const totalW =
            widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
          let cursor = -totalW / 2;
          for (let i = 0; i < chars.length; i++) {
            ctx.fillText(chars[i], cursor + widths[i] / 2, yOff);
            cursor += widths[i] + spacingPx;
          }
        } else {
          ctx.fillText(lineStr, 0, yOff);
        }
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

export function hasCustomWrapDesign(
  design: WrapSurfaceDesign | undefined,
  defaultColor: string
): boolean {
  if (!design) return false;
  const resolvedFill = resolveFillSpec(design.paperFill, design.paperColor);
  return (
    design.elements.length > 0 ||
    resolvedFill.mode !== 'solid' ||
    design.paperColor.toLowerCase() !== defaultColor.toLowerCase() ||
    design.paperFinish !== 'matte'
  );
}

export interface WrapWindowCutoutGuide {
  shape: 'rect' | 'circle';
  cx: number;
  cy: number;
  w: number;
  h: number;
  r: number;
  cornerRadius: number;
}

/**
 * Returns the preview window cutout position and dimensions in sheet coordinates
 * (centered at 0,0) for Wrap Studio overlay visualization.
 */
export function getWrapWindowCutoutInSheet(
  params: BoxParams,
  targetId: WrapTargetId,
  layout: WrapTemplateLayout
): WrapWindowCutoutGuide | null {
  if (!params.windowEnabled) return null;

  const activePanel =
    params.style === 'bag'
      ? 'front'
      : params.windowPanel ?? getDefaultWindowPanel(params.style);

  let panelCx = 0;
  let panelCy = 0;
  let panelW = 0;
  let panelH = 0;
  let rotate90 = false;

  if (params.style === 'reft' || params.style === 'rte' || params.style === 'gable') {
    if (targetId !== 'carton') return null;
    if (params.style === 'gable') {
      const m = computeGableMetrics(params);
      if (activePanel === 'top') {
        panelCx = (m.x1 + m.x2) / 2;
        panelCy = (m.yRidgeTop + m.yEavesTop) / 2;
        panelW = m.ridgeW;
        panelH = m.gableSlant;
      } else {
        panelCx = (m.x1 + m.x2) / 2;
        panelCy = (m.yEavesTop + m.yBotCrease) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    } else if (params.style === 'reft') {
      const m = computeReftMetrics(params);
      if (activePanel === 'top') {
        panelCx = m.xBaseLeft + m.baseW / 2;
        panelCy = m.yLidEnd + m.lidDepth / 2;
        panelW = m.baseW;
        panelH = m.lidDepth;
      } else {
        panelCx = m.xBaseLeft + m.baseW / 2;
        panelCy = m.yBaseBot + m.wallH / 2;
        panelW = m.baseW;
        panelH = m.wallH;
      }
    } else {
      const m = computeRteMetrics(params);
      if (activePanel === 'top') {
        panelCx = (m.x4 + m.x5) / 2;
        panelCy = (m.yTopCover + m.y0) / 2;
        panelW = m.pMain;
        panelH = m.tuckCoverH;
      } else {
        panelCx = (m.x2 + m.x3) / 2;
        panelCy = (m.y0 + m.y1) / 2;
        panelW = m.pMain;
        panelH = m.bodyH;
      }
    }
  } else if (params.style === 'bag') {
    if (targetId !== 'bag') return null;
    const m = computeBagMetrics(params);
    const bodySpanH = m.bodyH - m.cuffH * 0.25;
    panelCx = (m.x1 + m.x2) / 2;
    panelCy = m.yTopCrease + m.cuffH * 0.25 + bodySpanH / 2;
    panelW = m.pFront;
    panelH = bodySpanH;
  } else if (params.style === 'telescoping' || params.style === 'shoulder') {
    if (targetId !== 'lid') return null;
    const p = layout.panels.find((item) => item.role === (activePanel === 'top' ? 'top' : 'front'));
    if (!p) return null;
    panelCx = p.x + p.w / 2;
    panelCy = p.y + p.h / 2;
    panelW = p.w;
    panelH = p.h;
  } else if (params.style === 'magnetic') {
    if (targetId !== 'case') return null;
    const p = layout.panels.find((item) => item.role === (activePanel === 'top' ? 'top' : 'spine'));
    if (!p) return null;
    panelCx = p.x + p.w / 2;
    panelCy = p.y + p.h / 2;
    panelW = p.w;
    panelH = p.h;
  } else if (params.style === 'drawer') {
    if (targetId !== 'sleeve') return null;
    const p = layout.panels.find((item) => item.role === (activePanel === 'top' ? 'top' : 'right'));
    if (!p) return null;
    panelCx = p.x + p.w / 2;
    panelCy = p.y + p.h / 2;
    panelW = p.w;
    panelH = p.h;
  }

  if (panelW <= 0 || panelH <= 0) return null;
  const cutout = computePanelWindowCutout(params, panelW, panelH);
  if (!cutout) return null;

  const cx = rotate90 ? panelCx + cutout.offsetY : panelCx + cutout.offsetX;
  const cy = rotate90 ? panelCy - cutout.offsetX : panelCy + cutout.offsetY;
  const w = rotate90 ? cutout.width : cutout.length;
  const h = rotate90 ? cutout.length : cutout.width;

  return {
    shape: cutout.shape,
    cx,
    cy,
    w,
    h,
    r: cutout.r,
    cornerRadius: cutout.cornerRadius,
  };
}

