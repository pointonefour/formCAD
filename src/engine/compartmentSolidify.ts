import * as THREE from 'three';
import type {
  CompartmentEdge,
  CompartmentFace,
  CompartmentMeshState,
  PaperCompartmentBody,
} from '../types/dieline';
import {
  computeFaceBasis3D,
  edgeVertexKey,
  getFaceCutoutsInLocal2D,
  getPaperCutoutProjectionFrame,
  getSmallestEnclosingLoopIndex2D,
  resolveEdgeSlotGeometry3D,
} from './compartmentMeshEngine';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Vec2 {
  x: number;
  y: number;
}

function norm3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  return len > 1e-6 ? { x: v.x / len, y: v.y / len, z: v.z / len } : { x: 0, y: 1, z: 0 };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function signedArea2(pts: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s * 0.5;
}

export interface FaceSolidifyMap {
  /** Maps `${faceId}::${vertexId}` -> 3D half-thickness miter vector from midplane to Top surface */
  vertexOffsetByFace: Map<string, Vec3>;
  /** Consistent oriented unit normal per faceId */
  orientedNormalByFace: Map<string, Vec3>;
}

/**
 * Computes consistent oriented face normals and welded per-(face, vertex) miter offset vectors
 * across the entire sheet so folded edges, bevels, and chasm slopes meet edge-to-edge cleanly
 * without boxy per-face ExtrudeGeometry overlaps or V-corner gaps.
 */
export function computeSheetSolidifyOffsets(
  state: CompartmentMeshState,
  thickMm: number
): FaceSolidifyMap {
  const halfT = Math.max(0.05, thickMm * 0.5);
  const faces = Object.values(state.faces);
  const basisMap = new Map<string, ReturnType<typeof computeFaceBasis3D>>();
  const orientedNormalByFace = new Map<string, Vec3>();

  for (const f of faces) {
    const b = computeFaceBasis3D(state, f);
    basisMap.set(f.id, b);
    orientedNormalByFace.set(f.id, b.normal);
  }

  // Propagate consistent manifold normal orientation across uncut 2-face edges
  const adj = new Map<string, Array<{ nextId: string; edge: CompartmentEdge }>>();
  for (const f of faces) adj.set(f.id, []);
  for (const e of Object.values(state.edges)) {
    if (e.isCut || e.faceIds.length !== 2) continue;
    adj.get(e.faceIds[0])?.push({ nextId: e.faceIds[1], edge: e });
    adj.get(e.faceIds[1])?.push({ nextId: e.faceIds[0], edge: e });
  }

  const ordered = [...faces].sort((a, b) => {
    if (a.isRootDeck && !b.isRootDeck) return -1;
    if (!a.isRootDeck && b.isRootDeck) return 1;
    return b.vertexIds.length - a.vertexIds.length;
  });

  const edgeDirInFace = (f: CompartmentFace, v0: string, v1: string): number => {
    const vids = f.vertexIds;
    for (let i = 0; i < vids.length; i++) {
      const a = vids[i];
      const b = vids[(i + 1) % vids.length];
      if (a === v0 && b === v1) return 1;
      if (a === v1 && b === v0) return -1;
    }
    return 0;
  };

  const visited = new Set<string>();
  const flipSign = new Map<string, number>();
  for (const root of ordered) {
    if (visited.has(root.id)) continue;
    visited.add(root.id);
    const rootB = basisMap.get(root.id)!;
    // Keep horizontal deck pointing +Y upward
    const initSign = Math.abs(rootB.normal.y) > 0.7 && rootB.normal.y < 0 ? -1 : 1;
    flipSign.set(root.id, initSign);
    orientedNormalByFace.set(root.id, {
      x: rootB.normal.x * initSign,
      y: rootB.normal.y * initSign,
      z: rootB.normal.z * initSign,
    });
    const queue = [root.id];
    while (queue.length > 0) {
      const curId = queue.shift()!;
      const curF = state.faces[curId];
      const curSign = flipSign.get(curId) ?? 1;
      if (!curF) continue;
      for (const { nextId, edge } of adj.get(curId) ?? []) {
        if (visited.has(nextId)) continue;
        const nextF = state.faces[nextId];
        if (!nextF) continue;
        const dA = edgeDirInFace(curF, edge.v0, edge.v1) * curSign;
        const dB = edgeDirInFace(nextF, edge.v0, edge.v1);
        // Consistent outward normals traverse a shared edge in opposite directions
        const nextSign = dA !== 0 && dB !== 0 && dA === dB ? -1 : 1;
        visited.add(nextId);
        flipSign.set(nextId, nextSign);
        const nb = basisMap.get(nextId)!;
        orientedNormalByFace.set(nextId, {
          x: nb.normal.x * nextSign,
          y: nb.normal.y * nextSign,
          z: nb.normal.z * nextSign,
        });
        queue.push(nextId);
      }
    }
  }

  // Group incident faces per vertex by uncut edge-connectivity so cut slits stay decoupled
  const vertFaces = new Map<string, string[]>();
  for (const f of faces) {
    for (const vid of f.vertexIds) {
      let arr = vertFaces.get(vid);
      if (!arr) {
        arr = [];
        vertFaces.set(vid, arr);
      }
      if (!arr.includes(f.id)) arr.push(f.id);
    }
  }

  const vertexOffsetByFace = new Map<string, Vec3>();
  for (const [vid, fids] of vertFaces.entries()) {
    const fSet = new Set(fids);
    const seenF = new Set<string>();

    for (const seedFid of fids) {
      if (seenF.has(seedFid)) continue;
      const comp: string[] = [seedFid];
      seenF.add(seedFid);
      const q = [seedFid];
      while (q.length > 0) {
        const cf = q.shift()!;
        for (const { nextId } of adj.get(cf) ?? []) {
          if (fSet.has(nextId) && !seenF.has(nextId)) {
            seenF.add(nextId);
            comp.push(nextId);
            q.push(nextId);
          }
        }
      }

      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (const fid of comp) {
        const n = orientedNormalByFace.get(fid) ?? { x: 0, y: 1, z: 0 };
        sx += n.x;
        sy += n.y;
        sz += n.z;
      }
      const nAvg =
        Math.hypot(sx, sy, sz) > 1e-4
          ? norm3({ x: sx, y: sy, z: sz })
          : orientedNormalByFace.get(seedFid) ?? { x: 0, y: 1, z: 0 };

      let minDot = 1.0;
      for (const fid of comp) {
        const n = orientedNormalByFace.get(fid);
        if (!n) continue;
        const d = dot3(nAvg, n);
        if (d > 0.2 && d < minDot) minDot = d;
      }
      const miterScale = 1.0 / Math.max(0.38, minDot);
      const miterLen = halfT * Math.min(2.6, miterScale);
      const offset: Vec3 = {
        x: nAvg.x * miterLen,
        y: nAvg.y * miterLen,
        z: nAvg.z * miterLen,
      };
      for (const fid of comp) {
        vertexOffsetByFace.set(`${fid}::${vid}`, offset);
      }
    }
  }

  return { vertexOffsetByFace, orientedNormalByFace };
}

/**
 * Mean Value Coordinates interpolation (Floater 2003) on polygon `verts2D` for per-vertex 3D offsets.
 * Exact linear interpolation along every polygon boundary edge (guaranteeing edge-to-edge welded continuity)
 * and smooth C-infinity blending across convex and concave face interiors.
 */
function interpolateMiterOffset2D(
  p: Vec2,
  verts2D: Vec2[],
  cornerOffsets: Vec3[],
  fallbackOffset: Vec3
): Vec3 {
  const n = verts2D.length;
  if (n < 3 || cornerOffsets.length !== n) return fallbackOffset;

  // 1. Exact vertex hit check
  for (let i = 0; i < n; i++) {
    const dx = verts2D[i].x - p.x;
    const dy = verts2D[i].y - p.y;
    if (dx * dx + dy * dy < 4e-4) {
      return cornerOffsets[i];
    }
  }

  // 2. Exact boundary segment check -> linear interpolation along shared edge vertices
  for (let i = 0; i < n; i++) {
    const a = verts2D[i];
    const b = verts2D[(i + 1) % n];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const eLen2 = ex * ex + ey * ey;
    if (eLen2 < 1e-6) continue;
    const eLen = Math.sqrt(eLen2);
    const cross = Math.abs((p.x - a.x) * ey - (p.y - a.y) * ex) / eLen;
    if (cross < 0.03) {
      const t = ((p.x - a.x) * ex + (p.y - a.y) * ey) / eLen2;
      if (t >= -0.005 && t <= 1.005) {
        const tc = Math.max(0, Math.min(1, t));
        const oa = cornerOffsets[i];
        const ob = cornerOffsets[(i + 1) % n];
        return {
          x: oa.x + (ob.x - oa.x) * tc,
          y: oa.y + (ob.y - oa.y) * tc,
          z: oa.z + (ob.z - oa.z) * tc,
        };
      }
    }
  }

  // 3. Mean Value Coordinates inside polygon
  const ux: number[] = new Array(n);
  const uy: number[] = new Array(n);
  const r: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    ux[i] = verts2D[i].x - p.x;
    uy[i] = verts2D[i].y - p.y;
    r[i] = Math.hypot(ux[i], uy[i]);
  }

  const tanHalf: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const denom = r[i] * r[j] + (ux[i] * ux[j] + uy[i] * uy[j]);
    if (Math.abs(denom) < 1e-7) {
      // Point nearly collinear between i and j -> linear falloff
      const total = r[i] + r[j] || 1;
      const t = r[i] / total;
      const oa = cornerOffsets[i];
      const ob = cornerOffsets[j];
      return {
        x: oa.x + (ob.x - oa.x) * t,
        y: oa.y + (ob.y - oa.y) * t,
        z: oa.z + (ob.z - oa.z) * t,
      };
    }
    const cross = ux[i] * uy[j] - uy[i] * ux[j];
    tanHalf[i] = cross / denom;
  }

  const weights: number[] = new Array(n);
  let wSum = 0;
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    const w = (tanHalf[prev] + tanHalf[i]) / Math.max(1e-5, r[i]);
    weights[i] = w;
    wSum += w;
  }

  if (Math.abs(wSum) < 1e-6) return fallbackOffset;
  let ox = 0;
  let oy = 0;
  let oz = 0;
  for (let i = 0; i < n; i++) {
    const wn = weights[i] / wSum;
    ox += cornerOffsets[i].x * wn;
    oy += cornerOffsets[i].y * wn;
    oz += cornerOffsets[i].z * wn;
  }
  return { x: ox, y: oy, z: oz };
}

function isSegmentCollinearOnUncutEdge2D(
  a: Vec2,
  b: Vec2,
  eA: Vec2,
  eB: Vec2
): boolean {
  const ex = eB.x - eA.x;
  const ey = eB.y - eA.y;
  const eLen2 = ex * ex + ey * ey;
  if (eLen2 < 1e-5) return false;
  const eLen = Math.sqrt(eLen2);
  const d1 = Math.abs((a.x - eA.x) * ey - (a.y - eA.y) * ex) / eLen;
  const d2 = Math.abs((b.x - eA.x) * ey - (b.y - eA.y) * ex) / eLen;
  if (d1 > 0.08 || d2 > 0.08) return false;
  const t1 = ((a.x - eA.x) * ex + (a.y - eA.y) * ey) / eLen2;
  const t2 = ((b.x - eA.x) * ex + (b.y - eA.y) * ey) / eLen2;
  const minT = Math.min(t1, t2);
  const maxT = Math.max(t1, t2);
  return minT >= -0.02 && maxT <= 1.02 && maxT - minT > 0.005;
}

/**
 * Builds a single watertight, edge-welded mitered solid BufferGeometry for one face
 * as part of the unified sheet solidify surface (no boxy rectangular ExtrudeGeometry slabs!).
 */
export function buildSolidifiedFaceGeometry(
  state: CompartmentMeshState,
  face: CompartmentFace,
  solidifyMap: FaceSolidifyMap,
  thickMm: number,
  paperBodies?: PaperCompartmentBody[],
  includeUv1 = false
): THREE.BufferGeometry | null {
  const { basis, clipped } = getFaceCutoutsInLocal2D(state, face, paperBodies);
  const validLoops = clipped.outerLoops.filter((loop) => loop.length >= 3);
  if (validLoops.length === 0) return null;

  const orientedN = solidifyMap.orientedNormalByFace.get(face.id) ?? basis.normal;
  const halfT = Math.max(0.05, thickMm * 0.5);
  const flippedWinding = dot3(basis.normal, orientedN) < 0;
  const fallbackOff: Vec3 = {
    x: orientedN.x * halfT,
    y: orientedN.y * halfT,
    z: orientedN.z * halfT,
  };
  const cornerOffsets: Vec3[] = face.vertexIds.map(
    (vid) => solidifyMap.vertexOffsetByFace.get(`${face.id}::${vid}`) ?? fallbackOff
  );

  // Collect uncut internal mesh edges on this face's perimeter so we NEVER build interior hidden walls
  const uncutEdges2D: Array<{ a: Vec2; b: Vec2 }> = [];
  for (let i = 0; i < face.vertexIds.length; i++) {
    const vA = face.vertexIds[i];
    const vB = face.vertexIds[(i + 1) % face.vertexIds.length];
    const edge = state.edges[`e_${edgeVertexKey(vA, vB)}`];
    if (edge && !edge.isCut && edge.faceIds.length === 2) {
      const pA = basis.verts2D[i];
      const pB = basis.verts2D[(i + 1) % basis.verts2D.length];
      if (pA && pB) uncutEdges2D.push({ a: pA, b: pB });
    }
  }

  const mapPointPair3D = (pt: Vec2): { top: Vec3; bot: Vec3 } => {
    const bx = basis.origin.x + basis.uAxis.x * pt.x + basis.vAxis.x * pt.y;
    const by = basis.origin.y + basis.uAxis.y * pt.x + basis.vAxis.y * pt.y;
    const bz = basis.origin.z + basis.uAxis.z * pt.x + basis.vAxis.z * pt.y;
    const off = interpolateMiterOffset2D(pt, basis.verts2D, cornerOffsets, fallbackOff);
    return {
      top: { x: bx + off.x, y: by + off.y, z: bz + off.z },
      bot: { x: bx - off.x, y: by - off.y, z: bz - off.z },
    };
  };

  // Group holes per enclosing outer loop
  const holesByLoop: Vec2[][][] = validLoops.map(() => []);
  for (const hole of clipped.holes) {
    const ownerIdx = getSmallestEnclosingLoopIndex2D(hole.center, validLoops);
    if (ownerIdx >= 0) {
      const segs = 28;
      const ring: Vec2[] = [];
      for (let s = 0; s < segs; s++) {
        const ang = (s / segs) * Math.PI * 2;
        ring.push({
          x: hole.center.x + Math.cos(ang) * hole.r,
          y: hole.center.y + Math.sin(ang) * hole.r,
        });
      }
      holesByLoop[ownerIdx].push(ring);
    }
  }
  for (const pHole of clipped.polyHoles) {
    if (pHole.ring.length < 3) continue;
    const ownerIdx = getSmallestEnclosingLoopIndex2D(pHole.ring[0], validLoops);
    if (ownerIdx >= 0) {
      holesByLoop[ownerIdx].push(pHole.ring);
    }
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const pushTri = (p1: Vec3, p2: Vec3, p3: Vec3, uv1: Vec2, uv2: Vec2, uv3: Vec2) => {
    positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
    uvs.push(uv1.x, uv1.y, uv2.x, uv2.y, uv3.x, uv3.y);
  };
  const pushQuadSideWall = (a2: Vec2, b2: Vec2) => {
    const pa = mapPointPair3D(a2);
    const pb = mapPointPair3D(b2);
    // For CCW outer loop (or CW hole) viewed from +basis.normal, outward rim quad is:
    // (topA, botA, botB) + (topA, botB, topB); flip if oriented normal opposes basis.normal
    if (!flippedWinding) {
      pushTri(pa.top, pa.bot, pb.bot, a2, a2, b2);
      pushTri(pa.top, pb.bot, pb.top, a2, b2, b2);
    } else {
      pushTri(pa.top, pb.bot, pa.bot, a2, b2, a2);
      pushTri(pa.top, pb.top, pb.bot, a2, b2, b2);
    }
  };

  for (let li = 0; li < validLoops.length; li++) {
    let contourPts = [...validLoops[li]];
    if (signedArea2(contourPts) < 0) contourPts.reverse();

    const holeRings = holesByLoop[li].map((ring) => {
      const rCopy = [...ring];
      if (signedArea2(rCopy) > 0) rCopy.reverse();
      return rCopy;
    });

    const contourV2 = contourPts.map((p) => new THREE.Vector2(p.x, p.y));
    const holesV2 = holeRings.map((ring) => ring.map((p) => new THREE.Vector2(p.x, p.y)));
    let tris: number[][];
    try {
      tris = THREE.ShapeUtils.triangulateShape(contourV2, holesV2);
    } catch {
      continue;
    }
    if (tris.length === 0) continue;

    const allPts: Vec2[] = [...contourPts];
    for (const hr of holeRings) allPts.push(...hr);
    const allMapped = allPts.map(mapPointPair3D);

    for (const [ia, ib, ic] of tris) {
      const pa = allMapped[ia];
      const pb = allMapped[ib];
      const pc = allMapped[ic];
      const uva = allPts[ia];
      const uvb = allPts[ib];
      const uvc = allPts[ic];
      if (!pa || !pb || !pc) continue;

      if (!flippedWinding) {
        // Top (+orientedN)
        pushTri(pa.top, pb.top, pc.top, uva, uvb, uvc);
        // Bottom (-orientedN)
        pushTri(pa.bot, pc.bot, pb.bot, uva, uvc, uvb);
      } else {
        pushTri(pa.top, pc.top, pb.top, uva, uvc, uvb);
        pushTri(pa.bot, pb.bot, pc.bot, uva, uvb, uvc);
      }
    }

    // Emit outer boundary walls ONLY on open / cut / cutout-clipped segments (never on uncut fold creases)
    for (let i = 0; i < contourPts.length; i++) {
      const a = contourPts[i];
      const b = contourPts[(i + 1) % contourPts.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 0.02) continue;
      const onUncutCrease = uncutEdges2D.some((ue) =>
        isSegmentCollinearOnUncutEdge2D(a, b, ue.a, ue.b)
      );
      if (!onUncutCrease) {
        pushQuadSideWall(a, b);
      }
    }

    // Emit inner walls for every circular, rectangular, and slot cutout hole
    for (const hr of holeRings) {
      for (let i = 0; i < hr.length; i++) {
        const a = hr[i];
        const b = hr[(i + 1) % hr.length];
        if (Math.hypot(b.x - a.x, b.y - a.y) < 0.01) continue;
        pushQuadSideWall(a, b);
      }
    }
  }

  if (positions.length === 0) return null;

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();

  if (includeUv1) {
    const posAttr = geom.getAttribute('position');
    const normAttr = geom.getAttribute('normal');
    const uv1Arr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      const nx = normAttr ? Math.abs(normAttr.getX(i)) : 0;
      const ny = normAttr ? Math.abs(normAttr.getY(i)) : 1;
      const nz = normAttr ? Math.abs(normAttr.getZ(i)) : 0;
      if (ny >= nx && ny >= nz) {
        uv1Arr[i * 2] = px / 32;
        uv1Arr[i * 2 + 1] = pz / 32;
      } else if (nx >= nz) {
        uv1Arr[i * 2] = pz / 32;
        uv1Arr[i * 2 + 1] = py / 32;
      } else {
        uv1Arr[i * 2] = px / 32;
        uv1Arr[i * 2 + 1] = py / 32;
      }
    }
    geom.setAttribute('uv1', new THREE.BufferAttribute(uv1Arr, 2));
  }

  return geom;
}

/**
 * Clips a 3D mesh edge segment (pA -> pB) against any circle, rect, or slot cutouts that lie on its planes,
 * returning visible `[t0, t1]` parameter intervals outside cutouts so lines never float across empty hole air.
 */
export function clipEdgeIntervalsOutsideCutouts3D(
  state: CompartmentMeshState,
  pA: Vec3,
  pB: Vec3,
  paperBodies?: PaperCompartmentBody[]
): Array<[number, number]> {
  let intervals: Array<[number, number]> = [[0, 1]];
  const subtractInterval = (cut0: number, cut1: number) => {
    const next: Array<[number, number]> = [];
    for (const [s, e] of intervals) {
      if (cut1 <= s + 1e-4 || cut0 >= e - 1e-4) {
        next.push([s, e]);
      } else {
        if (cut0 > s + 1e-3) next.push([s, Math.min(e, cut0)]);
        if (cut1 < e - 1e-3) next.push([Math.max(s, cut1), e]);
      }
    }
    intervals = next;
  };

  // 1. Circle cutouts
  for (const c of state.cutouts) {
    if (intervals.length === 0) break;
    const frame = getPaperCutoutProjectionFrame(state, c);
    const dAx = pA.x - frame.center.x;
    const dAy = pA.y - frame.center.y;
    const dAz = pA.z - frame.center.z;
    const dBx = pB.x - frame.center.x;
    const dBy = pB.y - frame.center.y;
    const dBz = pB.z - frame.center.z;

    if (!c.throughAll) {
      const hA = Math.abs(dAx * frame.normal.x + dAy * frame.normal.y + dAz * frame.normal.z);
      const hB = Math.abs(dBx * frame.normal.x + dBy * frame.normal.y + dBz * frame.normal.z);
      if (hA > 0.8 && hB > 0.8) continue;
    }

    const u0 = dAx * frame.uAxis.x + dAy * frame.uAxis.y + dAz * frame.uAxis.z;
    const v0 = dAx * frame.vAxis.x + dAy * frame.vAxis.y + dAz * frame.vAxis.z;
    const u1 = dBx * frame.uAxis.x + dBy * frame.uAxis.y + dBz * frame.uAxis.z;
    const v1 = dBx * frame.vAxis.x + dBy * frame.vAxis.y + dBz * frame.vAxis.z;
    const du = u1 - u0;
    const dv = v1 - v0;
    const A = du * du + dv * dv;
    const r = Math.max(0.2, c.radius - 0.05);
    if (A < 1e-6) {
      if (u0 * u0 + v0 * v0 < r * r) subtractInterval(0, 1);
      continue;
    }
    const B = 2 * (u0 * du + v0 * dv);
    const C = u0 * u0 + v0 * v0 - r * r;
    const disc = B * B - 4 * A * C;
    if (disc > 0) {
      const sq = Math.sqrt(disc);
      const tMin = (-B - sq) / (2 * A);
      const tMax = (-B + sq) / (2 * A);
      if (tMax > 0 && tMin < 1) {
        subtractInterval(Math.max(0, tMin), Math.min(1, tMax));
      }
    }
  }

  // 2. Rect cutouts
  for (const rc of state.rectCutouts ?? []) {
    if (intervals.length === 0) break;
    const frame = getPaperCutoutProjectionFrame(state, rc);
    const dAx = pA.x - frame.center.x;
    const dAy = pA.y - frame.center.y;
    const dAz = pA.z - frame.center.z;
    const dBx = pB.x - frame.center.x;
    const dBy = pB.y - frame.center.y;
    const dBz = pB.z - frame.center.z;
    if (!rc.throughAll) {
      const hA = Math.abs(dAx * frame.normal.x + dAy * frame.normal.y + dAz * frame.normal.z);
      const hB = Math.abs(dBx * frame.normal.x + dBy * frame.normal.y + dBz * frame.normal.z);
      if (hA > 0.8 && hB > 0.8) continue;
    }
    const u0 = dAx * frame.uAxis.x + dAy * frame.uAxis.y + dAz * frame.uAxis.z;
    const v0 = dAx * frame.vAxis.x + dAy * frame.vAxis.y + dAz * frame.vAxis.z;
    const u1 = dBx * frame.uAxis.x + dBy * frame.uAxis.y + dBz * frame.uAxis.z;
    const v1 = dBx * frame.vAxis.x + dBy * frame.vAxis.y + dBz * frame.vAxis.z;
    const hw = Math.max(0.2, rc.width * 0.5 - 0.05);
    const hd = Math.max(0.2, rc.depth * 0.5 - 0.05);
    const clipAxis = (x0: number, dx: number, minB: number, maxB: number): [number, number] | null => {
      if (Math.abs(dx) < 1e-6) return x0 >= minB && x0 <= maxB ? [0, 1] : null;
      const tA = (minB - x0) / dx;
      const tB = (maxB - x0) / dx;
      return [Math.min(tA, tB), Math.max(tA, tB)];
    };
    const iu = clipAxis(u0, u1 - u0, -hw, hw);
    const iv = clipAxis(v0, v1 - v0, -hd, hd);
    if (iu && iv) {
      const t0 = Math.max(0, iu[0], iv[0]);
      const t1 = Math.min(1, iu[1], iv[1]);
      if (t1 > t0 + 1e-3) subtractInterval(t0, t1);
    }
  }

  // 3. Edge slots
  for (const sl of state.slots ?? []) {
    if (intervals.length === 0) break;
    const g = resolveEdgeSlotGeometry3D(state, sl, paperBodies);
    if (!g.ok) continue;
    const dAx = pA.x - g.pCenter.x;
    const dAy = pA.y - g.pCenter.y;
    const dAz = pA.z - g.pCenter.z;
    const dBx = pB.x - g.pCenter.x;
    const dBy = pB.y - g.pCenter.y;
    const dBz = pB.z - g.pCenter.z;
    const hA = Math.abs(dAx * g.faceNormal.x + dAy * g.faceNormal.y + dAz * g.faceNormal.z);
    const hB = Math.abs(dBx * g.faceNormal.x + dBy * g.faceNormal.y + dBz * g.faceNormal.z);
    if (hA > 0.8 && hB > 0.8) continue;

    const u0 = dAx * g.edgeDir.x + dAy * g.edgeDir.y + dAz * g.edgeDir.z;
    const v0 = dAx * g.inwardDir.x + dAy * g.inwardDir.y + dAz * g.inwardDir.z;
    const u1 = dBx * g.edgeDir.x + dBy * g.edgeDir.y + dBz * g.edgeDir.z;
    const v1 = dBx * g.inwardDir.x + dBy * g.inwardDir.y + dBz * g.inwardDir.z;
    const hl = Math.max(0.2, g.depthMm * 0.5 - 0.05);
    const wMax = Math.max(0.2, g.widthMm - 0.05);

    const clipAxis = (x0: number, dx: number, minB: number, maxB: number): [number, number] | null => {
      if (Math.abs(dx) < 1e-6) return x0 >= minB && x0 <= maxB ? [0, 1] : null;
      const tA = (minB - x0) / dx;
      const tB = (maxB - x0) / dx;
      return [Math.min(tA, tB), Math.max(tA, tB)];
    };
    const iu = clipAxis(u0, u1 - u0, -hl, hl);
    const iv = clipAxis(v0, v1 - v0, -0.1, wMax);
    if (iu && iv) {
      const t0 = Math.max(0, iu[0], iv[0]);
      const t1 = Math.min(1, iu[1], iv[1]);
      if (t1 > t0 + 1e-3) subtractInterval(t0, t1);
    }
  }

  return intervals;
}
