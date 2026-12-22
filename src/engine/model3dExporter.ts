import { ShapeUtils, Vector2 } from 'three';
import { BoxParams } from '../types/dieline';
import {
  buildBox3DScene,
  SlabSpec,
  transformNormal,
  transformPoint,
  Vec3,
} from './box3dGeometry';

export type Model3DScale = 'meters' | 'millimeters';

interface FaceDef {
  idx: [number, number, number, number];
  normal: Vec3;
}

// CCW outward-facing faces for an axis-aligned box slab
const BOX_FACES: FaceDef[] = [
  { idx: [0, 1, 2, 3], normal: { x: 0, y: -1, z: 0 } }, // Bottom (-Y)
  { idx: [4, 7, 6, 5], normal: { x: 0, y: 1, z: 0 } },  // Top (+Y)
  { idx: [0, 4, 5, 1], normal: { x: 0, y: 0, z: -1 } }, // Back (-Z)
  { idx: [3, 2, 6, 7], normal: { x: 0, y: 0, z: 1 } },  // Front (+Z)
  { idx: [0, 3, 7, 4], normal: { x: -1, y: 0, z: 0 } }, // Left (-X)
  { idx: [1, 5, 6, 2], normal: { x: 1, y: 0, z: 0 } },  // Right (+X)
];

function hexToLinearSrgb(hex: string): [number, number, number, number] {
  const h = hex.replace('#', '');
  const srgb = [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
  return [
    Math.pow(srgb[0], 2.2),
    Math.pow(srgb[1], 2.2),
    Math.pow(srgb[2], 2.2),
    1.0,
  ];
}

function getSlabCorners(s: SlabSpec): Vec3[] {
  return [
    { x: s.x0, y: s.y0, z: s.z0 },
    { x: s.x1, y: s.y0, z: s.z0 },
    { x: s.x1, y: s.y0, z: s.z1 },
    { x: s.x0, y: s.y0, z: s.z1 },
    { x: s.x0, y: s.y1, z: s.z0 },
    { x: s.x1, y: s.y1, z: s.z0 },
    { x: s.x1, y: s.y1, z: s.z1 },
    { x: s.x0, y: s.y1, z: s.z1 },
  ];
}

function sampleRectHoleRing2D(rh: { x: number; z: number; w: number; d: number; r?: number }): Vector2[] {
  const hx0 = rh.x - rh.w / 2;
  const hx1 = rh.x + rh.w / 2;
  const hy0 = -rh.z - rh.d / 2;
  const hy1 = -rh.z + rh.d / 2;
  const rr = Math.min(rh.r ?? 0, rh.w * 0.48, rh.d * 0.48);
  if (rr <= 0.1) {
    return [
      new Vector2(hx0, hy1),
      new Vector2(hx1, hy1),
      new Vector2(hx1, hy0),
      new Vector2(hx0, hy0),
    ];
  }
  const pts: Vector2[] = [];
  const arcSteps = 5;
  const corners = [
    { cx: hx1 - rr, cy: hy1 - rr, a0: Math.PI * 0.5, a1: 0 },
    { cx: hx1 - rr, cy: hy0 + rr, a0: 0, a1: -Math.PI * 0.5 },
    { cx: hx0 + rr, cy: hy0 + rr, a0: -Math.PI * 0.5, a1: -Math.PI },
    { cx: hx0 + rr, cy: hy1 - rr, a0: Math.PI, a1: Math.PI * 0.5 },
  ];
  for (const c of corners) {
    for (let s = 0; s <= arcSteps; s++) {
      const ang = c.a0 + ((c.a1 - c.a0) * s) / arcSteps;
      pts.push(new Vector2(c.cx + Math.cos(ang) * rr, c.cy + Math.sin(ang) * rr));
    }
  }
  return pts;
}

function tessellateHoledSlab(
  slab: SlabSpec,
  unitScale: number
): Array<[Vec3, Vec3, Vec3]> {
  const xMin = Math.min(slab.x0, slab.x1);
  const xMax = Math.max(slab.x0, slab.x1);
  const zMin = Math.min(slab.z0, slab.z1);
  const zMax = Math.max(slab.z0, slab.z1);
  const yMin = Math.min(slab.y0, slab.y1);
  const yMax = Math.max(slab.y0, slab.y1);

  const contour: Vector2[] = [
    new Vector2(xMin, -zMax),
    new Vector2(xMax, -zMax),
    new Vector2(xMax, -zMin),
    new Vector2(xMin, -zMin),
  ];

  const holeLoops: Vector2[][] = [];
  if (slab.holes) {
    const segs = 20;
    for (const h of slab.holes) {
      const loop: Vector2[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (-i / segs) * Math.PI * 2;
        loop.push(new Vector2(h.x + Math.cos(a) * h.r, -h.z + Math.sin(a) * h.r));
      }
      holeLoops.push(loop);
    }
  }
  if (slab.rectHoles) {
    for (const rh of slab.rectHoles) {
      const loop = sampleRectHoleRing2D(rh);
      if (loop.length >= 3) holeLoops.push(loop);
    }
  }

  const allPts2D: Vector2[] = [...contour, ...holeLoops.flat()];
  const faces = ShapeUtils.triangulateShape(contour, holeLoops);

  const toWorld = (x: number, y: number, z: number): Vec3 => {
    const w = transformPoint(slab.m, { x, y, z });
    return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
  };

  const botPts = allPts2D.map((p) => toWorld(p.x, yMin, -p.y));
  const topPts = allPts2D.map((p) => toWorld(p.x, yMax, -p.y));

  const tris: Array<[Vec3, Vec3, Vec3]> = [];
  for (const [ia, ib, ic] of faces) {
    tris.push([topPts[ia], topPts[ib], topPts[ic]]);
    tris.push([botPts[ia], botPts[ic], botPts[ib]]);
  }

  let offset = 0;
  for (const loop of [contour, ...holeLoops]) {
    const n = loop.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const idxI = offset + i;
      const idxJ = offset + j;
      tris.push([botPts[idxI], botPts[idxJ], topPts[idxJ]]);
      tris.push([botPts[idxI], topPts[idxJ], topPts[idxI]]);
    }
    offset += n;
  }

  return tris;
}

/**
 * Exports the folded 3D box assembly as a self-contained glTF 2.0 Binary (.glb) file
 * with grouped mesh nodes, flat face normals, PBR cardboard materials, and real-world scale.
 * Blender natively converts glTF's +Y-up to Blender's +Z-up on File -> Import -> glTF 2.0.
 */
export function exportToGlb(
  params: BoxParams,
  simProgress = 100,
  scaleMode: Model3DScale = 'meters'
): {
  buffer: Uint8Array;
  previewText: string;
  triangleCount: number;
  vertexCount: number;
  objectCount: number;
  byteLength: number;
} {
  const unitScale = scaleMode === 'meters' ? 0.001 : 1.0;
  const { slabs } = buildBox3DScene(params, simProgress, true);

  // Group slabs by objectName -> then by material hex within each object
  const objectOrder: string[] = [];
  const objectMap = new Map<string, SlabSpec[]>();
  for (const s of slabs) {
    let list = objectMap.get(s.objectName);
    if (!list) {
      list = [];
      objectMap.set(s.objectName, list);
      objectOrder.push(s.objectName);
    }
    list.push(s);
  }

  // Unique materials map
  const matColorMap = new Map<string, number>();
  const gltfMaterials: Array<{
    name: string;
    pbrMetallicRoughness: {
      baseColorFactor: [number, number, number, number];
      metallicFactor: number;
      roughnessFactor: number;
    };
  }> = [];

  const getMaterialIndex = (colorHex: string, partGroup: string): number => {
    const key = `${partGroup}_${colorHex}`;
    const existing = matColorMap.get(key);
    if (existing !== undefined) return existing;
    const idx = gltfMaterials.length;
    matColorMap.set(key, idx);
    gltfMaterials.push({
      name: `Mat_${partGroup}`,
      pbrMetallicRoughness: {
        baseColorFactor: hexToLinearSrgb(colorHex),
        metallicFactor: 0.0,
        roughnessFactor: 0.86,
      },
    });
    return idx;
  };

  interface PrimitiveData {
    positions: number[];
    normals: number[];
    indices: number[];
    min: [number, number, number];
    max: [number, number, number];
    materialIndex: number;
  }

  interface MeshBuild {
    name: string;
    primitives: PrimitiveData[];
  }

  const meshesToPack: MeshBuild[] = [];
  let totalTriangles = 0;
  let totalVertices = 0;

  for (const objName of objectOrder) {
    const objSlabs = objectMap.get(objName)!;
    const primByMat = new Map<number, PrimitiveData>();

    for (const slab of objSlabs) {
      const matIdx = getMaterialIndex(slab.color, slab.partGroup);
      let prim = primByMat.get(matIdx);
      if (!prim) {
        prim = {
          positions: [],
          normals: [],
          indices: [],
          min: [Infinity, Infinity, Infinity],
          max: [-Infinity, -Infinity, -Infinity],
          materialIndex: matIdx,
        };
        primByMat.set(matIdx, prim);
      }

      if (slab.poly3D) {
        const poly = slab.poly3D;
        const nPts = poly.bot.length;
        const wBot = poly.bot.map((c) => {
          const w = transformPoint(slab.m, c);
          return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
        });
        const wTop = poly.top.map((c) => {
          const w = transformPoint(slab.m, c);
          return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
        });
        const pushPolyTri = (a: Vec3, b: Vec3, c: Vec3) => {
          const e1x = b.x - a.x;
          const e1y = b.y - a.y;
          const e1z = b.z - a.z;
          const e2x = c.x - a.x;
          const e2y = c.y - a.y;
          const e2z = c.z - a.z;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          const baseVertex = prim!.positions.length / 3;
          for (const p of [a, b, c]) {
            prim!.positions.push(p.x, p.y, p.z);
            prim!.normals.push(nx / nLen, ny / nLen, nz / nLen);
            if (p.x < prim!.min[0]) prim!.min[0] = p.x;
            if (p.y < prim!.min[1]) prim!.min[1] = p.y;
            if (p.z < prim!.min[2]) prim!.min[2] = p.z;
            if (p.x > prim!.max[0]) prim!.max[0] = p.x;
            if (p.y > prim!.max[1]) prim!.max[1] = p.y;
            if (p.z > prim!.max[2]) prim!.max[2] = p.z;
          }
          prim!.indices.push(baseVertex, baseVertex + 1, baseVertex + 2);
          totalTriangles += 1;
          totalVertices += 3;
        };
        for (let i = 1; i < nPts - 1; i++) {
          pushPolyTri(wTop[0], wTop[i], wTop[i + 1]);
          pushPolyTri(wBot[0], wBot[i + 1], wBot[i]);
        }
        for (let i = 0; i < nPts; i++) {
          const j = (i + 1) % nPts;
          pushPolyTri(wBot[i], wBot[j], wTop[j]);
          pushPolyTri(wBot[i], wTop[j], wTop[i]);
        }
        continue;
      }

      if (
        (slab.holes && slab.holes.length > 0) ||
        (slab.rectHoles && slab.rectHoles.length > 0)
      ) {
        const holedTris = tessellateHoledSlab(slab, unitScale);
        for (const [a, b, c] of holedTris) {
          const e1x = b.x - a.x;
          const e1y = b.y - a.y;
          const e1z = b.z - a.z;
          const e2x = c.x - a.x;
          const e2y = c.y - a.y;
          const e2z = c.z - a.z;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          const baseVertex = prim.positions.length / 3;
          for (const p of [a, b, c]) {
            prim.positions.push(p.x, p.y, p.z);
            prim.normals.push(nx / nLen, ny / nLen, nz / nLen);
            if (p.x < prim.min[0]) prim.min[0] = p.x;
            if (p.y < prim.min[1]) prim.min[1] = p.y;
            if (p.z < prim.min[2]) prim.min[2] = p.z;
            if (p.x > prim.max[0]) prim.max[0] = p.x;
            if (p.y > prim.max[1]) prim.max[1] = p.y;
            if (p.z > prim.max[2]) prim.max[2] = p.z;
          }
          prim.indices.push(baseVertex, baseVertex + 1, baseVertex + 2);
          totalTriangles += 1;
          totalVertices += 3;
        }
        continue;
      }

      const corners = getSlabCorners(slab).map((c) => {
        const w = transformPoint(slab.m, c);
        return {
          x: w.x * unitScale,
          y: w.y * unitScale,
          z: w.z * unitScale,
        };
      });

      for (const face of BOX_FACES) {
        const wn = transformNormal(slab.m, face.normal);
        const baseVertex = prim.positions.length / 3;

        for (const vi of face.idx) {
          const p = corners[vi];
          prim.positions.push(p.x, p.y, p.z);
          prim.normals.push(wn.x, wn.y, wn.z);
          if (p.x < prim.min[0]) prim.min[0] = p.x;
          if (p.y < prim.min[1]) prim.min[1] = p.y;
          if (p.z < prim.min[2]) prim.min[2] = p.z;
          if (p.x > prim.max[0]) prim.max[0] = p.x;
          if (p.y > prim.max[1]) prim.max[1] = p.y;
          if (p.z > prim.max[2]) prim.max[2] = p.z;
        }

        // 2 CCW triangles
        prim.indices.push(
          baseVertex,
          baseVertex + 1,
          baseVertex + 2,
          baseVertex,
          baseVertex + 2,
          baseVertex + 3
        );

        totalTriangles += 2;
        totalVertices += 4;
      }
    }

    meshesToPack.push({
      name: objName,
      primitives: Array.from(primByMat.values()),
    });
  }

  // Pack binary buffer views & accessors
  const binChunks: Uint8Array[] = [];
  let binOffset = 0;

  const bufferViews: Array<{
    buffer: number;
    byteOffset: number;
    byteLength: number;
    target: number;
  }> = [];

  const accessors: Array<{
    bufferView: number;
    componentType: number;
    count: number;
    type: 'VEC3' | 'SCALAR';
    min?: [number, number, number];
    max?: [number, number, number];
  }> = [];

  const gltfMeshes: Array<{
    name: string;
    primitives: Array<{
      attributes: { POSITION: number; NORMAL: number };
      indices: number;
      material: number;
    }>;
  }> = [];

  const gltfNodes: Array<{ name: string; children?: number[]; mesh?: number }> = [
    {
      name: (params.partNumber || 'RigidBox').replace(/[^a-zA-Z0-9_-]+/g, '_'),
      children: [],
    },
  ];

  const appendAlignedBytes = (bytes: Uint8Array, target: number): number => {
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: binOffset,
      byteLength: bytes.byteLength,
      target,
    });
    binChunks.push(bytes);
    binOffset += bytes.byteLength;
    const rem = binOffset % 4;
    if (rem !== 0) {
      const pad = 4 - rem;
      binChunks.push(new Uint8Array(pad));
      binOffset += pad;
    }
    return viewIndex;
  };

  for (const m of meshesToPack) {
    const meshIndex = gltfMeshes.length;
    const primEntries: Array<{
      attributes: { POSITION: number; NORMAL: number };
      indices: number;
      material: number;
    }> = [];

    for (const p of m.primitives) {
      const posBytes = new Uint8Array(new Float32Array(p.positions).buffer);
      const posView = appendAlignedBytes(posBytes, 34962); // ARRAY_BUFFER
      const posAcc = accessors.length;
      accessors.push({
        bufferView: posView,
        componentType: 5126, // FLOAT
        count: p.positions.length / 3,
        type: 'VEC3',
        min: p.min,
        max: p.max,
      });

      const normBytes = new Uint8Array(new Float32Array(p.normals).buffer);
      const normView = appendAlignedBytes(normBytes, 34962); // ARRAY_BUFFER
      const normAcc = accessors.length;
      accessors.push({
        bufferView: normView,
        componentType: 5126, // FLOAT
        count: p.normals.length / 3,
        type: 'VEC3',
      });

      const idxBytes = new Uint8Array(new Uint32Array(p.indices).buffer);
      const idxView = appendAlignedBytes(idxBytes, 34963); // ELEMENT_ARRAY_BUFFER
      const idxAcc = accessors.length;
      accessors.push({
        bufferView: idxView,
        componentType: 5125, // UNSIGNED_INT
        count: p.indices.length,
        type: 'SCALAR',
      });

      primEntries.push({
        attributes: { POSITION: posAcc, NORMAL: normAcc },
        indices: idxAcc,
        material: p.materialIndex,
      });
    }

    gltfMeshes.push({ name: m.name, primitives: primEntries });
    const nodeIdx = gltfNodes.length;
    gltfNodes.push({ name: m.name, mesh: meshIndex });
    gltfNodes[0].children!.push(nodeIdx);
  }

  const gltfJsonObj = {
    asset: {
      version: '2.0',
      generator: 'FormaCAD Rigid Box Engine',
    },
    scene: 0,
    scenes: [
      {
        name: params.partName || 'RigidBoxAssembly',
        nodes: [0],
      },
    ],
    nodes: gltfNodes,
    meshes: gltfMeshes,
    materials: gltfMaterials,
    accessors,
    bufferViews,
    buffers: [
      {
        byteLength: binOffset,
      },
    ],
  };

  const jsonPretty = JSON.stringify(gltfJsonObj, null, 2);
  const encoder = new TextEncoder();
  const rawJsonBytes = encoder.encode(JSON.stringify(gltfJsonObj));
  const jsonPad = (4 - (rawJsonBytes.byteLength % 4)) % 4;
  const jsonChunkLen = rawJsonBytes.byteLength + jsonPad;
  const binChunkLen = binOffset;

  const totalByteLength = 12 + 8 + jsonChunkLen + 8 + binChunkLen;
  const out = new Uint8Array(totalByteLength);
  const view = new DataView(out.buffer);

  // 12-byte GLB header
  view.setUint32(0, 0x46546c67, true); // 'glTF'
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalByteLength, true);

  // Chunk 0: JSON
  view.setUint32(12, jsonChunkLen, true);
  view.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.set(rawJsonBytes, 20);
  for (let i = 0; i < jsonPad; i++) {
    out[20 + rawJsonBytes.byteLength + i] = 0x20; // space padding per glTF spec
  }

  // Chunk 1: BIN
  const binHeaderOffset = 20 + jsonChunkLen;
  view.setUint32(binHeaderOffset, binChunkLen, true);
  view.setUint32(binHeaderOffset + 4, 0x004e4942, true); // 'BIN\0'
  let writePos = binHeaderOffset + 8;
  for (const c of binChunks) {
    out.set(c, writePos);
    writePos += c.byteLength;
  }

  return {
    buffer: out,
    previewText: `// Binary glTF 2.0 (.glb) Container\n// Total Size: ${(totalByteLength / 1024).toFixed(1)} KB | Fold: ${Math.round(simProgress)}% | Scale: ${scaleMode}\n// Embedded JSON Manifest:\n${jsonPretty}`,
    triangleCount: totalTriangles,
    vertexCount: totalVertices,
    objectCount: meshesToPack.length,
    byteLength: totalByteLength,
  };
}

/**
 * Exports the folded 3D box assembly as a standard Wavefront OBJ (.obj) mesh
 * grouped by component name (`o <part>`) with flat-shaded vertex normals.
 */
export function exportToObj(
  params: BoxParams,
  simProgress = 100,
  scaleMode: Model3DScale = 'meters'
): {
  content: string;
  triangleCount: number;
  vertexCount: number;
  objectCount: number;
} {
  const unitScale = scaleMode === 'meters' ? 0.001 : 1.0;
  const decimals = scaleMode === 'meters' ? 6 : 3;
  const { slabs } = buildBox3DScene(params, simProgress, true);

  const objectOrder: string[] = [];
  const objectMap = new Map<string, SlabSpec[]>();
  for (const s of slabs) {
    let list = objectMap.get(s.objectName);
    if (!list) {
      list = [];
      objectMap.set(s.objectName, list);
      objectOrder.push(s.objectName);
    }
    list.push(s);
  }

  const lines: string[] = [
    `# FormaCAD Rigid Box 3D Export (Wavefront OBJ)`,
    `# Part: ${params.partName} (${params.partNumber})`,
    `# Style: ${params.style.toUpperCase()} | Fold State: ${Math.round(simProgress)}%`,
    `# Units: ${scaleMode === 'meters' ? 'Meters (1:1 Blender Real Scale)' : 'Millimeters'}`,
    ``,
  ];

  let globalV = 1;
  let globalN = 1;
  let totalTriangles = 0;
  let totalVertices = 0;

  for (const objName of objectOrder) {
    lines.push(`o ${objName}`);
    const objSlabs = objectMap.get(objName)!;

    for (const slab of objSlabs) {
      if (slab.poly3D) {
        const poly = slab.poly3D;
        const nPts = poly.bot.length;
        const wBot = poly.bot.map((c) => {
          const w = transformPoint(slab.m, c);
          return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
        });
        const wTop = poly.top.map((c) => {
          const w = transformPoint(slab.m, c);
          return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
        });
        const pushObjTri = (a: Vec3, b: Vec3, c: Vec3) => {
          const e1x = b.x - a.x;
          const e1y = b.y - a.y;
          const e1z = b.z - a.z;
          const e2x = c.x - a.x;
          const e2y = c.y - a.y;
          const e2z = c.z - a.z;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          const vStart = globalV;
          for (const p of [a, b, c]) {
            lines.push(`v ${p.x.toFixed(decimals)} ${p.y.toFixed(decimals)} ${p.z.toFixed(decimals)}`);
            globalV++;
            totalVertices++;
          }
          lines.push(`vn ${(nx / nLen).toFixed(5)} ${(ny / nLen).toFixed(5)} ${(nz / nLen).toFixed(5)}`);
          const nIdx = globalN++;
          lines.push(`f ${vStart}//${nIdx} ${vStart + 1}//${nIdx} ${vStart + 2}//${nIdx}`);
          totalTriangles += 1;
        };
        for (let i = 1; i < nPts - 1; i++) {
          pushObjTri(wTop[0], wTop[i], wTop[i + 1]);
          pushObjTri(wBot[0], wBot[i + 1], wBot[i]);
        }
        for (let i = 0; i < nPts; i++) {
          const j = (i + 1) % nPts;
          pushObjTri(wBot[i], wBot[j], wTop[j]);
          pushObjTri(wBot[i], wTop[j], wTop[i]);
        }
        continue;
      }

      if (
        (slab.holes && slab.holes.length > 0) ||
        (slab.rectHoles && slab.rectHoles.length > 0)
      ) {
        const holedTris = tessellateHoledSlab(slab, unitScale);
        for (const [a, b, c] of holedTris) {
          const e1x = b.x - a.x;
          const e1y = b.y - a.y;
          const e1z = b.z - a.z;
          const e2x = c.x - a.x;
          const e2y = c.y - a.y;
          const e2z = c.z - a.z;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          const vStart = globalV;
          for (const p of [a, b, c]) {
            lines.push(`v ${p.x.toFixed(decimals)} ${p.y.toFixed(decimals)} ${p.z.toFixed(decimals)}`);
            globalV++;
            totalVertices++;
          }
          lines.push(`vn ${(nx / nLen).toFixed(5)} ${(ny / nLen).toFixed(5)} ${(nz / nLen).toFixed(5)}`);
          const nIdx = globalN++;
          lines.push(`f ${vStart}//${nIdx} ${vStart + 1}//${nIdx} ${vStart + 2}//${nIdx}`);
          totalTriangles += 1;
        }
        continue;
      }

      const corners = getSlabCorners(slab).map((c) => {
        const w = transformPoint(slab.m, c);
        return {
          x: w.x * unitScale,
          y: w.y * unitScale,
          z: w.z * unitScale,
        };
      });

      for (const face of BOX_FACES) {
        const wn = transformNormal(slab.m, face.normal);
        const vStart = globalV;

        for (const vi of face.idx) {
          const p = corners[vi];
          lines.push(`v ${p.x.toFixed(decimals)} ${p.y.toFixed(decimals)} ${p.z.toFixed(decimals)}`);
          globalV++;
          totalVertices++;
        }

        lines.push(`vn ${wn.x.toFixed(5)} ${wn.y.toFixed(5)} ${wn.z.toFixed(5)}`);
        const nIdx = globalN++;

        lines.push(`f ${vStart}//${nIdx} ${vStart + 1}//${nIdx} ${vStart + 2}//${nIdx}`);
        lines.push(`f ${vStart}//${nIdx} ${vStart + 2}//${nIdx} ${vStart + 3}//${nIdx}`);
        totalTriangles += 2;
      }
    }
    lines.push('');
  }

  return {
    content: lines.join('\n'),
    triangleCount: totalTriangles,
    vertexCount: totalVertices,
    objectCount: objectOrder.length,
  };
}
