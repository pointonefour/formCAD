import {
  BoxParams,
  CadEntity,
  FoamCutout,
  FoamDesignState,
  GeneratedDieline,
} from '../types/dieline';
import { getCavityInteriorBounds } from './compartmentMeshEngine';

export function createInitialFoamState(params: BoxParams): FoamDesignState {
  const { innerH, clearance } = getCavityInteriorBounds(params);
  return {
    foamHeight: Number(Math.max(8, Math.min(innerH - 1, innerH * 0.78)).toFixed(1)),
    clearance,
    sdfToleranceMm: 1.0,
    sdfResolution: 120,
    cutouts: [],
  };
}

export function buildRoundedRectContour(
  cx: number,
  cz: number,
  width: number,
  depth: number,
  cornerRadius: number
): Array<[number, number]> {
  const hw = Math.max(2, width / 2);
  const hd = Math.max(2, depth / 2);
  const r = Math.max(0, Math.min(cornerRadius, hw - 0.5, hd - 0.5));
  if (r < 0.2) {
    return [
      [cx - hw, cz - hd],
      [cx + hw, cz - hd],
      [cx + hw, cz + hd],
      [cx - hw, cz + hd],
    ];
  }
  const pts: Array<[number, number]> = [];
  const segs = 6;
  const corners: Array<{ x: number; z: number; a0: number }> = [
    { x: cx + hw - r, z: cz - hd + r, a0: -Math.PI / 2 },
    { x: cx + hw - r, z: cz + hd - r, a0: 0 },
    { x: cx - hw + r, z: cz + hd - r, a0: Math.PI / 2 },
    { x: cx - hw + r, z: cz - hd + r, a0: Math.PI },
  ];
  for (const c of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = c.a0 + (i / segs) * (Math.PI / 2);
      pts.push([c.x + Math.cos(a) * r, c.z + Math.sin(a) * r]);
    }
  }
  return pts;
}

export function buildCircleContour(
  cx: number,
  cz: number,
  radius: number,
  segments = 36
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
  }
  return pts;
}

function extractContoursFromSdfGrid(
  sdf: Float32Array,
  cols: number,
  rows: number,
  minX: number,
  minZ: number,
  dx: number,
  dz: number,
  minAreaMm2 = 6,
  minVerts = 4
): Array<Array<[number, number]>> {
  const segments: Array<{ a: [number, number]; b: [number, number] }> = [];
  const interp = (
    p1: [number, number],
    p2: [number, number],
    v1: number,
    v2: number
  ): [number, number] => {
    const dv = v2 - v1;
    const t = Math.abs(dv) < 1e-8 ? 0.5 : Math.max(0, Math.min(1, -v1 / dv));
    return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  };

  for (let j = 0; j < rows - 1; j++) {
    const z0 = minZ + j * dz;
    const z1 = z0 + dz;
    for (let i = 0; i < cols - 1; i++) {
      const x0 = minX + i * dx;
      const x1 = x0 + dx;

      const v0 = sdf[j * cols + i];
      const v1 = sdf[j * cols + (i + 1)];
      const v2 = sdf[(j + 1) * cols + (i + 1)];
      const v3 = sdf[(j + 1) * cols + i];

      const c0 = v0 < 0 ? 8 : 0;
      const c1 = v1 < 0 ? 4 : 0;
      const c2 = v2 < 0 ? 2 : 0;
      const c3 = v3 < 0 ? 1 : 0;
      const mask = c0 | c1 | c2 | c3;
      if (mask === 0 || mask === 15) continue;

      const top = interp([x0, z0], [x1, z0], v0, v1);
      const right = interp([x1, z0], [x1, z1], v1, v2);
      const bottom = interp([x1, z1], [x0, z1], v2, v3);
      const left = interp([x0, z1], [x0, z0], v3, v0);

      switch (mask) {
        case 1:
        case 14:
          segments.push({ a: left, b: bottom });
          break;
        case 2:
        case 13:
          segments.push({ a: bottom, b: right });
          break;
        case 3:
        case 12:
          segments.push({ a: left, b: right });
          break;
        case 4:
        case 11:
          segments.push({ a: top, b: right });
          break;
        case 5:
          segments.push({ a: left, b: top });
          segments.push({ a: bottom, b: right });
          break;
        case 6:
        case 9:
          segments.push({ a: top, b: bottom });
          break;
        case 7:
        case 8:
          segments.push({ a: left, b: top });
          break;
        case 10:
          segments.push({ a: top, b: right });
          segments.push({ a: left, b: bottom });
          break;
      }
    }
  }

  const chainTol = Math.min(0.08, Math.max(0.015, Math.min(dx, dz) * 0.28));
  const rdpEps = Math.min(0.28, Math.max(0.06, Math.min(dx, dz) * 0.4));
  const rawLoops = chainMarchingSegments(segments, chainTol);
  return rawLoops
    .map((loop) => simplifyPolygonRDP(loop, rdpEps))
    .filter((loop) => loop.length >= minVerts && Math.abs(polygonArea(loop)) > minAreaMm2);
}

/**
 * Exact horizontal Plane (`y = planeY`) & 3D Triangle Mesh intersection Boolean contour extractor.
 * Supports multi-part unions, double-sided/duplicate faces, coplanar faces, straddling/oversized meshes,
 * adaptive local-bounds SDF grid, and exact Euclidean distance-to-segment offset (`toleranceMm`, e.g. +0.8 mm).
 */
export function extractExactPlaneIntersectionContours(
  worldTriInput: Float32Array | Float32Array[],
  planeY: number,
  domainL: number,
  domainW: number,
  toleranceMm: number,
  resolution = 160,
  borderClampMm = 0
): {
  contours: Array<Array<[number, number]>>;
  meshMinY: number;
  meshMaxY: number;
  crossingSegmentCount: number;
} | null {
  const parts = Array.isArray(worldTriInput) ? worldTriInput : [worldTriInput];
  if (parts.every((p) => p.length < 9)) return null;

  interface Seg2D {
    ax: number;
    az: number;
    bx: number;
    bz: number;
    nx: number;
    nz: number;
  }
  interface Tri2D {
    ax: number;
    az: number;
    bx: number;
    bz: number;
    cx: number;
    cz: number;
  }
  interface PartSlice {
    segments: Seg2D[];
    coplanarTris: Tri2D[];
    useEvenOddFallback: boolean;
  }

  const quant = (n: number) => Math.round(n * 2000); // 0.0005 mm quant for duplicate-face detection
  const partSlices: PartSlice[] = [];
  const allSegments: Seg2D[] = [];
  const allCoplanarTris: Tri2D[] = [];

  let meshMinY = Infinity;
  let meshMaxY = -Infinity;
  let sliceMinX = Infinity;
  let sliceMaxX = -Infinity;
  let sliceMinZ = Infinity;
  let sliceMaxZ = -Infinity;

  const expandSliceBox = (x: number, z: number) => {
    if (x < sliceMinX) sliceMinX = x;
    if (x > sliceMaxX) sliceMaxX = x;
    if (z < sliceMinZ) sliceMinZ = z;
    if (z > sliceMaxZ) sliceMaxZ = z;
  };

  for (const worldTriPositions of parts) {
    if (worldTriPositions.length < 9) continue;
    const rawSegs: Seg2D[] = [];
    const coplanarTris: Tri2D[] = [];

    const triCount = Math.floor(worldTriPositions.length / 9);
    const epsPlane = 1e-4;
    for (let t = 0; t < triCount; t++) {
      const base = t * 9;
      const ay = worldTriPositions[base + 1];
      const by = worldTriPositions[base + 4];
      const cy = worldTriPositions[base + 7];

      const triMinY = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy);
      const triMaxY = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);
      if (triMinY < meshMinY) meshMinY = triMinY;
      if (triMaxY > meshMaxY) meshMaxY = triMaxY;

      // Fast early rejection for the ~95-99% of triangles not crossing planeY
      if (triMinY > planeY + epsPlane || triMaxY < planeY - epsPlane) {
        continue;
      }

      const ax = worldTriPositions[base];
      const az = worldTriPositions[base + 2];
      const bx = worldTriPositions[base + 3];
      const bz = worldTriPositions[base + 5];
      const cx = worldTriPositions[base + 6];
      const cz = worldTriPositions[base + 8];

      const rawDa = ay - planeY;
      const rawDb = by - planeY;
      const rawDc = cy - planeY;

      if (
        Math.abs(rawDa) <= epsPlane &&
        Math.abs(rawDb) <= epsPlane &&
        Math.abs(rawDc) <= epsPlane
      ) {
        coplanarTris.push({ ax, az, bx, bz, cx, cz });
        expandSliceBox(ax, az);
        expandSliceBox(bx, bz);
        expandSliceBox(cx, cz);
        continue;
      }

      // Half-open Simulation-of-Simplicity perturbation for exact watertight edge crossings
      const da = Math.abs(rawDa) < 1e-6 ? 1e-6 : rawDa;
      const db = Math.abs(rawDb) < 1e-6 ? 1e-6 : rawDb;
      const dc = Math.abs(rawDc) < 1e-6 ? 1e-6 : rawDc;

      let ptCount = 0;
      let p0x = 0;
      let p0z = 0;
      let p1x = 0;
      let p1z = 0;

      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        const u = da / (da - db);
        p0x = ax + (bx - ax) * u;
        p0z = az + (bz - az) * u;
        ptCount = 1;
      }
      if ((db > 0 && dc < 0) || (db < 0 && dc > 0)) {
        const u = db / (db - dc);
        const ix = bx + (cx - bx) * u;
        const iz = bz + (cz - bz) * u;
        if (ptCount === 0) {
          p0x = ix;
          p0z = iz;
        } else {
          p1x = ix;
          p1z = iz;
        }
        ptCount += 1;
      }
      if (ptCount < 2 && ((dc > 0 && da < 0) || (dc < 0 && da > 0))) {
        const u = dc / (dc - da);
        const ix = cx + (ax - cx) * u;
        const iz = cz + (az - cz) * u;
        if (ptCount === 0) {
          p0x = ix;
          p0z = iz;
        } else {
          p1x = ix;
          p1z = iz;
        }
        ptCount += 1;
      }

      if (ptCount === 2) {
        const segLen = Math.hypot(p1x - p0x, p1z - p0z);
        if (segLen > 1e-5) {
          const abx = bx - ax;
          const aby = by - ay;
          const abz = bz - az;
          const acx = cx - ax;
          const acy = cy - ay;
          const acz = cz - az;
          const nx = aby * acz - abz * acy;
          const nz = abx * acy - aby * acx;
          rawSegs.push({
            ax: p0x,
            az: p0z,
            bx: p1x,
            bz: p1z,
            nx,
            nz,
          });
          expandSliceBox(p0x, p0z);
          expandSliceBox(p1x, p1z);
        }
      }
    }

    // Deduplicate identical/double-sided segments within this part
    const seen = new Map<string, Seg2D>();
    let duplicateCount = 0;
    for (const seg of rawSegs) {
      const k1 = `${quant(seg.ax)},${quant(seg.az)}`;
      const k2 = `${quant(seg.bx)},${quant(seg.bz)}`;
      const key = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      if (seen.has(key)) {
        duplicateCount += 1;
      } else {
        seen.set(key, seg);
      }
    }

    const deduped = Array.from(seen.values());
    const useEvenOddFallback = duplicateCount > 0;
    if (deduped.length > 0 || coplanarTris.length > 0) {
      partSlices.push({ segments: deduped, coplanarTris, useEvenOddFallback });
      for (const s of deduped) allSegments.push(s);
      for (const ct of coplanarTris) allCoplanarTris.push(ct);
    }
  }

  if (allSegments.length === 0 && allCoplanarTris.length === 0) {
    return null;
  }

  const tol = Math.max(0, toleranceMm);
  const halfDomX = domainL / 2;
  const halfDomZ = domainW / 2;

  // Reject only if the dilated cross-section misses the paper/foam domain completely
  if (
    sliceMaxX + tol < -halfDomX ||
    sliceMinX - tol > halfDomX ||
    sliceMaxZ + tol < -halfDomZ ||
    sliceMinZ - tol > halfDomZ
  ) {
    return null;
  }

  const outerPad = borderClampMm > 0 ? 0 : Math.max(tol + 8, 14);
  const domMinX = -halfDomX - outerPad;
  const domMaxX = halfDomX + outerPad;
  const domMinZ = -halfDomZ - outerPad;
  const domMaxZ = halfDomZ + outerPad;

  const localMargin = Math.max(tol + 6, 8);
  const minX =
    borderClampMm > 0 ? domMinX : Math.max(domMinX, sliceMinX - localMargin);
  const maxX =
    borderClampMm > 0 ? domMaxX : Math.min(domMaxX, sliceMaxX + localMargin);
  const minZ =
    borderClampMm > 0 ? domMinZ : Math.max(domMinZ, sliceMinZ - localMargin);
  const maxZ =
    borderClampMm > 0 ? domMaxZ : Math.min(domMaxZ, sliceMaxZ + localMargin);

  const gridL = Math.max(8, maxX - minX);
  const gridW = Math.max(8, maxZ - minZ);

  const res = Math.max(108, Math.min(184, Math.round(resolution)));
  const cols = gridL >= gridW ? res : Math.max(72, Math.round((gridL / gridW) * res));
  const rows = gridW > gridL ? res : Math.max(72, Math.round((gridW / gridL) * res));
  const dx = gridL / (cols - 1);
  const dz = gridW / (rows - 1);

  const inside = new Uint8Array(cols * rows);
  let insideCount = 0;

  // 1. Scanline classification per sub-mesh part (non-zero winding or deduplicated even-odd, plus +Z backup)
  for (const part of partSlices) {
    const segs = part.segments;
    if (segs.length === 0) continue;

    const partInside = new Uint8Array(cols * rows);

    // Check if normals are reliable (total signed area / winding check across sample rows)
    let oddRowCount = 0;
    let nonzeroUsed = false;
    const useWinding = !part.useEvenOddFallback;

    for (let j = 0; j < rows; j++) {
      const pz = minZ + j * dz;
      const hits: Array<{ x: number; dir: number }> = [];
      for (let s = 0; s < segs.length; s++) {
        const seg = segs[s];
        if ((seg.az > pz) !== (seg.bz > pz)) {
          const t = (pz - seg.az) / (seg.bz - seg.az);
          const x = seg.ax + (seg.bx - seg.ax) * t;
          const dir = seg.nx < 0 ? 1 : seg.nx > 0 ? -1 : 0;
          hits.push({ x, dir });
        }
      }
      if (hits.length < 2) continue;
      hits.sort((a, b) => a.x - b.x);

      let canWind = useWinding && hits.every((h) => h.dir !== 0);
      if (canWind) {
        let w = 0;
        for (let k = 0; k < hits.length; k++) w += hits[k].dir;
        if (w !== 0) canWind = false;
      }

      if (canWind) {
        nonzeroUsed = true;
        let w = 0;
        for (let k = 0; k + 1 < hits.length; k++) {
          w += hits[k].dir;
          if (w !== 0) {
            const i0 = Math.max(0, Math.ceil((hits[k].x - minX) / dx));
            const i1 = Math.min(cols - 1, Math.floor((hits[k + 1].x - minX) / dx));
            for (let i = i0; i <= i1; i++) partInside[j * cols + i] = 1;
          }
        }
      } else if (hits.length % 2 === 0) {
        for (let k = 0; k + 1 < hits.length; k += 2) {
          const i0 = Math.max(0, Math.ceil((hits[k].x - minX) / dx));
          const i1 = Math.min(cols - 1, Math.floor((hits[k + 1].x - minX) / dx));
          for (let i = i0; i <= i1; i++) partInside[j * cols + i] = 1;
        }
      } else {
        oddRowCount += 1;
      }
    }

    // +Z column scanline repair for any cracked/odd rows or overlapping non-zero meshes
    if (oddRowCount > 0 || !nonzeroUsed) {
      for (let i = 0; i < cols; i++) {
        const px = minX + i * dx;
        const hits: Array<{ z: number; dir: number }> = [];
        for (let s = 0; s < segs.length; s++) {
          const seg = segs[s];
          if ((seg.ax > px) !== (seg.bx > px)) {
            const t = (px - seg.ax) / (seg.bx - seg.ax);
            const z = seg.az + (seg.bz - seg.az) * t;
            const dir = seg.nz < 0 ? 1 : seg.nz > 0 ? -1 : 0;
            hits.push({ z, dir });
          }
        }
        if (hits.length < 2) continue;
        hits.sort((a, b) => a.z - b.z);

        let canWind = useWinding && hits.every((h) => h.dir !== 0);
        if (canWind) {
          let w = 0;
          for (let k = 0; k < hits.length; k++) w += hits[k].dir;
          if (w !== 0) canWind = false;
        }

        if (canWind) {
          let w = 0;
          for (let k = 0; k + 1 < hits.length; k++) {
            w += hits[k].dir;
            if (w !== 0) {
              const j0 = Math.max(0, Math.ceil((hits[k].z - minZ) / dz));
              const j1 = Math.min(rows - 1, Math.floor((hits[k + 1].z - minZ) / dz));
              for (let j = j0; j <= j1; j++) partInside[j * cols + i] = 1;
            }
          }
        } else if (hits.length % 2 === 0 && oddRowCount > 0) {
          for (let k = 0; k + 1 < hits.length; k += 2) {
            const j0 = Math.max(0, Math.ceil((hits[k].z - minZ) / dz));
            const j1 = Math.min(rows - 1, Math.floor((hits[k + 1].z - minZ) / dz));
            for (let j = j0; j <= j1; j++) partInside[j * cols + i] = 1;
          }
        }
      }
    }

    for (let k = 0; k < cols * rows; k++) {
      if (partInside[k] && !inside[k]) {
        inside[k] = 1;
        insideCount += 1;
      }
    }
  }

  // 2. Rasterize any triangles lying coplanar on planeY
  for (const tri of allCoplanarTris) {
    const triMinX = Math.min(tri.ax, tri.bx, tri.cx);
    const triMaxX = Math.max(tri.ax, tri.bx, tri.cx);
    const triMinZ = Math.min(tri.az, tri.bz, tri.cz);
    const triMaxZ = Math.max(tri.az, tri.bz, tri.cz);
    const i0 = Math.max(0, Math.floor((triMinX - minX) / dx));
    const i1 = Math.min(cols - 1, Math.ceil((triMaxX - minX) / dx));
    const j0 = Math.max(0, Math.floor((triMinZ - minZ) / dz));
    const j1 = Math.min(rows - 1, Math.ceil((triMaxZ - minZ) / dz));
    const denom = (tri.bz - tri.cz) * (tri.ax - tri.cx) + (tri.cx - tri.bx) * (tri.az - tri.cz);
    if (Math.abs(denom) < 1e-8) continue;
    for (let j = j0; j <= j1; j++) {
      const pz = minZ + j * dz;
      for (let i = i0; i <= i1; i++) {
        const px = minX + i * dx;
        const w1 = ((tri.bz - tri.cz) * (px - tri.cx) + (tri.cx - tri.bx) * (pz - tri.cz)) / denom;
        const w2 = ((tri.cz - tri.az) * (px - tri.cx) + (tri.ax - tri.cx) * (pz - tri.cz)) / denom;
        const w3 = 1 - w1 - w2;
        if (w1 >= -0.001 && w2 >= -0.001 && w3 >= -0.001) {
          const idx = j * cols + i;
          if (!inside[idx]) {
            inside[idx] = 1;
            insideCount += 1;
          }
        }
      }
    }
  }

  // 3. Exact Euclidean distance ribbon around intersection segments (plus deduplicated coplanar edges)
  const distSegments: Array<{ ax: number; az: number; bx: number; bz: number }> = [
    ...allSegments,
  ];
  if (allCoplanarTris.length > 0) {
    const coplanarSeen = new Set<string>();
    const addCopEdge = (ax: number, az: number, bx: number, bz: number) => {
      const k1 = `${quant(ax)},${quant(az)}`;
      const k2 = `${quant(bx)},${quant(bz)}`;
      if (k1 === k2) return;
      const key = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      if (!coplanarSeen.has(key)) {
        coplanarSeen.add(key);
        distSegments.push({ ax, az, bx, bz });
      }
    };
    for (const t of allCoplanarTris) {
      addCopEdge(t.ax, t.az, t.bx, t.bz);
      addCopEdge(t.bx, t.bz, t.cx, t.cz);
      addCopEdge(t.cx, t.cz, t.ax, t.az);
    }
  }

  const maxReach = tol + 3 * Math.max(dx, dz) + 0.5;
  const distToSeg = new Float32Array(cols * rows).fill(maxReach);

  for (let s = 0; s < distSegments.length; s++) {
    const seg = distSegments[s];
    const sMinX = Math.min(seg.ax, seg.bx) - maxReach;
    const sMaxX = Math.max(seg.ax, seg.bx) + maxReach;
    const sMinZ = Math.min(seg.az, seg.bz) - maxReach;
    const sMaxZ = Math.max(seg.az, seg.bz) + maxReach;

    const i0 = Math.max(0, Math.floor((sMinX - minX) / dx));
    const i1 = Math.min(cols - 1, Math.ceil((sMaxX - minX) / dx));
    const j0 = Math.max(0, Math.floor((sMinZ - minZ) / dz));
    const j1 = Math.min(rows - 1, Math.ceil((sMaxZ - minZ) / dz));

    const vx = seg.bx - seg.ax;
    const vz = seg.bz - seg.az;
    const len2 = vx * vx + vz * vz;

    for (let j = j0; j <= j1; j++) {
      const pz = minZ + j * dz;
      for (let i = i0; i <= i1; i++) {
        const px = minX + i * dx;
        const t =
          len2 < 1e-9
            ? 0
            : Math.max(0, Math.min(1, ((px - seg.ax) * vx + (pz - seg.az) * vz) / len2));
        const d = Math.hypot(px - (seg.ax + t * vx), pz - (seg.az + t * vz));
        const idx = j * cols + i;
        if (d < distToSeg[idx]) distToSeg[idx] = d;
      }
    }
  }

  const sdf = new Float32Array(cols * rows);
  const effBand = insideCount < 4 ? Math.max(tol, 0.55 * Math.max(dx, dz)) : Math.max(1e-3, tol);
  for (let k = 0; k < cols * rows; k++) {
    const signed = inside[k] ? -distToSeg[k] : distToSeg[k];
    sdf[k] = signed - effBand;
  }

  // Always close the outermost pixel rim of the padded evaluation grid so boundary-straddling contours close cleanly
  const rimVal = borderClampMm > 0 ? borderClampMm : 0.5;
  for (let i = 0; i < cols; i++) {
    sdf[i] = Math.max(sdf[i], rimVal);
    sdf[(rows - 1) * cols + i] = Math.max(sdf[(rows - 1) * cols + i], rimVal);
  }
  for (let j = 0; j < rows; j++) {
    sdf[j * cols] = Math.max(sdf[j * cols], rimVal);
    sdf[j * cols + cols - 1] = Math.max(sdf[j * cols + cols - 1], rimVal);
  }

  const contours = extractContoursFromSdfGrid(sdf, cols, rows, minX, minZ, dx, dz, 0.5, 3);
  if (contours.length === 0) return null;
  return { contours, meshMinY, meshMaxY, crossingSegmentCount: allSegments.length };
}

/**
 * Shared 2D SDF + Marching Squares + RDP contour extractor.
 * Supports full XZ silhouette projection of all mesh triangles.
 */
export function extractSdfContoursFromTriangles(
  worldTriPositions: Float32Array,
  domainL: number,
  domainW: number,
  toleranceMm: number,
  resolution: number,
  options?: {
    slicePlane?: { y: number; bandMm: number };
    borderClampMm?: number;
  }
): {
  contours: Array<Array<[number, number]>>;
  meshMinY: number;
  meshMaxY: number;
} | null {
  if (worldTriPositions.length < 9) return null;

  if (options?.slicePlane) {
    const exact = extractExactPlaneIntersectionContours(
      worldTriPositions,
      options.slicePlane.y,
      domainL,
      domainW,
      toleranceMm,
      Math.max(resolution, 148),
      options.borderClampMm ?? 0
    );
    if (exact) {
      return {
        contours: exact.contours,
        meshMinY: exact.meshMinY,
        meshMaxY: exact.meshMaxY,
      };
    }
    return null;
  }

  const res = Math.max(64, Math.min(180, Math.round(resolution)));
  const cols = res;
  const rows = Math.max(48, Math.round((domainW / domainL) * res));
  const minX = -domainL / 2;
  const minZ = -domainW / 2;
  const dx = domainL / (cols - 1);
  const dz = domainW / (rows - 1);

  const occupancy = new Uint8Array(cols * rows);
  let meshMinY = Infinity;
  let meshMaxY = -Infinity;
  let hitCount = 0;

  // Rasterize triangles onto XZ grid
  const triCount = Math.floor(worldTriPositions.length / 9);
  for (let t = 0; t < triCount; t++) {
    const base = t * 9;
    const ax = worldTriPositions[base];
    const ay = worldTriPositions[base + 1];
    const az = worldTriPositions[base + 2];
    const bx = worldTriPositions[base + 3];
    const by = worldTriPositions[base + 4];
    const bz = worldTriPositions[base + 5];
    const cx = worldTriPositions[base + 6];
    const cy = worldTriPositions[base + 7];
    const cz = worldTriPositions[base + 8];

    meshMinY = Math.min(meshMinY, ay, by, cy);
    meshMaxY = Math.max(meshMaxY, ay, by, cy);

    const triMinX = Math.min(ax, bx, cx);
    const triMaxX = Math.max(ax, bx, cx);
    const triMinZ = Math.min(az, bz, cz);
    const triMaxZ = Math.max(az, bz, cz);

    const i0 = Math.max(1, Math.floor((triMinX - minX) / dx));
    const i1 = Math.min(cols - 2, Math.ceil((triMaxX - minX) / dx));
    const j0 = Math.max(1, Math.floor((triMinZ - minZ) / dz));
    const j1 = Math.min(rows - 2, Math.ceil((triMaxZ - minZ) / dz));

    const denom = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(denom) < 1e-8) continue;

    for (let j = j0; j <= j1; j++) {
      const pz = minZ + j * dz;
      for (let i = i0; i <= i1; i++) {
        const px = minX + i * dx;
        const w1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / denom;
        const w2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / denom;
        const w3 = 1 - w1 - w2;
        if (w1 >= -0.001 && w2 >= -0.001 && w3 >= -0.001) {
          const idx = j * cols + i;
          if (!occupancy[idx]) {
            occupancy[idx] = 1;
            hitCount += 1;
          }
        }
      }
    }
  }

  if (hitCount < 4) return null;

  // Compute 2-pass Chamfer Euclidean Distance Field (outside positive, inside negative)
  const INF = 1e9;
  const distOut = new Float32Array(cols * rows);
  const distIn = new Float32Array(cols * rows);
  for (let k = 0; k < cols * rows; k++) {
    distOut[k] = occupancy[k] ? 0 : INF;
    distIn[k] = occupancy[k] ? INF : 0;
  }

  const stepH = dx;
  const stepV = dz;
  const stepD = Math.hypot(dx, dz);

  const sweep = (arr: Float32Array) => {
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const k = j * cols + i;
        let d = arr[k];
        d = Math.min(d, arr[k - 1] + stepH);
        d = Math.min(d, arr[k - cols] + stepV);
        d = Math.min(d, arr[k - cols - 1] + stepD);
        d = Math.min(d, arr[k - cols + 1] + stepD);
        arr[k] = d;
      }
    }
    for (let j = rows - 2; j >= 1; j--) {
      for (let i = cols - 2; i >= 1; i--) {
        const k = j * cols + i;
        let d = arr[k];
        d = Math.min(d, arr[k + 1] + stepH);
        d = Math.min(d, arr[k + cols] + stepV);
        d = Math.min(d, arr[k + cols + 1] + stepD);
        d = Math.min(d, arr[k + cols - 1] + stepD);
        arr[k] = d;
      }
    }
  };

  sweep(distOut);
  sweep(distIn);

  // Signed distance offset by toleranceMm so sdf < 0 inside dilated pocket cavity
  const tol = Math.max(0, toleranceMm);
  const sdf = new Float32Array(cols * rows);
  for (let k = 0; k < cols * rows; k++) {
    const rawSdf = occupancy[k] ? -distIn[k] : distOut[k];
    sdf[k] = rawSdf - tol;
  }

  // Clamp outer margin to preserve outer sheet/foam rim if requested
  const borderClamp = options?.borderClampMm ?? 1;
  if (borderClamp > 0) {
    for (let i = 0; i < cols; i++) {
      sdf[i] = Math.max(sdf[i], borderClamp);
      sdf[(rows - 1) * cols + i] = Math.max(sdf[(rows - 1) * cols + i], borderClamp);
    }
    for (let j = 0; j < rows; j++) {
      sdf[j * cols] = Math.max(sdf[j * cols], borderClamp);
      sdf[j * cols + cols - 1] = Math.max(sdf[j * cols + cols - 1], borderClamp);
    }
  }

  const contours = extractContoursFromSdfGrid(sdf, cols, rows, minX, minZ, dx, dz);
  if (contours.length === 0) return null;
  return { contours, meshMinY, meshMaxY };
}


/**
 * Computes a 2D Signed Distance Field (SDF) of laid 3D mesh triangles projected onto the
 * foam XZ top plane, dilates by `toleranceMm`, and extracts clean Boolean contours via
 * Marching Squares + Ramer-Douglas-Peucker simplification.
 */
export function extractMeshSdfCutouts(
  worldTriPositions: Float32Array,
  foamL: number,
  foamW: number,
  foamH: number,
  toleranceMm: number,
  resolution: number,
  sourceMeshId: string,
  label: string,
  cutDepthOverride?: number
): FoamCutout | null {
  const res = extractSdfContoursFromTriangles(
    worldTriPositions,
    foamL,
    foamW,
    toleranceMm,
    resolution,
    { borderClampMm: 1 }
  );
  if (!res) return null;

  const { contours, meshMinY, meshMaxY } = res;
  const tol = Math.max(0, toleranceMm);

  // Derive pocket depth from explicit override or realistic mesh placement in Y
  const rawMeshHeight = Math.max(4, meshMaxY - meshMinY);
  const penetration = foamH - meshMinY;
  const autoDepth =
    penetration > 2
      ? Math.min(foamH, Math.max(4, Number((penetration + 0.5).toFixed(1))))
      : Math.min(foamH - 2, Math.max(5, Number((rawMeshHeight * 0.55).toFixed(1))));
  const cutDepth =
    cutDepthOverride !== undefined && Number.isFinite(cutDepthOverride)
      ? Math.max(2, Math.min(foamH, Number(cutDepthOverride.toFixed(1))))
      : autoDepth;

  return {
    id: `sdf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: 'sdf',
    sourceMeshId,
    label: `${label} (SDF)`,
    toleranceMm: tol,
    cutDepth,
    contours,
  };
}

function chainMarchingSegments(
  segments: Array<{ a: [number, number]; b: [number, number] }>,
  tol = 0.08
): Array<Array<[number, number]>> {
  const used = new Uint8Array(segments.length);
  const loops: Array<Array<[number, number]>> = [];

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const pts: Array<[number, number]> = [segments[i].a, segments[i].b];
    let head = segments[i].b;
    const start = segments[i].a;

    for (let iter = 0; iter < segments.length; iter++) {
      if (Math.hypot(head[0] - start[0], head[1] - start[1]) < tol && pts.length >= 4) {
        break;
      }
      let nextIdx = -1;
      let reversed = false;
      let bestDist = tol;

      for (let j = 0; j < segments.length; j++) {
        if (used[j]) continue;
        const da = Math.hypot(segments[j].a[0] - head[0], segments[j].a[1] - head[1]);
        if (da < bestDist) {
          bestDist = da;
          nextIdx = j;
          reversed = false;
        }
        const db = Math.hypot(segments[j].b[0] - head[0], segments[j].b[1] - head[1]);
        if (db < bestDist) {
          bestDist = db;
          nextIdx = j;
          reversed = true;
        }
      }

      if (nextIdx === -1) break;
      used[nextIdx] = 1;
      head = reversed ? segments[nextIdx].a : segments[nextIdx].b;
      pts.push(head);
    }

    if (pts.length >= 4) {
      if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < tol) {
        pts.pop();
      }
      if (pts.length >= 3) loops.push(pts);
    }
  }

  return loops;
}

function simplifyPolygonRDP(pts: Array<[number, number]>, epsilon: number): Array<[number, number]> {
  if (pts.length <= 4) return pts;
  const distSqPointSeg = (p: [number, number], a: [number, number], b: [number, number]) => {
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const l2 = vx * vx + vz * vz;
    if (l2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2));
    return Math.hypot(p[0] - (a[0] + t * vx), p[1] - (a[1] + t * vz));
  };

  const rdp = (arr: Array<[number, number]>): Array<[number, number]> => {
    if (arr.length <= 2) return arr;
    let maxD = 0;
    let idx = 0;
    const first = arr[0];
    const last = arr[arr.length - 1];
    for (let i = 1; i < arr.length - 1; i++) {
      const d = distSqPointSeg(arr[i], first, last);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > epsilon) {
      const left = rdp(arr.slice(0, idx + 1));
      const right = rdp(arr.slice(idx));
      return [...left.slice(0, -1), ...right];
    }
    return [first, last];
  };

  const closed = [...pts, pts[0]];
  const res = rdp(closed);
  if (res.length > 1) res.pop();
  return res;
}

function polygonArea(pts: Array<[number, number]>): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

/**
 * Emits a 1:1 Technical Drawing for the CNC/die-cut EVA or PU foam insert block,
 * including perimeter cut, Boolean pockets, cavity dimensions, and pocket depths.
 */
export function buildFoamTechnicalDieline(
  foamState: FoamDesignState,
  params: BoxParams
): GeneratedDieline {
  const { innerL, innerW, innerH } = getCavityInteriorBounds(params);
  const entities: CadEntity[] = [];
  const hx = innerL / 2;
  const hz = innerW / 2;

  const fmt = (mm: number) =>
    params.unit === 'in' ? `${(mm / 25.4).toFixed(2)} in` : `${mm.toFixed(1)} mm`;

  // Outer cuboid boundary (CUT)
  entities.push(
    { kind: 'line', layer: 'CUT', x1: -hx, y1: -hz, x2: hx, y2: -hz },
    { kind: 'line', layer: 'CUT', x1: hx, y1: -hz, x2: hx, y2: hz },
    { kind: 'line', layer: 'CUT', x1: hx, y1: hz, x2: -hx, y2: hz },
    { kind: 'line', layer: 'CUT', x1: -hx, y1: hz, x2: -hx, y2: -hz }
  );

  let cutLengthMm = (innerL + innerW) * 2;
  let cutoutAreaMm2 = 0;

  for (const c of foamState.cutouts) {
    if (c.kind === 'rect') {
      const contour = buildRoundedRectContour(c.cx, c.cz, c.width, c.depth, c.cornerRadius);
      for (let i = 0; i < contour.length; i++) {
        const a = contour[i];
        const b = contour[(i + 1) % contour.length];
        entities.push({ kind: 'line', layer: 'CUT', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
        cutLengthMm += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      cutoutAreaMm2 += c.width * c.depth;
      entities.push({
        kind: 'text',
        layer: 'DIMENSIONS',
        x: c.cx,
        y: c.cz - 2.2,
        text: `${fmt(c.width)} x ${fmt(c.depth)}`,
        size: 3.1,
        align: 'center',
      });
      entities.push({
        kind: 'text',
        layer: 'DIMENSIONS',
        x: c.cx,
        y: c.cz + 2.8,
        text: `DEPTH ${fmt(c.cutDepth)}${c.cutDepth >= foamState.foamHeight ? ' (THRU)' : ''}`,
        size: 2.7,
        align: 'center',
      });
    } else if (c.kind === 'circle') {
      entities.push({ kind: 'circle', layer: 'CUT', cx: c.cx, cy: c.cz, r: c.radius });
      cutLengthMm += 2 * Math.PI * c.radius;
      cutoutAreaMm2 += Math.PI * c.radius * c.radius;
      entities.push({
        kind: 'text',
        layer: 'DIMENSIONS',
        x: c.cx,
        y: c.cz - 2.0,
        text: `DIA ${fmt(c.radius * 2)}`,
        size: 3.0,
        align: 'center',
      });
      entities.push({
        kind: 'text',
        layer: 'DIMENSIONS',
        x: c.cx,
        y: c.cz + 2.6,
        text: `DEPTH ${fmt(c.cutDepth)}${c.cutDepth >= foamState.foamHeight ? ' (THRU)' : ''}`,
        size: 2.6,
        align: 'center',
      });
    } else {
      for (const loop of c.contours) {
        for (let i = 0; i < loop.length; i++) {
          const a = loop[i];
          const b = loop[(i + 1) % loop.length];
          entities.push({ kind: 'line', layer: 'CUT', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
          cutLengthMm += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
        cutoutAreaMm2 += Math.abs(polygonArea(loop));
      }
      // Label centroid of primary SDF contour
      const first = c.contours[0];
      if (first && first.length > 0) {
        let sx = 0;
        let sz = 0;
        for (const p of first) {
          sx += p[0];
          sz += p[1];
        }
        sx /= first.length;
        sz /= first.length;
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: sx,
          y: sz - 2.2,
          text: `${c.label} (+${c.toleranceMm.toFixed(1)}mm)`,
          size: 2.9,
          align: 'center',
        });
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: sx,
          y: sz + 2.8,
          text: `DEPTH ${fmt(c.cutDepth)}${c.cutDepth >= foamState.foamHeight ? ' (THRU)' : ''}`,
          size: 2.6,
          align: 'center',
        });
      }
    }
  }

  // Overall cuboid technical dimensions
  entities.push(
    {
      kind: 'dimension',
      layer: 'DIMENSIONS',
      x1: -hx,
      y1: hz,
      x2: hx,
      y2: hz,
      offset: 14,
      label: `FOAM L ${fmt(innerL)}`,
    },
    {
      kind: 'dimension',
      layer: 'DIMENSIONS',
      x1: hx,
      y1: -hz,
      x2: hx,
      y2: hz,
      offset: 14,
      label: `FOAM W ${fmt(innerW)}`,
    },
    {
      kind: 'text',
      layer: 'DIMENSIONS',
      x: 0,
      y: -hz - 8,
      text: `FOAM BLOCK THICKNESS: ${fmt(foamState.foamHeight)} · CLEARANCE: ${fmt(foamState.clearance)}/SIDE`,
      size: 3.4,
      align: 'center',
    }
  );

  const pad = 28;
  return {
    entities,
    bounds: {
      minX: -hx,
      minY: -hz,
      maxX: hx,
      maxY: hz,
      width: innerL,
      height: innerW,
    },
    sheetBounds: {
      minX: -hx - pad,
      minY: -hz - pad,
      maxX: hx + pad + 18,
      maxY: hz + pad + 18,
      width: innerL + pad * 2 + 18,
      height: innerW + pad * 2 + 18,
    },
    components: [
      {
        id: 'foam-insert',
        code: 'FM-01',
        name: 'CNC / Die-Cut Foam Cuboid Insert',
        innerDimensions: { l: innerL, w: innerW, h: innerH },
        outerDimensions: { l: innerL, w: innerW, h: foamState.foamHeight },
        flatBlankWidth: innerL,
        flatBlankHeight: innerW,
        creaseOffset: 0,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm: 0,
        areaSqM: Math.max(0, innerL * innerW - cutoutAreaMm2) / 1_000_000,
        notes: `${foamState.cutouts.length} boolean cutouts · Block H ${fmt(foamState.foamHeight)}`,
      },
    ],
    wrapPlacements: [],
    compensationSummary: {
      method: params.creaseMethod,
      boardThickness: foamState.foamHeight,
      vGrooveDepth: 0,
      vGrooveKerf: 0,
      bendAllowance: 0,
      doubleCreaseGap: 0,
      hingeGutter: 0,
      lidInnerOffset: 0,
    },
  };
}
