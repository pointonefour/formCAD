import polygonClipping, { MultiPolygon, Polygon, Ring } from 'polygon-clipping';
import {
  BoxParams,
  CadEntity,
  FoamCutout,
  FoamDesignState,
  GeneratedDieline,
} from '../types/dieline';
import { getCavityInteriorBounds, SymmetrizeDirection } from './compartmentMeshEngine';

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


function roundCoord(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function sanitizeOpenRing(
  rawPts: Array<[number, number]>,
  minDistMm = 0.02,
  minAreaMm2 = 0.08
): Array<[number, number]> {
  if (rawPts.length < 3) return [];
  const dedup: Array<[number, number]> = [];
  for (let i = 0; i < rawPts.length; i++) {
    const px = roundCoord(rawPts[i][0]);
    const pz = roundCoord(rawPts[i][1]);
    if (
      dedup.length === 0 ||
      Math.hypot(px - dedup[dedup.length - 1][0], pz - dedup[dedup.length - 1][1]) >= minDistMm
    ) {
      dedup.push([px, pz]);
    }
  }
  while (
    dedup.length >= 2 &&
    Math.hypot(
      dedup[dedup.length - 1][0] - dedup[0][0],
      dedup[dedup.length - 1][1] - dedup[0][1]
    ) < minDistMm
  ) {
    dedup.pop();
  }
  if (dedup.length < 3) return [];
  if (Math.abs(polygonArea(dedup)) < minAreaMm2) return [];
  return dedup;
}

function toClosedRing(pts: Array<[number, number]>): Ring | null {
  const clean = sanitizeOpenRing(pts);
  if (clean.length < 3) return null;
  const ring: Ring = clean.map(([x, z]) => [x, z]);
  ring.push([ring[0][0], ring[0][1]]);
  return ring;
}

function multiPolygonToBooleanPolygons(mp: MultiPolygon): FoamBooleanPolygon[] {
  const result: FoamBooleanPolygon[] = [];
  for (const poly of mp) {
    if (!poly || poly.length === 0) continue;
    const outer = sanitizeOpenRing(poly[0]);
    if (outer.length < 3) continue;
    const holes: Array<Array<[number, number]>> = [];
    for (let h = 1; h < poly.length; h++) {
      const hole = sanitizeOpenRing(poly[h]);
      if (hole.length >= 3) {
        holes.push(hole);
      }
    }
    result.push({ outer, holes });
  }
  return result;
}

/**
 * Computes the 2D Convex Hull (CCW in XZ) of a point set using Andrew's monotone chain.
 */
export function computeConvexHull2D(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length < 3) return [];

  // Quantize to 0.01 mm grid to deduplicate dense mesh vertices before sorting
  const uniqueMap = new Map<string, [number, number]>();
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const z = pts[i][1];
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const key = `${Math.round(x * 100)},${Math.round(z * 100)}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, [x, z]);
    }
  }

  const sorted = Array.from(uniqueMap.values()).sort((a, b) =>
    a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]
  );
  if (sorted.length < 3) return [];

  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: Array<[number, number]> = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-7) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-7) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  const hull = lower.concat(upper);
  if (hull.length < 3 || Math.abs(polygonArea(hull)) < 0.25) return [];
  return polygonArea(hull) < 0 ? hull.reverse() : hull;
}

/**
 * Outward rounded-corner Minkowski offset of a strictly convex CCW 2D polygon.
 * Guarantees a simple, hole-free, non-self-intersecting convex contour with +offsetMm clearance.
 */
function offsetConvexPolygonCCW(
  hullCCW: Array<[number, number]>,
  offsetMm: number
): Array<[number, number]> {
  if (hullCCW.length < 3 || offsetMm <= 1e-3) return hullCCW;
  const n = hullCCW.length;

  // Outward unit normal for edge i -> (i+1) of a CCW polygon in XZ: (dz/len, -dx/len)
  const edgeNormals: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = hullCCW[i];
    const b = hullCCW[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-7) {
      edgeNormals.push([0, 0]);
    } else {
      edgeNormals.push([dz / len, -dx / len]);
    }
  }

  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const prevN = edgeNormals[(i - 1 + n) % n];
    const nextN = edgeNormals[i];
    const v = hullCCW[i];

    const prevLen = Math.hypot(prevN[0], prevN[1]);
    const nextLen = Math.hypot(nextN[0], nextN[1]);
    if (prevLen < 0.5 || nextLen < 0.5) continue;

    const a0 = Math.atan2(prevN[1], prevN[0]);
    let delta = Math.atan2(nextN[1], nextN[0]) - a0;
    while (delta <= 0) delta += Math.PI * 2;
    if (delta > Math.PI + 1e-4) {
      const bx = prevN[0] + nextN[0];
      const bz = prevN[1] + nextN[1];
      const bl = Math.hypot(bx, bz) || 1;
      out.push([v[0] + (bx / bl) * offsetMm, v[1] + (bz / bl) * offsetMm]);
      continue;
    }

    const steps = Math.max(1, Math.min(8, Math.ceil(delta / (Math.PI / 8))));
    for (let s = 0; s <= steps; s++) {
      const ang = a0 + (delta * s) / steps;
      out.push([v[0] + Math.cos(ang) * offsetMm, v[1] + Math.sin(ang) * offsetMm]);
    }
  }

  return sanitizeOpenRing(out, 0.04, 0.25);
}

/**
 * Computes the 2D Convex Hull silhouette of imported 3D mesh triangles projected onto the
 * foam XZ top plane, ignoring all internal holes and islands, dilates outward by `toleranceMm`,
 * and clips cleanly inside the safe foam boundary to guarantee 100% manifold cutout geometry.
 */
export function extractMeshSdfCutouts(
  worldTriPositions: Float32Array,
  foamL: number,
  foamW: number,
  foamH: number,
  toleranceMm: number,
  _resolution: number,
  sourceMeshId: string,
  label: string,
  cutDepthOverride?: number
): FoamCutout | null {
  if (worldTriPositions.length < 9) return null;

  let meshMinY = Infinity;
  let meshMaxY = -Infinity;
  let meshMinX = Infinity;
  let meshMaxX = -Infinity;
  let meshMinZ = Infinity;
  let meshMaxZ = -Infinity;

  const xzPoints: Array<[number, number]> = [];
  const vertCount = Math.floor(worldTriPositions.length / 3);
  for (let v = 0; v < vertCount; v++) {
    const base = v * 3;
    const x = worldTriPositions[base];
    const y = worldTriPositions[base + 1];
    const z = worldTriPositions[base + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    if (y < meshMinY) meshMinY = y;
    if (y > meshMaxY) meshMaxY = y;
    if (x < meshMinX) meshMinX = x;
    if (x > meshMaxX) meshMaxX = x;
    if (z < meshMinZ) meshMinZ = z;
    if (z > meshMaxZ) meshMaxZ = z;
    xzPoints.push([x, z]);
  }

  if (xzPoints.length < 3 || !Number.isFinite(meshMinY)) return null;

  const tol = Math.max(0, toleranceMm);
  const hxSafe = Math.max(2, foamL / 2 - 1);
  const hzSafe = Math.max(2, foamW / 2 - 1);

  if (
    meshMaxX + tol <= -hxSafe ||
    meshMinX - tol >= hxSafe ||
    meshMaxZ + tol <= -hzSafe ||
    meshMinZ - tol >= hzSafe
  ) {
    return null;
  }

  const hull = computeConvexHull2D(xzPoints);
  if (hull.length < 3) return null;

  const dilatedHull = offsetConvexPolygonCCW(hull, tol);
  const hullRing = toClosedRing(dilatedHull);
  if (!hullRing) return null;

  const safeDomainPoly: Polygon = [
    [
      [roundCoord(-hxSafe), roundCoord(-hzSafe)],
      [roundCoord(hxSafe), roundCoord(-hzSafe)],
      [roundCoord(hxSafe), roundCoord(hzSafe)],
      [roundCoord(-hxSafe), roundCoord(hzSafe)],
      [roundCoord(-hxSafe), roundCoord(-hzSafe)],
    ],
  ];

  let clippedContours: Array<Array<[number, number]>> = [];
  try {
    const clipped = polygonClipping.intersection([hullRing], safeDomainPoly);
    // Keep only outer rings (ignore any holes) so silhouette is strictly manifold & hole-free
    for (const poly of clipped) {
      if (poly.length > 0) {
        const clean = sanitizeOpenRing(poly[0], 0.04, 1.0);
        if (clean.length >= 3) clippedContours.push(clean);
      }
    }
  } catch {
    clippedContours = [dilatedHull];
  }

  if (clippedContours.length === 0) return null;
  clippedContours.sort((a, b) => Math.abs(polygonArea(b)) - Math.abs(polygonArea(a)));
  const finalContour = clippedContours[0];

  // Derive pocket depth from explicit override or realistic mesh placement in Y
  const rawMeshHeight = Math.max(4, meshMaxY - meshMinY);
  const penetration = foamH - meshMinY;
  const autoDepth =
    penetration > 2
      ? Math.min(foamH, Math.max(4, Number((penetration + 0.5).toFixed(1))))
      : Math.min(foamH - 2, Math.max(5, Number((rawMeshHeight * 0.55).toFixed(1))));
  const cutDepth =
    cutDepthOverride !== undefined && Number.isFinite(cutDepthOverride)
      ? Math.max(0.2, Math.min(foamH, Number(cutDepthOverride.toFixed(1))))
      : autoDepth;

  return {
    id: `sdf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: 'sdf',
    sourceMeshId,
    label: `${label} (Convex Hull)`,
    toleranceMm: tol,
    cutDepth,
    contours: [finalContour],
  };
}

export interface FoamBooleanPolygon {
  outer: Array<[number, number]>;
  holes: Array<Array<[number, number]>>;
}

export interface FoamBooleanTier {
  cutDepth: number;
  elevationY: number;
  polygons: FoamBooleanPolygon[];
}

export function getFoamCutoutBaseSize(c: FoamCutout): { width: number; depth: number } {
  if (c.kind === 'rect') {
    return { width: c.width, depth: c.depth };
  }
  if (c.kind === 'circle') {
    return { width: c.radius * 2, depth: c.radius * 2 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const loop of c.contours) {
    for (const [x, z] of loop) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!Number.isFinite(minX)) return { width: 20, depth: 20 };
  return { width: Math.max(4, maxX - minX), depth: Math.max(4, maxZ - minZ) };
}

export function expandFoamCutoutInstances(
  c: FoamCutout
): Array<{ dx: number; dz: number; ix: number; iz: number }> {
  const arr = c.arrayRepeat;
  if (!arr) return [{ dx: 0, dz: 0, ix: 0, iz: 0 }];
  const countX = Math.max(1, Math.min(24, Math.round(arr.countX || 1)));
  const countZ = Math.max(1, Math.min(24, Math.round(arr.countZ || 1)));
  if (countX === 1 && countZ === 1) return [{ dx: 0, dz: 0, ix: 0, iz: 0 }];

  const scale = Math.max(0.05, Number.isFinite(arr.offsetScale) ? arr.offsetScale : 1);
  const stepX = (Number.isFinite(arr.offsetX) ? arr.offsetX : 0) * scale;
  const stepZ = (Number.isFinite(arr.offsetZ) ? arr.offsetZ : 0) * scale;
  const startX = arr.centered ? -((countX - 1) * stepX) * 0.5 : 0;
  const startZ = arr.centered ? -((countZ - 1) * stepZ) * 0.5 : 0;

  const instances: Array<{ dx: number; dz: number; ix: number; iz: number }> = [];
  for (let ix = 0; ix < countX; ix++) {
    const dx = Number((startX + ix * stepX).toFixed(4));
    for (let iz = 0; iz < countZ; iz++) {
      const dz = Number((startZ + iz * stepZ).toFixed(4));
      instances.push({ dx, dz, ix, iz });
    }
  }
  return instances;
}

export function bakeFoamCutoutArray(
  foamState: FoamDesignState,
  cutoutId: string
): FoamDesignState {
  const nextCutouts: FoamCutout[] = [];
  for (const c of foamState.cutouts) {
    if (c.id !== cutoutId || !c.arrayRepeat) {
      nextCutouts.push(c);
      continue;
    }
    const instances = expandFoamCutoutInstances(c);
    if (instances.length <= 1) {
      const copy = { ...c };
      delete copy.arrayRepeat;
      nextCutouts.push(copy);
      continue;
    }
    instances.forEach((inst, idx) => {
      const suffix = ` #${idx + 1}`;
      if (c.kind === 'rect') {
        nextCutouts.push({
          id: `${c.id}_inst_${idx}`,
          kind: 'rect',
          cx: Number((c.cx + inst.dx).toFixed(2)),
          cz: Number((c.cz + inst.dz).toFixed(2)),
          width: c.width,
          depth: c.depth,
          cornerRadius: c.cornerRadius,
          cutDepth: c.cutDepth,
          label: `${c.label}${suffix}`,
        });
      } else if (c.kind === 'circle') {
        nextCutouts.push({
          id: `${c.id}_inst_${idx}`,
          kind: 'circle',
          cx: Number((c.cx + inst.dx).toFixed(2)),
          cz: Number((c.cz + inst.dz).toFixed(2)),
          radius: c.radius,
          cutDepth: c.cutDepth,
          label: `${c.label}${suffix}`,
        });
      } else {
        nextCutouts.push({
          id: `${c.id}_inst_${idx}`,
          kind: 'sdf',
          sourceMeshId: c.sourceMeshId,
          label: `${c.label}${suffix}`,
          toleranceMm: c.toleranceMm,
          cutDepth: c.cutDepth,
          contours: c.contours.map((loop) =>
            loop.map(([x, z]) => [Number((x + inst.dx).toFixed(3)), Number((z + inst.dz).toFixed(3))] as [number, number])
          ),
        });
      }
    });
  }
  return { ...foamState, cutouts: nextCutouts };
}

/**
 * Symmetrizes all foam cuboid cutouts across `X = axisCoord` or `Z = axisCoord`:
 * - Expands any array repeat modifiers so mirrored pockets stay geometrically exact.
 * - Discards cutouts strictly on the opposite side of the mirror plane.
 * - Keeps centered cutouts once without duplicating them.
 * - Mirrors kept-side cutouts cleanly to the opposite side.
 * - Merges axis-straddling rectangles into a single symmetric rectangle, and clips+mirrors
 *   axis-straddling convex-hull (SDF) cutouts using polygon-clipping union.
 */
export function symmetrizeFoamCutouts(
  foamState: FoamDesignState,
  direction: SymmetrizeDirection,
  axisCoord = 0
): FoamDesignState {
  const isX = direction === '+x-to--x' || direction === '-x-to-+x';
  const keepSign = direction === '+x-to--x' || direction === '+z-to--z' ? 1 : -1;
  const eps = 0.15;

  const makeUniqueId = (base: string, suffix: string, used: Set<string>): string => {
    let cand = `${base}_${suffix}`;
    let n = 2;
    while (used.has(cand)) {
      cand = `${base}_${suffix}_${n++}`;
    }
    used.add(cand);
    return cand;
  };

  const formatMirrorLabel = (label: string): string => {
    const trimmed = label.trim() || 'Cutout';
    if (/\(M\)$/i.test(trimmed)) return trimmed;
    return `${trimmed} (M)`;
  };

  // Pre-expand any array repeats so every individual pocket is symmetrized accurately
  let expandedState = foamState;
  for (const c of foamState.cutouts) {
    if (c.arrayRepeat) {
      const countX = Math.max(1, c.arrayRepeat.countX || 1);
      const countZ = Math.max(1, c.arrayRepeat.countZ || 1);
      if (countX > 1 || countZ > 1) {
        expandedState = bakeFoamCutoutArray(expandedState, c.id);
      }
    }
  }

  const usedIds = new Set<string>();
  const nextCutouts: FoamCutout[] = [];

  for (const c of expandedState.cutouts) {
    const baseClean: FoamCutout = { ...c };
    delete baseClean.arrayRepeat;

    if (baseClean.kind === 'rect') {
      const coord = isX ? baseClean.cx : baseClean.cz;
      const halfSpan = (isX ? baseClean.width : baseClean.depth) * 0.5;
      const rel = coord - axisCoord;
      const minRel = rel - halfSpan;
      const maxRel = rel + halfSpan;
      const keepMin = keepSign > 0 ? minRel : -maxRel;
      const keepMax = keepSign > 0 ? maxRel : -minRel;

      // Entirely on discarded side
      if (keepMax <= eps) continue;

      // Already centered on the mirror axis
      if (Math.abs(rel) <= eps) {
        usedIds.add(baseClean.id);
        nextCutouts.push({
          ...baseClean,
          cx: isX ? axisCoord : baseClean.cx,
          cz: isX ? baseClean.cz : axisCoord,
        });
        continue;
      }

      // Straddles the mirror plane -> merge into one centered symmetric rectangle
      if (keepMin < -eps) {
        const symSize = Number(Math.max(4, keepMax * 2).toFixed(2));
        usedIds.add(baseClean.id);
        nextCutouts.push({
          ...baseClean,
          cx: isX ? axisCoord : baseClean.cx,
          cz: isX ? baseClean.cz : axisCoord,
          width: isX ? symSize : baseClean.width,
          depth: isX ? baseClean.depth : symSize,
        });
        continue;
      }

      // Strictly on kept side -> keep original + mirrored twin
      usedIds.add(baseClean.id);
      nextCutouts.push(baseClean);
      const mirrorId = makeUniqueId(baseClean.id, 'mir', usedIds);
      nextCutouts.push({
        ...baseClean,
        id: mirrorId,
        cx: isX ? Number((2 * axisCoord - baseClean.cx).toFixed(2)) : baseClean.cx,
        cz: isX ? baseClean.cz : Number((2 * axisCoord - baseClean.cz).toFixed(2)),
        label: formatMirrorLabel(baseClean.label),
      });
      continue;
    }

    if (baseClean.kind === 'circle') {
      const coord = isX ? baseClean.cx : baseClean.cz;
      const rel = coord - axisCoord;
      const signedPos = rel * keepSign;

      // Entirely on discarded side
      if (signedPos + baseClean.radius <= eps) continue;

      // Centered on axis -> keep once
      if (Math.abs(rel) <= eps) {
        usedIds.add(baseClean.id);
        nextCutouts.push({
          ...baseClean,
          cx: isX ? axisCoord : baseClean.cx,
          cz: isX ? baseClean.cz : axisCoord,
        });
        continue;
      }

      // Discarded side center -> skip if strictly past axis without overlapping enough
      if (signedPos < -eps) continue;

      // On kept side (or straddling from kept side) -> keep + mirror clone
      usedIds.add(baseClean.id);
      nextCutouts.push(baseClean);
      const mirrorId = makeUniqueId(baseClean.id, 'mir', usedIds);
      nextCutouts.push({
        ...baseClean,
        id: mirrorId,
        cx: isX ? Number((2 * axisCoord - baseClean.cx).toFixed(2)) : baseClean.cx,
        cz: isX ? baseClean.cz : Number((2 * axisCoord - baseClean.cz).toFixed(2)),
        label: formatMirrorLabel(baseClean.label),
      });
      continue;
    }

    // SDF / Convex hull contour cutout
    const firstLoop = baseClean.contours[0];
    if (!firstLoop || firstLoop.length < 3) continue;
    let minA = Infinity;
    let maxA = -Infinity;
    let sumA = 0;
    let countA = 0;
    let maxAbsOther = 0;
    for (const loop of baseClean.contours) {
      for (const [x, z] of loop) {
        const a = isX ? x : z;
        const other = Math.abs(isX ? z : x);
        if (a < minA) minA = a;
        if (a > maxA) maxA = a;
        if (other > maxAbsOther) maxAbsOther = other;
        sumA += a;
        countA += 1;
      }
    }
    const meanRel = sumA / Math.max(1, countA) - axisCoord;
    const minRel = minA - axisCoord;
    const maxRel = maxA - axisCoord;
    const keepMin = keepSign > 0 ? minRel : -maxRel;
    const keepMax = keepSign > 0 ? maxRel : -minRel;

    if (keepMax <= eps) continue;

    if (keepMin >= -eps) {
      // Strictly on kept side -> keep + mirror clone
      usedIds.add(baseClean.id);
      nextCutouts.push(baseClean);
      const mirrorId = makeUniqueId(baseClean.id, 'mir', usedIds);
      nextCutouts.push({
        ...baseClean,
        id: mirrorId,
        label: formatMirrorLabel(baseClean.label),
        contours: baseClean.contours.map((loop) =>
          loop
            .map(([x, z]) => [
              isX ? Number((2 * axisCoord - x).toFixed(3)) : x,
              isX ? z : Number((2 * axisCoord - z).toFixed(3)),
            ] as [number, number])
            .reverse()
        ),
      });
      continue;
    }

    // Straddles mirror axis -> clip to kept half-plane & union with mirror
    const bound = Math.max(50, maxAbsOther + 20, keepMax + 20);
    const halfRect: Polygon = isX
      ? [
          [
            [keepSign > 0 ? axisCoord : axisCoord - bound, -bound],
            [keepSign > 0 ? axisCoord + bound : axisCoord, -bound],
            [keepSign > 0 ? axisCoord + bound : axisCoord, bound],
            [keepSign > 0 ? axisCoord : axisCoord - bound, bound],
            [keepSign > 0 ? axisCoord : axisCoord - bound, -bound],
          ],
        ]
      : [
          [
            [-bound, keepSign > 0 ? axisCoord : axisCoord - bound],
            [bound, keepSign > 0 ? axisCoord : axisCoord - bound],
            [bound, keepSign > 0 ? axisCoord + bound : axisCoord],
            [-bound, keepSign > 0 ? axisCoord + bound : axisCoord],
            [-bound, keepSign > 0 ? axisCoord : axisCoord - bound],
          ],
        ];

    try {
      const clippedPolys: Polygon[] = [];
      for (const loop of baseClean.contours) {
        const ring = toClosedRing(loop);
        if (!ring) continue;
        const inter = polygonClipping.intersection([ring], halfRect);
        for (const poly of inter) clippedPolys.push(poly);
      }
      if (clippedPolys.length === 0) {
        if (Math.abs(meanRel) <= eps) {
          usedIds.add(baseClean.id);
          nextCutouts.push(baseClean);
        }
        continue;
      }
      const mirroredPolys: Polygon[] = clippedPolys.map((poly) =>
        poly.map((ring) =>
          ring
            .map(([x, z]): [number, number] => [
              isX ? roundCoord(2 * axisCoord - x) : x,
              isX ? z : roundCoord(2 * axisCoord - z),
            ])
            .reverse()
        )
      );
      const merged = safeUnionAll([...clippedPolys, ...mirroredPolys]);
      const symContours = multiPolygonToBooleanPolygons(merged).map((bp) => bp.outer);
      if (symContours.length > 0) {
        usedIds.add(baseClean.id);
        nextCutouts.push({ ...baseClean, contours: symContours });
      }
    } catch {
      usedIds.add(baseClean.id);
      nextCutouts.push(baseClean);
    }
  }

  return { ...expandedState, cutouts: nextCutouts };
}

function cutoutToPolygons(c: FoamCutout): Polygon[] {
  const instances = expandFoamCutoutInstances(c);
  const polys: Polygon[] = [];
  if (c.kind === 'rect') {
    for (const inst of instances) {
      const ring = toClosedRing(
        buildRoundedRectContour(
          c.cx + inst.dx,
          c.cz + inst.dz,
          c.width,
          c.depth,
          c.cornerRadius
        )
      );
      if (ring) polys.push([ring]);
    }
    return polys;
  }
  if (c.kind === 'circle') {
    for (const inst of instances) {
      const ring = toClosedRing(
        buildCircleContour(c.cx + inst.dx, c.cz + inst.dz, c.radius, 48)
      );
      if (ring) polys.push([ring]);
    }
    return polys;
  }
  for (const inst of instances) {
    for (const loop of c.contours) {
      const translated: Array<[number, number]> = loop.map(([x, z]) => [x + inst.dx, z + inst.dz]);
      const ring = toClosedRing(translated);
      if (ring) polys.push([ring]);
    }
  }
  return polys;
}

function safeUnionAll(polys: Polygon[]): MultiPolygon {
  if (polys.length === 0) return [];
  if (polys.length === 1) return [polys[0]];
  try {
    return polygonClipping.union(polys[0], ...polys.slice(1));
  } catch {
    let acc: MultiPolygon = [polys[0]];
    for (let i = 1; i < polys.length; i++) {
      try {
        acc = polygonClipping.union(acc, polys[i]);
      } catch {
        // Skip malformed operand without breaking remaining cuts
      }
    }
    return acc;
  }
}

/**
 * Evaluates true 2.5D subtractive Boolean CSG hierarchy across all foam cutouts:
 * At every (x, z), remaining foam elevation is `foamH - max_{c covering (x,z)} cutDepth_c`.
 * Deeper cuts cleanly remove shallower material above them, and shallower pockets never
 * overlap or bury deeper pockets, yielding mutually disjoint, 100% manifold tier solids.
 */
export function buildFoamBooleanTiers(
  foamState: FoamDesignState,
  foamL: number,
  foamW: number
): FoamBooleanTier[] {
  const foamH = foamState.foamHeight;
  const hx = roundCoord(foamL / 2);
  const hz = roundCoord(foamW / 2);
  const domainPoly: Polygon = [
    [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
      [-hx, -hz],
    ],
  ];

  const entries: Array<{ depth: number; polys: Polygon[] }> = [];
  for (const c of foamState.cutouts) {
    const depth = Math.min(foamH, Math.max(0, Number(c.cutDepth.toFixed(2))));
    if (depth <= 0.05) continue;
    const polys = cutoutToPolygons(c);
    if (polys.length > 0) {
      entries.push({ depth, polys });
    }
  }

  if (entries.length === 0) {
    return [
      {
        cutDepth: 0,
        elevationY: foamH,
        polygons: [
          {
            outer: [
              [-hx, -hz],
              [hx, -hz],
              [hx, hz],
              [-hx, hz],
            ],
            holes: [],
          },
        ],
      },
    ];
  }

  // Group into sorted ascending unique depth thresholds (merge depths within 0.05 mm)
  const rawDepths = entries.map((e) => e.depth).sort((a, b) => a - b);
  const depths: number[] = [];
  for (const d of rawDepths) {
    if (depths.length === 0 || d - depths[depths.length - 1] > 0.05) {
      depths.push(d);
    }
  }

  // U_i = union of all cutouts with depth >= d_i - 0.05, clipped to foam domain
  const unions: MultiPolygon[] = depths.map((dThreshold) => {
    const activePolys: Polygon[] = [];
    for (const e of entries) {
      if (e.depth >= dThreshold - 0.05) {
        for (const p of e.polys) activePolys.push(p);
      }
    }
    const merged = safeUnionAll(activePolys);
    if (merged.length === 0) return [];
    try {
      return polygonClipping.intersection(domainPoly, merged);
    } catch {
      return merged;
    }
  });

  const tiers: FoamBooleanTier[] = [];

  // Tier 0: Uncut top surface (domain \ U_0)
  try {
    const topMp =
      unions[0].length > 0 ? polygonClipping.difference(domainPoly, unions[0]) : [domainPoly];
    const topPolys = multiPolygonToBooleanPolygons(topMp);
    if (topPolys.length > 0) {
      tiers.push({
        cutDepth: 0,
        elevationY: foamH,
        polygons: topPolys,
      });
    }
  } catch {
    tiers.push({
      cutDepth: 0,
      elevationY: foamH,
      polygons: multiPolygonToBooleanPolygons([domainPoly]),
    });
  }

  // Stepped recessed tiers: Tier (i+1) = U_i \ U_{i+1} at elevation foamH - depths[i]
  for (let i = 0; i < depths.length; i++) {
    const cutDepth = depths[i];
    const elevationY = Number(Math.max(0, foamH - cutDepth).toFixed(3));
    if (elevationY <= 0.2) continue;

    const currentUnion = unions[i];
    if (currentUnion.length === 0) continue;

    let tierMp: MultiPolygon;
    if (i + 1 < unions.length && unions[i + 1].length > 0) {
      try {
        tierMp = polygonClipping.difference(currentUnion, unions[i + 1]);
      } catch {
        tierMp = currentUnion;
      }
    } else {
      tierMp = currentUnion;
    }

    const tierPolys = multiPolygonToBooleanPolygons(tierMp);
    if (tierPolys.length > 0) {
      tiers.push({
        cutDepth,
        elevationY,
        polygons: tierPolys,
      });
    }
  }

  return tiers;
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

  // Emit non-overlapping Boolean cut boundaries across all stepped depth tiers
  const booleanTiers = buildFoamBooleanTiers(foamState, innerL, innerW);
  const emittedCutKeys = new Set<string>();
  const addCutLoop = (pts: Array<[number, number]>) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.01) continue;
      // Skip segments lying directly on outer cuboid perimeter
      const onPerimeter =
        (Math.abs(a[0] - hx) < 0.02 && Math.abs(b[0] - hx) < 0.02) ||
        (Math.abs(a[0] + hx) < 0.02 && Math.abs(b[0] + hx) < 0.02) ||
        (Math.abs(a[1] - hz) < 0.02 && Math.abs(b[1] - hz) < 0.02) ||
        (Math.abs(a[1] + hz) < 0.02 && Math.abs(b[1] + hz) < 0.02);
      if (onPerimeter) continue;
      const k1 = `${Math.round(a[0] * 100)},${Math.round(a[1] * 100)}`;
      const k2 = `${Math.round(b[0] * 100)},${Math.round(b[1] * 100)}`;
      const segKey = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      if (emittedCutKeys.has(segKey)) continue;
      emittedCutKeys.add(segKey);
      entities.push({ kind: 'line', layer: 'CUT', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
      cutLengthMm += len;
    }
  };

  for (const tier of booleanTiers) {
    if (tier.cutDepth === 0) {
      // Top rim holes = overall outer pocket footprint
      for (const poly of tier.polygons) {
        for (const hole of poly.holes) {
          addCutLoop(hole);
          cutoutAreaMm2 += Math.abs(polygonArea(hole));
        }
      }
    } else {
      // Stepped pocket boundaries & deeper inner pocket holes
      for (const poly of tier.polygons) {
        addCutLoop(poly.outer);
        for (const hole of poly.holes) {
          addCutLoop(hole);
        }
      }
    }
  }

  // Keep per-cutout technical dimension callouts for CNC spec readability
  let totalInstanceCount = 0;
  for (const c of foamState.cutouts) {
    const instances = expandFoamCutoutInstances(c);
    totalInstanceCount += instances.length;
    const arrayTag =
      instances.length > 1
        ? ` · ${Math.max(1, c.arrayRepeat?.countX ?? 1)}×${Math.max(1, c.arrayRepeat?.countZ ?? 1)} ARRAY`
        : '';
    if (c.kind === 'rect') {
      const cleanName = c.label.trim();
      for (const inst of instances) {
        const tx = c.cx + inst.dx;
        const tz = c.cz + inst.dz;
        if (cleanName) {
          entities.push({
            kind: 'text',
            layer: 'DIMENSIONS',
            x: tx,
            y: tz - 5.4,
            text: cleanName,
            size: 3.3,
            align: 'center',
          });
        }
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: tx,
          y: tz - 1.2,
          text: `${fmt(c.width)} x ${fmt(c.depth)}`,
          size: 2.9,
          align: 'center',
        });
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: tx,
          y: tz + 3.0,
          text: `DEPTH ${fmt(c.cutDepth)}${c.cutDepth >= foamState.foamHeight ? ' (THRU)' : ''}`,
          size: 2.5,
          align: 'center',
        });
      }
    } else if (c.kind === 'circle') {
      const cleanName = c.label.trim();
      for (const inst of instances) {
        const tx = c.cx + inst.dx;
        const tz = c.cz + inst.dz;
        if (cleanName) {
          entities.push({
            kind: 'text',
            layer: 'DIMENSIONS',
            x: tx,
            y: tz - 5.2,
            text: cleanName,
            size: 3.2,
            align: 'center',
          });
        }
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: tx,
          y: tz - 1.1,
          text: `DIA ${fmt(c.radius * 2)}`,
          size: 2.8,
          align: 'center',
        });
        entities.push({
          kind: 'text',
          layer: 'DIMENSIONS',
          x: tx,
          y: tz + 2.9,
          text: `DEPTH ${fmt(c.cutDepth)}${c.cutDepth >= foamState.foamHeight ? ' (THRU)' : ''}`,
          size: 2.5,
          align: 'center',
        });
      }
    } else {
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
          text: `${c.label} (+${c.toleranceMm.toFixed(1)}mm)${arrayTag}`,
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
        notes: `${totalInstanceCount} boolean cavities (${foamState.cutouts.length} features) · Block H ${fmt(foamState.foamHeight)}`,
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
