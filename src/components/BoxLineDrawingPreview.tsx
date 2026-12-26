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
        if ((slab.holes || slab.rectHoles) && wTop.length >= 3) {
          const e1x = wTop[1].x - wTop[0].x;
          const e1y = wTop[1].y - wTop[0].y;
          const e1z = wTop[1].z - wTop[0].z;
          const e2x = wTop[2].x - wTop[0].x;
          const e2y = wTop[2].y - wTop[0].y;
          const e2z = wTop[2].z - wTop[0].z;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz);
          const ndotv = nLen > 1e-5 ? (nx * CAM_DIR.x + ny * CAM_DIR.y + nz * CAM_DIR.z) / nLen : 0;
          if (ndotv > -0.015) {
            const hy = slab.poly3D.top[0].y;
            if (slab.holes) {
              const segs = 20;
              for (const h of slab.holes) {
                const pts: string[] = [];
                let depthSum = 0;
                for (let i = 0; i < segs; i++) {
                  const a = (i / segs) * Math.PI * 2;
                  const p = projectOrtho(transformPoint(slab.m, { x: h.x + Math.cos(a) * h.r, y: hy, z: h.z + Math.sin(a) * h.r }));
                  pts.push(`${p.u.toFixed(2)},${p.v.toFixed(2)}`);
                  depthSum += p.depth;
                }
                renderedFaces.push({
                  points: pts.join(' '),
                  depth: depthSum / segs + 0.05,
                  isSubtle: false,
                  strokeWidth: 0.8,
                });
              }
            }
            if (slab.rectHoles) {
              for (const rh of slab.rectHoles) {
                const hx0 = rh.x - rh.w / 2;
                const hx1 = rh.x + rh.w / 2;
                const hz0 = rh.z - rh.d / 2;
                const hz1 = rh.z + rh.d / 2;
                const rr = Math.min(rh.r ?? 0, rh.w * 0.45, rh.d * 0.45);
                const localPts: Array<[number, number]> =
                  rr <= 0.1
                    ? [[hx0, hz0], [hx1, hz0], [hx1, hz1], [hx0, hz1]]
                    : (() => {
                        const arr: Array<[number, number]> = [];
                        const cornerDefs = [
                          { cx: hx1 - rr, cz: hz0 + rr, a0: -Math.PI * 0.5, a1: 0 },
                          { cx: hx1 - rr, cz: hz1 - rr, a0: 0, a1: Math.PI * 0.5 },
                          { cx: hx0 + rr, cz: hz1 - rr, a0: Math.PI * 0.5, a1: Math.PI },
                          { cx: hx0 + rr, cz: hz0 + rr, a0: Math.PI, a1: Math.PI * 1.5 },
                        ];
                        for (const c of cornerDefs) {
                          for (let s = 0; s <= 4; s++) {
                            const ang = c.a0 + ((c.a1 - c.a0) * s) / 4;
                            arr.push([c.cx + Math.cos(ang) * rr, c.cz + Math.sin(ang) * rr]);
                          }
                        }
                        return arr;
                      })();
                const projPts = localPts.map(([lx, lz]) => projectOrtho(transformPoint(slab.m, { x: lx, y: hy, z: lz })));
                const avgD = projPts.reduce((acc, pt) => acc + pt.depth, 0) / Math.max(1, projPts.length);
                renderedFaces.push({
                  points: projPts.map((pt) => `${pt.u.toFixed(2)},${pt.v.toFixed(2)}`).join(' '),
                  depth: avgD + 0.05,
                  isSubtle: false,
                  strokeWidth: 0.8,
                });
              }
            }
          }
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

      if ((slab.holes && slab.holes.length > 0) || (slab.rectHoles && slab.rectHoles.length > 0)) {
        const hy = slab.uvFaces?.[0] ? slab.y0 : slab.y1;
        const pMid = projectOrtho(transformPoint(slab.m, { x: (slab.x0 + slab.x1) * 0.5, y: hy, z: (slab.z0 + slab.z1) * 0.5 }));
        const outerN = transformPoint(slab.m, { x: (slab.x0 + slab.x1) * 0.5, y: hy + (slab.uvFaces?.[0] ? -1 : 1), z: (slab.z0 + slab.z1) * 0.5 });
        const outerO = transformPoint(slab.m, { x: (slab.x0 + slab.x1) * 0.5, y: hy, z: (slab.z0 + slab.z1) * 0.5 });
        const nx = outerN.x - outerO.x;
        const ny = outerN.y - outerO.y;
        const nz = outerN.z - outerO.z;
        const ndotv = nx * CAM_DIR.x + ny * CAM_DIR.y + nz * CAM_DIR.z;
        if (ndotv > -0.015) {
          if (slab.holes) {
            const segs = 20;
            for (const h of slab.holes) {
              const pts: string[] = [];
              let depthSum = 0;
              for (let i = 0; i < segs; i++) {
                const a = (i / segs) * Math.PI * 2;
                const p = projectOrtho(transformPoint(slab.m, { x: h.x + Math.cos(a) * h.r, y: hy, z: h.z + Math.sin(a) * h.r }));
                pts.push(`${p.u.toFixed(2)},${p.v.toFixed(2)}`);
                depthSum += p.depth;
              }
              renderedFaces.push({
                points: pts.join(' '),
                depth: (depthSum / segs) + 0.05 + (pMid.depth * 0),
                isSubtle: false,
                strokeWidth: 0.8,
              });
            }
          }
          if (slab.rectHoles) {
            for (const rh of slab.rectHoles) {
              const hx0 = rh.x - rh.w / 2;
              const hx1 = rh.x + rh.w / 2;
              const hz0 = rh.z - rh.d / 2;
              const hz1 = rh.z + rh.d / 2;
              const rr = Math.min(rh.r ?? 0, rh.w * 0.45, rh.d * 0.45);
              const localPts: Array<[number, number]> =
                rr <= 0.1
                  ? [[hx0, hz0], [hx1, hz0], [hx1, hz1], [hx0, hz1]]
                  : (() => {
                      const arr: Array<[number, number]> = [];
                      const cornerDefs = [
                        { cx: hx1 - rr, cz: hz0 + rr, a0: -Math.PI * 0.5, a1: 0 },
                        { cx: hx1 - rr, cz: hz1 - rr, a0: 0, a1: Math.PI * 0.5 },
                        { cx: hx0 + rr, cz: hz1 - rr, a0: Math.PI * 0.5, a1: Math.PI },
                        { cx: hx0 + rr, cz: hz0 + rr, a0: Math.PI, a1: Math.PI * 1.5 },
                      ];
                      for (const c of cornerDefs) {
                        for (let s = 0; s <= 4; s++) {
                          const ang = c.a0 + ((c.a1 - c.a0) * s) / 4;
                          arr.push([c.cx + Math.cos(ang) * rr, c.cz + Math.sin(ang) * rr]);
                        }
                      }
                      return arr;
                    })();
              const projPts = localPts.map(([lx, lz]) => projectOrtho(transformPoint(slab.m, { x: lx, y: hy, z: lz })));
              const avgD = projPts.reduce((acc, pt) => acc + pt.depth, 0) / Math.max(1, projPts.length);
              renderedFaces.push({
                points: projPts.map((pt) => `${pt.u.toFixed(2)},${pt.v.toFixed(2)}`).join(' '),
                depth: avgD + 0.05,
                isSubtle: false,
                strokeWidth: 0.8,
              });
            }
          }
        }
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
    <div className="w-full md:w-[248px] shrink-0 bg-[#f4f8f1] dark:bg-[#1f2226] border border-[#c4b8a1]/45 dark:border-[#323842] rounded-lg p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wide text-[#6b6152] dark:text-[#d0ccc4]">
        <span>Ortho Preview</span>
        <span className="text-[#252019] dark:text-white font-semibold normal-case">{maxOpenLabel}</span>
      </div>

      <div className="w-full h-[126px] rounded bg-[#fdfbf7] border border-[#c4b8a1]/25 dark:border-[#3f4550] overflow-hidden flex items-center justify-center pointer-events-none select-none">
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
              fill="#fdfbf7"
              stroke={f.isSubtle ? '#786d5c' : '#252019'}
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
              stroke="#252019"
              strokeWidth={1.35}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] font-medium text-[#6b6152] dark:text-[#d4d0c8] shrink-0">Open</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={simProgress}
          onChange={(e) => setSimProgress(Number(e.target.value))}
          aria-label="Preview open to close simulation"
          className="flex-1 accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer h-1.5"
        />
        <span className="text-[10px] font-medium text-[#6b6152] dark:text-[#d4d0c8] shrink-0">Close</span>
      </div>
    </div>
  );
}
