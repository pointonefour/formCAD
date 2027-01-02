import { BoxParams, BoxStyle, CreaseMethod, Unit } from '../types/dieline';
import { DEFAULT_BOX_PARAMS, formatDim } from '../engine/presets';
import { generateRigidBoxDieline } from '../engine/rigidBoxGenerator';
import {
  AgentClarificationOption,
  AgentCommandAction,
  DielineAgentAdapter,
  DielineAgentRequest,
  DielineAgentResponse,
  ParamDiffItem,
} from './dielineAgent';

const STYLE_LABELS: Record<BoxStyle, string> = {
  telescoping: 'Lid & Base (Telescoping)',
  shoulder: 'Neck & Shoulder',
  magnetic: 'Magnetic Clamshell',
  drawer: 'Drawer & Sleeve',
  rte: 'Reverse Tuck Carton (RTE)',
  ste: 'Straight Tuck Carton (STE)',
  crashlock: 'Crash-Lock Bottom Carton',
  rsc: 'RSC Shipping Carton (FEFCO 0201)',
  reft: 'Roll-End Front Tuck Mailer',
  bag: 'Gusseted Paper Bag',
  gable: 'Gable Carry Box',
  cylinder: 'Round / Cylinder Rigid Tube',
  pillow: 'Curved Pillow Gift Box',
  polygon: 'Hexagon / Octagon Box',
  pizza: 'Flat Hinged / Pizza Box (0426)',
};

const SHEET_STOCK_STYLES = new Set<BoxStyle>([
  'rte',
  'ste',
  'crashlock',
  'rsc',
  'reft',
  'bag',
  'gable',
  'pillow',
  'polygon',
  'pizza',
]);

function roundMm(val: number): number {
  return Math.round(val * 100) / 100;
}

function toMm(val: number, unit: 'mm' | 'cm' | 'in'): number {
  if (unit === 'in') return val * 25.4;
  if (unit === 'cm') return val * 10;
  return val;
}

function detectStyle(lower: string): BoxStyle | undefined {
  if (/(lid[\s-]*(and|&|\+)[\s-]*base|telescop|two[\s-]*piece|2[\s-]*piece|shoe\s*box)/.test(lower)) {
    return 'telescoping';
  }
  if (/(shoulder|neck\s*box|collar\s*box)/.test(lower)) {
    return 'shoulder';
  }
  if (/(magnetic|clamshell|book[\s-]*box|hinged\s*lid|flip[\s-]*top)/.test(lower)) {
    return 'magnetic';
  }
  if (/(drawer|matchbox|slide\s*box|slipcase|sleeve\s*(box|tray))/.test(lower)) {
    return 'drawer';
  }
  if (/(\brsc\b|0201|regular\s*slotted|slotted\s*carton|shipping\s*(box|carton)|corrugated\s*box)/.test(lower)) {
    return 'rsc';
  }
  if (/(crash[\s-]*lock|auto[\s-]*lock|snap[\s-]*bottom|peg\s*slot|hang(ing)?\s*(tab|slot|flap))/.test(lower)) {
    return 'crashlock';
  }
  if (/(straight[\s-]*tuck|\bste\b)/.test(lower)) {
    return 'ste';
  }
  if (/(mailer|roll[\s-]*end|reft|fefco\s*0427)/.test(lower)) {
    return 'reft';
  }
  if (/(gable|bakery|carry\s*box|lunch\s*box|handle\s*box)/.test(lower)) {
    return 'gable';
  }
  if (/(cylinder|cylindrical|round\s*box|hat\s*box|poster\s*tube|cardboard\s*tube|rigid\s*tube|\btube\b|canister)/.test(lower)) {
    return 'cylinder';
  }
  if (/(pillow|curved\s*box|sachet\s*box|cushion\s*box)/.test(lower)) {
    return 'pillow';
  }
  if (/(hex(agon(al)?)?|oct(agon(al)?)?|polygon|6[\s-]*sided|8[\s-]*sided)/.test(lower)) {
    return 'polygon';
  }
  if (/(pizza|0426|flat\s*hinged|cake\s*box|pastry\s*box)/.test(lower)) {
    return 'pizza';
  }
  if (/(paper\s*bag|shopping\s*bag|tote\s*bag|gift\s*bag|\bbag\b)/.test(lower)) {
    return 'bag';
  }
  if (/(reverse\s*tuck|\brte\b|folding\s*carton|tuck[\s-]*end|\bcarton\b)/.test(lower)) {
    return 'rte';
  }
  return undefined;
}

function detectCommandAction(lower: string): { action: AgentCommandAction; summary: string } | null {
  const trimmed = lower.trim();
  if (/^(export|download)\s+(for\s+)?(print|pdf|print\s*shop)/.test(trimmed)) {
    return { action: 'export:print', summary: 'Open Export drawer with Print Shop preset' };
  }
  if (/^(export|download)\s+(for\s+)?(cut|cutter|svg|laser|die)/.test(trimmed)) {
    return { action: 'export:cutter', summary: 'Open Export drawer with Cutter preset (SVG)' };
  }
  if (/^(export|download)\s+(for\s+)?(cad|dxf|handoff|autocad)/.test(trimmed)) {
    return { action: 'export:cad', summary: 'Open Export drawer with CAD Handoff preset (DXF)' };
  }
  if (/^(export|download)$/.test(trimmed)) {
    return { action: 'export:open', summary: 'Open Export drawer' };
  }
  if (/^(open\s+|show\s+|go\s+to\s+)?(3d|fold\s*view|assembly)/.test(trimmed)) {
    return { action: 'view:3d', summary: 'Switch to 3D fold preview' };
  }
  if (/^(open\s+|show\s+|go\s+to\s+)?(wrap|artwork|graphics)/.test(trimmed)) {
    return { action: 'view:wrap', summary: 'Switch to Wrap artwork studio' };
  }
  if (/^(open\s+|show\s+|go\s+to\s+)?(insert|inserts|compartment|foam)/.test(trimmed)) {
    return { action: 'view:inserts', summary: 'Switch to Insert studio' };
  }
  if (/^(open\s+|show\s+|go\s+to\s+)?(spec|bom|cut\s*sheet)/.test(trimmed)) {
    return { action: 'view:spec', summary: 'Open Cut Sheet & BOM' };
  }
  if (/^(open\s+|show\s+|go\s+to\s+)?(2d|dieline)$/.test(trimmed)) {
    return { action: 'view:dieline', summary: 'Return to 2D dieline canvas' };
  }
  if (/^(check|validate|warnings?|inspect\s+folds?)$/.test(trimmed)) {
    return { action: 'stage:check', summary: 'Open Check stage for inline fold validation' };
  }
  if (/^(engineer|thickness|crease|board)$/.test(trimmed)) {
    return { action: 'stage:engineer', summary: 'Open Engineer stage' };
  }
  if (/^(define|dimensions?|size|style)$/.test(trimmed)) {
    return { action: 'stage:define', summary: 'Open Define stage' };
  }
  if (/^undo$/.test(trimmed)) {
    return { action: 'undo', summary: 'Undo last change' };
  }
  if (/^redo$/.test(trimmed)) {
    return { action: 'redo', summary: 'Redo last change' };
  }
  if (/^(fit|zoom\s*fit|reset\s*view)$/.test(trimmed)) {
    return { action: 'fit', summary: 'Fit dieline to viewport' };
  }
  if (/^(measure|ruler)/.test(trimmed)) {
    return { action: 'toggle:measure', summary: 'Toggle point-to-point measure tool' };
  }
  if (/^(toggle\s+)?(crease|compensation)\s*(labels|annotations|marks)?$/.test(trimmed)) {
    return { action: 'toggle:crease', summary: 'Toggle crease compensation annotations' };
  }
  if (/^(toggle\s+)?(panel\s+)?labels$/.test(trimmed)) {
    return { action: 'toggle:labels', summary: 'Toggle panel name labels' };
  }
  if (/^(toggle\s+)?grid$/.test(trimmed)) {
    return { action: 'toggle:grid', summary: 'Toggle drafting grid' };
  }
  return null;
}

function defaultMaterialForStyle(style: BoxStyle, t: number): string {
  if (style === 'bag') return `${Math.round(t * 770)}gsm Kraft Paper (${t.toFixed(2)}mm) + Cord Handles`;
  if (
    style === 'rte' ||
    style === 'ste' ||
    style === 'crashlock' ||
    style === 'gable' ||
    style === 'pillow' ||
    style === 'polygon'
  )
    return `${Math.round(t * 775)}gsm FBB Folding Carton (${t.toFixed(2)}mm)`;
  if (style === 'rsc') return `${t.toFixed(1)}mm Corrugated Shipping Board (FEFCO 0201)`;
  if (style === 'pizza') return `${t.toFixed(1)}mm Corrugated Board (FEFCO 0426)`;
  if (style === 'reft') return `${t.toFixed(1)}mm Corrugated Mailer Board`;
  if (style === 'cylinder') return `${t.toFixed(1)}mm Spiral-Wound Rigid Greyboard Tube`;
  return `${Math.round(t * 600)}gsm Rigid Greyboard (${t.toFixed(1)}mm)`;
}

function thicknessOptionsForStyle(style: BoxStyle): AgentClarificationOption[] {
  if (
    style === 'rte' ||
    style === 'ste' ||
    style === 'crashlock' ||
    style === 'gable' ||
    style === 'pillow' ||
    style === 'polygon'
  ) {
    return [
      {
        label: '0.35 mm',
        detail: '280gsm SBS carton · cosmetic',
        patch: { boardThickness: 0.35, creaseMethod: 'double-crease', materialLabel: defaultMaterialForStyle(style, 0.35) },
      },
      {
        label: '0.45 mm',
        detail: '350gsm FBB · standard',
        patch: { boardThickness: 0.45, creaseMethod: 'double-crease', materialLabel: defaultMaterialForStyle(style, 0.45) },
      },
      {
        label: '0.55 mm',
        detail: '400gsm heavy kraft',
        patch: { boardThickness: 0.55, creaseMethod: 'double-crease', materialLabel: defaultMaterialForStyle(style, 0.55) },
      },
    ];
  }
  if (style === 'reft' || style === 'rsc' || style === 'pizza') {
    return [
      {
        label: '1.2 mm F-flute',
        detail: 'Thin rigid mailer',
        patch: { boardThickness: 1.2, creaseMethod: 'double-crease', materialLabel: '1.2mm F-Flute Corrugated Mailer' },
      },
      {
        label: '1.5 mm E-flute',
        detail: 'Standard e-commerce',
        patch: { boardThickness: 1.5, creaseMethod: 'double-crease', materialLabel: '1.5mm E-Flute Corrugated Mailer' },
      },
      {
        label: '3.0 mm B-flute',
        detail: 'Heavy shipping stock',
        patch: { boardThickness: 3.0, creaseMethod: 'double-crease', materialLabel: '3.0mm B-Flute Corrugated Mailer' },
      },
    ];
  }
  if (style === 'bag') {
    return [
      {
        label: '0.25 mm',
        detail: '190gsm retail kraft',
        patch: { boardThickness: 0.25, creaseMethod: 'double-crease', materialLabel: defaultMaterialForStyle(style, 0.25) },
      },
      {
        label: '0.35 mm',
        detail: '270gsm boutique stock',
        patch: { boardThickness: 0.35, creaseMethod: 'double-crease', materialLabel: defaultMaterialForStyle(style, 0.35) },
      },
      {
        label: '0.45 mm',
        detail: '350gsm rigid tote',
        patch: { boardThickness: 0.45, creaseMethod: 'double-crease', materialLabel: defaultMaterialForStyle(style, 0.45) },
      },
    ];
  }
  return [
    {
      label: '1.5 mm',
      detail: '950gsm greyboard · compact',
      patch: { boardThickness: 1.5, materialLabel: defaultMaterialForStyle(style, 1.5) },
    },
    {
      label: '2.0 mm',
      detail: '1200gsm greyboard · standard',
      patch: { boardThickness: 2.0, materialLabel: defaultMaterialForStyle(style, 2.0) },
    },
    {
      label: '2.5 mm',
      detail: '1550gsm heavy rigid',
      patch: { boardThickness: 2.5, materialLabel: defaultMaterialForStyle(style, 2.5) },
    },
  ];
}

export function computeParamDiffs(
  before: BoxParams,
  after: BoxParams
): { diffs: ParamDiffItem[]; compensationDelta?: string } {
  const unit = after.unit;
  const diffs: ParamDiffItem[] = [];

  if (before.style !== after.style) {
    diffs.push({
      key: 'style',
      label: 'Box style',
      before: STYLE_LABELS[before.style],
      after: STYLE_LABELS[after.style],
      category: 'style',
    });
  }
  if (before.unit !== after.unit) {
    diffs.push({
      key: 'unit',
      label: 'Units',
      before: before.unit,
      after: after.unit,
      category: 'dimension',
    });
  }
  if (Math.abs(before.length - after.length) > 0.01) {
    diffs.push({
      key: 'length',
      label: 'Length (L)',
      before: `${formatDim(before.length, unit, unit === 'in' ? 2 : 1)} ${unit}`,
      after: `${formatDim(after.length, unit, unit === 'in' ? 2 : 1)} ${unit}`,
      category: 'dimension',
    });
  }
  if (Math.abs(before.width - after.width) > 0.01) {
    diffs.push({
      key: 'width',
      label: 'Width (W)',
      before: `${formatDim(before.width, unit, unit === 'in' ? 2 : 1)} ${unit}`,
      after: `${formatDim(after.width, unit, unit === 'in' ? 2 : 1)} ${unit}`,
      category: 'dimension',
    });
  }
  if (Math.abs(before.height - after.height) > 0.01) {
    diffs.push({
      key: 'height',
      label: 'Height (H)',
      before: `${formatDim(before.height, unit, unit === 'in' ? 2 : 1)} ${unit}`,
      after: `${formatDim(after.height, unit, unit === 'in' ? 2 : 1)} ${unit}`,
      category: 'dimension',
    });
  }
  if (Math.abs(before.lidHeight - after.lidHeight) > 0.01) {
    diffs.push({
      key: 'lidHeight',
      label: 'Lid depth',
      before: `${formatDim(before.lidHeight, unit, 1)} ${unit}`,
      after: `${formatDim(after.lidHeight, unit, 1)} ${unit}`,
      category: 'dimension',
    });
  }
  if (Math.abs(before.shoulderReveal - after.shoulderReveal) > 0.01) {
    diffs.push({
      key: 'shoulderReveal',
      label: 'Shoulder reveal',
      before: `${formatDim(before.shoulderReveal, unit, 1)} ${unit}`,
      after: `${formatDim(after.shoulderReveal, unit, 1)} ${unit}`,
      category: 'dimension',
    });
  }
  if (Math.abs(before.magneticFlap - after.magneticFlap) > 0.01) {
    diffs.push({
      key: 'magneticFlap',
      label: 'Magnetic flap',
      before: `${formatDim(before.magneticFlap, unit, 1)} ${unit}`,
      after: `${formatDim(after.magneticFlap, unit, 1)} ${unit}`,
      category: 'dimension',
    });
  }
  if ((before.drawerCount ?? 1) !== (after.drawerCount ?? 1)) {
    diffs.push({
      key: 'drawerCount',
      label: 'Drawers',
      before: String(before.drawerCount ?? 1),
      after: String(after.drawerCount ?? 1),
      category: 'style',
    });
  }
  if (before.drawerLayout !== after.drawerLayout && after.style === 'drawer') {
    diffs.push({
      key: 'drawerLayout',
      label: 'Drawer layout',
      before: before.drawerLayout === 'horizontal' ? 'Side by side' : 'Stacked',
      after: after.drawerLayout === 'horizontal' ? 'Side by side' : 'Stacked',
      category: 'style',
    });
  }
  if ((before.polygonSides ?? 6) !== (after.polygonSides ?? 6) && after.style === 'polygon') {
    diffs.push({
      key: 'polygonSides',
      label: 'Polygon sides',
      before: `${before.polygonSides ?? 6} sides`,
      after: `${after.polygonSides ?? 6} sides`,
      category: 'style',
    });
  }
  if (Math.abs(before.boardThickness - after.boardThickness) > 0.005) {
    diffs.push({
      key: 'boardThickness',
      label: 'Board thickness',
      before: `${formatDim(before.boardThickness, unit, 2)} ${unit}`,
      after: `${formatDim(after.boardThickness, unit, 2)} ${unit}`,
      category: 'material',
    });
  }
  if (before.creaseMethod !== after.creaseMethod) {
    diffs.push({
      key: 'creaseMethod',
      label: 'Fold method',
      before: before.creaseMethod === 'v-groove' ? 'V-groove' : 'Double-crease',
      after: after.creaseMethod === 'v-groove' ? 'V-groove' : 'Double-crease',
      category: 'fold',
    });
  }
  if (before.vGrooveAngle !== after.vGrooveAngle) {
    diffs.push({
      key: 'vGrooveAngle',
      label: 'V-groove angle',
      before: `${before.vGrooveAngle}°`,
      after: `${after.vGrooveAngle}°`,
      category: 'fold',
    });
  }
  if (before.rteBottomSeal !== after.rteBottomSeal && after.style === 'rte') {
    diffs.push({
      key: 'rteBottomSeal',
      label: 'Bottom seal',
      before: (before.rteBottomSeal ?? 'tuck') === 'glued' ? 'Glued seal' : 'Tuck end',
      after: (after.rteBottomSeal ?? 'tuck') === 'glued' ? 'Glued seal' : 'Tuck end',
      category: 'glue',
    });
  }
  if (before.reftLockType !== after.reftLockType && after.style === 'reft') {
    diffs.push({
      key: 'reftLockType',
      label: 'Front lock',
      before: (before.reftLockType ?? 'tabs') === 'cherry' ? 'Cherry locks' : 'Front lock tabs',
      after: (after.reftLockType ?? 'tabs') === 'cherry' ? 'Cherry locks' : 'Front lock tabs',
      category: 'fold',
    });
  }
  if ((before.includeGlueFlaps ?? true) !== (after.includeGlueFlaps ?? true)) {
    diffs.push({
      key: 'includeGlueFlaps',
      label: 'Glue flaps',
      before: before.includeGlueFlaps !== false ? 'Included' : 'Omitted',
      after: after.includeGlueFlaps !== false ? 'Included' : 'Omitted',
      category: 'glue',
    });
  }
  if (Math.abs(before.glueFlapLength - after.glueFlapLength) > 0.05) {
    diffs.push({
      key: 'glueFlapLength',
      label: 'Glue flap length',
      before: `${formatDim(before.glueFlapLength, unit, 1)} ${unit}`,
      after: `${formatDim(after.glueFlapLength, unit, 1)} ${unit}`,
      category: 'glue',
    });
  }
  if (Math.abs(before.fitClearance - after.fitClearance) > 0.01) {
    diffs.push({
      key: 'fitClearance',
      label: 'Fit clearance',
      before: `${formatDim(before.fitClearance, unit, 2)} ${unit}`,
      after: `${formatDim(after.fitClearance, unit, 2)} ${unit}`,
      category: 'fold',
    });
  }
  if (Math.abs(before.bleed - after.bleed) > 0.05) {
    diffs.push({
      key: 'bleed',
      label: 'Print bleed',
      before: `${formatDim(before.bleed, unit, 1)} ${unit}`,
      after: `${formatDim(after.bleed, unit, 1)} ${unit}`,
      category: 'material',
    });
  }
  if (Boolean(before.windowEnabled) !== Boolean(after.windowEnabled)) {
    diffs.push({
      key: 'windowEnabled',
      label: 'Window cutout',
      before: before.windowEnabled ? 'On' : 'Off',
      after: after.windowEnabled ? 'On' : 'Off',
      category: 'window',
    });
  }

  let compensationDelta: string | undefined;
  try {
    const prevComp = generateRigidBoxDieline(before, 'all').compensationSummary;
    const nextComp = generateRigidBoxDieline(after, 'all').compensationSummary;
    if (nextComp.method === 'v-groove') {
      if (Math.abs(prevComp.vGrooveKerf - nextComp.vGrooveKerf) > 0.02 || before.creaseMethod !== after.creaseMethod) {
        compensationDelta = `V-groove kerf ${formatDim(prevComp.vGrooveKerf, unit, 2)} → ${formatDim(nextComp.vGrooveKerf, unit, 2)} ${unit} (depth ${formatDim(nextComp.vGrooveDepth, unit, 2)} ${unit})`;
      }
    } else if (
      Math.abs(prevComp.doubleCreaseGap - nextComp.doubleCreaseGap) > 0.02 ||
      before.creaseMethod !== after.creaseMethod
    ) {
      compensationDelta = `Crease offset ${formatDim(prevComp.doubleCreaseGap, unit, 2)} → ${formatDim(nextComp.doubleCreaseGap, unit, 2)} ${unit} (90° BA ${formatDim(nextComp.bendAllowance, unit, 2)} ${unit})`;
    }
  } catch {
    // Skip derived delta if geometry is temporarily invalid
  }

  return { diffs, compensationDelta };
}

export function normalizePatchForStyle(current: BoxParams, patch: Partial<BoxParams>): Partial<BoxParams> {
  const nextStyle = patch.style ?? current.style;
  const out: Partial<BoxParams> = { ...patch };

  if (patch.style && patch.style !== current.style) {
    if (SHEET_STOCK_STYLES.has(nextStyle)) {
      if (patch.creaseMethod === undefined) {
        out.creaseMethod = 'double-crease';
      }
      if (patch.includeWrap === undefined) {
        out.includeWrap = nextStyle === 'bag';
      }
      if (patch.boardThickness === undefined) {
        if ((nextStyle === 'rsc' || nextStyle === 'pizza') && (current.boardThickness < 1.0 || current.boardThickness > 5.0)) {
          out.boardThickness = nextStyle === 'pizza' ? 1.5 : 3.0;
        } else if (nextStyle === 'reft' && (current.boardThickness < 0.6 || current.boardThickness > 3.2)) {
          out.boardThickness = 1.5;
        } else if (nextStyle === 'bag' && current.boardThickness > 0.9) {
          out.boardThickness = 0.35;
        } else if (
          (nextStyle === 'rte' ||
            nextStyle === 'ste' ||
            nextStyle === 'crashlock' ||
            nextStyle === 'gable' ||
            nextStyle === 'pillow' ||
            nextStyle === 'polygon') &&
          current.boardThickness > 0.85
        ) {
          out.boardThickness = 0.45;
        }
      }
      if (nextStyle === 'crashlock') {
        out.crashlockHangTab = out.crashlockHangTab ?? current.crashlockHangTab ?? true;
        out.crashlockHangTabHeight = out.crashlockHangTabHeight ?? current.crashlockHangTabHeight ?? 28;
        out.crashlockHangSlotShape = out.crashlockHangSlotShape ?? current.crashlockHangSlotShape ?? 'round';
      }
      if (nextStyle === 'bag') {
        out.wrapTurnIn = current.wrapTurnIn < 20 ? 42 : current.wrapTurnIn;
        out.bagHandleDrop = out.bagHandleDrop ?? current.bagHandleDrop ?? 22;
        out.bagHandleSpacing = out.bagHandleSpacing ?? Math.min(110, Math.round((out.length ?? current.length) * 0.4));
        out.bagHandleHoleRadius = out.bagHandleHoleRadius ?? current.bagHandleHoleRadius ?? 3.0;
        out.bagBottomOverlap = out.bagBottomOverlap ?? current.bagBottomOverlap ?? 20;
      }
      if (nextStyle === 'gable') {
        out.gablePeakHeight = out.gablePeakHeight ?? Math.round(Math.max(24, Math.min((out.width ?? current.width) * 0.52, 65)));
      }
    } else if (SHEET_STOCK_STYLES.has(current.style)) {
      if (patch.boardThickness === undefined && current.boardThickness < 0.8) {
        out.boardThickness = 2.0;
      }
      if (patch.includeWrap === undefined) {
        out.includeWrap = true;
      }
    }
  }

  // Keep vGrooveWeb safely below board thickness when thickness shrinks
  const effT = out.boardThickness ?? current.boardThickness;
  if (effT > 0.25 && (out.vGrooveWeb ?? current.vGrooveWeb) >= effT - 0.15) {
    out.vGrooveWeb = Math.max(0.15, roundMm(effT * 0.2));
  }

  return out;
}

export function buildSummary(patch: Partial<BoxParams>, next: BoxParams): string {
  const parts: string[] = [];
  if (patch.style) {
    parts.push(STYLE_LABELS[patch.style]);
  }
  if (patch.length !== undefined || patch.width !== undefined || patch.height !== undefined) {
    const u = next.unit;
    const dec = u === 'in' ? 2 : 0;
    parts.push(
      `${formatDim(next.length, u, dec)}×${formatDim(next.width, u, dec)}×${formatDim(next.height, u, dec)} ${u}`
    );
  }
  if (patch.boardThickness !== undefined) {
    parts.push(`${next.boardThickness} mm board`);
  }
  if (patch.creaseMethod) {
    parts.push(patch.creaseMethod === 'v-groove' ? 'V-groove' : 'double-crease');
  }
  if (patch.rteBottomSeal && next.style === 'rte') {
    parts.push(patch.rteBottomSeal === 'glued' ? 'glued bottom' : 'tuck end');
  }
  if (patch.reftLockType && next.style === 'reft') {
    parts.push(patch.reftLockType === 'cherry' ? 'cherry locks' : 'front lock tabs');
  }
  if (patch.polygonSides && next.style === 'polygon') {
    parts.push(patch.polygonSides === 8 ? '8-sided octagon' : '6-sided hexagon');
  }
  if (patch.includeGlueFlaps === false) parts.push('no glue flaps');
  if (patch.includeGlueFlaps === true) parts.push('with glue flaps');
  if (patch.windowEnabled === true) parts.push('with window cutout');
  if (patch.windowEnabled === false) parts.push('remove window');
  if (parts.length === 0) return 'Updated dieline specification';
  return parts.join(' · ');
}

export class LocalRuleBasedDielineAgent implements DielineAgentAdapter {
  readonly id = 'local-parametric';
  readonly label = 'Local Intent Parser';

  async interpret(request: DielineAgentRequest): Promise<DielineAgentResponse> {
    const { prompt, currentParams, isNewBox = false, resolvedPatch, basePatch } = request;

    // Tiny calm async settle so loading state is perceivable without feeling sluggish
    await new Promise((resolve) => setTimeout(resolve, 110));

    // Step 2 after user answered the single clarifying question
    if (resolvedPatch && basePatch) {
      const mergedPatch = normalizePatchForStyle(currentParams, {
        ...basePatch,
        ...resolvedPatch,
      });
      const proposedParams: BoxParams = {
        ...currentParams,
        ...mergedPatch,
      };
      const { diffs, compensationDelta } = computeParamDiffs(currentParams, proposedParams);
      if (diffs.length === 0) {
        return {
          kind: 'error',
          error: 'No parameter changes were detected.',
          suggestion: 'Try changing dimensions, style, or board thickness.',
        };
      }
      return {
        kind: 'proposal',
        summary: buildSummary(mergedPatch, proposedParams),
        patch: mergedPatch,
        proposedParams,
        diffs,
        compensationDelta,
      };
    }

    const raw = prompt.trim();
    if (!raw) {
      return {
        kind: 'error',
        error: 'Enter a box request or command.',
        suggestion: 'Try "90×60×25 mm lid-and-base box, 2 mm board".',
      };
    }

    const lower = raw.toLowerCase();

    // Direct workspace commands (navigation / export / toggles)
    const cmd = detectCommandAction(lower);
    if (cmd) {
      return { kind: 'action', action: cmd.action, summary: cmd.summary };
    }

    const patch: Partial<BoxParams> = {};
    const notes: string[] = [];

    // 1. Style
    const detectedStyle = detectStyle(lower);
    if (detectedStyle) {
      patch.style = detectedStyle;
      if (isNewBox) {
        patch.partName = STYLE_LABELS[detectedStyle];
      }
    }
    const targetStyle = detectedStyle ?? currentParams.style;

    // 1b. Polygon side count (hex vs oct)
    if (targetStyle === 'polygon') {
      if (/(oct(agon(al)?)?|8[\s-]*sided)/.test(lower)) {
        patch.polygonSides = 8;
        if (isNewBox) patch.partName = 'Octagon Box';
      } else if (/(hex(agon(al)?)?|6[\s-]*sided)/.test(lower)) {
        patch.polygonSides = 6;
        if (isNewBox) patch.partName = 'Hexagon Box';
      }
    }
    // 1c. Pizza box variant & vents
    if (targetStyle === 'pizza') {
      if (/self[\s-]*lock/.test(lower)) {
        patch.pizzaVariant = 'self-locking';
      } else if (/standard\s*pizza|0426/.test(lower)) {
        patch.pizzaVariant = 'standard';
      }
      if (/(no|without|remove)\s+(steam\s*)?vents?/.test(lower)) {
        patch.pizzaVentHoles = false;
      } else if (/(steam\s*)?vents?/.test(lower)) {
        patch.pizzaVentHoles = true;
      }
    }

    // 2. Dimensions: L×W×H (supports x, ×, *, by) or radius/diameter for round/polygon boxes
    let explicitUnit: Unit | undefined;
    const tripleMatch = lower.match(
      /(\d+(?:\.\d+)?)\s*(mm|cm|in|inch|inches|")?\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|inch|inches|")?\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|inch|inches|")?/
    );
    if (tripleMatch) {
      const unitToken = (tripleMatch[6] || tripleMatch[4] || tripleMatch[2] || currentParams.unit).replace(
        /inch(es)?|"/,
        'in'
      ) as 'mm' | 'cm' | 'in';
      const l = roundMm(toMm(parseFloat(tripleMatch[1]), unitToken));
      const w = roundMm(toMm(parseFloat(tripleMatch[3]), unitToken));
      const h = roundMm(toMm(parseFloat(tripleMatch[5]), unitToken));
      if (l > 0 && w > 0 && h > 0) {
        patch.length = l;
        patch.width = w;
        patch.height = h;
        if (unitToken === 'in' || unitToken === 'mm') {
          explicitUnit = unitToken;
          patch.unit = unitToken;
        }
      }
    } else {
      // Named radius / diameter (e.g. "round box with a radius of 50mm", "diameter 90mm", "r=40")
      const radMatch = lower.match(
        /(?:\bradius\b|\brad\b|\br\b)\s*(?:of|is|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|inch|inches|")?/
      );
      const diaMatch = lower.match(
        /(?:\bdiameter\b|\bdia\b|ø)\s*(?:of|is|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|inch|inches|")?/
      );
      if (radMatch && (targetStyle === 'cylinder' || targetStyle === 'polygon')) {
        const u = ((radMatch[2] || currentParams.unit).replace(/inch(es)?|"/, 'in')) as 'mm' | 'cm' | 'in';
        const dia = roundMm(toMm(parseFloat(radMatch[1]) * 2, u));
        if (dia > 0) {
          patch.length = dia;
          patch.width = dia;
          if (u === 'in' || u === 'mm') {
            explicitUnit = u;
            patch.unit = u;
          }
          notes.push(`Converted radius ${radMatch[1]} ${u} to ${dia} mm outer diameter.`);
        }
      } else if (diaMatch && (targetStyle === 'cylinder' || targetStyle === 'polygon')) {
        const u = ((diaMatch[2] || currentParams.unit).replace(/inch(es)?|"/, 'in')) as 'mm' | 'cm' | 'in';
        const dia = roundMm(toMm(parseFloat(diaMatch[1]), u));
        if (dia > 0) {
          patch.length = dia;
          patch.width = dia;
          if (u === 'in' || u === 'mm') {
            explicitUnit = u;
            patch.unit = u;
          }
        }
      }
      // Named single dimensions (e.g. "length 120", "height 45 mm", "make it 10mm taller")
      const lMatch = lower.match(/(?:length|long|\bl\b)\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|")?/);
      const wMatch = lower.match(/(?:width|wide|\bw\b)\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|")?/);
      const hMatch = lower.match(/(?:height|tall|\bh\b)\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|")?/);
      if (lMatch) {
        const u = ((lMatch[2] || currentParams.unit).replace('"', 'in')) as 'mm' | 'cm' | 'in';
        patch.length = roundMm(toMm(parseFloat(lMatch[1]), u));
      }
      if (wMatch) {
        const u = ((wMatch[2] || currentParams.unit).replace('"', 'in')) as 'mm' | 'cm' | 'in';
        patch.width = roundMm(toMm(parseFloat(wMatch[1]), u));
      }
      if (hMatch) {
        const u = ((hMatch[2] || currentParams.unit).replace('"', 'in')) as 'mm' | 'cm' | 'in';
        patch.height = roundMm(toMm(parseFloat(hMatch[1]), u));
      }
    }

    // Relative height tweak: "10mm taller" / "5 mm shorter"
    const tallerMatch = lower.match(/(\d+(?:\.\d+)?)\s*(mm|cm|in)?\s*(taller|higher|deeper)/);
    if (tallerMatch) {
      const u = (tallerMatch[2] || currentParams.unit) as 'mm' | 'cm' | 'in';
      patch.height = roundMm((patch.height ?? currentParams.height) + toMm(parseFloat(tallerMatch[1]), u));
    }
    const shorterMatch = lower.match(/(\d+(?:\.\d+)?)\s*(mm|cm|in)?\s*(shorter|lower|shallower)/);
    if (shorterMatch) {
      const u = (shorterMatch[2] || currentParams.unit) as 'mm' | 'cm' | 'in';
      patch.height = Math.max(
        10,
        roundMm((patch.height ?? currentParams.height) - toMm(parseFloat(shorterMatch[1]), u))
      );
    }

    // Explicit unit switching
    if (!explicitUnit && /(in\s+inches|switch\s+to\s+in|use\s+inches|\bimperial\b)/.test(lower)) {
      patch.unit = 'in';
    } else if (!explicitUnit && /(in\s+mm|switch\s+to\s+mm|use\s+mm|\bmetric\b)/.test(lower)) {
      patch.unit = 'mm';
    }

    // Tuck flap side preference (long vs short side)
    if (/tuck\s*(flap|lid|end)?\s*on\s*(the\s*)?long\s*(side|edge)/.test(lower)) {
      const curL = patch.length ?? currentParams.length;
      const curW = patch.width ?? currentParams.width;
      if (curW > curL) {
        patch.length = curW;
        patch.width = curL;
      }
      if (!detectedStyle && targetStyle === 'telescoping') {
        notes.push(
          `Oriented longest edge (${Math.max(curL, curW)} mm) as Length for the lid tuck/opening side.`
        );
      } else {
        notes.push(`Tuck flap aligned to the long ${Math.max(curL, curW)} mm edge.`);
      }
    } else if (/tuck\s*(flap|lid|end)?\s*on\s*(the\s*)?short\s*(side|edge)/.test(lower)) {
      const curL = patch.length ?? currentParams.length;
      const curW = patch.width ?? currentParams.width;
      if (curL > curW) {
        patch.length = curW;
        patch.width = curL;
      }
      notes.push(`Tuck flap aligned to the short ${Math.min(curL, curW)} mm edge.`);
    }

    // 3. Lid depth / shoulder reveal / magnetic flap / drawers
    const lidMatch = lower.match(/lid\s*(?:depth|height)?\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in)?/);
    if (lidMatch) {
      const u = (lidMatch[2] || currentParams.unit) as 'mm' | 'cm' | 'in';
      patch.lidHeight = roundMm(toMm(parseFloat(lidMatch[1]), u));
    }
    const revealMatch = lower.match(/(?:reveal|neck|shoulder)\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in)?/);
    if (revealMatch) {
      const u = (revealMatch[2] || currentParams.unit) as 'mm' | 'cm' | 'in';
      patch.shoulderReveal = roundMm(toMm(parseFloat(revealMatch[1]), u));
    }
    const drawerMatch = lower.match(/(\d)\s*[-]?\s*drawers?/);
    if (drawerMatch) {
      patch.style = 'drawer';
      patch.drawerCount = Math.max(1, Math.min(6, parseInt(drawerMatch[1], 10)));
    }
    if (/side[\s-]*by[\s-]*side|horizontal\s+drawer/.test(lower)) {
      patch.drawerLayout = 'horizontal';
    } else if (/stacked\s+drawer|vertical\s+drawer/.test(lower)) {
      patch.drawerLayout = 'vertical';
    }

    // 4. Board thickness / flutes / GSM
    let thicknessSpecified = false;
    const thickMatch = lower.match(
      /(?:for\s+a?\s*|on\s+a?\s*|thickness\s*(?:of|to|=|:)?\s*|board\s*|stock\s*|caliper\s*)?(\d+(?:\.\d+)?)\s*mm\s*(?:board|greyboard|chipboard|cardboard|stock|carton|flute|corrugated|thick)?/
    );
    // Avoid mistaking dimensions/glue/bleed/lid for board thickness
    const thickExplicit = lower.match(
      /(\d+(?:\.\d+)?)\s*mm\s*(?:board|greyboard|chipboard|cardboard|stock|carton|corrugated|thick)|(?:board|thickness|caliper|stock)\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*mm/
    );
    if (thickExplicit) {
      const t = parseFloat(thickExplicit[1] || thickExplicit[2]);
      if (t >= 0.12 && t <= 4.5) {
        patch.boardThickness = roundMm(t);
        patch.materialLabel = defaultMaterialForStyle(targetStyle, patch.boardThickness);
        thicknessSpecified = true;
      }
    } else if (thickMatch && !tripleMatch && !lidMatch && !revealMatch) {
      const t = parseFloat(thickMatch[1]);
      if (t >= 0.15 && t <= 4.0) {
        patch.boardThickness = roundMm(t);
        patch.materialLabel = defaultMaterialForStyle(targetStyle, patch.boardThickness);
        thicknessSpecified = true;
      }
    }

    if (!thicknessSpecified) {
      if (/\be[\s-]*flute\b/.test(lower)) {
        patch.boardThickness = 1.5;
        patch.creaseMethod = 'double-crease';
        patch.materialLabel = '1.5mm E-Flute Corrugated Board';
        thicknessSpecified = true;
      } else if (/\bf[\s-]*flute\b/.test(lower)) {
        patch.boardThickness = 1.2;
        patch.creaseMethod = 'double-crease';
        patch.materialLabel = '1.2mm F-Flute Corrugated Board';
        thicknessSpecified = true;
      } else if (/\bb[\s-]*flute\b/.test(lower)) {
        patch.boardThickness = 3.0;
        patch.creaseMethod = 'double-crease';
        patch.materialLabel = '3.0mm B-Flute Corrugated Board';
        thicknessSpecified = true;
      } else if (/1200\s*gsm/.test(lower)) {
        patch.boardThickness = 2.0;
        patch.materialLabel = '1200gsm Greyboard (2.0mm)';
        thicknessSpecified = true;
      } else if (/1550\s*gsm|1500\s*gsm/.test(lower)) {
        patch.boardThickness = 2.5;
        patch.materialLabel = '1550gsm Rigid Board (2.5mm)';
        thicknessSpecified = true;
      } else if (/950\s*gsm|900\s*gsm/.test(lower)) {
        patch.boardThickness = 1.5;
        patch.materialLabel = '950gsm Greyboard (1.5mm)';
        thicknessSpecified = true;
      } else if (/350\s*gsm/.test(lower)) {
        patch.boardThickness = 0.45;
        patch.creaseMethod = 'double-crease';
        patch.materialLabel = '350gsm FBB Folding Carton (0.45mm)';
        thicknessSpecified = true;
      } else if (/280\s*gsm|300\s*gsm/.test(lower)) {
        patch.boardThickness = 0.35;
        patch.creaseMethod = 'double-crease';
        patch.materialLabel = '280–300gsm SBS Carton (0.35mm)';
        thicknessSpecified = true;
      }
    }

    // 5. Crease / milling method
    let creaseMethod: CreaseMethod | undefined;
    if (/v[\s-]*groove|v[\s-]*cut|milled/.test(lower)) {
      creaseMethod = 'v-groove';
      patch.creaseMethod = 'v-groove';
    } else if (/double[\s-]*crease|score\s*line|scored/.test(lower)) {
      creaseMethod = 'double-crease';
      patch.creaseMethod = 'double-crease';
    }
    const angleMatch = lower.match(/(90|100|120)\s*(?:°|deg|degree)/);
    if (angleMatch) {
      patch.vGrooveAngle = parseInt(angleMatch[1], 10);
      if (!creaseMethod) patch.creaseMethod = 'v-groove';
    }

    // 6. Glue method / flaps / lock style
    let glueMethodSpecified = false;
    if (/(no|without|remove|omit)\s+glue\s*(flap|tab)/.test(lower)) {
      patch.includeGlueFlaps = false;
      glueMethodSpecified = true;
    } else if (/(with|add|include)\s+glue\s*(flap|tab)/.test(lower)) {
      patch.includeGlueFlaps = true;
      glueMethodSpecified = true;
    }
    const glueLenMatch = lower.match(/glue\s*(?:flap|tab)?\s*(?:length|size|width)?\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|in)?/);
    if (glueLenMatch) {
      const u = (glueLenMatch[2] || currentParams.unit) as 'mm' | 'cm' | 'in';
      patch.glueFlapLength = roundMm(toMm(parseFloat(glueLenMatch[1]), u));
      patch.includeGlueFlaps = true;
      glueMethodSpecified = true;
    }

    if (/glued\s*(bottom|seal|base)/.test(lower)) {
      patch.rteBottomSeal = 'glued';
      glueMethodSpecified = true;
    } else if (/tuck\s*(bottom|end)/.test(lower)) {
      patch.rteBottomSeal = 'tuck';
      glueMethodSpecified = true;
    }
    if (/cherry\s*lock/.test(lower)) {
      patch.reftLockType = 'cherry';
    } else if (/(front\s*lock\s*tabs?|tab\s*lock)/.test(lower)) {
      patch.reftLockType = 'tabs';
    }

    // 7. Clearance, bleed, wrap, window
    const clearMatch = lower.match(/clearance\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|in)?/);
    if (clearMatch) {
      const u = (clearMatch[2] || 'mm') as 'mm' | 'in';
      patch.fitClearance = roundMm(toMm(parseFloat(clearMatch[1]), u));
    }
    const bleedMatch = lower.match(/bleed\s*(?:of|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(mm|in)?/);
    if (bleedMatch) {
      const u = (bleedMatch[2] || 'mm') as 'mm' | 'in';
      patch.bleed = roundMm(toMm(parseFloat(bleedMatch[1]), u));
    }
    if (/(no|without|remove)\s+wrap/.test(lower)) {
      patch.includeWrap = false;
    } else if (/(with|add|include)\s+wrap/.test(lower)) {
      patch.includeWrap = true;
    }
    if (/(no|without|remove)\s+window/.test(lower)) {
      patch.windowEnabled = false;
    } else if (/window/.test(lower)) {
      patch.windowEnabled = true;
      if (/circle|circular|round/.test(lower)) {
        patch.windowShape = 'circle';
      }
      if (/front/.test(lower)) patch.windowPanel = 'front';
      if (/top|lid/.test(lower)) patch.windowPanel = 'top';
      const winSize = lower.match(/window[^\d]*(\d+(?:\.\d+)?)\s*(?:x|×)\s*(\d+(?:\.\d+)?)/);
      if (winSize) {
        patch.windowLength = parseFloat(winSize[1]);
        patch.windowWidth = parseFloat(winSize[2]);
      }
    }

    // Ensure reasonable default lidHeight on brand-new small telescoping boxes
    if ((isNewBox || detectedStyle === 'telescoping') && patch.height !== undefined && patch.lidHeight === undefined) {
      patch.lidHeight = Math.max(14, Math.round(patch.height * 0.65));
    }

    if (Object.keys(patch).length === 0) {
      return {
        kind: 'error',
        error: `I couldn't map "${raw}" to box dimensions or a studio command.`,
        suggestion:
          'Try "90×60×25 mm lid-and-base box, 2 mm board", "set thickness to 2.5 mm", or "export dxf".',
      };
    }

    // Ask AT MOST ONE clarifying question — only when missing a production-critical value
    if (isNewBox && !thicknessSpecified) {
      return {
        kind: 'clarify',
        summary: `Board thickness needed for ${STYLE_LABELS[targetStyle]}`,
        clarification: {
          id: 'board-thickness',
          question: 'Which board thickness are you cutting on?',
          reason: 'Crease compensation and outer blank dimensions shift with material caliper.',
          options: thicknessOptionsForStyle(targetStyle),
          pendingPatch: patch,
          pendingSummary: buildSummary(patch, { ...currentParams, ...patch }),
          pendingNote: notes.length > 0 ? notes.join(' ') : undefined,
        },
      };
    }

    if (targetStyle === 'rte' && detectedStyle === 'rte' && !glueMethodSpecified) {
      return {
        kind: 'clarify',
        summary: 'Confirm bottom closure for Reverse Tuck carton',
        clarification: {
          id: 'rte-bottom-seal',
          question: 'Should the bottom closure be a tuck end or glued seal?',
          reason: 'Changes the bottom flap geometry and glue line on the production die.',
          options: [
            {
              label: 'Tuck end',
              detail: 'Re-closable both ends · no glue on bottom',
              patch: { rteBottomSeal: 'tuck' },
            },
            {
              label: 'Glued seal',
              detail: 'Tamper-secure bottom · top opening only',
              patch: { rteBottomSeal: 'glued' },
            },
          ],
          pendingPatch: patch,
          pendingSummary: buildSummary(patch, { ...currentParams, ...patch }),
          pendingNote: notes.length > 0 ? notes.join(' ') : undefined,
        },
      };
    }

    const normalized = normalizePatchForStyle(currentParams, patch);
    const proposedParams: BoxParams = { ...currentParams, ...normalized };
    const { diffs, compensationDelta } = computeParamDiffs(currentParams, proposedParams);

    if (diffs.length === 0) {
      return {
        kind: 'error',
        error: 'The dieline already matches those specifications.',
        suggestion: 'Adjust a dimension, board thickness, or ask to "export dxf".',
      };
    }

    return {
      kind: 'proposal',
      summary: buildSummary(normalized, proposedParams),
      note: notes.length > 0 ? notes.join(' ') : undefined,
      patch: normalized,
      proposedParams,
      diffs,
      compensationDelta,
    };
  }
}

export function createDefaultDielineAgent(): DielineAgentAdapter {
  return new LocalRuleBasedDielineAgent();
}

export function createBaseParamsForNewBox(): BoxParams {
  return { ...DEFAULT_BOX_PARAMS };
}
