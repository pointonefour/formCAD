import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Camera, Layers, Maximize2, PackageOpen, Pause, Play } from 'lucide-react';
import {
  buildBox3DScene,
  Mat4,
  SlabSpec,
  transformPoint,
  Vec3,
} from '../engine/box3dGeometry';
import {
  BoxParams,
  CompartmentMeshState,
  CompartmentMode,
  DrawerCompartmentConfig,
  FoamDesignState,
  ImportedMeshMeta,
  PaperCompartmentBody,
  WrapDesignMap,
} from '../types/dieline';
import {
  loadPreferredCameraProjection,
  PreferredCameraProjection,
  savePreferredCameraProjection,
} from '../utils/cameraPrefs';

interface Freestyle3DPreviewProps {
  params: BoxParams;
  simProgress: number;
  onChangeSimProgress: React.Dispatch<React.SetStateAction<number>>;
  wrapDesigns: WrapDesignMap;
  compartmentMode?: CompartmentMode;
  paperBodies?: PaperCompartmentBody[];
  paperMesh?: CompartmentMeshState;
  foamState?: FoamDesignState;
  drawerCompartments?: DrawerCompartmentConfig[];
  importedMeshes?: ImportedMeshMeta[];
  importedMeshObjectsRef?: React.MutableRefObject<Map<string, THREE.Group>>;
  onExpand3D?: () => void;
}

interface WorldFace {
  verts: Vec3[];
  normal: Vec3;
  isFlap: boolean;
  isCutout?: boolean;
  isDoubleSided?: boolean;
  strokeColor: string;
  strokeWidth: number;
  dashed?: boolean;
  depthBias: number;
}

interface WorldPolyline {
  points: Vec3[];
  strokeColor: string;
  strokeWidth: number;
  depthBias: number;
}

interface DrawItem {
  kind: 'face' | 'polyline';
  pts: Array<{ x: number; y: number }>;
  depth: number;
  strokeColor: string;
  strokeWidth: number;
  dashed?: boolean;
}

const FACE_QUADS: ReadonlyArray<[number, number, number, number]> = [
  [0, 1, 2, 3], // Bottom (-Y)
  [4, 7, 6, 5], // Top (+Y)
  [0, 4, 5, 1], // Back (-Z)
  [3, 2, 6, 7], // Front (+Z)
  [0, 3, 7, 4], // Left (-X)
  [1, 5, 6, 2], // Right (+X)
];

function computePolyNormal(pts: Vec3[]): Vec3 | null {
  if (pts.length < 3) return null;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    nx += (a.y - b.y) * (a.z + b.z);
    ny += (a.z - b.z) * (a.x + b.x);
    nz += (a.x - b.x) * (a.y + b.y);
  }
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) return null;
  return { x: nx / len, y: ny / len, z: nz / len };
}

function sampleCircleLoop(
  cx: number,
  y: number,
  cz: number,
  r: number,
  m: Mat4,
  segments = 20
): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(transformPoint(m, { x: cx + Math.cos(a) * r, y, z: cz + Math.sin(a) * r }));
  }
  return pts;
}

function sampleRoundedRectLoop(
  cx: number,
  y: number,
  cz: number,
  w: number,
  d: number,
  r: number,
  m: Mat4
): Vec3[] {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const rr = Math.min(r, hw * 0.45, hd * 0.45);
  if (rr <= 0.15) {
    return [
      transformPoint(m, { x: cx - hw, y, z: cz - hd }),
      transformPoint(m, { x: cx + hw, y, z: cz - hd }),
      transformPoint(m, { x: cx + hw, y, z: cz + hd }),
      transformPoint(m, { x: cx - hw, y, z: cz + hd }),
    ];
  }
  const pts: Vec3[] = [];
  const corners = [
    { x: cx + hw - rr, z: cz - hd + rr, a0: -Math.PI * 0.5, a1: 0 },
    { x: cx + hw - rr, z: cz + hd - rr, a0: 0, a1: Math.PI * 0.5 },
    { x: cx - hw + rr, z: cz + hd - rr, a0: Math.PI * 0.5, a1: Math.PI },
    { x: cx - hw + rr, z: cz - hd + rr, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    for (let s = 0; s <= 4; s++) {
      const ang = c.a0 + ((c.a1 - c.a0) * s) / 4;
      pts.push(
        transformPoint(m, {
          x: c.x + Math.cos(ang) * rr,
          y,
          z: c.z + Math.sin(ang) * rr,
        })
      );
    }
  }
  return pts;
}

function appendRectCutouts(
  outFaces: WorldFace[],
  slab: SlabSpec,
  hy: number,
  outerNormal: Vec3,
  strokeColor: string,
  strokeWidth: number
) {
  if (slab.holes) {
    for (const h of slab.holes) {
      outFaces.push({
        verts: sampleCircleLoop(h.x, hy, h.z, h.r, slab.m, 20),
        normal: outerNormal,
        isFlap: false,
        isCutout: true,
        strokeColor,
        strokeWidth,
        depthBias: 0.08,
      });
    }
  }
  if (slab.rectHoles) {
    for (const rh of slab.rectHoles) {
      outFaces.push({
        verts: sampleRoundedRectLoop(rh.x, hy, rh.z, rh.w, rh.d, rh.r ?? 0, slab.m),
        normal: outerNormal,
        isFlap: false,
        isCutout: true,
        strokeColor,
        strokeWidth,
        depthBias: 0.08,
      });
    }
  }
}

/** Sutherland-Hodgman clip against near plane z <= nearClip in view space */
function clipPolyNear(pts: THREE.Vector3[], nearClip: number): THREE.Vector3[] {
  if (pts.length === 0) return pts;
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const prev = pts[(i + pts.length - 1) % pts.length];
    const curIn = cur.z <= nearClip;
    const prevIn = prev.z <= nearClip;
    if (curIn !== prevIn) {
      const denom = cur.z - prev.z;
      const t = Math.abs(denom) > 1e-6 ? (nearClip - prev.z) / denom : 0.5;
      out.push(new THREE.Vector3().lerpVectors(prev, cur, t));
    }
    if (curIn) {
      out.push(cur);
    }
  }
  return out;
}

export function Freestyle3DPreview({
  params,
  simProgress,
  onChangeSimProgress,
  compartmentMode = 'paper',
  paperBodies,
  paperMesh,
  foamState,
  drawerCompartments,
  onExpand3D,
}: Freestyle3DPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hideLidForPeek, setHideLidForPeek] = useState(false);
  const [showInsert, setShowInsert] = useState(true);
  const [projectionMode, setProjectionMode] = useState<PreferredCameraProjection>(() =>
    loadPreferredCameraProjection()
  );

  useEffect(() => {
    savePreferredCameraProjection(projectionMode);
  }, [projectionMode]);

  // Build technical line-drawing scene (white filled faces + crisp black outlines)
  // matching BoxLineDrawingPreview in Spec & BOM.
  const sceneGeometry = useMemo(() => {
    const built = buildBox3DScene(params, simProgress, true);
    const faces: WorldFace[] = [];
    const polylines: WorldPolyline[] = [];

    const visibleSlabs = hideLidForPeek
      ? built.slabs.filter(
          (s) =>
            s.partGroup !== 'lid' &&
            s.partGroup !== 'sleeve' &&
            s.objectName !== 'CASE_01_FrontLid' &&
            s.objectName !== 'CASE_01_MagneticFlap'
        )
      : built.slabs;

    for (const slab of visibleSlabs) {
      const isFlap = slab.partGroup === 'flap';
      const strokeColor = isFlap ? '#786d5c' : '#18181b';
      const strokeWidth = isFlap ? 0.8 : 1.05;

      if (slab.poly3D) {
        const wBot = slab.poly3D.bot.map((pt) => transformPoint(slab.m, pt));
        const wTop = slab.poly3D.top.map((pt) => transformPoint(slab.m, pt));
        if (wBot.length < 3 || wTop.length < 3) continue;

        // Compute consistent +top normal direction using center difference
        const botC = wBot.reduce(
          (acc, p) => ({ x: acc.x + p.x / wBot.length, y: acc.y + p.y / wBot.length, z: acc.z + p.z / wBot.length }),
          { x: 0, y: 0, z: 0 }
        );
        const topC = wTop.reduce(
          (acc, p) => ({ x: acc.x + p.x / wTop.length, y: acc.y + p.y / wTop.length, z: acc.z + p.z / wTop.length }),
          { x: 0, y: 0, z: 0 }
        );
        const slabMid = {
          x: (botC.x + topC.x) * 0.5,
          y: (botC.y + topC.y) * 0.5,
          z: (botC.z + topC.z) * 0.5,
        };

        const addOrientedFace = (rawVerts: Vec3[]) => {
          let n = computePolyNormal(rawVerts);
          if (!n) return;
          const fc = rawVerts.reduce(
            (acc, p) => ({
              x: acc.x + p.x / rawVerts.length,
              y: acc.y + p.y / rawVerts.length,
              z: acc.z + p.z / rawVerts.length,
            }),
            { x: 0, y: 0, z: 0 }
          );
          const toOut = { x: fc.x - slabMid.x, y: fc.y - slabMid.y, z: fc.z - slabMid.z };
          if (n.x * toOut.x + n.y * toOut.y + n.z * toOut.z < 0) {
            n = { x: -n.x, y: -n.y, z: -n.z };
          }
          faces.push({
            verts: rawVerts,
            normal: n,
            isFlap,
            strokeColor,
            strokeWidth,
            dashed: isFlap,
            depthBias: 0,
          });
        };

        addOrientedFace(wTop);
        addOrientedFace([...wBot].reverse());
        const nPts = wBot.length;
        for (let i = 0; i < nPts; i++) {
          const j = (i + 1) % nPts;
          addOrientedFace([wBot[i], wBot[j], wTop[j], wTop[i]]);
        }

        if (slab.holes || slab.rectHoles) {
          let topN = computePolyNormal(wTop);
          if (topN) {
            const toOut = { x: topC.x - slabMid.x, y: topC.y - slabMid.y, z: topC.z - slabMid.z };
            if (topN.x * toOut.x + topN.y * toOut.y + topN.z * toOut.z < 0) {
              topN = { x: -topN.x, y: -topN.y, z: -topN.z };
            }
            appendRectCutouts(faces, slab, slab.poly3D.top[0].y, topN, '#18181b', 0.9);
          }
        }
        continue;
      }

      const x0 = Math.min(slab.x0, slab.x1);
      const x1 = Math.max(slab.x0, slab.x1);
      const y0 = Math.min(slab.y0, slab.y1);
      const y1 = Math.max(slab.y0, slab.y1);
      const z0 = Math.min(slab.z0, slab.z1);
      const z1 = Math.max(slab.z0, slab.z1);

      const world = [
        transformPoint(slab.m, { x: x0, y: y0, z: z0 }),
        transformPoint(slab.m, { x: x1, y: y0, z: z0 }),
        transformPoint(slab.m, { x: x1, y: y0, z: z1 }),
        transformPoint(slab.m, { x: x0, y: y0, z: z1 }),
        transformPoint(slab.m, { x: x0, y: y1, z: z0 }),
        transformPoint(slab.m, { x: x1, y: y1, z: z0 }),
        transformPoint(slab.m, { x: x1, y: y1, z: z1 }),
        transformPoint(slab.m, { x: x0, y: y1, z: z1 }),
      ];

      const midWorld = {
        x: (world[0].x + world[6].x) * 0.5,
        y: (world[0].y + world[6].y) * 0.5,
        z: (world[0].z + world[6].z) * 0.5,
      };

      for (const quad of FACE_QUADS) {
        const verts = [world[quad[0]], world[quad[1]], world[quad[2]], world[quad[3]]];
        let n = computePolyNormal(verts);
        if (!n) continue;
        const fc = {
          x: (verts[0].x + verts[1].x + verts[2].x + verts[3].x) * 0.25,
          y: (verts[0].y + verts[1].y + verts[2].y + verts[3].y) * 0.25,
          z: (verts[0].z + verts[1].z + verts[2].z + verts[3].z) * 0.25,
        };
        const outDot =
          n.x * (fc.x - midWorld.x) +
          n.y * (fc.y - midWorld.y) +
          n.z * (fc.z - midWorld.z);
        if (outDot < 0) {
          n = { x: -n.x, y: -n.y, z: -n.z };
        }
        faces.push({
          verts,
          normal: n,
          isFlap,
          strokeColor,
          strokeWidth,
          dashed: isFlap,
          depthBias: 0,
        });
      }

      if ((slab.holes && slab.holes.length > 0) || (slab.rectHoles && slab.rectHoles.length > 0)) {
        const useBottomOuter = Boolean(slab.uvFaces?.[0]);
        const hy = useBottomOuter ? slab.y0 : slab.y1;
        const basePt = transformPoint(slab.m, { x: (slab.x0 + slab.x1) * 0.5, y: hy, z: (slab.z0 + slab.z1) * 0.5 });
        const tipPt = transformPoint(slab.m, {
          x: (slab.x0 + slab.x1) * 0.5,
          y: hy + (useBottomOuter ? -1 : 1),
          z: (slab.z0 + slab.z1) * 0.5,
        });
        const nx = tipPt.x - basePt.x;
        const ny = tipPt.y - basePt.y;
        const nz = tipPt.z - basePt.z;
        const len = Math.hypot(nx, ny, nz) || 1;
        appendRectCutouts(
          faces,
          slab,
          hy,
          { x: nx / len, y: ny / len, z: nz / len },
          '#18181b',
          0.9
        );
      }
    }

    if (built.cordHandles) {
      for (const cord of built.cordHandles) {
        if (cord.points.length >= 2) {
          polylines.push({
            points: cord.points,
            strokeColor: '#18181b',
            strokeWidth: 1.4,
            depthBias: 0.12,
          });
        }
      }
    }

    // White-filled CAD line art for seated inserts (only rendered cleanly inside cavity)
    const seatLift = Math.max(0, 1 - built.compartmentSeatProgress) * Math.max(24, params.height * 0.7);
    const emitInsertSlot = (
      rootMat: Mat4,
      slotMode: CompartmentMode,
      bodies?: PaperCompartmentBody[],
      mesh?: CompartmentMeshState,
      foam?: FoamDesignState
    ) => {
      const liftMat: Mat4 = [
        rootMat[0], rootMat[1], rootMat[2], rootMat[3],
        rootMat[4], rootMat[5], rootMat[6], rootMat[7] + seatLift,
        rootMat[8], rootMat[9], rootMat[10], rootMat[11],
        0, 0, 0, 1,
      ];
      if (slotMode === 'foam' && foam) {
        const hl = (params.length - 1) * 0.5;
        const hw = (params.width - 1) * 0.5;
        const fh = foam.foamHeight;
        const world = [
          transformPoint(liftMat, { x: -hl, y: 0, z: -hw }),
          transformPoint(liftMat, { x: hl, y: 0, z: -hw }),
          transformPoint(liftMat, { x: hl, y: 0, z: hw }),
          transformPoint(liftMat, { x: -hl, y: 0, z: hw }),
          transformPoint(liftMat, { x: -hl, y: fh, z: -hw }),
          transformPoint(liftMat, { x: hl, y: fh, z: -hw }),
          transformPoint(liftMat, { x: hl, y: fh, z: hw }),
          transformPoint(liftMat, { x: -hl, y: fh, z: hw }),
        ];
        const midWorld = {
          x: (world[0].x + world[6].x) * 0.5,
          y: (world[0].y + world[6].y) * 0.5,
          z: (world[0].z + world[6].z) * 0.5,
        };
        for (const quad of FACE_QUADS) {
          const verts = [world[quad[0]], world[quad[1]], world[quad[2]], world[quad[3]]];
          let n = computePolyNormal(verts);
          if (!n) continue;
          const fc = {
            x: (verts[0].x + verts[1].x + verts[2].x + verts[3].x) * 0.25,
            y: (verts[0].y + verts[1].y + verts[2].y + verts[3].y) * 0.25,
            z: (verts[0].z + verts[1].z + verts[2].z + verts[3].z) * 0.25,
          };
          const outDot =
            n.x * (fc.x - midWorld.x) + n.y * (fc.y - midWorld.y) + n.z * (fc.z - midWorld.z);
          if (outDot < 0) n = { x: -n.x, y: -n.y, z: -n.z };
          faces.push({
            verts,
            normal: n,
            isFlap: false,
            strokeColor: '#3f3a32',
            strokeWidth: 0.9,
            depthBias: 0,
          });
        }
        const topBase = transformPoint(liftMat, { x: 0, y: fh, z: 0 });
        const topTip = transformPoint(liftMat, { x: 0, y: fh + 1, z: 0 });
        const topN = {
          x: topTip.x - topBase.x,
          y: topTip.y - topBase.y,
          z: topTip.z - topBase.z,
        };
        for (const c of foam.cutouts) {
          if (c.kind === 'rect') {
            faces.push({
              verts: sampleRoundedRectLoop(c.cx, fh, c.cz, c.width, c.depth, c.cornerRadius ?? 0, liftMat),
              normal: topN,
              isFlap: false,
              isCutout: true,
              strokeColor: '#3f3a32',
              strokeWidth: 0.85,
              depthBias: 0.08,
            });
          } else if (c.kind === 'circle') {
            faces.push({
              verts: sampleCircleLoop(c.cx, fh, c.cz, c.radius, liftMat, 18),
              normal: topN,
              isFlap: false,
              isCutout: true,
              strokeColor: '#3f3a32',
              strokeWidth: 0.85,
              depthBias: 0.08,
            });
          }
        }
      } else {
        const activeBodies =
          bodies && bodies.length > 0
            ? bodies.filter((b) => b.visible)
            : mesh
              ? [{ id: 'single', mesh, visible: true }]
              : [];
        for (const body of activeBodies) {
          for (const face of Object.values(body.mesh.faces)) {
            const verts: Vec3[] = [];
            for (const vid of face.vertexIds) {
              const v = body.mesh.vertices[vid];
              if (v) verts.push(transformPoint(liftMat, { x: v.x, y: v.y, z: v.z }));
            }
            if (verts.length < 3) continue;
            const n = computePolyNormal(verts);
            if (!n) continue;
            faces.push({
              verts,
              normal: n,
              isFlap: false,
              isDoubleSided: true,
              strokeColor: '#3f3a32',
              strokeWidth: 0.9,
              depthBias: 0,
            });
          }
        }
      }
    };

    if (showInsert) {
      if (params.style === 'drawer' && drawerCompartments && built.drawerCavityTransforms) {
        built.drawerCavityTransforms.forEach((mat, i) => {
          const slot = drawerCompartments[i] ?? drawerCompartments[0];
          if (!slot) return;
          emitInsertSlot(mat, slot.mode, slot.paperBodies, slot.paperBodies[0]?.mesh, slot.foamState);
        });
      } else {
        emitInsertSlot(
          built.cavityRootTransform,
          compartmentMode,
          paperBodies,
          paperMesh,
          foamState
        );
      }
    }

    return {
      faces,
      polylines,
      sceneScaleRef: built.sceneScaleRef,
    };
  }, [
    params,
    simProgress,
    hideLidForPeek,
    showInsert,
    compartmentMode,
    paperBodies,
    paperMesh,
    foamState,
    drawerCompartments,
  ]);

  // Fold play animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    let cur = simProgress;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cur += dt * 18;
      if (cur >= 100) {
        onChangeSimProgress(100);
        setIsPlaying(false);
        return;
      }
      onChangeSimProgress(cur);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, onChangeSimProgress]); // eslint-disable-line react-hooks/exhaustive-deps

  const threeRef = useRef<{
    perspCam: THREE.PerspectiveCamera;
    orthoCam: THREE.OrthographicCamera;
    activeCam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
    controls: OrbitControls;
    baseCamDist: number;
    drawNow: () => void;
  } | null>(null);

  const sceneGeomRef = useRef(sceneGeometry);
  sceneGeomRef.current = sceneGeometry;
  const projRef = useRef(projectionMode);
  projRef.current = projectionMode;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const initW = Math.max(160, container.clientWidth);
    const initH = Math.max(160, container.clientHeight);
    const scaleRef = sceneGeomRef.current.sceneScaleRef;
    const aspect = initW / initH;

    const perspCam = new THREE.PerspectiveCamera(
      36,
      aspect,
      Math.max(2, scaleRef * 0.02),
      Math.max(3000, scaleRef * 12)
    );
    const orthoCam = new THREE.OrthographicCamera(
      -200 * aspect,
      200 * aspect,
      200,
      -200,
      -5000,
      20000
    );
    const activeCam = projRef.current === 'orthographic' ? orthoCam : perspCam;

    const baseCamDist = Math.max(240, scaleRef * 1.48);
    const yaw = THREE.MathUtils.degToRad(36);
    const pitch = THREE.MathUtils.degToRad(26);
    const initPos = new THREE.Vector3(
      baseCamDist * Math.cos(pitch) * Math.sin(yaw),
      baseCamDist * Math.sin(pitch),
      baseCamDist * Math.cos(pitch) * Math.cos(yaw)
    );
    perspCam.position.copy(initPos);
    orthoCam.position.copy(initPos);

    const controls = new OrbitControls(activeCam, canvas);
    controls.target.set(0, 12, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.78;
    controls.zoomSpeed = 0.92;
    controls.panSpeed = 0.85;
    controls.minDistance = Math.max(30, scaleRef * 0.22);
    controls.maxDistance = Math.max(2200, scaleRef * 6.5);
    controls.update();

    const syncOrthoFrustum = (w: number, h: number) => {
      const cam = threeRef.current ? threeRef.current.activeCam : activeCam;
      const dist = Math.max(20, cam.position.distanceTo(controls.target));
      const halfH = dist * Math.tan(THREE.MathUtils.degToRad(perspCam.fov * 0.5));
      const halfW = halfH * (w / Math.max(1, h));
      orthoCam.left = -halfW;
      orthoCam.right = halfW;
      orthoCam.top = halfH;
      orthoCam.bottom = -halfH;
      orthoCam.near = -scaleRef * 10;
      orthoCam.far = scaleRef * 14;
      orthoCam.updateProjectionMatrix();
    };

    const normalMat3 = new THREE.Matrix3();
    const tmpNormal = new THREE.Vector3();
    const tmpCenter = new THREE.Vector3();
    const tmpToCam = new THREE.Vector3();
    const tmpProj = new THREE.Vector3();

    let rafId = 0;
    let pending = false;

    const drawFrame = () => {
      rafId = 0;
      pending = false;
      const state = threeRef.current;
      if (!state) return;

      const dampingMoved = state.controls.update();
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      if (state.activeCam === state.perspCam) {
        const nextAspect = cssW / cssH;
        if (Math.abs(state.perspCam.aspect - nextAspect) > 1e-4) {
          state.perspCam.aspect = nextAspect;
          state.perspCam.updateProjectionMatrix();
        }
      } else {
        syncOrthoFrustum(cssW, cssH);
      }

      state.activeCam.updateMatrixWorld();
      const viewMat = state.activeCam.matrixWorldInverse;
      normalMat3.setFromMatrix4(viewMat);
      const projMat = state.activeCam.projectionMatrix;
      const isOrtho = state.activeCam === state.orthoCam;
      const nearClip = isOrtho ? -5000 : -state.perspCam.near;

      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return;

      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.fillStyle = '#ffffff';
      ctx2d.fillRect(0, 0, cssW, cssH);

      const drawList: DrawItem[] = [];
      const { faces, polylines } = sceneGeomRef.current;

      for (let i = 0; i < faces.length; i++) {
        const f = faces[i];
        if (f.verts.length < 3) continue;

        const viewVerts: THREE.Vector3[] = [];
        let cx = 0;
        let cy = 0;
        let cz = 0;
        for (let k = 0; k < f.verts.length; k++) {
          const v = f.verts[k];
          const vv = new THREE.Vector3(v.x, v.y, v.z).applyMatrix4(viewMat);
          viewVerts.push(vv);
          cx += vv.x;
          cy += vv.y;
          cz += vv.z;
        }
        const invLen = 1 / viewVerts.length;
        tmpCenter.set(cx * invLen, cy * invLen, cz * invLen);

        tmpNormal.set(f.normal.x, f.normal.y, f.normal.z).applyMatrix3(normalMat3).normalize();
        if (isOrtho) {
          tmpToCam.set(0, 0, 1);
        } else {
          tmpToCam.copy(tmpCenter).negate().normalize();
        }
        const ndotv = tmpNormal.dot(tmpToCam);
        if (!f.isDoubleSided && ndotv <= -0.015) continue;

        const clipped = isOrtho ? viewVerts : clipPolyNear(viewVerts, nearClip);
        if (clipped.length < 3) continue;

        let depthSum = 0;
        const pts: Array<{ x: number; y: number }> = [];
        for (let k = 0; k < clipped.length; k++) {
          depthSum += clipped[k].z;
          tmpProj.copy(clipped[k]).applyMatrix4(projMat);
          pts.push({
            x: (tmpProj.x * 0.5 + 0.5) * cssW,
            y: (-tmpProj.y * 0.5 + 0.5) * cssH,
          });
        }

        drawList.push({
          kind: 'face',
          pts,
          depth: depthSum / clipped.length + f.depthBias,
          strokeColor: f.strokeColor,
          strokeWidth: f.strokeWidth,
          dashed: f.dashed,
        });
      }

      for (let i = 0; i < polylines.length; i++) {
        const pl = polylines[i];
        const pts: Array<{ x: number; y: number }> = [];
        let depthSum = 0;
        let visibleCount = 0;
        for (let k = 0; k < pl.points.length; k++) {
          const p = pl.points[k];
          const vp = new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(viewMat);
          if (!isOrtho && vp.z > nearClip) continue;
          depthSum += vp.z;
          visibleCount++;
          tmpProj.copy(vp).applyMatrix4(projMat);
          pts.push({
            x: (tmpProj.x * 0.5 + 0.5) * cssW,
            y: (-tmpProj.y * 0.5 + 0.5) * cssH,
          });
        }
        if (pts.length >= 2) {
          drawList.push({
            kind: 'polyline',
            pts,
            depth: depthSum / Math.max(1, visibleCount) + pl.depthBias,
            strokeColor: pl.strokeColor,
            strokeWidth: pl.strokeWidth,
          });
        }
      }

      // Painter's sort back-to-front in camera view space (-Z is further away)
      drawList.sort((a, b) => a.depth - b.depth);

      ctx2d.lineJoin = 'round';
      ctx2d.lineCap = 'round';

      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        ctx2d.beginPath();
        ctx2d.moveTo(item.pts[0].x, item.pts[0].y);
        for (let k = 1; k < item.pts.length; k++) {
          ctx2d.lineTo(item.pts[k].x, item.pts[k].y);
        }
        if (item.kind === 'face') {
          ctx2d.closePath();
          ctx2d.fillStyle = '#ffffff';
          ctx2d.fill();
        }
        ctx2d.strokeStyle = item.strokeColor;
        ctx2d.lineWidth = item.strokeWidth;
        if (item.dashed) {
          ctx2d.setLineDash([3.5, 2.5]);
        } else {
          ctx2d.setLineDash([]);
        }
        ctx2d.stroke();
      }
      ctx2d.setLineDash([]);

      if (dampingMoved) {
        scheduleDraw();
      }
    };

    const scheduleDraw = () => {
      if (pending) return;
      pending = true;
      rafId = requestAnimationFrame(drawFrame);
    };

    threeRef.current = {
      perspCam,
      orthoCam,
      activeCam,
      controls,
      baseCamDist,
      drawNow: scheduleDraw,
    };

    const onControlChange = () => scheduleDraw();
    controls.addEventListener('change', onControlChange);

    const ro = new ResizeObserver(() => scheduleDraw());
    ro.observe(container);
    scheduleDraw();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      controls.removeEventListener('change', onControlChange);
      ro.disconnect();
      controls.dispose();
      threeRef.current = null;
    };
  }, []);

  // Swap Persp / Ortho seamlessly preserving viewpoint & trigger redraw on geometry changes
  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    const prevCam = state.activeCam;
    const nextCam = projectionMode === 'orthographic' ? state.orthoCam : state.perspCam;
    if (prevCam !== nextCam) {
      nextCam.position.copy(prevCam.position);
      nextCam.quaternion.copy(prevCam.quaternion);
      nextCam.up.copy(prevCam.up);
      state.activeCam = nextCam;
      state.controls.object = nextCam;
      state.controls.update();
    }
    state.drawNow();
  }, [projectionMode, sceneGeometry]);

  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (simProgress >= 99) onChangeSimProgress(0);
      setIsPlaying(true);
    }
  };

  return (
    <div className="relative flex-1 min-w-0 min-h-0 h-full overflow-hidden select-none bg-white">
      <div ref={containerRef} className="w-full h-full">
        <canvas
          ref={canvasRef}
          aria-label="3D technical line art preview"
          className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
        />
      </div>

      {/* Quiet top-left label */}
      <div className="absolute top-3 left-3 bg-white/95 border border-[#cbd4e5] rounded-lg px-2.5 py-1.5 text-xs text-[#182139] font-medium flex items-center gap-2 pointer-events-none z-10 shadow-xs">
        <span>3D Line Art</span>
        <span className="text-[#a8b6d0]" aria-hidden="true">·</span>
        <span className="font-mono text-[11px] text-[#43516a] tabular-nums">
          {Math.round(simProgress)}% folded
        </span>
      </div>

      {/* Quiet top-right controls (Ortho/Persp, Peek lid, Full 3D) */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
        <button
          type="button"
          onClick={() =>
            setProjectionMode((m) => (m === 'perspective' ? 'orthographic' : 'perspective'))
          }
          title="Toggle Perspective / Orthographic projection"
          aria-pressed={projectionMode === 'orthographic'}
          className={`h-8 px-2 inline-flex items-center gap-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
            projectionMode === 'orthographic'
              ? 'bg-[#18181b] border-[#18181b] text-white'
              : 'bg-white/95 border-[#cbd4e5] text-[#43516a] hover:text-[#18181b] shadow-xs'
          }`}
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">
            {projectionMode === 'orthographic' ? 'Ortho' : 'Persp'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowInsert((v) => !v)}
          title={showInsert ? 'Hide insert in 3D preview' : 'Show insert in 3D preview'}
          aria-pressed={showInsert}
          className={`h-8 px-2 inline-flex items-center gap-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
            showInsert
              ? 'bg-white/95 border-[#cbd4e5] text-[#182139] hover:border-[#18181b] shadow-xs'
              : 'bg-[#18181b] border-[#18181b] text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">{showInsert ? 'Insert On' : 'Insert Off'}</span>
        </button>

        {!['rte', 'ste', 'crashlock', 'rsc', 'reft', 'gable', 'bag', 'pillow', 'polygon', 'pizza'].includes(params.style) && (
          <button
            type="button"
            onClick={() => setHideLidForPeek((v) => !v)}
            title="Toggle open lid / peek inside"
            aria-pressed={hideLidForPeek}
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              hideLidForPeek
                ? 'bg-[#18181b] border-[#18181b] text-white'
                : 'bg-white/95 border-[#cbd4e5] text-[#43516a] hover:text-[#18181b] shadow-xs'
            }`}
          >
            <PackageOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">{hideLidForPeek ? 'Close' : 'Peek'}</span>
          </button>
        )}

        {onExpand3D && (
          <button
            type="button"
            onClick={onExpand3D}
            title="Open full 3D workbench with scene controls"
            aria-label="Open full 3D workbench"
            className="h-8 px-2.5 bg-white/95 border border-[#cbd4e5] inline-flex items-center gap-1.5 text-xs font-medium text-[#182139] hover:border-[#18181b] rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Full 3D</span>
          </button>
        )}
      </div>

      {/* Slim floating bottom fold scrub bar cleared above bottom workbench navigation */}
      <div className="absolute bottom-[72px] left-1/2 -translate-x-1/2 z-20 w-[min(320px,calc(100%-24px))]">
        <div className="fc-fold-dock bg-white/95 dark:bg-[#192136]/95 border-[0.5px] border-[#cbd4e5] dark:border-[#40506d] rounded-xl px-2.5 py-2 flex items-center gap-2.5 shadow-xs">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause fold animation' : 'Play fold animation'}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#18181b] dark:bg-[#a5b5ff] hover:bg-[#3f3f46] dark:hover:bg-[#bdcaff] text-white dark:text-[#17191c] transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={simProgress}
            onChange={(e) => {
              setIsPlaying(false);
              onChangeSimProgress(Number(e.target.value));
            }}
            aria-label="Folding simulation progress"
            style={{ '--fc-slider-pct': `${Math.max(0, Math.min(100, simProgress))}%` } as React.CSSProperties}
            className="fc-fold-slider flex-1 min-w-0"
          />
          <span className="font-mono text-xs font-semibold text-[#18181b] dark:text-white tabular-nums w-10 text-right shrink-0">
            {Math.round(simProgress)}%
          </span>
        </div>
      </div>
    </div>
  );
}
