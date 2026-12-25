import {
  BoxParams,
  CadDimension,
  CadEntity,
  CadLine,
  CadText,
  ComponentSummary,
  DielineGizmoAnchors,
  GeneratedDieline,
  LayerName,
  PartScope,
  WrapPlacement,
  WrapTargetId,
} from '../types/dieline';
import {
  computeBagMetrics,
  computeDrawerMetrics,
  computeGableMetrics,
  computePanelWindowCutout,
  computeReftMetrics,
  computeRteMetrics,
  formatDim,
  getDefaultWindowPanel,
} from './presets';

let activeGizmoCollector: DielineGizmoAnchors | null = null;

function addPreviewWindowEntity(
  entities: CadEntity[],
  layer: LayerName,
  params: BoxParams,
  panelCx: number,
  panelCy: number,
  panelW: number,
  panelH: number,
  rotate90 = false,
  showDimLabel = true
) {
  const cutout = computePanelWindowCutout(params, panelW, panelH);
  if (!cutout) return;

  const cx = rotate90 ? panelCx + cutout.offsetY : panelCx + cutout.offsetX;
  const cy = rotate90 ? panelCy - cutout.offsetX : panelCy + cutout.offsetY;
  const unit = params.unit;

  if (activeGizmoCollector && layer === 'CUT' && !rotate90) {
    const effMargin = Math.min(5, panelW * 0.18, panelH * 0.18);
    const maxLength = Math.max(6, panelW - effMargin * 2);
    const maxWidth = Math.max(6, panelH - effMargin * 2);
    const maxOffX = Math.max(0, (panelW - cutout.length) / 2 - effMargin);
    const maxOffY = Math.max(0, (panelH - cutout.width) / 2 - effMargin);
    activeGizmoCollector.window = {
      shape: cutout.shape,
      panelCx,
      panelCy,
      panelW,
      panelH,
      cx,
      cy,
      length: cutout.length,
      width: cutout.width,
      radius: cutout.r,
      maxLength,
      maxWidth,
      maxOffX,
      maxOffY,
      cornerRadius: cutout.cornerRadius,
    };
  }

  if (cutout.shape === 'circle') {
    entities.push({
      kind: 'circle',
      layer,
      cx,
      cy,
      r: cutout.r,
    });
    if (showDimLabel) {
      addText(
        entities,
        'DIMENSIONS',
        cx,
        cy + 1.2,
        `WIN Ø${formatDim(cutout.r * 2, unit, 1)} ${unit}`,
        Math.max(2.0, Math.min(3.2, cutout.r * 0.24)),
        'center',
        rotate90 ? 90 : 0
      );
    }
  } else {
    const w = rotate90 ? cutout.width : cutout.length;
    const h = rotate90 ? cutout.length : cutout.width;
    const hw = w / 2;
    const hh = h / 2;
    addFilletedPolyline(
      entities,
      layer,
      [
        [cx - hw, cy - hh],
        [cx + hw, cy - hh],
        [cx + hw, cy + hh],
        [cx - hw, cy + hh],
      ],
      [cutout.cornerRadius, cutout.cornerRadius, cutout.cornerRadius, cutout.cornerRadius],
      true
    );
    if (showDimLabel) {
      addText(
        entities,
        'DIMENSIONS',
        cx,
        cy + 1.2,
        `WIN ${formatDim(cutout.length, unit, 1)} × ${formatDim(cutout.width, unit, 1)} ${unit}`,
        Math.max(2.0, Math.min(3.2, Math.min(cutout.length, cutout.width) * 0.16)),
        'center',
        rotate90 ? 90 : 0
      );
    }
  }
}

function addLine(
  entities: CadEntity[],
  layer: LayerName,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  isWrapCrease = false
) {
  if (Math.hypot(x2 - x1, y2 - y1) < 1e-4) return;
  entities.push(
    isWrapCrease
      ? { kind: 'line', layer, x1, y1, x2, y2, isWrapCrease: true }
      : { kind: 'line', layer, x1, y1, x2, y2 }
  );
}

function addRect(
  entities: CadEntity[],
  layer: LayerName,
  x: number,
  y: number,
  w: number,
  h: number,
  isWrapCrease = false
) {
  addLine(entities, layer, x, y, x + w, y, isWrapCrease);
  addLine(entities, layer, x + w, y, x + w, y + h, isWrapCrease);
  addLine(entities, layer, x + w, y + h, x, y + h, isWrapCrease);
  addLine(entities, layer, x, y + h, x, y, isWrapCrease);
}

function addPolyline(entities: CadEntity[], layer: LayerName, pts: Array<[number, number]>, closed = false) {
  for (let i = 0; i < pts.length - 1; i++) {
    addLine(entities, layer, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  }
  if (closed && pts.length > 2) {
    addLine(entities, layer, pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]);
  }
}

/**
 * Draws an open or closed polyline with circular fillet arcs at corners.
 * `radii` provides the fillet radius for each vertex (0 = sharp corner).
 */
function addFilletedPolyline(
  entities: CadEntity[],
  layer: LayerName,
  pts: Array<[number, number]>,
  radii: number[],
  closed = false
) {
  const n = pts.length;
  if (n < 2) return;

  type CornerFillet = {
    t1: [number, number];
    t2: [number, number];
    arc?: { cx: number; cy: number; r: number; startAngle: number; endAngle: number };
  };

  const corners: CornerFillet[] = pts.map((p, i) => {
    const r = radii[i] ?? 0;
    if (r <= 0.05 || (!closed && (i === 0 || i === n - 1))) {
      return { t1: p, t2: p };
    }
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];

    const v1x = prev[0] - p[0];
    const v1y = prev[1] - p[1];
    const v2x = next[0] - p[0];
    const v2y = next[1] - p[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-4 || l2 < 1e-4) return { t1: p, t2: p };

    const u1x = v1x / l1;
    const u1y = v1y / l1;
    const u2x = v2x / l2;
    const u2y = v2y / l2;

    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
    const theta = Math.acos(dot);
    if (theta < 0.02 || theta > Math.PI - 0.02) {
      return { t1: p, t2: p };
    }

    const halfTan = Math.tan(theta / 2);
    const maxD = 0.45 * Math.min(l1, l2);
    const d = Math.min(maxD, r / halfTan);
    const rEff = d * halfTan;

    const t1: [number, number] = [p[0] + u1x * d, p[1] + u1y * d];
    const t2: [number, number] = [p[0] + u2x * d, p[1] + u2y * d];

    const bx = u1x + u2x;
    const by = u1y + u2y;
    const bLen = Math.hypot(bx, by) || 1;
    const distC = rEff / Math.sin(theta / 2);
    const cx = p[0] + (bx / bLen) * distC;
    const cy = p[1] + (by / bLen) * distC;

    const a1 = Math.atan2(t1[1] - cy, t1[0] - cx);
    let diff = Math.atan2(t2[1] - cy, t2[0] - cx) - a1;
    while (diff <= -Math.PI) diff += 2 * Math.PI;
    while (diff > Math.PI) diff -= 2 * Math.PI;

    return {
      t1,
      t2,
      arc: { cx, cy, r: rEff, startAngle: a1, endAngle: a1 + diff },
    };
  });

  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const cur = corners[i];
    const nxt = corners[(i + 1) % n];
    addLine(entities, layer, cur.t2[0], cur.t2[1], nxt.t1[0], nxt.t1[1]);
    if (nxt.arc && (closed || i + 1 < n - 1)) {
      entities.push({ kind: 'arc', layer, ...nxt.arc });
    }
  }
  if (closed && corners[0].arc) {
    entities.push({ kind: 'arc', layer, ...corners[0].arc });
  }
}

function addText(
  entities: CadEntity[],
  layer: LayerName,
  x: number,
  y: number,
  text: string,
  size: number,
  align: 'left' | 'center' | 'right' = 'left',
  rotation = 0
) {
  entities.push({ kind: 'text', layer, x, y, text, size, align, rotation });
}

function addDim(
  entities: CadEntity[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  offset: number,
  label: string
) {
  const dim: CadDimension = {
    kind: 'dimension',
    layer: 'DIMENSIONS',
    x1,
    y1,
    x2,
    y2,
    offset,
    label,
  };
  entities.push(dim);
}

export type GlueFlapOrientation = 'east-west' | 'north-south';

export interface TrayGeometryOptions {
  originX: number;
  originY: number;
  innerL: number;
  innerW: number;
  innerH: number;
  params: BoxParams;
  partCode: string;
  partTitle: string;
  flapOrientation?: GlueFlapOrientation;
  thumbNotch?: boolean;
  magnetPockets?: boolean;
  wrapTarget?: WrapTargetId;
}

/**
 * Generates a thickness-compensated Rigid Board Tray (Base, Lid, Neck, or Drawer)
 * plus optional Overwrap Paper Sheet positioned directly below the greyboard blank.
 */
function buildRigidTray(opts: TrayGeometryOptions): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement?: WrapPlacement;
} {
  const {
    originX,
    originY,
    innerL,
    innerW,
    innerH,
    params,
    partCode,
    partTitle,
    flapOrientation = 'east-west',
    thumbNotch,
    magnetPockets,
  } = opts;
  const entities: CadEntity[] = [];
  const T = params.boardThickness;
  const unit = params.unit;
  const isVGroove = params.creaseMethod === 'v-groove';
  const isEW = flapOrientation === 'east-west';

  // Automatic thickness compensation math
  const vGrooveDepth = Math.max(0.2, T - params.vGrooveWeb);
  const halfAngleRad = ((params.vGrooveAngle / 2) * Math.PI) / 180;
  const vGrooveKerf = isVGroove ? 2 * vGrooveDepth * Math.tan(halfAngleRad) : 0;

  // For Double-Crease: 90 deg neutral-axis bend allowance & double score spacing
  const bendAllowance = (Math.PI / 2) * params.kFactor * T;
  const doubleCreaseGap = T;

  // Outer tray dimensions
  const outerL = innerL + 2 * T;
  const outerW = innerW + 2 * T;
  const wallH = innerH + T;

  // Panel pitch from center
  const floorSpanX = isVGroove ? outerL : innerL + bendAllowance;
  const floorSpanY = isVGroove ? outerW : innerW + bendAllowance;
  const creaseStep = isVGroove ? 0 : doubleCreaseGap;
  const wallExtend = isVGroove ? wallH : innerH + T - bendAllowance * 0.5;

  const cx = originX + wallExtend + creaseStep + floorSpanX / 2;
  const cy = originY + wallExtend + creaseStep + floorSpanY / 2;

  const fx0 = cx - floorSpanX / 2;
  const fx1 = cx + floorSpanX / 2;
  const fy0 = cy - floorSpanY / 2;
  const fy1 = cy + floorSpanY / 2;

  const ox0 = fx0 - creaseStep;
  const ox1 = fx1 + creaseStep;
  const oy0 = fy0 - creaseStep;
  const oy1 = fy1 + creaseStep;

  const bx0 = ox0 - wallExtend;
  const bx1 = ox1 + wallExtend;
  const by0 = oy0 - wallExtend;
  const by1 = oy1 + wallExtend;

  const flatBlankWidth = bx1 - bx0;
  const flatBlankHeight = by1 - by0;

  // Clamp glue flap extent so opposite flaps never collide and stay clear of inner corner thickness
  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const receivingSpan = isEW ? innerL : innerW;
  const tabLen = hasGlueFlaps
    ? Math.max(4, Math.min(params.glueFlapLength, (receivingSpan - 2 * T - 2) * 0.45))
    : 0;
  const tabSetback = T; // Thickness setback so folded glue flap clears bottom/corner thickness T
  const taper = hasGlueFlaps ? Math.min(4, wallExtend * 0.15, tabLen * 0.3) : 0;
  const tabTipR = hasGlueFlaps ? Math.min(4.0, Math.max(1.5, tabLen * 0.35)) : 0;
  const wallCornerR = Math.min(3.5, Math.max(1.5, wallExtend * 0.12));
  const notchR = thumbNotch ? Math.min(params.thumbNotchRadius, outerL * 0.25, wallExtend * 0.65) : 0;

  // 1. CUT PERIMETER & CREASES
  if (isVGroove) {
    const halfK = vGrooveKerf / 2;

    if (isEW) {
      // North Wall (plain, full outerL span)
      addPolyline(entities, 'CUT', [
        [fx0, fy0],
        [fx0, by0],
        [fx1, by0],
        [fx1, fy0],
      ]);

      // South Wall (plain, full outerL span, optional thumb notch)
      if (thumbNotch && notchR > 1) {
        addPolyline(entities, 'CUT', [
          [fx1, fy1],
          [fx1, by1],
          [cx + notchR, by1],
        ]);
        entities.push({
          kind: 'arc',
          layer: 'CUT',
          cx,
          cy: by1,
          r: notchR,
          startAngle: Math.PI,
          endAngle: 2 * Math.PI,
        });
        addPolyline(entities, 'CUT', [
          [cx - notchR, by1],
          [fx0, by1],
          [fx0, fy1],
        ]);
      } else {
        addPolyline(entities, 'CUT', [
          [fx1, fy1],
          [fx1, by1],
          [fx0, by1],
          [fx0, fy1],
        ]);
      }

      // West Wall (shortened by T at N/S corners so adjacent walls never collide)
      if (hasGlueFlaps) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx0, fy0],
            [fx0, fy0 + tabSetback],
            [fx0 - tabSetback, fy0 + tabSetback],
            [fx0 - tabSetback, fy0 + tabSetback - tabLen],
            [bx0 + taper, fy0 + tabSetback - tabLen],
            [bx0, fy0 + tabSetback],
            [bx0, fy1 - tabSetback],
            [bx0 + taper, fy1 - tabSetback + tabLen],
            [fx0 - tabSetback, fy1 - tabSetback + tabLen],
            [fx0 - tabSetback, fy1 - tabSetback],
            [fx0, fy1 - tabSetback],
            [fx0, fy1],
          ],
          [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
          false
        );

        // East Wall (shortened by T at N/S corners) + Rounded Corner Glue Flaps
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx1, fy0],
            [fx1, fy0 + tabSetback],
            [fx1 + tabSetback, fy0 + tabSetback],
            [fx1 + tabSetback, fy0 + tabSetback - tabLen],
            [bx1 - taper, fy0 + tabSetback - tabLen],
            [bx1, fy0 + tabSetback],
            [bx1, fy1 - tabSetback],
            [bx1 - taper, fy1 - tabSetback + tabLen],
            [fx1 + tabSetback, fy1 - tabSetback + tabLen],
            [fx1 + tabSetback, fy1 - tabSetback],
            [fx1, fy1 - tabSetback],
            [fx1, fy1],
          ],
          [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
          false
        );
      } else {
        addPolyline(entities, 'CUT', [
          [fx0, fy0],
          [fx0, fy0 + tabSetback],
          [bx0, fy0 + tabSetback],
          [bx0, fy1 - tabSetback],
          [fx0, fy1 - tabSetback],
          [fx0, fy1],
        ]);
        addPolyline(entities, 'CUT', [
          [fx1, fy0],
          [fx1, fy0 + tabSetback],
          [bx1, fy0 + tabSetback],
          [bx1, fy1 - tabSetback],
          [fx1, fy1 - tabSetback],
          [fx1, fy1],
        ]);
      }

      // V-GROOVE Centerlines & Kerf Shoulders (West & East wall hinges shortened by T at corners)
      addLine(entities, 'CREASE', fx0, fy0, fx1, fy0);
      addLine(entities, 'V_GROOVE', fx0, fy0 - halfK, fx1, fy0 - halfK);
      addLine(entities, 'V_GROOVE', fx0, fy0 + halfK, fx1, fy0 + halfK);

      addLine(entities, 'CREASE', fx0, fy1, fx1, fy1);
      addLine(entities, 'V_GROOVE', fx0, fy1 - halfK, fx1, fy1 - halfK);
      addLine(entities, 'V_GROOVE', fx0, fy1 + halfK, fx1, fy1 + halfK);

      addLine(entities, 'CREASE', fx0, fy0 + tabSetback, fx0, fy1 - tabSetback);
      addLine(entities, 'V_GROOVE', fx0 - halfK, fy0 + tabSetback, fx0 - halfK, fy1 - tabSetback);
      addLine(entities, 'V_GROOVE', fx0 + halfK, fy0 + tabSetback, fx0 + halfK, fy1 - tabSetback);

      addLine(entities, 'CREASE', fx1, fy0 + tabSetback, fx1, fy1 - tabSetback);
      addLine(entities, 'V_GROOVE', fx1 - halfK, fy0 + tabSetback, fx1 - halfK, fy1 - tabSetback);
      addLine(entities, 'V_GROOVE', fx1 + halfK, fy0 + tabSetback, fx1 + halfK, fy1 - tabSetback);

      // Horizontal Glue Flap Scores
      if (hasGlueFlaps) {
        const flapScores: Array<[number, number, number]> = [
          [bx0, fx0 - tabSetback, fy0 + tabSetback],
          [bx0, fx0 - tabSetback, fy1 - tabSetback],
          [fx1 + tabSetback, bx1, fy0 + tabSetback],
          [fx1 + tabSetback, bx1, fy1 - tabSetback],
        ];
        for (const [sx0, sx1, sy] of flapScores) {
          addLine(entities, 'CREASE', sx0, sy, sx1, sy);
          addLine(entities, 'V_GROOVE', sx0, sy - halfK, sx1, sy - halfK);
          addLine(entities, 'V_GROOVE', sx0, sy + halfK, sx1, sy + halfK);
        }
      }
    } else {
      // North-South Glue Flaps (Lid: West/East walls full outerW; North/South walls shortened by T at E/W corners)
      // West Wall (plain, full outerW span)
      addPolyline(entities, 'CUT', [
        [fx0, fy0],
        [bx0, fy0],
        [bx0, fy1],
        [fx0, fy1],
      ]);

      // East Wall (plain, full outerW span)
      addPolyline(entities, 'CUT', [
        [fx1, fy0],
        [bx1, fy0],
        [bx1, fy1],
        [fx1, fy1],
      ]);

      // North Wall (shortened by T at W/E corners)
      if (hasGlueFlaps) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx0, fy0],
            [fx0 + tabSetback, fy0],
            [fx0 + tabSetback, fy0 - tabSetback],
            [fx0 + tabSetback - tabLen, fy0 - tabSetback],
            [fx0 + tabSetback - tabLen, by0 + taper],
            [fx0 + tabSetback, by0],
            [fx1 - tabSetback, by0],
            [fx1 - tabSetback + tabLen, by0 + taper],
            [fx1 - tabSetback + tabLen, fy0 - tabSetback],
            [fx1 - tabSetback, fy0 - tabSetback],
            [fx1 - tabSetback, fy0],
            [fx1, fy0],
          ],
          [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
          false
        );
      } else {
        addPolyline(entities, 'CUT', [
          [fx0, fy0],
          [fx0 + tabSetback, fy0],
          [fx0 + tabSetback, by0],
          [fx1 - tabSetback, by0],
          [fx1 - tabSetback, fy0],
          [fx1, fy0],
        ]);
      }

      // South Wall (shortened by T at W/E corners)
      if (thumbNotch && notchR > 1) {
        if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            'CUT',
            [
              [fx1, fy1],
              [fx1 - tabSetback, fy1],
              [fx1 - tabSetback, fy1 + tabSetback],
              [fx1 - tabSetback + tabLen, fy1 + tabSetback],
              [fx1 - tabSetback + tabLen, by1 - taper],
              [fx1 - tabSetback, by1],
              [cx + notchR, by1],
            ],
            [0, 0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
          entities.push({
            kind: 'arc',
            layer: 'CUT',
            cx,
            cy: by1,
            r: notchR,
            startAngle: Math.PI,
            endAngle: 2 * Math.PI,
          });
          addFilletedPolyline(
            entities,
            'CUT',
            [
              [cx - notchR, by1],
              [fx0 + tabSetback, by1],
              [fx0 + tabSetback - tabLen, by1 - taper],
              [fx0 + tabSetback - tabLen, fy1 + tabSetback],
              [fx0 + tabSetback, fy1 + tabSetback],
              [fx0 + tabSetback, fy1],
              [fx0, fy1],
            ],
            [0, 0, tabTipR, tabTipR, 0, 0, 0],
            false
          );
        } else {
          addPolyline(entities, 'CUT', [
            [fx1, fy1],
            [fx1 - tabSetback, fy1],
            [fx1 - tabSetback, by1],
            [cx + notchR, by1],
          ]);
          entities.push({
            kind: 'arc',
            layer: 'CUT',
            cx,
            cy: by1,
            r: notchR,
            startAngle: Math.PI,
            endAngle: 2 * Math.PI,
          });
          addPolyline(entities, 'CUT', [
            [cx - notchR, by1],
            [fx0 + tabSetback, by1],
            [fx0 + tabSetback, fy1],
            [fx0, fy1],
          ]);
        }
      } else if (hasGlueFlaps) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx1, fy1],
            [fx1 - tabSetback, fy1],
            [fx1 - tabSetback, fy1 + tabSetback],
            [fx1 - tabSetback + tabLen, fy1 + tabSetback],
            [fx1 - tabSetback + tabLen, by1 - taper],
            [fx1 - tabSetback, by1],
            [fx0 + tabSetback, by1],
            [fx0 + tabSetback - tabLen, by1 - taper],
            [fx0 + tabSetback - tabLen, fy1 + tabSetback],
            [fx0 + tabSetback, fy1 + tabSetback],
            [fx0 + tabSetback, fy1],
            [fx0, fy1],
          ],
          [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
          false
        );
      } else {
        addPolyline(entities, 'CUT', [
          [fx1, fy1],
          [fx1 - tabSetback, fy1],
          [fx1 - tabSetback, by1],
          [fx0 + tabSetback, by1],
          [fx0 + tabSetback, fy1],
          [fx0, fy1],
        ]);
      }

      // V-GROOVE Centerlines & Kerf Shoulders (North & South wall hinges shortened by T at corners)
      addLine(entities, 'CREASE', fx0 + tabSetback, fy0, fx1 - tabSetback, fy0);
      addLine(entities, 'V_GROOVE', fx0 + tabSetback, fy0 - halfK, fx1 - tabSetback, fy0 - halfK);
      addLine(entities, 'V_GROOVE', fx0 + tabSetback, fy0 + halfK, fx1 - tabSetback, fy0 + halfK);

      addLine(entities, 'CREASE', fx0 + tabSetback, fy1, fx1 - tabSetback, fy1);
      addLine(entities, 'V_GROOVE', fx0 + tabSetback, fy1 - halfK, fx1 - tabSetback, fy1 - halfK);
      addLine(entities, 'V_GROOVE', fx0 + tabSetback, fy1 + halfK, fx1 - tabSetback, fy1 + halfK);

      addLine(entities, 'CREASE', fx0, fy0, fx0, fy1);
      addLine(entities, 'V_GROOVE', fx0 - halfK, fy0, fx0 - halfK, fy1);
      addLine(entities, 'V_GROOVE', fx0 + halfK, fy0, fx0 + halfK, fy1);

      addLine(entities, 'CREASE', fx1, fy0, fx1, fy1);
      addLine(entities, 'V_GROOVE', fx1 - halfK, fy0, fx1 - halfK, fy1);
      addLine(entities, 'V_GROOVE', fx1 + halfK, fy0, fx1 + halfK, fy1);

      // Vertical Glue Flap Scores
      if (hasGlueFlaps) {
        const vFlapScores: Array<[number, number, number]> = [
          [fx0 + tabSetback, by0, fy0 - tabSetback],
          [fx1 - tabSetback, by0, fy0 - tabSetback],
          [fx0 + tabSetback, fy1 + tabSetback, by1],
          [fx1 - tabSetback, fy1 + tabSetback, by1],
        ];
        for (const [sx, sy0, sy1] of vFlapScores) {
          addLine(entities, 'CREASE', sx, sy0, sx, sy1);
          addLine(entities, 'V_GROOVE', sx - halfK, sy0, sx - halfK, sy1);
          addLine(entities, 'V_GROOVE', sx + halfK, sy0, sx + halfK, sy1);
        }
      }
    }
  } else {
    // Double-Crease Die-Cut Board with rounded outer wall corners, T corner relief, and rounded corner glue flaps
    if (isEW) {
      // North Wall (full ox0..ox1, rounded outer corners)
      addFilletedPolyline(
        entities,
        'CUT',
        [
          [ox0, fy0],
          [ox0, by0],
          [ox1, by0],
          [ox1, fy0],
        ],
        [0, wallCornerR, wallCornerR, 0],
        false
      );

      // South Wall (full ox0..ox1, rounded outer corners, optional thumb notch)
      if (thumbNotch && notchR > 1) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [ox1, fy1],
            [ox1, by1],
            [cx + notchR, by1],
          ],
          [0, wallCornerR, 0],
          false
        );
        entities.push({
          kind: 'arc',
          layer: 'CUT',
          cx,
          cy: by1,
          r: notchR,
          startAngle: Math.PI,
          endAngle: 2 * Math.PI,
        });
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [cx - notchR, by1],
            [ox0, by1],
            [ox0, fy1],
          ],
          [0, wallCornerR, 0],
          false
        );
      } else {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [ox1, fy1],
            [ox1, by1],
            [ox0, by1],
            [ox0, fy1],
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
      }

      // West Wall (shortened to fy0..fy1)
      if (hasGlueFlaps) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [ox0, fy0],
            [ox0 - tabSetback, fy0],
            [ox0 - tabSetback, fy0 - tabLen],
            [bx0 + taper, fy0 - tabLen],
            [bx0, fy0],
            [bx0, fy1],
            [bx0 + taper, fy1 + tabLen],
            [ox0 - tabSetback, fy1 + tabLen],
            [ox0 - tabSetback, fy1],
            [ox0, fy1],
          ],
          [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
          false
        );

        // East Wall (shortened to fy0..fy1) + Rounded Corner Flaps (NE & SE)
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [ox1, fy0],
            [ox1 + tabSetback, fy0],
            [ox1 + tabSetback, fy0 - tabLen],
            [bx1 - taper, fy0 - tabLen],
            [bx1, fy0],
            [bx1, fy1],
            [bx1 - taper, fy1 + tabLen],
            [ox1 + tabSetback, fy1 + tabLen],
            [ox1 + tabSetback, fy1],
            [ox1, fy1],
          ],
          [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
          false
        );

        // Flap fold scores
        addLine(entities, 'CREASE', bx0, fy0, ox0 - tabSetback, fy0);
        addLine(entities, 'CREASE', bx0, fy1, ox0 - tabSetback, fy1);
        addLine(entities, 'CREASE', ox1 + tabSetback, fy0, bx1, fy0);
        addLine(entities, 'CREASE', ox1 + tabSetback, fy1, bx1, fy1);
      } else {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [ox0, fy0],
            [bx0, fy0],
            [bx0, fy1],
            [ox0, fy1],
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [ox1, fy0],
            [bx1, fy0],
            [bx1, fy1],
            [ox1, fy1],
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
      }

      // Double-Crease Main Wall Lines (Inner & Outer scores spaced by T)
      addLine(entities, 'CREASE', ox0, fy0, ox1, fy0);
      addLine(entities, 'CREASE', ox0, oy0, ox1, oy0);
      addLine(entities, 'CREASE', ox0, fy1, ox1, fy1);
      addLine(entities, 'CREASE', ox0, oy1, ox1, oy1);
      addLine(entities, 'CREASE', fx0, fy0, fx0, fy1);
      addLine(entities, 'CREASE', ox0, fy0, ox0, fy1);
      addLine(entities, 'CREASE', fx1, fy0, fx1, fy1);
      addLine(entities, 'CREASE', ox1, fy0, ox1, fy1);
    } else {
      // North-South Flaps in Double-Crease Mode (for Lid)
      // West Wall (full oy0..oy1, rounded outer corners)
      addFilletedPolyline(
        entities,
        'CUT',
        [
          [fx0, oy0],
          [bx0, oy0],
          [bx0, oy1],
          [fx0, oy1],
        ],
        [0, wallCornerR, wallCornerR, 0],
        false
      );

      // East Wall (full oy0..oy1, rounded outer corners)
      addFilletedPolyline(
        entities,
        'CUT',
        [
          [fx1, oy0],
          [bx1, oy0],
          [bx1, oy1],
          [fx1, oy1],
        ],
        [0, wallCornerR, wallCornerR, 0],
        false
      );

      // North Wall (shortened to fx0..fx1)
      if (hasGlueFlaps) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx0, oy0],
            [fx0, oy0 - tabSetback],
            [fx0 - tabLen, oy0 - tabSetback],
            [fx0 - tabLen, by0 + taper],
            [fx0, by0],
            [fx1, by0],
            [fx1 + tabLen, by0 + taper],
            [fx1 + tabLen, oy0 - tabSetback],
            [fx1, oy0 - tabSetback],
            [fx1, oy0],
          ],
          [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
          false
        );
      } else {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx0, oy0],
            [fx0, by0],
            [fx1, by0],
            [fx1, oy0],
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
      }

      // South Wall (shortened to fx0..fx1)
      if (thumbNotch && notchR > 1) {
        if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            'CUT',
            [
              [fx1, oy1],
              [fx1, oy1 + tabSetback],
              [fx1 + tabLen, oy1 + tabSetback],
              [fx1 + tabLen, by1 - taper],
              [fx1, by1],
              [cx + notchR, by1],
            ],
            [0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
          entities.push({
            kind: 'arc',
            layer: 'CUT',
            cx,
            cy: by1,
            r: notchR,
            startAngle: Math.PI,
            endAngle: 2 * Math.PI,
          });
          addFilletedPolyline(
            entities,
            'CUT',
            [
              [cx - notchR, by1],
              [fx0, by1],
              [fx0 - tabLen, by1 - taper],
              [fx0 - tabLen, oy1 + tabSetback],
              [fx0, oy1 + tabSetback],
              [fx0, oy1],
            ],
            [0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
        } else {
          addFilletedPolyline(
            entities,
            'CUT',
            [
              [fx1, oy1],
              [fx1, by1],
              [cx + notchR, by1],
            ],
            [0, wallCornerR, 0],
            false
          );
          entities.push({
            kind: 'arc',
            layer: 'CUT',
            cx,
            cy: by1,
            r: notchR,
            startAngle: Math.PI,
            endAngle: 2 * Math.PI,
          });
          addFilletedPolyline(
            entities,
            'CUT',
            [
              [cx - notchR, by1],
              [fx0, by1],
              [fx0, oy1],
            ],
            [0, wallCornerR, 0],
            false
          );
        }
      } else if (hasGlueFlaps) {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx1, oy1],
            [fx1, oy1 + tabSetback],
            [fx1 + tabLen, oy1 + tabSetback],
            [fx1 + tabLen, by1 - taper],
            [fx1, by1],
            [fx0, by1],
            [fx0 - tabLen, by1 - taper],
            [fx0 - tabLen, oy1 + tabSetback],
            [fx0, oy1 + tabSetback],
            [fx0, oy1],
          ],
          [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
          false
        );
      } else {
        addFilletedPolyline(
          entities,
          'CUT',
          [
            [fx1, oy1],
            [fx1, by1],
            [fx0, by1],
            [fx0, oy1],
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
      }

      // Vertical Flap Fold Scores
      if (hasGlueFlaps) {
        addLine(entities, 'CREASE', fx0, by0, fx0, oy0 - tabSetback);
        addLine(entities, 'CREASE', fx1, by0, fx1, oy0 - tabSetback);
        addLine(entities, 'CREASE', fx0, oy1 + tabSetback, fx0, by1);
        addLine(entities, 'CREASE', fx1, oy1 + tabSetback, fx1, by1);
      }

      // Double-Crease Main Wall Lines (Inner & Outer scores spaced by T)
      addLine(entities, 'CREASE', fx0, fy0, fx1, fy0);
      addLine(entities, 'CREASE', fx0, oy0, fx1, oy0);
      addLine(entities, 'CREASE', fx0, fy1, fx1, fy1);
      addLine(entities, 'CREASE', fx0, oy1, fx1, oy1);
      addLine(entities, 'CREASE', fx0, oy0, fx0, oy1);
      addLine(entities, 'CREASE', ox0, oy0, ox0, oy1);
      addLine(entities, 'CREASE', fx1, oy0, fx1, oy1);
      addLine(entities, 'CREASE', ox1, oy0, ox1, oy1);
    }
  }

  // Optional Magnet Recess Circles on South Wall (for Magnetic Clamshell Inner Tray)
  if (magnetPockets) {
    const mRadius = 5; // 10mm disc magnet
    const mY = by1 - Math.min(12, wallExtend * 0.35);
    const mOffset = Math.min(28, outerL * 0.22);
    entities.push({ kind: 'circle', layer: 'CUT', cx: cx - outerL / 2 + mOffset, cy: mY, r: mRadius });
    entities.push({ kind: 'circle', layer: 'CUT', cx: cx + outerL / 2 - mOffset, cy: mY, r: mRadius });
  }

  // Optional Preview Window Cutout on Rigid Lid (Telescoping / Shoulder)
  const isRigidLid = partCode === 'LID-01' && (params.style === 'telescoping' || params.style === 'shoulder');
  if (isRigidLid && params.windowEnabled) {
    const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (activePanel === 'top') {
      addPreviewWindowEntity(entities, 'CUT', params, cx, cy, outerL, outerW, false, true);
    } else {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        cx,
        (oy1 + by1) / 2,
        outerL,
        wallH,
        false,
        true
      );
    }
  }

  // Component Title & Inner Spec Label inside floor panel
  addText(entities, 'DIMENSIONS', cx, cy - 5, `${partCode} · ${partTitle}`, 4.5, 'center');
  addText(
    entities,
    'DIMENSIONS',
    cx,
    cy + 2,
    `INNER ${formatDim(innerL, unit, 1)} × ${formatDim(innerW, unit, 1)} × ${formatDim(innerH, unit, 1)} ${unit}`,
    3.2,
    'center'
  );
  addText(
    entities,
    'DIMENSIONS',
    cx,
    cy + 7.5,
    isVGroove
      ? `V-GROOVE ${params.vGrooveAngle}° · KERF ${formatDim(vGrooveKerf, unit, 2)} ${unit} · T=${formatDim(T, unit, 2)}${unit}`
      : `2X CREASE GAP Δ=${formatDim(doubleCreaseGap, unit, 2)} ${unit} · K=${params.kFactor.toFixed(2)}`,
    2.7,
    'center'
  );

  // Dimensions around Greyboard Blank
  addDim(entities, bx0, by0, bx1, by0, -14, `BLANK W: ${formatDim(flatBlankWidth, unit, 1)} ${unit}`);
  addDim(entities, bx1, by0, bx1, by1, 14, `BLANK H: ${formatDim(flatBlankHeight, unit, 1)} ${unit}`);
  addDim(entities, fx0, by0, fx1, by0, -6, `FLOOR: ${formatDim(floorSpanX, unit, 1)} ${unit}`);
  addDim(entities, bx0, fy0, fx0, fy0, -5, `WALL: ${formatDim(wallExtend, unit, 1)} ${unit}`);

  if (
    activeGizmoCollector &&
    activeGizmoCollector.dimensions.length === 0 &&
    (partCode === 'BASE-01' || partCode === 'TRAY-01' || partCode === 'DRAWER-01')
  ) {
    activeGizmoCollector.dimensions.push(
      {
        id: 'length',
        label: 'L',
        axis: 'x',
        x1: fx0,
        y1: cy,
        x2: fx1,
        y2: cy,
        offset: 0,
        sign: 1,
        scale: 2,
        min: 30,
        max: 600,
      },
      {
        id: 'width',
        label: 'W',
        axis: 'y',
        x1: cx,
        y1: fy0,
        x2: cx,
        y2: fy1,
        offset: 0,
        sign: 1,
        scale: 2,
        min: 30,
        max: 600,
      },
      {
        id: 'height',
        label: 'H',
        axis: 'x',
        x1: fx0,
        y1: cy,
        x2: bx0,
        y2: cy,
        offset: 0,
        sign: -1,
        scale: 1,
        min: 12,
        max: 350,
      }
    );
  }

  let maxY = by1;
  let minX = bx0;
  let maxX = bx1;
  let wrapSheetWidth: number | undefined;
  let wrapSheetHeight: number | undefined;
  let wrapPlacement: WrapPlacement | undefined;

  // 2. OVERWRAP PAPER DIELINE (Generated cleanly below the greyboard blank)
  if (params.includeWrap) {
    const turnIn = params.wrapTurnIn;
    const wT = params.wrapThickness;
    // Wrap flap length covers outer wall + board rim thickness T + turn-in margin + paper wrap radius allowance
    const wrapWing = wallH + T + turnIn + wT;
    const wingEar = Math.min(18, Math.max(10, turnIn)); // wrap ear wrapping around corner
    const miterTrim = T * 1.2 + 1.5; // Corner miter setback for clean turn-in without paper bunching

    const wGap = 28; // clean separation on sheet below greyboard blank
    const wCenterX = cx;
    const wCenterY = by1 + wGap + wrapWing + outerW / 2;

    const wfX0 = wCenterX - outerL / 2;
    const wfX1 = wCenterX + outerL / 2;
    const wfY0 = wCenterY - outerW / 2;
    const wfY1 = wCenterY + outerW / 2;

    const wbX0 = wfX0 - wrapWing;
    const wbX1 = wfX1 + wrapWing;
    const wbY0 = wfY0 - wrapWing;
    const wbY1 = wfY1 + wrapWing;

    wrapSheetWidth = wbX1 - wbX0;
    wrapSheetHeight = wbY1 - wbY0;

    // Wrap paper outer cut contour with angled corner ears on West/East wings and beveled flaps on North/South
    const wPts: Array<[number, number]> = [
      // North flap
      [wfX0 + miterTrim, wbY0],
      [wfX1 - miterTrim, wbY0],
      [wfX1, wfY0 - T],
      // East corner ear + East flap
      [wfX1 + miterTrim, wfY0 - wingEar],
      [wbX1, wfY0 - wingEar + 4],
      [wbX1, wfY1 + wingEar - 4],
      [wfX1 + miterTrim, wfY1 + wingEar],
      [wfX1, wfY1 + T],
      // South flap
      [wfX1 - miterTrim, wbY1],
      [wfX0 + miterTrim, wbY1],
      [wfX0, wfY1 + T],
      // West corner ear + West flap
      [wfX0 - miterTrim, wfY1 + wingEar],
      [wbX0, wfY1 + wingEar - 4],
      [wbX0, wfY0 - wingEar + 4],
      [wfX0 - miterTrim, wfY0 - wingEar],
      [wfX0, wfY0 - T],
      [wfX0 + miterTrim, wbY0],
    ];
    addPolyline(entities, 'WRAP_CUT', wPts, false);

    // Wrap fold & registration lines (minimal visibility on wrap only)
    addRect(entities, 'CREASE', wfX0, wfY0, outerL, outerW, true);
    // Outer wall rim fold lines
    addLine(entities, 'CREASE', wfX0, wfY0 - wallH, wfX1, wfY0 - wallH, true);
    addLine(entities, 'CREASE', wfX0, wfY1 + wallH, wfX1, wfY1 + wallH, true);
    addLine(entities, 'CREASE', wfX0 - wallH, wfY0, wfX0 - wallH, wfY1, true);
    addLine(entities, 'CREASE', wfX1 + wallH, wfY0, wfX1 + wallH, wfY1, true);
    // Turn-in fold lines (board rim)
    addLine(entities, 'CREASE', wfX0 + miterTrim, wbY0 + turnIn, wfX1 - miterTrim, wbY0 + turnIn, true);
    addLine(entities, 'CREASE', wfX0 + miterTrim, wbY1 - turnIn, wfX1 - miterTrim, wbY1 - turnIn, true);
    addLine(entities, 'CREASE', wbX0 + turnIn, wfY0, wbX0 + turnIn, wfY1, true);
    addLine(entities, 'CREASE', wbX1 - turnIn, wfY0, wbX1 - turnIn, wfY1, true);

    // Bleed margin rectangle outside wrap sheet
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, 'BLEED', wbX0 - b, wbY0 - b, wrapSheetWidth + 2 * b, wrapSheetHeight + 2 * b);
    }

    // Matching preview window punch on Rigid Lid overwrap paper
    if (isRigidLid && params.windowEnabled) {
      const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
      if (activePanel === 'top') {
        addPreviewWindowEntity(entities, 'WRAP_CUT', params, wCenterX, wCenterY, outerL, outerW, false, false);
      } else {
        addPreviewWindowEntity(
          entities,
          'WRAP_CUT',
          params,
          wCenterX,
          wfY1 + wallH / 2,
          outerL,
          wallH,
          false,
          false
        );
      }
    }

    addDim(entities, wbX0, wbY1, wbX1, wbY1, 14, `WRAP W: ${formatDim(wrapSheetWidth, unit, 1)} ${unit}`);
    addDim(entities, wbX1, wbY0, wbX1, wbY1, 14, `WRAP H: ${formatDim(wrapSheetHeight, unit, 1)} ${unit}`);

    if (opts.wrapTarget) {
      wrapPlacement = {
        targetId: opts.wrapTarget,
        centerX: wCenterX,
        centerY: wCenterY,
        width: wrapSheetWidth,
        height: wrapSheetHeight,
        outline: wPts.slice(0, -1),
      };
    }

    maxY = wbY1 + params.bleed;
    minX = Math.min(minX, wbX0 - params.bleed);
    maxX = Math.max(maxX, wbX1 + params.bleed);
  }

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  const summary: ComponentSummary = {
    id: partCode,
    code: partCode,
    name: partTitle,
    innerDimensions: { l: innerL, w: innerW, h: innerH },
    outerDimensions: { l: outerL, w: outerW, h: wallH },
    flatBlankWidth,
    flatBlankHeight,
    wrapSheetWidth,
    wrapSheetHeight,
    creaseOffset: isVGroove ? vGrooveKerf / 2 : doubleCreaseGap,
    vGrooveKerf,
    cutLengthMm,
    creaseLengthMm,
    areaSqM: (flatBlankWidth * flatBlankHeight) / 1_000_000,
    notes: isVGroove
      ? `90° V-Groove milled ${formatDim(vGrooveDepth, unit, 2)}${unit} deep (${formatDim(params.vGrooveWeb, unit, 2)}${unit} web)`
      : `Double-crease gap ${formatDim(doubleCreaseGap, unit, 2)}${unit} with ${formatDim(T, unit, 2)}${unit} tab setback`,
  };

  return {
    entities,
    summary,
    bounds: { minX, minY: by0, maxX, maxY },
    wrapPlacement,
  };
}

/**
 * Generates Magnetic Clamshell Outer Rigid Case (4 boards: Back, Spine, Front, Flap)
 * placed on a continuous overwrap sheet with automatic hinge gutters (2*T + allowance).
 */
function buildMagneticOuterCase(
  originX: number,
  originY: number,
  trayOuterL: number,
  trayOuterW: number,
  trayOuterH: number,
  params: BoxParams
): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement: WrapPlacement;
} {
  const entities: CadEntity[] = [];
  const T = params.boardThickness;
  const unit = params.unit;
  const wT = params.wrapThickness;
  const turnIn = params.wrapTurnIn;

  // Standard luxury magnetic clamshell overhang beyond inner tray (clears front flap board thickness)
  const clear = params.fitClearance;
  const lipOverhang = Math.max(4.0, T + 2 * wT + clear + 1.2);
  const coverL = trayOuterL + 2 * lipOverhang;
  const coverW = trayOuterW + lipOverhang; // spine edge aligns flush, front edge clears magnetic flap
  const spineW = trayOuterH + 2 * T + 2 * wT + clear;
  const flapW = Math.max(25, params.magneticFlap);

  // Automatic hinge gutter width between rigid boards so 90° folds don't bind or tear wrap
  const hingeGutter = 2 * T + 0.6;

  // Layout vertically (along Y) from top to bottom:
  // [Back Cover] -> gutter -> [Spine] -> gutter -> [Front Cover] -> gutter -> [Magnetic Flap]
  const totalCaseBoardH = coverW + hingeGutter + spineW + hingeGutter + coverW + hingeGutter + flapW;
  const totalWrapW = coverL + 2 * turnIn;
  const totalWrapH = totalCaseBoardH + 2 * turnIn;

  const wrapX0 = originX;
  const wrapY0 = originY;
  const boardX0 = wrapX0 + turnIn;
  const boardX1 = boardX0 + coverL;
  const cx = (boardX0 + boardX1) / 2;

  const backY0 = wrapY0 + turnIn;
  const backY1 = backY0 + coverW;

  const spineY0 = backY1 + hingeGutter;
  const spineY1 = spineY0 + spineW;

  const frontY0 = spineY1 + hingeGutter;
  const frontY1 = frontY0 + coverW;

  const flapY0 = frontY1 + hingeGutter;
  const flapY1 = flapY0 + flapW;

  // Individual Rigid Greyboard Panels (CUT layer)
  addRect(entities, 'CUT', boardX0, backY0, coverL, coverW);
  addRect(entities, 'CUT', boardX0, spineY0, coverL, spineW);
  addRect(entities, 'CUT', boardX0, frontY0, coverL, coverW);
  addRect(entities, 'CUT', boardX0, flapY0, coverL, flapW);

  // Magnet recess holes on Magnetic Flap
  const mRadius = 5;
  const mOffset = Math.min(28, trayOuterL * 0.22);
  const mY = flapY0 + flapW * 0.55;
  entities.push({ kind: 'circle', layer: 'CUT', cx: cx - trayOuterL / 2 + mOffset, cy: mY, r: mRadius });
  entities.push({ kind: 'circle', layer: 'CUT', cx: cx + trayOuterL / 2 - mOffset, cy: mY, r: mRadius });

  // Optional Preview Window Cutout on Magnetic Front Cover (top) or Spine (front)
  if (params.windowEnabled) {
    const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (activePanel === 'top') {
      addPreviewWindowEntity(entities, 'CUT', params, cx, (frontY0 + frontY1) / 2, coverL, coverW, false, true);
    } else {
      addPreviewWindowEntity(entities, 'CUT', params, cx, (spineY0 + spineY1) / 2, coverL, spineW, false, true);
    }
  }

  // Hinge Gutter Centerlines (CREASE layer on wrap, minimal visibility)
  addLine(entities, 'CREASE', wrapX0, backY1 + hingeGutter / 2, wrapX0 + totalWrapW, backY1 + hingeGutter / 2, true);
  addLine(entities, 'CREASE', wrapX0, spineY1 + hingeGutter / 2, wrapX0 + totalWrapW, spineY1 + hingeGutter / 2, true);
  addLine(entities, 'CREASE', wrapX0, frontY1 + hingeGutter / 2, wrapX0 + totalWrapW, frontY1 + hingeGutter / 2, true);

  // Outer Wrap Sheet Perimeter with chamfered corners (WRAP_CUT layer)
  const cTrim = 4;
  const wrapOutline: Array<[number, number]> = [
    [wrapX0 + cTrim, wrapY0],
    [wrapX0 + totalWrapW - cTrim, wrapY0],
    [wrapX0 + totalWrapW, wrapY0 + cTrim],
    [wrapX0 + totalWrapW, wrapY0 + totalWrapH - cTrim],
    [wrapX0 + totalWrapW - cTrim, wrapY0 + totalWrapH],
    [wrapX0 + cTrim, wrapY0 + totalWrapH],
    [wrapX0, wrapY0 + totalWrapH - cTrim],
    [wrapX0, wrapY0 + cTrim],
  ];
  addPolyline(entities, 'WRAP_CUT', wrapOutline, true);

  // Bleed Outline
  if (params.bleed > 0) {
    const b = params.bleed;
    addRect(entities, 'BLEED', wrapX0 - b, wrapY0 - b, totalWrapW + 2 * b, totalWrapH + 2 * b);
  }

  // Dimensions
  addDim(entities, boardX0, wrapY0, boardX1, wrapY0, -10, `CASE BOARD W: ${formatDim(coverL, unit, 1)} ${unit}`);
  addDim(entities, wrapX0, wrapY0, wrapX0 + totalWrapW, wrapY0, -20, `CASE WRAP W: ${formatDim(totalWrapW, unit, 1)} ${unit}`);
  addDim(entities, wrapX0 + totalWrapW, wrapY0, wrapX0 + totalWrapW, wrapY0 + totalWrapH, 14, `CASE WRAP H: ${formatDim(totalWrapH, unit, 1)} ${unit}`);

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  return {
    entities,
    bounds: {
      minX: wrapX0 - params.bleed,
      minY: wrapY0 - params.bleed,
      maxX: wrapX0 + totalWrapW + params.bleed,
      maxY: wrapY0 + totalWrapH + params.bleed,
    },
    wrapPlacement: {
      targetId: 'case',
      centerX: wrapX0 + totalWrapW / 2,
      centerY: wrapY0 + totalWrapH / 2,
      width: totalWrapW,
      height: totalWrapH,
      outline: wrapOutline,
    },
    summary: {
      id: 'CASE-01',
      code: 'CASE-01',
      name: 'Magnetic Book Case & Spine',
      innerDimensions: { l: trayOuterL, w: trayOuterW, h: trayOuterH },
      outerDimensions: { l: coverL, w: coverW, h: spineW },
      flatBlankWidth: coverL,
      flatBlankHeight: totalCaseBoardH,
      wrapSheetWidth: totalWrapW,
      wrapSheetHeight: totalWrapH,
      creaseOffset: hingeGutter,
      vGrooveKerf: 0,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: (totalWrapW * totalWrapH) / 1_000_000,
      notes: `4-board layout with ${formatDim(hingeGutter, unit, 2)}${unit} hinge gutters (2T + 0.6mm) & Ø10mm magnet recesses`,
    },
  };
}

/**
 * Generates a 4-panel Rigid Outer Sleeve for Drawer Box with automatic thickness & clearance compensation.
 */
function buildDrawerSleeve(
  originX: number,
  originY: number,
  _trayOuterL: number,
  _trayOuterW: number,
  _trayOuterH: number,
  params: BoxParams
): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement?: WrapPlacement;
} {
  const entities: CadEntity[] = [];
  const T = params.boardThickness;
  const unit = params.unit;
  const clear = params.fitClearance;
  const isVGroove = params.creaseMethod === 'v-groove';

  const vGrooveDepth = Math.max(0.2, T - params.vGrooveWeb);
  const halfAngleRad = ((params.vGrooveAngle / 2) * Math.PI) / 180;
  const vGrooveKerf = isVGroove ? 2 * vGrooveDepth * Math.tan(halfAngleRad) : 0;
  const bendAllowance = (Math.PI / 2) * params.kFactor * T;

  const dm = computeDrawerMetrics(params);
  const { sleeveInnerL, sleeveInnerH, sleeveLength, panelTopOuter, panelSideOuter } = dm;

  // Panel widths along X: Top -> Right Side -> Bottom -> Left Side -> Glue Flap
  const pW1 = isVGroove ? panelTopOuter : sleeveInnerL + bendAllowance;
  const pW2 = isVGroove ? panelSideOuter : sleeveInnerH + bendAllowance;
  const gap = isVGroove ? 0 : T; // double-crease gap between adjacent folds
  const hasGlueFlaps = params.includeGlueFlaps !== false;
  const glueLap = hasGlueFlaps ? Math.max(4, params.glueFlapLength) : 0;

  const x0 = originX;
  const x1 = x0 + pW1;
  const x2 = x1 + gap + pW2;
  const x3 = x2 + gap + pW1;
  const x4 = x3 + gap + pW2;
  const x5 = x4 + glueLap;

  const y0 = originY;
  const y1 = y0 + sleeveLength;

  // Outer cut outline (with optional rounded glue flap)
  if (hasGlueFlaps) {
    addFilletedPolyline(
      entities,
      'CUT',
      [
        [x0, y0],
        [x4, y0],
        [x5, y0 + 5],
        [x5, y1 - 5],
        [x4, y1],
        [x0, y1],
      ],
      [0, 0, 3, 3, 0, 0],
      true
    );
  } else {
    addRect(entities, 'CUT', x0, y0, x4 - x0, y1 - y0);
  }

  // Optional thumb notch on sleeve top panel at front edge (y1)
  const notchR = Math.min(params.thumbNotchRadius, panelTopOuter * 0.22);
  if (notchR > 1) {
    const nCx = (x0 + x1) / 2;
    entities.push({
      kind: 'arc',
      layer: 'CUT',
      cx: nCx,
      cy: y1,
      r: notchR,
      startAngle: Math.PI,
      endAngle: 2 * Math.PI,
    });
  }

  // Crease / V-Groove fold lines at panel folds (+ glue flap score at x4 when enabled)
  const foldXs = isVGroove
    ? hasGlueFlaps
      ? [x1, x1 + pW2, x1 + pW2 + pW1, x4]
      : [x1, x1 + pW2, x1 + pW2 + pW1]
    : hasGlueFlaps
      ? [x1, x1 + gap, x2, x2 + gap, x3, x3 + gap, x4]
      : [x1, x1 + gap, x2, x2 + gap, x3, x3 + gap];

  for (const fx of foldXs) {
    addLine(entities, 'CREASE', fx, y0, fx, y1);
    if (isVGroove) {
      addLine(entities, 'V_GROOVE', fx - vGrooveKerf / 2, y0, fx - vGrooveKerf / 2, y1);
      addLine(entities, 'V_GROOVE', fx + vGrooveKerf / 2, y0, fx + vGrooveKerf / 2, y1);
    }
  }

  // Labels on Greyboard Blank (keep intact on box)
  addText(entities, 'DIMENSIONS', (x0 + x1) / 2, (y0 + y1) / 2, 'SLEEVE TOP', 3.4, 'center');
  addText(entities, 'DIMENSIONS', (x1 + gap + x2) / 2, (y0 + y1) / 2, 'SIDE', 2.8, 'center', 90);
  addText(entities, 'DIMENSIONS', (x2 + gap + x3) / 2, (y0 + y1) / 2, 'SLEEVE BASE', 3.4, 'center');
  addText(entities, 'DIMENSIONS', (x3 + gap + x4) / 2, (y0 + y1) / 2, 'SIDE', 2.8, 'center', 90);

  // Optional Preview Window Cutout on Drawer Sleeve Top or Right Side panel
  if (params.windowEnabled) {
    const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (activePanel === 'top') {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        (x0 + x1) / 2,
        (y0 + y1) / 2,
        panelTopOuter,
        sleeveLength,
        false,
        true
      );
    } else {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        (x1 + gap + x2) / 2,
        (y0 + y1) / 2,
        panelSideOuter,
        sleeveLength,
        false,
        true
      );
    }
  }

  // Dimensions
  addDim(entities, x0, y0, x5, y0, -12, `SLEEVE BLANK W: ${formatDim(x5 - x0, unit, 1)} ${unit}`);
  addDim(entities, x5, y0, x5, y1, 12, `SLEEVE L: ${formatDim(sleeveLength, unit, 1)} ${unit}`);

  let minX = x0;
  let maxX = x5;
  let maxY = y1;
  let wrapSheetWidth: number | undefined;
  let wrapSheetHeight: number | undefined;
  let wrapPlacement: WrapPlacement | undefined;

  if (params.includeWrap) {
    const turnIn = params.wrapTurnIn;
    const coreW = 2 * panelTopOuter + 2 * panelSideOuter;
    wrapSheetWidth = coreW + 2 * turnIn;
    wrapSheetHeight = sleeveLength + 2 * turnIn;

    const wGap = 28;
    const wCenterX = (x0 + x4) / 2;
    const wCenterY = y1 + wGap + wrapSheetHeight / 2;

    const wx0 = wCenterX - wrapSheetWidth / 2;
    const wx1 = wCenterX + wrapSheetWidth / 2;
    const wy0 = wCenterY - wrapSheetHeight / 2;
    const wy1 = wCenterY + wrapSheetHeight / 2;

    const cx0 = wCenterX - coreW / 2;
    const cx1 = cx0 + panelTopOuter;
    const cx2 = cx1 + panelSideOuter;
    const cx3 = cx2 + panelTopOuter;
    const cx4 = cx3 + panelSideOuter;
    const cy0 = wCenterY - sleeveLength / 2;
    const cy1 = wCenterY + sleeveLength / 2;

    const wOutline: Array<[number, number]> = [
      [wx0, wy0],
      [wx1, wy0],
      [wx1, wy1],
      [wx0, wy1],
    ];
    addPolyline(entities, 'WRAP_CUT', wOutline, true);

    // Minimal-visibility wrap fold & turn-in registration lines
    addLine(entities, 'CREASE', cx0, cy0, cx4, cy0, true);
    addLine(entities, 'CREASE', cx0, cy1, cx4, cy1, true);
    for (const cxPos of [cx0, cx1, cx2, cx3, cx4]) {
      addLine(entities, 'CREASE', cxPos, cy0, cxPos, cy1, true);
    }

    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, 'BLEED', wx0 - b, wy0 - b, wrapSheetWidth + 2 * b, wrapSheetHeight + 2 * b);
    }

    if (params.windowEnabled) {
      const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
      if (activePanel === 'top') {
        addPreviewWindowEntity(
          entities,
          'WRAP_CUT',
          params,
          (cx0 + cx1) / 2,
          (cy0 + cy1) / 2,
          panelTopOuter,
          sleeveLength,
          false,
          false
        );
      } else {
        addPreviewWindowEntity(
          entities,
          'WRAP_CUT',
          params,
          (cx1 + cx2) / 2,
          (cy0 + cy1) / 2,
          panelSideOuter,
          sleeveLength,
          false,
          false
        );
      }
    }

    addDim(entities, wx0, wy1, wx1, wy1, 14, `WRAP W: ${formatDim(wrapSheetWidth, unit, 1)} ${unit}`);
    addDim(entities, wx1, wy0, wx1, wy1, 14, `WRAP H: ${formatDim(wrapSheetHeight, unit, 1)} ${unit}`);

    wrapPlacement = {
      targetId: 'sleeve',
      centerX: wCenterX,
      centerY: wCenterY,
      width: wrapSheetWidth,
      height: wrapSheetHeight,
      outline: wOutline,
    };

    minX = Math.min(minX, wx0 - params.bleed);
    maxX = Math.max(maxX, wx1 + params.bleed);
    maxY = wy1 + params.bleed;
  }

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  return {
    entities,
    bounds: { minX, minY: y0, maxX, maxY },
    wrapPlacement,
    summary: {
      id: 'SLEEVE-01',
      code: 'SLEEVE-01',
      name:
        dm.count > 1
          ? `Outer Rigid Sleeve (${dm.count} Drawers · ${dm.layout === 'horizontal' ? 'Side-by-Side' : 'Stacked'})`
          : 'Outer Rigid Drawer Sleeve',
      innerDimensions: { l: sleeveInnerL, w: sleeveLength, h: sleeveInnerH },
      outerDimensions: { l: panelTopOuter, w: sleeveLength, h: panelSideOuter },
      flatBlankWidth: x5 - x0,
      flatBlankHeight: sleeveLength,
      wrapSheetWidth,
      wrapSheetHeight,
      creaseOffset: isVGroove ? vGrooveKerf / 2 : T,
      vGrooveKerf,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: ((x5 - x0) * sleeveLength) / 1_000_000,
      notes:
        dm.count > 1
          ? `${dm.count}-drawer ${dm.layout === 'horizontal' ? 'horizontal' : 'stacked'} sleeve · ${dm.count - 1} divider board${dm.count - 1 > 1 ? 's' : ''} (${formatDim(T, unit, 2)}${unit}) · clearance ${formatDim(clear, unit, 2)}${unit}/side`
          : `4-panel continuous sleeve · clearance ${formatDim(clear, unit, 2)}${unit}/side + wrap allowance`,
    },
  };
}

/**
 * Generates a Reverse Tuck End (RTE) Folding Carton blank (Glue Flap + 4 body panels +
 * 4 dust flaps + reverse top/bottom tuck lids with friction-lock slits & rounded tuck tongues).
 */
function buildReverseTuckCarton(
  originX: number,
  originY: number,
  params: BoxParams
): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement: WrapPlacement;
} {
  const entities: CadEntity[] = [];
  const m = computeRteMetrics(params);
  const unit = params.unit;
  const cx = originX + m.totalW / 2;
  const cy = originY - m.yTopTip;
  const X = (v: number) => cx + v;
  const Y = (v: number) => cy + v;

  const tongueTipR = Math.min(6, m.tongueH * 0.45);
  const dustCornerR = Math.min(2.5, m.dustH * 0.15);

  // 1. Continuous CUT perimeter (with semicircular thumb notches if enabled)
  // Left-Top Dust Flap -> Front Panel Top Edge
  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.x1), Y(m.y0)],
      [X(m.x1), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief), Y(m.y0)],
    ],
    [0, dustCornerR, dustCornerR, 0],
    false
  );

  const frontMidX = X((m.x2 + m.x3) / 2);
  if (m.notchR > 1) {
    addLine(entities, 'CUT', X(m.x2 - m.dustRelief), Y(m.y0), frontMidX - m.notchR, Y(m.y0));
    entities.push({
      kind: 'arc',
      layer: 'CUT',
      cx: frontMidX,
      cy: Y(m.y0),
      r: m.notchR,
      startAngle: Math.PI,
      endAngle: 0,
    });
    addLine(entities, 'CUT', frontMidX + m.notchR, Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
  } else {
    addLine(entities, 'CUT', X(m.x2 - m.dustRelief), Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
  }

  // Right-Top Dust Flap
  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.x3 + m.dustRelief), Y(m.y0)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.y0)],
      [X(m.x4), Y(m.y0)],
    ],
    [0, dustCornerR, dustCornerR, 0, 0],
    false
  );

  // Top Tuck Cover & Tongue on Back Panel (x4..x5)
  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.x4), Y(m.y0)],
      [X(m.x4), Y(m.yTopCover)],
      [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
      [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
      [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
      [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
      [X(m.x5), Y(m.yTopCover)],
      [X(m.x5), Y(m.y0)],
      [X(m.x5), Y(m.y1)],
    ],
    [0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0, 0],
    false
  );

  // Back Panel Bottom Edge (clean straight cut when bottom is glued; optional thumb notch when RTE)
  const botGlueTaper = Math.min(4, m.botGlueFlapH * 0.25);

  if (m.isBottomGlued) {
    addLine(entities, 'CUT', X(m.x5), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
  } else {
    const backMidX = X((m.x4 + m.x5) / 2);
    if (m.notchR > 1) {
      addLine(entities, 'CUT', X(m.x5), Y(m.y1), backMidX + m.notchR, Y(m.y1));
      entities.push({
        kind: 'arc',
        layer: 'CUT',
        cx: backMidX,
        cy: Y(m.y1),
        r: m.notchR,
        startAngle: 0,
        endAngle: -Math.PI,
      });
      addLine(entities, 'CUT', backMidX - m.notchR, Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
    } else {
      addLine(entities, 'CUT', X(m.x5), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
    }
  }

  // Right-Bottom Dust Flap
  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.x4 - m.dustRelief), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.yBotDust)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yBotDust)],
      [X(m.x3 + m.dustRelief), Y(m.y1)],
      [X(m.x3), Y(m.y1)],
    ],
    [0, dustCornerR, dustCornerR, 0, 0],
    false
  );

  // Bottom Closure on Front Panel (x2..x3): Cover + Converted Tapered Glue Flap OR Tuck Tongue
  if (m.isBottomGlued) {
    addFilletedPolyline(
      entities,
      'CUT',
      [
        [X(m.x3), Y(m.y1)],
        [X(m.x3), Y(m.yBotCover)],
        [X(m.x3 - m.tongueInset), Y(m.yBotCover)],
        [X(m.x3 - m.tongueInset - botGlueTaper), Y(m.yBotTip)],
        [X(m.x2 + m.tongueInset + botGlueTaper), Y(m.yBotTip)],
        [X(m.x2 + m.tongueInset), Y(m.yBotCover)],
        [X(m.x2), Y(m.yBotCover)],
        [X(m.x2), Y(m.y1)],
      ],
      [0, 0, 0, 1.5, 1.5, 0, 0, 0],
      false
    );
  } else {
    addFilletedPolyline(
      entities,
      'CUT',
      [
        [X(m.x3), Y(m.y1)],
        [X(m.x3), Y(m.yBotCover)],
        [X(m.x3 - m.tongueInset), Y(m.yBotCover)],
        [X(m.x3 - m.tongueInset), Y(m.yBotTip)],
        [X(m.x2 + m.tongueInset), Y(m.yBotTip)],
        [X(m.x2 + m.tongueInset), Y(m.yBotCover)],
        [X(m.x2), Y(m.yBotCover)],
        [X(m.x2), Y(m.y1)],
      ],
      [0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0],
      false
    );
  }

  // Left-Bottom Dust Flap (+ optional Side Glue Flap) -> closes back to (x1, y0)
  if (m.glueLap > 0) {
    addFilletedPolyline(
      entities,
      'CUT',
      [
        [X(m.x2), Y(m.y1)],
        [X(m.x2 - m.dustRelief), Y(m.y1)],
        [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
        [X(m.x1), Y(m.yBotDust)],
        [X(m.x1), Y(m.y1)],
        [X(m.x0), Y(m.y1 - m.glueTaper)],
        [X(m.x0), Y(m.y0 + m.glueTaper)],
        [X(m.x1), Y(m.y0)],
      ],
      [0, 0, dustCornerR, dustCornerR, 0, 1.5, 1.5, 0],
      false
    );
  } else {
    addFilletedPolyline(
      entities,
      'CUT',
      [
        [X(m.x2), Y(m.y1)],
        [X(m.x2 - m.dustRelief), Y(m.y1)],
        [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
        [X(m.x1), Y(m.yBotDust)],
        [X(m.x1), Y(m.y1)],
        [X(m.x1), Y(m.y0)],
      ],
      [0, 0, dustCornerR, dustCornerR, 0, 0],
      false
    );
  }

  // Friction-Lock Slits on Top Tuck Tongue hinge (and Bottom Tuck Tongue hinge when not glued)
  addLine(entities, 'CUT', X(m.x4 + m.tongueInset), Y(m.yTopCover), X(m.x4 + m.tongueInset + m.lockLen), Y(m.yTopCover));
  addLine(entities, 'CUT', X(m.x5 - m.tongueInset - m.lockLen), Y(m.yTopCover), X(m.x5 - m.tongueInset), Y(m.yTopCover));
  if (!m.isBottomGlued) {
    addLine(entities, 'CUT', X(m.x2 + m.tongueInset), Y(m.yBotCover), X(m.x2 + m.tongueInset + m.lockLen), Y(m.yBotCover));
    addLine(entities, 'CUT', X(m.x3 - m.tongueInset - m.lockLen), Y(m.yBotCover), X(m.x3 - m.tongueInset), Y(m.yBotCover));
  }

  // 2. CREASE lines (vertical body folds + dust/tuck/glue flap hinges)
  if (m.glueLap > 0) {
    addLine(entities, 'CREASE', X(m.x1), Y(m.y0), X(m.x1), Y(m.y1));
  }
  addLine(entities, 'CREASE', X(m.x2), Y(m.y0), X(m.x2), Y(m.y1));
  addLine(entities, 'CREASE', X(m.x3), Y(m.y0), X(m.x3), Y(m.y1));
  addLine(entities, 'CREASE', X(m.x4), Y(m.y0), X(m.x4), Y(m.y1));

  // Dust flap hinge scores
  addLine(entities, 'CREASE', X(m.x1), Y(m.y0), X(m.x2 - m.dustRelief), Y(m.y0));
  addLine(entities, 'CREASE', X(m.x3 + m.dustRelief), Y(m.y0), X(m.x4 - m.dustRelief), Y(m.y0));
  addLine(entities, 'CREASE', X(m.x1), Y(m.y1), X(m.x2 - m.dustRelief), Y(m.y1));
  addLine(entities, 'CREASE', X(m.x3 + m.dustRelief), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));

  // Tuck lid hinge scores & tongue/glue-flap scores
  addLine(entities, 'CREASE', X(m.x4), Y(m.y0), X(m.x5), Y(m.y0));
  addLine(
    entities,
    'CREASE',
    X(m.x4 + m.tongueInset + m.lockLen),
    Y(m.yTopCover),
    X(m.x5 - m.tongueInset - m.lockLen),
    Y(m.yTopCover)
  );
  addLine(entities, 'CREASE', X(m.x2), Y(m.y1), X(m.x3), Y(m.y1));
  if (m.isBottomGlued) {
    // Full crease hinge for converted Bottom Glue Flap (no friction slits)
    addLine(
      entities,
      'CREASE',
      X(m.x2 + m.tongueInset),
      Y(m.yBotCover),
      X(m.x3 - m.tongueInset),
      Y(m.yBotCover)
    );
  } else {
    addLine(
      entities,
      'CREASE',
      X(m.x2 + m.tongueInset + m.lockLen),
      Y(m.yBotCover),
      X(m.x3 - m.tongueInset - m.lockLen),
      Y(m.yBotCover)
    );
  }

  // Optional Preview Window Cutout on RTE Front Panel (x2..x3) or Top Cover (x4..x5)
  if (params.windowEnabled) {
    const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (activePanel === 'top') {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        X((m.x4 + m.x5) / 2),
        Y((m.yTopCover + m.y0) / 2),
        m.pMain,
        m.tuckCoverH,
        false,
        true
      );
    } else {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        X((m.x2 + m.x3) / 2),
        Y((m.y0 + m.y1) / 2),
        m.pMain,
        m.bodyH,
        false,
        true
      );
    }
  }

  // 3. Optional Bleed Box
  if (params.bleed > 0) {
    const b = params.bleed;
    addRect(entities, 'BLEED', X(m.x0) - b, Y(m.yTopTip) - b, m.totalW + 2 * b, m.totalH + 2 * b);
  }

  // 4. Spec header outside printable area + Dimensions
  addText(
    entities,
    'DIMENSIONS',
    cx,
    Y(m.yTopTip) - 24,
    `CARTON-01 · ${m.isBottomGlued ? 'TOP TUCK + GLUED BOTTOM SEAL' : 'REVERSE TUCK END (RTE)'} · INNER ${formatDim(m.innerL, unit, 1)} × ${formatDim(m.innerW, unit, 1)} × ${formatDim(m.innerH, unit, 1)} ${unit}`,
    3.8,
    'center'
  );

  addDim(entities, X(m.x0), Y(m.yTopTip), X(m.x5), Y(m.yTopTip), -14, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
  addDim(entities, X(m.x5), Y(m.yTopTip), X(m.x5), Y(m.yBotTip), 14, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
  addDim(entities, X(m.x2), Y(m.y1), X(m.x3), Y(m.y1), 8, `FRONT: ${formatDim(m.pMain, unit, 1)} ${unit}`);
  addDim(entities, X(m.x1), Y(m.y1), X(m.x2), Y(m.y1), 8, `SIDE: ${formatDim(m.pSide, unit, 1)} ${unit}`);
  addDim(entities, X(m.x0), Y(m.y0), X(m.x0), Y(m.y1), -12, `BODY H: ${formatDim(m.bodyH, unit, 1)} ${unit}`);

  if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
    const midBodyY = Y((m.y0 + m.y1) / 2);
    activeGizmoCollector.dimensions.push(
      {
        id: 'length',
        label: 'L',
        axis: 'x',
        x1: X(m.x2),
        y1: midBodyY,
        x2: X(m.x3),
        y2: midBodyY,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 20,
        max: 600,
      },
      {
        id: 'width',
        label: 'W',
        axis: 'x',
        x1: X(m.x1),
        y1: midBodyY,
        x2: X(m.x2),
        y2: midBodyY,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 15,
        max: 600,
      },
      {
        id: 'height',
        label: 'H',
        axis: 'y',
        x1: X((m.x2 + m.x3) / 2),
        y1: Y(m.y0),
        x2: X((m.x2 + m.x3) / 2),
        y2: Y(m.y1),
        offset: 0,
        sign: 1,
        scale: 1,
        min: 15,
        max: 600,
      }
    );
  }

  // Direct-print artwork clip polygon matching outer carton blank
  const clipPolygon: Array<[number, number]> = [
    ...(m.glueLap > 0 ? [[X(m.x0), Y(m.y0 + m.glueTaper)] as [number, number]] : []),
    [X(m.x1), Y(m.y0)],
    [X(m.x1), Y(m.yTopDust)],
    [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
    [X(m.x2 - m.dustRelief), Y(m.y0)],
    [X(m.x3 + m.dustRelief), Y(m.y0)],
    [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
    [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
    [X(m.x4 - m.dustRelief), Y(m.y0)],
    [X(m.x4), Y(m.y0)],
    [X(m.x4), Y(m.yTopCover)],
    [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
    [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
    [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
    [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
    [X(m.x5), Y(m.yTopCover)],
    [X(m.x5), Y(m.y1)],
    [X(m.x4 - m.dustRelief), Y(m.y1)],
    [X(m.x4 - m.dustRelief), Y(m.yBotDust)],
    [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yBotDust)],
    [X(m.x3 + m.dustRelief), Y(m.y1)],
    [X(m.x3), Y(m.y1)],
    [X(m.x3), Y(m.yBotCover)],
    [X(m.x3 - m.tongueInset), Y(m.yBotCover)],
    [X(m.x3 - m.tongueInset - (m.isBottomGlued ? botGlueTaper : 0)), Y(m.yBotTip)],
    [X(m.x2 + m.tongueInset + (m.isBottomGlued ? botGlueTaper : 0)), Y(m.yBotTip)],
    [X(m.x2 + m.tongueInset), Y(m.yBotCover)],
    [X(m.x2), Y(m.yBotCover)],
    [X(m.x2), Y(m.y1)],
    [X(m.x2 - m.dustRelief), Y(m.y1)],
    [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
    [X(m.x1), Y(m.yBotDust)],
    [X(m.x1), Y(m.y1)],
    ...(m.glueLap > 0 ? [[X(m.x0), Y(m.y1 - m.glueTaper)] as [number, number]] : []),
  ];

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  return {
    entities,
    bounds: {
      minX: X(m.x0) - params.bleed,
      minY: Y(m.yTopTip) - params.bleed,
      maxX: X(m.x5) + params.bleed,
      maxY: Y(m.yBotTip) + params.bleed,
    },
    wrapPlacement: {
      targetId: 'carton',
      centerX: cx,
      centerY: cy,
      width: m.totalW,
      height: m.totalH,
      outline: clipPolygon,
    },
    summary: {
      id: 'CARTON-01',
      code: 'CARTON-01',
      name: m.isBottomGlued
        ? 'Folding Carton · Top Tuck + Glued Bottom'
        : 'Reverse Tuck End Carton (RTE)',
      innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
      outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + 2 * m.T },
      flatBlankWidth: m.totalW,
      flatBlankHeight: m.totalH,
      creaseOffset: m.T,
      vGrooveKerf: 0,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: (m.totalW * m.totalH) / 1_000_000,
      notes: m.isBottomGlued
        ? `Glued bottom seal (bottom tuck flap converted to ${formatDim(m.botGlueFlapH, unit, 1)}${unit} glue flap + dust flaps) + top friction-lock tuck lid`
        : `Folding carton · ${formatDim(m.T, unit, 2)}${unit} paperboard · friction-lock tuck slits & ${formatDim(m.dustH, unit, 1)}${unit} dust flaps`,
    },
  };
}

/**
 * Generates a Gusseted Luxury Paper Shopping Bag dieline with variable thickness compensation,
 * top turnover cuff, mirrored handle string holes, side glue flap, 45° gusset V-creases,
 * flat-pack crease, and block-bottom overlap flaps.
 */
function buildPaperBagDieline(
  originX: number,
  originY: number,
  params: BoxParams
): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement: WrapPlacement;
} {
  const entities: CadEntity[] = [];
  const m = computeBagMetrics(params);
  const unit = params.unit;
  const cx = originX + m.totalW / 2;
  const cy = originY - m.yTopEdge;
  const X = (v: number) => cx + v;
  const Y = (v: number) => cy + v;

  // 1. Outer CUT perimeter (with tapered side glue flap when enabled)
  const outlinePts: Array<[number, number]> =
    m.glueLap > 0
      ? [
          [X(m.x0), Y(m.yTopEdge + m.glueTaper)],
          [X(m.x1), Y(m.yTopEdge)],
          [X(m.x5), Y(m.yTopEdge)],
          [X(m.x5), Y(m.yBotEdge)],
          [X(m.x1), Y(m.yBotEdge)],
          [X(m.x0), Y(m.yBotEdge - m.glueTaper)],
        ]
      : [
          [X(m.x1), Y(m.yTopEdge)],
          [X(m.x5), Y(m.yTopEdge)],
          [X(m.x5), Y(m.yBotEdge)],
          [X(m.x1), Y(m.yBotEdge)],
        ];

  if (m.glueLap > 0) {
    addFilletedPolyline(entities, 'CUT', outlinePts, [1.5, 0, 0, 0, 0, 1.5], true);
  } else {
    addPolyline(entities, 'CUT', outlinePts, true);
  }

  // 2. 8 Handle String Holes (2 pairs mirrored across top turnover crease on Front & Back)
  const frontCx = (m.x1 + m.x2) / 2;
  const backCx = (m.x3 + m.x4) / 2;
  const halfSpan = m.holeSpan / 2;
  const holeCenters: Array<[number, number]> = [
    [frontCx - halfSpan, m.yTopCrease - m.holeDrop],
    [frontCx + halfSpan, m.yTopCrease - m.holeDrop],
    [frontCx - halfSpan, m.yTopCrease + m.holeDrop],
    [frontCx + halfSpan, m.yTopCrease + m.holeDrop],
    [backCx - halfSpan, m.yTopCrease - m.holeDrop],
    [backCx + halfSpan, m.yTopCrease - m.holeDrop],
    [backCx - halfSpan, m.yTopCrease + m.holeDrop],
    [backCx + halfSpan, m.yTopCrease + m.holeDrop],
  ];
  for (const [hx, hy] of holeCenters) {
    entities.push({
      kind: 'circle',
      layer: 'CUT',
      cx: X(hx),
      cy: Y(hy),
      r: m.holeR,
    });
  }

  // 3. Structural CREASE lines (Blue) — main vertical panel hinges, top turnover cuff & bottom floor score
  if (m.glueLap > 0) {
    addLine(entities, 'CREASE', X(m.x1), Y(m.yTopEdge), X(m.x1), Y(m.yBotEdge));
  }
  addLine(entities, 'CREASE', X(m.x2), Y(m.yTopEdge), X(m.x2), Y(m.yBotEdge));
  addLine(entities, 'CREASE', X(m.x3), Y(m.yTopEdge), X(m.x3), Y(m.yBotEdge));
  addLine(entities, 'CREASE', X(m.x4), Y(m.yTopEdge), X(m.x4), Y(m.yBotEdge));

  const xLeftCrease = m.glueLap > 0 ? X(m.x0) : X(m.x1);
  addLine(entities, 'CREASE', xLeftCrease, Y(m.yTopCrease), X(m.x5), Y(m.yTopCrease));
  addLine(entities, 'CREASE', xLeftCrease, Y(m.yBotCrease), X(m.x5), Y(m.yBotCrease));

  // 3b. Paper-Craft FOLD lines (Violet) — accordion gusset centerlines, flat-pack fold, 45° V-folds & corner wing folds
  addLine(entities, 'FOLD', X(m.xMidR), Y(m.yTopEdge), X(m.xMidR), Y(m.yBotEdge));
  addLine(entities, 'FOLD', X(m.xMidL), Y(m.yTopEdge), X(m.xMidL), Y(m.yBotEdge));
  addLine(entities, 'FOLD', xLeftCrease, Y(m.yGussetFlat), X(m.x5), Y(m.yGussetFlat));

  // 45° Bottom Gusset V-folds + Bottom Corner Wing Folds + Bottom Glue-Overlap Alignment Lines
  const wingDx = Math.min(m.botFlapH, m.pFront * 0.48);
  // Right Gusset 45° V
  addLine(entities, 'FOLD', X(m.xMidR), Y(m.yGussetFlat), X(m.x2), Y(m.yBotCrease));
  addLine(entities, 'FOLD', X(m.xMidR), Y(m.yGussetFlat), X(m.x3), Y(m.yBotCrease));
  addLine(entities, 'FOLD', X(m.x2), Y(m.yBotCrease), X(m.x2 - wingDx), Y(m.yBotEdge));
  addLine(entities, 'FOLD', X(m.x3), Y(m.yBotCrease), X(m.x3 + wingDx), Y(m.yBotEdge));

  // Left Gusset 45° V + Front-left bottom wing fold
  addLine(entities, 'FOLD', X(m.xMidL), Y(m.yGussetFlat), X(m.x4), Y(m.yBotCrease));
  addLine(entities, 'FOLD', X(m.xMidL), Y(m.yGussetFlat), X(m.x5), Y(m.yBotCrease));
  addLine(entities, 'FOLD', X(m.x4), Y(m.yBotCrease), X(m.x4 - wingDx), Y(m.yBotEdge));
  addLine(entities, 'FOLD', X(m.x1), Y(m.yBotCrease), X(m.x1 + wingDx), Y(m.yBotEdge));

  // Bottom overlap glue-seat reference fold line (halfGusset below bottom crease on Front & Back flaps)
  const yBotHalfLap = Y(m.yBotCrease + m.halfGusset);
  addLine(entities, 'FOLD', X(m.x1), yBotHalfLap, X(m.x2), yBotHalfLap);
  addLine(entities, 'FOLD', X(m.x3), yBotHalfLap, X(m.x4), yBotHalfLap);

  // Optional Preview Window Cutout on Paper Bag Front Body (centered below handle holes)
  if (params.windowEnabled) {
    const bodySpanH = m.bodyH - m.cuffH * 0.25;
    const panelCy = Y(m.yTopCrease + m.cuffH * 0.25 + bodySpanH / 2);
    addPreviewWindowEntity(entities, 'CUT', params, X(frontCx), panelCy, m.pFront, bodySpanH, false, true);
  }

  // 4. Optional Bleed Box
  if (params.bleed > 0) {
    const b = params.bleed;
    addRect(entities, 'BLEED', X(m.x0) - b, Y(m.yTopEdge) - b, m.totalW + 2 * b, m.totalH + 2 * b);
  }

  // 5. Engineering Labels & Dimensions (outside geometry where clean)
  addText(
    entities,
    'DIMENSIONS',
    cx,
    Y(m.yTopEdge) - 22,
    `BAG-01 · GUSSETED PAPER BAG · INNER ${formatDim(m.innerL, unit, 1)} × ${formatDim(m.innerW, unit, 1)} × ${formatDim(m.innerH, unit, 1)} ${unit} · T=${formatDim(m.T, unit, 2)}${unit}`,
    3.8,
    'center'
  );

  addDim(entities, X(m.x0), Y(m.yBotEdge), X(m.x5), Y(m.yBotEdge), 16, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
  addDim(entities, X(m.x5), Y(m.yTopEdge), X(m.x5), Y(m.yBotEdge), 16, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
  addDim(entities, X(m.x1), Y(m.yTopEdge), X(m.x2), Y(m.yTopEdge), -12, `FRONT: ${formatDim(m.pFront, unit, 1)} ${unit}`);
  addDim(entities, X(m.x2), Y(m.yTopEdge), X(m.x3), Y(m.yTopEdge), -12, `GUSSET: ${formatDim(m.pGusset, unit, 1)} ${unit}`);
  addDim(entities, X(m.x3), Y(m.yTopCrease), X(m.x3), Y(m.yBotCrease), 6, `BODY H: ${formatDim(m.bodyH, unit, 1)} ${unit}`);

  if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
    const midBagY = Y((m.yTopCrease + m.yBotCrease) / 2);
    activeGizmoCollector.dimensions.push(
      {
        id: 'length',
        label: 'L',
        axis: 'x',
        x1: X(m.x1),
        y1: midBagY,
        x2: X(m.x2),
        y2: midBagY,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 30,
        max: 600,
      },
      {
        id: 'width',
        label: 'W',
        axis: 'x',
        x1: X(m.x2),
        y1: midBagY,
        x2: X(m.x3),
        y2: midBagY,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 20,
        max: 400,
      },
      {
        id: 'height',
        label: 'H',
        axis: 'y',
        x1: X(m.x5),
        y1: Y(m.yTopCrease),
        x2: X(m.x5),
        y2: Y(m.yBotCrease),
        offset: 0,
        sign: 1,
        scale: 1,
        min: 40,
        max: 600,
      }
    );
  }

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  return {
    entities,
    bounds: {
      minX: X(m.x0) - params.bleed,
      minY: Y(m.yTopEdge) - params.bleed,
      maxX: X(m.x5) + params.bleed,
      maxY: Y(m.yBotEdge) + params.bleed,
    },
    wrapPlacement: {
      targetId: 'bag',
      centerX: cx,
      centerY: cy,
      width: m.totalW,
      height: m.totalH,
      outline: outlinePts,
    },
    summary: {
      id: 'BAG-01',
      code: 'BAG-01',
      name: 'Gusseted Paper Bag Blank',
      innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
      outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + m.T },
      flatBlankWidth: m.totalW,
      flatBlankHeight: m.totalH,
      creaseOffset: m.T,
      vGrooveKerf: 0,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: (m.totalW * m.totalH) / 1_000_000,
      notes: `Sheet T=${formatDim(m.T, unit, 2)}${unit} · ${formatDim(m.cuffH, unit, 1)}${unit} turnover cuff · 8× Ø${formatDim(m.holeR * 2, unit, 1)}${unit} handle holes · ${formatDim(m.botOverlap, unit, 1)}${unit} bottom overlap`,
    },
  };
}

/**
 * Generates a Roll-End Front Tuck (REFT / FEFCO 0427) Mailer Box blank
 * with double-crease side roll-end locking wings, 4 base slots + tabs, 4 corner dust flaps,
 * contoured lid side tuck ears, and rounded front tuck flap with shoulder notches.
 */
function sampleFilletedPolylinePoints(
  pts: Array<[number, number]>,
  radii: number[],
  closed = false,
  arcSegments = 8
): Array<[number, number]> {
  const n = pts.length;
  if (n < 2) return pts;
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
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
    const theta = Math.acos(dot);
    if (theta < 0.02 || theta > Math.PI - 0.02) {
      out.push(p);
      continue;
    }
    const halfTan = Math.tan(theta / 2);
    const maxD = 0.45 * Math.min(l1, l2);
    const d = Math.min(maxD, r / halfTan);
    const rEff = d * halfTan;
    const t1: [number, number] = [p[0] + u1x * d, p[1] + u1y * d];
    const t2: [number, number] = [p[0] + u2x * d, p[1] + u2y * d];
    const bx = u1x + u2x;
    const by = u1y + u2y;
    const bLen = Math.hypot(bx, by) || 1;
    const distC = rEff / Math.sin(theta / 2);
    const cx = p[0] + (bx / bLen) * distC;
    const cy = p[1] + (by / bLen) * distC;
    const a1 = Math.atan2(t1[1] - cy, t1[0] - cx);
    let diff = Math.atan2(t2[1] - cy, t2[0] - cx) - a1;
    while (diff <= -Math.PI) diff += 2 * Math.PI;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    for (let s = 0; s <= arcSegments; s++) {
      const ang = a1 + (diff * s) / arcSegments;
      out.push([cx + Math.cos(ang) * rEff, cy + Math.sin(ang) * rEff]);
    }
  }
  return out;
}

function offsetPolygonOutward(pts: Array<[number, number]>, offset: number): Array<[number, number]> {
  const n = pts.length;
  if (n < 3 || offset <= 0) return pts;
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const sign = area2 >= 0 ? 1 : -1;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const d1x = cur[0] - prev[0];
    const d1y = cur[1] - prev[1];
    const l1 = Math.hypot(d1x, d1y);
    const d2x = next[0] - cur[0];
    const d2y = next[1] - cur[1];
    const l2 = Math.hypot(d2x, d2y);
    if (l1 < 1e-4 || l2 < 1e-4) continue;
    const u1x = d1x / l1;
    const u1y = d1y / l1;
    const u2x = d2x / l2;
    const u2y = d2y / l2;
    const n1x = sign * u1y;
    const n1y = -sign * u1x;
    const n2x = sign * u2y;
    const n2y = -sign * u2x;
    const bx = n1x + n2x;
    const by = n1y + n2y;
    const bLenSq = bx * bx + by * by;
    if (bLenSq < 1e-4) {
      out.push([cur[0] + n1x * offset, cur[1] + n1y * offset]);
      continue;
    }
    const denom = n1x * bx + n1y * by;
    if (denom <= 0.15) {
      out.push([cur[0] + n1x * offset, cur[1] + n1y * offset]);
      out.push([cur[0] + n2x * offset, cur[1] + n2y * offset]);
      continue;
    }
    const scale = offset / denom;
    if (Math.hypot(bx * scale, by * scale) > offset * 2.2) {
      out.push([cur[0] + n1x * offset, cur[1] + n1y * offset]);
      out.push([cur[0] + n2x * offset, cur[1] + n2y * offset]);
    } else {
      out.push([cur[0] + bx * scale, cur[1] + by * scale]);
    }
  }
  return out;
}

function buildRollEndFrontTuckBox(
  originX: number,
  originY: number,
  params: BoxParams
): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement: WrapPlacement;
} {
  const entities: CadEntity[] = [];
  const m = computeReftMetrics(params);
  const unit = params.unit;
  const cx = originX + m.totalW / 2;
  const cy = originY - m.yFrontLockEnd;
  const X = (v: number) => cx + v;
  const Y = (v: number) => cy + v;

  const baseMidY = (m.yBaseTop + m.yBaseBot) / 2;
  const outerWingTop = m.yBaseTop + m.wallTrimZ;
  const outerWingBot = m.yBaseBot - m.wallTrimZ;
  const innerWingTop = m.yBaseTop + m.innerWingTrimZ;
  const innerWingBot = m.yBaseBot - m.innerWingTrimZ;
  const tabTrim = 0.6;
  const tab1Y0 = baseMidY + m.slot1Z0 + tabTrim;
  const tab1Y1 = baseMidY + m.slot1Z1 - tabTrim;
  const tab2Y0 = baseMidY + m.slot2Z0 + tabTrim;
  const tab2Y1 = baseMidY + m.slot2Z1 - tabTrim;

  // Lid side dust flap clearances so folded lid dust flaps drop cleanly inside box behind Front Wall & Back Wall
  const earFrontClear = 2 * m.T + 0.5;
  const earBackClear = m.T + 0.5;
  const earTopCornerR = Math.min(4.5, m.earW * 0.28);
  const earBotCornerR = Math.min(12, m.earW * 0.6, m.lidDepth * 0.14);
  const dustCornerR = 0.8;

  // Front Tuck Panel + 2 Front Locking Tabs OR 2 Side Cherry Lock Wings
  const isCherry = m.lockType === 'cherry';
  const flapL = isCherry ? -m.cherryHingeX : m.xBaseLeft + m.frontFlapInset;
  const flapR = isCherry ? m.cherryHingeX : m.xBaseRight - m.frontFlapInset;
  const tabL0 = -m.frontSlotCenterX - m.frontLockTabW / 2;
  const tabL1 = -m.frontSlotCenterX + m.frontLockTabW / 2;
  const tabR0 = m.frontSlotCenterX - m.frontLockTabW / 2;
  const tabR1 = m.frontSlotCenterX + m.frontLockTabW / 2;
  const tabTipR = Math.min(3.5, m.frontLockTabDepth * 0.55, m.frontLockTabW * 0.2);
  const flapCornerR = Math.min(3.0, Math.abs(tabL0 - flapL) * 0.35);
  const yCherryTop = m.yLidEnd - m.cherryTopClear;
  const cherryShR = Math.min(
    3.5,
    m.cherryLockW * 0.22,
    Math.max(2.0, (yCherryTop - m.yFrontFlapEnd) * 0.22)
  );

  // 1. Continuous Outer CUT Perimeter
  // Front Tuck Panel & Locking Tabs / Side Cherry Lock Wings
  let sampledTuck: Array<[number, number]>;
  let bleedTuck: Array<[number, number]>;
  if (isCherry) {
    const leftCherryPts: Array<[number, number]> = [
      [X(flapL), Y(yCherryTop)],
      [X(flapL - m.cherryLockW + cherryShR), Y(yCherryTop)],
    ];
    for (let i = 1; i <= 4; i++) {
      const ang = Math.PI / 2 + (Math.PI / 2) * (i / 4);
      leftCherryPts.push([
        X(flapL - m.cherryLockW + cherryShR + cherryShR * Math.cos(ang)),
        Y(yCherryTop - cherryShR + cherryShR * Math.sin(ang)),
      ]);
    }
    const cherryArcH = Math.max(2, yCherryTop - cherryShR - m.yFrontFlapEnd);
    for (let i = 1; i <= 10; i++) {
      const t = (Math.PI / 2) * (i / 10);
      leftCherryPts.push([
        X(flapL - m.cherryLockW * Math.cos(t)),
        Y(yCherryTop - cherryShR - cherryArcH * Math.sin(t)),
      ]);
    }

    const rightCherryPts: Array<[number, number]> = [];
    for (let i = 1; i <= 10; i++) {
      const t = (Math.PI / 2) * (1 - i / 10);
      rightCherryPts.push([
        X(flapR + m.cherryLockW * Math.cos(t)),
        Y(yCherryTop - cherryShR - cherryArcH * Math.sin(t)),
      ]);
    }
    for (let i = 1; i <= 4; i++) {
      const ang = (Math.PI / 2) * (i / 4);
      rightCherryPts.push([
        X(flapR + m.cherryLockW - cherryShR + cherryShR * Math.cos(ang)),
        Y(yCherryTop - cherryShR + cherryShR * Math.sin(ang)),
      ]);
    }
    rightCherryPts.push([X(flapR), Y(yCherryTop)]);

    const cherryTuckPts: Array<[number, number]> = [
      [X(m.xBaseLeft), Y(m.yLidEnd)],
      [X(flapL), Y(m.yLidEnd)],
      ...leftCherryPts,
      ...rightCherryPts,
      [X(flapR), Y(m.yLidEnd)],
      [X(m.xBaseRight), Y(m.yLidEnd)],
    ];
    addPolyline(entities, 'CUT', cherryTuckPts, false);
    sampledTuck = cherryTuckPts;
    bleedTuck =
      flapL - m.cherryLockW >= m.xBaseLeft
        ? cherryTuckPts
        : [...leftCherryPts.slice(1), ...rightCherryPts.slice(0, -1)];
  } else {
    const tuckPts: Array<[number, number]> = [
      [X(m.xBaseLeft), Y(m.yLidEnd)],
      [X(flapL), Y(m.yLidEnd)],
      [X(flapL), Y(m.yFrontFlapEnd)],
      [X(tabL0), Y(m.yFrontFlapEnd)],
      [X(tabL0 + 0.8), Y(m.yFrontLockEnd)],
      [X(tabL1 - 0.8), Y(m.yFrontLockEnd)],
      [X(tabL1), Y(m.yFrontFlapEnd)],
      [X(tabR0), Y(m.yFrontFlapEnd)],
      [X(tabR0 + 0.8), Y(m.yFrontLockEnd)],
      [X(tabR1 - 0.8), Y(m.yFrontLockEnd)],
      [X(tabR1), Y(m.yFrontFlapEnd)],
      [X(flapR), Y(m.yFrontFlapEnd)],
      [X(flapR), Y(m.yLidEnd)],
      [X(m.xBaseRight), Y(m.yLidEnd)],
    ];
    const tuckRadii = [
      0,
      0,
      flapCornerR,
      1.2,
      tabTipR,
      tabTipR,
      1.2,
      1.2,
      tabTipR,
      tabTipR,
      1.2,
      flapCornerR,
      0,
      0,
    ];
    addFilletedPolyline(entities, 'CUT', tuckPts, tuckRadii, false);
    sampledTuck = sampleFilletedPolylinePoints(tuckPts, tuckRadii, false, 6);
    bleedTuck = sampledTuck;
  }

  // Right Lid Side Dust Flap -> Right Back Dust Flap -> Right Roll-End Side Wing
  const rightEarPts: Array<[number, number]> = [
    [X(m.xBaseRight), Y(m.yLidEnd)],
    [X(m.xBaseRight), Y(m.yLidEnd + earFrontClear)],
    [X(m.xBaseRight + m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
    [X(m.xBaseRight + m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
    [X(m.xBaseRight), Y(m.yBackEnd - earBackClear)],
    [X(m.xBaseRight), Y(m.yBackEnd)],
  ];
  const rightEarRadii = [0, 0, earTopCornerR, earBotCornerR, 0, 0];
  addFilletedPolyline(entities, 'CUT', rightEarPts, rightEarRadii, false);

  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.xBaseRight), Y(m.yBackEnd)],
      [X(m.xBaseRight), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseRight), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseRight), Y(outerWingTop)],
      [X(m.xRRoll1), Y(outerWingTop)],
      [X(m.xRRoll2), Y(innerWingTop)],
      [X(m.xRInnerEnd), Y(innerWingTop)],
      [X(m.xRInnerEnd), Y(tab1Y0)],
      [X(m.xRTab), Y(tab1Y0)],
      [X(m.xRTab), Y(tab1Y1)],
      [X(m.xRInnerEnd), Y(tab1Y1)],
      [X(m.xRInnerEnd), Y(tab2Y0)],
      [X(m.xRTab), Y(tab2Y0)],
      [X(m.xRTab), Y(tab2Y1)],
      [X(m.xRInnerEnd), Y(tab2Y1)],
      [X(m.xRInnerEnd), Y(innerWingBot)],
      [X(m.xRRoll2), Y(innerWingBot)],
      [X(m.xRRoll1), Y(outerWingBot)],
      [X(m.xBaseRight), Y(outerWingBot)],
      [X(m.xBaseRight), Y(m.yBaseBot)],
    ],
    [
      0,
      0,
      dustCornerR,
      dustCornerR,
      0,
      0,
      0,
      0,
      0,
      0.8,
      1.0,
      1.0,
      0.8,
      0.8,
      1.0,
      1.0,
      0.8,
      0,
      0,
      0,
      0,
      0,
    ],
    false
  );

  // Right Front Dust Flap -> Front Wall Bottom Edge -> Left Front Dust Flap
  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.xBaseRight), Y(m.yBaseBot)],
      [X(m.xBaseRight), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yFrontEnd)],
      [X(m.xBaseRight), Y(m.yFrontEnd)],
      [X(m.xBaseLeft), Y(m.yFrontEnd)],
      [X(m.xBaseLeft - m.dustW), Y(m.yFrontEnd)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseLeft), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseLeft), Y(m.yBaseBot)],
    ],
    [0, 0, dustCornerR, dustCornerR, 0, 0, dustCornerR, dustCornerR, 0, 0],
    false
  );

  // Left Roll-End Side Wing -> Left Back Dust Flap -> Left Lid Side Dust Flap
  addFilletedPolyline(
    entities,
    'CUT',
    [
      [X(m.xBaseLeft), Y(m.yBaseBot)],
      [X(m.xBaseLeft), Y(outerWingBot)],
      [X(m.xLRoll1), Y(outerWingBot)],
      [X(m.xLRoll2), Y(innerWingBot)],
      [X(m.xLInnerEnd), Y(innerWingBot)],
      [X(m.xLInnerEnd), Y(tab2Y1)],
      [X(m.xLTab), Y(tab2Y1)],
      [X(m.xLTab), Y(tab2Y0)],
      [X(m.xLInnerEnd), Y(tab2Y0)],
      [X(m.xLInnerEnd), Y(tab1Y1)],
      [X(m.xLTab), Y(tab1Y1)],
      [X(m.xLTab), Y(tab1Y0)],
      [X(m.xLInnerEnd), Y(tab1Y0)],
      [X(m.xLInnerEnd), Y(innerWingTop)],
      [X(m.xLRoll2), Y(innerWingTop)],
      [X(m.xLRoll1), Y(outerWingTop)],
      [X(m.xBaseLeft), Y(outerWingTop)],
      [X(m.xBaseLeft), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseLeft), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseLeft), Y(m.yBackEnd)],
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0.8,
      1.0,
      1.0,
      0.8,
      0.8,
      1.0,
      1.0,
      0.8,
      0,
      0,
      0,
      0,
      0,
      dustCornerR,
      dustCornerR,
      0,
      0,
    ],
    false
  );

  const leftEarPts: Array<[number, number]> = [
    [X(m.xBaseLeft), Y(m.yBackEnd)],
    [X(m.xBaseLeft), Y(m.yBackEnd - earBackClear)],
    [X(m.xBaseLeft - m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
    [X(m.xBaseLeft - m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
    [X(m.xBaseLeft), Y(m.yLidEnd + earFrontClear)],
    [X(m.xBaseLeft), Y(m.yLidEnd)],
  ];
  const leftEarRadii = [0, 0, earBotCornerR, earTopCornerR, 0, 0];
  addFilletedPolyline(entities, 'CUT', leftEarPts, leftEarRadii, false);

  // 2. 4 Rectangular Base Lock Slots + 2 Horizontal Front Wall Lock Slots (CUT layer)
  const slotLX = X(m.xBaseLeft + m.slotOffsetFromEdge);
  const slotRX = X(m.xBaseRight - m.slotOffsetFromEdge - m.slotW);
  const slot1Y = Y(baseMidY + m.slot1Z0);
  const slot2Y = Y(baseMidY + m.slot2Z0);
  addRect(entities, 'CUT', slotLX, slot1Y, m.slotW, m.slotLen);
  addRect(entities, 'CUT', slotLX, slot2Y, m.slotW, m.slotLen);
  addRect(entities, 'CUT', slotRX, slot1Y, m.slotW, m.slotLen);
  addRect(entities, 'CUT', slotRX, slot2Y, m.slotW, m.slotLen);

  // 2 Front Wall Lock Slots: vertical corner slots (Cherry Locks) OR horizontal lower slots (Front Lock Tabs)
  if (isCherry) {
    const cSlotY = Y(m.yBaseBot + m.cherrySlotCenterZ) - m.cherrySlotH / 2;
    addRect(
      entities,
      'CUT',
      X(-m.cherryHingeX + m.T / 2) - m.cherrySlotW / 2,
      cSlotY,
      m.cherrySlotW,
      m.cherrySlotH
    );
    addRect(
      entities,
      'CUT',
      X(m.cherryHingeX - m.T / 2) - m.cherrySlotW / 2,
      cSlotY,
      m.cherrySlotW,
      m.cherrySlotH
    );
  } else {
    const fSlotY = Y(m.yBaseBot + m.frontSlotDistFromBottom + m.T / 2) - m.frontSlotH / 2;
    addRect(
      entities,
      'CUT',
      X(-m.frontSlotCenterX) - m.frontSlotW / 2,
      fSlotY,
      m.frontSlotW,
      m.frontSlotH
    );
    addRect(
      entities,
      'CUT',
      X(m.frontSlotCenterX) - m.frontSlotW / 2,
      fSlotY,
      m.frontSlotW,
      m.frontSlotH
    );
  }

  // 3. CREASE Lines
  // Horizontal creases: Front wall, Base top, Back wall / Lid hinge, Lid / Front Tuck hinge
  addLine(entities, 'CREASE', X(m.xBaseLeft), Y(m.yBaseBot), X(m.xBaseRight), Y(m.yBaseBot));
  addLine(entities, 'CREASE', X(m.xBaseLeft), Y(m.yBaseTop), X(m.xBaseRight), Y(m.yBaseTop));
  addLine(entities, 'CREASE', X(m.xBaseLeft), Y(m.yBackEnd), X(m.xBaseRight), Y(m.yBackEnd));
  addLine(entities, 'CREASE', X(flapL), Y(m.yLidEnd), X(flapR), Y(m.yLidEnd));
  if (isCherry) {
    addLine(entities, 'CREASE', X(flapL), Y(yCherryTop), X(flapL), Y(m.yFrontFlapEnd));
    addLine(entities, 'CREASE', X(flapR), Y(yCherryTop), X(flapR), Y(m.yFrontFlapEnd));
  } else {
    addLine(entities, 'CREASE', X(tabL0), Y(m.yFrontFlapEnd), X(tabL1), Y(m.yFrontFlapEnd));
    addLine(entities, 'CREASE', X(tabR0), Y(m.yFrontFlapEnd), X(tabR1), Y(m.yFrontFlapEnd));
  }

  // Vertical creases: Base side walls & double-crease Roll-Over Bridge scores
  addLine(entities, 'CREASE', X(m.xBaseLeft), Y(outerWingTop), X(m.xBaseLeft), Y(outerWingBot));
  addLine(entities, 'CREASE', X(m.xBaseRight), Y(outerWingTop), X(m.xBaseRight), Y(outerWingBot));
  addLine(entities, 'CREASE', X(m.xLRoll1), Y(outerWingTop), X(m.xLRoll1), Y(outerWingBot));
  addLine(entities, 'CREASE', X(m.xLRoll2), Y(innerWingTop), X(m.xLRoll2), Y(innerWingBot));
  addLine(entities, 'CREASE', X(m.xRRoll1), Y(outerWingTop), X(m.xRRoll1), Y(outerWingBot));
  addLine(entities, 'CREASE', X(m.xRRoll2), Y(innerWingTop), X(m.xRRoll2), Y(innerWingBot));

  // Wall Dust Flap & Lid Side Dust Flap hinge scores
  addLine(
    entities,
    'CREASE',
    X(m.xBaseLeft),
    Y(m.yBaseBot + m.dustInsetTop),
    X(m.xBaseLeft),
    Y(m.yFrontEnd)
  );
  addLine(
    entities,
    'CREASE',
    X(m.xBaseRight),
    Y(m.yBaseBot + m.dustInsetTop),
    X(m.xBaseRight),
    Y(m.yFrontEnd)
  );
  addLine(
    entities,
    'CREASE',
    X(m.xBaseLeft),
    Y(m.yBackEnd + m.dustInsetTop),
    X(m.xBaseLeft),
    Y(m.yBaseTop - m.dustInsetTop)
  );
  addLine(
    entities,
    'CREASE',
    X(m.xBaseRight),
    Y(m.yBackEnd + m.dustInsetTop),
    X(m.xBaseRight),
    Y(m.yBaseTop - m.dustInsetTop)
  );
  addLine(
    entities,
    'CREASE',
    X(m.xBaseLeft),
    Y(m.yLidEnd + earFrontClear),
    X(m.xBaseLeft),
    Y(m.yBackEnd - earBackClear)
  );
  addLine(
    entities,
    'CREASE',
    X(m.xBaseRight),
    Y(m.yLidEnd + earFrontClear),
    X(m.xBaseRight),
    Y(m.yBackEnd - earBackClear)
  );

  // 4. Optional Preview Window Cutout on Top Lid or Front Wall
  if (params.windowEnabled) {
    const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (activePanel === 'top') {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        cx,
        Y((m.yLidEnd + m.yBackEnd) / 2),
        m.baseW,
        m.lidDepth,
        false,
        true
      );
    } else {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        cx,
        Y((m.yBaseBot + m.yFrontEnd) / 2),
        m.baseW,
        m.wallH,
        false,
        true
      );
    }
  }

  const sampledRightEar = sampleFilletedPolylinePoints(rightEarPts, rightEarRadii, false, 7);
  const sampledLeftEar = sampleFilletedPolylinePoints(leftEarPts, leftEarRadii, false, 7);

  // Clean outer silhouette envelope (skips narrow hairline relief slits for clean Bleed & Wrap contours)
  const bleedEnvelope: Array<[number, number]> = [
    ...bleedTuck,
    [X(m.xBaseRight + m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
    [X(m.xBaseRight + m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
    [X(m.xBaseRight + m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
    [X(m.xBaseRight + m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
    [X(m.xRInnerEnd), Y(innerWingTop)],
    [X(m.xRTab), Y(tab1Y0)],
    [X(m.xRTab), Y(tab2Y1)],
    [X(m.xRInnerEnd), Y(innerWingBot)],
    [X(m.xBaseRight + m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
    [X(m.xBaseRight + m.dustW), Y(m.yFrontEnd)],
    [X(m.xBaseLeft - m.dustW), Y(m.yFrontEnd)],
    [X(m.xBaseLeft - m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
    [X(m.xLInnerEnd), Y(innerWingBot)],
    [X(m.xLTab), Y(tab2Y1)],
    [X(m.xLTab), Y(tab1Y0)],
    [X(m.xLInnerEnd), Y(innerWingTop)],
    [X(m.xBaseLeft - m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
    [X(m.xBaseLeft - m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
    [X(m.xBaseLeft - m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
    [X(m.xBaseLeft - m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
  ];

  // 5. Optional Bleed Contour (hugs the stepped REFT blank perimeter)
  if (params.bleed > 0) {
    const bleedPoly = offsetPolygonOutward(bleedEnvelope, params.bleed);
    addPolyline(entities, 'BLEED', bleedPoly, true);
  }

  const leftBoundX = Math.min(
    m.xLTab,
    isCherry ? -(m.cherryHingeX + m.cherryLockW) : m.xLTab
  );
  const rightBoundX = Math.max(
    m.xRTab,
    isCherry ? m.cherryHingeX + m.cherryLockW : m.xRTab
  );

  // 6. Labels & Dimensions
  addText(
    entities,
    'DIMENSIONS',
    cx,
    Y(m.yFrontLockEnd) - 24,
    `REFT-01 · ROLL-END FRONT TUCK BOX (${isCherry ? 'CHERRY LOCKS · CBPB 036' : 'FEFCO 0427'}) · INNER ${formatDim(m.innerL, unit, 1)} × ${formatDim(m.innerW, unit, 1)} × ${formatDim(m.innerH, unit, 1)} ${unit}`,
    3.8,
    'center'
  );
  addDim(
    entities,
    X(leftBoundX),
    Y(m.yFrontLockEnd),
    X(rightBoundX),
    Y(m.yFrontLockEnd),
    -14,
    `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(rightBoundX),
    Y(m.yFrontLockEnd),
    X(rightBoundX),
    Y(m.yFrontEnd),
    14,
    `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(m.xBaseLeft),
    Y(m.yFrontEnd),
    X(m.xBaseRight),
    Y(m.yFrontEnd),
    8,
    `FRONT: ${formatDim(m.baseW, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(m.xBaseLeft),
    Y(m.yBaseTop),
    X(m.xBaseLeft),
    Y(m.yBaseBot),
    -6,
    `DEPTH: ${formatDim(m.baseD, unit, 1)} ${unit}`
  );

  if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
    const baseMidY = Y((m.yBaseTop + m.yBaseBot) / 2);
    activeGizmoCollector.dimensions.push(
      {
        id: 'length',
        label: 'L',
        axis: 'x',
        x1: X(m.xBaseLeft),
        y1: baseMidY,
        x2: X(m.xBaseRight),
        y2: baseMidY,
        offset: 0,
        sign: 1,
        scale: 2,
        min: 30,
        max: 600,
      },
      {
        id: 'width',
        label: 'W',
        axis: 'y',
        x1: cx,
        y1: Y(m.yBaseTop),
        x2: cx,
        y2: Y(m.yBaseBot),
        offset: 0,
        sign: 1,
        scale: 2,
        min: 30,
        max: 600,
      },
      {
        id: 'height',
        label: 'H',
        axis: 'y',
        x1: X(m.xBaseRight),
        y1: Y(m.yBaseBot),
        x2: X(m.xBaseRight),
        y2: Y(m.yFrontEnd),
        offset: 0,
        sign: 1,
        scale: 1,
        min: 15,
        max: 350,
      }
    );
  }

  const clipPolygon: Array<[number, number]> = [
    ...sampledTuck,
    ...sampledRightEar.slice(1),
    [X(m.xBaseRight + m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
    [X(m.xBaseRight + m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
    [X(m.xBaseRight), Y(outerWingTop)],
    [X(m.xRRoll1), Y(outerWingTop)],
    [X(m.xRRoll2), Y(innerWingTop)],
    [X(m.xRInnerEnd), Y(innerWingTop)],
    [X(m.xRTab), Y(tab1Y0)],
    [X(m.xRTab), Y(tab2Y1)],
    [X(m.xRInnerEnd), Y(innerWingBot)],
    [X(m.xRRoll2), Y(innerWingBot)],
    [X(m.xRRoll1), Y(outerWingBot)],
    [X(m.xBaseRight), Y(outerWingBot)],
    [X(m.xBaseRight + m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
    [X(m.xBaseRight + m.dustW), Y(m.yFrontEnd)],
    [X(m.xBaseLeft - m.dustW), Y(m.yFrontEnd)],
    [X(m.xBaseLeft - m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
    [X(m.xBaseLeft), Y(outerWingBot)],
    [X(m.xLRoll1), Y(outerWingBot)],
    [X(m.xLRoll2), Y(innerWingBot)],
    [X(m.xLInnerEnd), Y(innerWingBot)],
    [X(m.xLTab), Y(tab2Y1)],
    [X(m.xLTab), Y(tab1Y0)],
    [X(m.xLInnerEnd), Y(innerWingTop)],
    [X(m.xLRoll2), Y(innerWingTop)],
    [X(m.xLRoll1), Y(outerWingTop)],
    [X(m.xBaseLeft), Y(outerWingTop)],
    [X(m.xBaseLeft - m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
    [X(m.xBaseLeft - m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
    ...sampledLeftEar,
  ];

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  return {
    entities,
    bounds: {
      minX: X(leftBoundX) - params.bleed,
      minY: Y(m.yFrontLockEnd) - params.bleed,
      maxX: X(rightBoundX) + params.bleed,
      maxY: Y(m.yFrontEnd) + params.bleed,
    },
    wrapPlacement: {
      targetId: 'carton',
      centerX: cx,
      centerY: cy,
      width: m.totalW,
      height: m.totalH,
      outline: clipPolygon,
    },
    summary: {
      id: 'REFT-01',
      code: 'REFT-01',
      name: 'Roll-End Front Tuck Box',
      innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
      outerDimensions: { l: m.baseW, w: m.baseD, h: m.wallH + m.T },
      flatBlankWidth: m.totalW,
      flatBlankHeight: m.totalH,
      creaseOffset: m.rollBridge,
      vGrooveKerf: 0,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: (m.totalW * m.totalH) / 1_000_000,
      notes: isCherry
        ? `Roll-End Front Tuck (Cherry Locks) · T=${formatDim(m.T, unit, 2)}${unit} · 4 locked wall dust flaps, roll-end wings (4 base slots) & 2 curved side cherry locks (2 vertical front slots)`
        : `FEFCO 0427 mailer · T=${formatDim(m.T, unit, 2)}${unit} · 4 locked wall dust flaps, roll-end wings (4 base slots) & 2 front locking tabs (2 front slots)`,
    },
  };
}

/**
 * Generates a 1-piece Folding Gable Box (Carry Handle Top + Triangular Lock Ends + Crash/Snap Base)
 * with optional Front or Sloped-Roof Die-Cut Preview Window.
 */
function buildGableBox(
  originX: number,
  originY: number,
  params: BoxParams
): {
  entities: CadEntity[];
  summary: ComponentSummary;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  wrapPlacement: WrapPlacement;
} {
  const entities: CadEntity[] = [];
  const m = computeGableMetrics(params);
  const unit = params.unit;
  const cx = originX + m.totalW / 2;
  const cy = originY + m.totalH / 2;
  const X = (v: number) => cx + v;
  const Y = (v: number) => cy + v;

  const frontMidX = (m.x1 + m.x2) / 2;
  const rightMidX = (m.x2 + m.x3) / 2;
  const backMidX = (m.x3 + m.x4) / 2;
  const leftMidX = (m.x4 + m.x5) / 2;

  const addMainTopLoop = (panelL: number, panelR: number): Array<[number, number]> => {
    const ridgeL = panelL + m.roofTaper;
    const ridgeR = panelR - m.roofTaper;
    const hornBaseY = m.yRidgeTop - m.hornShoulderH;
    const pts: Array<[number, number]> = [
      [X(panelL), Y(m.yEavesTop)],
      [X(ridgeL), Y(m.yRidgeTop)],
      [X(ridgeL), Y(hornBaseY)],
      [X(ridgeL - m.earStepOut), Y(m.yHandleTop)],
      [X(ridgeL + m.notchInset), Y(m.yHandleBar)],
      [X(ridgeR - m.notchInset), Y(m.yHandleBar)],
      [X(ridgeR + m.earStepOut), Y(m.yHandleTop)],
      [X(ridgeR), Y(hornBaseY)],
      [X(ridgeR), Y(m.yRidgeTop)],
      [X(panelR), Y(m.yEavesTop)],
    ];
    const radii = [0, 0, 1.8, 3.8, 2.2, 2.2, 3.8, 1.8, 0, 0];
    addFilletedPolyline(entities, 'CUT', pts, radii, false);
    return sampleFilletedPolylinePoints(pts, radii, false, 6);
  };

  // 1. Top Roofs & Side Triangles (Front, Right, Back, Left)
  const frontTopPts = addMainTopLoop(m.x1, m.x2);

  const rightTriPts: Array<[number, number]> = [
    [X(m.x2), Y(m.yEavesTop)],
    [X(rightMidX), Y(m.yEavesTop - m.triApexH)],
    [X(m.x3), Y(m.yEavesTop)],
  ];
  const triRadii = [0, m.triApexR, 0];
  addFilletedPolyline(entities, 'CUT', rightTriPts, triRadii, false);
  const sampledRightTri = sampleFilletedPolylinePoints(rightTriPts, triRadii, false, 7);

  const backTopPts = addMainTopLoop(m.x3, m.x4);

  const leftTriPts: Array<[number, number]> = [
    [X(m.x4), Y(m.yEavesTop)],
    [X(leftMidX), Y(m.yEavesTop - m.triApexH)],
    [X(m.x5), Y(m.yEavesTop)],
  ];
  addFilletedPolyline(entities, 'CUT', leftTriPts, triRadii, false);
  const sampledLeftTri = sampleFilletedPolylinePoints(leftTriPts, triRadii, false, 7);

  // Far-right vertical cut edge of Left wall + bottom flaps right-to-left + far-left glue flap
  const notchMid3 = m.x4 - m.botNotchApexOffsetFromRight;
  const notchL3 = notchMid3 - m.botNotchSpan * 0.5;
  const notchR3 = notchMid3 + m.botNotchSpan * 0.5;

  const notchMid1 = m.x2 - m.botNotchApexOffsetFromRight;
  const notchL1 = notchMid1 - m.botNotchSpan * 0.5;
  const notchR1 = notchMid1 + m.botNotchSpan * 0.5;

  const botOutlinePts: Array<[number, number]> = [
    [X(m.x5), Y(m.yEavesTop)],
    [X(m.x5), Y(m.yBotCrease)],
    [X(m.x5 - m.botSideChamfer), Y(m.yBotSideEdge)],
    [X(m.x4 + 0.8), Y(m.yBotSideEdge)],
    [X(m.x4 + 0.4), Y(m.yBotCrease)],
    [X(m.x4), Y(m.yBotCrease)],
    [X(m.x4 - 0.3), Y(m.yBotMainEdge)],
    [X(notchR3), Y(m.yBotMainEdge)],
    [X(notchMid3), Y(m.yBotMainEdge - m.botNotchDepth)],
    [X(notchL3), Y(m.yBotMainEdge)],
    [X(m.x3 + 0.3), Y(m.yBotMainEdge)],
    [X(m.x3), Y(m.yBotCrease)],
    [X(m.x3 - m.botSideChamfer), Y(m.yBotSideEdge)],
    [X(m.x2 + 0.8), Y(m.yBotSideEdge)],
    [X(m.x2 + 0.4), Y(m.yBotCrease)],
    [X(m.x2), Y(m.yBotCrease)],
    [X(m.x2 - 0.3), Y(m.yBotMainEdge)],
    [X(notchR1), Y(m.yBotMainEdge)],
    [X(notchMid1), Y(m.yBotMainEdge - m.botNotchDepth)],
    [X(notchL1), Y(m.yBotMainEdge)],
    [X(m.x1 + 0.3), Y(m.yBotMainEdge)],
    [X(m.x1), Y(m.yBotCrease)],
    ...(m.glueLap > 0
      ? ([
          [X(m.x0), Y(m.yBotCrease - m.glueTaper)],
          [X(m.x0), Y(m.yEavesTop + m.glueTaper)],
        ] as Array<[number, number]>)
      : []),
    [X(m.x1), Y(m.yEavesTop)],
  ];
  addPolyline(entities, 'CUT', botOutlinePts, false);

  // 2. Internal Cutouts: 2 Pill Handle Holes, 2 End Lock Slits, and optional Preview Window
  for (const hCx of [frontMidX, backMidX]) {
    const hw = m.handHoleW / 2;
    const hh = m.handHoleH / 2;
    const hCy = m.yRidgeTop - m.handHoleCenterOffset;
    addFilletedPolyline(
      entities,
      'CUT',
      [
        [X(hCx - hw), Y(hCy - hh)],
        [X(hCx + hw), Y(hCy - hh)],
        [X(hCx + hw), Y(hCy + hh)],
        [X(hCx - hw), Y(hCy + hh)],
      ],
      [m.handHoleR, m.handHoleR, m.handHoleR, m.handHoleR],
      true
    );
  }

  for (const sCx of [rightMidX, leftMidX]) {
    const slotY = m.yEavesTop - m.triSlotDistFromEaves - m.triSlotH / 2;
    addRect(entities, 'CUT', X(sCx - m.triSlotW / 2), Y(slotY), m.triSlotW, m.triSlotH);
  }

  if (params.windowEnabled) {
    const activePanel = params.windowPanel ?? getDefaultWindowPanel(params.style);
    if (activePanel === 'top') {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        X(frontMidX),
        Y((m.yRidgeTop + m.yEavesTop) / 2),
        m.ridgeW,
        m.gableSlant,
        false,
        true
      );
    } else {
      addPreviewWindowEntity(
        entities,
        'CUT',
        params,
        X(frontMidX),
        Y((m.yEavesTop + m.yBotCrease) / 2),
        m.pMain,
        m.bodyH,
        false,
        true
      );
    }
  }

  // 3. CREASE Lines
  // Vertical body panel creases
  if (m.glueLap > 0) {
    addLine(entities, 'CREASE', X(m.x1), Y(m.yEavesTop), X(m.x1), Y(m.yBotCrease));
  }
  addLine(entities, 'CREASE', X(m.x2), Y(m.yEavesTop), X(m.x2), Y(m.yBotCrease));
  addLine(entities, 'CREASE', X(m.x3), Y(m.yEavesTop), X(m.x3), Y(m.yBotCrease));
  addLine(entities, 'CREASE', X(m.x4), Y(m.yEavesTop), X(m.x4), Y(m.yBotCrease));

  // Horizontal eaves & bottom creases
  addLine(entities, 'CREASE', X(m.x1), Y(m.yEavesTop), X(m.x5), Y(m.yEavesTop));
  addLine(entities, 'CREASE', X(m.x1), Y(m.yBotCrease), X(m.x5), Y(m.yBotCrease));

  // Horizontal ridge handle creases
  addLine(
    entities,
    'CREASE',
    X(m.x1 + m.roofTaper),
    Y(m.yRidgeTop),
    X(m.x2 - m.roofTaper),
    Y(m.yRidgeTop)
  );
  addLine(
    entities,
    'CREASE',
    X(m.x3 + m.roofTaper),
    Y(m.yRidgeTop),
    X(m.x4 - m.roofTaper),
    Y(m.yRidgeTop)
  );

  // Diagonal 45° crash-lock bottom creases on Main Panels 1 & 3 (matching reference dieline)
  addLine(
    entities,
    'CREASE',
    X(m.x2),
    Y(m.yBotCrease),
    X(notchMid1),
    Y(m.yBotMainEdge - m.botNotchDepth)
  );
  addLine(
    entities,
    'CREASE',
    X(m.x4),
    Y(m.yBotCrease),
    X(notchMid3),
    Y(m.yBotMainEdge - m.botNotchDepth)
  );

  // 4. Outer Bleed Contour
  const clipPolygon: Array<[number, number]> = [
    ...frontTopPts,
    ...sampledRightTri.slice(1),
    ...backTopPts.slice(1),
    ...sampledLeftTri.slice(1),
    ...botOutlinePts.slice(1),
  ];

  if (params.bleed > 0) {
    const bleedPoly = offsetPolygonOutward(clipPolygon, params.bleed);
    addPolyline(entities, 'BLEED', bleedPoly, true);
  }

  // 5. Dimensions & Header
  const sheetTopY = Math.min(m.yHandleTop, m.yEavesTop - m.triApexH);
  addText(
    entities,
    'DIMENSIONS',
    cx,
    Y(sheetTopY) - 24,
    `GABLE-01 · FOLDING GABLE CARRY BOX · INNER ${formatDim(m.innerL, unit, 1)} × ${formatDim(m.innerW, unit, 1)} × ${formatDim(m.innerH, unit, 1)} ${unit}`,
    3.8,
    'center'
  );
  addDim(
    entities,
    X(m.x0),
    Y(sheetTopY),
    X(m.x5),
    Y(sheetTopY),
    -14,
    `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(m.x5),
    Y(sheetTopY),
    X(m.x5),
    Y(m.yBotMainEdge),
    14,
    `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(m.x1),
    Y(m.yEavesTop),
    X(m.x2),
    Y(m.yEavesTop),
    6,
    `FRONT: ${formatDim(m.pMain, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(m.x2),
    Y(m.yEavesTop),
    X(m.x3),
    Y(m.yEavesTop),
    6,
    `SIDE: ${formatDim(m.pSide, unit, 1)} ${unit}`
  );
  addDim(
    entities,
    X(m.x0),
    Y(m.yEavesTop),
    X(m.x0),
    Y(m.yBotCrease),
    -12,
    `WALL H: ${formatDim(m.bodyH, unit, 1)} ${unit}`
  );

  if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
    const midGableY = Y((m.yEavesTop + m.yBotCrease) / 2);
    activeGizmoCollector.dimensions.push(
      {
        id: 'length',
        label: 'L',
        axis: 'x',
        x1: X(m.x1),
        y1: midGableY,
        x2: X(m.x2),
        y2: midGableY,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 40,
        max: 600,
      },
      {
        id: 'width',
        label: 'W',
        axis: 'x',
        x1: X(m.x2),
        y1: midGableY,
        x2: X(m.x3),
        y2: midGableY,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 30,
        max: 450,
      },
      {
        id: 'height',
        label: 'H',
        axis: 'y',
        x1: X(m.x0),
        y1: Y(m.yEavesTop),
        x2: X(m.x0),
        y2: Y(m.yBotCrease),
        offset: 0,
        sign: 1,
        scale: 1,
        min: 30,
        max: 500,
      }
    );
  }

  const { cutLengthMm, creaseLengthMm } = measureLengths(entities);

  return {
    entities,
    bounds: {
      minX: X(m.x0) - params.bleed,
      minY: Y(sheetTopY) - params.bleed,
      maxX: X(m.x5) + params.bleed,
      maxY: Y(m.yBotMainEdge) + params.bleed,
    },
    wrapPlacement: {
      targetId: 'carton',
      centerX: cx,
      centerY: cy,
      width: m.totalW,
      height: m.totalH,
      outline: clipPolygon,
    },
    summary: {
      id: 'GABLE-01',
      code: 'GABLE-01',
      name: 'Gable Carry Box',
      innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
      outerDimensions: {
        l: m.innerL + 2 * m.T,
        w: m.innerW + 2 * m.T,
        h: m.innerH + m.gableRise + m.handleH,
      },
      flatBlankWidth: m.totalW,
      flatBlankHeight: m.totalH,
      creaseOffset: m.T,
      vGrooveKerf: 0,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: (m.totalW * m.totalH) / 1_000_000,
      notes: `1-piece folding gable box · T=${formatDim(m.T, unit, 2)}${unit} · pill carry handle with notched locking ears, end-wall lock slits & crash-lock base`,
    },
  };
}

function measureLengths(entities: CadEntity[]): { cutLengthMm: number; creaseLengthMm: number } {
  let cutLengthMm = 0;
  let creaseLengthMm = 0;
  for (const e of entities) {
    if (e.kind === 'line') {
      const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
      if (e.layer === 'CUT' || e.layer === 'WRAP_CUT') cutLengthMm += len;
      if (e.layer === 'CREASE' || e.layer === 'FOLD' || e.layer === 'V_GROOVE') creaseLengthMm += len;
    } else if (e.kind === 'arc') {
      const sweep = Math.abs(e.endAngle - e.startAngle);
      const len = e.r * sweep;
      if (e.layer === 'CUT' || e.layer === 'WRAP_CUT') cutLengthMm += len;
    } else if (e.kind === 'circle') {
      const len = 2 * Math.PI * e.r;
      if (e.layer === 'CUT' || e.layer === 'WRAP_CUT') cutLengthMm += len;
    }
  }
  return { cutLengthMm, creaseLengthMm };
}

function computeEntityBounds(entities: CadEntity[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const e of entities) {
    if (e.kind === 'line') {
      expand(e.x1, e.y1);
      expand(e.x2, e.y2);
    } else if (e.kind === 'arc' || e.kind === 'circle') {
      expand(e.cx - e.r, e.cy - e.r);
      expand(e.cx + e.r, e.cy + e.r);
    } else if (e.kind === 'dimension') {
      expand(e.x1, e.y1);
      expand(e.x2, e.y2);
      const dx = e.x2 - e.x1;
      const dy = e.y2 - e.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      expand(e.x1 + nx * e.offset, e.y1 + ny * e.offset);
      expand(e.x2 + nx * e.offset, e.y2 + ny * e.offset);
    } else if (e.kind === 'text') {
      expand(e.x, e.y);
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 100, maxY: 100, width: 100, height: 100 };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Adds a production ISO/ANSI Engineering Title Block & Sheet Border around all geometry.
 */
function buildTitleBlock(
  geomBounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number },
  params: BoxParams,
  components: ComponentSummary[]
): { entities: CadEntity[]; sheetBounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number } } {
  const entities: CadEntity[] = [];
  const unit = params.unit;
  const padLeft = 30;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 65; // room for title block strip

  const sx0 = geomBounds.minX - padLeft;
  const sy0 = geomBounds.minY - padTop;
  const sx1 = Math.max(geomBounds.maxX + padRight, sx0 + 360);
  const sy1 = geomBounds.maxY + padBottom;

  // Outer Technical Drawing Sheet Border
  addRect(entities, 'TITLE_BLOCK', sx0, sy0, sx1 - sx0, sy1 - sy0);
  addRect(entities, 'TITLE_BLOCK', sx0 + 3, sy0 + 3, sx1 - sx0 - 6, sy1 - sy0 - 6);

  // Title Block Grid (Bottom Right)
  const tbH = 38;
  const tbW = Math.min(sx1 - sx0 - 6, 260);
  const tx0 = sx1 - 3 - tbW;
  const ty0 = sy1 - 3 - tbH;
  const tx1 = sx1 - 3;
  const ty1 = sy1 - 3;

  addRect(entities, 'TITLE_BLOCK', tx0, ty0, tbW, tbH);
  addLine(entities, 'TITLE_BLOCK', tx0, ty0 + 13, tx1, ty0 + 13);
  addLine(entities, 'TITLE_BLOCK', tx0, ty0 + 25, tx1, ty0 + 25);
  addLine(entities, 'TITLE_BLOCK', tx0 + tbW * 0.56, ty0, tx0 + tbW * 0.56, ty1);
  addLine(entities, 'TITLE_BLOCK', tx0 + tbW * 0.78, ty0 + 13, tx0 + tbW * 0.78, ty1);

  addText(entities, 'TITLE_BLOCK', tx0 + 4, ty0 + 5.5, params.partName.toUpperCase(), 4.0, 'left');
  addText(entities, 'TITLE_BLOCK', tx0 + 4, ty0 + 10.5, `DWG NO: ${params.partNumber}`, 3.0, 'left');
  addText(entities, 'TITLE_BLOCK', tx0 + tbW * 0.56 + 4, ty0 + 5.5, `STYLE: ${params.style.toUpperCase()}`, 3.0, 'left');
  addText(entities, 'TITLE_BLOCK', tx0 + tbW * 0.56 + 4, ty0 + 10.5, `UNITS: ${unit.toUpperCase()} (SCALE 1:1)`, 3.0, 'left');

  addText(entities, 'TITLE_BLOCK', tx0 + 4, ty0 + 18.5, `MATL: ${params.materialLabel}`, 2.6, 'left');
  addText(
    entities,
    'TITLE_BLOCK',
    tx0 + 4,
    ty0 + 22.5,
    `THICKNESS T=${formatDim(params.boardThickness, unit, 2)}${unit} · ${params.creaseMethod === 'v-groove' ? `V-GROOVE ${params.vGrooveAngle}°` : `DOUBLE CREASE K=${params.kFactor}`}`,
    2.5,
    'left'
  );

  addText(entities, 'TITLE_BLOCK', tx0 + tbW * 0.56 + 4, ty0 + 18.5, `CLEARANCE`, 2.4, 'left');
  addText(entities, 'TITLE_BLOCK', tx0 + tbW * 0.56 + 4, ty0 + 22.5, `${formatDim(params.fitClearance, unit, 2)} ${unit}/SIDE`, 2.7, 'left');
  addText(entities, 'TITLE_BLOCK', tx0 + tbW * 0.78 + 4, ty0 + 18.5, `WRAP T`, 2.4, 'left');
  addText(entities, 'TITLE_BLOCK', tx0 + tbW * 0.78 + 4, ty0 + 22.5, `${formatDim(params.wrapThickness, unit, 2)} ${unit}`, 2.7, 'left');

  addText(
    entities,
    'TITLE_BLOCK',
    tx0 + 4,
    ty0 + 31.5,
    `COMPONENTS: ${components.map((c) => c.code).join(', ')}`,
    2.6,
    'left'
  );
  addText(
    entities,
    'TITLE_BLOCK',
    tx0 + tbW * 0.56 + 4,
    ty0 + 31.5,
    `CAD LAYERS`,
    2.4,
    'left'
  );
  addText(
    entities,
    'TITLE_BLOCK',
    tx0 + tbW * 0.78 + 4,
    ty0 + 31.5,
    `REV A · PROD`,
    2.5,
    'left'
  );

  // Layer Legend strip at bottom left of sheet
  const lx0 = sx0 + 8;
  const ly0 = sy1 - 24;
  addText(entities, 'TITLE_BLOCK', lx0, ly0, 'PRODUCTION LAYER SCHEDULE:', 2.8, 'left');
  addText(
    entities,
    'TITLE_BLOCK',
    lx0,
    ly0 + 5.5,
    'CUT (RED) · CREASE (BLUE) · FOLD (VIOLET) · V_GROOVE (CYAN) · WRAP_CUT (AMBER) · ADVERT_ZONE (GREEN) · BLEED (MAGENTA)',
    2.4,
    'left'
  );

  return {
    entities,
    sheetBounds: {
      minX: sx0,
      minY: sy0,
      maxX: sx1,
      maxY: sy1,
      width: sx1 - sx0,
      height: sy1 - sy0,
    },
  };
}

export function generateRigidBoxDieline(params: BoxParams, scope: PartScope = 'all'): GeneratedDieline {
  const entities: CadEntity[] = [];
  const components: ComponentSummary[] = [];
  const wrapPlacements: WrapPlacement[] = [];
  const gizmos: DielineGizmoAnchors = { dimensions: [] };
  activeGizmoCollector = gizmos;
  try {
  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;
  const partGap = 48;

  const isVGroove = params.creaseMethod === 'v-groove';
  const vGrooveDepth = Math.max(0.2, T - params.vGrooveWeb);
  const vGrooveKerf = isVGroove
    ? 2 * vGrooveDepth * Math.tan(((params.vGrooveAngle / 2) * Math.PI) / 180)
    : 0;
  const bendAllowance = (Math.PI / 2) * params.kFactor * T;
  const lidInnerOffset = T + wT + clear;

  let cursorX = 0;

  if (params.style === 'telescoping') {
    // 1. Base Tray (East-West glue flaps fold inside North/South walls)
    if (scope === 'all' || scope === 'primary') {
      const base = buildRigidTray({
        originX: cursorX,
        originY: 0,
        innerL: params.length,
        innerW: params.width,
        innerH: params.height,
        params,
        partCode: 'BASE-01',
        partTitle: 'Base Rigid Tray',
        flapOrientation: 'east-west',
        wrapTarget: 'base',
      });
      entities.push(...base.entities);
      components.push(base.summary);
      if (base.wrapPlacement) wrapPlacements.push(base.wrapPlacement);
      cursorX = base.bounds.maxX + partGap;
    }

    // 2. Telescoping Lid (North-South glue flaps fold inside East/West walls!)
    // Lid Length (L) adds +2*T so folded N/S glue flaps clear Base East/West walls with exact fitClearance
    if (scope === 'all' || scope === 'secondary') {
      const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
      const lidInnerW = params.width + 2 * lidInnerOffset;
      const lid = buildRigidTray({
        originX: cursorX,
        originY: 0,
        innerL: lidInnerL,
        innerW: lidInnerW,
        innerH: params.lidHeight,
        params,
        partCode: 'LID-01',
        partTitle: 'Telescoping Lid',
        flapOrientation: 'north-south',
        wrapTarget: 'lid',
      });
      entities.push(...lid.entities);
      components.push(lid.summary);
      if (lid.wrapPlacement) wrapPlacements.push(lid.wrapPlacement);
    }
  } else if (params.style === 'shoulder') {
    // Neck / Shoulder Rigid Box:
    // Base uses East-West flaps (2*T inside N/S walls), Lid uses North-South flaps (2*T inside E/W walls).
    // Both Base & Lid share identical outer dimensions so they meet flush externally and clear Neck + folded flaps internally!
    const neckWrapClear = wT + clear * 0.5;
    const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
    const baseInnerH = params.height;
    const lidInnerH = params.lidHeight;
    const neckH = Math.max(15, baseInnerH + params.shoulderReveal + lidInnerH - 2.5);

    if (scope === 'all' || scope === 'primary') {
      const base = buildRigidTray({
        originX: cursorX,
        originY: 0,
        innerL: baseInnerL,
        innerW: baseInnerW,
        innerH: baseInnerH,
        params,
        partCode: 'BASE-01',
        partTitle: 'Shoulder Base Tray',
        flapOrientation: 'east-west',
        wrapTarget: 'base',
      });
      entities.push(...base.entities);
      components.push(base.summary);
      if (base.wrapPlacement) wrapPlacements.push(base.wrapPlacement);
      cursorX = base.bounds.maxX + partGap;
    }

    if (scope === 'all' || scope === 'secondary') {
      const lid = buildRigidTray({
        originX: cursorX,
        originY: 0,
        innerL: baseInnerL,
        innerW: baseInnerW,
        innerH: lidInnerH,
        params,
        partCode: 'LID-01',
        partTitle: 'Flush Shoulder Lid',
        flapOrientation: 'north-south',
        wrapTarget: 'lid',
      });
      entities.push(...lid.entities);
      components.push(lid.summary);
      if (lid.wrapPlacement) wrapPlacements.push(lid.wrapPlacement);
      cursorX = lid.bounds.maxX + partGap;
    }

    if (scope === 'all' || scope === 'tertiary') {
      const neck = buildRigidTray({
        originX: cursorX,
        originY: 0,
        innerL: params.length,
        innerW: params.width,
        innerH: neckH,
        params,
        partCode: 'NECK-01',
        partTitle: 'Inner Shoulder Collar',
        flapOrientation: 'east-west',
        wrapTarget: 'neck',
      });
      entities.push(...neck.entities);
      components.push(neck.summary);
      if (neck.wrapPlacement) wrapPlacements.push(neck.wrapPlacement);
    }
  } else if (params.style === 'magnetic') {
    const trayOuterL = params.length + 2 * T;
    const trayOuterW = params.width + 2 * T;
    const trayOuterH = params.height + T;

    if (scope === 'all' || scope === 'primary') {
      const tray = buildRigidTray({
        originX: cursorX,
        originY: 0,
        innerL: params.length,
        innerW: params.width,
        innerH: params.height,
        params,
        partCode: 'TRAY-01',
        partTitle: 'Magnetic Inner Tray',
        magnetPockets: true,
        wrapTarget: 'base',
      });
      entities.push(...tray.entities);
      components.push(tray.summary);
      if (tray.wrapPlacement) wrapPlacements.push(tray.wrapPlacement);
      cursorX = tray.bounds.maxX + partGap;
    }

    if (scope === 'all' || scope === 'secondary') {
      const bookCase = buildMagneticOuterCase(cursorX, 0, trayOuterL, trayOuterW, trayOuterH, params);
      entities.push(...bookCase.entities);
      components.push(bookCase.summary);
      wrapPlacements.push(bookCase.wrapPlacement);
    }
  } else if (params.style === 'drawer') {
    const dm = computeDrawerMetrics(params);
    const { trayOuterL, trayOuterW, trayOuterH } = dm;

    if (scope === 'all' || scope === 'primary') {
      for (let i = 0; i < dm.count; i++) {
        const trayCode = `DRAWER-0${i + 1}`;
        const trayTitle =
          dm.count > 1 ? `Inner Drawer Tray ${i + 1}/${dm.count}` : 'Inner Drawer Tray';
        const drawer = buildRigidTray({
          originX: cursorX,
          originY: 0,
          innerL: params.length,
          innerW: params.width,
          innerH: params.height,
          params: i === 0 ? params : { ...params, includeWrap: false },
          partCode: trayCode,
          partTitle: trayTitle,
          thumbNotch: true,
          wrapTarget: i === 0 ? 'base' : undefined,
        });
        entities.push(...drawer.entities);
        components.push(drawer.summary);
        if (i === 0 && drawer.wrapPlacement) wrapPlacements.push(drawer.wrapPlacement);
        cursorX = drawer.bounds.maxX + partGap * 0.7;
      }
      cursorX += partGap * 0.3;
    }

    if (scope === 'all' || scope === 'secondary') {
      const sleeve = buildDrawerSleeve(cursorX, 0, trayOuterL, trayOuterW, trayOuterH, params);
      entities.push(...sleeve.entities);
      components.push(sleeve.summary);
      if (sleeve.wrapPlacement) wrapPlacements.push(sleeve.wrapPlacement);
      cursorX = sleeve.bounds.maxX + partGap;

      // Internal rigid divider boards when multiple drawers share one sleeve
      if (dm.count > 1) {
        const divCount = dm.count - 1;
        const divW = dm.layout === 'horizontal' ? dm.sleeveInnerH : dm.sleeveInnerL - 0.6;
        const divH = dm.sleeveLength - 2;
        let divY = 0;
        for (let d = 0; d < divCount; d++) {
          const divEntities: CadEntity[] = [];
          addRect(divEntities, 'CUT', cursorX, divY, divW, divH);
          addText(
            divEntities,
            'DIMENSIONS',
            cursorX + divW / 2,
            divY + divH / 2,
            `DIVIDER 0${d + 1}`,
            3.0,
            'center'
          );
          if (d === 0) {
            addDim(
              divEntities,
              cursorX,
              divY,
              cursorX + divW,
              divY,
              -10,
              `DIV W: ${formatDim(divW, params.unit, 1)} ${params.unit}`
            );
            addDim(
              divEntities,
              cursorX + divW,
              divY,
              cursorX + divW,
              divY + divH,
              10,
              `DIV L: ${formatDim(divH, params.unit, 1)} ${params.unit}`
            );
          }
          entities.push(...divEntities);
          const { cutLengthMm, creaseLengthMm } = measureLengths(divEntities);
          components.push({
            id: `DIVIDER-0${d + 1}`,
            code: `DIVIDER-0${d + 1}`,
            name:
              dm.layout === 'horizontal'
                ? `Sleeve Vertical Divider ${d + 1}`
                : `Sleeve Shelf Divider ${d + 1}`,
            innerDimensions: { l: divW, w: divH, h: T },
            outerDimensions: { l: divW, w: divH, h: T },
            flatBlankWidth: divW,
            flatBlankHeight: divH,
            creaseOffset: 0,
            vGrooveKerf: 0,
            cutLengthMm,
            creaseLengthMm,
            areaSqM: (divW * divH) / 1_000_000,
            notes: `Separates drawer ${d + 1} and drawer ${d + 2} inside sleeve (${formatDim(T, params.unit, 2)}${params.unit} rigid board)`,
          });
          divY += divH + 20;
        }
      }
    }
  } else if (params.style === 'rte') {
    const carton = buildReverseTuckCarton(cursorX, 0, params);
    entities.push(...carton.entities);
    components.push(carton.summary);
    wrapPlacements.push(carton.wrapPlacement);
  } else if (params.style === 'bag') {
    const bag = buildPaperBagDieline(cursorX, 0, params);
    entities.push(...bag.entities);
    components.push(bag.summary);
    wrapPlacements.push(bag.wrapPlacement);
  } else if (params.style === 'reft') {
    const reft = buildRollEndFrontTuckBox(cursorX, 0, params);
    entities.push(...reft.entities);
    components.push(reft.summary);
    wrapPlacements.push(reft.wrapPlacement);
  } else if (params.style === 'gable') {
    const gable = buildGableBox(cursorX, 0, params);
    entities.push(...gable.entities);
    components.push(gable.summary);
    wrapPlacements.push(gable.wrapPlacement);
  }

  const geomBounds = computeEntityBounds(entities);
  const { entities: titleEntities, sheetBounds } = buildTitleBlock(geomBounds, params, components);
  entities.push(...titleEntities);

  const isSheetStock =
    params.style === 'rte' ||
    params.style === 'bag' ||
    params.style === 'reft' ||
    params.style === 'gable';

  return {
    entities,
    bounds: geomBounds,
    sheetBounds,
    components,
    wrapPlacements,
    gizmos,
    compensationSummary: {
      method: isSheetStock ? 'double-crease' : params.creaseMethod,
      boardThickness: T,
      vGrooveDepth: isSheetStock ? 0 : vGrooveDepth,
      vGrooveKerf: isSheetStock ? 0 : vGrooveKerf,
      bendAllowance,
      doubleCreaseGap: T,
      hingeGutter: isSheetStock ? 0 : 2 * T + 0.6,
      lidInnerOffset: isSheetStock ? 0 : lidInnerOffset,
    },
  };
  } finally {
    activeGizmoCollector = null;
  }
}
