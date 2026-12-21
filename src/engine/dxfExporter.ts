import {
  CadDimension,
  CadEntity,
  GeneratedDieline,
  LayerName,
  Unit,
} from '../types/dieline';

export interface ExportOptions {
  includedLayers: Set<LayerName>;
  unit: Unit;
  includeTitleBlock: boolean;
}

const DXF_LAYER_CONFIG: Record<LayerName, { color: number; ltype: string }> = {
  CUT: { color: 1, ltype: 'CONTINUOUS' },
  CREASE: { color: 5, ltype: 'DASHED' },
  FOLD: { color: 200, ltype: 'DASHED' },
  V_GROOVE: { color: 4, ltype: 'DASHDOT' },
  WRAP_CUT: { color: 30, ltype: 'CONTINUOUS' },
  ADVERT_ZONE: { color: 3, ltype: 'DASHED' },
  BLEED: { color: 6, ltype: 'DOTTED' },
  DIMENSIONS: { color: 7, ltype: 'CONTINUOUS' },
  TITLE_BLOCK: { color: 8, ltype: 'CONTINUOUS' },
};

function scaleVal(mm: number, unit: Unit): number {
  return unit === 'in' ? mm / 25.4 : mm;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(4) : '0.0000';
}

function expandDimensionToLinesAndText(dim: CadDimension): {
  lines: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  text: { x: number; y: number; text: string; rotation: number };
} {
  const dx = dim.x2 - dim.x1;
  const dy = dim.y2 - dim.y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const sign = dim.offset >= 0 ? 1 : -1;

  const p1x = dim.x1 + nx * dim.offset;
  const p1y = dim.y1 + ny * dim.offset;
  const p2x = dim.x2 + nx * dim.offset;
  const p2y = dim.y2 + ny * dim.offset;

  const extOverhang = 2.0 * sign;
  const gap = 1.5 * sign;

  const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [
    // Extension lines
    { x1: dim.x1 + nx * gap, y1: dim.y1 + ny * gap, x2: p1x + nx * extOverhang, y2: p1y + ny * extOverhang },
    { x1: dim.x2 + nx * gap, y1: dim.y2 + ny * gap, x2: p2x + nx * extOverhang, y2: p2y + ny * extOverhang },
    // Main dimension line
    { x1: p1x, y1: p1y, x2: p2x, y2: p2y },
  ];

  // Arrowheads (crisp CAD ticks)
  const arrowLen = 2.6;
  const arrowHalfW = 0.85;
  lines.push(
    { x1: p1x, y1: p1y, x2: p1x + ux * arrowLen + nx * arrowHalfW, y2: p1y + uy * arrowLen + ny * arrowHalfW },
    { x1: p1x, y1: p1y, x2: p1x + ux * arrowLen - nx * arrowHalfW, y2: p1y + uy * arrowLen - ny * arrowHalfW },
    { x1: p2x, y1: p2y, x2: p2x - ux * arrowLen + nx * arrowHalfW, y2: p2y - uy * arrowLen + ny * arrowHalfW },
    { x1: p2x, y1: p2y, x2: p2x - ux * arrowLen - nx * arrowHalfW, y2: p2y - uy * arrowLen - ny * arrowHalfW }
  );

  const midX = (p1x + p2x) / 2 + nx * (dim.offset >= 0 ? 2.5 : -2.5);
  const midY = (p1y + p2y) / 2 + ny * (dim.offset >= 0 ? 2.5 : -2.5);
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle > 90 || angle < -90) angle += 180;

  return {
    lines,
    text: { x: midX, y: midY, text: dim.label, rotation: -angle },
  };
}

export function exportToDxf(dieline: GeneratedDieline, options: ExportOptions): {
  content: string;
  entityCount: number;
} {
  const { includedLayers, unit, includeTitleBlock } = options;
  const activeBounds = includeTitleBlock ? dieline.sheetBounds : dieline.bounds;
  const originX = activeBounds.minX;
  const maxY = activeBounds.maxY;

  const toDxfX = (xMm: number) => scaleVal(xMm - originX, unit);
  const toDxfY = (yMm: number) => scaleVal(maxY - yMm, unit);
  const toDxfLen = (lenMm: number) => scaleVal(lenMm, unit);

  const out: string[] = [];
  const push = (...pairs: Array<[number, string | number]>) => {
    for (const [code, val] of pairs) {
      out.push(String(code), String(val));
    }
  };

  // HEADER SECTION (AutoCAD R12 AC1009 for universal CAD/CAM compatibility)
  push(
    [0, 'SECTION'],
    [2, 'HEADER'],
    [9, '$ACADVER'],
    [1, 'AC1009'],
    [9, '$INSUNITS'],
    [70, unit === 'in' ? 1 : 4],
    [9, '$MEASUREMENT'],
    [70, unit === 'in' ? 0 : 1],
    [9, '$EXTMIN'],
    [10, fmt(0)],
    [20, fmt(0)],
    [30, fmt(0)],
    [9, '$EXTMAX'],
    [10, fmt(toDxfLen(activeBounds.width))],
    [20, fmt(toDxfLen(activeBounds.height))],
    [30, fmt(0)],
    [0, 'ENDSEC']
  );

  // TABLES SECTION
  push([0, 'SECTION'], [2, 'TABLES']);

  // LTYPE Table
  push(
    [0, 'TABLE'],
    [2, 'LTYPE'],
    [70, 4],
    // CONTINUOUS
    [0, 'LTYPE'],
    [2, 'CONTINUOUS'],
    [70, 0],
    [3, 'Solid line'],
    [72, 65],
    [73, 0],
    [40, '0.0'],
    // DASHED
    [0, 'LTYPE'],
    [2, 'DASHED'],
    [70, 0],
    [3, 'Dashed __ __ __'],
    [72, 65],
    [73, 2],
    [40, fmt(toDxfLen(9))],
    [49, fmt(toDxfLen(6))],
    [49, fmt(toDxfLen(-3))],
    // DASHDOT
    [0, 'LTYPE'],
    [2, 'DASHDOT'],
    [70, 0],
    [3, 'Dash dot __ . __ .'],
    [72, 65],
    [73, 4],
    [40, fmt(toDxfLen(12))],
    [49, fmt(toDxfLen(6))],
    [49, fmt(toDxfLen(-2.5))],
    [49, fmt(toDxfLen(1))],
    [49, fmt(toDxfLen(-2.5))],
    // DOTTED
    [0, 'LTYPE'],
    [2, 'DOTTED'],
    [70, 0],
    [3, 'Dotted . . . .'],
    [72, 65],
    [73, 2],
    [40, fmt(toDxfLen(3))],
    [49, fmt(toDxfLen(0.5))],
    [49, fmt(toDxfLen(-2.5))],
    [0, 'ENDTAB']
  );

  // LAYER Table
  const layerNames = Object.keys(DXF_LAYER_CONFIG) as LayerName[];
  push([0, 'TABLE'], [2, 'LAYER'], [70, layerNames.length]);
  for (const name of layerNames) {
    const cfg = DXF_LAYER_CONFIG[name];
    push(
      [0, 'LAYER'],
      [2, name],
      [70, 0],
      [62, cfg.color],
      [6, cfg.ltype]
    );
  }
  push([0, 'ENDTAB']);
  push([0, 'ENDSEC']);

  // ENTITIES SECTION
  push([0, 'SECTION'], [2, 'ENTITIES']);

  let entityCount = 0;

  const emitLine = (layer: LayerName, x1: number, y1: number, x2: number, y2: number) => {
    push(
      [0, 'LINE'],
      [8, layer],
      [10, fmt(toDxfX(x1))],
      [20, fmt(toDxfY(y1))],
      [30, '0.0'],
      [11, fmt(toDxfX(x2))],
      [21, fmt(toDxfY(y2))],
      [31, '0.0']
    );
    entityCount++;
  };

  const emitText = (layer: LayerName, x: number, y: number, text: string, size: number, align: 'left' | 'center' | 'right' = 'left', rotation = 0) => {
    const dx = fmt(toDxfX(x));
    const dy = fmt(toDxfY(y));
    const h = fmt(toDxfLen(size));
    const pairs: Array<[number, string | number]> = [
      [0, 'TEXT'],
      [8, layer],
      [10, dx],
      [20, dy],
      [30, '0.0'],
      [40, h],
      [1, text],
      [50, fmt(rotation)],
    ];
    if (align === 'center') {
      pairs.push([72, 1], [11, dx], [21, dy], [31, '0.0']);
    } else if (align === 'right') {
      pairs.push([72, 2], [11, dx], [21, dy], [31, '0.0']);
    }
    push(...pairs);
    entityCount++;
  };

  const filtered: CadEntity[] = dieline.entities.filter((e) => {
    if (e.layer === 'TITLE_BLOCK' && !includeTitleBlock) return false;
    return includedLayers.has(e.layer);
  });

  for (const e of filtered) {
    if (e.kind === 'line') {
      emitLine(e.layer, e.x1, e.y1, e.x2, e.y2);
    } else if (e.kind === 'circle') {
      push(
        [0, 'CIRCLE'],
        [8, e.layer],
        [10, fmt(toDxfX(e.cx))],
        [20, fmt(toDxfY(e.cy))],
        [30, '0.0'],
        [40, fmt(toDxfLen(e.r))]
      );
      entityCount++;
    } else if (e.kind === 'arc') {
      // Convert SVG Y-down angles to DXF Y-up CCW degrees
      const normDeg = (rad: number) => (((rad * 180) / Math.PI) % 360 + 360) % 360;
      const isCwScreen = e.endAngle >= e.startAngle;
      const deg1 = normDeg(isCwScreen ? -e.endAngle : -e.startAngle);
      const deg2 = normDeg(isCwScreen ? -e.startAngle : -e.endAngle);
      push(
        [0, 'ARC'],
        [8, e.layer],
        [10, fmt(toDxfX(e.cx))],
        [20, fmt(toDxfY(e.cy))],
        [30, '0.0'],
        [40, fmt(toDxfLen(e.r))],
        [50, fmt(deg1)],
        [51, fmt(deg2)]
      );
      entityCount++;
    } else if (e.kind === 'text') {
      emitText(e.layer, e.x, e.y, e.text, e.size, e.align ?? 'left', e.rotation ?? 0);
    } else if (e.kind === 'dimension') {
      const expanded = expandDimensionToLinesAndText(e);
      for (const ln of expanded.lines) {
        emitLine('DIMENSIONS', ln.x1, ln.y1, ln.x2, ln.y2);
      }
      emitText(
        'DIMENSIONS',
        expanded.text.x,
        expanded.text.y,
        expanded.text.text,
        2.8,
        'center',
        expanded.text.rotation
      );
    }
  }

  push([0, 'ENDSEC'], [0, 'EOF']);

  return {
    content: out.join('\n'),
    entityCount,
  };
}
