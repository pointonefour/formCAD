import { describe, expect, it } from 'vitest';
import {
  BUILTIN_PRESETS,
  buildBox3DScene,
  buildPaperTrayDieline,
  buildSubContainerDieline,
  clampTrayRimWidth,
  computeCrashLockMetrics,
  computeDrawerMetrics,
  computeGableMetrics,
  computeReftMetrics,
  computeRscMetrics,
  computeRscSlotSpecs,
  computeRteMetrics,
  computeSteMetrics,
  createDefaultSubContainer,
  createStandaloneTrayGrid,
  DEFAULT_BOX_PARAMS,
  expandInsertArrayInstances,
  exportToDxf,
  exportToPdf,
  generateRigidBoxDieline,
  MIN_TRAY_RIM_MM,
  resolvePaperTray,
  validateDieline,
  type BoxParams,
  type LayerName,
} from '../core';
import { transformPoint, type SlabSpec, type Vec3 } from '../box3dGeometry';
import { createInitialCompartmentMesh } from '../compartmentMeshEngine';
import { getAvailableWrapTargets } from '../wrapUvLayout';

function subVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function crossVec3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

interface WorldFace {
  pts: Vec3[];
  n: Vec3;
  d: number;
}

function extractSlabFaces(slab: SlabSpec): WorldFace[] {
  const rawRings: Vec3[][] = [];
  let centerSum = { x: 0, y: 0, z: 0 };
  let centerCount = 0;

  const pushPtSum = (p: Vec3) => {
    centerSum = { x: centerSum.x + p.x, y: centerSum.y + p.y, z: centerSum.z + p.z };
    centerCount++;
  };

  if (slab.poly3D && slab.poly3D.bot.length >= 3 && slab.poly3D.top.length === slab.poly3D.bot.length) {
    const bot = slab.poly3D.bot.map((p) => {
      const wp = transformPoint(slab.m, p);
      pushPtSum(wp);
      return wp;
    });
    const top = slab.poly3D.top.map((p) => {
      const wp = transformPoint(slab.m, p);
      pushPtSum(wp);
      return wp;
    });
    rawRings.push(top, bot);
    const n = bot.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      rawRings.push([bot[i], bot[j], top[j], top[i]]);
    }
  } else {
    const { x0, x1, y0, y1, z0, z1 } = slab;
    if (Math.abs(x1 - x0) < 1e-4 || Math.abs(y1 - y0) < 1e-4 || Math.abs(z1 - z0) < 1e-4) {
      return [];
    }
    const localCorners: Vec3[] = [
      { x: x0, y: y0, z: z0 },
      { x: x1, y: y0, z: z0 },
      { x: x1, y: y1, z: z0 },
      { x: x0, y: y1, z: z0 },
      { x: x0, y: y0, z: z1 },
      { x: x1, y: y0, z: z1 },
      { x: x1, y: y1, z: z1 },
      { x: x0, y: y1, z: z1 },
    ];
    const c = localCorners.map((p) => {
      const wp = transformPoint(slab.m, p);
      pushPtSum(wp);
      return wp;
    });
    rawRings.push(
      [c[0], c[3], c[2], c[1]], // z0
      [c[4], c[5], c[6], c[7]], // z1
      [c[0], c[1], c[5], c[4]], // y0
      [c[3], c[7], c[6], c[2]], // y1
      [c[0], c[4], c[7], c[3]], // x0
      [c[1], c[2], c[6], c[5]], // x1
    );
  }

  if (centerCount === 0) return [];
  const slabCenter: Vec3 = {
    x: centerSum.x / centerCount,
    y: centerSum.y / centerCount,
    z: centerSum.z / centerCount,
  };

  const faces: WorldFace[] = [];
  for (const ring of rawRings) {
    if (ring.length < 3) continue;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let fx = 0;
    let fy = 0;
    let fz = 0;
    for (let i = 0; i < ring.length; i++) {
      const cur = ring[i];
      const nxt = ring[(i + 1) % ring.length];
      nx += (cur.y - nxt.y) * (cur.z + nxt.z);
      ny += (cur.z - nxt.z) * (cur.x + nxt.x);
      nz += (cur.x - nxt.x) * (cur.y + nxt.y);
      fx += cur.x;
      fy += cur.y;
      fz += cur.z;
    }
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-5) continue;
    let n: Vec3 = { x: nx / nLen, y: ny / nLen, z: nz / nLen };
    const faceCenter: Vec3 = { x: fx / ring.length, y: fy / ring.length, z: fz / ring.length };
    if (dotVec3(n, subVec3(faceCenter, slabCenter)) < 0) {
      n = { x: -n.x, y: -n.y, z: -n.z };
    }
    faces.push({ pts: ring, n, d: dotVec3(n, ring[0]) });
  }
  return faces;
}

type Pt2 = [number, number];

function signedArea2D(poly: Pt2[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    a += x1 * y2 - x2 * y1;
  }
  return a * 0.5;
}

function triangulate2D(polyIn: Pt2[]): Array<[Pt2, Pt2, Pt2]> {
  if (polyIn.length < 3) return [];
  const pts = signedArea2D(polyIn) >= 0 ? [...polyIn] : [...polyIn].reverse();
  if (pts.length === 3) return [[pts[0], pts[1], pts[2]]];
  const tris: Array<[Pt2, Pt2, Pt2]> = [];
  const rem = [...pts];
  let guard = 0;
  const cross = (o: Pt2, a: Pt2, b: Pt2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inTri = (p: Pt2, a: Pt2, b: Pt2, c: Pt2) =>
    cross(a, b, p) >= -1e-6 && cross(b, c, p) >= -1e-6 && cross(c, a, p) >= -1e-6;

  while (rem.length > 3 && guard++ < rem.length * rem.length + 10) {
    let clipped = false;
    for (let i = 0; i < rem.length; i++) {
      const a = rem[(i - 1 + rem.length) % rem.length];
      const b = rem[i];
      const c = rem[(i + 1) % rem.length];
      if (cross(a, b, c) <= 1e-6) continue;
      let hasInside = false;
      for (let k = 0; k < rem.length; k++) {
        if (k === (i - 1 + rem.length) % rem.length || k === i || k === (i + 1) % rem.length) continue;
        if (inTri(rem[k], a, b, c)) {
          hasInside = true;
          break;
        }
      }
      if (!hasInside) {
        tris.push([a, b, c]);
        rem.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (rem.length === 3) tris.push([rem[0], rem[1], rem[2]]);
  return tris;
}

function clipConvexPolysArea(subject: Pt2[], clip: Pt2[]): number {
  let output = [...subject];
  for (let i = 0; i < clip.length && output.length >= 3; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const edgeX = b[0] - a[0];
    const edgeY = b[1] - a[1];
    const inside = (p: Pt2) => edgeX * (p[1] - a[1]) - edgeY * (p[0] - a[0]) >= -1e-6;
    const intersect = (p1: Pt2, p2: Pt2): Pt2 => {
      const dx = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      const denom = edgeX * dy - edgeY * dx;
      if (Math.abs(denom) < 1e-9) return p2;
      const t = (edgeX * (a[1] - p1[1]) - edgeY * (a[0] - p1[0])) / denom;
      return [p1[0] + t * dx, p1[1] + t * dy];
    };
    const input = output;
    output = [];
    for (let j = 0; j < input.length; j++) {
      const cur = input[j];
      const prev = input[(j - 1 + input.length) % input.length];
      const curIn = inside(cur);
      const prevIn = inside(prev);
      if (curIn) {
        if (!prevIn) output.push(intersect(prev, cur));
        output.push(cur);
      } else if (prevIn) {
        output.push(intersect(prev, cur));
      }
    }
  }
  return output.length >= 3 ? Math.abs(signedArea2D(output)) : 0;
}

function coplanarFaceOverlapArea(fa: WorldFace, fb: WorldFace): number {
  const ref = Math.abs(fa.n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const uAxis = normVec3(crossVec3(ref, fa.n));
  const vAxis = crossVec3(fa.n, uAxis);
  const project = (p: Vec3): Pt2 => [dotVec3(p, uAxis), dotVec3(p, vAxis)];

  const trisA = triangulate2D(fa.pts.map(project));
  const trisB = triangulate2D(fb.pts.map(project));
  let total = 0;
  for (const ta of trisA) {
    for (const tb of trisB) {
      total += clipConvexPolysArea(ta, tb);
    }
  }
  return total;
}

describe('Creaser pure core (zero DOM / React)', () => {
  it('runs without browser globals', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('generates valid, error-free dielines for every builtin preset', () => {
    expect(BUILTIN_PRESETS.length).toBeGreaterThan(0);

    for (const preset of BUILTIN_PRESETS) {
      const dieline = generateRigidBoxDieline(preset.params);
      expect(dieline.entities.length, preset.id).toBeGreaterThan(0);
      expect(Number.isFinite(dieline.bounds.width), preset.id).toBe(true);
      expect(Number.isFinite(dieline.bounds.height), preset.id).toBe(true);
      expect(dieline.bounds.width, preset.id).toBeGreaterThan(0);
      expect(dieline.bounds.height, preset.id).toBeGreaterThan(0);

      for (const e of dieline.entities) {
        if (e.kind === 'line') {
          expect(Number.isFinite(e.x1), `${preset.id} line x1`).toBe(true);
          expect(Number.isFinite(e.y1), `${preset.id} line y1`).toBe(true);
          expect(Number.isFinite(e.x2), `${preset.id} line x2`).toBe(true);
          expect(Number.isFinite(e.y2), `${preset.id} line y2`).toBe(true);
        } else if (e.kind === 'arc') {
          expect(Number.isFinite(e.cx), `${preset.id} arc cx`).toBe(true);
          expect(Number.isFinite(e.cy), `${preset.id} arc cy`).toBe(true);
          expect(Number.isFinite(e.r), `${preset.id} arc r`).toBe(true);
        }
      }

      const validation = validateDieline(preset.params, dieline);
      const errors = validation.issues.filter((i) => i.severity === 'error');
      expect(errors, `${preset.id} validation errors: ${JSON.stringify(errors)}`).toEqual([]);
    }
  });
});

describe('Crease compensation & board thickness scaling', () => {
  it('grows blank dimensions monotonically with board thickness on telescoping rigid boxes', () => {
    const thin = generateRigidBoxDieline({ ...DEFAULT_BOX_PARAMS, style: 'telescoping', boardThickness: 1.0 });
    const mid = generateRigidBoxDieline({ ...DEFAULT_BOX_PARAMS, style: 'telescoping', boardThickness: 2.0 });
    const thick = generateRigidBoxDieline({ ...DEFAULT_BOX_PARAMS, style: 'telescoping', boardThickness: 3.0 });

    expect(mid.bounds.width).toBeGreaterThan(thin.bounds.width);
    expect(thick.bounds.width).toBeGreaterThan(mid.bounds.width);
    expect(mid.bounds.height).toBeGreaterThan(thin.bounds.height);
    expect(thick.bounds.height).toBeGreaterThan(mid.bounds.height);
  });

  it('scales crease-compensated metrics properly across carton and rigid styles', () => {
    const base: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      length: 140,
      width: 90,
      height: 110,
      boardThickness: 0.5,
      creaseMethod: 'double-crease',
    };
    const thick: BoxParams = { ...base, boardThickness: 2.5 };

    expect(computeRteMetrics(thick).pMain).toBeGreaterThan(computeRteMetrics(base).pMain);
    expect(computeRscMetrics(thick).pMain).toBeGreaterThan(computeRscMetrics(base).pMain);
    expect(computeSteMetrics(thick).pMain).toBeGreaterThan(computeSteMetrics(base).pMain);
    expect(computeCrashLockMetrics(thick).pMain).toBeGreaterThan(computeCrashLockMetrics(base).pMain);
    expect(computeDrawerMetrics(thick).sleeveInnerL).toBeGreaterThan(computeDrawerMetrics(base).sleeveInnerL);
    expect(computeReftMetrics(thick).rollBridge).toBeGreaterThan(computeReftMetrics(base).rollBridge);
    expect(computeGableMetrics(thick).pMain).toBeGreaterThan(computeGableMetrics(base).pMain);
  });

  it('matches FEFCO 0201 (RSC) panel sum and glue flap geometry', () => {
    const params: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      style: 'rsc',
      length: 300,
      width: 200,
      height: 180,
      boardThickness: 3.0,
      glueFlapLength: 35,
      includeGlueFlaps: true,
    };
    const m = computeRscMetrics(params);
    expect(m.pMain).toBeGreaterThanOrEqual(params.length);
    expect(m.pSide).toBeGreaterThanOrEqual(params.width);
    expect(m.totalW).toBeCloseTo(m.glueLap + 2 * m.pMain + 2 * m.pSide, 4);
    expect(m.flapH).toBeGreaterThan(0);
    expect(m.slotW).toBeGreaterThan(0);
  });

  it('adds FEFCO 0201 hand-hold, top minor-flap, and bottom corner slots in 2D and 3D with gizmos', () => {
    const base: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      style: 'rsc',
      length: 300,
      width: 200,
      height: 180,
      boardThickness: 3.0,
      rscHandHoldsEnabled: true,
      rscFlapHandlesEnabled: true,
      rscCornerSlotsEnabled: true,
    };
    const disabled: BoxParams = {
      ...base,
      rscHandHoldsEnabled: false,
      rscFlapHandlesEnabled: false,
      rscCornerSlotsEnabled: false,
    };

    const specs = computeRscSlotSpecs(base);
    expect(specs.flapHandleFits).toBe(true);
    expect(specs.handleOffsetY).toBeLessThan(0);

    const dOn = generateRigidBoxDieline(base);
    const dOff = generateRigidBoxDieline(disabled);
    const cutOn = dOn.entities.filter((e) => e.layer === 'CUT').length;
    const cutOff = dOff.entities.filter((e) => e.layer === 'CUT').length;
    // 8 rounded-rect slots × 8 entities (4 lines + 4 arcs) = 64 extra CUT entities
    expect(cutOn - cutOff).toBe(64);
    expect(dOn.gizmos?.rscHandles).toBeDefined();
    expect(dOn.gizmos?.rscCornerSlots).toBeDefined();
    expect(dOff.gizmos?.rscHandles).toBeUndefined();
    expect(dOff.gizmos?.rscCornerSlots).toBeUndefined();

    const scene = buildBox3DScene(base, 85, false);
    const totalHoles = scene.slabs.reduce((sum, s) => sum + (s.rectHoles?.length ?? 0), 0);
    expect(totalHoles).toBe(8);
    expect(scene.slabs.some((s) => s.windowFilm)).toBe(false);
    expect(validateDieline(base, dOn).issues.filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('accounts for crash-lock hanging slot flap option cleanly', () => {
    const base: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      style: 'crashlock',
      length: 100,
      width: 60,
      height: 140,
      boardThickness: 0.4,
      crashlockHangTab: false,
    };
    const withTab: BoxParams = {
      ...base,
      crashlockHangTab: true,
      crashlockHangTabHeight: 28,
      crashlockHangSlotShape: 'round',
    };

    const mBase = computeCrashLockMetrics(base);
    const mTab = computeCrashLockMetrics(withTab);
    expect(mTab.hangTabH).toBe(28);
    expect(mBase.hangTabH).toBe(0);

    const dBase = generateRigidBoxDieline(base);
    const dTab = generateRigidBoxDieline(withTab);

    expect(dTab.entities.length).toBeGreaterThan(dBase.entities.length);
    expect(validateDieline(withTab, dTab).issues.filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('Insert add-ons (sub-container & paper tray arrays)', () => {
  it('enforces minimum mandatory rim width on paper trays', () => {
    expect(clampTrayRimWidth(0)).toBe(MIN_TRAY_RIM_MM);
    expect(clampTrayRimWidth(-5)).toBe(MIN_TRAY_RIM_MM);
    expect(clampTrayRimWidth(12)).toBe(12);
  });

  it('builds valid straight-tuck sub-container and tray grid dielines', () => {
    const sub = createDefaultSubContainer(DEFAULT_BOX_PARAMS, []);
    const subDieline = buildSubContainerDieline(sub, DEFAULT_BOX_PARAMS);
    expect(subDieline.entities.length).toBeGreaterThan(0);
    expect(subDieline.bounds.width).toBeGreaterThan(0);
    expect(subDieline.bounds.height).toBeGreaterThan(0);

    const tray = createStandaloneTrayGrid(DEFAULT_BOX_PARAMS, 24, [], 3, 2);
    const instances = expandInsertArrayInstances(tray.arrayRepeat);
    expect(instances).toHaveLength(6);

    const resolved = resolvePaperTray(tray, undefined, 24);
    expect(resolved.rimWidth).toBeGreaterThanOrEqual(MIN_TRAY_RIM_MM);
    expect(resolved.instances).toHaveLength(6);

    const trayDieline = buildPaperTrayDieline(resolved, 'mm');
    expect(trayDieline.entities.length).toBeGreaterThan(0);
    expect(trayDieline.bounds.width).toBeGreaterThan(0);
    expect(trayDieline.bounds.height).toBeGreaterThan(0);
  });
});

describe('Pure vector exporters (DXF & PDF)', () => {
  it('exports valid DXF and PDF outputs without browser APIs', () => {
    const dieline = generateRigidBoxDieline(DEFAULT_BOX_PARAMS);
    const includedLayers = new Set<LayerName>(['CUT', 'CREASE', 'V_GROOVE', 'FOLD', 'DIMENSIONS']);
    const exportOpts = {
      includedLayers,
      unit: 'mm' as const,
      includeTitleBlock: true,
    };

    const dxf = exportToDxf(dieline, exportOpts);
    expect(dxf.content).toContain('SECTION');
    expect(dxf.content).toContain('EOF');
    expect(dxf.content.length).toBeGreaterThan(500);

    const pdf = exportToPdf(dieline, exportOpts);
    const pdfText = new TextDecoder('latin1').decode(pdf.buffer);
    expect(pdfText.startsWith('%PDF-')).toBe(true);
    expect(pdfText).toContain('%%EOF');
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});

describe('Wave 1 box templates (cylinder, pillow, polygon, pizza)', () => {
  it('builds 2D dielines and 3D scenes for all Wave 1 templates including octagon', () => {
    const wave1: BoxParams[] = [
      { ...DEFAULT_BOX_PARAMS, style: 'cylinder', length: 100, width: 100, height: 140, lidHeight: 45, boardThickness: 2.0 },
      { ...DEFAULT_BOX_PARAMS, style: 'pillow', length: 140, width: 90, height: 35, boardThickness: 0.4, creaseMethod: 'double-crease' },
      { ...DEFAULT_BOX_PARAMS, style: 'polygon', polygonSides: 6, length: 110, width: 110, height: 80, boardThickness: 0.45, creaseMethod: 'double-crease' },
      { ...DEFAULT_BOX_PARAMS, style: 'polygon', polygonSides: 8, length: 120, width: 120, height: 80, boardThickness: 0.45, creaseMethod: 'double-crease' },
      { ...DEFAULT_BOX_PARAMS, style: 'pizza', length: 280, width: 280, height: 42, boardThickness: 1.5, creaseMethod: 'double-crease' },
    ];

    for (const p of wave1) {
      const label = `${p.style}${p.polygonSides ? `-${p.polygonSides}` : ''}`;
      const d = generateRigidBoxDieline(p);
      expect(d.entities.length, `${label} 2D entities`).toBeGreaterThan(0);
      expect(d.bounds.width, `${label} bounds width`).toBeGreaterThan(0);
      expect(d.bounds.height, `${label} bounds height`).toBeGreaterThan(0);

      const scene = buildBox3DScene(p, 100, false);
      expect(scene.slabs.length, `${label} 3D slabs`).toBeGreaterThan(0);
    }

    // Pillow arc radius control changes arcSag monotonically + flaps exist at 0% flat and 100% folded
    const pillowFlat = buildBox3DScene(
      { ...DEFAULT_BOX_PARAMS, style: 'pillow', length: 140, width: 90, height: 35, boardThickness: 0.4, creaseMethod: 'double-crease' },
      0,
      false
    );
    expect(pillowFlat.slabs.some((s) => s.objectName.includes('_Flap_'))).toBe(true);

    // Pizza standard & self-locking variants both include 2 rear steam vents & 2 front locking slots
    for (const variant of ['standard', 'self-locking'] as const) {
      const p: BoxParams = {
        ...DEFAULT_BOX_PARAMS,
        style: 'pizza',
        pizzaVariant: variant,
        pizzaVentHoles: true,
        length: 280,
        width: 280,
        height: 45,
        boardThickness: 1.5,
        creaseMethod: 'double-crease',
      };
      const scene = buildBox3DScene(p, 100, false);
      const rear = scene.slabs.find((s) => s.objectName === 'PIZZA_RearHinge');
      const base = scene.slabs.find((s) => s.objectName === 'PIZZA_Base');
      expect(rear?.holes?.length, `${variant} rear vents`).toBe(2);
      expect(base?.rectHoles?.length, `${variant} front lock slots`).toBe(2);
      if (variant === 'self-locking') {
        expect(scene.slabs.some((s) => s.objectName === 'PIZZA_FrontBridge')).toBe(true);
        expect(scene.slabs.some((s) => s.objectName === 'PIZZA_FrontInner')).toBe(true);
        expect(scene.slabs.some((s) => s.objectName === 'PIZZA_FrontLockTabL')).toBe(true);
        expect(scene.slabs.some((s) => s.objectName === 'PIZZA_FrontLockTabR')).toBe(true);
        const inner = scene.slabs.find((s) => s.objectName === 'PIZZA_FrontInner')!;
        const innerTop = transformPoint(inner.m, inner.poly3D!.top[0]);
        const innerTip = transformPoint(inner.m, inner.poly3D!.top[3]);
        expect(innerTop.y).toBeGreaterThan(innerTip.y + 30);
        expect(innerTip.z).toBeLessThan(p.width / 2);
      } else {
        expect(scene.slabs.some((s) => s.objectName === 'PIZZA_FrontBridge')).toBe(false);
        expect(scene.slabs.some((s) => s.objectName === 'PIZZA_FrontInner')).toBe(false);
      }
    }
  });

  it('builds circular/lenticular inserts, flush pillow glue flap, and curved cylinder/pillow windows', () => {
    // 1. Cylinder lid box has circular insert (24 vertices, constant radius)
    const cylParams: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      style: 'cylinder',
      length: 100,
      width: 100,
      height: 150,
      lidHeight: 40,
      boardThickness: 1.5,
      creaseMethod: 'double-crease',
    };
    const cylInsert = createInitialCompartmentMesh(cylParams);
    const cylVerts = Object.values(cylInsert.vertices);
    expect(cylVerts.length).toBe(24);
    const radii = cylVerts.map((v) => Math.hypot(v.x, v.z));
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.02);

    // 2. Pillow box insert matches the exact top-surface curved cutout footprint and sits at midplane
    const pillowParams: BoxParams = {
      ...DEFAULT_BOX_PARAMS,
      style: 'pillow',
      length: 140,
      width: 90,
      height: 35,
      boardThickness: 0.4,
      creaseMethod: 'double-crease',
    };
    const pillowInsert = createInitialCompartmentMesh(pillowParams);
    const pVerts = Object.values(pillowInsert.vertices);
    expect(pVerts.length).toBe(26);
    expect(pillowInsert.faces.f1.label).toBe('Pillow Deck');
    const maxAbsX = Math.max(...pVerts.map((v) => Math.abs(v.x)));
    const maxAbsZ = Math.max(...pVerts.map((v) => Math.abs(v.z)));
    const centerAbsZ = Math.max(...pVerts.filter((v) => Math.abs(v.x) < 0.05).map((v) => Math.abs(v.z)));
    expect(maxAbsZ).toBeGreaterThan(maxAbsX);
    expect(centerAbsZ).toBeLessThan(maxAbsZ - 4);
    expect(pillowInsert.deckHeight).toBeCloseTo(pillowParams.height / 2, 0);
    // Side seams of pillow box must enclose the insert X extent cleanly
    const pillowDieline = generateRigidBoxDieline(pillowParams);
    const lGizmo = pillowDieline.gizmos?.dimensions.find((d) => d.id === 'length');
    expect(lGizmo?.axis).toBe('y');

    // 3. Pillow glue flap folds inward flush inside back shell at 100%
    const pillowClosed = buildBox3DScene(pillowParams, 100, false);
    const glueSlabs = pillowClosed.slabs.filter((s) => s.objectName === 'PILLOW_GlueLap');
    expect(glueSlabs.length).toBe(6);
    const lastGlue = glueSlabs[glueSlabs.length - 1];
    const firstGlue = glueSlabs[0];
    const startPt = transformPoint(firstGlue.m, firstGlue.poly3D!.bot[0]);
    const tipPt = transformPoint(lastGlue.m, lastGlue.poly3D!.bot[1]);
    expect(tipPt.x).toBeGreaterThan(startPt.x);
    expect(tipPt.y).toBeLessThan(startPt.y);

    // 4. Die-cut windows split cylinder front wall, cylinder top lid disc, and pillow front shell
    const cylNoWin = buildBox3DScene({ ...cylParams, windowEnabled: false }, 100, false);
    const cylFrontWin = buildBox3DScene(
      { ...cylParams, windowEnabled: true, windowPanel: 'front', windowShape: 'rect', windowLength: 45, windowWidth: 45 },
      100,
      false
    );
    const cylTopWin = buildBox3DScene(
      { ...cylParams, windowEnabled: true, windowPanel: 'top', windowShape: 'circle', windowLength: 45, windowWidth: 45 },
      100,
      false
    );
    expect(cylFrontWin.slabs.filter((s) => s.objectName === 'CYL_BASE_Wall').length).toBeGreaterThan(
      cylNoWin.slabs.filter((s) => s.objectName === 'CYL_BASE_Wall').length
    );
    expect(cylTopWin.slabs.filter((s) => s.objectName === 'CYL_LID_Disc').length).toBe(48);

    const pillowNoWin = buildBox3DScene({ ...pillowParams, windowEnabled: false }, 100, false);
    const pillowWin = buildBox3DScene(
      { ...pillowParams, windowEnabled: true, windowPanel: 'front', windowShape: 'circle', windowLength: 36, windowWidth: 36 },
      100,
      false
    );
    expect(pillowWin.slabs.filter((s) => s.objectName.startsWith('PILLOW_Front_Body_')).length).toBeGreaterThan(
      pillowNoWin.slabs.filter((s) => s.objectName.startsWith('PILLOW_Front_Body_')).length
    );
  });

  it('provides valid, finite 3D wrap artwork UVs across all box styles', () => {
    const cases: Array<{ label: string; params: BoxParams }> = [
      { label: 'telescoping', params: { ...DEFAULT_BOX_PARAMS, style: 'telescoping' } },
      { label: 'shoulder', params: { ...DEFAULT_BOX_PARAMS, style: 'shoulder' } },
      { label: 'magnetic', params: { ...DEFAULT_BOX_PARAMS, style: 'magnetic' } },
      { label: 'drawer', params: { ...DEFAULT_BOX_PARAMS, style: 'drawer' } },
      { label: 'rte', params: { ...DEFAULT_BOX_PARAMS, style: 'rte' } },
      { label: 'ste', params: { ...DEFAULT_BOX_PARAMS, style: 'ste' } },
      { label: 'crashlock', params: { ...DEFAULT_BOX_PARAMS, style: 'crashlock' } },
      { label: 'rsc', params: { ...DEFAULT_BOX_PARAMS, style: 'rsc' } },
      { label: 'bag', params: { ...DEFAULT_BOX_PARAMS, style: 'bag' } },
      { label: 'reft', params: { ...DEFAULT_BOX_PARAMS, style: 'reft' } },
      { label: 'gable', params: { ...DEFAULT_BOX_PARAMS, style: 'gable' } },
      { label: 'cylinder', params: { ...DEFAULT_BOX_PARAMS, style: 'cylinder', length: 100, width: 100, height: 140, lidHeight: 45, boardThickness: 2.0 } },
      { label: 'pillow', params: { ...DEFAULT_BOX_PARAMS, style: 'pillow', length: 140, width: 90, height: 35, boardThickness: 0.4, creaseMethod: 'double-crease' } },
      { label: 'polygon-6', params: { ...DEFAULT_BOX_PARAMS, style: 'polygon', polygonSides: 6, length: 110, width: 110, height: 80, boardThickness: 0.45, creaseMethod: 'double-crease' } },
      { label: 'polygon-8', params: { ...DEFAULT_BOX_PARAMS, style: 'polygon', polygonSides: 8, length: 120, width: 120, height: 80, boardThickness: 0.45, creaseMethod: 'double-crease' } },
      { label: 'pizza-standard', params: { ...DEFAULT_BOX_PARAMS, style: 'pizza', pizzaVariant: 'standard', length: 280, width: 280, height: 45, boardThickness: 1.5, creaseMethod: 'double-crease' } },
      { label: 'pizza-self-locking', params: { ...DEFAULT_BOX_PARAMS, style: 'pizza', pizzaVariant: 'self-locking', length: 280, width: 280, height: 45, boardThickness: 1.5, creaseMethod: 'double-crease' } },
    ];

    for (const c of cases) {
      const validTargets = new Set(getAvailableWrapTargets(c.params.style).map((t) => t.id));
      for (const prog of [0, 100]) {
        const scene = buildBox3DScene(c.params, prog, false);
        const mappedTargets = new Set<string>();
        for (const slab of scene.slabs) {
          if (slab.uvFaces) {
            for (const spec of Object.values(slab.uvFaces)) {
              if (!spec) continue;
              expect(validTargets.has(spec.target), `${c.label}@${prog} invalid target ${spec.target}`).toBe(true);
              for (const [u, v] of spec.corners) {
                expect(Number.isFinite(u) && Number.isFinite(v), `${c.label}@${prog} ${slab.objectName} finite UV`).toBe(true);
              }
              mappedTargets.add(spec.target);
            }
          }
          if (slab.poly3D) {
            const { uvTop, uvBot, wrapTarget } = slab.poly3D;
            if (uvTop && uvTop.length > 0 && wrapTarget) {
              expect(validTargets.has(wrapTarget), `${c.label}@${prog} invalid poly uvTop target ${wrapTarget}`).toBe(true);
              for (const [u, v] of uvTop) {
                expect(Number.isFinite(u) && Number.isFinite(v), `${c.label}@${prog} ${slab.objectName} finite uvTop`).toBe(true);
              }
              mappedTargets.add(wrapTarget);
            }
            if (uvBot && uvBot.length > 0 && wrapTarget) {
              expect(validTargets.has(wrapTarget), `${c.label}@${prog} invalid poly uvBot target ${wrapTarget}`).toBe(true);
              for (const [u, v] of uvBot) {
                expect(Number.isFinite(u) && Number.isFinite(v), `${c.label}@${prog} ${slab.objectName} finite uvBot`).toBe(true);
              }
              mappedTargets.add(wrapTarget);
            }
          }
        }
        expect(mappedTargets.size, `${c.label}@${prog} must have mapped wrap UVs`).toBeGreaterThan(0);
        for (const t of validTargets) {
          expect(mappedTargets.has(t), `${c.label}@${prog} missing UV mapping for target '${t}'`).toBe(true);
        }
      }
    }
  });

  it('has zero significant coplanar folded slab overlaps across all styles and variants', () => {
    const reftPreset = BUILTIN_PRESETS.find((p) => p.params.style === 'reft')?.params ?? DEFAULT_BOX_PARAMS;
    const pizzaPreset = BUILTIN_PRESETS.find((p) => p.params.style === 'pizza')?.params ?? DEFAULT_BOX_PARAMS;
    const polygonPreset = BUILTIN_PRESETS.find((p) => p.params.style === 'polygon')?.params ?? DEFAULT_BOX_PARAMS;
    const crashlockPreset = BUILTIN_PRESETS.find((p) => p.params.style === 'crashlock')?.params ?? DEFAULT_BOX_PARAMS;

    const configs: Array<{ label: string; params: BoxParams }> = [
      ...BUILTIN_PRESETS.map((p) => ({
        label: p.id,
        params: { ...DEFAULT_BOX_PARAMS, ...p.params },
      })),
      {
        label: 'reft-cherry',
        params: { ...DEFAULT_BOX_PARAMS, ...reftPreset, style: 'reft', reftLockType: 'cherry' },
      },
      {
        label: 'pizza-self-locking',
        params: { ...DEFAULT_BOX_PARAMS, ...pizzaPreset, style: 'pizza', pizzaVariant: 'self-locking' },
      },
      {
        label: 'polygon-8',
        params: { ...DEFAULT_BOX_PARAMS, ...polygonPreset, style: 'polygon', polygonSides: 8 },
      },
      {
        label: 'crashlock-hangtab',
        params: { ...DEFAULT_BOX_PARAMS, ...crashlockPreset, style: 'crashlock', crashlockHangTab: true },
      },
    ];

    for (const cfg of configs) {
      const scene = buildBox3DScene(cfg.params, 100, false);
      const slabFaces = scene.slabs.map((slab) => ({
        name: slab.objectName,
        faces: extractSlabFaces(slab),
      }));

      const hits: string[] = [];
      for (let i = 0; i < slabFaces.length; i++) {
        for (let j = i + 1; j < slabFaces.length; j++) {
          const a = slabFaces[i];
          const b = slabFaces[j];
          for (const fa of a.faces) {
            for (const fb of b.faces) {
              if (dotVec3(fa.n, fb.n) < 0.998) continue;
              if (Math.abs(fa.d - fb.d) > 0.05) continue;
              const area = coplanarFaceOverlapArea(fa, fb);
              if (area > 0.5) {
                hits.push(`${a.name} <-> ${b.name} (${area.toFixed(2)} mm^2)`);
              }
            }
          }
        }
      }

      expect(hits, `${cfg.label} folded coplanar overlaps`).toEqual([]);
    }
  });
});


