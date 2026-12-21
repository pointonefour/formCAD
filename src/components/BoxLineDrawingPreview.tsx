import { useMemo, useState } from 'react';
import { buildBox3DScene, transformPoint, Vec3 } from '../engine/box3dGeometry';
import { BoxParams } from '../types/dieline';

interface BoxLineDrawingPreviewProps {
  params: BoxParams;
}

const FACE_QUADS: ReadonlyArray<[number, number, number, number]> = [
  [0, 1, 2, 3], // Bottom (-Y)
  [4, 7, 6, 5], // Top (+Y)
  [0, 4, 5, 1], // Back (-Z)
  [3, 2, 6, 7], // Front (+Z)
  [0, 3, 7, 4], // Left (-X)
  [1, 5, 6, 2], // Right (+X)
];

// Fixed orthographic isometric technical drawing basis (yaw 36 deg, pitch 26 deg)
const YAW = (36 * Math.PI) / 180;
const PITCH = (26 * Math.PI) / 180;
const COS_Y = Math.cos(YAW);
const SIN_Y = Math.sin(YAW);
const COS_P = Math.cos(PITCH);
const SIN_P = Math.sin(PITCH);

// Right, Up, and View (pointing toward camera) unit vectors
const CAM_RIGHT: Vec3 = { x: COS_Y, y: 0, z: -SIN_Y };
const CAM_UP: Vec3 = { x: -SIN_Y * SIN_P, y: COS_P, z: -COS_Y * SIN_P };
const CAM_DIR: Vec3 = { x: SIN_Y * COS_P, y: SIN_P, z: COS_Y * COS_P };

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function projectOrtho(p: Vec3): { u: number; v: number; depth: number } {
  return {
    u: dot(p, CAM_RIGHT),
    v: -dot(p, CAM_UP), // SVG +Y points downward
    depth: dot(p, CAM_DIR),
  };
}

interface ProjectedFace {
  points: string;
  depth: number;
  isSubtle: boolean;
  strokeWidth: number;
}

/**
 * Pure vector orthographic technical line-drawing preview for Cut Sheet & BOM.
 * Strictly non-interactive camera — controlled exclusively via the Open/Close simulation slider.
 */
export function BoxLineDrawingPreview({ params }: BoxLineDrawingPreviewProps) {
  // Default at 100% closed? Start at 84% so lid/drawer/flap geometry reads unmistakably on first glance
  const [simProgress, setSimProgress] = useState<number>(84);

  const { faces, handlePolylines, viewBox, maxOpenLabel } = useMemo(() => {
    const scene = buildBox3DScene(params, simProgress, false);

    const renderedFaces: ProjectedFace[] = [];
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;

    for (const slab of scene.slabs) {
      if (slab.poly3D) {
        const isFlap = slab.partGroup === 'flap';
        const wBot = slab.poly3D.bot.map((pt) => transformPoint(slab.m, pt));
        const wTop = slab.poly3D.top.map((pt) => transformPoint(slab.m, pt));
        const pBot = wBot.map(projectOrtho);
        const pTop = wTop.map(projectOrtho);
        for (const p of [...pBot, ...pTop]) {
          if (p.u < minU) minU = p.u;
          if (p.u > maxU) maxU = p.u;
          if (p.v < minV) minV = p.v;
          if (p.v > maxV) maxV = p.v;
        }
        const pushPolyFace = (wPts: Vec3[], pPts: Array<{ u: number; v: number; depth: number }>) => {
          if (wPts.length < 3) return;
          const e1x = wPts[1].x - wPts[0].x;
          const e1y = wPts[1].y - wPts[0].y;
          const e1z = wPts[1].z - wPts[0].z;
          const e2x = wPts[2].x - wPts[0].x;
          const e2y = wPts[2].y - wPts[0].y;
          const e2z = wPts[2].z - wPts[0].z;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz);
          if (nLen < 1e-5) return;
          const ndotv = (nx * CAM_DIR.x + ny * CAM_DIR.y + nz * CAM_DIR.z) / nLen;
          if (ndotv <= -0.015) return;
          const avgDepth = pPts.reduce((acc, p) => acc + p.depth, 0) / pPts.length;
          renderedFaces.push({
            points: pPts.map((p) => `${p.u.toFixed(2)},${p.v.toFixed(2)}`).join(' '),
            depth: avgDepth,
            isSubtle: isFlap,
            strokeWidth: isFlap ? 0.65 : 0.95,
          });
        };
        pushPolyFace(wTop, pTop);
        pushPolyFace([...wBot].reverse(), [...pBot].reverse());
        const nPts = wBot.length;
        for (let i = 0; i < nPts; i++) {
          const j = (i + 1) % nPts;
          pushPolyFace([wBot[i], wBot[j], wTop[j], wTop[i]], [pBot[i], pBot[j], pTop[j], pTop[i]]);
        }
        continue;
      }

      const localCorners: Vec3[] = [
        { x: slab.x0, y: slab.y0, z: slab.z0 },
        { x: slab.x1, y: slab.y0, z: slab.z0 },
        { x: slab.x1, y: slab.y0, z: slab.z1 },
        { x: slab.x0, y: slab.y0, z: slab.z1 },
        { x: slab.x0, y: slab.y1, z: slab.z0 },
        { x: slab.x1, y: slab.y1, z: slab.z0 },
        { x: slab.x1, y: slab.y1, z: slab.z1 },
        { x: slab.x0, y: slab.y1, z: slab.z1 },
      ];
      const world = localCorners.map((pt) => transformPoint(slab.m, pt));
      const proj = world.map(projectOrtho);

      for (const p of proj) {
        if (p.u < minU) minU = p.u;
        if (p.u > maxU) maxU = p.u;
        if (p.v < minV) minV = p.v;
        if (p.v > maxV) maxV = p.v;
      }

      const isFlap = slab.partGroup === 'flap';
      for (const quad of FACE_QUADS) {
        const w0 = world[quad[0]];
        const w1 = world[quad[1]];
        const w2 = world[quad[2]];
        const e1x = w1.x - w0.x;
        const e1y = w1.y - w0.y;
        const e1z = w1.z - w0.z;
        const e2x = w2.x - w0.x;
        const e2y = w2.y - w0.y;
        const e2z = w2.z - w0.z;
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-5) continue;

        // Back-face culling for crisp hidden-line CAD silhouette
        const ndotv = (nx * CAM_DIR.x + ny * CAM_DIR.y + nz * CAM_DIR.z) / nLen;
        if (ndotv <= -0.015) continue;

        const p0 = proj[quad[0]];
        const p1 = proj[quad[1]];
        const p2 = proj[quad[2]];
        const p3 = proj[quad[3]];
        const avgDepth = (p0.depth + p1.depth + p2.depth + p3.depth) * 0.25;

        renderedFaces.push({
          points: `${p0.u.toFixed(2)},${p0.v.toFixed(2)} ${p1.u.toFixed(2)},${p1.v.toFixed(2)} ${p2.u.toFixed(2)},${p2.v.toFixed(2)} ${p3.u.toFixed(2)},${p3.v.toFixed(2)}`,
          depth: avgDepth,
          isSubtle: isFlap,
          strokeWidth: isFlap ? 0.65 : 0.95,
        });
      }
    }

    const handlePolylines: Array<{ points: string; depth: number }> = [];
    if (scene.cordHandles && scene.cordHandles.length > 0) {
      for (const ch of scene.cordHandles) {
        const projPts = ch.points.map((pt) => {
          const p = projectOrtho(pt);
          if (p.u < minU) minU = p.u;
          if (p.u > maxU) maxU = p.u;
          if (p.v < minV) minV = p.v;
          if (p.v > maxV) maxV = p.v;
          return p;
        });
        const avgDepth = projPts.reduce((acc, p) => acc + p.depth, 0) / Math.max(1, projPts.length);
        handlePolylines.push({
          points: projPts.map((p) => `${p.u.toFixed(2)},${p.v.toFixed(2)}`).join(' '),
          depth: avgDepth,
        });
      }
    }

    // Painter's sort: back-to-front along orthographic view ray
    renderedFaces.sort((a, b) => a.depth - b.depth);

    if (!Number.isFinite(minU)) {
      return { faces: [], handlePolylines: [], viewBox: '-100 -60 200 120', maxOpenLabel: 'Closed' };
    }

    const spanU = Math.max(10, maxU - minU);
    const spanV = Math.max(10, maxV - minV);
    const padU = spanU * 0.1 + 6;
    const padV = spanV * 0.12 + 6;

    const label =
      simProgress >= 98
        ? 'Closed'
        : simProgress <= 2
          ? 'Open Flat'
          : `${Math.round(simProgress)}% Closed`;

    return {
      faces: renderedFaces,
      handlePolylines,
      viewBox: `${(minU - padU).toFixed(2)} ${(minV - padV).toFixed(2)} ${(spanU + padU * 2).toFixed(2)} ${(spanV + padV * 2).toFixed(2)}`,
      maxOpenLabel: label,
    };
  }, [params, simProgress]);

  return (
    <div className="w-full md:w-[248px] shrink-0 bg-[#f4f8f1] border border-[#478433]/45 rounded-lg p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wide text-[#48664d]">
        <span>Ortho Preview</span>
        <span className="text-[#162a18] font-semibold normal-case">{maxOpenLabel}</span>
      </div>

      <div className="w-full h-[126px] rounded bg-[#fbfdf9] border border-[#478433]/25 overflow-hidden flex items-center justify-center pointer-events-none select-none">
        <svg
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full"
          role="img"
          aria-label={`Orthographic line drawing preview of ${params.partName}`}
        >
          {faces.map((f, i) => (
            <polygon
              key={i}
              points={f.points}
              fill="#fbfdf9"
              stroke={f.isSubtle ? '#5f7862' : '#162a18'}
              strokeWidth={f.strokeWidth}
              strokeLinejoin="round"
              strokeDasharray={f.isSubtle ? '3 2' : undefined}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {handlePolylines.map((hp, i) => (
            <polyline
              key={`h-${i}`}
              points={hp.points}
              fill="none"
              stroke="#162a18"
              strokeWidth={1.35}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] font-medium text-[#48664d] shrink-0">Open</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={simProgress}
          onChange={(e) => setSimProgress(Number(e.target.value))}
          aria-label="Preview open to close simulation"
          className="flex-1 accent-[#2b614e] cursor-pointer h-1.5"
        />
        <span className="text-[10px] font-medium text-[#48664d] shrink-0">Close</span>
      </div>
    </div>
  );
}
