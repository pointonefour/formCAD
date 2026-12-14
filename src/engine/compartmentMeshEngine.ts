import {
  BoxParams,
  CadEntity,
  CircleCutout,
  CompartmentEdge,
  CompartmentFace,
  CompartmentMeshState,
  CompartmentUnfoldResult,
  CompartmentVertex,
  GeneratedDieline,
  MeshPolygonCutout,
} from '../types/dieline';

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
  const boardT = params.style === 'rte' ? Math.min(params.boardThickness, 1.2) : params.boardThickness;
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
  const { innerL, innerW, innerH, clearance } = getCavityInteriorBounds(params);
  const deckHeight =
    deckHeightOverride !== undefined
      ? Math.max(4, Math.min(innerH - 1, deckHeightOverride))
      : Math.max(8, Math.min(innerH * 0.72, innerH - 4));

  const hx = innerL / 2;
  const hz = innerW / 2;

  const vertices: Record<string, CompartmentVertex> = {
    v1: { id: 'v1', x: -hx, y: deckHeight, z: -hz },
    v2: { id: 'v2', x: hx, y: deckHeight, z: -hz },
    v3: { id: 'v3', x: hx, y: deckHeight, z: hz },
    v4: { id: 'v4', x: -hx, y: deckHeight, z: hz },
  };

  const faces: Record<string, CompartmentFace> = {
    f1: {
      id: 'f1',
      vertexIds: ['v1', 'v2', 'v3', 'v4'],
      isRootDeck: true,
      label: 'Deck Base',
    },
  };

  const base: CompartmentMeshState = {
    vertices,
    edges: {},
    faces,
    cutouts: [],
    meshCutouts: [],
    deckHeight,
    clearance,
    isConfirmed: false,
    nextId: 10,
  };

  return rebuildCompartmentEdges(base);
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
    cutouts: state.cutouts.map((c) => ({ ...c })),
    meshCutouts: (state.meshCutouts ?? []).map((mc) => ({
      ...mc,
      contours: mc.contours.map((loop) => loop.map(([x, z]) => [x, z] as [number, number])),
    })),
  };
}

/**
 * Splits all faces intersecting the vertical plane `axis = coordMm` cleanly along X or Z.
 * Linearly interpolates Y/X/Z along straddled edges so even sloped planes subdivide accurately.
 */
export function applyLoopCut(
  prev: CompartmentMeshState,
  axis: 'x' | 'z',
  coordMm: number
): { state: CompartmentMeshState; splitCount: number } {
  const state = cloneCompartmentState(prev);
  const edgeSplitVertexMap = new Map<string, string>();
  const overrideCutMap = new Map<string, boolean>();
  for (const e of Object.values(state.edges)) {
    overrideCutMap.set(edgeVertexKey(e.v0, e.v1), e.isCut);
  }

  // First snap near existing vertices only if within 0.05mm to avoid degenerate zero-area slivers
  const valOf = (v: CompartmentVertex) => (axis === 'x' ? v.x : v.z);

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

    // Propagate parent edge cut state to both split segments
    const parentWasCut = overrideCutMap.get(key);
    if (parentWasCut !== undefined) {
      overrideCutMap.set(edgeVertexKey(vaId, newId), parentWasCut);
      overrideCutMap.set(edgeVertexKey(newId, vbId), parentWasCut);
    }
    return newId;
  };

  let splitCount = 0;
  const newFaces: Record<string, CompartmentFace> = {};

  for (const face of Object.values(state.faces)) {
    const vids = face.vertexIds;
    const vals = vids.map((id) => valOf(state.vertices[id]));
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);

    if (coordMm <= minVal + 0.25 || coordMm >= maxVal - 0.25) {
      newFaces[face.id] = face;
      continue;
    }

    // Build two polygon loops by walking edges and splitting straddling ones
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
    } else {
      newFaces[face.id] = face;
    }
  }

  state.faces = newFaces;
  return {
    state: rebuildCompartmentEdges(state, overrideCutMap),
    splitCount,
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

    // Rim edge becomes a fold crease (unless user overrides later)
    overrideCutMap.set(edgeVertexKey(a, b), false);
    // Vertical corner seam defaults to CUT so pocket walls unfold without self-tearing
    overrideCutMap.set(edgeVertexKey(a, na), true);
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

    // Connect bottom cap by 1 hinge crease on longest side, CUT on remaining 3 edges
    for (let i = 0; i < newVids.length; i++) {
      const next = (i + 1) % newVids.length;
      overrideCutMap.set(edgeVertexKey(newVids[i], newVids[next]), i !== longestIdx);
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
    overrideCutMap.set(edgeVertexKey(entry.a, na), true);
    overrideCutMap.set(edgeVertexKey(entry.b, nb), true);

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
    const hingeKeys = new Set(Array.from(bestBottomHingeByComp.values()).map((b) => b.key));
    for (const entry of selectedEdgeEntries.values()) {
      const na = oldToNewVid.get(entry.a)!;
      const nb = oldToNewVid.get(entry.b)!;
      const bKey = edgeVertexKey(na, nb);
      if (entry.count === 1) {
        overrideCutMap.set(bKey, !hingeKeys.has(bKey));
      } else {
        // Shared seam inside multi-face floor remains a fold crease
        overrideCutMap.set(bKey, false);
      }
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

      delete state.faces[fB.id];
      state.faces[fA.id] = merged;
      changed = true;
      state = rebuildCompartmentEdges(state, overrideCutMap);
    } else if (curEdge.faceIds.length === 1) {
      if (Object.keys(state.faces).length <= 1) continue;
      delete state.faces[curEdge.faceIds[0]];
      changed = true;
      state = rebuildCompartmentEdges(state, overrideCutMap);
    }
  }

  if (!changed) return prev;

  // Collapse collinear vertices left by dissolved loop cuts (handles both outer-edge vertices and shared straight seams)
  let collapsedAny = true;
  while (collapsedAny) {
    collapsedAny = false;
    for (const vid of Object.keys(state.vertices)) {
      const vb = state.vertices[vid];
      if (!vb) continue;
      const incident: Array<{ face: CompartmentFace; idx: number; vaId: string; vcId: string }> = [];
      let canCollapse = true;
      let sharedEndpointPair: string | null = null;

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
        let isCollinear = isDegenerate;
        if (!isDegenerate) {
          const cx = aby * bcz - abz * bcy;
          const cy = abz * bcx - abx * bcz;
          const cz = abx * bcy - aby * bcx;
          const crossSin = Math.hypot(cx, cy, cz) / (lenAB * lenBC);
          const dot = abx * bcx + aby * bcy + abz * bcz;
          isCollinear = crossSin < 1e-3 && dot > 0;
        }
        if (!isCollinear) {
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
  nextState.deckHeight = getActualDeckY(nextState);
  return nextState;
}

export function addCircleCutout(
  prev: CompartmentMeshState,
  cx: number,
  cz: number,
  radius: number,
  label?: string
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  const id = allocId(state, 'c');
  state.cutouts.push({
    id,
    cx: Number(cx.toFixed(2)),
    cz: Number(cz.toFixed(2)),
    radius: Math.max(2, Number(radius.toFixed(2))),
    label: label || `Hole Ø${(Math.max(2, radius) * 2).toFixed(1)}`,
  });
  return state;
}

export function updateCircleCutout(
  prev: CompartmentMeshState,
  cutoutId: string,
  patch: Partial<CircleCutout>
): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.cutouts = state.cutouts.map((c) => (c.id === cutoutId ? { ...c, ...patch } : c));
  return state;
}

export function removeCircleCutout(prev: CompartmentMeshState, cutoutId: string): CompartmentMeshState {
  const state = cloneCompartmentState(prev);
  state.cutouts = state.cutouts.filter((c) => c.id !== cutoutId);
  return state;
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

/**
 * Projects XZ world-space CircleCutouts AND MeshPolygonCutouts onto a face's local 2D coordinates.
 */
export function getFaceCutoutsInLocal2D(
  state: CompartmentMeshState,
  face: CompartmentFace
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
  // Only apply vertical planar cutouts through mostly-horizontal faces (deck / floor)
  if (Math.abs(basis.normal.y) <= 0.45 || (state.cutouts.length === 0 && meshCutouts.length === 0)) {
    return {
      basis,
      clipped: {
        outerLoops: [basis.verts2D],
        holes: [],
        polyHoles: [],
      },
    };
  }

  const projectXZToLocal = (wx: number, wz: number): Vec2 => {
    const num =
      (basis.origin.x - wx) * basis.normal.x +
      basis.origin.y * basis.normal.y +
      (basis.origin.z - wz) * basis.normal.z;
    const hitY = num / (basis.normal.y || 1);
    const d = { x: wx - basis.origin.x, y: hitY - basis.origin.y, z: wz - basis.origin.z };
    return {
      x: d.x * basis.uAxis.x + d.y * basis.uAxis.y + d.z * basis.uAxis.z,
      y: d.x * basis.vAxis.x + d.y * basis.vAxis.y + d.z * basis.vAxis.z,
    };
  };

  const localCircles = state.cutouts.map((c) => {
    const p = projectXZToLocal(c.cx, c.cz);
    return { cx: p.x, cy: p.y, r: c.radius, id: c.id };
  });

  const circleResult = subtractCirclesFromPolygon2D(basis.verts2D, localCircles);

  if (meshCutouts.length === 0) {
    return {
      basis,
      clipped: {
        ...circleResult,
        polyHoles: [],
      },
    };
  }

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

  const localMeshPolys: Array<{ id: string; ring: Vec2[] }> = [];
  for (const mc of meshCutouts) {
    if (mc.mode === 'slice' && mc.planeY !== undefined) {
      const distHere = Math.abs(faceAvgY - mc.planeY);
      const minDist = getMinPlaneDist(mc.planeY);
      if (minDist <= 2.0) {
        if (distHere > 2.0) continue;
      } else if (Math.abs(distHere - minDist) > 1.0) {
        // Fallback: if user set a custom Plane Y (or raised/lowered deck later), apply to closest horizontal level(s)
        continue;
      }
    }
    mc.contours.forEach((loop, idx) => {
      localMeshPolys.push({
        id: `${mc.id}_${idx}`,
        ring: loop.map(([wx, wz]) => projectXZToLocal(wx, wz)),
      });
    });
  }

  if (localMeshPolys.length === 0) {
    return {
      basis,
      clipped: {
        ...circleResult,
        polyHoles: [],
      },
    };
  }

  const polyResult = subtractPolygonsFromLoops2D(circleResult.outerLoops, localMeshPolys);
  return {
    basis,
    clipped: {
      outerLoops: polyResult.outerLoops,
      holes: circleResult.holes,
      polyHoles: polyResult.polyHoles,
    },
  };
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
  // Shrink slightly toward centroid to ignore shared edges/vertex touches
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

export function unfoldCompartmentToDieline(
  state: CompartmentMeshState,
  params: BoxParams
): CompartmentUnfoldResult {
  const { innerL, innerW, innerH, boardT } = getCavityInteriorBounds(params);
  const faces = Object.values(state.faces);
  const edges = Object.values(state.edges);

  // Build adjacency across non-cut edges (fold creases)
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

  // Sort faces so root deck comes first, then largest faces
  const orderedFaces = [...faces].sort((a, b) => {
    if (a.isRootDeck && !b.isRootDeck) return -1;
    if (!a.isRootDeck && b.isRootDeck) return 1;
    return b.vertexIds.length - a.vertexIds.length;
  });

  const placedFaces = new Map<string, Map<string, Vec2>>();
  const placedPolygons = new Map<string, Vec2[]>();
  const spannedEdgeIds = new Set<string>();
  const uncutLoopEdgeIds: string[] = [];

  let islandOffsetX = 0;
  let islandCount = 0;

  for (const root of orderedFaces) {
    if (placedFaces.has(root.id)) continue;
    islandCount += 1;

    // Place root face flat in its canonical 2D plane (aligned top-down for mostly-horizontal root)
    const rootBasis = computeFaceBasis3D(state, root);
    const rootMap = new Map<string, Vec2>();
    const rootPoly: Vec2[] = [];

    if (Math.abs(rootBasis.normal.y) > 0.7) {
      // Align X -> +x2d, Z -> +y2d so unfolded dieline matches top view orientation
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

    const queue: string[] = [root.id];
    while (queue.length > 0) {
      const currId = queue.shift()!;
      const currFace = state.faces[currId];
      const currMap = placedFaces.get(currId);
      if (!currFace || !currMap) continue;
      const neighbors = foldNeighbors.get(currId) ?? [];

      for (const { neighborId, edge } of neighbors) {
        if (placedFaces.has(neighborId)) {
          if (!spannedEdgeIds.has(edge.id) && !uncutLoopEdgeIds.includes(edge.id)) {
            uncutLoopEdgeIds.push(edge.id);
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

        // Compute neighbor face 3D normal & inward perpendicular away from shared edge
        const nextBasis = computeFaceBasis3D(state, nextFace);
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
        // Project toNext3 perpendicular to eDir3 so it lies cleanly in face B's plane
        const alongE = toNext3.x * eDir3.x + toNext3.y * eDir3.y + toNext3.z * eDir3.z;
        let perpB3 = {
          x: toNext3.x - alongE * eDir3.x,
          y: toNext3.y - alongE * eDir3.y,
          z: toNext3.z - alongE * eDir3.z,
        };
        const perpBLen = Math.hypot(perpB3.x, perpB3.y, perpB3.z);
        if (perpBLen < EPS) {
          // Fallback cross product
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

        // Determine 2D outward perpendicular away from parent face A's centroid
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

        const nextMap = new Map<string, Vec2>();
        const nextPoly: Vec2[] = [];

        for (const vid of nextFace.vertexIds) {
          if (vid === edge.v0) {
            nextMap.set(vid, p2d);
            nextPoly.push(p2d);
            continue;
          }
          if (vid === edge.v1) {
            nextMap.set(vid, q2d);
            nextPoly.push(q2d);
            continue;
          }
          const v = state.vertices[vid];
          if (!v) continue;
          const dv = { x: v.x - vp.x, y: v.y - vp.y, z: v.z - vp.z };
          const uProj = dv.x * eDir3.x + dv.y * eDir3.y + dv.z * eDir3.z;
          const vProj = dv.x * perpB3.x + dv.y * perpB3.y + dv.z * perpB3.z;
          const pt = {
            x: p2d.x + uProj * eDir2.x + vProj * outward2.x,
            y: p2d.y + uProj * eDir2.y + vProj * outward2.y,
          };
          nextMap.set(vid, pt);
          nextPoly.push(pt);
        }

        if (nextPoly.length < 3) continue;
        spannedEdgeIds.add(edge.id);
        placedFaces.set(neighborId, nextMap);
        placedPolygons.set(neighborId, nextPoly);
        queue.push(neighborId);
      }
    }

    // Advance islandOffsetX past current placed bounding box in case of cut islands
    let maxPlacedX = islandOffsetX;
    for (const poly of placedPolygons.values()) {
      for (const p of poly) {
        if (p.x > maxPlacedX) maxPlacedX = p.x;
      }
    }
    islandOffsetX = maxPlacedX + 24;
  }

  // Emit CAD entities (CUT + CREASE + boolean holes) from each placed face
  const entities: CadEntity[] = [];
  const unfoldedFacePolygons: CompartmentUnfoldResult['unfoldedFacePolygons'] = [];
  const emittedSharedFoldSegments = new Set<string>();

  let cutLengthMm = 0;
  let creaseLengthMm = 0;
  let totalAreaMm2 = 0;

  for (const face of faces) {
    const faceMap = placedFaces.get(face.id);
    const poly = placedPolygons.get(face.id);
    if (!faceMap || !poly || poly.length < 3) continue;

    totalAreaMm2 += Math.abs(signedArea2D(poly));

    // Check if this face receives vertical circular boolean cutouts
    const { basis, clipped } = getFaceCutoutsInLocal2D(state, face);
    const hasStraddlingCut =
      clipped.outerLoops.length !== 1 ||
      clipped.outerLoops[0].length !== basis.verts2D.length;

    if (!hasStraddlingCut) {
      // Standard edge-by-edge emission (separating CUT vs spanned CREASE hinges cleanly)
      for (let i = 0; i < face.vertexIds.length; i++) {
        const aId = face.vertexIds[i];
        const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
        const edge = state.edges[`e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`];
        const p1 = poly[i];
        const p2 = poly[(i + 1) % poly.length];
        const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (len < 0.05) continue;

        const isSpanCrease = edge && spannedEdgeIds.has(edge.id);
        if (isSpanCrease) {
          if (!emittedSharedFoldSegments.has(edge.id)) {
            emittedSharedFoldSegments.add(edge.id);
            entities.push({
              kind: 'line',
              layer: 'CREASE',
              x1: p1.x,
              y1: p1.y,
              x2: p2.x,
              y2: p2.y,
            });
            creaseLengthMm += len;
          }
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
      // Clipped outer loop(s) with boolean arcs: emit clipped CUT perimeter + keep spanned CREASE edges
      for (const loop of clipped.outerLoops) {
        // Map local 2D coords of clipped loop into unfolded 2D face coords via affine mapping of basis
        const mapped = mapLocal2DLoopToUnfolded(loop, basis.verts2D, poly);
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
      }
      // Also emit internal spanned fold creases along original face edges
      for (let i = 0; i < face.vertexIds.length; i++) {
        const aId = face.vertexIds[i];
        const bId = face.vertexIds[(i + 1) % face.vertexIds.length];
        const edge = state.edges[`e_${aId < bId ? aId : bId}_${aId < bId ? bId : aId}`];
        if (edge && spannedEdgeIds.has(edge.id) && !emittedSharedFoldSegments.has(edge.id)) {
          emittedSharedFoldSegments.add(edge.id);
          const p1 = poly[i];
          const p2 = poly[(i + 1) % poly.length];
          const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          entities.push({
            kind: 'line',
            layer: 'CREASE',
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
          });
          creaseLengthMm += len;
        }
      }
    }

    // Interior circular & polygonal mesh boolean holes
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
      unfoldedHolePolys.push(mapped.map((m) => [m.x, m.y]));
    }

    unfoldedFacePolygons.push({
      faceId: face.id,
      points: poly.map((p) => [p.x, p.y]),
      holes: unfoldedHolePolys,
    });
  }

  // Overlap detection across unfolded polygons
  let overlapCount = 0;
  const polyList = Array.from(placedPolygons.values());
  for (let i = 0; i < polyList.length; i++) {
    for (let j = i + 1; j < polyList.length; j++) {
      if (polygonsOverlapSAT(polyList[i], polyList[j])) {
        overlapCount += 1;
      }
    }
  }

  // Compute bounding box & add dimensions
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
        creaseOffset: boardT,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: totalAreaMm2 / 1_000_000,
        notes: `${faces.length} faces · ${state.cutouts.length} circular boolean cutouts · ${uncutLoopEdgeIds.length} uncut loops`,
      },
    ],
    wrapPlacements: [],
    compensationSummary: {
      method: params.creaseMethod,
      boardThickness: boardT,
      vGrooveDepth: 0,
      vGrooveKerf: 0,
      bendAllowance: boardT * 0.42,
      doubleCreaseGap: boardT * 1.4,
      hingeGutter: 0,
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
