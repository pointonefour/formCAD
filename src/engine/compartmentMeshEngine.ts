import polygonClipping, { MultiPolygon, Polygon, Ring } from 'polygon-clipping';
import {
  BoxParams,
  CadEntity,
  CircleCutout,
  CompartmentEdge,
  CompartmentFace,
  CompartmentMeshState,
  CompartmentUnfoldResult,
  CompartmentVertex,
  CornerReliefCut,
  CreaseMethod,
  FoamArrayModifier,
  GeneratedDieline,
  MeshPolygonCutout,
  PaperCompartmentBody,
  PaperEdgeSlot,
  PaperRectCutout,
} from '../types/dieline';
import { computePillowMetrics } from './presets';

export const COMPARTMENT_BODY_PALETTE: Array<{ name: string; hex: string }> = [
  { name: 'Warm Ivory', hex: '#f5ebd6' },
  { name: 'Sky Cobalt', hex: '#93c5fd' },
  { name: 'Mint Sage', hex: '#86efac' },
  { name: 'Apricot Kraft', hex: '#fdba74' },
  { name: 'Lavender', hex: '#c4b5fd' },
  { name: 'Rose Coral', hex: '#fda4af' },
  { name: 'Amber Ochre', hex: '#fde047' },
  { name: 'Teal Frost', hex: '#5eead4' },
];

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const EPS = 1e-4;

export function getCavityInteriorBounds(params: BoxParams) {
  const boardT =
    params.style === 'rte' ||
    params.style === 'ste' ||
    params.style === 'crashlock' ||
    params.style === 'rsc' ||
    params.style === 'bag' ||
    params.style === 'reft' ||
    params.style === 'gable' ||
    params.style === 'pillow' ||
    params.style === 'polygon' ||
    params.style === 'pizza'
      ? Math.min(params.boardThickness, 1.5)
      : params.boardThickness;
  const clearance = Math.max(0.5, Math.min(2.5, params.fitClearance || 0.8));
  const innerL = Math.max(20, params.length - clearance * 2);
  const innerW = Math.max(20, params.width - clearance * 2);
  const innerH = Math.max(12, params.height);
  return {
    innerL,
    innerW,
    innerH,
    clearance,
    boardT,
    cavityL: params.length,
    cavityW: params.width,
    cavityH: params.height,
  };
}

export function edgeVertexKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function allocId(state: CompartmentMeshState, prefix: string): string {
  state.nextId += 1;
  return `${prefix}${state.nextId}`;
}

export function rebuildCompartmentEdges(
  state: CompartmentMeshState,
  overrideCutMap?: Map<string, boolean>
): CompartmentMeshState {
  const existingCutByPair = new Map<string, boolean>();
  for (const edge of Object.values(state.edges)) {
    existingCutByPair.set(edgeVertexKey(edge.v0, edge.v1), edge.isCut);
  }
  if (overrideCutMap) {
    for (const [k, v] of overrideCutMap.entries()) {
      existingCutByPair.set(k, v);
    }
  }

  const pairToFaces = new Map<string, { v0: string; v1: string; faceIds: string[] }>();
  for (const face of Object.values(state.faces)) {
    const vids = face.vertexIds;
    if (vids.length < 3) continue;
    for (let i = 0; i < vids.length; i++) {
      const a = vids[i];
      const b = vids[(i + 1) % vids.length];
      const key = edgeVertexKey(a, b);
      let entry = pairToFaces.get(key);
      if (!entry) {
        entry = { v0: a < b ? a : b, v1: a < b ? b : a, faceIds: [] };
        pairToFaces.set(key, entry);
      }
      if (!entry.faceIds.includes(face.id)) {
        entry.faceIds.push(face.id);
      }
    }
  }

  const edges: Record<string, CompartmentEdge> = {};
  let idx = 1;
  for (const [key, entry] of pairToFaces.entries()) {
    const id = `e_${entry.v0}_${entry.v1}`;
    const isBoundary = entry.faceIds.length === 1;
    const prevCut = existingCutByPair.get(key);
    edges[id] = {
      id,
      v0: entry.v0,
      v1: entry.v1,
      isCut: isBoundary ? true : prevCut !== undefined ? prevCut : false,
      faceIds: entry.faceIds,
    };
    idx += 1;
  }
  void idx;
  return { ...state, edges };
}

export function createInitialCompartmentMesh(
  params: BoxParams,
  deckHeightOverride?: number
): CompartmentMeshState {
  const { innerL, innerW, innerH, clearance, boardT } = getCavityInteriorBounds(params);
  let deckHeight =
    deckHeightOverride !== undefined
      ? Math.max(4, Math.min(innerH - 1, deckHeightOverride))
      : Math.max(8, Math.min(innerH * 0.72, innerH - 4));

  const vertices: Record<string, CompartmentVertex> = {};
  let vertexIds: string[];
  let deckLabel = 'Deck Base';

  if (params.style === 'polygon') {
    const sides = params.polygonSides === 8 ? 8 : 6;
    const dia = Math.max(36, (params.length + params.width) / 2);
    const circumR = Math.max(12, dia / 2 - clearance - boardT);
    // Align two edges parallel to X (matching the front/back flat faces of the polygon box)
    const startAngle = Math.PI / 2 - Math.PI / sides;
    vertexIds = [];
    for (let i = 0; i < sides; i++) {
      const id = `v${i + 1}`;
      const a = startAngle + (i * 2 * Math.PI) / sides;
      vertices[id] = {
        id,
        x: Number((Math.cos(a) * circumR).toFixed(3)),
        y: deckHeight,
        z: Number((Math.sin(a) * circumR).toFixed(3)),
      };
      vertexIds.push(id);
    }
    deckLabel = sides === 8 ? 'Octagon Deck' : 'Hexagon Deck';
  } else if (params.style === 'cylinder') {
    const sides = 24;
    const dia = Math.max(36, Math.min(params.length, params.width));
    const rad = Math.max(12, dia / 2 - clearance - boardT);
    vertexIds = [];
    for (let i = 0; i < sides; i++) {
      const id = `v${i + 1}`;
      const a = (i * 2 * Math.PI) / sides;
      vertices[id] = {
        id,
        x: Number((Math.cos(a) * rad).toFixed(3)),
        y: deckHeight,
        z: Number((Math.sin(a) * rad).toFixed(3)),
      };
      vertexIds.push(id);
    }
    deckLabel = 'Circular Deck';
  } else if (params.style === 'pillow') {
    // Exact pillow top-surface cutout footprint in XZ:
    // Straight side edges along x = ±halfChord (inset by clearance + boardT) matching the closed
    // pillow side seams, and concave curved ends z = ±(hzEnd - sag*(1 - u^2)) matching the exact
    // curved end creases of the pillow box top/bottom panels and end tuck flaps.
    const pm = computePillowMetrics(params);
    const targetHalfH = Math.max(4, Math.min(pm.panelW * 0.31, pm.depthH / 2));
    let lo = 0.08;
    let hi = 1.54;
    for (let it = 0; it < 16; it++) {
      const mid = (lo + hi) * 0.5;
      const crown = (pm.panelW * (1 - Math.cos(mid))) / (2 * mid);
      if (crown < targetHalfH) lo = mid;
      else hi = mid;
    }
    const thetaMax = (lo + hi) * 0.5;
    const RMax = pm.panelW / (2 * thetaMax);
    const halfChordMax = RMax * Math.sin(thetaMax);
    const crownMax = RMax * (1 - Math.cos(thetaMax));
    if (deckHeightOverride === undefined) {
      deckHeight = crownMax;
    }
    const hx = Math.max(10, halfChordMax - clearance - boardT);
    const hzEnd = Math.max(10, pm.bodyL * 0.5 - clearance - boardT);
    const sag = Math.max(0, Math.min(hzEnd - 4, pm.arcSag));
    const segsPerArc = 12;
    vertexIds = [];
    let idx = 1;
    // Top curved end (-Z): (-hx, -hzEnd) -> (0, -(hzEnd - sag)) -> (+hx, -hzEnd)
    for (let i = 0; i <= segsPerArc; i++) {
      const u = -1 + (i / segsPerArc) * 2;
      const id = `v${idx++}`;
      vertices[id] = {
        id,
        x: Number((u * hx).toFixed(3)),
        y: deckHeight,
        z: Number((-(hzEnd - sag * (1 - u * u))).toFixed(3)),
      };
      vertexIds.push(id);
    }
    // Bottom curved end (+Z): (+hx, +hzEnd) -> (0, +(hzEnd - sag)) -> (-hx, +hzEnd)
    for (let i = 0; i <= segsPerArc; i++) {
      const u = 1 - (i / segsPerArc) * 2;
      const id = `v${idx++}`;
      vertices[id] = {
        id,
        x: Number((u * hx).toFixed(3)),
        y: deckHeight,
        z: Number((hzEnd - sag * (1 - u * u)).toFixed(3)),
      };
      vertexIds.push(id);
    }
    deckLabel = 'Pillow Deck';
  } else {
    const hx = innerL / 2;
    const hz = innerW / 2;
    vertices.v1 = { id: 'v1', x: -hx, y: deckHeight, z: -hz };
    vertices.v2 = { id: 'v2', x: hx, y: deckHeight, z: -hz };
    vertices.v3 = { id: 'v3', x: hx, y: deckHeight, z: hz };
    vertices.v4 = { id: 'v4', x: -hx, y: deckHeight, z: hz };
    vertexIds = ['v1', 'v4', 'v3', 'v2'];
  }

  const faces: Record<string, CompartmentFace> = {
    f1: {
      id: 'f1',
      vertexIds,
      isRootDeck: true,
      label: deckLabel,
    },
  };

  const defaultPaperT = Number(Math.max(0.4, Math.min(3.0, boardT)).toFixed(2));
  const base: CompartmentMeshState = {
    vertices,
    edges: {},
    faces,
    cutouts: [],
    rectCutouts: [],
    slots: [],
    cornerReliefs: [],
    meshCutouts: [],
    deckHeight,
    clearance,
    paperThicknessMm: defaultPaperT,
    isSolidified: false,
    creaseMethod: params.creaseMethod,
    vGrooveAngleDeg: params.vGrooveAngle,
    vGrooveWebMm: Number(Math.max(0.15, Math.min(defaultPaperT * 0.45, params.vGrooveWeb)).toFixed(2)),
    kFactor: params.kFactor,
    isConfirmed: false,
    nextId: Math.max(10, vertexIds.length + 2),
  };

  return rebuildCompartmentEdges(base);
}

export function createPaperCompartmentBody(
  params: BoxParams,
  index = 0,
  options?: {
    id?: string;
    name?: string;
    colorHex?: string;
    deckHeightOverride?: number;
  }
): PaperCompartmentBody {
  const { innerH } = getCavityInteriorBounds(params);
  const baseDeckH =
    params.style === 'pillow'
      ? undefined
      : Math.max(8, Math.min(innerH * 0.72, innerH - 4));
  const defaultDeckH =
    options?.deckHeightOverride !== undefined
      ? options.deckHeightOverride
      : baseDeckH === undefined
        ? index === 0
          ? undefined
          : Math.max(4, innerH * 0.5 - index * 4)
        : index === 0
          ? baseDeckH
          : Math.max(4, Math.min(innerH - 2, baseDeckH - index * 6));
  const mesh = createInitialCompartmentMesh(params, defaultDeckH);
  const paletteItem = COMPARTMENT_BODY_PALETTE[index % COMPARTMENT_BODY_PALETTE.length];
  return {
    id:
      options?.id ??
      (index === 0 ? 'body-1' : `body-${Date.now().toString(36)}-${index + 1}`),
    name: options?.name ?? `Body ${index + 1}`,
    colorHex: options?.colorHex ?? paletteItem.hex,
    visible: true,
    mesh,
  };
}

export function clonePaperBody(body: PaperCompartmentBody): PaperCompartmentBody {
  return {
    ...body,
    mesh: cloneCompartmentState(body.mesh),
  };
}

function clonePaperCutoutProjection<
  T extends {
    center?: [number, number, number];
    normal?: [number, number, number];
    uAxis?: [number, number, number];
    vAxis?: [number, number, number];
    arrayRepeat?: FoamArrayModifier;
  },
>(c: T): T {
  return {
    ...c,
    center: c.center ? ([...c.center] as [number, number, number]) : undefined,
    normal: c.normal ? ([...c.normal] as [number, number, number]) : undefined,
    uAxis: c.uAxis ? ([...c.uAxis] as [number, number, number]) : undefined,
    vAxis: c.vAxis ? ([...c.vAxis] as [number, number, number]) : undefined,
    arrayRepeat: c.arrayRepeat ? { ...c.arrayRepeat } : undefined,
  };
}

export function cloneCompartmentState(state: CompartmentMeshState): CompartmentMeshState {
  return {
    ...state,
    vertices: Object.fromEntries(
      Object.entries(state.vertices).map(([k, v]) => [k, { ...v }])
    ),
    edges: Object.fromEntries(
      Object.entries(state.edges).map(([k, e]) => [k, { ...e, faceIds: [...e.faceIds] }])
    ),
    faces: Object.fromEntries(
      Object.entries(state.faces).map(([k, f]) => [k, { ...f, vertexIds: [...f.vertexIds] }])
    ),
    cutouts: state.cutouts.map((c) => clonePaperCutoutProjection(c)),
    rectCutouts: (state.rectCutouts ?? []).map((r) => clonePaperCutoutProjection(r)),
    slots: (state.slots ?? []).map((s) => ({ ...s })),
    cornerReliefs: (state.cornerReliefs ?? []).map((cr) => ({ ...cr })),
    meshCutouts: (state.meshCutouts ?? []).map((mc) => ({
      ...mc,
      contours: mc.contours.map((loop) => loop.map(([x, z]) => [x, z] as [number, number])),
    })),
  };
}

export type LoopCutAxis = 'x' | 'y' | 'z';
export type LoopCutScope = 'loop' | 'face' | 'global';

export interface LoopCutOptions {
  seedFaceId?: string;
  scope?: LoopCutScope;
  normalOffsetMm?: number;
}

function getCoordOnAxis(v: CompartmentVertex, axis: LoopCutAxis): number {
  return axis === 'x' ? v.x : axis === 'y' ? v.y : v.z;
}

function faceStraddlesCoord(
  state: CompartmentMeshState,
  face: CompartmentFace,
  axis: LoopCutAxis,
  coordMm: number
): boolean {
  const vals = face.vertexIds
    .map((id) => state.vertices[id])
    .filter(Boolean)
    .map((v) => getCoordOnAxis(v, axis));
  if (vals.length < 3) return false;
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  return coordMm > minVal + 0.25 && coordMm < maxVal - 0.25;
}

/**
 * Resolves which faces a loop cut at `axis = coordMm` should split:
 * - `'face'`: only `seedFaceId` (if it straddles the cut plane).
 * - `'loop'`: walks outward from `seedFaceId` strictly across split edges that are NOT cut seams (`!edge.isCut`).
 *             Disconnected faces or faces across `isCut` seams are never cut.
 * - `'global'` (or omitted `seedFaceId`): all straddling faces across the mesh.
 */
export function getLoopCutTargetFaceIds(
  state: CompartmentMeshState,
  axis: LoopCutAxis,
  coordMm: number,
  options?: LoopCutOptions
): string[] {
  const scope: LoopCutScope = options?.scope ?? (options?.seedFaceId ? 'loop' : 'global');
  const seedId = options?.seedFaceId;

  if (scope === 'global' || !seedId || !state.faces[seedId]) {
    return Object.values(state.faces)
      .filter((f) => faceStraddlesCoord(state, f, axis, coordMm))
      .map((f) => f.id);
  }

  if (scope === 'face') {
    const f = state.faces[seedId];
    return f && faceStraddlesCoord(state, f, axis, coordMm) ? [f.id] : [];
  }

  // Topological connected-loop traversal ('loop')
  const visited = new Set<string>();
  const targets: string[] = [];
  const queue: string[] = [seedId];
  visited.add(seedId);

  while (queue.length > 0) {
    const currId = queue.shift()!;
    const face = state.faces[currId];
    if (!face || !faceStraddlesCoord(state, face, axis, coordMm)) continue;
    targets.push(currId);

    const vids = face.vertexIds;
    for (let i = 0; i < vids.length; i++) {
      const aId = vids[i];
      const bId = vids[(i + 1) % vids.length];
      const va = state.vertices[aId];
      const vb = state.vertices[bId];
      if (!va || !vb) continue;

      const aVal = getCoordOnAxis(va, axis);
      const bVal = getCoordOnAxis(vb, axis);
      const aSide = aVal < coordMm - 0.05 ? -1 : aVal > coordMm + 0.05 ? 1 : 0;
      const bSide = bVal < coordMm - 0.05 ? -1 : bVal > coordMm + 0.05 ? 1 : 0;
      const crossesEdge = (aSide < 0 && bSide > 0) || (aSide > 0 && bSide < 0);
      if (!crossesEdge) continue;

      const key = edgeVertexKey(aId, bId);
      const edge = state.edges[`e_${key.replace('|', '_')}`];
      // Do NOT cross cut seams (`edge.isCut`) or open boundary edges
      if (!edge || edge.isCut || edge.faceIds.length < 2) continue;

      for (const nextFaceId of edge.faceIds) {
        if (!visited.has(nextFaceId)) {
          visited.add(nextFaceId);
          queue.push(nextFaceId);
        }
      }
    }
  }

  return targets;
}

/**
 * Computes exact 3D surface intersection line segments across only the target faces
 * so loop-cut previews cling strictly to the affected faces rather than crossing disconnected walls or top facets.
 */
export function computeLoopCutPreviewSegments(
  state: CompartmentMeshState,
  axis: LoopCutAxis,
  coords: number[],
  options?: LoopCutOptions
): Array<{ a: Vec3; b: Vec3; faceId: string; normal: Vec3 }> {
  const segs: Array<{ a: Vec3; b: Vec3; faceId: string; normal: Vec3 }> = [];
  const nOffset = options?.normalOffsetMm ?? 0.42;
  for (const coordMm of coords) {
    const faceIds = getLoopCutTargetFaceIds(state, axis, coordMm, options);
    for (const fid of faceIds) {
      const face = state.faces[fid];
      if (!face || face.vertexIds.length < 3) continue;
      const basis = computeFaceBasis3D(state, face);
      const vids = face.vertexIds;
      const hits: Array<{ pt: Vec3; param: number }> = [];

      for (let i = 0; i < vids.length; i++) {
        const va = state.vertices[vids[i]];
        const vb = state.vertices[vids[(i + 1) % vids.length]];
        if (!va || !vb) continue;
        const aVal = getCoordOnAxis(va, axis);
        const bVal = getCoordOnAxis(vb, axis);
        if ((aVal < coordMm && bVal >= coordMm) || (bVal < coordMm && aVal >= coordMm)) {
          const denom = bVal - aVal;
          if (Math.abs(denom) < 1e-6) continue;
          const t = Math.max(0, Math.min(1, (coordMm - aVal) / denom));
          const pt: Vec3 = {
            x: va.x + (vb.x - va.x) * t + basis.normal.x * nOffset,
            y: va.y + (vb.y - va.y) * t + basis.normal.y * nOffset,
            z: va.z + (vb.z - va.z) * t + basis.normal.z * nOffset,
          };
          const rel = {
            x: pt.x - basis.origin.x,
            y: pt.y - basis.origin.y,
            z: pt.z - basis.origin.z,
          };
          const uCoord = dotVec3(rel, basis.uAxis);
          const vCoord = dotVec3(rel, basis.vAxis);
          // Sort along the cut line tangent on this face
          const param = axis === 'y' ? uCoord + vCoord * 0.01 : vCoord + uCoord * 0.01;
          hits.push({ pt, param });
        }
      }

      if (hits.length >= 2) {
        hits.sort((p, q) => p.param - q.param);
        for (let k = 0; k + 1 < hits.length; k += 2) {
          segs.push({ a: hits[k].pt, b: hits[k + 1].pt, faceId: fid, normal: basis.normal });
        }
      }
    }
  }
  return segs;
}

/**
 * Splits target faces intersecting `axis = coordMm` cleanly along X, Y, or Z.
 * When `options.seedFaceId` is provided with `scope !== 'global'`, splits only the connected uncut loop
 * (or single face), never crossing `isCut` seams or disconnected islands.
 */
export function applyLoopCut(
  prev: CompartmentMeshState,
  axis: LoopCutAxis,
  coordMm: number,
  options?: LoopCutOptions
): { state: CompartmentMeshState; splitCount: number; newFaceIds: string[] } {
  const targetFaceIds = new Set(getLoopCutTargetFaceIds(prev, axis, coordMm, options));
  if (targetFaceIds.size === 0) {
    return { state: prev, splitCount: 0, newFaceIds: [] };
  }

  const state = cloneCompartmentState(prev);
  const edgeSplitVertexMap = new Map<string, string>();
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const valOf = (v: CompartmentVertex) => getCoordOnAxis(v, axis);

  const getOrCreateSplitVertex = (vaId: string, vbId: string): string => {
    const key = edgeVertexKey(vaId, vbId);
    const existing = edgeSplitVertexMap.get(key);
    if (existing) return existing;

    const va = state.vertices[vaId];
    const vb = state.vertices[vbId];
    const aVal = valOf(va);
    const bVal = valOf(vb);
    const t = Math.max(0.001, Math.min(0.999, (coordMm - aVal) / (bVal - aVal)));
    const newId = allocId(state, 'v');
    state.vertices[newId] = {
      id: newId,
      x: va.x + (vb.x - va.x) * t,
      y: va.y + (vb.y - va.y) * t,
      z: va.z + (vb.z - va.z) * t,
    };
    edgeSplitVertexMap.set(key, newId);

    const parentWasCut = overrideCutMap.get(key);
    if (parentWasCut !== undefined) {
      overrideCutMap.set(edgeVertexKey(vaId, newId), parentWasCut);
      overrideCutMap.set(edgeVertexKey(newId, vbId), parentWasCut);
    }
    return newId;
  };

  let splitCount = 0;
  const newFaceIds: string[] = [];
  const newFaces: Record<string, CompartmentFace> = {};

  for (const face of Object.values(state.faces)) {
    if (!targetFaceIds.has(face.id)) {
      newFaces[face.id] = face;
      continue;
    }

    const vids = face.vertexIds;
    const vals = vids.map((id) => valOf(state.vertices[id]));
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);

    if (coordMm <= minVal + 0.25 || coordMm >= maxVal - 0.25) {
      newFaces[face.id] = face;
      continue;
    }

    const negPoly: string[] = [];
    const posPoly: string[] = [];

    for (let i = 0; i < vids.length; i++) {
      const aId = vids[i];
      const bId = vids[(i + 1) % vids.length];
      const aVal = vals[i];
      const bVal = vals[(i + 1) % vids.length];

      const aSide = aVal < coordMm - 0.05 ? -1 : aVal > coordMm + 0.05 ? 1 : 0;
      const bSide = bVal < coordMm - 0.05 ? -1 : bVal > coordMm + 0.05 ? 1 : 0;

      if (aSide <= 0) negPoly.push(aId);
      if (aSide >= 0) posPoly.push(aId);

      if ((aSide < 0 && bSide > 0) || (aSide > 0 && bSide < 0)) {
        const sv = getOrCreateSplitVertex(aId, bId);
        negPoly.push(sv);
        posPoly.push(sv);
      }
    }

    const dedup = (arr: string[]) => arr.filter((id, idx) => idx === 0 || id !== arr[idx - 1]);
    const negClean = dedup(negPoly);
    const posClean = dedup(posPoly);

    if (negClean.length >= 3 && posClean.length >= 3) {
      splitCount += 1;
      newFaces[face.id] = {
        ...face,
        vertexIds: negClean,
      };
      const secondId = allocId(state, 'f');
      newFaces[secondId] = {
        id: secondId,
        vertexIds: posClean,
        isRootDeck: Boolean(face.isRootDeck),
        label: face.isRootDeck ? face.label : face.label ? `${face.label} B` : undefined,
      };
      newFaceIds.push(secondId);
    } else {
      newFaces[face.id] = face;
    }
  }

  state.faces = newFaces;
  const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);

  // Remap any PaperEdgeSlots attached to edges/faces split during this loop cut
  if ((rebuilt.slots ?? []).length > 0) {
    const faceSplitMap = new Map<string, string>();
    for (let i = 0; i < newFaceIds.length; i++) {
      // Find matching original face if needed via vertex overlap below
      void i;
    }
    const remappedSlots: PaperEdgeSlot[] = [];
    for (const slot of rebuilt.slots ?? []) {
      if (rebuilt.edges[slot.edgeId]) {
        const curEdge = rebuilt.edges[slot.edgeId];
        const nextFaceId = curEdge.faceIds.includes(slot.faceId)
          ? slot.faceId
          : curEdge.faceIds[0] ?? slot.faceId;
        remappedSlots.push({ ...slot, faceId: nextFaceId });
        continue;
      }
      const origEdge = prev.edges[slot.edgeId];
      if (!origEdge) continue;
      const oldKey = edgeVertexKey(origEdge.v0, origEdge.v1);
      const splitVid = edgeSplitVertexMap.get(oldKey);
      if (!splitVid) continue;
      const va = prev.vertices[origEdge.v0];
      const vb = prev.vertices[origEdge.v1];
      const vs = rebuilt.vertices[splitVid];
      if (!va || !vb || !vs) continue;
      const edgeDx = vb.x - va.x;
      const edgeDy = vb.y - va.y;
      const edgeDz = vb.z - va.z;
      const edgeLenSq = edgeDx * edgeDx + edgeDy * edgeDy + edgeDz * edgeDz;
      const tSplit =
        edgeLenSq > 1e-6
          ? Math.max(
              0.01,
              Math.min(
                0.99,
                ((vs.x - va.x) * edgeDx + (vs.y - va.y) * edgeDy + (vs.z - va.z) * edgeDz) /
                  edgeLenSq
              )
            )
          : 0.5;
      const origT = Math.max(0.02, Math.min(0.98, slot.tAlongEdge));
      const inFirstHalf = origT <= tSplit;
      const endA = inFirstHalf ? origEdge.v0 : splitVid;
      const endB = inFirstHalf ? splitVid : origEdge.v1;
      const newEdgeId = `e_${edgeVertexKey(endA, endB).replace('|', '_')}`;
      const newEdge = rebuilt.edges[newEdgeId];
      if (!newEdge) continue;
      // Compute normalized t along canonical v0 -> v1 of newEdge
      const worldPt = {
        x: va.x + edgeDx * origT,
        y: va.y + edgeDy * origT,
        z: va.z + edgeDz * origT,
      };
      const nv0 = rebuilt.vertices[newEdge.v0];
      const nv1 = rebuilt.vertices[newEdge.v1];
      let nextT = 0.5;
      if (nv0 && nv1) {
        const ndx = nv1.x - nv0.x;
        const ndy = nv1.y - nv0.y;
        const ndz = nv1.z - nv0.z;
        const nLen2 = ndx * ndx + ndy * ndy + ndz * ndz;
        if (nLen2 > 1e-6) {
          nextT = Math.max(
            0.02,
            Math.min(
              0.98,
              ((worldPt.x - nv0.x) * ndx + (worldPt.y - nv0.y) * ndy + (worldPt.z - nv0.z) * ndz) /
                nLen2
            )
          );
        }
      }
      const nextFaceId = newEdge.faceIds.includes(slot.faceId)
        ? slot.faceId
        : newEdge.faceIds[0] ?? slot.faceId;
      remappedSlots.push({
        ...slot,
        edgeId: newEdgeId,
        faceId: nextFaceId,
        tAlongEdge: Number(nextT.toFixed(4)),
      });
    }
    rebuilt.slots = remappedSlots;
    void faceSplitMap;
  }

  return {
    state: rebuilt,
    splitCount,
    newFaceIds,
  };
}

/**
 * Applies multiple loop cuts along `axis` (`x`, `y`, or `z`) in a single atomic operation.
 * Tracks split child faces within the seeded loop ring so sequential cuts never leak across `isCut` seams or disconnected faces.
 */
export function applyMultiLoopCut(
  prev: CompartmentMeshState,
  axis: LoopCutAxis,
  coords: number[],
  forceCut?: boolean,
  options?: LoopCutOptions
): { state: CompartmentMeshState; splitCount: number; createdEdgeIds: string[] } {
  const deduped: number[] = [];
  const sorted = [...coords]
    .filter((c) => Number.isFinite(c))
    .sort((a, b) => a - b);
  for (const c of sorted) {
    if (deduped.length === 0 || Math.abs(c - deduped[deduped.length - 1]) > 0.25) {
      deduped.push(Number(c.toFixed(3)));
    }
  }
  if (deduped.length === 0) {
    return { state: prev, splitCount: 0, createdEdgeIds: [] };
  }

  const scope: LoopCutScope = options?.scope ?? (options?.seedFaceId ? 'loop' : 'global');
  const allowedFaces = new Set<string>();
  if (scope !== 'global' && options?.seedFaceId) {
    allowedFaces.add(options.seedFaceId);
  }

  let state = prev;
  let totalSplits = 0;
  const appliedCoords: number[] = [];

  for (const coord of deduped) {
    let stepSeed = options?.seedFaceId;
    if (scope !== 'global' && allowedFaces.size > 0) {
      const candidate = Array.from(allowedFaces).find((fid) => {
        const f = state.faces[fid];
        return f && faceStraddlesCoord(state, f, axis, coord);
      });
      if (candidate) {
        stepSeed = candidate;
      } else if (scope === 'loop') {
        // Check if any face reachable from allowedFaces via uncut edges straddles `coord` (for offset arrays stepping across tiles)
        const reachableVisited = new Set<string>(allowedFaces);
        const rq = Array.from(allowedFaces);
        let foundNext: string | undefined;
        while (rq.length > 0 && !foundNext) {
          const cf = state.faces[rq.shift()!];
          if (!cf) continue;
          if (faceStraddlesCoord(state, cf, axis, coord)) {
            foundNext = cf.id;
            break;
          }
          for (let i = 0; i < cf.vertexIds.length; i++) {
            const a = cf.vertexIds[i];
            const b = cf.vertexIds[(i + 1) % cf.vertexIds.length];
            const edge = state.edges[`e_${edgeVertexKey(a, b).replace('|', '_')}`];
            if (!edge || edge.isCut || edge.faceIds.length < 2) continue;
            for (const nf of edge.faceIds) {
              if (!reachableVisited.has(nf)) {
                reachableVisited.add(nf);
                rq.push(nf);
              }
            }
          }
        }
        if (foundNext) {
          stepSeed = foundNext;
          allowedFaces.add(foundNext);
        } else {
          continue;
        }
      } else {
        continue;
      }
    }

    const res = applyLoopCut(state, axis, coord, {
      seedFaceId: stepSeed,
      scope,
    });
    if (res.splitCount > 0) {
      state = res.state;
      totalSplits += res.splitCount;
      appliedCoords.push(coord);
      for (const nf of res.newFaceIds) allowedFaces.add(nf);
    }
  }

  if (totalSplits === 0) {
    return { state: prev, splitCount: 0, createdEdgeIds: [] };
  }

  const createdEdgeIds: string[] = [];
  const nextState = cloneCompartmentState(state);
  for (const edge of Object.values(nextState.edges)) {
    if (scope !== 'global' && allowedFaces.size > 0) {
      if (!edge.faceIds.some((fid) => allowedFaces.has(fid))) continue;
    }
    const va = nextState.vertices[edge.v0];
    const vb = nextState.vertices[edge.v1];
    if (!va || !vb) continue;
    const aVal = getCoordOnAxis(va, axis);
    const bVal = getCoordOnAxis(vb, axis);
    if (appliedCoords.some((c) => Math.abs(aVal - c) < 0.08 && Math.abs(bVal - c) < 0.08)) {
      createdEdgeIds.push(edge.id);
      if (forceCut !== undefined && edge.faceIds.length > 1) {
        edge.isCut = forceCut;
      }
    }
  }

  return {
    state: nextState,
    splitCount: totalSplits,
    createdEdgeIds,
  };
}

export interface EdgeRepeatArrayOptions {
  countX: number;
  offsetX: number;
  countZ: number;
  offsetZ: number;
  offsetScale: number;
  centered?: boolean;
}

/**
 * Array-modifier style repeat for selected edge(s):
 * Repeats edges at equal X and/or Z offsets (scaled by `offsetScale`), preserving cut/crease state.
 */
export function repeatEdgesArray(
  prev: CompartmentMeshState,
  edgeIds: string[],
  options: EdgeRepeatArrayOptions
): { state: CompartmentMeshState; splitCount: number; createdEdgeIds: string[] } {
  const uniqueIds = Array.from(new Set(edgeIds)).filter((id) => Boolean(prev.edges[id]));
  if (uniqueIds.length === 0) {
    return { state: prev, splitCount: 0, createdEdgeIds: [] };
  }

  const scale = Math.max(0.05, Number.isFinite(options.offsetScale) ? options.offsetScale : 1);
  const cX = Math.max(1, Math.min(24, Math.round(options.countX)));
  const cZ = Math.max(1, Math.min(24, Math.round(options.countZ)));
  const stepX = options.offsetX * scale;
  const stepZ = options.offsetZ * scale;
  const centered = Boolean(options.centered);

  const xEntries: Array<{ coord: number; isCut: boolean }> = [];
  const zEntries: Array<{ coord: number; isCut: boolean }> = [];

  for (const eid of uniqueIds) {
    const edge = prev.edges[eid];
    const va = prev.vertices[edge.v0];
    const vb = prev.vertices[edge.v1];
    if (!va || !vb) continue;

    const mx = (va.x + vb.x) * 0.5;
    const mz = (va.z + vb.z) * 0.5;
    const edgeDx = Math.abs(vb.x - va.x);
    const edgeDz = Math.abs(vb.z - va.z);
    const runsAlongZ = edgeDz >= edgeDx;
    const isCutSeam = edge.faceIds.length > 1 ? edge.isCut : false;

    if (cX > 1 && Math.abs(stepX) >= 0.5) {
      const startIdx = centered ? -Math.floor((cX - 1) / 2) : 0;
      for (let i = 0; i < cX; i++) {
        const k = startIdx + i;
        if (runsAlongZ && k === 0) continue; // Original vertical edge already at mx
        xEntries.push({ coord: mx + k * stepX, isCut: isCutSeam });
      }
    }

    if (cZ > 1 && Math.abs(stepZ) >= 0.5) {
      const startIdx = centered ? -Math.floor((cZ - 1) / 2) : 0;
      for (let i = 0; i < cZ; i++) {
        const k = startIdx + i;
        if (!runsAlongZ && k === 0) continue; // Original horizontal edge already at mz
        zEntries.push({ coord: mz + k * stepZ, isCut: isCutSeam });
      }
    }
  }

  let state = prev;
  let splitCount = 0;
  const createdSet = new Set<string>();

  if (xEntries.length > 0) {
    const resX = applyMultiLoopCut(
      state,
      'x',
      xEntries.map((e) => e.coord),
      false
    );
    state = resX.state;
    splitCount += resX.splitCount;
    for (const id of resX.createdEdgeIds) createdSet.add(id);
  }

  if (zEntries.length > 0) {
    const resZ = applyMultiLoopCut(
      state,
      'z',
      zEntries.map((e) => e.coord),
      false
    );
    state = resZ.state;
    splitCount += resZ.splitCount;
    for (const id of resZ.createdEdgeIds) createdSet.add(id);
  }

  if (splitCount === 0) {
    return { state: prev, splitCount: 0, createdEdgeIds: [] };
  }

  return {
    state,
    splitCount,
    createdEdgeIds: Array.from(createdSet),
  };
}

/**
 * Returns unique vertex IDs referenced by a single or multi face, edge, or vertex selection.
 */
export function getSelectionVertexIds(
  state: CompartmentMeshState,
  selection:
    | { kind: 'face'; id?: string; ids?: string[] }
    | { kind: 'edge'; id?: string; ids?: string[] }
    | { kind: 'vertex'; id: string }
    | null
): string[] {
  if (!selection) return [];
  if (selection.kind === 'vertex') {
    return state.vertices[selection.id] ? [selection.id] : [];
  }
  const idList = selection.ids ?? (selection.id ? [selection.id] : []);
  const set = new Set<string>();
  if (selection.kind === 'edge') {
    for (const eid of idList) {
      const edge = state.edges[eid];
      if (edge) {
        set.add(edge.v0);
        set.add(edge.v1);
      }
    }
    return Array.from(set);
  }
  for (const fid of idList) {
    const face = state.faces[fid];
    if (face) {
      for (const vid of face.vertexIds) set.add(vid);
    }
  }
  return Array.from(set);
}

export function getSelectionCentroid(
  state: CompartmentMeshState,
  vertexIds: string[]
): Vec3 | null {
  if (vertexIds.length === 0) return null;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let count = 0;
  for (const id of vertexIds) {
    const v = state.vertices[id];
    if (!v) continue;
    sx += v.x;
    sy += v.y;
    sz += v.z;
    count += 1;
  }
  if (count === 0) return null;
  return { x: sx / count, y: sy / count, z: sz / count };
}

export function getActualDeckY(state: CompartmentMeshState): number {
  const deckVertIds = new Set<string>();
  for (const face of Object.values(state.faces)) {
    if (!face.isRootDeck) continue;
    const basis = computeFaceBasis3D(state, face);
    if (Math.abs(basis.normal.y) <= 0.45) continue;
    for (const vid of face.vertexIds) deckVertIds.add(vid);
  }
  if (deckVertIds.size > 0) {
    let sum = 0;
    let count = 0;
    for (const vid of deckVertIds) {
      const v = state.vertices[vid];
      if (v) {
        sum += v.y;
        count += 1;
      }
    }
    if (count > 0) return Number((sum / count).toFixed(2));
  }
  return Number(state.deckHeight.toFixed(2));
}

export function setDeckElevation(
  prev: CompartmentMeshState,
  targetY: number,
  cavityH: number
): CompartmentMeshState {
  const clampedTarget = Math.max(0, Math.min(cavityH, targetY));
  const curY = getActualDeckY(prev);
  const deltaY = clampedTarget - curY;
  const state = cloneCompartmentState(prev);
  for (const v of Object.values(state.vertices)) {
    v.y = Number(Math.max(0, Math.min(cavityH, v.y + deltaY)).toFixed(2));
  }
  state.deckHeight = getActualDeckY({ ...state, deckHeight: Number(clampedTarget.toFixed(2)) });
  return state;
}

export function moveSelectionVertices(
  prev: CompartmentMeshState,
  vertexIds: string[],
  delta: Vec3,
  cavityH: number
): CompartmentMeshState {
  if (vertexIds.length === 0) return prev;
  const state = cloneCompartmentState(prev);
  for (const id of vertexIds) {
    const v = state.vertices[id];
    if (!v) continue;
    v.x = Number((v.x + delta.x).toFixed(3));
    v.y = Number(Math.max(0, Math.min(cavityH + 20, v.y + delta.y)).toFixed(3));
    v.z = Number((v.z + delta.z).toFixed(3));
  }
  state.deckHeight = getActualDeckY(state);
  return state;
}

export function scaleSelectionVertices(
  prev: CompartmentMeshState,
  vertexIds: string[],
  scaleVec: Vec3,
  pivot: Vec3,
  cavityH: number
): CompartmentMeshState {
  if (vertexIds.length === 0) return prev;
  const sx = Math.abs(scaleVec.x) < 0.05 ? (scaleVec.x < 0 ? -0.05 : 0.05) : scaleVec.x;
  const sy = Math.abs(scaleVec.y) < 0.05 ? (scaleVec.y < 0 ? -0.05 : 0.05) : scaleVec.y;
  const sz = Math.abs(scaleVec.z) < 0.05 ? (scaleVec.z < 0 ? -0.05 : 0.05) : scaleVec.z;
  const state = cloneCompartmentState(prev);
  for (const id of vertexIds) {
    const v = state.vertices[id];
    if (!v) continue;
    v.x = Number((pivot.x + (v.x - pivot.x) * sx).toFixed(3));
    const ny = pivot.y + (v.y - pivot.y) * sy;
    v.y = Number(Math.max(0, Math.min(cavityH + 20, ny)).toFixed(3));
    v.z = Number((pivot.z + (v.z - pivot.z) * sz).toFixed(3));
  }
  state.deckHeight = getActualDeckY(state);
  return state;
}

/**
 * Extrudes a face along Y (negative = recessed pocket down, positive = raised tower/divider).
 * Side walls connect via FOLD edges on top rim, and CUT seams at vertical corners so they unfold cleanly.
 */
export function extrudeFace(
  prev: CompartmentMeshState,
  faceId: string,
  offsetY: number,
  openBottom = false,
  cavityH = 200
): { state: CompartmentMeshState; newFaceId: string | null } {
  const origFace = prev.faces[faceId];
  if (!origFace || Math.abs(offsetY) < 0.2) {
    return { state: prev, newFaceId: null };
  }

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const vids = origFace.vertexIds;
  const newVids: string[] = [];

  for (const oldId of vids) {
    const ov = state.vertices[oldId];
    const nvId = allocId(state, 'v');
    state.vertices[nvId] = {
      id: nvId,
      x: ov.x,
      y: Number(Math.max(0, Math.min(cavityH + 15, ov.y + offsetY)).toFixed(3)),
      z: ov.z,
    };
    newVids.push(nvId);
  }

  // Create side wall quads connecting orig vids -> newVids
  let longestIdx = 0;
  let longestLen = -1;

  for (let i = 0; i < vids.length; i++) {
    const next = (i + 1) % vids.length;
    const a = vids[i];
    const b = vids[next];
    const na = newVids[i];
    const nb = newVids[next];

    const va = state.vertices[a];
    const vb = state.vertices[b];
    const segLen = Math.hypot(vb.x - va.x, vb.z - va.z);
    if (segLen > longestLen) {
      longestLen = segLen;
      longestIdx = i;
    }

    const wallId = allocId(state, 'f');
    state.faces[wallId] = {
      id: wallId,
      vertexIds: [a, b, nb, na],
      isRootDeck: false,
      label: 'Pocket Wall',
    };

    // Rim and vertical seams stay fold creases unless geometry is separated or user assigns Cut Here
    overrideCutMap.set(edgeVertexKey(a, b), false);
    overrideCutMap.set(edgeVertexKey(a, na), false);
  }

  let capId: string | null = null;
  if (openBottom) {
    delete state.faces[faceId];
  } else {
    // Move original face to extruded cap
    state.faces[faceId] = {
      ...origFace,
      vertexIds: newVids,
      isRootDeck: false,
      label: offsetY < 0 ? 'Pocket Floor' : 'Raised Cap',
    };
    capId = faceId;

    // Connected bottom cap seams remain fold creases
    void longestIdx;
    for (let i = 0; i < newVids.length; i++) {
      const next = (i + 1) % newVids.length;
      overrideCutMap.set(edgeVertexKey(newVids[i], newVids[next]), false);
    }
  }

  return {
    state: rebuildCompartmentEdges(state, overrideCutMap),
    newFaceId: capId,
  };
}

/**
 * Batch-extrudes one or more selected faces at once.
 * Adjacent selected faces merge into a shared pocket without duplicate interior walls.
 */
export function extrudeFacesBatch(
  prev: CompartmentMeshState,
  faceIds: string[],
  offsetY: number,
  openBottom = false,
  cavityH = 200
): { state: CompartmentMeshState; newFaceIds: string[] } {
  const uniqueIds = Array.from(new Set(faceIds)).filter((id) => Boolean(prev.faces[id]));
  if (uniqueIds.length === 0 || Math.abs(offsetY) < 0.2) {
    return { state: prev, newFaceIds: [] };
  }
  if (uniqueIds.length === 1) {
    const res = extrudeFace(prev, uniqueIds[0], offsetY, openBottom, cavityH);
    return { state: res.state, newFaceIds: res.newFaceId ? [res.newFaceId] : [] };
  }

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  // Count edge occurrences across selected faces to distinguish perimeter walls from shared interior seams
  const selectedEdgeEntries = new Map<
    string,
    { a: string; b: string; faceId: string; count: number }
  >();
  const oldToNewVid = new Map<string, string>();

  for (const fid of uniqueIds) {
    const f = state.faces[fid];
    if (!f) continue;
    for (let i = 0; i < f.vertexIds.length; i++) {
      const a = f.vertexIds[i];
      const b = f.vertexIds[(i + 1) % f.vertexIds.length];
      if (!oldToNewVid.has(a)) {
        const ov = state.vertices[a];
        const nvId = allocId(state, 'v');
        state.vertices[nvId] = {
          id: nvId,
          x: ov.x,
          y: Number(Math.max(0, Math.min(cavityH + 15, ov.y + offsetY)).toFixed(3)),
          z: ov.z,
        };
        oldToNewVid.set(a, nvId);
      }
      const key = edgeVertexKey(a, b);
      const existing = selectedEdgeEntries.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        selectedEdgeEntries.set(key, { a, b, faceId: fid, count: 1 });
      }
    }
  }

  // Group selected faces into connected components across shared edges so each pocket gets 1 fold hinge
  const faceToComp = new Map<string, number>();
  const compAdj = new Map<string, Set<string>>();
  for (const fid of uniqueIds) compAdj.set(fid, new Set());
  for (const fid of uniqueIds) {
    const f = state.faces[fid];
    if (!f) continue;
    for (let i = 0; i < f.vertexIds.length; i++) {
      const a = f.vertexIds[i];
      const b = f.vertexIds[(i + 1) % f.vertexIds.length];
      const key = edgeVertexKey(a, b);
      const entry = selectedEdgeEntries.get(key);
      if (entry && entry.count > 1 && entry.faceId !== fid) {
        compAdj.get(fid)?.add(entry.faceId);
        compAdj.get(entry.faceId)?.add(fid);
      }
    }
  }
  let compCounter = 0;
  for (const fid of uniqueIds) {
    if (faceToComp.has(fid)) continue;
    const cid = compCounter++;
    const queue = [fid];
    faceToComp.set(fid, cid);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const nb of compAdj.get(cur) ?? []) {
        if (!faceToComp.has(nb)) {
          faceToComp.set(nb, cid);
          queue.push(nb);
        }
      }
    }
  }

  // Pick longest perimeter edge per connected component for bottom cap fold hinge
  const bestBottomHingeByComp = new Map<number, { key: string; len: number }>();
  for (const [key, entry] of selectedEdgeEntries.entries()) {
    if (entry.count !== 1) continue;
    const va = state.vertices[entry.a];
    const vb = state.vertices[entry.b];
    const na = oldToNewVid.get(entry.a)!;
    const nb = oldToNewVid.get(entry.b)!;
    const segLen = Math.hypot(vb.x - va.x, vb.z - va.z);

    const wallId = allocId(state, 'f');
    state.faces[wallId] = {
      id: wallId,
      vertexIds: [entry.a, entry.b, nb, na],
      isRootDeck: false,
      label: 'Pocket Wall',
    };
    overrideCutMap.set(key, false);
    overrideCutMap.set(edgeVertexKey(entry.a, na), false);
    overrideCutMap.set(edgeVertexKey(entry.b, nb), false);

    const cid = faceToComp.get(entry.faceId) ?? 0;
    const bottomKey = edgeVertexKey(na, nb);
    const prevBest = bestBottomHingeByComp.get(cid);
    if (!prevBest || segLen > prevBest.len) {
      bestBottomHingeByComp.set(cid, { key: bottomKey, len: segLen });
    }
  }

  const newFaceIds: string[] = [];
  if (openBottom) {
    for (const fid of uniqueIds) delete state.faces[fid];
    // Prune unused vertices left behind by openBottom
    const used = new Set<string>();
    for (const f of Object.values(state.faces)) {
      for (const vid of f.vertexIds) used.add(vid);
    }
    for (const vid of Object.keys(state.vertices)) {
      if (!used.has(vid)) delete state.vertices[vid];
    }
  } else {
    for (const fid of uniqueIds) {
      const origFace = state.faces[fid];
      if (!origFace) continue;
      const newVids = origFace.vertexIds.map((vid) => oldToNewVid.get(vid)!);
      state.faces[fid] = {
        ...origFace,
        vertexIds: newVids,
        isRootDeck: false,
        label: offsetY < 0 ? 'Pocket Floor' : 'Raised Cap',
      };
      newFaceIds.push(fid);
    }
    void bestBottomHingeByComp;
    for (const entry of selectedEdgeEntries.values()) {
      const na = oldToNewVid.get(entry.a)!;
      const nb = oldToNewVid.get(entry.b)!;
      const bKey = edgeVertexKey(na, nb);
      overrideCutMap.set(bKey, false);
    }
  }

  return {
    state: rebuildCompartmentEdges(state, overrideCutMap),
    newFaceIds,
  };
}

/**
 * Extrudes a boundary or cut-marked edge by (dx, dy, dz) to form a new connected flap/skirt quad.
 */
export function extrudeEdge(
  prev: CompartmentMeshState,
  edgeId: string,
  delta: Vec3,
  cavityH = 200
): { state: CompartmentMeshState; newFaceId: string | null } {
  const edge = prev.edges[edgeId];
  if (!edge) return { state: prev, newFaceId: null };
  if (Math.hypot(delta.x, delta.y, delta.z) < 0.2) {
    return { state: prev, newFaceId: null };
  }

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const v0 = state.vertices[edge.v0];
  const v1 = state.vertices[edge.v1];

  // Orient extruded quad consistently with parent face winding if single neighbor
  let aId = edge.v0;
  let bId = edge.v1;
  if (edge.faceIds.length > 0) {
    const parent = state.faces[edge.faceIds[0]];
    if (parent) {
      const vids = parent.vertexIds;
      const idx0 = vids.indexOf(aId);
      const idx1 = vids.indexOf(bId);
      if (idx0 !== -1 && idx1 === (idx0 + 1) % vids.length) {
        // Parent uses aId -> bId, so new quad uses bId -> aId along shared edge
        aId = edge.v1;
        bId = edge.v0;
      }
    }
  }

  const va = state.vertices[aId];
  const vb = state.vertices[bId];
  const naId = allocId(state, 'v');
  const nbId = allocId(state, 'v');

  state.vertices[naId] = {
    id: naId,
    x: Number((va.x + delta.x).toFixed(3)),
    y: Number(Math.max(0, Math.min(cavityH + 15, va.y + delta.y)).toFixed(3)),
    z: Number((va.z + delta.z).toFixed(3)),
  };
  state.vertices[nbId] = {
    id: nbId,
    x: Number((vb.x + delta.x).toFixed(3)),
    y: Number(Math.max(0, Math.min(cavityH + 15, vb.y + delta.y)).toFixed(3)),
    z: Number((vb.z + delta.z).toFixed(3)),
  };

  void v0;
  void v1;

  const newFaceId = allocId(state, 'f');
  state.faces[newFaceId] = {
    id: newFaceId,
    vertexIds: [aId, bId, nbId, naId],
    isRootDeck: false,
    label: delta.y < -1 ? 'Support Skirt' : 'Flange',
  };

  // Shared hinge becomes a fold crease
  overrideCutMap.set(edgeVertexKey(aId, bId), false);

  return {
    state: rebuildCompartmentEdges(state, overrideCutMap),
    newFaceId,
  };
}

export function extrudeEdgesBatch(
  prev: CompartmentMeshState,
  edgeIds: string[],
  delta: Vec3,
  cavityH = 200
): { state: CompartmentMeshState; newFaceIds: string[] } {
  let state = prev;
  const newFaceIds: string[] = [];
  for (const eid of Array.from(new Set(edgeIds))) {
    const res = extrudeEdge(state, eid, delta, cavityH);
    state = res.state;
    if (res.newFaceId) newFaceIds.push(res.newFaceId);
  }
  return { state, newFaceIds };
}

export function toggleCutEdge(prev: CompartmentMeshState, edgeId: string): CompartmentMeshState {
  const edge = prev.edges[edgeId];
  if (!edge) return prev;
  if (edge.faceIds.length <= 1) {
    // Boundary edges are always cut
    return prev;
  }
  const state = cloneCompartmentState(prev);
  state.edges[edgeId].isCut = !state.edges[edgeId].isCut;
  return state;
}

export function toggleCutEdgesBatch(
  prev: CompartmentMeshState,
  edgeIds: string[],
  forceCut?: boolean
): CompartmentMeshState {
  const interior = Array.from(new Set(edgeIds)).filter((eid) => {
    const e = prev.edges[eid];
    return e && e.faceIds.length > 1;
  });
  if (interior.length === 0) return prev;
  const allAlreadyCut = interior.every((eid) => prev.edges[eid].isCut);
  const nextVal = forceCut !== undefined ? forceCut : !allAlreadyCut;
  const state = cloneCompartmentState(prev);
  for (const eid of interior) {
    state.edges[eid].isCut = nextVal;
  }
  return state;
}

export function deleteFace(prev: CompartmentMeshState, faceId: string): CompartmentMeshState {
  if (!prev.faces[faceId] || Object.keys(prev.faces).length <= 1) return prev;
  const state = cloneCompartmentState(prev);
  delete state.faces[faceId];
  // Remove unused vertices
  const used = new Set<string>();
  for (const f of Object.values(state.faces)) {
    for (const vid of f.vertexIds) used.add(vid);
  }
  for (const vid of Object.keys(state.vertices)) {
    if (!used.has(vid)) delete state.vertices[vid];
  }
  return rebuildCompartmentEdges(state);
}

export function deleteFacesBatch(prev: CompartmentMeshState, faceIds: string[]): CompartmentMeshState {
  const toDelete = Array.from(new Set(faceIds)).filter((id) => Boolean(prev.faces[id]));
  const totalFaces = Object.keys(prev.faces).length;
  if (toDelete.length === 0 || totalFaces <= 1) return prev;
  const capped = toDelete.slice(0, totalFaces - 1);
  if (capped.length === 0) return prev;

  const state = cloneCompartmentState(prev);
  for (const fid of capped) {
    delete state.faces[fid];
  }
  const used = new Set<string>();
  for (const f of Object.values(state.faces)) {
    for (const vid of f.vertexIds) used.add(vid);
  }
  for (const vid of Object.keys(state.vertices)) {
    if (!used.has(vid)) delete state.vertices[vid];
  }
  const nextState = rebuildCompartmentEdges(state);
  if ((nextState.slots ?? []).length > 0) {
    nextState.slots = (nextState.slots ?? []).filter(
      (s) => Boolean(nextState.edges[s.edgeId]) && Boolean(nextState.faces[s.faceId])
    );
  }
  nextState.deckHeight = getActualDeckY(nextState);
  return nextState;
}

function collapseHairpinLoops(vids: string[]): string[] {
  let arr = vids.filter((id, i) => vids.length === 0 || id !== vids[(i + 1) % vids.length]);
  let changed = true;
  while (changed && arr.length >= 3) {
    changed = false;
    for (let i = 0; i < arr.length; i++) {
      const prevIdx = (i - 1 + arr.length) % arr.length;
      const nextIdx = (i + 1) % arr.length;
      if (prevIdx !== nextIdx && arr[prevIdx] === arr[nextIdx]) {
        // Hairpin [..., A, B, A, ...] -> remove B and duplicate A
        const toRemove = new Set([i, nextIdx]);
        arr = arr.filter((_, idx) => !toRemove.has(idx));
        changed = true;
        break;
      }
    }
  }
  return arr;
}

function mergeAdjacentFacesAlongEdge(
  fA: CompartmentFace,
  fB: CompartmentFace,
  uId: string,
  vId: string
): CompartmentFace | null {
  const aVids = [...fA.vertexIds];
  let bVids = [...fB.vertexIds];
  if (aVids.length < 3 || bVids.length < 3) return null;

  // Find directed orientation of (uId, vId) in fA
  const idxAU = aVids.indexOf(uId);
  const idxAV = aVids.indexOf(vId);
  if (idxAU === -1 || idxAV === -1) return null;

  let aStart = uId;
  let aEnd = vId;
  if (idxAV === (idxAU + 1) % aVids.length) {
    aStart = uId;
    aEnd = vId;
  } else if (idxAU === (idxAV + 1) % aVids.length) {
    aStart = vId;
    aEnd = uId;
  } else {
    return null;
  }

  // fB must traverse the shared edge in the opposite direction: aEnd -> aStart
  const idxBStart = bVids.indexOf(aEnd);
  const idxBEnd = bVids.indexOf(aStart);
  if (idxBStart === -1 || idxBEnd === -1) return null;
  if (idxBEnd !== (idxBStart + 1) % bVids.length) {
    bVids = [...bVids].reverse();
  }

  // Re-rotate aVids so aStart is at index 0 and aEnd is at index 1
  const rotA = aVids.indexOf(aStart);
  const normA = [...aVids.slice(rotA), ...aVids.slice(0, rotA)];

  // Re-rotate bVids so aEnd is at index 0 and aStart is at index 1
  const rotB = bVids.indexOf(aEnd);
  const normB = [...bVids.slice(rotB), ...bVids.slice(0, rotB)];

  // Stitch: aStart -> (normB from index 2..end) -> aEnd -> (normA from index 2..end)
  const rawMerged = [
    normA[0],
    ...normB.slice(2),
    normA[1],
    ...normA.slice(2),
  ];

  const cleaned = collapseHairpinLoops(rawMerged);
  if (cleaned.length < 3) return null;

  return {
    id: fA.id,
    vertexIds: cleaned,
    isRootDeck: Boolean(fA.isRootDeck || fB.isRootDeck),
    label: fA.isRootDeck ? fA.label : fB.isRootDeck ? fB.label : fA.label,
  };
}

/**
 * Deletes/dissolves one or more selected edges:
 * - Interior shared edges (2 faces): dissolves the seam and merges both adjacent faces into one,
 *   collapsing hairpins and collinear degree-2 split vertices left behind.
 * - Boundary edges (1 face): deletes the attached face when more than 1 face remains.
 */
export function deleteEdgesBatch(
  prev: CompartmentMeshState,
  edgeIds: string[]
): CompartmentMeshState {
  const uniqueEdgePairs: Array<{ v0: string; v1: string }> = [];
  const seenKeys = new Set<string>();
  for (const eid of edgeIds) {
    const e = prev.edges[eid];
    if (!e) continue;
    const key = edgeVertexKey(e.v0, e.v1);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueEdgePairs.push({ v0: e.v0, v1: e.v1 });
    }
  }
  if (uniqueEdgePairs.length === 0) return prev;

  let state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  let changed = false;
  const dissolvedEndpointIds = new Set<string>();

  for (const pair of uniqueEdgePairs) {
    const curEdge = Object.values(state.edges).find(
      (e) => edgeVertexKey(e.v0, e.v1) === edgeVertexKey(pair.v0, pair.v1)
    );
    if (!curEdge) continue;

    if (curEdge.faceIds.length === 2) {
      const fA = state.faces[curEdge.faceIds[0]];
      const fB = state.faces[curEdge.faceIds[1]];
      if (!fA || !fB || fA.id === fB.id) continue;

      const merged = mergeAdjacentFacesAlongEdge(fA, fB, curEdge.v0, curEdge.v1);
      if (!merged) continue;

      dissolvedEndpointIds.add(curEdge.v0);
      dissolvedEndpointIds.add(curEdge.v1);
      delete state.faces[fB.id];
      state.faces[fA.id] = merged;
      changed = true;
      state = rebuildCompartmentEdges(state, overrideCutMap);
    } else if (curEdge.faceIds.length === 1) {
      if (Object.keys(state.faces).length <= 1) continue;
      dissolvedEndpointIds.add(curEdge.v0);
      dissolvedEndpointIds.add(curEdge.v1);
      delete state.faces[curEdge.faceIds[0]];
      changed = true;
      state = rebuildCompartmentEdges(state, overrideCutMap);
    }
  }

  if (!changed) return prev;

  // Clean any hairpin spurs produced during batch merges
  for (const face of Object.values(state.faces)) {
    const cleaned = collapseHairpinLoops(face.vertexIds);
    if (cleaned.length >= 3) {
      face.vertexIds = cleaned;
    }
  }

  // Collapse collinear vertices AND valence-2 split vertices associated to dissolved edges
  let collapsedAny = true;
  while (collapsedAny) {
    collapsedAny = false;
    for (const vid of Object.keys(state.vertices)) {
      const vb = state.vertices[vid];
      if (!vb) continue;
      const incident: Array<{ face: CompartmentFace; idx: number; vaId: string; vcId: string }> = [];
      let canCollapse = true;
      let sharedEndpointPair: string | null = null;
      const wasDissolvedEndpoint = dissolvedEndpointIds.has(vid);

      for (const face of Object.values(state.faces)) {
        const vids = face.vertexIds;
        const firstIdx = vids.indexOf(vid);
        if (firstIdx === -1) continue;
        if (vids.length <= 3 || vids.indexOf(vid, firstIdx + 1) !== -1) {
          canCollapse = false;
          break;
        }
        const vaId = vids[(firstIdx - 1 + vids.length) % vids.length];
        const vcId = vids[(firstIdx + 1) % vids.length];
        const va = state.vertices[vaId];
        const vc = state.vertices[vcId];
        if (!va || !vc || vaId === vcId) {
          canCollapse = false;
          break;
        }

        const abx = vb.x - va.x;
        const aby = vb.y - va.y;
        const abz = vb.z - va.z;
        const bcx = vc.x - vb.x;
        const bcy = vc.y - vb.y;
        const bcz = vc.z - vb.z;
        const lenAB = Math.hypot(abx, aby, abz);
        const lenBC = Math.hypot(bcx, bcy, bcz);
        const isDegenerate = lenAB < 1e-4 || lenBC < 1e-4;
        let shouldCollapseHere = isDegenerate;
        if (!isDegenerate) {
          const cx = aby * bcz - abz * bcy;
          const cy = abz * bcx - abx * bcz;
          const cz = abx * bcy - aby * bcx;
          const crossSin = Math.hypot(cx, cy, cz) / (lenAB * lenBC);
          const dot = abx * bcx + aby * bcy + abz * bcz;
          const cosTheta = dot / (lenAB * lenBC);
          // Straight / near-collinear split vertex (1.4 deg tolerance) OR nudged valence-2 vertex from dissolved edge (preserves 90 deg corners)
          shouldCollapseHere =
            (crossSin < 0.025 && dot > 0) ||
            (wasDissolvedEndpoint && cosTheta > 0.15);
        }
        if (!shouldCollapseHere) {
          canCollapse = false;
          break;
        }

        const pairKey = edgeVertexKey(vaId, vcId);
        if (sharedEndpointPair === null) {
          sharedEndpointPair = pairKey;
        } else if (sharedEndpointPair !== pairKey) {
          canCollapse = false;
          break;
        }
        incident.push({ face, idx: firstIdx, vaId, vcId });
      }

      if (!canCollapse || incident.length === 0) continue;

      for (const item of incident) {
        const keyAB = edgeVertexKey(item.vaId, vid);
        const keyBC = edgeVertexKey(vid, item.vcId);
        const keyAC = edgeVertexKey(item.vaId, item.vcId);
        if (!overrideCutMap.has(keyAC)) {
          overrideCutMap.set(
            keyAC,
            Boolean(overrideCutMap.get(keyAB) || overrideCutMap.get(keyBC))
          );
        }
        item.face.vertexIds.splice(item.idx, 1);
      }
      collapsedAny = true;
      break;
    }
  }

  // Prune orphaned vertices
  const used = new Set<string>();
  for (const f of Object.values(state.faces)) {
    for (const vid of f.vertexIds) used.add(vid);
  }
  for (const vid of Object.keys(state.vertices)) {
    if (!used.has(vid)) delete state.vertices[vid];
  }

  const nextState = rebuildCompartmentEdges(state, overrideCutMap);
  if ((nextState.slots ?? []).length > 0) {
    nextState.slots = (nextState.slots ?? []).filter(
      (s) => Boolean(nextState.edges[s.edgeId]) && Boolean(nextState.faces[s.faceId])
    );
  }
  nextState.deckHeight = getActualDeckY(nextState);
  return nextState;
}

export interface CutoutProjectionFrameInput {
  center: [number, number, number];
  normal: [number, number, number];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
  throughAll?: boolean;
  projectionRangeMm?: number;
  foldEdgeId?: string;
}

export function addCircleCutout(
  prev: CompartmentMeshState,
  cx: number,
  cz: number,
  radius: number,
  label?: string,
  projection?: CutoutProjectionFrameInput
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  const id = allocId(state, 'c');
  const cleanRadius = Math.max(0.2, Number(radius.toFixed(2)));
  state.cutouts.push({
    id,
    cx: Number((projection ? projection.center[0] : cx).toFixed(2)),
    cz: Number((projection ? projection.center[2] : cz).toFixed(2)),
    radius: cleanRadius,
    label:
      label ||
      (projection?.foldEdgeId
        ? `Fold Ø${(cleanRadius * 2).toFixed(1)}`
        : `Hole Ø${(cleanRadius * 2).toFixed(1)}`),
    ...(projection
      ? {
          center: projection.center.map((n) => Number(n.toFixed(3))) as [number, number, number],
          normal: projection.normal.map((n) => Number(n.toFixed(5))) as [number, number, number],
          uAxis: projection.uAxis.map((n) => Number(n.toFixed(5))) as [number, number, number],
          vAxis: projection.vAxis.map((n) => Number(n.toFixed(5))) as [number, number, number],
          throughAll: projection.throughAll ?? false,
          projectionRangeMm: projection.projectionRangeMm,
          foldEdgeId: projection.foldEdgeId,
        }
      : {}),
  });
  return state;
}

export function updateCircleCutout(
  prev: CompartmentMeshState,
  cutoutId: string,
  patch: Partial<CircleCutout>
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.cutouts = state.cutouts.map((c) => {
    if (c.id !== cutoutId) return c;
    const merged: CircleCutout = { ...c, ...patch };
    if (patch.cx !== undefined || patch.cz !== undefined) {
      if (merged.center && patch.center === undefined) {
        merged.center = [
          patch.cx ?? merged.center[0],
          merged.center[1],
          patch.cz ?? merged.center[2],
        ];
      }
    } else if (patch.center) {
      merged.cx = Number(patch.center[0].toFixed(2));
      merged.cz = Number(patch.center[2].toFixed(2));
    }
    return merged;
  });
  return state;
}

export function removeCircleCutout(prev: CompartmentMeshState, cutoutId: string): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.cutouts = state.cutouts.filter((c) => c.id !== cutoutId);
  return state;
}

export function addPaperRectCutout(
  prev: CompartmentMeshState,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  cornerRadius = 3,
  label?: string,
  projection?: CutoutProjectionFrameInput
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  const id = allocId(state, 'r');
  const w = Math.max(3, Number(width.toFixed(2)));
  const d = Math.max(3, Number(depth.toFixed(2)));
  const rMax = Math.max(0, Math.min(w, d) * 0.5 - 0.1);
  const cr = Math.max(0, Math.min(rMax, Number(cornerRadius.toFixed(2))));
  const list = state.rectCutouts ?? [];
  list.push({
    id,
    cx: Number((projection ? projection.center[0] : cx).toFixed(2)),
    cz: Number((projection ? projection.center[2] : cz).toFixed(2)),
    width: w,
    depth: d,
    cornerRadius: cr,
    label:
      label ||
      (projection?.foldEdgeId
        ? `Fold ${w.toFixed(0)}×${d.toFixed(0)}`
        : `Rect ${w.toFixed(0)}×${d.toFixed(0)}`),
    ...(projection
      ? {
          center: projection.center.map((n) => Number(n.toFixed(3))) as [number, number, number],
          normal: projection.normal.map((n) => Number(n.toFixed(5))) as [number, number, number],
          uAxis: projection.uAxis.map((n) => Number(n.toFixed(5))) as [number, number, number],
          vAxis: projection.vAxis.map((n) => Number(n.toFixed(5))) as [number, number, number],
          throughAll: projection.throughAll ?? false,
          projectionRangeMm: projection.projectionRangeMm,
          foldEdgeId: projection.foldEdgeId,
        }
      : {}),
  });
  state.rectCutouts = list;
  return state;
}

export function updatePaperRectCutout(
  prev: CompartmentMeshState,
  cutoutId: string,
  patch: Partial<PaperRectCutout>
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.rectCutouts = (state.rectCutouts ?? []).map((r) => {
    if (r.id !== cutoutId) return r;
    const merged: PaperRectCutout = { ...r, ...patch };
    if (patch.cx !== undefined || patch.cz !== undefined) {
      if (merged.center && patch.center === undefined) {
        merged.center = [
          patch.cx ?? merged.center[0],
          merged.center[1],
          patch.cz ?? merged.center[2],
        ];
      }
    } else if (patch.center) {
      merged.cx = Number(patch.center[0].toFixed(2));
      merged.cz = Number(patch.center[2].toFixed(2));
    }
    const rMax = Math.max(0, Math.min(merged.width, merged.depth) * 0.5 - 0.1);
    merged.cornerRadius = Math.max(0, Math.min(rMax, merged.cornerRadius));
    return merged;
  });
  return state;
}

export function removePaperRectCutout(
  prev: CompartmentMeshState,
  cutoutId: string
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.rectCutouts = (state.rectCutouts ?? []).filter((r) => r.id !== cutoutId);
  return state;
}

export function addCornerRelief(
  prev: CompartmentMeshState,
  vertexId: string,
  radiusMm = 2.0,
  label?: string
): CompartmentMeshState {
  if (!prev.vertices[vertexId]) return prev;
  const cleanRadius = Math.max(0.5, Math.min(20, Number(radiusMm.toFixed(2))));
  const state = cloneCompartmentState(prev);
  const existing = state.cornerReliefs ?? [];
  const dup = existing.find((cr) => cr.vertexId === vertexId);
  if (dup) {
    state.cornerReliefs = existing.map((cr) =>
      cr.id === dup.id ? { ...cr, radius: cleanRadius } : cr
    );
    return state;
  }
  const id = allocId(state, 'cr');
  state.cornerReliefs = [
    ...existing,
    {
      id,
      vertexId,
      radius: cleanRadius,
      label: label ?? `Relief R${cleanRadius.toFixed(1)}`,
    },
  ];
  return state;
}

export function updateCornerRelief(
  prev: CompartmentMeshState,
  reliefId: string,
  patch: Partial<CornerReliefCut>
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.cornerReliefs = (state.cornerReliefs ?? []).map((cr) => {
    if (cr.id !== reliefId) return cr;
    const radius =
      patch.radius !== undefined
        ? Math.max(0.5, Math.min(20, Number(patch.radius.toFixed(2))))
        : cr.radius;
    return {
      ...cr,
      ...patch,
      radius,
      label: patch.label ?? `Relief R${radius.toFixed(1)}`,
    };
  });
  return state;
}

export function removeCornerRelief(
  prev: CompartmentMeshState,
  reliefId: string
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.cornerReliefs = (state.cornerReliefs ?? []).filter((cr) => cr.id !== reliefId);
  return state;
}

/**
 * Checks whether an edge is an interior hole cutout boundary (a boundary edge whose vertices are
 * not strictly on the outer sheet silhouette — or any 1-face edge). All 1-face boundary edges are
 * locked as CUT (non-toggleable with Cut Here) while remaining extrudable, movable, and scalable.
 */
export function isBoundaryCutEdgeLocked(edge: CompartmentEdge): boolean {
  return edge.faceIds.length <= 1;
}

export const COPLANAR_ANGLE_RAD = 0.05; // ~2.86° threshold: coplanar joins never emit cut or crease lines

export function getEdgeDihedralRad(
  state: CompartmentMeshState,
  edge: CompartmentEdge
): number | null {
  if (edge.faceIds.length !== 2) return null;
  const fA = state.faces[edge.faceIds[0]];
  const fB = state.faces[edge.faceIds[1]];
  if (!fA || !fB) return null;
  const bA = computeFaceBasis3D(state, fA);
  const bB = computeFaceBasis3D(state, fB);
  const dot = Math.max(-1, Math.min(1, dotVec3(bA.normal, bB.normal)));
  return Math.acos(dot);
}

export function isEdgeCoplanar(
  state: CompartmentMeshState,
  edge: CompartmentEdge
): boolean {
  const rad = getEdgeDihedralRad(state, edge);
  return rad !== null && rad <= COPLANAR_ANGLE_RAD;
}

/**
 * Imprints a sharp rectangular opening directly into a planar face's real mesh topology:
 * - Zero T-junctions on neighboring faces (mitered surrounding quads share original outer vertices).
 * - Creates 4 real editable internal hole edges (`faceIds.length === 1`, `isCut: true` locked).
 *   Those edges can be selected, moved, scaled, or extruded into vertical walls/flaps/tabs.
 * - Corner-to-corner bridge seams remain coplanar topology joins (`isCut: false`) with zero cut or
 *   crease lines in the unfolded dieline until actually bent beyond the coplanar angle threshold.
 */
export function imprintEditableRectHole(
  prev: CompartmentMeshState,
  faceId: string,
  centerWorld: Vec3,
  uAxisWorld: Vec3,
  vAxisWorld: Vec3,
  widthMm: number,
  depthMm: number
): { state: CompartmentMeshState; holeEdgeIds: string[]; ok: boolean; reason?: string } {
  const face = prev.faces[faceId];
  if (!face || face.vertexIds.length < 3) {
    return { state: prev, holeEdgeIds: [], ok: false, reason: 'Target face not found.' };
  }
  const basis = computeFaceBasis3D(prev, face);
  const outer2D = ensureCCW(basis.verts2D);
  if (outer2D.length < 3) {
    return { state: prev, holeEdgeIds: [], ok: false, reason: 'Degenerate face geometry.' };
  }

  // Project cutout rectangle center and axes into face's local 2D plane
  const toLocal = (w: Vec3): Vec2 => {
    const d = {
      x: w.x - basis.origin.x,
      y: w.y - basis.origin.y,
      z: w.z - basis.origin.z,
    };
    return { x: dotVec3(d, basis.uAxis), y: dotVec3(d, basis.vAxis) };
  };

  const cLocal = toLocal(centerWorld);
  const rawU = {
    x: dotVec3(uAxisWorld, basis.uAxis),
    y: dotVec3(uAxisWorld, basis.vAxis),
  };
  const uLen = Math.hypot(rawU.x, rawU.y);
  const dirU = uLen > 1e-4 ? { x: rawU.x / uLen, y: rawU.y / uLen } : { x: 1, y: 0 };
  const dirV = { x: -dirU.y, y: dirU.x };
  // Preserve right-handed orientation relative to vAxisWorld
  const rawV = {
    x: dotVec3(vAxisWorld, basis.uAxis),
    y: dotVec3(vAxisWorld, basis.vAxis),
  };
  if (dirV.x * rawV.x + dirV.y * rawV.y < 0) {
    dirV.x = -dirV.x;
    dirV.y = -dirV.y;
  }

  const hw = Math.max(0.2, widthMm * 0.5);
  const hd = Math.max(0.2, depthMm * 0.5);

  const holeLocalCorners: Vec2[] = [
    { x: cLocal.x - dirU.x * hw - dirV.x * hd, y: cLocal.y - dirU.y * hw - dirV.y * hd },
    { x: cLocal.x + dirU.x * hw - dirV.x * hd, y: cLocal.y + dirU.y * hw - dirV.y * hd },
    { x: cLocal.x + dirU.x * hw + dirV.x * hd, y: cLocal.y + dirU.y * hw + dirV.y * hd },
    { x: cLocal.x - dirU.x * hw + dirV.x * hd, y: cLocal.y - dirU.y * hw + dirV.y * hd },
  ];

  // Validate all 4 corners lie strictly inside the target face with safe margin
  const margin = 0.75;
  for (const hc of holeLocalCorners) {
    if (!pointInPolygon2D(hc, basis.verts2D) || minDistanceToPolygonBoundary(hc, basis.verts2D) < margin) {
      return {
        state: prev,
        holeEdgeIds: [],
        ok: false,
        reason: 'Editable rectangle hole must fit inside the target face with >= 0.75 mm margin.',
      };
    }
  }

  // Ensure holeCorners share the exact same winding (CCW/CW) as face.vertexIds so no bridge quad twists
  const faceSignedArea = signedArea2D(basis.verts2D);
  const holeSignedArea = signedArea2D(holeLocalCorners);
  let orderedHole2D = [...holeLocalCorners];
  if ((faceSignedArea >= 0 && holeSignedArea < 0) || (faceSignedArea < 0 && holeSignedArea >= 0)) {
    orderedHole2D.reverse();
  }

  // Rotate hole corners to minimize total bridge distance to face's original vertices (cleanest non-crossing miter)
  const vids = face.vertexIds;
  const n = vids.length;
  const bestHole = orderedHole2D;

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const localToWorld = (p: Vec2): Vec3 => ({
    x: Number((basis.origin.x + basis.uAxis.x * p.x + basis.vAxis.x * p.y).toFixed(3)),
    y: Number((basis.origin.y + basis.uAxis.y * p.x + basis.vAxis.y * p.y).toFixed(3)),
    z: Number((basis.origin.z + basis.uAxis.z * p.x + basis.vAxis.z * p.y).toFixed(3)),
  });

  // Allocate the 4 real internal hole vertices
  const holeVids: string[] = [];
  for (let i = 0; i < 4; i++) {
    const wp = localToWorld(bestHole[i]);
    const hid = allocId(state, 'v');
    state.vertices[hid] = { id: hid, x: wp.x, y: wp.y, z: wp.z };
    holeVids.push(hid);
  }

  // Replace parent face with clean manifold surrounding strips (zero T-junctions on outer edges!)
  delete state.faces[faceId];

  if (n === 4) {
    // Pick cyclic shift of holeVids minimizing sum of squared diagonal lengths to vids[0..3]
    let bestShift = 0;
    let bestScore = Infinity;
    for (let s = 0; s < 4; s++) {
      let score = 0;
      for (let i = 0; i < 4; i++) {
        const op = basis.verts2D[i];
        const hp = bestHole[(i + s) % 4];
        score += (op.x - hp.x) ** 2 + (op.y - hp.y) ** 2;
      }
      if (score < bestScore) {
        bestScore = score;
        bestShift = s;
      }
    }
    const matchedH = [0, 1, 2, 3].map((i) => holeVids[(i + bestShift) % 4]);

    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      const stripId = allocId(state, 'f');
      state.faces[stripId] = {
        id: stripId,
        vertexIds: [vids[i], vids[next], matchedH[next], matchedH[i]],
        isRootDeck: Boolean(face.isRootDeck),
        label: face.label ? `${face.label} Frame` : 'Cut Frame',
      };
      // All 4 coplanar corner-to-corner bridge seams stay non-cut, non-crease topology joins
      // so the flat laser-cut rectangle hole has zero extraneous cut or crease lines.
      overrideCutMap.set(edgeVertexKey(vids[i], matchedH[i]), false);
      // Hole edges stay CUT boundary edges (faceIds.length === 1, non-toggleable with Cut Here)
      overrideCutMap.set(edgeVertexKey(matchedH[i], matchedH[next]), true);
    }

    const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
    const holeEdgeIds = [0, 1, 2, 3].map((i) => {
      const key = edgeVertexKey(matchedH[i], matchedH[(i + 1) % 4]);
      return `e_${key.replace('|', '_')}`;
    });
    return { state: rebuilt, holeEdgeIds, ok: true };
  }

  // General convex N-gon (n > 4 or n === 3): bridge outer edge i to closest hole corner in monotonic cyclic order
  const outerToHoleIdx: number[] = [];
  for (let i = 0; i < n; i++) {
    const op = basis.verts2D[i];
    let bestJ = 0;
    let bestD = Infinity;
    for (let j = 0; j < 4; j++) {
      const hp = bestHole[j];
      const d = (op.x - hp.x) ** 2 + (op.y - hp.y) ** 2;
      if (d < bestD) {
        bestD = d;
        bestJ = j;
      }
    }
    outerToHoleIdx.push(bestJ);
  }

  let cutSlitPlaced = false;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const hA = outerToHoleIdx[i];
    const hB = outerToHoleIdx[next];
    const steps: number[] = [hA];
    let cursor = hA;
    for (let g = 0; g < 4 && cursor !== hB; g++) {
      cursor = (cursor + 1) % 4;
      steps.push(cursor);
    }
    if (steps.length === 1) {
      const triId = allocId(state, 'f');
      state.faces[triId] = {
        id: triId,
        vertexIds: [vids[i], vids[next], holeVids[hA]],
        isRootDeck: Boolean(face.isRootDeck),
        label: face.label ? `${face.label} Frame` : 'Cut Frame',
      };
      overrideCutMap.set(edgeVertexKey(vids[i], holeVids[hA]), false);
    } else {
      for (let s = 0; s < steps.length - 1; s++) {
        const fid = allocId(state, 'f');
        if (s === 0) {
          state.faces[fid] = {
            id: fid,
            vertexIds: [vids[i], vids[next], holeVids[steps[s + 1]], holeVids[steps[s]]],
            isRootDeck: Boolean(face.isRootDeck),
            label: face.label ? `${face.label} Frame` : 'Cut Frame',
          };
          overrideCutMap.set(edgeVertexKey(vids[i], holeVids[steps[s]]), false);
        } else {
          state.faces[fid] = {
            id: fid,
            vertexIds: [vids[next], holeVids[steps[s + 1]], holeVids[steps[s]]],
            isRootDeck: Boolean(face.isRootDeck),
            label: face.label ? `${face.label} Frame` : 'Cut Frame',
          };
        }
        overrideCutMap.set(edgeVertexKey(holeVids[steps[s]], holeVids[steps[s + 1]]), true);
      }
    }
  }

  const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
  const holeEdgeIds = [0, 1, 2, 3].map((i) => {
    const key = edgeVertexKey(holeVids[i], holeVids[(i + 1) % 4]);
    return `e_${key.replace('|', '_')}`;
  });
  return { state: rebuilt, holeEdgeIds, ok: true };
}

/**
 * Converts a sharp existing PaperRectCutout overlay into real editable mesh hole edges on its enclosing face.
 */
export function convertRectCutoutToEditableHole(
  prev: CompartmentMeshState,
  rectId: string
): { state: CompartmentMeshState; holeEdgeIds: string[]; ok: boolean; reason?: string } {
  const rc = (prev.rectCutouts ?? []).find((r) => r.id === rectId);
  if (!rc) {
    return { state: prev, holeEdgeIds: [], ok: false, reason: 'Rectangle cutout not found.' };
  }
  const frame = getPaperCutoutProjectionFrame(prev, rc);
  for (const face of Object.values(prev.faces)) {
    const basis = computeFaceBasis3D(prev, face);
    const denom = dotVec3(frame.normal, basis.normal);
    if (Math.abs(denom) < 0.85) continue;
    const d = {
      x: frame.center.x - basis.origin.x,
      y: frame.center.y - basis.origin.y,
      z: frame.center.z - basis.origin.z,
    };
    const planeDist = Math.abs(dotVec3(d, basis.normal));
    if (planeDist > 2.5) continue;
    const res = imprintEditableRectHole(
      prev,
      face.id,
      frame.center,
      frame.uAxis,
      frame.vAxis,
      rc.width,
      rc.depth
    );
    if (res.ok) {
      res.state.rectCutouts = (res.state.rectCutouts ?? []).filter((r) => r.id !== rectId);
      return res;
    }
  }
  return {
    state: prev,
    holeEdgeIds: [],
    ok: false,
    reason: 'Rectangle must sit inside a single planar face with >= 0.75 mm margin to convert to editable edges.',
  };
}

export function setPaperThicknessSettings(
  prev: CompartmentMeshState,
  patch: {
    paperThicknessMm?: number;
    isSolidified?: boolean;
    creaseMethod?: CreaseMethod;
    vGrooveAngleDeg?: number;
    vGrooveWebMm?: number;
    kFactor?: number;
  }
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  if (patch.paperThicknessMm !== undefined) {
    const cleanT = Math.max(0.25, Math.min(6.0, Number(patch.paperThicknessMm.toFixed(2))));
    state.paperThicknessMm = cleanT;
    if ((state.slots ?? []).length > 0) {
      state.slots = (state.slots ?? []).map((s) =>
        s.thicknessSourceBodyId === 'self' ? { ...s, fallbackThicknessMm: cleanT } : s
      );
    }
  }
  if (patch.isSolidified !== undefined) {
    state.isSolidified = patch.isSolidified;
  }
  if (patch.creaseMethod !== undefined) {
    state.creaseMethod = patch.creaseMethod;
  }
  if (patch.vGrooveAngleDeg !== undefined) {
    state.vGrooveAngleDeg = Math.max(45, Math.min(135, Number(patch.vGrooveAngleDeg.toFixed(1))));
  }
  if (patch.vGrooveWebMm !== undefined) {
    const t = state.paperThicknessMm ?? 1.5;
    state.vGrooveWebMm = Math.max(0.1, Math.min(t - 0.05, Number(patch.vGrooveWebMm.toFixed(2))));
  }
  if (patch.kFactor !== undefined) {
    state.kFactor = Math.max(0.2, Math.min(0.65, Number(patch.kFactor.toFixed(2))));
  }
  return state;
}

/**
 * Resolves topological fold loops cleanly by marking cycle-closing fold seams as CUT seams
 * until the fold-edge spanning forest has zero uncut loops (`uncutLoopEdgeIds.length === 0`).
 */
export function resolveUncutLoops(
  prev: CompartmentMeshState,
  targetEdgeIds?: string[]
): { state: CompartmentMeshState; resolvedEdgeIds: string[] } {
  const resolvedSet = new Set<string>();
  let cur = cloneCompartmentState(prev);

  if (targetEdgeIds && targetEdgeIds.length > 0) {
    let anyTarget = false;
    for (const eid of targetEdgeIds) {
      const e = cur.edges[eid];
      if (e && !e.isCut && e.faceIds.length === 2) {
        e.isCut = true;
        resolvedSet.add(eid);
        anyTarget = true;
      }
    }
    if (!anyTarget) return { state: prev, resolvedEdgeIds: [] };
    return { state: cur, resolvedEdgeIds: Array.from(resolvedSet) };
  }

  for (let pass = 0; pass < 24; pass++) {
    const cycleEdges = findUncutLoopEdgeIds(cur);
    if (cycleEdges.length === 0) break;
    let marked = false;
    for (const eid of cycleEdges) {
      const e = cur.edges[eid];
      if (e && !e.isCut && e.faceIds.length === 2) {
        e.isCut = true;
        resolvedSet.add(eid);
        marked = true;
      }
    }
    if (!marked) break;
  }

  if (resolvedSet.size === 0) return { state: prev, resolvedEdgeIds: [] };
  return { state: cur, resolvedEdgeIds: Array.from(resolvedSet) };
}

export function upsertMeshPolygonCutout(
  prev: CompartmentMeshState,
  cutout: MeshPolygonCutout
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.meshCutouts = [
    ...(state.meshCutouts ?? []).filter((m) => m.sourceMeshId !== cutout.sourceMeshId),
    cutout,
  ];
  return state;
}

export function removeMeshPolygonCutout(
  prev: CompartmentMeshState,
  cutoutIdOrMeshId: string
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.meshCutouts = (state.meshCutouts ?? []).filter(
    (m) => m.id !== cutoutIdOrMeshId && m.sourceMeshId !== cutoutIdOrMeshId
  );
  return state;
}

export function setCompartmentConfirmed(
  prev: CompartmentMeshState,
  confirmed: boolean
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.isConfirmed = confirmed;
  return state;
}

/* ========================================================================== */
/* 3D Plane Frame & 2D Polygon-Circle Boolean Difference Helpers              */
/* ========================================================================== */

export function computeFaceBasis3D(
  state: CompartmentMeshState,
  face: CompartmentFace
): {
  origin: Vec3;
  uAxis: Vec3;
  vAxis: Vec3;
  normal: Vec3;
  verts3D: Vec3[];
  verts2D: Vec2[];
} {
  const verts3D = face.vertexIds.map((id) => state.vertices[id]).filter(Boolean);
  if (verts3D.length < 3) {
    return {
      origin: { x: 0, y: 0, z: 0 },
      uAxis: { x: 1, y: 0, z: 0 },
      vAxis: { x: 0, y: 0, z: 1 },
      normal: { x: 0, y: 1, z: 0 },
      verts3D,
      verts2D: [],
    };
  }

  // Newell normal for arbitrary n-gon
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < verts3D.length; i++) {
    const a = verts3D[i];
    const b = verts3D[(i + 1) % verts3D.length];
    nx += (a.y - b.y) * (a.z + b.z);
    ny += (a.z - b.z) * (a.x + b.x);
    nz += (a.x - b.x) * (a.y + b.y);
  }
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const normal = { x: nx / nLen, y: ny / nLen, z: nz / nLen };

  const origin = verts3D[0];
  const e0 = {
    x: verts3D[1].x - origin.x,
    y: verts3D[1].y - origin.y,
    z: verts3D[1].z - origin.z,
  };
  const e0Len = Math.hypot(e0.x, e0.y, e0.z) || 1;
  const uAxis = { x: e0.x / e0Len, y: e0.y / e0Len, z: e0.z / e0Len };
  const vAxis = {
    x: normal.y * uAxis.z - normal.z * uAxis.y,
    y: normal.z * uAxis.x - normal.x * uAxis.z,
    z: normal.x * uAxis.y - normal.y * uAxis.x,
  };

  const verts2D = verts3D.map((v) => {
    const d = { x: v.x - origin.x, y: v.y - origin.y, z: v.z - origin.z };
    return {
      x: d.x * uAxis.x + d.y * uAxis.y + d.z * uAxis.z,
      y: d.x * vAxis.x + d.y * vAxis.y + d.z * vAxis.z,
    };
  });

  return { origin, uAxis, vAxis, normal, verts3D, verts2D };
}

export function pointInPolygon2D(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment2D(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

function minDistanceToPolygonBoundary(pt: Vec2, poly: Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = distToSegment2D(pt, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) best = d;
  }
  return best;
}

function segmentCircleIntersections(a: Vec2, b: Vec2, c: Vec2, r: number): number[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - c.x;
  const fy = a.y - c.y;
  const A = dx * dx + dy * dy;
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - r * r;
  const disc = B * B - 4 * A * C;
  if (disc <= 1e-8 || A < 1e-10) return [];
  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-B - sqrtDisc) / (2 * A);
  const t2 = (-B + sqrtDisc) / (2 * A);
  const ts: number[] = [];
  if (t1 > 1e-4 && t1 < 1 - 1e-4) ts.push(t1);
  if (t2 > 1e-4 && t2 < 1 - 1e-4 && Math.abs(t2 - t1) > 1e-4) ts.push(t2);
  ts.sort((u, v) => u - v);
  return ts;
}

/**
 * Exact 2D Boolean Difference: subtracts a list of circles from a polygon face.
 * - Interior circles become pure circular `holes` (true analytic circle metadata + smooth ring).
 * - Straddling circles (notches or cuts crossing edges) clip outer edges & stitch circular arcs cleanly.
 */
export function subtractCirclesFromPolygon2D(
  poly: Vec2[],
  circles: Array<{ cx: number; cy: number; r: number; id: string }>
): {
  outerLoops: Vec2[][];
  holes: Array<{ center: Vec2; r: number; ring: Vec2[]; id: string }>;
} {
  let outerLoops: Vec2[][] = [poly];
  const holes: Array<{ center: Vec2; r: number; ring: Vec2[]; id: string }> = [];

  for (const circle of circles) {
    const center = { x: circle.cx, y: circle.cy };
    const nextOuters: Vec2[][] = [];

    for (const loop of outerLoops) {
      // Check bounding box overlap first
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of loop) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      if (
        circle.cx + circle.r < minX - 0.01 ||
        circle.cx - circle.r > maxX + 0.01 ||
        circle.cy + circle.r < minY - 0.01 ||
        circle.cy - circle.r > maxY + 0.01
      ) {
        nextOuters.push(loop);
        continue;
      }

      const inside = pointInPolygon2D(center, loop);
      const minDist = minDistanceToPolygonBoundary(center, loop);

      if (inside && minDist >= circle.r + 0.05) {
        // Pure interior circular cutout
        const segs = 40;
        const ring: Vec2[] = [];
        for (let i = 0; i < segs; i++) {
          const ang = -(i / segs) * Math.PI * 2;
          ring.push({
            x: circle.cx + Math.cos(ang) * circle.r,
            y: circle.cy + Math.sin(ang) * circle.r,
          });
        }
        holes.push({ center, r: circle.r, ring, id: circle.id });
        nextOuters.push(loop);
        continue;
      }

      // Check if all vertices of loop are inside the circle -> whole face removed
      if (loop.every((v) => Math.hypot(v.x - circle.cx, v.y - circle.cy) <= circle.r + 0.02)) {
        continue;
      }

      // Straddling intersection clipping: collect directed outer boundary segments + clockwise arc segments
      const segments: Array<{ a: Vec2; b: Vec2 }> = [];
      const hitAngles: number[] = [];

      for (let i = 0; i < loop.length; i++) {
        const va = loop[i];
        const vb = loop[(i + 1) % loop.length];
        const ts = segmentCircleIntersections(va, vb, center, circle.r);
        const breaks = [0, ...ts, 1];
        for (let k = 0; k < breaks.length - 1; k++) {
          const t0 = breaks[k];
          const t1 = breaks[k + 1];
          const p0 = { x: va.x + (vb.x - va.x) * t0, y: va.y + (vb.y - va.y) * t0 };
          const p1 = { x: va.x + (vb.x - va.x) * t1, y: va.y + (vb.y - va.y) * t1 };
          const mid = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 };
          if (Math.hypot(mid.x - circle.cx, mid.y - circle.cy) >= circle.r - 1e-3) {
            segments.push({ a: p0, b: p1 });
          }
        }
        for (const t of ts) {
          const px = va.x + (vb.x - va.x) * t;
          const py = va.y + (vb.y - va.y) * t;
          hitAngles.push(Math.atan2(py - circle.cy, px - circle.cx));
        }
      }

      if (hitAngles.length < 2) {
        nextOuters.push(loop);
        continue;
      }

      hitAngles.sort((a, b) => a - b);
      // Dedup nearly equal angles
      const uniqueAngles: number[] = [];
      for (const ang of hitAngles) {
        if (
          uniqueAngles.length === 0 ||
          Math.abs(ang - uniqueAngles[uniqueAngles.length - 1]) > 1e-4
        ) {
          uniqueAngles.push(ang);
        }
      }

      if (uniqueAngles.length >= 2) {
        // Walk clockwise around circle between consecutive hit angles (reverse orientation for notch)
        for (let i = 0; i < uniqueAngles.length; i++) {
          const a1 = uniqueAngles[i];
          const a0 = i === 0 ? uniqueAngles[uniqueAngles.length - 1] - Math.PI * 2 : uniqueAngles[i - 1];
          const span = a1 - a0;
          const midAng = a0 + span * 0.5;
          const midPt = {
            x: circle.cx + Math.cos(midAng) * circle.r,
            y: circle.cy + Math.sin(midAng) * circle.r,
          };
          if (pointInPolygon2D(midPt, loop)) {
            const steps = Math.max(4, Math.ceil((span / (Math.PI * 2)) * 36));
            for (let s = 0; s < steps; s++) {
              const angA = a1 - (s / steps) * span;
              const angB = a1 - ((s + 1) / steps) * span;
              segments.push({
                a: {
                  x: circle.cx + Math.cos(angA) * circle.r,
                  y: circle.cy + Math.sin(angA) * circle.r,
                },
                b: {
                  x: circle.cx + Math.cos(angB) * circle.r,
                  y: circle.cy + Math.sin(angB) * circle.r,
                },
              });
            }
          }
        }
      }

      // Stitch segments into closed polygon loop(s)
      const stitched = stitchDirectedSegments(segments);
      for (const sLoop of stitched) {
        if (sLoop.length >= 3) nextOuters.push(sLoop);
      }
    }

    outerLoops = nextOuters;
  }

  return { outerLoops, holes };
}

function stitchDirectedSegments(segments: Array<{ a: Vec2; b: Vec2 }>): Vec2[][] {
  const remaining = segments.map((s) => ({ ...s, used: false }));
  const loops: Vec2[][] = [];
  const tol = 0.08;

  for (let i = 0; i < remaining.length; i++) {
    if (remaining[i].used) continue;
    remaining[i].used = true;
    const pts: Vec2[] = [remaining[i].a, remaining[i].b];
    let head = remaining[i].b;
    const start = remaining[i].a;

    for (let guard = 0; guard < remaining.length + 2; guard++) {
      if (Math.hypot(head.x - start.x, head.y - start.y) < tol && pts.length >= 3) {
        break;
      }
      let bestIdx = -1;
      let bestDist = tol;
      for (let j = 0; j < remaining.length; j++) {
        if (remaining[j].used) continue;
        const d = Math.hypot(remaining[j].a.x - head.x, remaining[j].a.y - head.y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = j;
        }
      }
      if (bestIdx === -1) break;
      remaining[bestIdx].used = true;
      head = remaining[bestIdx].b;
      pts.push(head);
    }

    if (pts.length >= 3) {
      // Drop duplicate closing point
      if (Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y) < tol) {
        pts.pop();
      }
      if (pts.length >= 3) loops.push(pts);
    }
  }

  return loops;
}

function segmentSegmentIntersection2D(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number | null {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-8) return null;
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t > 1e-4 && t < 1 - 1e-4 && u > -1e-4 && u < 1 + 1e-4) {
    return t;
  }
  return null;
}

function segmentsTouchOrCross2D(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-8) return false;
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  return t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4;
}

function ensureCCW(poly: Vec2[]): Vec2[] {
  return signedArea2D(poly) >= 0 ? poly : [...poly].reverse();
}

export function getSmallestEnclosingLoopIndex2D(pt: Vec2, loops: Vec2[][]): number {
  let bestIdx = -1;
  let bestArea = Infinity;
  for (let i = 0; i < loops.length; i++) {
    const loop = loops[i];
    if (loop.length < 3) continue;
    if (!pointInPolygon2D(pt, loop)) continue;
    const area = Math.abs(signedArea2D(loop));
    if (area < bestArea) {
      bestArea = area;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function tryStraddleSubtractOnce(loop: Vec2[], cutCCW: Vec2[]): Vec2[][] {
  const segments: Array<{ a: Vec2; b: Vec2 }> = [];
  for (let i = 0; i < loop.length; i++) {
    const va = loop[i];
    const vb = loop[(i + 1) % loop.length];
    const ts: number[] = [];
    for (let j = 0; j < cutCCW.length; j++) {
      const t = segmentSegmentIntersection2D(va, vb, cutCCW[j], cutCCW[(j + 1) % cutCCW.length]);
      if (t !== null) ts.push(t);
    }
    ts.sort((u, v) => u - v);
    const breaks = [0, ...ts, 1];
    for (let k = 0; k < breaks.length - 1; k++) {
      if (breaks[k + 1] - breaks[k] < 1e-4) continue;
      const p0 = {
        x: va.x + (vb.x - va.x) * breaks[k],
        y: va.y + (vb.y - va.y) * breaks[k],
      };
      const p1 = {
        x: va.x + (vb.x - va.x) * breaks[k + 1],
        y: va.y + (vb.y - va.y) * breaks[k + 1],
      };
      const mid = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 };
      if (!pointInPolygon2D(mid, cutCCW)) {
        segments.push({ a: p0, b: p1 });
      }
    }
  }

  const cutCW = [...cutCCW].reverse();
  for (let j = 0; j < cutCW.length; j++) {
    const va = cutCW[j];
    const vb = cutCW[(j + 1) % cutCW.length];
    const ts: number[] = [];
    for (let i = 0; i < loop.length; i++) {
      const t = segmentSegmentIntersection2D(va, vb, loop[i], loop[(i + 1) % loop.length]);
      if (t !== null) ts.push(t);
    }
    ts.sort((u, v) => u - v);
    const breaks = [0, ...ts, 1];
    for (let k = 0; k < breaks.length - 1; k++) {
      if (breaks[k + 1] - breaks[k] < 1e-4) continue;
      const p0 = {
        x: va.x + (vb.x - va.x) * breaks[k],
        y: va.y + (vb.y - va.y) * breaks[k],
      };
      const p1 = {
        x: va.x + (vb.x - va.x) * breaks[k + 1],
        y: va.y + (vb.y - va.y) * breaks[k + 1],
      };
      const mid = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 };
      if (pointInPolygon2D(mid, loop)) {
        segments.push({ a: p0, b: p1 });
      }
    }
  }

  if (segments.length < 3) return [];
  const stitched = stitchDirectedSegments(segments);
  return stitched.filter((sLoop) => sLoop.length >= 3 && Math.abs(signedArea2D(sLoop)) > 0.2);
}

/**
 * Exact 2D Boolean Difference: subtracts closed polygon contour(s) (e.g. from imported 3D mesh SDF)
 * from outer polygon loops, handling interior holes, nested annulus islands (e.g. torus), and straddling edge cuts.
 */
export function subtractPolygonsFromLoops2D(
  initialLoops: Vec2[][],
  cutPolys: Array<{ id: string; ring: Vec2[] }>
): {
  outerLoops: Vec2[][];
  polyHoles: Array<{ id: string; ring: Vec2[] }>;
} {
  let outerLoops: Vec2[][] = initialLoops.map(ensureCCW);
  const polyHoles: Array<{ id: string; ring: Vec2[] }> = [];

  // Process largest contours first so nested inner contours (e.g. torus/frame inner hole)
  // can be recognized as positive islands inside existing polyHoles rather than hole-inside-hole.
  const sortedCuts = [...cutPolys].sort(
    (a, b) => Math.abs(signedArea2D(b.ring)) - Math.abs(signedArea2D(a.ring))
  );

  for (const cutItem of sortedCuts) {
    const cutCCW = ensureCCW(cutItem.ring);
    if (cutCCW.length < 3 || Math.abs(signedArea2D(cutCCW)) < 0.05) continue;

    // If cutCCW sits strictly inside an existing polyHole (and deeper than any enclosing outerLoop),
    // it represents a solid island (hollow air pocket of a torus/cup), not a nested hole-in-hole.
    const samplePt = cutCCW[0];
    let minOuterArea = Infinity;
    for (const ol of outerLoops) {
      if (pointInPolygon2D(samplePt, ol)) {
        minOuterArea = Math.min(minOuterArea, Math.abs(signedArea2D(ol)));
      }
    }
    let minHoleArea = Infinity;
    for (const ph of polyHoles) {
      if (pointInPolygon2D(samplePt, ph.ring)) {
        minHoleArea = Math.min(minHoleArea, Math.abs(signedArea2D(ph.ring)));
      }
    }
    if (minHoleArea < minOuterArea) {
      const touchesHole = polyHoles.some((ph) =>
        ph.ring.some((p, i) => {
          const q = ph.ring[(i + 1) % ph.ring.length];
          return cutCCW.some((c, j) =>
            segmentsTouchOrCross2D(p, q, c, cutCCW[(j + 1) % cutCCW.length])
          );
        })
      );
      if (!touchesHole) {
        outerLoops.push(cutCCW);
        continue;
      }
    }

    let cMinX = Infinity;
    let cMaxX = -Infinity;
    let cMinY = Infinity;
    let cMaxY = -Infinity;
    for (const p of cutCCW) {
      if (p.x < cMinX) cMinX = p.x;
      if (p.x > cMaxX) cMaxX = p.x;
      if (p.y < cMinY) cMinY = p.y;
      if (p.y > cMaxY) cMaxY = p.y;
    }

    const nextOuters: Vec2[][] = [];
    for (const loop of outerLoops) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of loop) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }

      if (cMaxX < minX - 0.02 || cMinX > maxX + 0.02 || cMaxY < minY - 0.02 || cMinY > maxY + 0.02) {
        nextOuters.push(loop);
        continue;
      }

      let hasIntersection = false;
      for (let i = 0; i < loop.length && !hasIntersection; i++) {
        const a = loop[i];
        const b = loop[(i + 1) % loop.length];
        for (let j = 0; j < cutCCW.length; j++) {
          const c = cutCCW[j];
          const d = cutCCW[(j + 1) % cutCCW.length];
          if (segmentsTouchOrCross2D(a, b, c, d)) {
            hasIntersection = true;
            break;
          }
        }
      }

      const cutInsideFlags = cutCCW.map((p) => pointInPolygon2D(p, loop));
      const allCutInsideLoop = cutInsideFlags.every(Boolean);
      const anyCutInsideLoop = cutInsideFlags.some(Boolean);

      if (!hasIntersection && allCutInsideLoop) {
        // Pure interior polygon hole (CW for Shape.holes)
        polyHoles.push({ id: cutItem.id, ring: [...cutCCW].reverse() });
        nextOuters.push(loop);
        continue;
      }

      const loopInsideFlags = loop.map((p) => pointInPolygon2D(p, cutCCW));
      const allLoopInsideCut = loopInsideFlags.every(Boolean);
      const anyLoopInsideCut = loopInsideFlags.some(Boolean);

      if (!hasIntersection && allLoopInsideCut) {
        continue;
      }

      if (!hasIntersection && !anyCutInsideLoop && !anyLoopInsideCut) {
        nextOuters.push(loop);
        continue;
      }

      // Straddling boolean difference (with tiny perturbation fallback for vertex-on-edge coincidences)
      let straddleLoops = tryStraddleSubtractOnce(loop, cutCCW);
      if (straddleLoops.length === 0) {
        const perturbed = cutCCW.map((p) => ({ x: p.x + 1.7e-3, y: p.y + 1.3e-3 }));
        straddleLoops = tryStraddleSubtractOnce(loop, perturbed);
      }

      if (straddleLoops.length > 0) {
        for (const sLoop of straddleLoops) {
          nextOuters.push(ensureCCW(sLoop));
        }
      } else if (!allLoopInsideCut) {
        // Keep loop intact rather than dropping face if intersection was purely tangent/degenerate
        nextOuters.push(loop);
      }
    }

    outerLoops = nextOuters;
  }

  return { outerLoops, polyHoles };
}

export function buildRoundedRectLoop2D(
  width: number,
  depth: number,
  cornerRadius: number,
  arcSegmentsPerCorner = 6
): Vec2[] {
  const hw = Math.max(1, width * 0.5);
  const hd = Math.max(1, depth * 0.5);
  const r = Math.max(0, Math.min(cornerRadius, hw - 0.1, hd - 0.1));
  if (r <= 0.15) {
    return [
      { x: -hw, y: -hd },
      { x: hw, y: -hd },
      { x: hw, y: hd },
      { x: -hw, y: hd },
    ];
  }
  const pts: Vec2[] = [];
  const corners = [
    { cx: hw - r, cy: hd - r, start: 0, end: Math.PI * 0.5 },
    { cx: -hw + r, cy: hd - r, start: Math.PI * 0.5, end: Math.PI },
    { cx: -hw + r, cy: -hd + r, start: Math.PI, end: Math.PI * 1.5 },
    { cx: hw - r, cy: -hd + r, start: Math.PI * 1.5, end: Math.PI * 2 },
  ];
  for (const c of corners) {
    for (let i = 0; i <= arcSegmentsPerCorner; i++) {
      const t = i / arcSegmentsPerCorner;
      const ang = c.start + (c.end - c.start) * t;
      pts.push({
        x: c.cx + Math.cos(ang) * r,
        y: c.cy + Math.sin(ang) * r,
      });
    }
  }
  return pts;
}

function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-8) return { x: 0, y: 1, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function crossVec3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function buildOrthonormalFrameFromNormal(
  normalIn: Vec3,
  uHint?: Vec3
): { normal: Vec3; uAxis: Vec3; vAxis: Vec3 } {
  const normal = normalizeVec3(normalIn);
  let u: Vec3 | null = null;
  if (uHint) {
    const d = dotVec3(uHint, normal);
    const proj = {
      x: uHint.x - d * normal.x,
      y: uHint.y - d * normal.y,
      z: uHint.z - d * normal.z,
    };
    if (Math.hypot(proj.x, proj.y, proj.z) > 1e-4) {
      u = normalizeVec3(proj);
    }
  }
  if (!u) {
    const ref = Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    u = normalizeVec3(crossVec3(ref, normal));
  }
  const vAxis = normalizeVec3(crossVec3(normal, u));
  return { normal, uAxis: u, vAxis };
}

export function getPaperCutoutProjectionFrame(
  state: CompartmentMeshState,
  c: {
    cx: number;
    cz: number;
    center?: [number, number, number];
    normal?: [number, number, number];
    uAxis?: [number, number, number];
    vAxis?: [number, number, number];
    throughAll?: boolean;
    projectionRangeMm?: number;
  }
): {
  isLegacyVertical: boolean;
  center: Vec3;
  normal: Vec3;
  uAxis: Vec3;
  vAxis: Vec3;
  throughAll: boolean;
  projectionRangeMm?: number;
} {
  if (!c.center || !c.normal) {
    return {
      isLegacyVertical: true,
      center: { x: c.cx, y: state.deckHeight, z: c.cz },
      normal: { x: 0, y: 1, z: 0 },
      uAxis: { x: 1, y: 0, z: 0 },
      vAxis: { x: 0, y: 0, z: 1 },
      throughAll: c.throughAll ?? true,
      projectionRangeMm: c.projectionRangeMm,
    };
  }
  const normal = normalizeVec3({ x: c.normal[0], y: c.normal[1], z: c.normal[2] });
  let uAxis: Vec3;
  let vAxis: Vec3;
  if (c.uAxis && c.vAxis) {
    const f = buildOrthonormalFrameFromNormal(normal, {
      x: c.uAxis[0],
      y: c.uAxis[1],
      z: c.uAxis[2],
    });
    uAxis = f.uAxis;
    vAxis = f.vAxis;
  } else {
    const f = buildOrthonormalFrameFromNormal(normal);
    uAxis = f.uAxis;
    vAxis = f.vAxis;
  }
  return {
    isLegacyVertical: false,
    center: { x: c.center[0], y: c.center[1], z: c.center[2] },
    normal,
    uAxis,
    vAxis,
    throughAll: c.throughAll ?? false,
    projectionRangeMm: c.projectionRangeMm,
  };
}

function expandCutoutArrayOffsets(
  arr: FoamArrayModifier | undefined,
  defaultStepU: number,
  defaultStepV: number
): Array<{ du: number; dv: number }> {
  const cx = Math.max(1, Math.min(24, Math.round(arr?.countX ?? 1)));
  const cz = Math.max(1, Math.min(24, Math.round(arr?.countZ ?? 1)));
  if (cx === 1 && cz === 1) return [{ du: 0, dv: 0 }];
  const scale = Math.max(0.05, arr?.offsetScale ?? 1);
  const stepU = (Number.isFinite(arr?.offsetX) ? arr!.offsetX : defaultStepU) * scale;
  const stepV = (Number.isFinite(arr?.offsetZ) ? arr!.offsetZ : defaultStepV) * scale;
  const startU = arr?.centered ? -((cx - 1) * stepU) * 0.5 : 0;
  const startV = arr?.centered ? -((cz - 1) * stepV) * 0.5 : 0;
  const out: Array<{ du: number; dv: number }> = [];
  for (let ix = 0; ix < cx; ix++) {
    for (let iz = 0; iz < cz; iz++) {
      out.push({ du: startU + ix * stepU, dv: startV + iz * stepV });
    }
  }
  return out;
}

export function computePaperSeamSpec(
  state: CompartmentMeshState,
  params: BoxParams,
  dihedralRad = Math.PI * 0.5
): {
  thicknessMm: number;
  method: CreaseMethod;
  vGrooveAngleDeg: number;
  vGrooveWebMm: number;
  kFactor: number;
  vGrooveDepth: number;
  vGrooveKerf: number;
  bendAllowance: number;
  doubleCreaseGap: number;
  effectiveHingeGap: number;
} {
  const { boardT } = getCavityInteriorBounds(params);
  const thicknessMm = Number(
    Math.max(0.25, Math.min(6.0, state.paperThicknessMm ?? Math.min(boardT, 3.0))).toFixed(3)
  );
  const method: CreaseMethod = state.creaseMethod ?? params.creaseMethod;
  const vGrooveAngleDeg = state.vGrooveAngleDeg ?? params.vGrooveAngle ?? 90;
  const vGrooveWebMm = Math.max(
    0.1,
    Math.min(thicknessMm - 0.05, state.vGrooveWebMm ?? Math.min(params.vGrooveWeb, thicknessMm * 0.45))
  );
  const kFactor = Math.max(0.2, Math.min(0.65, state.kFactor ?? params.kFactor ?? 0.42));

  const isSolid = Boolean(state.isSolidified ?? state.isConfirmed ?? false);
  const theta = Math.max(0, Math.min(Math.PI, dihedralRad));
  const isFlatCoplanar = theta <= COPLANAR_ANGLE_RAD; // < ~2.86 deg -> coplanar split, no kerf gap
  const thetaRatio = Math.max(0.15, Math.min(1.0, theta / (Math.PI * 0.5)));

  if (method === 'v-groove') {
    const vGrooveDepth = Number(Math.max(0.05, thicknessMm - vGrooveWebMm).toFixed(3));
    const halfAngleRad = ((vGrooveAngleDeg * Math.PI) / 180) * 0.5 * thetaRatio;
    const vGrooveKerf = Number(
      (2 * vGrooveDepth * Math.tan(Math.min(Math.PI * 0.44, halfAngleRad))).toFixed(3)
    );
    const bendAllowance = Number((vGrooveKerf * 0.5).toFixed(3));
    const doubleCreaseGap = Number(
      Math.max(thicknessMm * 1.4, bendAllowance + thicknessMm * 0.5).toFixed(3)
    );
    return {
      thicknessMm,
      method,
      vGrooveAngleDeg,
      vGrooveWebMm,
      kFactor,
      vGrooveDepth,
      vGrooveKerf,
      bendAllowance,
      doubleCreaseGap,
      effectiveHingeGap: !isSolid || isFlatCoplanar ? 0 : vGrooveKerf,
    };
  }

  const bendAllowance = Number((theta * kFactor * thicknessMm).toFixed(3));
  const doubleCreaseGap = Number(
    Math.max(thicknessMm * 1.35, bendAllowance + thicknessMm * 0.55).toFixed(3)
  );
  return {
    thicknessMm,
    method,
    vGrooveAngleDeg,
    vGrooveWebMm,
    kFactor,
    vGrooveDepth: 0,
    vGrooveKerf: 0,
    bendAllowance,
    doubleCreaseGap,
    effectiveHingeGap: !isSolid || isFlatCoplanar ? 0 : doubleCreaseGap,
  };
}

function sanitizeRing2D(pts: Vec2[], minDist = 0.02): Vec2[] {
  const out: Vec2[] = [];
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (out.length === 0) {
      out.push({ x: p.x, y: p.y });
    } else {
      const prev = out[out.length - 1];
      if (Math.hypot(p.x - prev.x, p.y - prev.y) >= minDist) {
        out.push({ x: p.x, y: p.y });
      }
    }
  }
  if (out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < minDist) {
      out.pop();
    }
  }
  return out;
}

function ringToClippingPoly(loop: Vec2[]): Polygon | null {
  const clean = sanitizeRing2D(loop, 0.015);
  if (clean.length < 3 || Math.abs(signedArea2D(clean)) < 0.04) return null;
  const ccw = ensureCCW(clean);
  const ring: Ring = ccw.map((p) => [p.x, p.y]);
  ring.push([ccw[0].x, ccw[0].y]);
  return [ring];
}

function clippingRingToVec2(ring: Ring): Vec2[] {
  const pts: Vec2[] = ring.map(([x, y]) => ({ x, y }));
  if (pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-4) pts.pop();
  }
  return sanitizeRing2D(pts, 0.015);
}

function makeCircleRing2D(cx: number, cy: number, r: number, segs = 36): Vec2[] {
  const ring: Vec2[] = [];
  for (let i = 0; i < segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    ring.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
  }
  return ring;
}

function polygonBBox2D(pts: Vec2[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

function bboxOverlaps(
  a: { minX: number; maxX: number; minY: number; maxY: number },
  b: { minX: number; maxX: number; minY: number; maxY: number },
  pad = 0.06
): boolean {
  return !(
    a.maxX < b.minX - pad ||
    a.minX > b.maxX + pad ||
    a.maxY < b.minY - pad ||
    a.minY > b.maxY + pad
  );
}

function circleIntersectsPoly2D(
  circle: { cx: number; cy: number; r: number },
  poly: Vec2[]
): boolean {
  const center = { x: circle.cx, y: circle.cy };
  if (pointInPolygon2D(center, poly)) return true;
  if (minDistanceToPolygonBoundary(center, poly) <= circle.r + 0.08) return true;
  if (poly.some((p) => Math.hypot(p.x - circle.cx, p.y - circle.cy) <= circle.r + 0.08)) return true;
  return false;
}

/**
 * Projects CircleCutouts, PaperRectCutouts (with array repeat & arbitrary 3D projection rays
 * including fold-edge shared bisectors), CornerReliefCuts, and MeshPolygonCutouts onto a face's local 2D plane.
 * Uses exact polygon-clipping union/difference whenever any cutouts overlap each other or cross edges,
 * guaranteeing zero overlapping holes, zero deformed triangles, and manifold geometry.
 */
export function getFaceCutoutsInLocal2D(
  state: CompartmentMeshState,
  face: CompartmentFace,
  paperBodies?: PaperCompartmentBody[]
): {
  basis: ReturnType<typeof computeFaceBasis3D>;
  clipped: {
    outerLoops: Vec2[][];
    holes: Array<{ center: Vec2; r: number; ring: Vec2[]; id: string }>;
    polyHoles: Array<{ id: string; ring: Vec2[] }>;
  };
} {
  const basis = computeFaceBasis3D(state, face);
  const meshCutouts = state.meshCutouts ?? [];
  const rectCutouts = state.rectCutouts ?? [];
  const faceSlots = (state.slots ?? []).filter(
    (s) => s.faceId === face.id && Boolean(state.edges[s.edgeId])
  );
  const cornerReliefs = (state.cornerReliefs ?? []).filter((cr) =>
    face.vertexIds.includes(cr.vertexId)
  );

  if (
    state.cutouts.length === 0 &&
    rectCutouts.length === 0 &&
    faceSlots.length === 0 &&
    meshCutouts.length === 0 &&
    cornerReliefs.length === 0
  ) {
    return {
      basis,
      clipped: {
        outerLoops: [basis.verts2D],
        holes: [],
        polyHoles: [],
      },
    };
  }

  const projectRayToLocal = (srcPt: Vec3, projNormal: Vec3): Vec2 | null => {
    const denom = dotVec3(projNormal, basis.normal);
    if (Math.abs(denom) <= 0.015) return null;
    const num = dotVec3(
      {
        x: basis.origin.x - srcPt.x,
        y: basis.origin.y - srcPt.y,
        z: basis.origin.z - srcPt.z,
      },
      basis.normal
    );
    const t = num / denom;
    const hit = {
      x: srcPt.x + t * projNormal.x,
      y: srcPt.y + t * projNormal.y,
      z: srcPt.z + t * projNormal.z,
    };
    const d = {
      x: hit.x - basis.origin.x,
      y: hit.y - basis.origin.y,
      z: hit.z - basis.origin.z,
    };
    return {
      x: dotVec3(d, basis.uAxis),
      y: dotVec3(d, basis.vAxis),
    };
  };

  const exactLocalCircles: Array<{ cx: number; cy: number; r: number; id: string }> = [];
  const projectedPolys: Array<{ id: string; ring: Vec2[] }> = [];

  const checkFaceAcceptsProjection = (
    frame: ReturnType<typeof getPaperCutoutProjectionFrame>,
    halfSpanMm: number
  ): { accepts: boolean; denom: number; isGrazingVertical: boolean } => {
    const denom = dotVec3(frame.normal, basis.normal);
    if (frame.isLegacyVertical) {
      if (Math.abs(basis.normal.y) <= 0.015) {
        return { accepts: true, denom, isGrazingVertical: true };
      }
      return { accepts: true, denom, isGrazingVertical: false };
    }
    if (Math.abs(denom) <= 0.015) {
      if (frame.throughAll) {
        return { accepts: true, denom, isGrazingVertical: true };
      }
      return { accepts: false, denom, isGrazingVertical: false };
    }
    if (!frame.throughAll) {
      const tCenter =
        dotVec3(
          {
            x: basis.origin.x - frame.center.x,
            y: basis.origin.y - frame.center.y,
            z: basis.origin.z - frame.center.z,
          },
          basis.normal
        ) / denom;
      const maxReach = frame.projectionRangeMm ?? Math.max(18, halfSpanMm * 1.65 + 6);
      if (Math.abs(tCenter) > maxReach) {
        return { accepts: false, denom, isGrazingVertical: false };
      }
    }
    return { accepts: true, denom, isGrazingVertical: false };
  };

  const pushVerticalThroughStrip = (id: string, projNormal: Vec3, center: Vec3, tMin: number, tMax: number) => {
    if (tMax - tMin <= 0.05) return;
    const t3 = normalizeVec3(crossVec3(projNormal, basis.normal));
    const ax3 = normalizeVec3(crossVec3(basis.normal, t3));
    const t2: Vec2 = { x: dotVec3(t3, basis.uAxis), y: dotVec3(t3, basis.vAxis) };
    const a2: Vec2 = { x: dotVec3(ax3, basis.uAxis), y: dotVec3(ax3, basis.vAxis) };
    const rel = {
      x: center.x - basis.origin.x,
      y: center.y - basis.origin.y,
      z: center.z - basis.origin.z,
    };
    const u0 = dotVec3(rel, basis.uAxis);
    const v0 = dotVec3(rel, basis.vAxis);
    const t0 = u0 * t2.x + v0 * t2.y;
    let minA = Infinity;
    let maxA = -Infinity;
    for (const vp of basis.verts2D) {
      const a = vp.x * a2.x + vp.y * a2.y;
      if (a < minA) minA = a;
      if (a > maxA) maxA = a;
    }
    minA -= 2;
    maxA += 2;
    const pt = (tt: number, aa: number): Vec2 => ({
      x: t2.x * tt + a2.x * aa,
      y: t2.y * tt + a2.y * aa,
    });
    projectedPolys.push({
      id,
      ring: [
        pt(t0 + tMin, minA),
        pt(t0 + tMax, minA),
        pt(t0 + tMax, maxA),
        pt(t0 + tMin, maxA),
      ],
    });
  };

  // 1. Circular Cutouts
  for (const c of state.cutouts) {
    const frame = getPaperCutoutProjectionFrame(state, c);
    const { accepts, denom, isGrazingVertical } = checkFaceAcceptsProjection(frame, c.radius);
    if (!accepts) continue;

    const offsets = expandCutoutArrayOffsets(c.arrayRepeat, c.radius * 2 + 6, c.radius * 2 + 6);
    const isPerpendicularHit = Math.abs(denom) >= 0.992;
    const isFoldEdgeAligned =
      Boolean(c.foldEdgeId) && Math.abs(dotVec3(frame.uAxis, basis.normal)) < 0.22;

    for (let instIdx = 0; instIdx < offsets.length; instIdx++) {
      const off = offsets[instIdx];
      const vScale = isFoldEdgeAligned ? Math.abs(denom) : 1;
      const instCenter: Vec3 = {
        x: frame.center.x + frame.uAxis.x * off.du + frame.vAxis.x * (off.dv * vScale),
        y: frame.center.y + frame.uAxis.y * off.du + frame.vAxis.y * (off.dv * vScale),
        z: frame.center.z + frame.uAxis.z * off.du + frame.vAxis.z * (off.dv * vScale),
      };
      const instId = offsets.length > 1 ? `${c.id}_${instIdx}` : c.id;

      if (isGrazingVertical) {
        const dPlane = dotVec3(
          {
            x: instCenter.x - basis.origin.x,
            y: instCenter.y - basis.origin.y,
            z: instCenter.z - basis.origin.z,
          },
          basis.normal
        );
        if (Math.abs(dPlane) < c.radius - 0.05) {
          const chordHalf = Math.sqrt(Math.max(0.01, c.radius * c.radius - dPlane * dPlane));
          pushVerticalThroughStrip(instId, frame.normal, instCenter, -chordHalf, chordHalf);
        }
      } else if (isPerpendicularHit || isFoldEdgeAligned) {
        const lp = projectRayToLocal(instCenter, frame.normal);
        if (lp) {
          exactLocalCircles.push({ cx: lp.x, cy: lp.y, r: c.radius, id: instId });
        }
      } else {
        const segs = 40;
        const ring: Vec2[] = [];
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const ox = Math.cos(ang) * c.radius;
          const oy = Math.sin(ang) * c.radius;
          const wp: Vec3 = {
            x: instCenter.x + frame.uAxis.x * ox + frame.vAxis.x * oy,
            y: instCenter.y + frame.uAxis.y * ox + frame.vAxis.y * oy,
            z: instCenter.z + frame.uAxis.z * ox + frame.vAxis.z * oy,
          };
          const lp = projectRayToLocal(wp, frame.normal);
          if (lp) ring.push(lp);
        }
        if (ring.length >= 3) {
          projectedPolys.push({ id: instId, ring });
        }
      }
    }
  }

  // 2. Parametric Rectangular Cutouts
  for (const rc of rectCutouts) {
    const frame = getPaperCutoutProjectionFrame(state, rc);
    const halfSpan = Math.max(rc.width, rc.depth) * 0.5;
    const { accepts, isGrazingVertical } = checkFaceAcceptsProjection(frame, halfSpan);
    if (!accepts) continue;

    const baseLoop = buildRoundedRectLoop2D(rc.width, rc.depth, rc.cornerRadius, 5);
    const offsets = expandCutoutArrayOffsets(rc.arrayRepeat, rc.width + 6, rc.depth + 6);

    for (let instIdx = 0; instIdx < offsets.length; instIdx++) {
      const off = offsets[instIdx];
      const instCenter: Vec3 = {
        x: frame.center.x + frame.uAxis.x * off.du + frame.vAxis.x * off.dv,
        y: frame.center.y + frame.uAxis.y * off.du + frame.vAxis.y * off.dv,
        z: frame.center.z + frame.uAxis.z * off.du + frame.vAxis.z * off.dv,
      };
      const instId = offsets.length > 1 ? `${rc.id}_${instIdx}` : rc.id;
      if (isGrazingVertical) {
        const t3 = normalizeVec3(crossVec3(frame.normal, basis.normal));
        let tMin = Infinity;
        let tMax = -Infinity;
        for (let i = 0; i < baseLoop.length; i++) {
          const a2 = baseLoop[i];
          const b2 = baseLoop[(i + 1) % baseLoop.length];
          const wa: Vec3 = {
            x: instCenter.x + frame.uAxis.x * a2.x + frame.vAxis.x * a2.y,
            y: instCenter.y + frame.uAxis.y * a2.x + frame.vAxis.y * a2.y,
            z: instCenter.z + frame.uAxis.z * a2.x + frame.vAxis.z * a2.y,
          };
          const wb: Vec3 = {
            x: instCenter.x + frame.uAxis.x * b2.x + frame.vAxis.x * b2.y,
            y: instCenter.y + frame.uAxis.y * b2.x + frame.vAxis.y * b2.y,
            z: instCenter.z + frame.uAxis.z * b2.x + frame.vAxis.z * b2.y,
          };
          const da = dotVec3({ x: wa.x - basis.origin.x, y: wa.y - basis.origin.y, z: wa.z - basis.origin.z }, basis.normal);
          const db = dotVec3({ x: wb.x - basis.origin.x, y: wb.y - basis.origin.y, z: wb.z - basis.origin.z }, basis.normal);
          if ((da <= 0 && db >= 0) || (da >= 0 && db <= 0)) {
            const f = Math.abs(da - db) > 1e-6 ? da / (da - db) : 0.5;
            const hx = wa.x + (wb.x - wa.x) * f - instCenter.x;
            const hy = wa.y + (wb.y - wa.y) * f - instCenter.y;
            const hz = wa.z + (wb.z - wa.z) * f - instCenter.z;
            const tVal = hx * t3.x + hy * t3.y + hz * t3.z;
            if (tVal < tMin) tMin = tVal;
            if (tVal > tMax) tMax = tVal;
          }
        }
        if (Number.isFinite(tMin) && Number.isFinite(tMax) && tMax - tMin > 0.05) {
          pushVerticalThroughStrip(instId, frame.normal, instCenter, tMin, tMax);
        }
        continue;
      }
      const ring: Vec2[] = [];
      for (const p2 of baseLoop) {
        const wp: Vec3 = {
          x: instCenter.x + frame.uAxis.x * p2.x + frame.vAxis.x * p2.y,
          y: instCenter.y + frame.uAxis.y * p2.x + frame.vAxis.y * p2.y,
          z: instCenter.z + frame.uAxis.z * p2.x + frame.vAxis.z * p2.y,
        };
        const lp = projectRayToLocal(wp, frame.normal);
        if (lp) ring.push(lp);
      }
      if (ring.length >= 3) {
        projectedPolys.push({
          id: instId,
          ring,
        });
      }
    }
  }

  // 3. Corner Relief Cuts (circular relief punch centered directly on the corner vertex)
  for (const cr of cornerReliefs) {
    const vIdx = face.vertexIds.indexOf(cr.vertexId);
    if (vIdx < 0) continue;
    const vp = basis.verts2D[vIdx];
    if (!vp) continue;
    projectedPolys.push({
      id: cr.id,
      ring: makeCircleRing2D(vp.x, vp.y, cr.radius, 32),
    });
  }

  // 3b. Edge Caliper Slots (collinear along assigned edge by depthMm, exact width = target body caliper)
  if (faceSlots.length > 0 && basis.verts2D.length >= 3) {
    let fCx = 0;
    let fCy = 0;
    for (const p of basis.verts2D) {
      fCx += p.x;
      fCy += p.y;
    }
    fCx /= basis.verts2D.length;
    fCy /= basis.verts2D.length;

    const toLocal2D = (v: CompartmentVertex): Vec2 => {
      const dx = v.x - basis.origin.x;
      const dy = v.y - basis.origin.y;
      const dz = v.z - basis.origin.z;
      return {
        x: dx * basis.uAxis.x + dy * basis.uAxis.y + dz * basis.uAxis.z,
        y: dx * basis.vAxis.x + dy * basis.vAxis.y + dz * basis.vAxis.z,
      };
    };

    for (const slot of faceSlots) {
      const edge = state.edges[slot.edgeId];
      if (!edge) continue;
      const v0 = state.vertices[edge.v0];
      const v1 = state.vertices[edge.v1];
      if (!v0 || !v1) continue;
      const p0 = toLocal2D(v0);
      const p1 = toLocal2D(v1);
      const ex = p1.x - p0.x;
      const ey = p1.y - p0.y;
      const eLen = Math.hypot(ex, ey);
      if (eLen < 0.5) continue;

      const ux = ex / eLen;
      const uy = ey / eLen;
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      let ix = -uy;
      let iy = ux;
      if (ix * (fCx - midX) + iy * (fCy - midY) < 0) {
        ix = -ix;
        iy = -iy;
      }

      const t = Math.max(0.02, Math.min(0.98, slot.tAlongEdge));
      const slotLen = Math.min(Math.max(0.2, slot.depthMm), Math.max(0.2, eLen - 0.2));
      const halfLen = slotLen * 0.5;
      const cAlong =
        eLen > slotLen + 0.4
          ? Math.max(halfLen + 0.2, Math.min(eLen - halfLen - 0.2, t * eLen))
          : eLen * 0.5;
      const cx = p0.x + ux * cAlong;
      const cy = p0.y + uy * cAlong;
      const thicknessMm = resolveSlotThicknessMm(slot, state, paperBodies);
      const outOver = 1.5;

      const ring: Vec2[] = [
        { x: cx - ux * halfLen - ix * outOver, y: cy - uy * halfLen - iy * outOver },
        { x: cx + ux * halfLen - ix * outOver, y: cy + uy * halfLen - iy * outOver },
        { x: cx + ux * halfLen + ix * thicknessMm, y: cy + uy * halfLen + iy * thicknessMm },
        { x: cx - ux * halfLen + ix * thicknessMm, y: cy - uy * halfLen + iy * thicknessMm },
      ];
      projectedPolys.push({ id: slot.id, ring });
    }
  }

  // 4. Imported Mesh Polygon Cutouts (horizontal XZ deck/floor slice or silhouette)
  if (meshCutouts.length > 0 && Math.abs(basis.normal.y) > 0.45) {
    const getAvgY = (f: CompartmentFace) => {
      const vs = f.vertexIds.map((id) => state.vertices[id]).filter(Boolean);
      return vs.length > 0 ? vs.reduce((acc, v) => acc + v.y, 0) / vs.length : state.deckHeight;
    };
    const faceAvgY = getAvgY(face);

    let horizAvgYs: number[] | null = null;
    const getMinPlaneDist = (targetY: number) => {
      if (!horizAvgYs) {
        horizAvgYs = [];
        for (const f of Object.values(state.faces)) {
          const b = f.id === face.id ? basis : computeFaceBasis3D(state, f);
          if (Math.abs(b.normal.y) > 0.45) {
            horizAvgYs.push(f.id === face.id ? faceAvgY : getAvgY(f));
          }
        }
      }
      let best = Infinity;
      for (const y of horizAvgYs) {
        const d = Math.abs(y - targetY);
        if (d < best) best = d;
      }
      return best;
    };

    for (const mc of meshCutouts) {
      if (mc.mode === 'slice' && mc.planeY !== undefined) {
        const distHere = Math.abs(faceAvgY - mc.planeY);
        const minDist = getMinPlaneDist(mc.planeY);
        if (minDist <= 2.0) {
          if (distHere > 2.0) continue;
        } else if (Math.abs(distHere - minDist) > 1.0) {
          continue;
        }
      }
      mc.contours.forEach((loop, idx) => {
        const ring: Vec2[] = [];
        for (const [wx, wz] of loop) {
          const lp = projectRayToLocal({ x: wx, y: state.deckHeight, z: wz }, { x: 0, y: 1, z: 0 });
          if (lp) ring.push(lp);
        }
        if (ring.length >= 3) {
          projectedPolys.push({ id: `${mc.id}_${idx}`, ring });
        }
      });
    }
  }

  // Partition exact circles: keep purely isolated interior circles as true analytic circles
  // (crisp DXF/SVG <circle> export), and route ALL overlapping / straddling cutouts through
  // exact polygon-clipping union + difference so holes NEVER overlap or deform triangles.
  const faceBBox = polygonBBox2D(basis.verts2D);
  const isolatedCircles: Array<{ cx: number; cy: number; r: number; id: string }> = [];
  const booleanPolys: Polygon[] = [];
  const polyBBoxes = projectedPolys.map((p) => polygonBBox2D(p.ring));

  for (let i = 0; i < exactLocalCircles.length; i++) {
    const ci = exactLocalCircles[i];
    const cBox = {
      minX: ci.cx - ci.r,
      maxX: ci.cx + ci.r,
      minY: ci.cy - ci.r,
      maxY: ci.cy + ci.r,
    };
    if (!bboxOverlaps(cBox, faceBBox, 0.05)) continue;

    const strictlyInsideFace =
      pointInPolygon2D({ x: ci.cx, y: ci.cy }, basis.verts2D) &&
      minDistanceToPolygonBoundary({ x: ci.cx, y: ci.cy }, basis.verts2D) >= ci.r + 0.08;

    let overlapsOther = false;
    if (strictlyInsideFace) {
      for (let j = 0; j < exactLocalCircles.length; j++) {
        if (i === j) continue;
        const cj = exactLocalCircles[j];
        if (Math.hypot(ci.cx - cj.cx, ci.cy - cj.cy) <= ci.r + cj.r + 0.08) {
          overlapsOther = true;
          break;
        }
      }
      if (!overlapsOther) {
        for (let k = 0; k < projectedPolys.length; k++) {
          if (bboxOverlaps(cBox, polyBBoxes[k], 0.08) && circleIntersectsPoly2D(ci, projectedPolys[k].ring)) {
            overlapsOther = true;
            break;
          }
        }
      }
    }

    if (strictlyInsideFace && !overlapsOther) {
      isolatedCircles.push(ci);
    } else {
      const cp = ringToClippingPoly(makeCircleRing2D(ci.cx, ci.cy, ci.r, 40));
      if (cp) booleanPolys.push(cp);
    }
  }

  for (let k = 0; k < projectedPolys.length; k++) {
    if (!bboxOverlaps(polyBBoxes[k], faceBBox, 0.05)) continue;
    const pp = ringToClippingPoly(projectedPolys[k].ring);
    if (pp) booleanPolys.push(pp);
  }

  const analyticHoles = isolatedCircles.map((circle) => {
    const segs = 40;
    const ring: Vec2[] = [];
    for (let i = 0; i < segs; i++) {
      const ang = -(i / segs) * Math.PI * 2;
      ring.push({
        x: circle.cx + Math.cos(ang) * circle.r,
        y: circle.cy + Math.sin(ang) * circle.r,
      });
    }
    return { center: { x: circle.cx, y: circle.cy }, r: circle.r, ring, id: circle.id };
  });

  if (booleanPolys.length === 0) {
    return {
      basis,
      clipped: {
        outerLoops: [basis.verts2D],
        holes: analyticHoles,
        polyHoles: [],
      },
    };
  }

  const facePoly = ringToClippingPoly(basis.verts2D);
  if (!facePoly) {
    return {
      basis,
      clipped: {
        outerLoops: [],
        holes: [],
        polyHoles: [],
      },
    };
  }

  try {
    let diffResult: MultiPolygon;
    if (booleanPolys.length === 1) {
      diffResult = polygonClipping.difference(facePoly, booleanPolys[0]);
    } else {
      const mergedCutouts = polygonClipping.union(booleanPolys[0], ...booleanPolys.slice(1));
      diffResult =
        mergedCutouts.length > 0
          ? polygonClipping.difference(facePoly, mergedCutouts)
          : [facePoly];
    }

    const outerLoops: Vec2[][] = [];
    const polyHoles: Array<{ id: string; ring: Vec2[] }> = [];
    let holeCounter = 0;

    for (const polyRings of diffResult) {
      if (polyRings.length === 0) continue;
      const outer = clippingRingToVec2(polyRings[0]);
      if (outer.length < 3 || Math.abs(signedArea2D(outer)) < 0.05) continue;
      outerLoops.push(ensureCCW(outer));

      for (let h = 1; h < polyRings.length; h++) {
        const holePts = clippingRingToVec2(polyRings[h]);
        if (holePts.length < 3 || Math.abs(signedArea2D(holePts)) < 0.05) continue;
        // CW winding for Three.js Shape.holes & consistent unfolder orientation
        const cw = signedArea2D(holePts) > 0 ? [...holePts].reverse() : holePts;
        holeCounter += 1;
        polyHoles.push({ id: `bh_${face.id}_${holeCounter}`, ring: cw });
      }
    }

    // Re-filter analytic holes in case a merged outer loop dropped an island
    const survivingHoles = analyticHoles.filter(
      (h) => getSmallestEnclosingLoopIndex2D(h.center, outerLoops) >= 0
    );

    return {
      basis,
      clipped: {
        outerLoops,
        holes: survivingHoles,
        polyHoles,
      },
    };
  } catch {
    // Fallback to previous non-crashing clipper only if polygon-clipping encounters extreme floating input
    const fallbackPoly = subtractPolygonsFromLoops2D([basis.verts2D], projectedPolys);
    return {
      basis,
      clipped: {
        outerLoops: fallbackPoly.outerLoops,
        holes: analyticHoles,
        polyHoles: fallbackPoly.polyHoles,
      },
    };
  }
}

/* ========================================================================== */
/* Real-Time Topological Unfolder -> GeneratedDieline                         */
/* ========================================================================== */

function signedArea2D(pts: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

function polygonsOverlapSAT(a: Vec2[], b: Vec2[]): boolean {
  const shrink = (poly: Vec2[]) => {
    let cx = 0;
    let cy = 0;
    for (const p of poly) {
      cx += p.x;
      cy += p.y;
    }
    cx /= poly.length;
    cy /= poly.length;
    return poly.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const inset = Math.min(0.6, len * 0.15);
      return { x: p.x - (dx / len) * inset, y: p.y - (dy / len) * inset };
    });
  };

  const pa = shrink(a);
  const pb = shrink(b);

  const testAxes = (poly: Vec2[], other: Vec2[]) => {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const nx = -(p2.y - p1.y);
      const ny = p2.x - p1.x;
      let minA = Infinity;
      let maxA = -Infinity;
      for (const v of poly) {
        const proj = v.x * nx + v.y * ny;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Infinity;
      let maxB = -Infinity;
      for (const v of other) {
        const proj = v.x * nx + v.y * ny;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }
      if (maxA <= minB || maxB <= minA) return false;
    }
    return true;
  };

  return testAxes(pa, pb) && testAxes(pb, pa);
}

/**
 * Finds cycle-closing fold edges in exact BFS spanning order.
 */
export function findUncutLoopEdgeIds(state: CompartmentMeshState): string[] {
  const faces = Object.values(state.faces);
  const edges = Object.values(state.edges);
  const foldNeighbors = new Map<
    string,
    Array<{ neighborId: string; edge: CompartmentEdge }>
  >();
  for (const f of faces) foldNeighbors.set(f.id, []);

  for (const edge of edges) {
    if (edge.isCut || edge.faceIds.length < 2) continue;
    const [fA, fB] = edge.faceIds;
    foldNeighbors.get(fA)?.push({ neighborId: fB, edge });
    foldNeighbors.get(fB)?.push({ neighborId: fA, edge });
  }

  const orderedFaces = [...faces].sort((a, b) => {
    if (a.isRootDeck && !b.isRootDeck) return -1;
    if (!a.isRootDeck && b.isRootDeck) return 1;
    return b.vertexIds.length - a.vertexIds.length;
  });

  const visited = new Set<string>();
  const spanned = new Set<string>();
  const parentInfo = new Map<string, { parentId: string | null; isCoplanarEdge: boolean; depth: number }>();
  const uncutLoopEdgeIds: string[] = [];

  const isTreeCycleStrictlyCoplanar = (aId: string, bId: string, closingEdge: CompartmentEdge): boolean => {
    if (!isEdgeCoplanar(state, closingEdge)) return false;
    let u = aId;
    let v = bId;
    let dU = parentInfo.get(u)?.depth ?? 0;
    let dV = parentInfo.get(v)?.depth ?? 0;
    while (dU > dV) {
      const info = parentInfo.get(u);
      if (!info || !info.parentId || !info.isCoplanarEdge) return false;
      u = info.parentId;
      dU = info.depth;
    }
    while (dV > dU) {
      const info = parentInfo.get(v);
      if (!info || !info.parentId || !info.isCoplanarEdge) return false;
      v = info.parentId;
      dV = info.depth;
    }
    while (u !== v) {
      const infoU = parentInfo.get(u);
      const infoV = parentInfo.get(v);
      if (!infoU || !infoU.parentId || !infoU.isCoplanarEdge) return false;
      if (!infoV || !infoV.parentId || !infoV.isCoplanarEdge) return false;
      u = infoU.parentId;
      v = infoV.parentId;
    }
    return true;
  };

  for (const root of orderedFaces) {
    if (visited.has(root.id)) continue;
    visited.add(root.id);
    parentInfo.set(root.id, { parentId: null, isCoplanarEdge: true, depth: 0 });
    const queue: string[] = [root.id];
    while (queue.length > 0) {
      const currId = queue.shift()!;
      const currDepth = parentInfo.get(currId)?.depth ?? 0;
      for (const { neighborId, edge } of foldNeighbors.get(currId) ?? []) {
        if (visited.has(neighborId)) {
          if (!spanned.has(edge.id) && !uncutLoopEdgeIds.includes(edge.id)) {
            if (!isTreeCycleStrictlyCoplanar(currId, neighborId, edge)) {
              uncutLoopEdgeIds.push(edge.id);
            }
          }
          continue;
        }
        spanned.add(edge.id);
        visited.add(neighborId);
        parentInfo.set(neighborId, {
          parentId: currId,
          isCoplanarEdge: isEdgeCoplanar(state, edge),
          depth: currDepth + 1,
        });
        queue.push(neighborId);
      }
    }
  }
  return uncutLoopEdgeIds;
}

function isSegmentCollinearOnEdge2D(
  s1: Vec2,
  s2: Vec2,
  e1: Vec2,
  e2: Vec2
): { onEdge: boolean; t0: number; t1: number } {
  const ex = e2.x - e1.x;
  const ey = e2.y - e1.y;
  const eLen2 = ex * ex + ey * ey;
  if (eLen2 < 1e-6) return { onEdge: false, t0: 0, t1: 0 };
  const eLen = Math.sqrt(eLen2);

  const d1 = Math.abs((s1.x - e1.x) * ey - (s1.y - e1.y) * ex) / eLen;
  const d2 = Math.abs((s2.x - e1.x) * ey - (s2.y - e1.y) * ex) / eLen;
  if (d1 > 0.15 || d2 > 0.15) return { onEdge: false, t0: 0, t1: 0 };

  const tA = ((s1.x - e1.x) * ex + (s1.y - e1.y) * ey) / eLen2;
  const tB = ((s2.x - e1.x) * ex + (s2.y - e1.y) * ey) / eLen2;
  const tMin = Math.max(0, Math.min(tA, tB));
  const tMax = Math.min(1, Math.max(tA, tB));
  if (tMax - tMin < 1e-4) return { onEdge: false, t0: 0, t1: 0 };
  return { onEdge: true, t0: tMin, t1: tMax };
}

export function unfoldCompartmentToDieline(
  state: CompartmentMeshState,
  params: BoxParams,
  paperBodies?: PaperCompartmentBody[]
): CompartmentUnfoldResult {
  const { innerL, innerW, innerH } = getCavityInteriorBounds(params);
  const baseSeamSpec = computePaperSeamSpec(state, params, Math.PI * 0.5);
  const faces = Object.values(state.faces);
  const edges = Object.values(state.edges);

  const foldNeighbors = new Map<
    string,
    Array<{ neighborId: string; edge: CompartmentEdge }>
  >();
  for (const f of faces) foldNeighbors.set(f.id, []);

  for (const edge of edges) {
    if (edge.isCut || edge.faceIds.length < 2) continue;
    const [fA, fB] = edge.faceIds;
    foldNeighbors.get(fA)?.push({ neighborId: fB, edge });
    foldNeighbors.get(fB)?.push({ neighborId: fA, edge });
  }

  const orderedFaces = [...faces].sort((a, b) => {
    if (a.isRootDeck && !b.isRootDeck) return -1;
    if (!a.isRootDeck && b.isRootDeck) return 1;
    return b.vertexIds.length - a.vertexIds.length;
  });

  const placedFaces = new Map<string, Map<string, Vec2>>();
  const placedPolygons = new Map<string, Vec2[]>();
  const spannedEdgeIds = new Set<string>();
  const seamlessCoplanarEdgeIds = new Set<string>();
  const uncutLoopEdgeIds: string[] = [];

  interface SpannedHingeInfo {
    edgeId: string;
    parentFaceId: string;
    childFaceId: string;
    pParent: Vec2;
    qParent: Vec2;
    pChild: Vec2;
    qChild: Vec2;
    outward2: Vec2;
    hingeGap: number;
    dihedralRad: number;
    isCoplanar: boolean;
    seamSpec: ReturnType<typeof computePaperSeamSpec>;
  }
  const spannedHinges = new Map<string, SpannedHingeInfo>();

  let islandOffsetX = 0;
  let islandCount = 0;

  for (const root of orderedFaces) {
    if (placedFaces.has(root.id)) continue;
    islandCount += 1;

    const rootBasis = computeFaceBasis3D(state, root);
    const rootMap = new Map<string, Vec2>();
    const rootPoly: Vec2[] = [];

    if (Math.abs(rootBasis.normal.y) > 0.7) {
      for (const vid of root.vertexIds) {
        const v = state.vertices[vid];
        if (!v) continue;
        const pt = { x: v.x + islandOffsetX, y: v.z };
        rootMap.set(vid, pt);
        rootPoly.push(pt);
      }
    } else {
      for (let i = 0; i < root.vertexIds.length; i++) {
        const v2 = rootBasis.verts2D[i];
        if (!v2) continue;
        const pt = {
          x: v2.x + islandOffsetX,
          y: v2.y,
        };
        rootMap.set(root.vertexIds[i], pt);
        rootPoly.push(pt);
      }
    }
    if (rootPoly.length < 3) continue;

    placedFaces.set(root.id, rootMap);
    placedPolygons.set(root.id, rootPoly);

    const isBevelFace = (fid: string) => {
      const lbl = state.faces[fid]?.label ?? '';
      return lbl === 'Chamfer Bevel' || lbl === 'Fillet Strip';
    };
    const queue: string[] = [root.id];
    const bevelQueue: string[] = [];
    while (queue.length > 0 || bevelQueue.length > 0) {
      const currId = queue.length > 0 ? queue.shift()! : bevelQueue.shift()!;
      const currFace = state.faces[currId];
      const currMap = placedFaces.get(currId);
      if (!currFace || !currMap) continue;
      const currBasis = computeFaceBasis3D(state, currFace);
      const neighbors = [...(foldNeighbors.get(currId) ?? [])].sort((a, b) => {
        const aBevel = isBevelFace(a.neighborId) ? 1 : 0;
        const bBevel = isBevelFace(b.neighborId) ? 1 : 0;
        return aBevel - bBevel;
      });

      for (const { neighborId, edge } of neighbors) {
        if (placedFaces.has(neighborId)) {
          if (!spannedEdgeIds.has(edge.id) && !seamlessCoplanarEdgeIds.has(edge.id)) {
            const alreadyMap = placedFaces.get(neighborId);
            const nextFaceCheck = state.faces[neighborId];
            const pCurr = currMap.get(edge.v0);
            const qCurr = currMap.get(edge.v1);
            const pAlready = alreadyMap?.get(edge.v0);
            const qAlready = alreadyMap?.get(edge.v1);
            let isCoplanarClosure = false;
            let closedCreaseMatch: {
              outward2: Vec2;
              hingeGap: number;
              dihedralRad: number;
              seamSpec: ReturnType<typeof computePaperSeamSpec>;
            } | null = null;
            if (nextFaceCheck && pCurr && qCurr && pAlready && qAlready) {
              const nextBasisCheck = computeFaceBasis3D(state, nextFaceCheck);
              const nDotCheck = Math.max(
                -1,
                Math.min(1, dotVec3(currBasis.normal, nextBasisCheck.normal))
              );
              const dihedralCheck = Math.acos(nDotCheck);
              const seamCheck = computePaperSeamSpec(state, params, dihedralCheck);
              const gapCheck = seamCheck.effectiveHingeGap;

              const e2c = { x: qCurr.x - pCurr.x, y: qCurr.y - pCurr.y };
              const e2cLen = Math.hypot(e2c.x, e2c.y) || 1;
              const eDir2c = { x: e2c.x / e2cLen, y: e2c.y / e2cLen };
              const mid2c = { x: (pCurr.x + qCurr.x) * 0.5, y: (pCurr.y + qCurr.y) * 0.5 };
              let currCent2c = { x: 0, y: 0 };
              let vCountC = 0;
              for (const vid of currFace.vertexIds) {
                const pt = currMap.get(vid);
                if (!pt) continue;
                currCent2c.x += pt.x;
                currCent2c.y += pt.y;
                vCountC += 1;
              }
              if (vCountC > 0) {
                currCent2c.x /= vCountC;
                currCent2c.y /= vCountC;
              }
              const candAc = { x: -eDir2c.y, y: eDir2c.x };
              const dotPc =
                (currCent2c.x - mid2c.x) * candAc.x + (currCent2c.y - mid2c.y) * candAc.y;
              const outward2c = dotPc > 0 ? { x: -candAc.x, y: -candAc.y } : candAc;

              const pExpect = {
                x: pCurr.x + outward2c.x * gapCheck,
                y: pCurr.y + outward2c.y * gapCheck,
              };
              const qExpect = {
                x: qCurr.x + outward2c.x * gapCheck,
                y: qCurr.y + outward2c.y * gapCheck,
              };
              const alignedDist = Math.max(
                Math.hypot(pExpect.x - pAlready.x, pExpect.y - pAlready.y),
                Math.hypot(qExpect.x - qAlready.x, qExpect.y - qAlready.y)
              );

              if (dihedralCheck <= COPLANAR_ANGLE_RAD && alignedDist < 0.12) {
                isCoplanarClosure = true;
              } else if (alignedDist < 0.25) {
                closedCreaseMatch = {
                  outward2: outward2c,
                  hingeGap: gapCheck,
                  dihedralRad: dihedralCheck,
                  seamSpec: seamCheck,
                };
              }
            }
            if (isCoplanarClosure) {
              seamlessCoplanarEdgeIds.add(edge.id);
            } else if (closedCreaseMatch && pCurr && qCurr && pAlready && qAlready) {
              spannedEdgeIds.add(edge.id);
              spannedHinges.set(edge.id, {
                edgeId: edge.id,
                parentFaceId: currId,
                childFaceId: neighborId,
                pParent: pCurr,
                qParent: qCurr,
                pChild: pAlready,
                qChild: qAlready,
                outward2: closedCreaseMatch.outward2,
                hingeGap: closedCreaseMatch.hingeGap,
                dihedralRad: closedCreaseMatch.dihedralRad,
                isCoplanar: false,
                seamSpec: closedCreaseMatch.seamSpec,
              });
            } else if (!uncutLoopEdgeIds.includes(edge.id)) {
              uncutLoopEdgeIds.push(edge.id);
            }
          }
          continue;
        }

        const nextFace = state.faces[neighborId];
        if (!nextFace || nextFace.vertexIds.length < 3) continue;

        const p2d = currMap.get(edge.v0);
        const q2d = currMap.get(edge.v1);
        if (!p2d || !q2d) continue;

        const vp = state.vertices[edge.v0];
        const vq = state.vertices[edge.v1];
        if (!vp || !vq) continue;
        const edge3 = { x: vq.x - vp.x, y: vq.y - vp.y, z: vq.z - vp.z };
        const edgeLen = Math.hypot(edge3.x, edge3.y, edge3.z);
        if (edgeLen < EPS) continue;
        const eDir3 = { x: edge3.x / edgeLen, y: edge3.y / edgeLen, z: edge3.z / edgeLen };

        const nextBasis = computeFaceBasis3D(state, nextFace);
        const nDot = Math.max(-1, Math.min(1, dotVec3(currBasis.normal, nextBasis.normal)));
        const dihedralRad = Math.acos(nDot);
        const seamSpec = computePaperSeamSpec(state, params, dihedralRad);
        const hingeGap = seamSpec.effectiveHingeGap;

        let nCentroid3 = { x: 0, y: 0, z: 0 };
        let validVerts = 0;
        for (const vid of nextFace.vertexIds) {
          const v = state.vertices[vid];
          if (!v) continue;
          nCentroid3.x += v.x;
          nCentroid3.y += v.y;
          nCentroid3.z += v.z;
          validVerts += 1;
        }
        if (validVerts < 3) continue;
        nCentroid3.x /= validVerts;
        nCentroid3.y /= validVerts;
        nCentroid3.z /= validVerts;

        const mid3 = { x: (vp.x + vq.x) * 0.5, y: (vp.y + vq.y) * 0.5, z: (vp.z + vq.z) * 0.5 };
        const toNext3 = {
          x: nCentroid3.x - mid3.x,
          y: nCentroid3.y - mid3.y,
          z: nCentroid3.z - mid3.z,
        };
        const alongE = toNext3.x * eDir3.x + toNext3.y * eDir3.y + toNext3.z * eDir3.z;
        let perpB3 = {
          x: toNext3.x - alongE * eDir3.x,
          y: toNext3.y - alongE * eDir3.y,
          z: toNext3.z - alongE * eDir3.z,
        };
        const perpBLen = Math.hypot(perpB3.x, perpB3.y, perpB3.z);
        if (perpBLen < EPS) {
          perpB3 = {
            x: nextBasis.normal.y * eDir3.z - nextBasis.normal.z * eDir3.y,
            y: nextBasis.normal.z * eDir3.x - nextBasis.normal.x * eDir3.z,
            z: nextBasis.normal.x * eDir3.y - nextBasis.normal.y * eDir3.x,
          };
        } else {
          perpB3 = {
            x: perpB3.x / perpBLen,
            y: perpB3.y / perpBLen,
            z: perpB3.z / perpBLen,
          };
        }

        const edge2 = { x: q2d.x - p2d.x, y: q2d.y - p2d.y };
        const edge2Len = Math.hypot(edge2.x, edge2.y) || 1;
        const eDir2 = { x: edge2.x / edge2Len, y: edge2.y / edge2Len };
        const mid2 = { x: (p2d.x + q2d.x) * 0.5, y: (p2d.y + q2d.y) * 0.5 };

        let currCent2 = { x: 0, y: 0 };
        let validCurr = 0;
        for (const vid of currFace.vertexIds) {
          const pt = currMap.get(vid);
          if (!pt) continue;
          currCent2.x += pt.x;
          currCent2.y += pt.y;
          validCurr += 1;
        }
        if (validCurr === 0) continue;
        currCent2.x /= validCurr;
        currCent2.y /= validCurr;

        const candA = { x: -eDir2.y, y: eDir2.x };
        const toParent2 = { x: currCent2.x - mid2.x, y: currCent2.y - mid2.y };
        const dotParent = toParent2.x * candA.x + toParent2.y * candA.y;
        const outward2 = dotParent > 0 ? { x: -candA.x, y: -candA.y } : candA;

        // Offset child edge outward by thickness-based V-groove / double-crease seam allowance
        const pChild = {
          x: p2d.x + outward2.x * hingeGap,
          y: p2d.y + outward2.y * hingeGap,
        };
        const qChild = {
          x: q2d.x + outward2.x * hingeGap,
          y: q2d.y + outward2.y * hingeGap,
        };

        const nextMap = new Map<string, Vec2>();
        const nextPoly: Vec2[] = [];

        for (const vid of nextFace.vertexIds) {
          if (vid === edge.v0) {
            nextMap.set(vid, pChild);
            nextPoly.push(pChild);
            continue;
          }
          if (vid === edge.v1) {
            nextMap.set(vid, qChild);
            nextPoly.push(qChild);
            continue;
          }
          const v = state.vertices[vid];
          if (!v) continue;
          const dv = { x: v.x - vp.x, y: v.y - vp.y, z: v.z - vp.z };
          const uProj = dv.x * eDir3.x + dv.y * eDir3.y + dv.z * eDir3.z;
          const vProj = dv.x * perpB3.x + dv.y * perpB3.y + dv.z * perpB3.z;
          const pt = {
            x: pChild.x + uProj * eDir2.x + vProj * outward2.x,
            y: pChild.y + uProj * eDir2.y + vProj * outward2.y,
          };
          nextMap.set(vid, pt);
          nextPoly.push(pt);
        }

        if (nextPoly.length < 3) continue;
        spannedEdgeIds.add(edge.id);
        spannedHinges.set(edge.id, {
          edgeId: edge.id,
          parentFaceId: currId,
          childFaceId: neighborId,
          pParent: p2d,
          qParent: q2d,
          pChild,
          qChild,
          outward2,
          hingeGap,
          dihedralRad,
          isCoplanar: dihedralRad <= COPLANAR_ANGLE_RAD,
          seamSpec,
        });
        placedFaces.set(neighborId, nextMap);
        placedPolygons.set(neighborId, nextPoly);
        if (isBevelFace(neighborId)) bevelQueue.push(neighborId);
        else queue.push(neighborId);
      }
    }

    let maxPlacedX = islandOffsetX;
    for (const poly of placedPolygons.values()) {
      for (const p of poly) {
        if (p.x > maxPlacedX) maxPlacedX = p.x;
      }
    }
    islandOffsetX = maxPlacedX + 24;
  }

  const entities: CadEntity[] = [];
  const unfoldedFacePolygons: CompartmentUnfoldResult['unfoldedFacePolygons'] = [];
  const hingeIntactIntervals = new Map<string, { a: Array<[number, number]>; b: Array<[number, number]> }>();

  let cutLengthMm = 0;
  let creaseLengthMm = 0;
  let totalAreaMm2 = 0;

  const recordHingeInterval = (hingeId: string, faceId: string, t0: number, t1: number) => {
    const info = spannedHinges.get(hingeId);
    if (!info) return;
    let rec = hingeIntactIntervals.get(hingeId);
    if (!rec) {
      rec = { a: [], b: [] };
      hingeIntactIntervals.set(hingeId, rec);
    }
    if (faceId === info.parentFaceId) rec.a.push([t0, t1]);
    else rec.b.push([t0, t1]);
  };

  for (const face of faces) {
    const faceMap = placedFaces.get(face.id);
    const poly = placedPolygons.get(face.id);
    if (!faceMap || !poly || poly.length < 3) continue;

    totalAreaMm2 += Math.abs(signedArea2D(poly));

    const { basis, clipped } = getFaceCutoutsInLocal2D(state, face, paperBodies);
    const hasStraddlingCut =
      clipped.outerLoops.length !== 1 ||
      clipped.outerLoops[0].length !== basis.verts2D.length;

    // Collect this face's spanned fold hinges and seamless coplanar closing seams in unfolded 2D coords
    const faceHinges: Array<{ hinge: SpannedHingeInfo; p1: Vec2; p2: Vec2 }> = [];
    const faceSeamlessCoplanar: Array<{ p1: Vec2; p2: Vec2 }> = [];
    for (let i = 0; i < face.vertexIds.length; i++) {
      const aId = face.vertexIds[i];
      const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
      const edge = state.edges[`e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`];
      if (!edge) continue;
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const hinge = spannedHinges.get(edge.id);
      if (hinge && p1 && p2) {
        faceHinges.push({ hinge, p1, p2 });
      } else if (seamlessCoplanarEdgeIds.has(edge.id) && p1 && p2) {
        faceSeamlessCoplanar.push({ p1, p2 });
      }
    }

    if (!hasStraddlingCut) {
      for (let i = 0; i < face.vertexIds.length; i++) {
        const aId = face.vertexIds[i];
        const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
        const edge = state.edges[`e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`];
        const p1 = poly[i];
        const p2 = poly[(i + 1) % poly.length];
        const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (len < 0.05) continue;

        if (edge && spannedEdgeIds.has(edge.id)) {
          recordHingeInterval(edge.id, face.id, 0, 1);
        } else if (edge && seamlessCoplanarEdgeIds.has(edge.id)) {
          // Seamless coplanar join across flat faces: neither a cut line nor a crease line
        } else {
          entities.push({
            kind: 'line',
            layer: 'CUT',
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
          });
          cutLengthMm += len;
        }
      }
    } else {
      for (const loop of clipped.outerLoops) {
        const mapped = mapLocal2DLoopToUnfolded(loop, basis.verts2D, poly);
        for (let i = 0; i < mapped.length; i++) {
          const p1 = mapped[i];
          const p2 = mapped[(i + 1) % mapped.length];
          const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          if (len < 0.05) continue;

          // If segment lies collinearly on a spanned fold hinge or seamless coplanar seam, skip emitting CUT
          let matchedHinge = false;
          for (const fh of faceHinges) {
            const pA =
              fh.hinge.parentFaceId === face.id ? fh.hinge.pParent : fh.hinge.pChild;
            const qA =
              fh.hinge.parentFaceId === face.id ? fh.hinge.qParent : fh.hinge.qChild;
            const check = isSegmentCollinearOnEdge2D(p1, p2, pA, qA);
            if (check.onEdge) {
              recordHingeInterval(fh.hinge.edgeId, face.id, check.t0, check.t1);
              matchedHinge = true;
              break;
            }
          }
          if (!matchedHinge) {
            for (const sc of faceSeamlessCoplanar) {
              if (isSegmentCollinearOnEdge2D(p1, p2, sc.p1, sc.p2).onEdge) {
                matchedHinge = true;
                break;
              }
            }
          }
          if (!matchedHinge) {
            entities.push({
              kind: 'line',
              layer: 'CUT',
              x1: p1.x,
              y1: p1.y,
              x2: p2.x,
              y2: p2.y,
            });
            cutLengthMm += len;
          }
        }
      }
    }

    const lookupCutoutLabel = (
      holeId: string,
      kind: 'circle' | 'rect',
      localCenter?: Vec2
    ): string => {
      if (kind === 'circle') {
        const hit = state.cutouts.find((c) => holeId === c.id || holeId.startsWith(`${c.id}_`));
        if (hit?.label?.trim()) return hit.label.trim();
        if (localCenter) {
          const p3 = {
            x: basis.origin.x + basis.uAxis.x * localCenter.x + basis.vAxis.x * localCenter.y,
            y: basis.origin.y + basis.uAxis.y * localCenter.x + basis.vAxis.y * localCenter.y,
            z: basis.origin.z + basis.uAxis.z * localCenter.x + basis.vAxis.z * localCenter.y,
          };
          for (const c of state.cutouts) {
            const lbl = c.label?.trim();
            if (!lbl) continue;
            const d = Math.hypot(p3.x - c.cx, p3.z - c.cz);
            if (d <= c.radius + 1.0) return lbl;
          }
        }
        return '';
      }
      const hit = (state.rectCutouts ?? []).find(
        (rc) => holeId === rc.id || holeId.startsWith(`${rc.id}_`)
      );
      if (hit?.label?.trim()) return hit.label.trim();
      if (localCenter) {
        const p3 = {
          x: basis.origin.x + basis.uAxis.x * localCenter.x + basis.vAxis.x * localCenter.y,
          y: basis.origin.y + basis.uAxis.y * localCenter.x + basis.vAxis.y * localCenter.y,
          z: basis.origin.z + basis.uAxis.z * localCenter.x + basis.vAxis.z * localCenter.y,
        };
        for (const rc of state.rectCutouts ?? []) {
          const lbl = rc.label?.trim();
          if (!lbl) continue;
          const cx = rc.center ? rc.center[0] : rc.cx;
          const cz = rc.center ? rc.center[2] : rc.cz;
          if (Math.abs(p3.x - cx) <= rc.width * 0.5 + 1.0 && Math.abs(p3.z - cz) <= rc.depth * 0.5 + 1.0) {
            return lbl;
          }
        }
      }
      return '';
    };

    const unfoldedHolePolys: Array<Array<[number, number]>> = [];
    for (const hole of clipped.holes) {
      const mappedCenter = mapLocal2DPointToUnfolded(hole.center, basis.verts2D, poly);
      entities.push({
        kind: 'circle',
        layer: 'CUT',
        cx: mappedCenter.x,
        cy: mappedCenter.y,
        r: hole.r,
      });
      const lbl = lookupCutoutLabel(hole.id, 'circle', hole.center);
      if (lbl) {
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: mappedCenter.x,
          y: mappedCenter.y + 1.0,
          text: lbl,
          size: Math.max(2.4, Math.min(3.4, hole.r * 0.45)),
          align: 'center',
        });
      }
      cutLengthMm += 2 * Math.PI * hole.r;
      unfoldedHolePolys.push(
        hole.ring.map((pt) => {
          const m = mapLocal2DPointToUnfolded(pt, basis.verts2D, poly);
          return [m.x, m.y];
        })
      );
    }

    for (const pHole of clipped.polyHoles) {
      const mapped = mapLocal2DLoopToUnfolded(pHole.ring, basis.verts2D, poly);
      for (let i = 0; i < mapped.length; i++) {
        const p1 = mapped[i];
        const p2 = mapped[(i + 1) % mapped.length];
        const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (len < 0.05) continue;
        entities.push({
          kind: 'line',
          layer: 'CUT',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
        });
        cutLengthMm += len;
      }
      let lcx = 0;
      let lcy = 0;
      for (const lp of pHole.ring) {
        lcx += lp.x;
        lcy += lp.y;
      }
      const localCentroid =
        pHole.ring.length > 0 ? { x: lcx / pHole.ring.length, y: lcy / pHole.ring.length } : undefined;
      const lbl = lookupCutoutLabel(pHole.id, 'rect', localCentroid);
      if (lbl && mapped.length >= 3) {
        let sx = 0;
        let sy = 0;
        for (const m of mapped) {
          sx += m.x;
          sy += m.y;
        }
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: sx / mapped.length,
          y: sy / mapped.length + 1.0,
          text: lbl,
          size: 3.0,
          align: 'center',
        });
      }
      unfoldedHolePolys.push(mapped.map((m) => [m.x, m.y]));
    }

    unfoldedFacePolygons.push({
      faceId: face.id,
      points: poly.map((p) => [p.x, p.y]),
      holes: unfoldedHolePolys,
    });
  }

  // Emit thickness-calculated fold seams (V_GROOVE or Double-CREASE) & outer bridge cuts for intact hinge intervals
  const intersectIntervalLists = (
    listA: Array<[number, number]>,
    listB: Array<[number, number]>
  ): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (const [a0, a1] of listA) {
      for (const [b0, b1] of listB) {
        const s = Math.max(a0, b0);
        const e = Math.min(a1, b1);
        if (e - s > 1e-3) out.push([s, e]);
      }
    }
    out.sort((x, y) => x[0] - y[0]);
    const merged: Array<[number, number]> = [];
    for (const iv of out) {
      if (merged.length === 0 || iv[0] > merged[merged.length - 1][1] + 1e-3) {
        merged.push([...iv]);
      } else {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
      }
    }
    return merged;
  };

  for (const [edgeId, info] of spannedHinges.entries()) {
    // Coplanar joining seams (dihedral <= COPLANAR_ANGLE_RAD) are flat mesh topology only —
    // never emit crease, V-groove, or cut lines where there is no physical bend.
    if (info.isCoplanar) continue;

    const rec = hingeIntactIntervals.get(edgeId);
    const intervals = rec
      ? intersectIntervalLists(rec.a, rec.b)
      : [[0, 1] as [number, number]];
    const edgeLen = Math.hypot(info.qParent.x - info.pParent.x, info.qParent.y - info.pParent.y);

    for (const [t0, t1] of intervals) {
      const segLen = edgeLen * (t1 - t0);
      if (segLen < 0.1) continue;

      const lerpPt = (a: Vec2, b: Vec2, t: number): Vec2 => ({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
      const sParent = lerpPt(info.pParent, info.qParent, t0);
      const eParent = lerpPt(info.pParent, info.qParent, t1);
      const sChild = lerpPt(info.pChild, info.qChild, t0);
      const eChild = lerpPt(info.pChild, info.qChild, t1);

      if (info.hingeGap > 0.05) {
        // Close the V-groove / double-crease kerf gap cleanly on CUT perimeter at both ends of the interval
        entities.push({
          kind: 'line',
          layer: 'CUT',
          x1: sParent.x,
          y1: sParent.y,
          x2: sChild.x,
          y2: sChild.y,
        });
        entities.push({
          kind: 'line',
          layer: 'CUT',
          x1: eParent.x,
          y1: eParent.y,
          x2: eChild.x,
          y2: eChild.y,
        });
        cutLengthMm += info.hingeGap * 2;

        if (info.seamSpec.method === 'v-groove') {
          const midStart = {
            x: (sParent.x + sChild.x) * 0.5,
            y: (sParent.y + sChild.y) * 0.5,
          };
          const midEnd = {
            x: (eParent.x + eChild.x) * 0.5,
            y: (eParent.y + eChild.y) * 0.5,
          };
          entities.push({
            kind: 'line',
            layer: 'CREASE',
            x1: midStart.x,
            y1: midStart.y,
            x2: midEnd.x,
            y2: midEnd.y,
          });
          entities.push({
            kind: 'line',
            layer: 'V_GROOVE',
            x1: sParent.x,
            y1: sParent.y,
            x2: eParent.x,
            y2: eParent.y,
          });
          entities.push({
            kind: 'line',
            layer: 'V_GROOVE',
            x1: sChild.x,
            y1: sChild.y,
            x2: eChild.x,
            y2: eChild.y,
          });
          creaseLengthMm += segLen * 3;
        } else {
          entities.push({
            kind: 'line',
            layer: 'CREASE',
            x1: sParent.x,
            y1: sParent.y,
            x2: eParent.x,
            y2: eParent.y,
          });
          entities.push({
            kind: 'line',
            layer: 'CREASE',
            x1: sChild.x,
            y1: sChild.y,
            x2: eChild.x,
            y2: eChild.y,
          });
          creaseLengthMm += segLen * 2;
        }
      } else {
        entities.push({
          kind: 'line',
          layer: 'CREASE',
          x1: sParent.x,
          y1: sParent.y,
          x2: eParent.x,
          y2: eParent.y,
        });
        creaseLengthMm += segLen;
      }
    }
  }

  let overlapCount = 0;
  const polyList = Array.from(placedPolygons.values());
  for (let i = 0; i < polyList.length; i++) {
    for (let j = i + 1; j < polyList.length; j++) {
      if (polygonsOverlapSAT(polyList[i], polyList[j])) {
        overlapCount += 1;
      }
    }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of entities) {
    if (e.kind === 'line') {
      minX = Math.min(minX, e.x1, e.x2);
      minY = Math.min(minY, e.y1, e.y2);
      maxX = Math.max(maxX, e.x1, e.x2);
      maxY = Math.max(maxY, e.y1, e.y2);
    } else if (e.kind === 'circle') {
      minX = Math.min(minX, e.cx - e.r);
      minY = Math.min(minY, e.cy - e.r);
      maxX = Math.max(maxX, e.cx + e.r);
      maxY = Math.max(maxY, e.cy + e.r);
    }
  }
  if (!Number.isFinite(minX)) {
    minX = -innerL / 2;
    maxX = innerL / 2;
    minY = -innerW / 2;
    maxY = innerW / 2;
  }

  const flatW = maxX - minX;
  const flatH = maxY - minY;

  const fmt = (mm: number) =>
    params.unit === 'in' ? `${(mm / 25.4).toFixed(2)} in` : `${mm.toFixed(1)} mm`;

  entities.push({
    kind: 'dimension',
    layer: 'DIMENSIONS',
    x1: minX,
    y1: maxY,
    x2: maxX,
    y2: maxY,
    offset: 12,
    label: `FLAT W ${fmt(flatW)}`,
  });
  entities.push({
    kind: 'dimension',
    layer: 'DIMENSIONS',
    x1: maxX,
    y1: minY,
    x2: maxX,
    y2: maxY,
    offset: 12,
    label: `FLAT H ${fmt(flatH)}`,
  });

  const pad = 26;
  const sheetBounds = {
    minX: minX - pad,
    minY: minY - pad,
    maxX: maxX + pad + 18,
    maxY: maxY + pad + 18,
    width: flatW + pad * 2 + 18,
    height: flatH + pad * 2 + 18,
  };

  const rectCount = (state.rectCutouts ?? []).length;
  const seamDesc =
    baseSeamSpec.method === 'v-groove'
      ? `t=${baseSeamSpec.thicknessMm.toFixed(2)}mm · V-Groove ${baseSeamSpec.vGrooveAngleDeg}° (kerf ${baseSeamSpec.vGrooveKerf.toFixed(2)}mm)`
      : `t=${baseSeamSpec.thicknessMm.toFixed(2)}mm · Double-Crease (gap ${baseSeamSpec.doubleCreaseGap.toFixed(2)}mm)`;

  const dieline: GeneratedDieline = {
    entities,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: flatW,
      height: flatH,
    },
    sheetBounds,
    components: [
      {
        id: 'paper-compartment',
        code: 'TR-01',
        name: 'Folded Paperboard Compartment Insert',
        innerDimensions: { l: innerL, w: innerW, h: innerH },
        outerDimensions: { l: innerL, w: innerW, h: state.deckHeight },
        flatBlankWidth: flatW,
        flatBlankHeight: flatH,
        creaseOffset: baseSeamSpec.thicknessMm,
        vGrooveKerf: baseSeamSpec.vGrooveKerf,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: totalAreaMm2 / 1_000_000,
        notes: `${faces.length} faces · ${state.cutouts.length}Ø + ${rectCount}□ cutouts · ${seamDesc} · ${uncutLoopEdgeIds.length} uncut loops`,
      },
    ],
    wrapPlacements: [],
    compensationSummary: {
      method: baseSeamSpec.method,
      boardThickness: baseSeamSpec.thicknessMm,
      vGrooveDepth: baseSeamSpec.vGrooveDepth,
      vGrooveKerf: baseSeamSpec.vGrooveKerf,
      bendAllowance: baseSeamSpec.bendAllowance,
      doubleCreaseGap: baseSeamSpec.doubleCreaseGap,
      hingeGutter: baseSeamSpec.effectiveHingeGap,
      lidInnerOffset: 0,
    },
  };

  return {
    dieline,
    uncutLoopEdgeIds,
    overlapCount,
    islandCount,
    unfoldedFacePolygons,
  };
}

/**
 * Affine maps a point in local face 2D coords (srcVerts) to unfolded sheet 2D coords (dstVerts).
 */
function mapLocal2DPointToUnfolded(pt: Vec2, srcVerts: Vec2[], dstVerts: Vec2[]): Vec2 {
  if (srcVerts.length < 3 || dstVerts.length < 3) return pt;
  const s0 = srcVerts[0];
  const s1 = srcVerts[1];
  const s2 = srcVerts[srcVerts.length - 1];

  const d0 = dstVerts[0];
  const d1 = dstVerts[1];
  const d2 = dstVerts[dstVerts.length - 1];

  const v1x = s1.x - s0.x;
  const v1y = s1.y - s0.y;
  const v2x = s2.x - s0.x;
  const v2y = s2.y - s0.y;
  const det = v1x * v2y - v1y * v2x;
  if (Math.abs(det) < 1e-8) return pt;

  const px = pt.x - s0.x;
  const py = pt.y - s0.y;
  const alpha = (px * v2y - py * v2x) / det;
  const beta = (v1x * py - v1y * px) / det;

  return {
    x: d0.x + alpha * (d1.x - d0.x) + beta * (d2.x - d0.x),
    y: d0.y + alpha * (d1.y - d0.y) + beta * (d2.y - d0.y),
  };
}

function mapLocal2DLoopToUnfolded(loop: Vec2[], srcVerts: Vec2[], dstVerts: Vec2[]): Vec2[] {
  return loop.map((p) => mapLocal2DPointToUnfolded(p, srcVerts, dstVerts));
}

/* ========================================================================== */
/* Real-Time Manifold Symmetrize Tool (Pre-Clipped + Welded Mirror Merge)     */
/* ========================================================================== */

export type SymmetrizeDirection = '+x-to--x' | '-x-to-+x' | '+z-to--z' | '-z-to-+z';

/**
 * Symmetrizes the paper compartment mesh across `X = axisCoord` or `Z = axisCoord`:
 * 1. Clips every face & edge against the kept half-space cleanly at the mirror plane.
 * 2. Welds all mirror-axis vertices directly (zero double vertices, zero separated edges).
 * 3. Reflects the kept geometry & cutouts onto the target half with reversed winding (+outward normals).
 * 4. Merges coplanar mirror-twin seams along the mirror axis & collapses redundant collinear vertices.
 */
export function symmetrizeCompartmentMesh(
  prev: CompartmentMeshState,
  direction: SymmetrizeDirection,
  axisCoord = 0
): CompartmentMeshState {
  const axis: 'x' | 'z' = direction.includes('x') ? 'x' : 'z';
  const keepSign = direction.startsWith('+') ? 1 : -1;
  const eps = 0.04;

  const base = cloneCompartmentState(prev);
  const origOverrideCut = new Map<string, boolean>();
  for (const e of Object.values(base.edges)) {
    origOverrideCut.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  let workingId = base.nextId + 1;
  const allocSymId = (prefix: string) => `${prefix}${workingId++}`;

  const getAxisVal = (v: CompartmentVertex) => (axis === 'x' ? v.x : v.z);
  const signedDist = (v: CompartmentVertex) => (getAxisVal(v) - axisCoord) * keepSign;

  const newVertices: Record<string, CompartmentVertex> = {};
  const planeVertBySpatialKey = new Map<string, string>();
  const keptVertReuse = new Map<string, string>();
  const edgeSplitMap = new Map<string, string>();

  const makeSpatialKey = (x: number, y: number, z: number) =>
    `${Math.round(x * 50)}_${Math.round(y * 50)}_${Math.round(z * 50)}`;

  const ensureOnPlaneVertex = (x: number, y: number, z: number): string => {
    const cx = axis === 'x' ? axisCoord : Number(x.toFixed(3));
    const cy = Number(y.toFixed(3));
    const cz = axis === 'z' ? axisCoord : Number(z.toFixed(3));
    const sKey = makeSpatialKey(cx, cy, cz);
    const existing = planeVertBySpatialKey.get(sKey);
    if (existing) return existing;
    const vid = allocSymId('v');
    newVertices[vid] = { id: vid, x: cx, y: cy, z: cz };
    planeVertBySpatialKey.set(sKey, vid);
    return vid;
  };

  const ensureKeptVertex = (origId: string): string => {
    const existing = keptVertReuse.get(origId);
    if (existing) return existing;
    const ov = base.vertices[origId];
    if (Math.abs(getAxisVal(ov) - axisCoord) <= eps) {
      const vid = ensureOnPlaneVertex(ov.x, ov.y, ov.z);
      keptVertReuse.set(origId, vid);
      return vid;
    }
    const vid = allocSymId('v');
    newVertices[vid] = {
      id: vid,
      x: Number(ov.x.toFixed(3)),
      y: Number(ov.y.toFixed(3)),
      z: Number(ov.z.toFixed(3)),
    };
    keptVertReuse.set(origId, vid);
    return vid;
  };

  const getOrSplitEdgeVertex = (aId: string, bId: string): string => {
    const key = edgeVertexKey(aId, bId);
    const existing = edgeSplitMap.get(key);
    if (existing) return existing;
    const va = base.vertices[aId];
    const vb = base.vertices[bId];
    const da = getAxisVal(va) - axisCoord;
    const db = getAxisVal(vb) - axisCoord;
    const denom = db - da;
    const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, -da / denom)) : 0.5;
    const ix = va.x + (vb.x - va.x) * t;
    const iy = va.y + (vb.y - va.y) * t;
    const iz = va.z + (vb.z - va.z) * t;
    const vid = ensureOnPlaneVertex(ix, iy, iz);
    edgeSplitMap.set(key, vid);
    return vid;
  };

  interface ClippedFaceRec {
    label?: string;
    isRootDeck?: boolean;
    vids: string[];
    edgeCutFlags: Map<string, boolean>;
  }
  const keptFaces: ClippedFaceRec[] = [];

  for (const face of Object.values(base.faces)) {
    const vids = face.vertexIds.filter((id) => Boolean(base.vertices[id]));
    if (vids.length < 3) continue;

    const clipped: string[] = [];
    const faceEdgeCuts = new Map<string, boolean>();

    const pushVert = (vid: string) => {
      if (clipped.length === 0 || clipped[clipped.length - 1] !== vid) {
        clipped.push(vid);
      }
    };

    for (let i = 0; i < vids.length; i++) {
      const aId = vids[i];
      const bId = vids[(i + 1) % vids.length];
      const va = base.vertices[aId];
      const vb = base.vertices[bId];
      const sdA = signedDist(va);
      const sdB = signedDist(vb);
      const origWasCut = origOverrideCut.get(edgeVertexKey(aId, bId));

      const aIn = sdA >= -eps;
      const bIn = sdB >= -eps;
      const aOn = Math.abs(sdA) <= eps;
      const bOn = Math.abs(sdB) <= eps;

      if (aIn) {
        const ka = ensureKeptVertex(aId);
        pushVert(ka);
        if (bIn) {
          const kb = ensureKeptVertex(bId);
          if (ka !== kb && origWasCut !== undefined) {
            faceEdgeCuts.set(edgeVertexKey(ka, kb), origWasCut);
          }
        } else {
          const sv = getOrSplitEdgeVertex(aId, bId);
          pushVert(sv);
          if (ka !== sv && origWasCut !== undefined) {
            faceEdgeCuts.set(edgeVertexKey(ka, sv), origWasCut);
          }
        }
      } else if (bIn && !bOn) {
        const sv = getOrSplitEdgeVertex(aId, bId);
        const kb = ensureKeptVertex(bId);
        pushVert(sv);
        if (sv !== kb && origWasCut !== undefined) {
          faceEdgeCuts.set(edgeVertexKey(sv, kb), origWasCut);
        }
      }
      if (aOn && bOn) {
        const ka = ensureKeptVertex(aId);
        const kb = ensureKeptVertex(bId);
        if (ka !== kb) faceEdgeCuts.set(edgeVertexKey(ka, kb), false);
      }
    }

    if (clipped.length > 1 && clipped[0] === clipped[clipped.length - 1]) {
      clipped.pop();
    }
    if (clipped.length < 3) continue;

    // Verify non-zero polygon area
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 0; i < clipped.length; i++) {
      const a = newVertices[clipped[i]];
      const b = newVertices[clipped[(i + 1) % clipped.length]];
      nx += (a.y - b.y) * (a.z + b.z);
      ny += (a.z - b.z) * (a.x + b.x);
      nz += (a.x - b.x) * (a.y + b.y);
    }
    if (Math.hypot(nx, ny, nz) < 0.05) continue;

    keptFaces.push({
      label: face.label,
      isRootDeck: face.isRootDeck,
      vids: clipped,
      edgeCutFlags: faceEdgeCuts,
    });
  }

  // Fallback if entire mesh was on the discarded side
  if (keptFaces.length === 0) return prev;

  // Build mirrored vertices (vertices on mirror plane weld 1:1 to themselves!)
  const mirrorVertMap = new Map<string, string>();
  const isOnPlaneVert = (vid: string) => {
    const v = newVertices[vid];
    return Boolean(v && Math.abs(getAxisVal(v) - axisCoord) <= eps);
  };

  for (const vid of Object.keys(newVertices)) {
    const v = newVertices[vid];
    if (isOnPlaneVert(vid)) {
      mirrorVertMap.set(vid, vid);
    } else {
      const mx = axis === 'x' ? Number((2 * axisCoord - v.x).toFixed(3)) : v.x;
      const my = v.y;
      const mz = axis === 'z' ? Number((2 * axisCoord - v.z).toFixed(3)) : v.z;
      const mId = allocSymId('v');
      newVertices[mId] = { id: mId, x: mx, y: my, z: mz };
      mirrorVertMap.set(vid, mId);
    }
  }

  const finalFaces: Record<string, CompartmentFace> = {};
  const overrideCutMap = new Map<string, boolean>();
  const mirrorPairEdgeKeys = new Set<string>();

  let faceSeq = 1;
  for (const kf of keptFaces) {
    const fKeepId = `f${faceSeq++}`;
    finalFaces[fKeepId] = {
      id: fKeepId,
      vertexIds: [...kf.vids],
      isRootDeck: kf.isRootDeck,
      label: kf.label,
    };

    const allOnMirrorPlane = kf.vids.every(isOnPlaneVert);
    if (allOnMirrorPlane) {
      for (let i = 0; i < kf.vids.length; i++) {
        const a = kf.vids[i];
        const b = kf.vids[(i + 1) % kf.vids.length];
        const kOrig = edgeVertexKey(a, b);
        const flag = kf.edgeCutFlags.get(kOrig);
        if (flag !== undefined) overrideCutMap.set(kOrig, flag);
      }
      continue;
    }

    const mVids = kf.vids.map((id) => mirrorVertMap.get(id)!).reverse();
    const fMirId = `f${faceSeq++}`;
    finalFaces[fMirId] = {
      id: fMirId,
      vertexIds: mVids,
      isRootDeck: false,
      label: kf.label,
    };

    for (let i = 0; i < kf.vids.length; i++) {
      const a = kf.vids[i];
      const b = kf.vids[(i + 1) % kf.vids.length];
      const ma = mirrorVertMap.get(a)!;
      const mb = mirrorVertMap.get(b)!;
      const kOrig = edgeVertexKey(a, b);
      const kMir = edgeVertexKey(ma, mb);

      if (isOnPlaneVert(a) && isOnPlaneVert(b)) {
        // Shared seam directly along mirror axis -> welded crease (candidates for coplanar merge below)
        overrideCutMap.set(kOrig, false);
        mirrorPairEdgeKeys.add(kOrig);
      } else {
        const flag = kf.edgeCutFlags.get(kOrig);
        if (flag !== undefined) {
          overrideCutMap.set(kOrig, flag);
          overrideCutMap.set(kMir, flag);
        }
      }
    }
  }

  // Build preliminary edges so mirrored cutouts can resolve their corresponding foldEdgeId
  let nextState = rebuildCompartmentEdges(
    {
      ...base,
      vertices: newVertices,
      faces: finalFaces,
      edges: {},
      cutouts: [],
      rectCutouts: [],
      nextId: Math.max(workingId + 10, faceSeq + 10),
    },
    overrideCutMap
  );

  const findNearestFoldEdgeId = (pt: [number, number, number]): string | undefined => {
    let bestId: string | undefined;
    let bestDist = 0.6;
    for (const e of Object.values(nextState.edges)) {
      if (e.isCut || e.faceIds.length !== 2) continue;
      const va = nextState.vertices[e.v0];
      const vb = nextState.vertices[e.v1];
      if (!va || !vb) continue;
      const vx = vb.x - va.x;
      const vy = vb.y - va.y;
      const vz = vb.z - va.z;
      const l2 = vx * vx + vy * vy + vz * vz;
      if (l2 < 1e-6) continue;
      const t = Math.max(
        0,
        Math.min(1, ((pt[0] - va.x) * vx + (pt[1] - va.y) * vy + (pt[2] - va.z) * vz) / l2)
      );
      const d = Math.hypot(
        pt[0] - (va.x + t * vx),
        pt[1] - (va.y + t * vy),
        pt[2] - (va.z + t * vz)
      );
      if (d < bestDist) {
        bestDist = d;
        bestId = e.id;
      }
    }
    return bestId;
  };

  // Mirror circular & rectangular cutouts cleanly across the axis (snapping on-axis cutouts once)
  const reflectVec = (v: [number, number, number]): [number, number, number] => [
    axis === 'x' ? Number((-v[0]).toFixed(4)) : v[0],
    v[1],
    axis === 'z' ? Number((-v[2]).toFixed(4)) : v[2],
  ];

  const symCutouts: CircleCutout[] = [];
  for (const c of base.cutouts) {
    const cx = c.center ? c.center[0] : c.cx;
    const cz = c.center ? c.center[2] : c.cz;
    const coord = axis === 'x' ? cx : cz;
    const sd = (coord - axisCoord) * keepSign;
    if (sd < -0.25) continue;

    if (Math.abs(coord - axisCoord) <= 0.25) {
      const snappedPt: [number, number, number] | undefined = c.center
        ? [axis === 'x' ? axisCoord : c.center[0], c.center[1], axis === 'z' ? axisCoord : c.center[2]]
        : undefined;
      symCutouts.push({
        ...c,
        cx: axis === 'x' ? axisCoord : c.cx,
        cz: axis === 'z' ? axisCoord : c.cz,
        center: snappedPt,
        foldEdgeId: c.foldEdgeId && snappedPt ? findNearestFoldEdgeId(snappedPt) : undefined,
      });
    } else {
      const keptClone = clonePaperCutoutProjection(c);
      if (keptClone.foldEdgeId && keptClone.center) {
        keptClone.foldEdgeId = findNearestFoldEdgeId(keptClone.center);
      }
      symCutouts.push(keptClone);
      const mcx = axis === 'x' ? Number((2 * axisCoord - cx).toFixed(2)) : cx;
      const mcz = axis === 'z' ? Number((2 * axisCoord - cz).toFixed(2)) : cz;
      const mirPt: [number, number, number] | undefined = c.center ? [mcx, c.center[1], mcz] : undefined;
      symCutouts.push({
        ...clonePaperCutoutProjection(c),
        id: allocSymId('c'),
        cx: mcx,
        cz: mcz,
        center: mirPt,
        normal: c.normal ? reflectVec(c.normal) : undefined,
        uAxis: c.uAxis ? reflectVec(c.uAxis) : undefined,
        vAxis: c.vAxis ? reflectVec(c.vAxis) : undefined,
        foldEdgeId: c.foldEdgeId && mirPt ? findNearestFoldEdgeId(mirPt) : undefined,
      });
    }
  }

  const symRectCutouts: PaperRectCutout[] = [];
  for (const rc of base.rectCutouts ?? []) {
    const cx = rc.center ? rc.center[0] : rc.cx;
    const cz = rc.center ? rc.center[2] : rc.cz;
    const coord = axis === 'x' ? cx : cz;
    const sd = (coord - axisCoord) * keepSign;
    if (sd < -0.25) continue;

    if (Math.abs(coord - axisCoord) <= 0.25) {
      const snappedPt: [number, number, number] | undefined = rc.center
        ? [axis === 'x' ? axisCoord : rc.center[0], rc.center[1], axis === 'z' ? axisCoord : rc.center[2]]
        : undefined;
      symRectCutouts.push({
        ...rc,
        cx: axis === 'x' ? axisCoord : rc.cx,
        cz: axis === 'z' ? axisCoord : rc.cz,
        center: snappedPt,
        foldEdgeId: rc.foldEdgeId && snappedPt ? findNearestFoldEdgeId(snappedPt) : undefined,
      });
    } else {
      const keptClone = clonePaperCutoutProjection(rc);
      if (keptClone.foldEdgeId && keptClone.center) {
        keptClone.foldEdgeId = findNearestFoldEdgeId(keptClone.center);
      }
      symRectCutouts.push(keptClone);
      const mcx = axis === 'x' ? Number((2 * axisCoord - cx).toFixed(2)) : cx;
      const mcz = axis === 'z' ? Number((2 * axisCoord - cz).toFixed(2)) : cz;
      const mirPt: [number, number, number] | undefined = rc.center ? [mcx, rc.center[1], mcz] : undefined;
      symRectCutouts.push({
        ...clonePaperCutoutProjection(rc),
        id: allocSymId('rc'),
        cx: mcx,
        cz: mcz,
        center: mirPt,
        normal: rc.normal ? reflectVec(rc.normal) : undefined,
        uAxis: rc.uAxis ? reflectVec(rc.uAxis) : undefined,
        vAxis: rc.vAxis ? reflectVec(rc.vAxis) : undefined,
        foldEdgeId: rc.foldEdgeId && mirPt ? findNearestFoldEdgeId(mirPt) : undefined,
      });
    }
  }

  nextState = {
    ...nextState,
    cutouts: symCutouts,
    rectCutouts: symRectCutouts,
  };

  // Mirror edge slots cleanly onto kept & reflected halves
  const symSlots: PaperEdgeSlot[] = [];
  for (const slot of base.slots ?? []) {
    const oe = base.edges[slot.edgeId];
    if (!oe) continue;
    const ov0 = base.vertices[oe.v0];
    const ov1 = base.vertices[oe.v1];
    if (!ov0 || !ov1) continue;
    const origT = Math.max(0.02, Math.min(0.98, slot.tAlongEdge));
    const wx = ov0.x + (ov1.x - ov0.x) * origT;
    const wy = ov0.y + (ov1.y - ov0.y) * origT;
    const wz = ov0.z + (ov1.z - ov0.z) * origT;
    const coord = axis === 'x' ? wx : wz;
    if ((coord - axisCoord) * keepSign < -0.1) continue;

    const findEdgeMatchingPoint = (pt: Vec3): CompartmentEdge | undefined => {
      let best: CompartmentEdge | undefined;
      let bestDist = 0.6;
      for (const e of Object.values(nextState.edges)) {
        const va = nextState.vertices[e.v0];
        const vb = nextState.vertices[e.v1];
        if (!va || !vb) continue;
        const vx = vb.x - va.x;
        const vy = vb.y - va.y;
        const vz = vb.z - va.z;
        const l2 = vx * vx + vy * vy + vz * vz;
        if (l2 < 1e-6) continue;
        const t = Math.max(
          0,
          Math.min(1, ((pt.x - va.x) * vx + (pt.y - va.y) * vy + (pt.z - va.z) * vz) / l2)
        );
        const d = Math.hypot(
          pt.x - (va.x + t * vx),
          pt.y - (va.y + t * vy),
          pt.z - (va.z + t * vz)
        );
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      return best;
    };

    const computeEdgeT = (e: CompartmentEdge, pt: Vec3): number => {
      const va = nextState.vertices[e.v0];
      const vb = nextState.vertices[e.v1];
      if (!va || !vb) return 0.5;
      const vx = vb.x - va.x;
      const vy = vb.y - va.y;
      const vz = vb.z - va.z;
      const l2 = vx * vx + vy * vy + vz * vz;
      if (l2 < 1e-6) return 0.5;
      return Math.max(
        0.02,
        Math.min(0.98, ((pt.x - va.x) * vx + (pt.y - va.y) * vy + (pt.z - va.z) * vz) / l2)
      );
    };

    const keptEdge = findEdgeMatchingPoint({ x: wx, y: wy, z: wz });
    if (keptEdge && keptEdge.faceIds.length > 0) {
      symSlots.push({
        ...slot,
        edgeId: keptEdge.id,
        faceId: keptEdge.faceIds[0],
        tAlongEdge: Number(computeEdgeT(keptEdge, { x: wx, y: wy, z: wz }).toFixed(4)),
      });
    }
    if (Math.abs(coord - axisCoord) > 0.25) {
      const mirPt: Vec3 = {
        x: axis === 'x' ? 2 * axisCoord - wx : wx,
        y: wy,
        z: axis === 'z' ? 2 * axisCoord - wz : wz,
      };
      const mirEdge = findEdgeMatchingPoint(mirPt);
      if (mirEdge && mirEdge.faceIds.length > 0) {
        symSlots.push({
          ...slot,
          id: allocSymId('sl'),
          edgeId: mirEdge.id,
          faceId: mirEdge.faceIds[0],
          tAlongEdge: Number(computeEdgeT(mirEdge, mirPt).toFixed(4)),
        });
      }
    }
  }
  nextState.slots = symSlots;

  // Merge strictly coplanar mirror-twin seams along the mirror axis so flat surfaces remain seamless
  const coplanarMergeEdges: string[] = [];
  for (const e of Object.values(nextState.edges)) {
    if (e.faceIds.length !== 2) continue;
    if (!mirrorPairEdgeKeys.has(edgeVertexKey(e.v0, e.v1))) continue;
    const fA = nextState.faces[e.faceIds[0]];
    const fB = nextState.faces[e.faceIds[1]];
    if (!fA || !fB) continue;
    const bA = computeFaceBasis3D(nextState, fA);
    const bB = computeFaceBasis3D(nextState, fB);
    if (dotVec3(bA.normal, bB.normal) > 0.995) {
      coplanarMergeEdges.push(e.id);
    }
  }

  if (coplanarMergeEdges.length > 0) {
    nextState = deleteEdgesBatch(nextState, coplanarMergeEdges);
  }

  nextState.deckHeight = getActualDeckY(nextState);
  return nextState;
}

/**
 * Merges multiple compartment bodies' unfolded dielines onto a single clean,
 * non-overlapping separated CAD sheet while keeping each body's geometry 1:1.
 */
export function mergeSeparatedCompartmentDielines(
  entries: Array<{ body: PaperCompartmentBody; unfold: CompartmentUnfoldResult }>,
  params: BoxParams
): GeneratedDieline {
  if (entries.length === 0) {
    return unfoldCompartmentToDieline(createInitialCompartmentMesh(params), params).dieline;
  }
  if (entries.length === 1) {
    const only = entries[0];
    const single = only.unfold.dieline;
    return {
      ...single,
      components: single.components.map((c) => ({
        ...c,
        id: only.body.id,
        code: 'COMP-01',
        name: only.body.name,
      })),
    };
  }

  const gapX = 34;
  const gapY = 44;
  const cols = entries.length <= 2 ? entries.length : Math.min(3, Math.ceil(Math.sqrt(entries.length)));

  const entities: CadEntity[] = [];
  const components: GeneratedDieline['components'] = [];

  let cursorX = 0;
  let cursorY = 0;
  let rowMaxH = 0;
  let colIdx = 0;

  let masterMinX = Infinity;
  let masterMinY = Infinity;
  let masterMaxX = -Infinity;
  let masterMaxY = -Infinity;

  entries.forEach(({ body, unfold }, idx) => {
    const dl = unfold.dieline;
    const b = dl.bounds;
    const w = Math.max(10, b.width);
    const h = Math.max(10, b.height);

    if (colIdx >= cols) {
      cursorX = 0;
      cursorY += rowMaxH + gapY;
      rowMaxH = 0;
      colIdx = 0;
    }

    const dx = cursorX - b.minX;
    const dy = cursorY - b.minY;

    for (const ent of dl.entities) {
      if (ent.kind === 'line') {
        entities.push({
          ...ent,
          x1: ent.x1 + dx,
          y1: ent.y1 + dy,
          x2: ent.x2 + dx,
          y2: ent.y2 + dy,
        });
      } else if (ent.kind === 'arc') {
        entities.push({
          ...ent,
          cx: ent.cx + dx,
          cy: ent.cy + dy,
        });
      } else if (ent.kind === 'circle') {
        entities.push({
          ...ent,
          cx: ent.cx + dx,
          cy: ent.cy + dy,
        });
      } else if (ent.kind === 'text') {
        entities.push({
          ...ent,
          x: ent.x + dx,
          y: ent.y + dy,
        });
      } else if (ent.kind === 'dimension') {
        entities.push({
          ...ent,
          x1: ent.x1 + dx,
          y1: ent.y1 + dy,
          x2: ent.x2 + dx,
          y2: ent.y2 + dy,
        });
      }
    }

    const code = `COMP-${String(idx + 1).padStart(2, '0')}`;
    entities.push({
      kind: 'text',
      layer: 'DIMENSIONS',
      x: cursorX + w * 0.5,
      y: cursorY - 11,
      text: `${code}: ${body.name.toUpperCase()}`,
      size: 4.5,
    });

    masterMinX = Math.min(masterMinX, cursorX);
    masterMinY = Math.min(masterMinY, cursorY - 16);
    masterMaxX = Math.max(masterMaxX, cursorX + w);
    masterMaxY = Math.max(masterMaxY, cursorY + h);

    if (dl.components[0]) {
      components.push({
        ...dl.components[0],
        id: body.id,
        code,
        name: body.name,
      });
    }

    cursorX += w + gapX;
    rowMaxH = Math.max(rowMaxH, h);
    colIdx += 1;
  });

  if (!Number.isFinite(masterMinX)) {
    masterMinX = 0;
    masterMinY = 0;
    masterMaxX = 100;
    masterMaxY = 100;
  }

  const totalW = masterMaxX - masterMinX;
  const totalH = masterMaxY - masterMinY;
  const pad = 28;
  const firstCompSummary = entries[0].unfold.dieline.compensationSummary;

  return {
    entities,
    bounds: {
      minX: masterMinX,
      minY: masterMinY,
      maxX: masterMaxX,
      maxY: masterMaxY,
      width: totalW,
      height: totalH,
    },
    sheetBounds: {
      minX: masterMinX - pad,
      minY: masterMinY - pad,
      maxX: masterMaxX + pad + 18,
      maxY: masterMaxY + pad + 18,
      width: totalW + pad * 2 + 18,
      height: totalH + pad * 2 + 18,
    },
    components,
    wrapPlacements: [],
    compensationSummary: firstCompSummary,
  };
}

/* ========================================================================== */
/* Create Slot Tool (Edge Interlocking Slot Linked to Any Body's Caliper)     */
/* ========================================================================== */

export function resolveSlotThicknessMm(
  slot: PaperEdgeSlot,
  selfState: CompartmentMeshState,
  paperBodies?: PaperCompartmentBody[]
): number {
  if (slot.thicknessSourceBodyId === 'self') {
    return Number(
      Math.max(0.25, Math.min(12.0, selfState.paperThicknessMm ?? slot.fallbackThicknessMm ?? 1.5)).toFixed(3)
    );
  }
  const refBody = paperBodies?.find((b) => b.id === slot.thicknessSourceBodyId);
  if (refBody) {
    return Number(
      Math.max(0.25, Math.min(12.0, refBody.mesh.paperThicknessMm ?? slot.fallbackThicknessMm ?? 1.5)).toFixed(3)
    );
  }
  return Number(
    Math.max(0.25, Math.min(12.0, slot.fallbackThicknessMm ?? selfState.paperThicknessMm ?? 1.5)).toFixed(3)
  );
}

export function resolveEdgeSlotGeometry3D(
  state: CompartmentMeshState,
  slot: PaperEdgeSlot,
  paperBodies?: PaperCompartmentBody[]
): {
  ok: boolean;
  edge?: CompartmentEdge;
  face?: CompartmentFace;
  v0?: CompartmentVertex;
  v1?: CompartmentVertex;
  edgeLen: number;
  pCenter: Vec3;
  edgeDir: Vec3;
  inwardDir: Vec3;
  faceNormal: Vec3;
  widthMm: number;
  depthMm: number;
  posMmFromV0: number;
} {
  const empty = {
    ok: false,
    edgeLen: 0,
    pCenter: { x: 0, y: 0, z: 0 },
    edgeDir: { x: 1, y: 0, z: 0 },
    inwardDir: { x: 0, y: 0, z: 1 },
    faceNormal: { x: 0, y: 1, z: 0 },
    widthMm: resolveSlotThicknessMm(slot, state, paperBodies),
    depthMm: slot.depthMm,
    posMmFromV0: 0,
  };
  const edge = state.edges[slot.edgeId];
  const face = state.faces[slot.faceId];
  if (!edge || !face) return empty;
  const v0 = state.vertices[edge.v0];
  const v1 = state.vertices[edge.v1];
  if (!v0 || !v1) return empty;

  const dx = v1.x - v0.x;
  const dy = v1.y - v0.y;
  const dz = v1.z - v0.z;
  const edgeLen = Math.hypot(dx, dy, dz);
  if (edgeLen < 0.25) return empty;
  const edgeDir = { x: dx / edgeLen, y: dy / edgeLen, z: dz / edgeLen };
  const t = Math.max(0.02, Math.min(0.98, slot.tAlongEdge));
  const slotLen = Math.min(Math.max(0.2, slot.depthMm), Math.max(0.2, edgeLen - 0.2));
  const halfLen = slotLen * 0.5;
  const cAlong =
    edgeLen > slotLen + 0.4
      ? Math.max(halfLen + 0.2, Math.min(edgeLen - halfLen - 0.2, t * edgeLen))
      : edgeLen * 0.5;
  const pCenter = {
    x: v0.x + edgeDir.x * cAlong,
    y: v0.y + edgeDir.y * cAlong,
    z: v0.z + edgeDir.z * cAlong,
  };

  const basis = computeFaceBasis3D(state, face);
  let inwardDir = crossVec3(basis.normal, edgeDir);
  const inLen = Math.hypot(inwardDir.x, inwardDir.y, inwardDir.z);
  if (inLen < 1e-5) return empty;
  inwardDir = { x: inwardDir.x / inLen, y: inwardDir.y / inLen, z: inwardDir.z / inLen };

  const fVerts = face.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
  if (fVerts.length >= 3) {
    const fCent = {
      x: fVerts.reduce((s, v) => s + v.x, 0) / fVerts.length,
      y: fVerts.reduce((s, v) => s + v.y, 0) / fVerts.length,
      z: fVerts.reduce((s, v) => s + v.z, 0) / fVerts.length,
    };
    const toCent = {
      x: fCent.x - pCenter.x,
      y: fCent.y - pCenter.y,
      z: fCent.z - pCenter.z,
    };
    if (dotVec3(inwardDir, toCent) < 0) {
      inwardDir = { x: -inwardDir.x, y: -inwardDir.y, z: -inwardDir.z };
    }
  }

  return {
    ok: true,
    edge,
    face,
    v0,
    v1,
    edgeLen,
    pCenter,
    edgeDir,
    inwardDir,
    faceNormal: basis.normal,
    widthMm: resolveSlotThicknessMm(slot, state, paperBodies),
    depthMm: slotLen,
    posMmFromV0: Number(cAlong.toFixed(2)),
  };
}

export function addEdgeSlot(
  prev: CompartmentMeshState,
  edgeId: string,
  faceId: string,
  tAlongEdge: number,
  depthMm: number,
  thicknessSourceBodyId: 'self' | string,
  paperBodies?: PaperCompartmentBody[],
  label?: string
): CompartmentMeshState {
  const edge = prev.edges[edgeId];
  if (!edge || edge.faceIds.length === 0) return prev;
  const resolvedFaceId = edge.faceIds.includes(faceId) ? faceId : edge.faceIds[0];
  if (!prev.faces[resolvedFaceId]) return prev;

  const state = cloneCompartmentState(prev);
  const id = allocId(state, 'sl');
  const clampedT = Number(Math.max(0.02, Math.min(0.98, tAlongEdge)).toFixed(4));
  const cleanDepth = Number(Math.max(1.0, Math.min(200, depthMm)).toFixed(2));
  const srcBody =
    thicknessSourceBodyId !== 'self'
      ? paperBodies?.find((b) => b.id === thicknessSourceBodyId)
      : undefined;
  const fallbackThicknessMm = Number(
    Math.max(
      0.25,
      Math.min(12.0, srcBody?.mesh.paperThicknessMm ?? prev.paperThicknessMm ?? 1.5)
    ).toFixed(2)
  );
  const slotObj: PaperEdgeSlot = {
    id,
    edgeId,
    faceId: resolvedFaceId,
    tAlongEdge: clampedT,
    depthMm: cleanDepth,
    thicknessSourceBodyId,
    fallbackThicknessMm,
    label: label ?? `Slot ${fallbackThicknessMm.toFixed(2)}×${cleanDepth.toFixed(0)}`,
  };
  state.slots = [...(state.slots ?? []), slotObj];
  return state;
}

export function updateEdgeSlot(
  prev: CompartmentMeshState,
  slotId: string,
  patch: Partial<PaperEdgeSlot>,
  paperBodies?: PaperCompartmentBody[]
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.slots = (state.slots ?? []).map((slot) => {
    if (slot.id !== slotId) return slot;
    const nextSource = patch.thicknessSourceBodyId ?? slot.thicknessSourceBodyId;
    const srcBody =
      nextSource !== 'self' ? paperBodies?.find((b) => b.id === nextSource) : undefined;
    const resolvedFallback =
      patch.thicknessSourceBodyId !== undefined
        ? Number(
            Math.max(
              0.25,
              Math.min(
                12.0,
                nextSource === 'self'
                  ? prev.paperThicknessMm ?? slot.fallbackThicknessMm
                  : srcBody?.mesh.paperThicknessMm ?? slot.fallbackThicknessMm
              )
            ).toFixed(2)
          )
        : patch.fallbackThicknessMm ?? slot.fallbackThicknessMm;

    const nextEdgeId = patch.edgeId && state.edges[patch.edgeId] ? patch.edgeId : slot.edgeId;
    const nextEdge = state.edges[nextEdgeId];
    let nextFaceId = patch.faceId ?? slot.faceId;
    if (nextEdge && !nextEdge.faceIds.includes(nextFaceId)) {
      nextFaceId = nextEdge.faceIds[0] ?? nextFaceId;
    }

    const nextT =
      patch.tAlongEdge !== undefined
        ? Number(Math.max(0.02, Math.min(0.98, patch.tAlongEdge)).toFixed(4))
        : slot.tAlongEdge;
    const nextDepth =
      patch.depthMm !== undefined
        ? Number(Math.max(1.0, Math.min(200, patch.depthMm)).toFixed(2))
        : slot.depthMm;

    return {
      ...slot,
      ...patch,
      edgeId: nextEdgeId,
      faceId: nextFaceId,
      tAlongEdge: nextT,
      depthMm: nextDepth,
      thicknessSourceBodyId: nextSource,
      fallbackThicknessMm: resolvedFallback,
      label: patch.label ?? `Slot ${resolvedFallback.toFixed(2)}×${nextDepth.toFixed(0)}`,
    };
  });
  return state;
}

export function removeEdgeSlot(prev: CompartmentMeshState, slotId: string): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.slots = (state.slots ?? []).filter((s) => s.id !== slotId);
  return state;
}

/* ========================================================================== */
/* Chasm Tool & Valley Grid Engine (3-Edge Valleys + Intersection Circles)    */
/* ========================================================================== */

export interface ChasmCutOptions {
  axis: 'x' | 'z';
  coordMm: number;
  widthMm: number;
  depthMm: number;
  circleRadiusMm: number;
  seedFaceId?: string;
}

export interface ValleyGridOptions {
  targetFaceIds?: string[];
  countX: number;
  countZ: number;
  widthMm: number;
  depthMm: number;
  circleRadiusMm: number;
  centerXs?: number[];
  centerZs?: number[];
}

export interface ChasmPreviewData {
  rimLeftSegs: Array<{ a: Vec3; b: Vec3 }>;
  troughSegs: Array<{ a: Vec3; b: Vec3 }>;
  rimRightSegs: Array<{ a: Vec3; b: Vec3 }>;
  circles: Array<{ center: Vec3; radius: number }>;
  affectedFaceIds: string[];
}

function getFaceAxisBounds(
  state: CompartmentMeshState,
  face: CompartmentFace
): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isFlatHorizontal: boolean;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const vid of face.vertexIds) {
    const v = state.vertices[vid];
    if (!v) continue;
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z;
    if (v.z > maxZ) maxZ = v.z;
  }
  const basis = computeFaceBasis3D(state, face);
  const isFlatHorizontal = Math.abs(basis.normal.y) > 0.85 && maxY - minY < 0.6;
  return { minX, maxX, minY, maxY, minZ, maxZ, isFlatHorizontal };
}

/**
 * Finds trough edges of existing valleys running perpendicular to `chasmAxis`
 * so a newly carved crossing chasm detects every intersection and places a circular cutout cleanly.
 */
function findPerpendicularValleyTroughsCrossing(
  state: CompartmentMeshState,
  chasmAxis: 'x' | 'z',
  coordMm: number,
  halfW: number
): Array<{
  edgeId: string;
  crossCoord: number;
  troughY: number;
  rimY: number;
  rimSpanMin: number;
  rimSpanMax: number;
  wallFaceIds: [string, string];
}> {
  const deckY = getActualDeckY(state);
  const out: Array<{
    edgeId: string;
    crossCoord: number;
    troughY: number;
    rimY: number;
    rimSpanMin: number;
    rimSpanMax: number;
    wallFaceIds: [string, string];
  }> = [];

  for (const edge of Object.values(state.edges)) {
    if (edge.faceIds.length !== 2) continue;
    const va = state.vertices[edge.v0];
    const vb = state.vertices[edge.v1];
    if (!va || !vb) continue;
    // Both endpoints dropped below deck surface (valley trough edge)
    if (va.y > deckY - 0.35 || vb.y > deckY - 0.35) continue;

    // If new chasm cuts at X = coordMm (runs along Z), perpendicular trough runs along X
    const edgeStart = chasmAxis === 'x' ? Math.min(va.x, vb.x) : Math.min(va.z, vb.z);
    const edgeEnd = chasmAxis === 'x' ? Math.max(va.x, vb.x) : Math.max(va.z, vb.z);
    const edgeCrossA = chasmAxis === 'x' ? va.z : va.x;
    const edgeCrossB = chasmAxis === 'x' ? vb.z : vb.x;
    if (Math.abs(edgeCrossA - edgeCrossB) > 0.35) continue;
    if (coordMm - halfW <= edgeStart + 0.1 || coordMm + halfW >= edgeEnd - 0.1) continue;

    const fA = state.faces[edge.faceIds[0]];
    const fB = state.faces[edge.faceIds[1]];
    if (!fA || !fB) continue;
    const bA = getFaceAxisBounds(state, fA);
    const bB = getFaceAxisBounds(state, fB);
    const rimY = Math.max(bA.maxY, bB.maxY);
    const rimSpanMin =
      chasmAxis === 'x' ? Math.min(bA.minZ, bB.minZ) : Math.min(bA.minX, bB.minX);
    const rimSpanMax =
      chasmAxis === 'x' ? Math.max(bA.maxZ, bB.maxZ) : Math.max(bA.maxX, bB.maxX);

    out.push({
      edgeId: edge.id,
      crossCoord: Number(((edgeCrossA + edgeCrossB) * 0.5).toFixed(3)),
      troughY: Number(((va.y + vb.y) * 0.5).toFixed(3)),
      rimY,
      rimSpanMin,
      rimSpanMax,
      wallFaceIds: [fA.id, fB.id],
    });
  }
  return out;
}

/**
 * Computes crisp 3D preview geometry for either a single chasm cut (with perpendicular intersection circles)
 * or a full X × Z Valley Grid across selected/target deck faces.
 */
export function computeChasmPreviewData(
  state: CompartmentMeshState,
  options:
    | { kind: 'single'; single: ChasmCutOptions }
    | { kind: 'grid'; grid: ValleyGridOptions }
): ChasmPreviewData {
  const rimLeftSegs: Array<{ a: Vec3; b: Vec3 }> = [];
  const troughSegs: Array<{ a: Vec3; b: Vec3 }> = [];
  const rimRightSegs: Array<{ a: Vec3; b: Vec3 }> = [];
  const circles: Array<{ center: Vec3; radius: number }> = [];
  const affectedSet = new Set<string>();

  if (options.kind === 'single') {
    const { axis, coordMm, widthMm, depthMm, circleRadiusMm, seedFaceId } = options.single;
    const halfW = Math.max(1.0, widthMm * 0.5);
    const drop = Math.max(0.5, depthMm);
    const crossings = findPerpendicularValleyTroughsCrossing(state, axis, coordMm, halfW);
    const perpRanges = crossings.map((c) => ({ min: c.rimSpanMin, max: c.rimSpanMax }));

    const targetFaces = Object.values(state.faces).filter((f) => {
      if (seedFaceId && state.faces[seedFaceId]) {
        const seedB = getFaceAxisBounds(state, state.faces[seedFaceId]);
        const fb = getFaceAxisBounds(state, f);
        if (!fb.isFlatHorizontal || Math.abs(fb.maxY - seedB.maxY) > 0.6) return false;
      }
      const b = getFaceAxisBounds(state, f);
      if (!b.isFlatHorizontal) return false;
      const minA = axis === 'x' ? b.minX : b.minZ;
      const maxA = axis === 'x' ? b.maxX : b.maxZ;
      return coordMm - halfW > minA + 0.5 && coordMm + halfW < maxA - 0.5;
    });

    for (const f of targetFaces) {
      affectedSet.add(f.id);
      const b = getFaceAxisBounds(state, f);
      const y = (b.minY + b.maxY) * 0.5;
      const spanMin = axis === 'x' ? b.minZ : b.minX;
      const spanMax = axis === 'x' ? b.maxZ : b.maxX;
      const makePt = (aCoord: number, pCoord: number, py: number): Vec3 =>
        axis === 'x' ? { x: aCoord, y: py, z: pCoord } : { x: pCoord, y: py, z: aCoord };
      rimLeftSegs.push({
        a: makePt(coordMm - halfW, spanMin, y + 0.35),
        b: makePt(coordMm - halfW, spanMax, y + 0.35),
      });
      troughSegs.push({
        a: makePt(coordMm, spanMin, y - drop),
        b: makePt(coordMm, spanMax, y - drop),
      });
      rimRightSegs.push({
        a: makePt(coordMm + halfW, spanMin, y + 0.35),
        b: makePt(coordMm + halfW, spanMax, y + 0.35),
      });
    }

    for (const cr of crossings) {
      affectedSet.add(cr.wallFaceIds[0]);
      affectedSet.add(cr.wallFaceIds[1]);
      const cx = axis === 'x' ? coordMm : cr.crossCoord;
      const cz = axis === 'z' ? coordMm : cr.crossCoord;
      const halfPerpW = Math.max(1.0, (cr.rimSpanMax - cr.rimSpanMin) * 0.5);
      const minClearR = Math.hypot(halfW, halfPerpW) + 0.35;
      circles.push({
        center: { x: cx, y: cr.rimY, z: cz },
        radius: Number(Math.max(2, circleRadiusMm, minClearR).toFixed(2)),
      });
    }
    void perpRanges;
    return {
      rimLeftSegs,
      troughSegs,
      rimRightSegs,
      circles,
      affectedFaceIds: Array.from(affectedSet),
    };
  }

  // Valley Grid Preview
  const { targetFaceIds, countX, countZ, widthMm, depthMm, circleRadiusMm, centerXs, centerZs } =
    options.grid;
  const halfW = Math.max(1.0, widthMm * 0.5);
  const drop = Math.max(0.5, depthMm);
  const resolvedTargets = resolveGridTargetFaces(state, targetFaceIds);
  for (const f of resolvedTargets) {
    affectedSet.add(f.id);
    const b = getFaceAxisBounds(state, f);
    const y = (b.minY + b.maxY) * 0.5;
    const xs =
      centerXs && centerXs.length > 0
        ? centerXs.filter((c) => c - halfW > b.minX + 0.8 && c + halfW < b.maxX - 0.8)
        : computeEvenValleyCoords(b.minX, b.maxX, countX, halfW);
    const zs =
      centerZs && centerZs.length > 0
        ? centerZs.filter((c) => c - halfW > b.minZ + 0.8 && c + halfW < b.maxZ - 0.8)
        : computeEvenValleyCoords(b.minZ, b.maxZ, countZ, halfW);

    for (const cx of xs) {
      rimLeftSegs.push({ a: { x: cx - halfW, y: y + 0.35, z: b.minZ }, b: { x: cx - halfW, y: y + 0.35, z: b.maxZ } });
      troughSegs.push({ a: { x: cx, y: y - drop, z: b.minZ }, b: { x: cx, y: y - drop, z: b.maxZ } });
      rimRightSegs.push({ a: { x: cx + halfW, y: y + 0.35, z: b.minZ }, b: { x: cx + halfW, y: y + 0.35, z: b.maxZ } });
    }
    for (const cz of zs) {
      rimLeftSegs.push({ a: { x: b.minX, y: y + 0.35, z: cz - halfW }, b: { x: b.maxX, y: y + 0.35, z: cz - halfW } });
      troughSegs.push({ a: { x: b.minX, y: y - drop, z: cz }, b: { x: b.maxX, y: y - drop, z: cz } });
      rimRightSegs.push({ a: { x: b.minX, y: y + 0.35, z: cz + halfW }, b: { x: b.maxX, y: y + 0.35, z: cz + halfW } });
    }
    const gridClearR = Number(Math.max(2, circleRadiusMm, halfW * Math.SQRT2 + 0.35).toFixed(2));
    for (const cx of xs) {
      for (const cz of zs) {
        circles.push({ center: { x: cx, y, z: cz }, radius: gridClearR });
      }
    }
  }

  return {
    rimLeftSegs,
    troughSegs,
    rimRightSegs,
    circles,
    affectedFaceIds: Array.from(affectedSet),
  };
}

function computeEvenValleyCoords(minVal: number, maxVal: number, count: number, halfW: number): number[] {
  const n = Math.max(0, Math.min(12, Math.round(count)));
  if (n === 0 || maxVal - minVal < halfW * 2 + 2) return [];
  const coords: number[] = [];
  const minGap = halfW * 2 + 2.5;
  for (let i = 1; i <= n; i++) {
    const c = Number((minVal + ((maxVal - minVal) * i) / (n + 1)).toFixed(2));
    if (c - halfW > minVal + 0.8 && c + halfW < maxVal - 0.8) {
      if (coords.length === 0 || c - coords[coords.length - 1] >= minGap) {
        coords.push(c);
      }
    }
  }
  return coords;
}

function resolveGridTargetFaces(
  state: CompartmentMeshState,
  explicitIds?: string[]
): CompartmentFace[] {
  const all = Object.values(state.faces);
  if (explicitIds && explicitIds.length > 0) {
    const selectedFlat = explicitIds
      .map((id) => state.faces[id])
      .filter((f): f is CompartmentFace => Boolean(f && getFaceAxisBounds(state, f).isFlatHorizontal));
    if (selectedFlat.length > 0) return selectedFlat;
  }
  const rootFlats = all.filter((f) => f.isRootDeck && getFaceAxisBounds(state, f).isFlatHorizontal);
  if (rootFlats.length > 0) return rootFlats;
  // Fallback: largest horizontal face
  let best: CompartmentFace | null = null;
  let bestArea = -1;
  for (const f of all) {
    const b = getFaceAxisBounds(state, f);
    if (!b.isFlatHorizontal) continue;
    const area = (b.maxX - b.minX) * (b.maxZ - b.minZ);
    if (area > bestArea) {
      bestArea = area;
      best = f;
    }
  }
  return best ? [best] : [];
}

/**
 * Inserts collinear split vertices from newly subdivided target faces into any adjacent
 * non-target boundary faces (e.g. already-extruded side walls) so zero T-junctions remain.
 */
function insertCollinearSplitsOnAdjacentFaces(
  state: CompartmentMeshState,
  skipFaceIds: Set<string>
): void {
  const allVerts = Object.values(state.vertices);
  for (const face of Object.values(state.faces)) {
    if (skipFaceIds.has(face.id) || face.vertexIds.length < 3) continue;
    const outVids: string[] = [];
    for (let i = 0; i < face.vertexIds.length; i++) {
      const aId = face.vertexIds[i];
      const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
      outVids.push(aId);
      const va = state.vertices[aId];
      const vb = state.vertices[bId];
      if (!va || !vb) continue;
      const dx = vb.x - va.x;
      const dy = vb.y - va.y;
      const dz = vb.z - va.z;
      const len2 = dx * dx + dy * dy + dz * dz;
      const len = Math.sqrt(len2);
      if (len < 0.5) continue;

      const onSeg: Array<{ id: string; t: number }> = [];
      for (const v of allVerts) {
        if (v.id === aId || v.id === bId) continue;
        const px = v.x - va.x;
        const py = v.y - va.y;
        const pz = v.z - va.z;
        const t = (px * dx + py * dy + pz * dz) / len2;
        if (t <= 0.002 || t >= 0.998) continue;
        const cx = px - t * dx;
        const cy = py - t * dy;
        const cz = pz - t * dz;
        if (Math.hypot(cx, cy, cz) < 0.12) {
          onSeg.push({ id: v.id, t });
        }
      }
      onSeg.sort((u, v) => u.t - v.t);
      for (const item of onSeg) {
        if (!outVids.includes(item.id)) outVids.push(item.id);
      }
    }
    face.vertexIds = outVids;
  }
}


/**
 * Carves an editable 3-edge V-valley chasm across flat section facets along X or Z:
 * - Left rim crease, sunken center trough crease (-depthMm along Y / depth axis), and right rim crease.
 * - Whenever the chasm intersects an existing perpendicular chasm, omits the crossing square cleanly,
 *   places a circular cutout at the intersection center, and cuts non-tree trough seams so the dieline
 *   unfolds with zero overlaps and zero uncut loops.
 */
export function applyChasmCut(
  prev: CompartmentMeshState,
  options: ChasmCutOptions
): { state: CompartmentMeshState; splitCount: number; crossingCount: number; createdFaceIds: string[] } {
  const { axis, coordMm, widthMm, depthMm, circleRadiusMm, seedFaceId } = options;
  const halfW = Math.max(1.0, widthMm * 0.5);
  const drop = Math.max(0.5, depthMm);
  const c0 = Number((coordMm - halfW).toFixed(3));
  const cMid = Number(coordMm.toFixed(3));
  const c1 = Number((coordMm + halfW).toFixed(3));

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const crossings = findPerpendicularValleyTroughsCrossing(state, axis, coordMm, halfW);
  const crossingWallSet = new Set<string>();
  for (const cr of crossings) {
    crossingWallSet.add(cr.wallFaceIds[0]);
    crossingWallSet.add(cr.wallFaceIds[1]);
  }

  const seedBounds = seedFaceId && state.faces[seedFaceId] ? getFaceAxisBounds(state, state.faces[seedFaceId]) : null;
  const flatTargets = Object.values(state.faces).filter((f) => {
    if (crossingWallSet.has(f.id)) return false;
    const b = getFaceAxisBounds(state, f);
    if (!b.isFlatHorizontal) return false;
    if (seedBounds && Math.abs(b.maxY - seedBounds.maxY) > 0.6) return false;
    const minA = axis === 'x' ? b.minX : b.minZ;
    const maxA = axis === 'x' ? b.maxX : b.maxZ;
    return c0 > minA + 0.5 && c1 < maxA - 0.5;
  });

  if (flatTargets.length === 0 && crossingWallSet.size === 0) {
    return { state: prev, splitCount: 0, crossingCount: 0, createdFaceIds: [] };
  }

  // Welded vertex pool keyed by rounded spatial coordinates so adjacent faces share vertices seamlessly
  const spatialVertPool = new Map<string, string>();
  const keyOfXYZ = (x: number, y: number, z: number) =>
    `${Math.round(x * 100)}_${Math.round(y * 100)}_${Math.round(z * 100)}`;
  for (const v of Object.values(state.vertices)) {
    spatialVertPool.set(keyOfXYZ(v.x, v.y, v.z), v.id);
  }
  const ensureWeldedVertex = (x: number, y: number, z: number): string => {
    const rx = Number(x.toFixed(3));
    const ry = Number(Math.max(0, y).toFixed(3));
    const rz = Number(z.toFixed(3));
    const k = keyOfXYZ(rx, ry, rz);
    const existing = spatialVertPool.get(k);
    if (existing && state.vertices[existing]) return existing;
    const id = allocId(state, 'v');
    state.vertices[id] = { id, x: rx, y: ry, z: rz };
    spatialVertPool.set(k, id);
    return id;
  };

  const getAxisVal = (v: CompartmentVertex) => (axis === 'x' ? v.x : v.z);
  const clipPolygonAtBand = (
    polyVerts: CompartmentVertex[],
    boundCoord: number,
    keepSide: 'lt' | 'gt'
  ): CompartmentVertex[] => {
    const out: CompartmentVertex[] = [];
    for (let i = 0; i < polyVerts.length; i++) {
      const a = polyVerts[i];
      const b = polyVerts[(i + 1) % polyVerts.length];
      const av = getAxisVal(a);
      const bv = getAxisVal(b);
      const aKeep = keepSide === 'lt' ? av <= boundCoord + 0.02 : av >= boundCoord - 0.02;
      const bKeep = keepSide === 'lt' ? bv <= boundCoord + 0.02 : bv >= boundCoord - 0.02;
      const intersect = (): CompartmentVertex => {
        const denom = bv - av;
        const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, (boundCoord - av) / denom)) : 0.5;
        return {
          id: '',
          x: axis === 'x' ? boundCoord : a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: axis === 'z' ? boundCoord : a.z + (b.z - a.z) * t,
        };
      };
      if (aKeep) {
        out.push(a);
        if (!bKeep) out.push(intersect());
      } else if (bKeep) {
        out.push(intersect());
      }
    }
    return out;
  };

  const crossSpanIntercepts = (
    polyVerts: CompartmentVertex[],
    coord: number
  ): { minP: number; maxP: number; yAtMin: number; yAtMax: number } | null => {
    const hits: Array<{ p: number; y: number }> = [];
    for (let i = 0; i < polyVerts.length; i++) {
      const a = polyVerts[i];
      const b = polyVerts[(i + 1) % polyVerts.length];
      const av = getAxisVal(a);
      const bv = getAxisVal(b);
      if ((av <= coord && bv >= coord) || (bv <= coord && av >= coord)) {
        const denom = bv - av;
        if (Math.abs(denom) < 1e-6) {
          const pa = axis === 'x' ? a.z : a.x;
          const pb = axis === 'x' ? b.z : b.x;
          hits.push({ p: pa, y: a.y }, { p: pb, y: b.y });
        } else {
          const t = Math.max(0, Math.min(1, (coord - av) / denom));
          const pVal = axis === 'x' ? a.z + (b.z - a.z) * t : a.x + (b.x - a.x) * t;
          const yVal = a.y + (b.y - a.y) * t;
          hits.push({ p: pVal, y: yVal });
        }
      }
    }
    if (hits.length < 2) return null;
    hits.sort((u, v) => u.p - v.p);
    const first = hits[0];
    const last = hits[hits.length - 1];
    if (last.p - first.p < 0.5) return null;
    return { minP: first.p, maxP: last.p, yAtMin: first.y, yAtMax: last.y };
  };

  const createdFaceIds: string[] = [];
  const modifiedSourceFaceIds = new Set<string>();
  let splitCount = 0;

  // 1. Subdivide flat horizontal faces into [NegSection, WallLeft, WallRight, PosSection]
  for (const face of flatTargets) {
    const polyVerts = face.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
    if (polyVerts.length < 3) continue;

    const spanL = crossSpanIntercepts(polyVerts, c0);
    const spanR = crossSpanIntercepts(polyVerts, c1);
    const spanM = crossSpanIntercepts(polyVerts, cMid);
    if (!spanL || !spanR || !spanM) continue;

    const negPts = clipPolygonAtBand(polyVerts, c0, 'lt');
    const posPts = clipPolygonAtBand(polyVerts, c1, 'gt');
    if (negPts.length < 3 || posPts.length < 3) continue;

    modifiedSourceFaceIds.add(face.id);
    delete state.faces[face.id];

    const makeFaceVids = (pts: CompartmentVertex[]) => {
      const ids: string[] = [];
      for (const p of pts) {
        const vid = ensureWeldedVertex(p.x, p.y, p.z);
        if (ids.length === 0 || ids[ids.length - 1] !== vid) ids.push(vid);
      }
      if (ids.length > 1 && ids[0] === ids[ids.length - 1]) ids.pop();
      return ids;
    };

    const negVids = makeFaceVids(negPts);
    const posVids = makeFaceVids(posPts);
    if (negVids.length < 3 || posVids.length < 3) continue;

    const b = getFaceAxisBounds(prev, face);
    const surfY = (b.minY + b.maxY) * 0.5;
    const valleyFloorY = Number(Math.max(0, surfY - drop).toFixed(3));

    const ptOn = (aCoord: number, pCoord: number, yVal: number) =>
      axis === 'x'
        ? ensureWeldedVertex(aCoord, yVal, pCoord)
        : ensureWeldedVertex(pCoord, yVal, aCoord);

    const lMinId = ptOn(c0, spanL.minP, surfY);
    const lMaxId = ptOn(c0, spanL.maxP, surfY);
    let mMinP = spanM.minP;
    let mMaxP = spanM.maxP;
    let mMinY = valleyFloorY;
    let mMaxY = valleyFloorY;
    let hasMinMiter = false;
    let hasMaxMiter = false;
    for (const cr of crossings) {
      if (Math.abs(spanM.maxP - cr.rimSpanMin) < 0.3) {
        mMaxP = cr.crossCoord;
        mMaxY = Math.abs(valleyFloorY - cr.troughY) < 0.8 ? cr.troughY : valleyFloorY;
        hasMaxMiter = true;
      }
      if (Math.abs(spanM.minP - cr.rimSpanMax) < 0.3) {
        mMinP = cr.crossCoord;
        mMinY = Math.abs(valleyFloorY - cr.troughY) < 0.8 ? cr.troughY : valleyFloorY;
        hasMinMiter = true;
      }
    }
    const mMinId = ptOn(cMid, mMinP, mMinY);
    const mMaxId = ptOn(cMid, mMaxP, mMaxY);
    const rMinId = ptOn(c1, spanR.minP, surfY);
    const rMaxId = ptOn(c1, spanR.maxP, surfY);

    state.faces[face.id] = {
      id: face.id,
      vertexIds: negVids,
      isRootDeck: Boolean(face.isRootDeck),
      label: face.label ? `${face.label} Sec` : 'Section',
    };
    const posId = allocId(state, 'f');
    state.faces[posId] = {
      id: posId,
      vertexIds: posVids,
      isRootDeck: Boolean(face.isRootDeck),
      label: face.label ? `${face.label} Sec` : 'Section',
    };
    createdFaceIds.push(face.id, posId);
    modifiedSourceFaceIds.add(posId);

    const wall1Id = allocId(state, 'f');
    const wall2Id = allocId(state, 'f');
    // Ensure consistent +Y upward slope winding regardless of chasm axis
    const w1Vids = axis === 'x' ? [lMinId, lMaxId, mMaxId, mMinId] : [lMinId, mMinId, mMaxId, lMaxId];
    const w2Vids = axis === 'x' ? [mMinId, mMaxId, rMaxId, rMinId] : [mMinId, rMinId, rMaxId, mMaxId];
    state.faces[wall1Id] = { id: wall1Id, vertexIds: w1Vids, isRootDeck: false, label: 'Valley Slope L' };
    state.faces[wall2Id] = { id: wall2Id, vertexIds: w2Vids, isRootDeck: false, label: 'Valley Slope R' };
    createdFaceIds.push(wall1Id, wall2Id);
    modifiedSourceFaceIds.add(wall1Id);
    modifiedSourceFaceIds.add(wall2Id);

    // 3 chasm creases: left rim, sunken center trough, right rim
    overrideCutMap.set(edgeVertexKey(lMinId, lMaxId), false);
    overrideCutMap.set(edgeVertexKey(mMinId, mMaxId), false);
    overrideCutMap.set(edgeVertexKey(rMinId, rMaxId), false);
    if (hasMinMiter) {
      overrideCutMap.set(edgeVertexKey(lMinId, mMinId), true);
      overrideCutMap.set(edgeVertexKey(rMinId, mMinId), true);
    }
    if (hasMaxMiter) {
      overrideCutMap.set(edgeVertexKey(lMaxId, mMaxId), true);
      overrideCutMap.set(edgeVertexKey(rMaxId, mMaxId), true);
    }
    splitCount += 1;
  }

  // 2. Miter-split perpendicular valley walls cleanly to (cx, troughY, cz) and punch a circular relief
  for (const cr of crossings) {
    const halfPerpW = Math.max(0.5, (cr.rimSpanMax - cr.rimSpanMin) * 0.5);
    const clipWallAtMiter = (
      polyVerts: CompartmentVertex[],
      keepSide: 'lt' | 'gt'
    ): CompartmentVertex[] => {
      const boundAt = (p: CompartmentVertex): number => {
        const perpDist = Math.abs((axis === 'x' ? p.z : p.x) - cr.crossCoord);
        const alpha = Math.max(0, Math.min(1, perpDist / halfPerpW));
        return keepSide === 'lt' ? coordMm - halfW * alpha : coordMm + halfW * alpha;
      };
      const out: CompartmentVertex[] = [];
      for (let i = 0; i < polyVerts.length; i++) {
        const a = polyVerts[i];
        const b = polyVerts[(i + 1) % polyVerts.length];
        const fa = getAxisVal(a) - boundAt(a);
        const fb = getAxisVal(b) - boundAt(b);
        const aKeep = keepSide === 'lt' ? fa <= 0.02 : fa >= -0.02;
        const bKeep = keepSide === 'lt' ? fb <= 0.02 : fb >= -0.02;
        const intersect = (): CompartmentVertex => {
          const denom = fa - fb;
          const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, fa / denom)) : 0.5;
          return {
            id: '',
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            z: a.z + (b.z - a.z) * t,
          };
        };
        if (aKeep) {
          out.push(a);
          if (!bKeep) out.push(intersect());
        } else if (bKeep) {
          out.push(intersect());
        }
      }
      return out;
    };

    for (const wallFid of cr.wallFaceIds) {
      const wf = state.faces[wallFid];
      if (!wf) continue;
      const polyVerts = wf.vertexIds.map((vid) => state.vertices[vid]).filter(Boolean);
      if (polyVerts.length < 3) continue;
      const negPts = clipWallAtMiter(polyVerts, 'lt');
      const posPts = clipWallAtMiter(polyVerts, 'gt');
      const toVids = (pts: CompartmentVertex[]) => {
        const ids: string[] = [];
        for (const p of pts) {
          const vid = ensureWeldedVertex(p.x, p.y, p.z);
          if (ids.length === 0 || ids[ids.length - 1] !== vid) ids.push(vid);
        }
        if (ids.length > 1 && ids[0] === ids[ids.length - 1]) ids.pop();
        return ids;
      };
      const negVids = toVids(negPts);
      const posVids = toVids(posPts);
      delete state.faces[wallFid];
      if (negVids.length >= 3) {
        state.faces[wallFid] = { ...wf, vertexIds: negVids };
        modifiedSourceFaceIds.add(wallFid);
      }
      if (posVids.length >= 3) {
        const posWId = allocId(state, 'f');
        state.faces[posWId] = { id: posWId, vertexIds: posVids, isRootDeck: false, label: wf.label };
        createdFaceIds.push(posWId);
        modifiedSourceFaceIds.add(posWId);
      }
      splitCount += 1;
    }

    const cx = axis === 'x' ? coordMm : cr.crossCoord;
    const cz = axis === 'z' ? coordMm : cr.crossCoord;
    const ctrId = ensureWeldedVertex(cx, cr.troughY, cz);
    const rim0 = axis === 'x' ? cr.rimSpanMin : c0;
    const rim1 = axis === 'x' ? cr.rimSpanMax : c1;
    const crossA = axis === 'x' ? c0 : cr.rimSpanMin;
    const crossB = axis === 'x' ? c1 : cr.rimSpanMax;
    const cornerCoords: Array<[number, number]> = [
      [crossA, rim0],
      [crossB, rim0],
      [crossA, rim1],
      [crossB, rim1],
    ];
    for (const [kx, kz] of cornerCoords) {
      const kId = ensureWeldedVertex(kx, cr.rimY, kz);
      overrideCutMap.set(edgeVertexKey(kId, ctrId), true);
    }

    const minClearR = Math.hypot(halfW, halfPerpW) + 0.35;
    const cleanR = Number(Math.max(2, circleRadiusMm, minClearR).toFixed(2));
    const circId = allocId(state, 'c');
    state.cutouts.push({
      id: circId,
      cx: Number(cx.toFixed(2)),
      cz: Number(cz.toFixed(2)),
      radius: cleanR,
      label: `Chasm Ø${(cleanR * 2).toFixed(0)}`,
      center: [Number(cx.toFixed(3)), Number(cr.rimY.toFixed(3)), Number(cz.toFixed(3))],
      normal: [0, 1, 0],
      uAxis: [1, 0, 0],
      vAxis: [0, 0, 1],
      throughAll: true,
    });
  }

  insertCollinearSplitsOnAdjacentFaces(state, modifiedSourceFaceIds);

  // Prune orphaned vertices
  const usedV = new Set<string>();
  for (const f of Object.values(state.faces)) {
    for (const vid of f.vertexIds) usedV.add(vid);
  }
  for (const vid of Object.keys(state.vertices)) {
    if (!usedV.has(vid)) delete state.vertices[vid];
  }

  const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
  if ((rebuilt.slots ?? []).length > 0) {
    rebuilt.slots = (rebuilt.slots ?? []).filter(
      (s) => Boolean(rebuilt.edges[s.edgeId]) && Boolean(rebuilt.faces[s.faceId])
    );
  }
  rebuilt.deckHeight = getActualDeckY(rebuilt);

  return {
    state: rebuilt,
    splitCount,
    crossingCount: crossings.length,
    createdFaceIds,
  };
}

/**
 * Forms a Valley Grid (X × Y/Z components) across horizontal deck facet(s):
 * - Subdivides target facet(s) into `(countX + 1) × (countZ + 1)` fully editable sections.
 * - Each valley has 3 crease edges (left rim, `-depthMm` dropped trough, right rim) and 2 sloped walls.
 * - Miters crossing valley walls cleanly to the intersection trough vertex `(cx, troughY, cz)` and adds a
 *   circular relief cutout so unfolding yields 1 connected sheet, 0 overlaps, and 0 uncut loops.
 */
export function applyValleyGrid(
  prev: CompartmentMeshState,
  options: ValleyGridOptions
): {
  state: CompartmentMeshState;
  sectionFaceIds: string[];
  valleyFaceIds: string[];
  intersectionCount: number;
} {
  const { targetFaceIds, countX, countZ, widthMm, depthMm, circleRadiusMm, centerXs, centerZs } =
    options;
  const targets = resolveGridTargetFaces(prev, targetFaceIds);
  if (targets.length === 0 || (countX <= 0 && countZ <= 0)) {
    return { state: prev, sectionFaceIds: [], valleyFaceIds: [], intersectionCount: 0 };
  }

  const halfW = Math.max(1.0, widthMm * 0.5);
  const drop = Math.max(0.5, depthMm);
  const minClearR = halfW * Math.SQRT2 + 0.35;
  const cleanR = Number(Math.max(2.0, circleRadiusMm, minClearR).toFixed(2));
  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const spatialPool = new Map<string, string>();
  const keyOf = (x: number, y: number, z: number) =>
    `${Math.round(x * 100)}_${Math.round(y * 100)}_${Math.round(z * 100)}`;
  for (const v of Object.values(state.vertices)) {
    spatialPool.set(keyOf(v.x, v.y, v.z), v.id);
  }
  const ensurePt = (x: number, y: number, z: number): string => {
    const rx = Number(x.toFixed(3));
    const ry = Number(Math.max(0, y).toFixed(3));
    const rz = Number(z.toFixed(3));
    const k = keyOf(rx, ry, rz);
    const ex = spatialPool.get(k);
    if (ex && state.vertices[ex]) return ex;
    const id = allocId(state, 'v');
    state.vertices[id] = { id, x: rx, y: ry, z: rz };
    spatialPool.set(k, id);
    return id;
  };

  const sectionFaceIds: string[] = [];
  const valleyFaceIds: string[] = [];
  const touchedFaces = new Set<string>();
  let intersectionCount = 0;

  for (const face of targets) {
    const b = getFaceAxisBounds(state, face);
    const xs =
      centerXs && centerXs.length > 0
        ? centerXs.filter((c) => c - halfW > b.minX + 0.8 && c + halfW < b.maxX - 0.8).sort((u, v) => u - v)
        : computeEvenValleyCoords(b.minX, b.maxX, countX, halfW);
    const zs =
      centerZs && centerZs.length > 0
        ? centerZs.filter((c) => c - halfW > b.minZ + 0.8 && c + halfW < b.maxZ - 0.8).sort((u, v) => u - v)
        : computeEvenValleyCoords(b.minZ, b.maxZ, countZ, halfW);

    if (xs.length === 0 && zs.length === 0) continue;

    const surfY = (b.minY + b.maxY) * 0.5;
    const troughY = Number(Math.max(0, surfY - drop).toFixed(3));

    const secBandsX: Array<[number, number]> = [];
    let curX = b.minX;
    for (const cx of xs) {
      secBandsX.push([curX, cx - halfW]);
      curX = cx + halfW;
    }
    secBandsX.push([curX, b.maxX]);

    const secBandsZ: Array<[number, number]> = [];
    let curZ = b.minZ;
    for (const cz of zs) {
      secBandsZ.push([curZ, cz - halfW]);
      curZ = cz + halfW;
    }
    secBandsZ.push([curZ, b.maxZ]);

    delete state.faces[face.id];

    // 1. Flat editable section facets `(nx + 1) × (nz + 1)`
    for (let ix = 0; ix < secBandsX.length; ix++) {
      const [x0, x1] = secBandsX[ix];
      for (let iz = 0; iz < secBandsZ.length; iz++) {
        const [z0, z1] = secBandsZ[iz];
        const vTL = ensurePt(x0, surfY, z0);
        const vBL = ensurePt(x0, surfY, z1);
        const vBR = ensurePt(x1, surfY, z1);
        const vTR = ensurePt(x1, surfY, z0);
        const fid = ix === 0 && iz === 0 ? face.id : allocId(state, 'f');
        state.faces[fid] = {
          id: fid,
          vertexIds: [vTL, vBL, vBR, vTR],
          isRootDeck: Boolean(face.isRootDeck) && ix === 0 && iz === 0,
          label: `Sec ${ix + 1}-${iz + 1}`,
        };
        sectionFaceIds.push(fid);
        touchedFaces.add(fid);
      }
    }

    // 2. X-valley sloped walls (mitered cleanly to each Z-intersection trough center; all 3 valley edges remain fold creases)
    for (let i = 0; i < xs.length; i++) {
      const cx = xs[i];
      for (let iz = 0; iz < secBandsZ.length; iz++) {
        const [z0, z1] = secBandsZ[iz];
        const hasIntStart = iz > 0 && zs.length > 0;
        const hasIntEnd = iz < zs.length;
        const mzStartCoord = hasIntStart ? zs[iz - 1] : z0;
        const mzEndCoord = hasIntEnd ? zs[iz] : z1;

        const lx0 = ensurePt(cx - halfW, surfY, z0);
        const lx1 = ensurePt(cx - halfW, surfY, z1);
        const mx0 = ensurePt(cx, troughY, mzStartCoord);
        const mx1 = ensurePt(cx, troughY, mzEndCoord);
        const rx0 = ensurePt(cx + halfW, surfY, z0);
        const rx1 = ensurePt(cx + halfW, surfY, z1);

        const wfL = allocId(state, 'f');
        state.faces[wfL] = {
          id: wfL,
          vertexIds: [lx0, lx1, mx1, mx0],
          isRootDeck: false,
          label: `VX${i + 1} Slope L`,
        };
        const wfR = allocId(state, 'f');
        state.faces[wfR] = {
          id: wfR,
          vertexIds: [mx0, mx1, rx1, rx0],
          isRootDeck: false,
          label: `VX${i + 1} Slope R`,
        };
        valleyFaceIds.push(wfL, wfR);
        touchedFaces.add(wfL);
        touchedFaces.add(wfR);

        overrideCutMap.set(edgeVertexKey(lx0, lx1), false);
        overrideCutMap.set(edgeVertexKey(rx0, rx1), false);
        overrideCutMap.set(edgeVertexKey(mx0, mx1), false);
        if (hasIntStart) {
          overrideCutMap.set(edgeVertexKey(lx0, mx0), true);
          overrideCutMap.set(edgeVertexKey(rx0, mx0), true);
        }
        if (hasIntEnd) {
          overrideCutMap.set(edgeVertexKey(lx1, mx1), true);
          overrideCutMap.set(edgeVertexKey(rx1, mx1), true);
        }
      }
    }

    // 3. Z-valley sloped walls (mitered cleanly to each X-intersection trough center; all 3 valley edges remain fold creases)
    for (let j = 0; j < zs.length; j++) {
      const cz = zs[j];
      for (let ix = 0; ix < secBandsX.length; ix++) {
        const [x0, x1] = secBandsX[ix];
        const hasIntStart = ix > 0 && xs.length > 0;
        const hasIntEnd = ix < xs.length;
        const mxStartCoord = hasIntStart ? xs[ix - 1] : x0;
        const mxEndCoord = hasIntEnd ? xs[ix] : x1;

        const bz0 = ensurePt(x0, surfY, cz - halfW);
        const bz1 = ensurePt(x1, surfY, cz - halfW);
        const mz0 = ensurePt(mxStartCoord, troughY, cz);
        const mz1 = ensurePt(mxEndCoord, troughY, cz);
        const fz0 = ensurePt(x0, surfY, cz + halfW);
        const fz1 = ensurePt(x1, surfY, cz + halfW);

        const wfB = allocId(state, 'f');
        state.faces[wfB] = {
          id: wfB,
          vertexIds: [bz0, mz0, mz1, bz1],
          isRootDeck: false,
          label: `VZ${j + 1} Slope B`,
        };
        const wfF = allocId(state, 'f');
        state.faces[wfF] = {
          id: wfF,
          vertexIds: [mz0, fz0, fz1, mz1],
          isRootDeck: false,
          label: `VZ${j + 1} Slope F`,
        };
        valleyFaceIds.push(wfB, wfF);
        touchedFaces.add(wfB);
        touchedFaces.add(wfF);

        overrideCutMap.set(edgeVertexKey(bz0, bz1), false);
        overrideCutMap.set(edgeVertexKey(mz0, mz1), false);
        overrideCutMap.set(edgeVertexKey(fz0, fz1), false);
        if (hasIntStart) {
          overrideCutMap.set(edgeVertexKey(bz0, mz0), true);
          overrideCutMap.set(edgeVertexKey(fz0, mz0), true);
        }
        if (hasIntEnd) {
          overrideCutMap.set(edgeVertexKey(bz1, mz1), true);
          overrideCutMap.set(edgeVertexKey(fz1, mz1), true);
        }
      }
    }

    // 4. Circular cuts at all X × Z valley intersections
    for (const cx of xs) {
      for (const cz of zs) {
        const cid = allocId(state, 'c');
        state.cutouts.push({
          id: cid,
          cx: Number(cx.toFixed(2)),
          cz: Number(cz.toFixed(2)),
          radius: cleanR,
          label: `Grid Ø${(cleanR * 2).toFixed(0)}`,
          center: [Number(cx.toFixed(3)), Number(surfY.toFixed(3)), Number(cz.toFixed(3))],
          normal: [0, 1, 0],
          uAxis: [1, 0, 0],
          vAxis: [0, 0, 1],
          throughAll: true,
        });
        intersectionCount += 1;
      }
    }
  }

  if (sectionFaceIds.length === 0) {
    return { state: prev, sectionFaceIds: [], valleyFaceIds: [], intersectionCount: 0 };
  }

  insertCollinearSplitsOnAdjacentFaces(state, touchedFaces);

  const usedV = new Set<string>();
  for (const f of Object.values(state.faces)) {
    for (const vid of f.vertexIds) usedV.add(vid);
  }
  for (const vid of Object.keys(state.vertices)) {
    if (!usedV.has(vid)) delete state.vertices[vid];
  }

  const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
  if ((rebuilt.slots ?? []).length > 0) {
    rebuilt.slots = (rebuilt.slots ?? []).filter(
      (s) => Boolean(rebuilt.edges[s.edgeId]) && Boolean(rebuilt.faces[s.faceId])
    );
  }
  rebuilt.deckHeight = getActualDeckY(rebuilt);

  return {
    state: rebuilt,
    sectionFaceIds,
    valleyFaceIds,
    intersectionCount,
  };
}

/* ========================================================================== */
/* Vertex Corner & Sharp Wedge Edge Rounding / Chamfer Tool                   */
/* ========================================================================== */

export type CornerFilletMode = 'fillet' | 'chamfer';

export interface CornerFilletOptions {
  mode: CornerFilletMode;
  radiusMm: number;
  segments?: number;
  faceId?: string;
}

export interface VertexCornerPreviewData {
  ok: boolean;
  vertexId: string;
  faceId: string;
  t1: Vec3;
  t2: Vec3;
  arcPoints: Vec3[];
  normal: Vec3;
}

export interface WedgeEdgeFilletPreviewData {
  ok: boolean;
  kind: 'wedge' | 'boundary';
  edgeId: string;
  arcProfiles: Vec3[][];
  stripLines: Array<{ a: Vec3; b: Vec3 }>;
  cornerPreviews?: VertexCornerPreviewData[];
}

function computeCornerArcGeometryOnFace(
  state: CompartmentMeshState,
  face: CompartmentFace,
  vertexId: string,
  opts: CornerFilletOptions
): {
  ok: boolean;
  idx: number;
  pId: string;
  qId: string;
  t1: Vec3;
  t2: Vec3;
  arcInteriorPoints: Vec3[];
  normal: Vec3;
} {
  const empty = {
    ok: false,
    idx: -1,
    pId: '',
    qId: '',
    t1: { x: 0, y: 0, z: 0 },
    t2: { x: 0, y: 0, z: 0 },
    arcInteriorPoints: [],
    normal: { x: 0, y: 1, z: 0 },
  };
  const vids = face.vertexIds;
  const n = vids.length;
  const idx = vids.indexOf(vertexId);
  if (idx < 0 || n < 3) return empty;

  const pId = vids[(idx - 1 + n) % n];
  const qId = vids[(idx + 1) % n];
  const v = state.vertices[vertexId];
  const vp = state.vertices[pId];
  const vq = state.vertices[qId];
  if (!v || !vp || !vq) return empty;

  const d1 = { x: vp.x - v.x, y: vp.y - v.y, z: vp.z - v.z };
  const d2 = { x: vq.x - v.x, y: vq.y - v.y, z: vq.z - v.z };
  const l1 = Math.hypot(d1.x, d1.y, d1.z);
  const l2 = Math.hypot(d2.x, d2.y, d2.z);
  if (l1 < 0.5 || l2 < 0.5) return empty;

  const u1 = { x: d1.x / l1, y: d1.y / l1, z: d1.z / l1 };
  const u2 = { x: d2.x / l2, y: d2.y / l2, z: d2.z / l2 };
  const dot = Math.max(-0.9999, Math.min(0.9999, dotVec3(u1, u2)));
  const theta = Math.acos(dot);
  if (theta < 0.08 || Math.abs(theta - Math.PI) < 0.05) return empty;

  const basis = computeFaceBasis3D(state, face);
  const halfTheta = theta * 0.5;
  const rawSetback =
    opts.mode === 'chamfer'
      ? Math.max(0.4, opts.radiusMm)
      : Math.max(0.4, opts.radiusMm) / Math.tan(halfTheta);
  const setback = Math.min(rawSetback, Math.min(l1, l2) * 0.46);
  if (setback < 0.2) return empty;

  const t1: Vec3 = {
    x: v.x + u1.x * setback,
    y: v.y + u1.y * setback,
    z: v.z + u1.z * setback,
  };
  const t2: Vec3 = {
    x: v.x + u2.x * setback,
    y: v.y + u2.y * setback,
    z: v.z + u2.z * setback,
  };

  if (opts.mode === 'chamfer') {
    return { ok: true, idx, pId, qId, t1, t2, arcInteriorPoints: [], normal: basis.normal };
  }

  const rEff = setback * Math.tan(halfTheta);
  const bisRaw = { x: u1.x + u2.x, y: u1.y + u2.y, z: u1.z + u2.z };
  const bisLen = Math.hypot(bisRaw.x, bisRaw.y, bisRaw.z);
  if (bisLen < 1e-5) return empty;
  const bis = { x: bisRaw.x / bisLen, y: bisRaw.y / bisLen, z: bisRaw.z / bisLen };
  const vcDist = Math.hypot(setback, rEff);
  const center: Vec3 = {
    x: v.x + bis.x * vcDist,
    y: v.y + bis.y * vcDist,
    z: v.z + bis.z * vcDist,
  };

  // Construct local arc frame spanned by r1 = t1 - center and orthogonal rPerp in the face plane
  const r1 = { x: t1.x - center.x, y: t1.y - center.y, z: t1.z - center.z };
  const r2 = { x: t2.x - center.x, y: t2.y - center.y, z: t2.z - center.z };
  const r1Len = Math.hypot(r1.x, r1.y, r1.z) || 1;
  const axX = { x: r1.x / r1Len, y: r1.y / r1Len, z: r1.z / r1Len };
  let axY = crossVec3(basis.normal, axX);
  const axYLen = Math.hypot(axY.x, axY.y, axY.z) || 1;
  axY = { x: axY.x / axYLen, y: axY.y / axYLen, z: axY.z / axYLen };
  const x2 = dotVec3(r2, axX);
  const y2 = dotVec3(r2, axY);
  const endAng = Math.atan2(y2, x2);

  const segs = Math.max(2, Math.min(16, Math.round(opts.segments ?? 6)));
  const arcInteriorPoints: Vec3[] = [];
  for (let k = 1; k < segs; k++) {
    const ang = (k / segs) * endAng;
    arcInteriorPoints.push({
      x: center.x + (axX.x * Math.cos(ang) + axY.x * Math.sin(ang)) * rEff,
      y: center.y + (axX.y * Math.cos(ang) + axY.y * Math.sin(ang)) * rEff,
      z: center.z + (axX.z * Math.cos(ang) + axY.z * Math.sin(ang)) * rEff,
    });
  }

  return { ok: true, idx, pId, qId, t1, t2, arcInteriorPoints, normal: basis.normal };
}

export function computeVertexFilletPreview(
  state: CompartmentMeshState,
  vertexId: string,
  opts: CornerFilletOptions
): VertexCornerPreviewData | null {
  const incident = Object.values(state.faces).filter((f) => f.vertexIds.includes(vertexId));
  if (incident.length === 0) return null;
  if (incident.length > 1) {
    const baseN = computeFaceBasis3D(state, incident[0]).normal;
    const allCoplanar = incident.every((f) => dotVec3(baseN, computeFaceBasis3D(state, f).normal) > 0.99);
    if (!allCoplanar && !opts.faceId) return null;
    if (allCoplanar) {
      const boundaryEdges = Object.values(state.edges).filter(
        (e) => (e.v0 === vertexId || e.v1 === vertexId) && e.faceIds.length === 1
      );
      if (boundaryEdges.length !== 2) return null;
      const faceA = state.faces[boundaryEdges[0].faceIds[0]];
      const faceB = state.faces[boundaryEdges[1].faceIds[0]];
      if (faceA && faceB && faceA.id !== faceB.id) {
        const other0 = boundaryEdges[0].v0 === vertexId ? boundaryEdges[0].v1 : boundaryEdges[0].v0;
        const other1 = boundaryEdges[1].v0 === vertexId ? boundaryEdges[1].v1 : boundaryEdges[1].v0;
        const syntheticFace: CompartmentFace = {
          id: '__coplanar_corner__',
          vertexIds: [other0, vertexId, other1],
        };
        const tempState: CompartmentMeshState = {
          ...state,
          faces: { ...state.faces, __coplanar_corner__: syntheticFace },
        };
        const res = computeCornerArcGeometryOnFace(tempState, syntheticFace, vertexId, opts);
        if (!res.ok) return null;
        return {
          ok: true,
          vertexId,
          faceId: faceA.id,
          t1: res.t1,
          t2: res.t2,
          arcPoints: [res.t1, ...res.arcInteriorPoints, res.t2],
          normal: res.normal,
        };
      }
    }
  }
  const face =
    (opts.faceId ? incident.find((f) => f.id === opts.faceId) : undefined) ?? incident[0];
  const res = computeCornerArcGeometryOnFace(state, face, vertexId, opts);
  if (!res.ok) return null;
  return {
    ok: true,
    vertexId,
    faceId: face.id,
    t1: res.t1,
    t2: res.t2,
    arcPoints: [res.t1, ...res.arcInteriorPoints, res.t2],
    normal: res.normal,
  };
}

/**
 * Rounds (Fillet) or bevels (Chamfer) a sharp vertex corner in true mesh topology.
 * Handles single-face corners and coplanar split corners seamlessly.
 */
export function filletOrChamferVertex(
  prev: CompartmentMeshState,
  vertexId: string,
  opts: CornerFilletOptions
): { state: CompartmentMeshState; ok: boolean } {
  const v = prev.vertices[vertexId];
  if (!v) return { state: prev, ok: false };
  const incident = Object.values(prev.faces).filter((f) => f.vertexIds.includes(vertexId));
  if (incident.length === 0) return { state: prev, ok: false };

  // Handle coplanar multi-face seam corners by merging coplanar seam or picking primary boundary face
  const primaryFace =
    (opts.faceId ? incident.find((f) => f.id === opts.faceId) : undefined) ?? incident[0];

  if (incident.length > 1) {
    // Check if all incident faces are strictly coplanar (e.g. loop-cut flat corner)
    const baseN = computeFaceBasis3D(prev, incident[0]).normal;
    const allCoplanar = incident.every((f) => dotVec3(baseN, computeFaceBasis3D(prev, f).normal) > 0.99);
    if (!allCoplanar && !opts.faceId) {
      // Corner sits on a 3D folded crease: bevel/round only if faceId is specified or if all faces round cleanly
      return { state: prev, ok: false };
    }
    if (allCoplanar) {
      const boundaryEdges = Object.values(prev.edges).filter(
        (e) => (e.v0 === vertexId || e.v1 === vertexId) && e.faceIds.length === 1
      );
      if (boundaryEdges.length !== 2) {
        return { state: prev, ok: false };
      }
      const faceA = prev.faces[boundaryEdges[0].faceIds[0]];
      const faceB = prev.faces[boundaryEdges[1].faceIds[0]];
      if (faceA && faceB && faceA.id === faceB.id) {
        return applySingleFaceVertexFillet(prev, faceA.id, vertexId, opts);
      }
      if (!faceA || !faceB) {
        return { state: prev, ok: false };
      }
      // Coplanar split faces meet at this boundary corner: compute one unified arc across both outer edges
      // and weld every shared interior seam vertex cleanly so interior creases NEVER break into cut lines!
      const other0 = boundaryEdges[0].v0 === vertexId ? boundaryEdges[0].v1 : boundaryEdges[0].v0;
      const other1 = boundaryEdges[1].v0 === vertexId ? boundaryEdges[1].v1 : boundaryEdges[1].v0;
      const pOuter = prev.vertices[other0];
      const qOuter = prev.vertices[other1];
      if (!pOuter || !qOuter) {
        return { state: prev, ok: false };
      }
      const incidentLens: number[] = [];
      for (const f of incident) {
        const iV = f.vertexIds.indexOf(vertexId);
        if (iV < 0) continue;
        const vPrev = prev.vertices[f.vertexIds[(iV - 1 + f.vertexIds.length) % f.vertexIds.length]];
        const vNext = prev.vertices[f.vertexIds[(iV + 1) % f.vertexIds.length]];
        if (vPrev) incidentLens.push(Math.hypot(vPrev.x - v.x, vPrev.y - v.y, vPrev.z - v.z));
        if (vNext) incidentLens.push(Math.hypot(vNext.x - v.x, vNext.y - v.y, vNext.z - v.z));
      }
      const minEdgeLen = Math.min(...incidentLens);
      const syntheticFace: CompartmentFace = {
        id: '__coplanar_corner__',
        vertexIds: [other0, vertexId, other1],
      };
      const tempState: CompartmentMeshState = {
        ...prev,
        faces: { ...prev.faces, __coplanar_corner__: syntheticFace },
      };
      const arc = computeCornerArcGeometryOnFace(tempState, syntheticFace, vertexId, {
        ...opts,
        radiusMm: Math.min(opts.radiusMm, Math.max(0.4, minEdgeLen * 0.44)),
      });
      if (!arc.ok) {
        return { state: prev, ok: false };
      }
      const state = cloneCompartmentState(prev);
      const overrideCutMap = new Map<string, boolean>();
      for (const e of Object.values(state.edges)) {
        overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
      }
      const arcPts = [arc.t1, ...arc.arcInteriorPoints, arc.t2];
      const axU = normalizeVec3({
        x: pOuter.x - v.x,
        y: pOuter.y - v.y,
        z: pOuter.z - v.z,
      });
      const axV = normalizeVec3(crossVec3(baseN, axU));
      const to2D = (p: Vec3): Vec2 => {
        const d = { x: p.x - v.x, y: p.y - v.y, z: p.z - v.z };
        return { x: dotVec3(d, axU), y: dotVec3(d, axV) };
      };
      const poly2D = arcPts.map(to2D);
      const polyAngle = (pt2: Vec2) => Math.atan2(pt2.y, pt2.x);
      const aStart = polyAngle(poly2D[0]);
      const aEnd = polyAngle(poly2D[poly2D.length - 1]);
      const signedSpan = Math.atan2(Math.sin(aEnd - aStart), Math.cos(aEnd - aStart));
      const arcParamOf = (pt2: Vec2): number => {
        const ang = polyAngle(pt2);
        const d = Math.atan2(Math.sin(ang - aStart), Math.cos(ang - aStart));
        return signedSpan !== 0 ? d / signedSpan : 0;
      };

      const pushPt = (p: Vec3): string => {
        const id = allocId(state, 'v');
        state.vertices[id] = {
          id,
          x: Number(p.x.toFixed(3)),
          y: Number(p.y.toFixed(3)),
          z: Number(p.z.toFixed(3)),
        };
        return id;
      };

      const arcIds = arcPts.map(pushPt);
      const raySplitByNeighbor = new Map<string, { vid: string; param: number }>();
      raySplitByNeighbor.set(other0, { vid: arcIds[0], param: 0 });
      raySplitByNeighbor.set(other1, { vid: arcIds[arcIds.length - 1], param: 1 });

      // Intersect every shared interior ray (vertexId -> innerNeighbor) with the corner arc/chamfer polyline
      const interiorEdges = Object.values(prev.edges).filter(
        (e) => (e.v0 === vertexId || e.v1 === vertexId) && e.faceIds.length > 1
      );
      for (const ie of interiorEdges) {
        const nbId = ie.v0 === vertexId ? ie.v1 : ie.v0;
        const nbPt = prev.vertices[nbId];
        if (!nbPt) continue;
        const r2 = to2D(nbPt);
        const rLen = Math.hypot(r2.x, r2.y);
        if (rLen < 1e-5) continue;
        const rx = r2.x / rLen;
        const ry = r2.y / rLen;
        let hitPt: Vec3 = arcPts[Math.floor(arcPts.length * 0.5)];
        let hitParam = 0.5;
        for (let k = 0; k < poly2D.length - 1; k++) {
          const s0 = poly2D[k];
          const s1 = poly2D[k + 1];
          const sx = s1.x - s0.x;
          const sy = s1.y - s0.y;
          const det = rx * (-sy) - ry * (-sx);
          if (Math.abs(det) < 1e-7) continue;
          const uSeg = (rx * (-s0.y) - ry * (-s0.x)) / det;
          const sRay = (s0.x * (-sy) - s0.y * (-sx)) / det;
          if (sRay > 0 && uSeg >= -1e-4 && uSeg <= 1 + 1e-4) {
            const tc = Math.max(0, Math.min(1, uSeg));
            hitPt = {
              x: arcPts[k].x + (arcPts[k + 1].x - arcPts[k].x) * tc,
              y: arcPts[k].y + (arcPts[k + 1].y - arcPts[k].y) * tc,
              z: arcPts[k].z + (arcPts[k + 1].z - arcPts[k].z) * tc,
            };
            hitParam = arcParamOf(to2D(hitPt));
            break;
          }
        }
        const midVid = pushPt(hitPt);
        raySplitByNeighbor.set(nbId, { vid: midVid, param: hitParam });
        overrideCutMap.set(edgeVertexKey(midVid, nbId), ie.isCut);
      }

      const arcWithParams = arcIds.map((id, k) => ({
        id,
        param: arcParamOf(poly2D[k]),
      }));

      for (const fOrig of incident) {
        const fMut = state.faces[fOrig.id];
        if (!fMut) continue;
        const iV = fMut.vertexIds.indexOf(vertexId);
        if (iV < 0) continue;
        const nF = fMut.vertexIds.length;
        const pId = fMut.vertexIds[(iV - 1 + nF) % nF];
        const qId = fMut.vertexIds[(iV + 1) % nF];
        const sEntry = raySplitByNeighbor.get(pId);
        const eEntry = raySplitByNeighbor.get(qId);
        if (!sEntry || !eEntry) continue;

        const lo = Math.min(sEntry.param, eEntry.param) + 1e-4;
        const hi = Math.max(sEntry.param, eEntry.param) - 1e-4;
        const mids = arcWithParams
          .filter((ap) => ap.param > lo && ap.param < hi)
          .sort((a, b) =>
            sEntry.param <= eEntry.param ? a.param - b.param : b.param - a.param
          )
          .map((ap) => ap.id);
        const chain =
          sEntry.vid === eEntry.vid
            ? [sEntry.vid]
            : [sEntry.vid, ...mids, eEntry.vid];
        fMut.vertexIds = [
          ...fMut.vertexIds.slice(0, iV),
          ...chain,
          ...fMut.vertexIds.slice(iV + 1),
        ];
      }

      delete state.vertices[vertexId];
      const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
      rebuilt.deckHeight = getActualDeckY(rebuilt);
      return { state: rebuilt, ok: true };
    }
  }

  return applySingleFaceVertexFillet(prev, primaryFace.id, vertexId, opts);
}

function applySingleFaceVertexFillet(
  prev: CompartmentMeshState,
  faceId: string,
  vertexId: string,
  opts: CornerFilletOptions
): { state: CompartmentMeshState; ok: boolean } {
  const face = prev.faces[faceId];
  if (!face) return { state: prev, ok: false };
  const arc = computeCornerArcGeometryOnFace(prev, face, vertexId, opts);
  if (!arc.ok) return { state: prev, ok: false };

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const prevEdgeCut = overrideCutMap.get(edgeVertexKey(arc.pId, vertexId)) ?? true;
  const nextEdgeCut = overrideCutMap.get(edgeVertexKey(vertexId, arc.qId)) ?? true;

  const newVids: string[] = [];
  const pushPt = (p: Vec3): string => {
    const id = allocId(state, 'v');
    state.vertices[id] = {
      id,
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
    };
    return id;
  };

  const t1Id = pushPt(arc.t1);
  newVids.push(t1Id);
  for (const midPt of arc.arcInteriorPoints) {
    newVids.push(pushPt(midPt));
  }
  const t2Id = pushPt(arc.t2);
  newVids.push(t2Id);

  overrideCutMap.set(edgeVertexKey(arc.pId, t1Id), prevEdgeCut);
  overrideCutMap.set(edgeVertexKey(t2Id, arc.qId), nextEdgeCut);
  for (let i = 0; i < newVids.length - 1; i++) {
    overrideCutMap.set(edgeVertexKey(newVids[i], newVids[i + 1]), true);
  }

  const targetFace = state.faces[faceId];
  const replaced: string[] = [];
  for (let i = 0; i < targetFace.vertexIds.length; i++) {
    if (i === arc.idx) replaced.push(...newVids);
    else replaced.push(targetFace.vertexIds[i]);
  }
  targetFace.vertexIds = replaced;

  // Split any adjacent faces sharing prevEdge (pId, vertexId) or nextEdge (vertexId, qId)
  // collinearly at t1Id / t2Id so folded valley creases NEVER break into detached islands!
  const insertCollinearOnEdge = (vA: string, vB: string, splitVid: string) => {
    for (const other of Object.values(state.faces)) {
      if (other.id === faceId) continue;
      const vids = other.vertexIds;
      const len = vids.length;
      if (len < 3 || vids.includes(splitVid)) continue;
      for (let i = 0; i < len; i++) {
        const a = vids[i];
        const b = vids[(i + 1) % len];
        if ((a === vA && b === vB) || (a === vB && b === vA)) {
          other.vertexIds = [...vids.slice(0, i + 1), splitVid, ...vids.slice(i + 1)];
          break;
        }
      }
    }
  };
  if (prevEdgeCut === false || (prev.edges[`e_${edgeVertexKey(arc.pId, vertexId)}`]?.faceIds.length ?? 0) > 1) {
    insertCollinearOnEdge(arc.pId, vertexId, t1Id);
    overrideCutMap.set(edgeVertexKey(t1Id, vertexId), prevEdgeCut);
  }
  if (nextEdgeCut === false || (prev.edges[`e_${edgeVertexKey(vertexId, arc.qId)}`]?.faceIds.length ?? 0) > 1) {
    insertCollinearOnEdge(vertexId, arc.qId, t2Id);
    overrideCutMap.set(edgeVertexKey(vertexId, t2Id), nextEdgeCut);
  }

  const stillUsed = Object.values(state.faces).some((f) => f.vertexIds.includes(vertexId));
  if (!stillUsed) delete state.vertices[vertexId];

  const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
  rebuilt.deckHeight = getActualDeckY(rebuilt);
  return { state: rebuilt, ok: true };
}

function computeWedgeEdgeCylinderData(
  state: CompartmentMeshState,
  edge: CompartmentEdge,
  opts: CornerFilletOptions
): {
  ok: boolean;
  fA: CompartmentFace;
  fB: CompartmentFace;
  aIdx0: number;
  aIdx1: number;
  bIdx0: number;
  bIdx1: number;
  a0: Vec3;
  a1: Vec3;
  b0: Vec3;
  b1: Vec3;
  arc0: Vec3[];
  arc1: Vec3[];
  nA: Vec3;
  nB: Vec3;
  setbackA: number;
  setbackB: number;
} | null {
  if (edge.faceIds.length !== 2 || edge.isCut) return null;
  const fA = state.faces[edge.faceIds[0]];
  const fB = state.faces[edge.faceIds[1]];
  if (!fA || !fB || fA.vertexIds.length < 3 || fB.vertexIds.length < 3) return null;

  const dihedral = getEdgeDihedralRad(state, edge);
  if (dihedral === null || dihedral <= COPLANAR_ANGLE_RAD || dihedral > Math.PI - 0.05) {
    return null;
  }

  // Find ordered direction along edge in fA: let p0 -> p1 follow fA's cyclic order
  const aVids = fA.vertexIds;
  const nA = aVids.length;
  let idx0 = aVids.indexOf(edge.v0);
  let idx1 = aVids.indexOf(edge.v1);
  if (idx0 < 0 || idx1 < 0) return null;
  let vStartId = edge.v0;
  let vEndId = edge.v1;
  if (idx1 === (idx0 + 1) % nA) {
    vStartId = edge.v0;
    vEndId = edge.v1;
  } else if (idx0 === (idx1 + 1) % nA) {
    vStartId = edge.v1;
    vEndId = edge.v0;
    [idx0, idx1] = [idx1, idx0];
  } else {
    return null;
  }

  const bIdx0 = fB.vertexIds.indexOf(vStartId);
  const bIdx1 = fB.vertexIds.indexOf(vEndId);
  if (bIdx0 < 0 || bIdx1 < 0) return null;

  const vS = state.vertices[vStartId];
  const vE = state.vertices[vEndId];
  if (!vS || !vE) return null;

  const basisA = computeFaceBasis3D(state, fA);
  const basisB = computeFaceBasis3D(state, fB);
  const normA = basisA.normal;
  let normB = basisB.normal;
  // Ensure consistent outward orientation when comparing dihedral if user inverted a single face
  const eVec = { x: vE.x - vS.x, y: vE.y - vS.y, z: vE.z - vS.z };
  const eLen = Math.hypot(eVec.x, eVec.y, eVec.z);
  if (eLen < 0.5) return null;
  const eDir = { x: eVec.x / eLen, y: eVec.y / eLen, z: eVec.z / eLen };

  // Side neighbor vertices in fA and fB extending away from vStartId and vEndId
  const aPrevId = aVids[(idx0 - 1 + nA) % nA];
  const aNextId = aVids[(idx1 + 1) % nA];
  const nB = fB.vertexIds.length;
  const bBefore0 = fB.vertexIds[(bIdx0 - 1 + nB) % nB];
  const bAfter0 = fB.vertexIds[(bIdx0 + 1) % nB];
  const bSide0Id = bBefore0 === vEndId ? bAfter0 : bBefore0;
  const bBefore1 = fB.vertexIds[(bIdx1 - 1 + nB) % nB];
  const bAfter1 = fB.vertexIds[(bIdx1 + 1) % nB];
  const bSide1Id = bBefore1 === vStartId ? bAfter1 : bBefore1;

  const vaP = state.vertices[aPrevId];
  const vaN = state.vertices[aNextId];
  const vb0 = state.vertices[bSide0Id];
  const vb1 = state.vertices[bSide1Id];
  if (!vaP || !vaN || !vb0 || !vb1) return null;

  const slideAlong = (origin: CompartmentVertex, target: CompartmentVertex, normalDist: number): { pt: Vec3; maxAllowed: number } => {
    const dir = { x: target.x - origin.x, y: target.y - origin.y, z: target.z - origin.z };
    const len = Math.hypot(dir.x, dir.y, dir.z);
    if (len < 0.4) return { pt: { x: origin.x, y: origin.y, z: origin.z }, maxAllowed: 0 };
    const u = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    // Component of u perpendicular to edge direction eDir
    const alongE = dotVec3(u, eDir);
    const perpSin = Math.sqrt(Math.max(0.04, 1 - alongE * alongE));
    const slideDist = Math.min(normalDist / perpSin, len * 0.44);
    return {
      pt: {
        x: origin.x + u.x * slideDist,
        y: origin.y + u.y * slideDist,
        z: origin.z + u.z * slideDist,
      },
      maxAllowed: len * perpSin * 0.44,
    };
  };

  const tanHalf = Math.tan(dihedral * 0.5);
  const desiredSetback =
    opts.mode === 'chamfer'
      ? Math.max(0.4, opts.radiusMm)
      : Math.max(0.4, opts.radiusMm) * tanHalf;

  const capA0 = slideAlong(vS, vaP, desiredSetback).maxAllowed;
  const capA1 = slideAlong(vE, vaN, desiredSetback).maxAllowed;
  const capB0 = slideAlong(vS, vb0, desiredSetback).maxAllowed;
  const capB1 = slideAlong(vE, vb1, desiredSetback).maxAllowed;
  const safeSetback = Math.min(desiredSetback, capA0, capA1, capB0, capB1);
  if (safeSetback < 0.25) return null;

  const a0 = slideAlong(vS, vaP, safeSetback).pt;
  const a1 = slideAlong(vE, vaN, safeSetback).pt;
  const b0 = slideAlong(vS, vb0, safeSetback).pt;
  const b1 = slideAlong(vE, vb1, safeSetback).pt;

  const segs = opts.mode === 'chamfer' ? 1 : Math.max(2, Math.min(14, Math.round(opts.segments ?? 5)));
  const rEff = safeSetback / Math.max(0.05, tanHalf);

  const buildArcBetween = (pA: Vec3, pB: Vec3, cornerPt: CompartmentVertex): Vec3[] => {
    if (segs <= 1) return [pA, pB];
    const inMid = normalizeVec3({
      x: (pA.x - cornerPt.x) + (pB.x - cornerPt.x),
      y: (pA.y - cornerPt.y) + (pB.y - cornerPt.y),
      z: (pA.z - cornerPt.z) + (pB.z - cornerPt.z),
    });
    // Bisector distance from corner edge to cylinder centerline = R / cos(dihedral/2)
    const cosHalf = Math.max(0.15, Math.cos(dihedral * 0.5));
    const centerDist = rEff / cosHalf;
    const cylCenter = {
      x: cornerPt.x + inMid.x * centerDist,
      y: cornerPt.y + inMid.y * centerDist,
      z: cornerPt.z + inMid.z * centerDist,
    };
    const rA = { x: pA.x - cylCenter.x, y: pA.y - cylCenter.y, z: pA.z - cylCenter.z };
    const rB = { x: pB.x - cylCenter.x, y: pB.y - cylCenter.y, z: pB.z - cylCenter.z };
    const rALen = Math.hypot(rA.x, rA.y, rA.z) || 1;
    const axX = { x: rA.x / rALen, y: rA.y / rALen, z: rA.z / rALen };
    // Orthogonalize rB in plane perpendicular to eDir
    const rBdE = dotVec3(rB, eDir);
    const rBProj = { x: rB.x - rBdE * eDir.x, y: rB.y - rBdE * eDir.y, z: rB.z - rBdE * eDir.z };
    const rBProjDotX = dotVec3(rBProj, axX);
    const orthRaw = {
      x: rBProj.x - rBProjDotX * axX.x,
      y: rBProj.y - rBProjDotX * axX.y,
      z: rBProj.z - rBProjDotX * axX.z,
    };
    const orthLen = Math.hypot(orthRaw.x, orthRaw.y, orthRaw.z);
    if (orthLen < 1e-5) return [pA, pB];
    const axY = { x: orthRaw.x / orthLen, y: orthRaw.y / orthLen, z: orthRaw.z / orthLen };
    const angMax = Math.atan2(dotVec3(rBProj, axY), rBProjDotX);
    const rArc = (rALen + Math.hypot(rBProj.x, rBProj.y, rBProj.z)) * 0.5;
    const pts: Vec3[] = [pA];
    for (let k = 1; k < segs; k++) {
      const t = k / segs;
      const ang = angMax * t;
      const along = eDir;
      const eDrift = dotVec3({ x: pB.x - pA.x, y: pB.y - pA.y, z: pB.z - pA.z }, along) * t;
      const basePt = {
        x: cylCenter.x + (axX.x * Math.cos(ang) + axY.x * Math.sin(ang)) * rArc + along.x * eDrift,
        y: cylCenter.y + (axX.y * Math.cos(ang) + axY.y * Math.sin(ang)) * rArc + along.y * eDrift,
        z: cylCenter.z + (axX.z * Math.cos(ang) + axY.z * Math.sin(ang)) * rArc + along.z * eDrift,
      };
      pts.push(basePt);
    }
    pts.push(pB);
    return pts;
  };

  if (dotVec3(normA, normB) < -0.99) normB = { x: -normB.x, y: -normB.y, z: -normB.z };

  return {
    ok: true,
    fA,
    fB,
    aIdx0: idx0,
    aIdx1: idx1,
    bIdx0,
    bIdx1,
    a0,
    a1,
    b0,
    b1,
    arc0: buildArcBetween(a0, b0, vS),
    arc1: buildArcBetween(a1, b1, vE),
    nA: normA,
    nB: normB,
    setbackA: safeSetback,
    setbackB: safeSetback,
  };
}

export function computeWedgeEdgeFilletPreview(
  state: CompartmentMeshState,
  edgeId: string,
  opts: CornerFilletOptions
): WedgeEdgeFilletPreviewData | null {
  const edge = state.edges[edgeId];
  if (!edge) return null;

  if (edge.faceIds.length === 1) {
    const c0 = computeVertexFilletPreview(state, edge.v0, { ...opts, faceId: edge.faceIds[0] });
    const c1 = computeVertexFilletPreview(state, edge.v1, { ...opts, faceId: edge.faceIds[0] });
    const previews: VertexCornerPreviewData[] = [];
    if (c0) previews.push(c0);
    if (c1) previews.push(c1);
    if (previews.length === 0) return null;
    return {
      ok: true,
      kind: 'boundary',
      edgeId,
      arcProfiles: previews.map((p) => p.arcPoints),
      stripLines: [],
      cornerPreviews: previews,
    };
  }

  const data = computeWedgeEdgeCylinderData(state, edge, opts);
  if (!data) return null;
  const stripLines: Array<{ a: Vec3; b: Vec3 }> = [];
  for (let k = 0; k < data.arc0.length; k++) {
    stripLines.push({ a: data.arc0[k], b: data.arc1[k] });
  }
  return {
    ok: true,
    kind: 'wedge',
    edgeId,
    arcProfiles: [data.arc0, data.arc1],
    stripLines,
  };
}

/**
 * Rounds (Fillet) or bevels (Chamfer) a sharp 3D wedge edge (2 non-coplanar faces)
 * or both corners of a sharp boundary edge (1 face).
 */
export function filletOrChamferWedgeEdge(
  prev: CompartmentMeshState,
  edgeId: string,
  opts: CornerFilletOptions
): { state: CompartmentMeshState; ok: boolean; newFaceIds: string[] } {
  const edge = prev.edges[edgeId];
  if (!edge) return { state: prev, ok: false, newFaceIds: [] };

  // Boundary edge: round/chamfer both endpoint corners on the owning face
  if (edge.faceIds.length === 1) {
    const fId = edge.faceIds[0];
    const v0 = prev.vertices[edge.v0];
    const v1 = prev.vertices[edge.v1];
    if (!v0 || !v1) return { state: prev, ok: false, newFaceIds: [] };
    const edgeLen = Math.hypot(v1.x - v0.x, v1.y - v0.y, v1.z - v0.z);
    const clampedOpts: CornerFilletOptions = {
      ...opts,
      radiusMm: Math.min(opts.radiusMm, Math.max(0.4, edgeLen * 0.42)),
      faceId: fId,
    };
    let working = prev;
    let changed = false;
    const r0 = filletOrChamferVertex(working, edge.v0, clampedOpts);
    if (r0.ok) {
      working = r0.state;
      changed = true;
    }
    if (working.vertices[edge.v1] && working.faces[fId]) {
      const r1 = filletOrChamferVertex(working, edge.v1, clampedOpts);
      if (r1.ok) {
        working = r1.state;
        changed = true;
      }
    }
    return { state: working, ok: changed, newFaceIds: [] };
  }

  const data = computeWedgeEdgeCylinderData(prev, edge, opts);
  if (!data) return { state: prev, ok: false, newFaceIds: [] };

  const state = cloneCompartmentState(prev);
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  const vStartId = data.fA.vertexIds[data.aIdx0];
  const vEndId = data.fA.vertexIds[data.aIdx1];

  const makeVert = (p: Vec3): string => {
    const id = allocId(state, 'v');
    state.vertices[id] = {
      id,
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
    };
    return id;
  };

  const arc0Ids = data.arc0.map(makeVert);
  const arc1Ids = data.arc1.map(makeVert);
  const a0Id = arc0Ids[0];
  const a1Id = arc1Ids[0];
  const b0Id = arc0Ids[arc0Ids.length - 1];
  const b1Id = arc1Ids[arc1Ids.length - 1];

  // Save original side-edge neighbor IDs before mutating fA / fB
  const aPrevOrig =
    data.fA.vertexIds[(data.aIdx0 - 1 + data.fA.vertexIds.length) % data.fA.vertexIds.length];
  const aNextOrig = data.fA.vertexIds[(data.aIdx1 + 1) % data.fA.vertexIds.length];
  const nBOrig = data.fB.vertexIds.length;
  const bBef0 = data.fB.vertexIds[(data.bIdx0 - 1 + nBOrig) % nBOrig];
  const bAft0 = data.fB.vertexIds[(data.bIdx0 + 1) % nBOrig];
  const bSide0Orig = bBef0 === vEndId ? bAft0 : bBef0;
  const bBef1 = data.fB.vertexIds[(data.bIdx1 - 1 + nBOrig) % nBOrig];
  const bAft1 = data.fB.vertexIds[(data.bIdx1 + 1) % nBOrig];
  const bSide1Orig = bBef1 === vStartId ? bAft1 : bBef1;

  const prevCutA0 = overrideCutMap.get(edgeVertexKey(aPrevOrig, vStartId));
  const prevCutA1 = overrideCutMap.get(edgeVertexKey(vEndId, aNextOrig));
  const prevCutB0 = overrideCutMap.get(edgeVertexKey(bSide0Orig, vStartId));
  const prevCutB1 = overrideCutMap.get(edgeVertexKey(bSide1Orig, vEndId));

  // Retract fA and fB vertices cleanly along side edges
  const fAMut = state.faces[data.fA.id];
  const fBMut = state.faces[data.fB.id];
  fAMut.vertexIds = fAMut.vertexIds.map((vid) =>
    vid === vStartId ? a0Id : vid === vEndId ? a1Id : vid
  );
  fBMut.vertexIds = fBMut.vertexIds.map((vid) =>
    vid === vStartId ? b0Id : vid === vEndId ? b1Id : vid
  );

  // Update adjacent faces touching vStartId / vEndId WITHOUT bending unrelated faces out of plane:
  // - If an adjacent face shares BOTH retracted edges (a true 3-way end-cap corner), replace the corner with arcIds.
  // - If an adjacent face shares only ONE retracted edge (e.g. a perpendicular valley slope along a miter edge),
  //   insert ONLY the collinear split point on that edge so planarity is preserved 100%.
  // - If an adjacent face shares NEITHER retracted edge (e.g. opposite side of a valley crossing center), leave it untouched.
  const updateAdjacentAtEndpoint = (
    otherFace: CompartmentFace,
    oldId: string,
    aNbOrig: string,
    bNbOrig: string,
    aRetId: string,
    bRetId: string,
    arcIds: string[]
  ) => {
    const vids = otherFace.vertexIds;
    const idx = vids.indexOf(oldId);
    if (idx < 0 || vids.length < 3) return;
    const pId = vids[(idx - 1 + vids.length) % vids.length];
    const nId = vids[(idx + 1) % vids.length];
    const sharesA = pId === aNbOrig || nId === aNbOrig;
    const sharesB = pId === bNbOrig || nId === bNbOrig;
    if (sharesA && sharesB) {
      let useArc = arcIds;
      if (arcIds.length > 2) {
        // Keep oblique adjacent faces (e.g. valley slopes meeting a rim at a 45° miter)
        // strictly planar by only placing the two tangent endpoints unless every interior
        // arc vertex actually lies on otherFace's plane (a true end-cap face).
        const otherBasis = computeFaceBasis3D(state, otherFace);
        const maxOffPlane = arcIds.slice(1, -1).reduce((mx, vid) => {
          const vv = state.vertices[vid];
          if (!vv) return mx;
          const d = Math.abs(
            (vv.x - otherBasis.origin.x) * otherBasis.normal.x +
              (vv.y - otherBasis.origin.y) * otherBasis.normal.y +
              (vv.z - otherBasis.origin.z) * otherBasis.normal.z
          );
          return Math.max(mx, d);
        }, 0);
        if (maxOffPlane > 0.15) {
          useArc = [aRetId, bRetId];
        }
      }
      const replacement = pId === aNbOrig ? useArc : [...useArc].reverse();
      otherFace.vertexIds = [...vids.slice(0, idx), ...replacement, ...vids.slice(idx + 1)];
    } else if (sharesA) {
      if (pId === aNbOrig) {
        otherFace.vertexIds = [...vids.slice(0, idx), aRetId, ...vids.slice(idx)];
      } else {
        otherFace.vertexIds = [...vids.slice(0, idx + 1), aRetId, ...vids.slice(idx + 1)];
      }
    } else if (sharesB) {
      if (pId === bNbOrig) {
        otherFace.vertexIds = [...vids.slice(0, idx), bRetId, ...vids.slice(idx)];
      } else {
        otherFace.vertexIds = [...vids.slice(0, idx + 1), bRetId, ...vids.slice(idx + 1)];
      }
    }
  };

  for (const otherFace of Object.values(state.faces)) {
    if (otherFace.id === fAMut.id || otherFace.id === fBMut.id) continue;
    if (otherFace.vertexIds.includes(vStartId)) {
      updateAdjacentAtEndpoint(
        otherFace,
        vStartId,
        aPrevOrig,
        bSide0Orig,
        a0Id,
        b0Id,
        arc0Ids
      );
    }
    if (otherFace.vertexIds.includes(vEndId)) {
      updateAdjacentAtEndpoint(
        otherFace,
        vEndId,
        aNextOrig,
        bSide1Orig,
        a1Id,
        b1Id,
        arc1Ids
      );
    }
  }

  // Preserve cut/crease state across retracted side edges AND any leftover collinear stub edges
  if (prevCutA0 !== undefined) {
    overrideCutMap.set(edgeVertexKey(aPrevOrig, a0Id), prevCutA0);
    overrideCutMap.set(edgeVertexKey(a0Id, vStartId), prevCutA0);
  }
  if (prevCutA1 !== undefined) {
    overrideCutMap.set(edgeVertexKey(a1Id, aNextOrig), prevCutA1);
    overrideCutMap.set(edgeVertexKey(a1Id, vEndId), prevCutA1);
  }
  if (prevCutB0 !== undefined) {
    overrideCutMap.set(edgeVertexKey(bSide0Orig, b0Id), prevCutB0);
    overrideCutMap.set(edgeVertexKey(b0Id, vStartId), prevCutB0);
  }
  if (prevCutB1 !== undefined) {
    overrideCutMap.set(edgeVertexKey(bSide1Orig, b1Id), prevCutB1);
    overrideCutMap.set(edgeVertexKey(b1Id, vEndId), prevCutB1);
  }

  // Insert 1 bevel face (chamfer) or `segments` longitudinal arc strips (fillet).
  // Longitudinal bevel fold seams are CREASE lines (`isCut: false`), while transverse
  // end-cap edges (`arc0[k]-arc0[k+1]`, `arc1[k]-arc1[k+1]`) are CUT relief edges (`isCut: true`)
  // so bevels on valley rims / box corners never create closed uncut topological loops!
  const newFaceIds: string[] = [];
  for (let k = 0; k < arc0Ids.length - 1; k++) {
    const fid = allocId(state, 'f');
    const stripVids = [arc1Ids[k], arc0Ids[k], arc0Ids[k + 1], arc1Ids[k + 1]];
    state.faces[fid] = {
      id: fid,
      vertexIds: stripVids,
      isRootDeck: false,
      label: opts.mode === 'chamfer' ? 'Chamfer Bevel' : 'Fillet Strip',
    };
    // Verify strip normal aligns outward with fA + fB normals
    const sb = computeFaceBasis3D(state, state.faces[fid]);
    const avgN = {
      x: data.nA.x + data.nB.x,
      y: data.nA.y + data.nB.y,
      z: data.nA.z + data.nB.z,
    };
    if (dotVec3(sb.normal, avgN) < 0) {
      state.faces[fid].vertexIds.reverse();
    }
    newFaceIds.push(fid);

    overrideCutMap.set(edgeVertexKey(arc0Ids[k], arc1Ids[k]), false);
    overrideCutMap.set(edgeVertexKey(arc0Ids[k + 1], arc1Ids[k + 1]), false);
    overrideCutMap.set(edgeVertexKey(arc0Ids[k], arc0Ids[k + 1]), true);
    overrideCutMap.set(edgeVertexKey(arc1Ids[k], arc1Ids[k + 1]), true);
  }

  if (!Object.values(state.faces).some((f) => f.vertexIds.includes(vStartId))) {
    delete state.vertices[vStartId];
  }
  if (!Object.values(state.faces).some((f) => f.vertexIds.includes(vEndId))) {
    delete state.vertices[vEndId];
  }

  const rebuilt = rebuildCompartmentEdges(state, overrideCutMap);
  if ((rebuilt.slots ?? []).length > 0) {
    rebuilt.slots = (rebuilt.slots ?? []).filter(
      (s) => Boolean(rebuilt.edges[s.edgeId]) && Boolean(rebuilt.faces[s.faceId])
    );
  }
  rebuilt.deckHeight = getActualDeckY(rebuilt);
  return { state: rebuilt, ok: true, newFaceIds };
}

export function filletOrChamferSelection(
  prev: CompartmentMeshState,
  edgeIds: string[],
  opts: CornerFilletOptions
): { state: CompartmentMeshState; appliedCount: number; newFaceIds: string[] } {
  // Snapshot original 3D segments so adjacent multi-selected edges remain targetable
  // even after a previous edge chamfer/fillet retracts a shared endpoint and renames the edge ID.
  const targets = Array.from(new Set(edgeIds))
    .map((eid) => {
      const e = prev.edges[eid];
      if (!e) return null;
      const p0 = prev.vertices[e.v0];
      const p1 = prev.vertices[e.v1];
      if (!p0 || !p1) return null;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dz = p1.z - p0.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.4) return null;
      return {
        origId: eid,
        p0: { x: p0.x, y: p0.y, z: p0.z },
        p1: { x: p1.x, y: p1.y, z: p1.z },
        dir: { x: dx / len, y: dy / len, z: dz / len },
        len,
      };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);

  let state = prev;
  let appliedCount = 0;
  const newFaceIds: string[] = [];
  for (const tgt of targets) {
    let resolvedId: string | null = state.edges[tgt.origId] ? tgt.origId : null;
    if (!resolvedId) {
      let bestLen = 0.3;
      for (const cand of Object.values(state.edges)) {
        const va = state.vertices[cand.v0];
        const vb = state.vertices[cand.v1];
        if (!va || !vb) continue;
        const cx = vb.x - va.x;
        const cy = vb.y - va.y;
        const cz = vb.z - va.z;
        const cLen = Math.hypot(cx, cy, cz);
        if (cLen < bestLen) continue;
        const dot = Math.abs(
          (cx / cLen) * tgt.dir.x + (cy / cLen) * tgt.dir.y + (cz / cLen) * tgt.dir.z
        );
        if (dot < 0.985) continue;
        const distToLine = (p: Vec3) => {
          const rx = p.x - tgt.p0.x;
          const ry = p.y - tgt.p0.y;
          const rz = p.z - tgt.p0.z;
          const t = rx * tgt.dir.x + ry * tgt.dir.y + rz * tgt.dir.z;
          if (t < -0.5 || t > tgt.len + 0.5) return 999;
          return Math.hypot(rx - t * tgt.dir.x, ry - t * tgt.dir.y, rz - t * tgt.dir.z);
        };
        if (distToLine(va) < 0.3 && distToLine(vb) < 0.3) {
          bestLen = cLen;
          resolvedId = cand.id;
        }
      }
    }
    if (!resolvedId) continue;
    const res = filletOrChamferWedgeEdge(state, resolvedId, opts);
    if (res.ok) {
      state = res.state;
      appliedCount += 1;
      newFaceIds.push(...res.newFaceIds);
    }
  }
  return { state, appliedCount, newFaceIds };
}


