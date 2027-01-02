import { BoxParams, GeneratedDieline } from '../types/dieline';
import { formatDim, getEffectiveWindowPanelSize } from './presets';

export type ValidationSeverity = 'error' | 'warning';

export interface DielineIssue {
  id: string;
  severity: ValidationSeverity;
  title: string;
  detail: string;
  /** Real 2D CAD coordinate inside the dieline viewBox where the inline callout attaches */
  anchorX: number;
  anchorY: number;
  /** Optional one-tap fix patch */
  fixLabel?: string;
  fixPatch?: Partial<BoxParams>;
}

export interface CreaseAnnotation {
  id: string;
  x: number;
  y: number;
  orientation: 'h' | 'v';
  label: string;
  sublabel: string;
}

export interface DielineValidationResult {
  isInvalidGeometry: boolean;
  invalidReason?: string;
  invalidFixLabel?: string;
  invalidFixPatch?: Partial<BoxParams>;
  issues: DielineIssue[];
  creaseAnnotations: CreaseAnnotation[];
}

export function validateDieline(
  params: BoxParams,
  dieline: GeneratedDieline
): DielineValidationResult {
  const b = dieline.bounds;
  const cx = b.minX + b.width / 2;
  const cy = b.minY + b.height / 2;
  const u = params.unit;

  // Guard against degenerate or impossible physical geometry
  if (
    !Number.isFinite(params.length) ||
    !Number.isFinite(params.width) ||
    !Number.isFinite(params.height) ||
    params.length < 10 ||
    params.width < 10 ||
    params.height < 6
  ) {
    return {
      isInvalidGeometry: true,
      invalidReason: 'Box cavity dimensions must be at least 10 × 10 × 6 mm to generate valid fold rules.',
      invalidFixLabel: 'Restore 90 × 60 × 25 mm',
      invalidFixPatch: { length: 90, width: 60, height: 25 },
      issues: [],
      creaseAnnotations: [],
    };
  }

  if (params.boardThickness <= 0.08 || params.boardThickness > 6) {
    return {
      isInvalidGeometry: true,
      invalidReason: `Board thickness (${formatDim(params.boardThickness, u, 2)} ${u}) is outside the supported range (0.1–6.0 mm).`,
      invalidFixLabel: 'Set 2.0 mm board',
      invalidFixPatch: { boardThickness: 2.0 },
      issues: [],
      creaseAnnotations: [],
    };
  }

  if (params.creaseMethod === 'v-groove' && params.vGrooveWeb >= params.boardThickness - 0.05) {
    return {
      isInvalidGeometry: true,
      invalidReason: `V-groove outer web (${formatDim(params.vGrooveWeb, u, 2)} ${u}) must be thinner than the board (${formatDim(params.boardThickness, u, 2)} ${u}).`,
      invalidFixLabel: `Set web to ${formatDim(Math.max(0.15, params.boardThickness * 0.2), u, 2)} ${u}`,
      invalidFixPatch: { vGrooveWeb: Number(Math.max(0.15, params.boardThickness * 0.2).toFixed(2)) },
      issues: [],
      creaseAnnotations: [],
    };
  }

  const issues: DielineIssue[] = [];
  const isSheetStock =
    params.style === 'rte' ||
    params.style === 'ste' ||
    params.style === 'crashlock' ||
    params.style === 'rsc' ||
    params.style === 'reft' ||
    params.style === 'bag' ||
    params.style === 'gable' ||
    params.style === 'pillow' ||
    params.style === 'polygon' ||
    params.style === 'pizza';

  // Anchor helper: pick real crease/fold lines on the dieline so inline markers land directly on geometry
  const creaseLines = dieline.entities.filter(
    (e): e is Extract<typeof e, { kind: 'line' }> =>
      e.kind === 'line' && (e.layer === 'CREASE' || e.layer === 'V_GROOVE' || e.layer === 'FOLD') && !e.isWrapCrease
  );
  const cutLines = dieline.entities.filter(
    (e): e is Extract<typeof e, { kind: 'line' }> => e.kind === 'line' && e.layer === 'CUT'
  );

  // Pick left-most crease/cut line as a natural glue-flap / edge anchor
  const leftCrease =
    creaseLines.reduce<typeof creaseLines[number] | null>((best, l) => {
      if (!best) return l;
      return Math.min(l.x1, l.x2) < Math.min(best.x1, best.x2) ? l : best;
    }, null);
  const topCrease =
    creaseLines.reduce<typeof creaseLines[number] | null>((best, l) => {
      const ly = (l.y1 + l.y2) / 2;
      if (!best) return l;
      const by = (best.y1 + best.y2) / 2;
      return ly < by ? l : best;
    }, null);
  const rightCut =
    cutLines.reduce<typeof cutLines[number] | null>((best, l) => {
      if (!best) return l;
      return Math.max(l.x1, l.x2) > Math.max(best.x1, best.x2) ? l : best;
    }, null);

  // 1. Glue flap too short for board thickness
  const minFlap = Math.max(8, params.boardThickness * 5);
  if (params.includeGlueFlaps !== false && params.glueFlapLength < minFlap) {
    const recommended = Math.ceil(minFlap);
    issues.push({
      id: 'glue-flap-short',
      severity: 'warning',
      title: 'Glue flap short for board thickness',
      detail: `${formatDim(params.glueFlapLength, u, 1)} ${u} flap on ${formatDim(params.boardThickness, u, 2)} ${u} stock risks popping open. Recommend at least ${formatDim(recommended, u, 1)} ${u}.`,
      anchorX: leftCrease ? (leftCrease.x1 + leftCrease.x2) / 2 : b.minX + b.width * 0.14,
      anchorY: leftCrease ? (leftCrease.y1 + leftCrease.y2) / 2 : cy,
      fixLabel: `Increase to ${formatDim(recommended, u, 0)} ${u}`,
      fixPatch: { glueFlapLength: recommended },
    });
  }

  // 2. Glue flap potentially colliding / overlapping fold on very narrow boxes
  if (params.includeGlueFlaps !== false && params.glueFlapLength > params.width * 0.72) {
    const safeFlap = Math.max(8, Math.round(params.width * 0.55));
    issues.push({
      id: 'glue-flap-overlap',
      severity: 'error',
      title: 'Glue flap nears adjacent fold',
      detail: `${formatDim(params.glueFlapLength, u, 1)} ${u} flap exceeds 72% of box width (${formatDim(params.width, u, 1)} ${u}) and may interfere during folding.`,
      anchorX: leftCrease ? Math.min(leftCrease.x1, leftCrease.x2) : b.minX + b.width * 0.12,
      anchorY: leftCrease ? Math.min(leftCrease.y1, leftCrease.y2) + 12 : b.minY + b.height * 0.35,
      fixLabel: `Trim to ${formatDim(safeFlap, u, 0)} ${u}`,
      fixPatch: { glueFlapLength: safeFlap },
    });
  }

  // 3. V-groove used on thin folding carton / paper bag stock
  if (isSheetStock && params.creaseMethod === 'v-groove') {
    issues.push({
      id: 'vgroove-thin-stock',
      severity: 'warning',
      title: 'V-groove selected on sheet stock',
      detail: `${params.style.toUpperCase()} cartons fold cleaner with steel-rule double-creasing on ${formatDim(params.boardThickness, u, 2)} ${u} stock.`,
      anchorX: topCrease ? (topCrease.x1 + topCrease.x2) / 2 : cx,
      anchorY: topCrease ? (topCrease.y1 + topCrease.y2) / 2 : b.minY + b.height * 0.25,
      fixLabel: 'Switch to double-crease',
      fixPatch: { creaseMethod: 'double-crease' },
    });
  }

  // 3b. Crash-lock hang tab height margin check
  if (params.style === 'crashlock' && params.crashlockHangTab !== false) {
    const tabH = params.crashlockHangTabHeight ?? 28;
    if (tabH < 20) {
      issues.push({
        id: 'crashlock-hang-tab-short',
        severity: 'warning',
        title: 'Hanging slot flap may tear on display peg',
        detail: `${formatDim(tabH, u, 1)} ${u} hanging header leaves thin top margin above the peg cutout. Recommend at least 22 mm.`,
        anchorX: cx + b.width * 0.3,
        anchorY: b.minY + b.height * 0.08,
        fixLabel: 'Increase to 28 mm',
        fixPatch: { crashlockHangTabHeight: 28 },
      });
    }
  }

  // 4. Lid depth exceeds base height on telescoping box
  if (params.style === 'telescoping' && params.lidHeight > params.height) {
    issues.push({
      id: 'lid-deeper-than-base',
      severity: 'warning',
      title: 'Lid deeper than base cavity',
      detail: `Lid depth (${formatDim(params.lidHeight, u, 1)} ${u}) exceeds base height (${formatDim(params.height, u, 1)} ${u}), leaving no finger grip for opening.`,
      anchorX: rightCut ? (rightCut.x1 + rightCut.x2) / 2 - 24 : b.maxX - b.width * 0.2,
      anchorY: b.minY + b.height * 0.28,
      fixLabel: `Set lid to ${formatDim(Math.round(params.height * 0.72), u, 0)} ${u}`,
      fixPatch: { lidHeight: Math.max(12, Math.round(params.height * 0.72)) },
    });
  }

  // 5. Tight fit clearance for rigid boxes
  if (
    (params.style === 'telescoping' || params.style === 'drawer' || params.style === 'magnetic') &&
    params.fitClearance < 0.35
  ) {
    issues.push({
      id: 'clearance-tight',
      severity: 'warning',
      title: 'Fit clearance may bind on assembly',
      detail: `${formatDim(params.fitClearance, u, 2)} ${u} per side leaves minimal slip tolerance after wrapping.`,
      anchorX: cx + b.width * 0.16,
      anchorY: b.minY + b.height * 0.42,
      fixLabel: `Set clearance to ${formatDim(0.6, u, 2)} ${u}`,
      fixPatch: { fitClearance: 0.6 },
    });
  }

  // 6. Window margin check
  if (params.windowEnabled) {
    const winPanel = getEffectiveWindowPanelSize(params);
    const maxW = winPanel.panelW - 10;
    const maxH = winPanel.panelH - 10;
    if ((params.windowLength ?? 0) > maxW || (params.windowWidth ?? 0) > maxH) {
      issues.push({
        id: 'window-tight-margin',
        severity: 'warning',
        title: 'Window cutout near panel edge',
        detail: `Cutout leaves less than 5 mm border on the ${winPanel.panel} panel, weakening rigidity.`,
        anchorX: cx,
        anchorY: cy - b.height * 0.08,
        fixLabel: 'Shrink to safe margin',
        fixPatch: {
          windowLength: Math.max(8, Math.round(Math.min(params.windowLength ?? maxW, maxW * 0.8))),
          windowWidth: Math.max(8, Math.round(Math.min(params.windowWidth ?? maxH, maxH * 0.8))),
        },
      });
    }
  }

  // 7. Zero bleed warning when wrap/direct print is enabled
  if ((params.includeWrap || isSheetStock) && params.bleed < 2) {
    issues.push({
      id: 'low-bleed',
      severity: 'warning',
      title: 'Print bleed below 2 mm',
      detail: `Current bleed is ${formatDim(params.bleed, u, 1)} ${u}. Commercial print shops typically require 3 mm.`,
      anchorX: b.minX + b.width * 0.72,
      anchorY: b.minY + b.height * 0.18,
      fixLabel: 'Set 3 mm bleed',
      fixPatch: { bleed: 3 },
    });
  }

  // Build up to 2 crisp inline crease compensation annotations right on real fold lines
  const creaseAnnotations: CreaseAnnotation[] = [];
  const comp = dieline.compensationSummary;
  const label =
    comp.method === 'v-groove'
      ? `V ${params.vGrooveAngle}° · −${formatDim(comp.vGrooveDepth, u, 2)} ${u}`
      : `2×C · Δ ${formatDim(comp.doubleCreaseGap, u, 2)} ${u}`;
  const sublabel =
    comp.method === 'v-groove'
      ? `Kerf ${formatDim(comp.vGrooveKerf, u, 2)} · Web ${formatDim(params.vGrooveWeb, u, 2)}`
      : `K ${params.kFactor.toFixed(2)} · BA ${formatDim(comp.bendAllowance, u, 2)}`;

  // Pick one long horizontal and one long vertical crease near the primary component
  let bestH: { len: number; x: number; y: number } | null = null;
  let bestV: { len: number; x: number; y: number } | null = null;
  for (const l of creaseLines) {
    const dx = Math.abs(l.x2 - l.x1);
    const dy = Math.abs(l.y2 - l.y1);
    const len = Math.hypot(dx, dy);
    if (len < 22) continue;
    const mx = (l.x1 + l.x2) / 2;
    const my = (l.y1 + l.y2) / 2;
    // Prefer lines in the left/primary half of the sheet
    if (dx > dy * 2) {
      if (!bestH || (len > bestH.len * 0.9 && mx < cx)) {
        bestH = { len, x: mx, y: my };
      }
    } else if (dy > dx * 2) {
      if (!bestV || (len > bestV.len * 0.9 && mx < cx)) {
        bestV = { len, x: mx, y: my };
      }
    }
  }

  if (bestH) {
    creaseAnnotations.push({
      id: 'crease-h',
      x: bestH.x,
      y: bestH.y,
      orientation: 'h',
      label,
      sublabel,
    });
  }
  if (bestV && (!bestH || Math.hypot(bestV.x - bestH.x, bestV.y - bestH.y) > Math.max(40, b.width * 0.12))) {
    creaseAnnotations.push({
      id: 'crease-v',
      x: bestV.x,
      y: bestV.y,
      orientation: 'v',
      label:
        comp.method === 'v-groove'
          ? `Kerf ${formatDim(comp.vGrooveKerf, u, 2)} ${u}`
          : `BA ${formatDim(comp.bendAllowance, u, 2)} ${u}`,
      sublabel: `T=${formatDim(params.boardThickness, u, 2)} ${u}`,
    });
  }

  return {
    isInvalidGeometry: false,
    issues,
    creaseAnnotations,
  };
}
