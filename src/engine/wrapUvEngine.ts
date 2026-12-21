import {
  BoxParams,
  BoxStyle,
  WrapDesignMap,
  WrapElement,
  WrapSurfaceDesign,
  WrapTargetId,
} from '../types/dieline';
import { getAdjustedImageCanvas, hasActiveImageAdjustments } from './imageAdjustments';
import { computeBagMetrics, computeDrawerMetrics, computeRteMetrics } from './presets';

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

  // Base wrap paper fill
  ctx.save();
  ctx.fillStyle = design.paperColor || '#F8FAFC';
  ctx.fillRect(0, 0, pxW, pxH);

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

  for (const el of design.elements) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    ctx.translate(el.x, el.y);
    ctx.rotate(((el.rotation || 0) * Math.PI) / 180);

    if (el.kind === 'rect') {
      ctx.fillStyle = el.color;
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
      } else {
        ctx.fillRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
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
      // Render in true canvas pixel space so browsers perform full high-res glyph rasterization
      // instead of quantizing/hinting tiny millimeter font sizes (e.g. 3.5px–10px).
      ctx.scale(1 / pxPerMm, 1 / pxPerMm);
      const fontSizeMm = Math.max(1.5, el.fontSize ?? 10);
      const fontSizePx = Math.max(4, fontSizeMm * pxPerMm);
      const weight = el.fontWeight ?? '600';
      const family = el.fontFamily ?? 'Plus Jakarta Sans, sans-serif';
      ctx.fillStyle = el.color;
      ctx.font = `${weight} ${fontSizePx.toFixed(2)}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const spacingPx = (el.letterSpacing ?? 0) * pxPerMm;
      if (Math.abs(spacingPx) > 0.25) {
        const chars = Array.from(el.text);
        const widths = chars.map((c) => ctx.measureText(c).width);
        const totalW =
          widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
        let cursor = -totalW / 2;
        for (let i = 0; i < chars.length; i++) {
          ctx.fillText(chars[i], cursor + widths[i] / 2, 0);
          cursor += widths[i] + spacingPx;
        }
      } else {
        ctx.fillText(el.text, 0, 0);
      }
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
      } else {
        ctx.fillRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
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
      ctx.fillStyle = '#ffffff';
      ctx.font = `${weight} ${fontSizePx.toFixed(2)}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const spacingPx = (el.letterSpacing ?? 0) * pxPerMm;
      if (Math.abs(spacingPx) > 0.25) {
        const chars = Array.from(el.text);
        const widths = chars.map((c) => ctx.measureText(c).width);
        const totalW =
          widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
        let cursor = -totalW / 2;
        for (let i = 0; i < chars.length; i++) {
          ctx.fillText(chars[i], cursor + widths[i] / 2, 0);
          cursor += widths[i] + spacingPx;
        }
      } else {
        ctx.fillText(el.text, 0, 0);
      }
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
  return (
    design.elements.length > 0 ||
    design.paperColor.toLowerCase() !== defaultColor.toLowerCase() ||
    design.paperFinish !== 'matte'
  );
}
