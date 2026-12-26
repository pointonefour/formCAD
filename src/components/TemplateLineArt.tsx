import { useEffect, useMemo, useRef, useState } from 'react';
import { buildBox3DScene, transformPoint, Vec3 } from '../engine/box3dGeometry';
import { generateRigidBoxDieline } from '../engine/rigidBoxGenerator';
import { BoxParams, CadEntity } from '../types/dieline';

const FACE_QUADS: ReadonlyArray<[number, number, number, number]> = [
  [0, 1, 2, 3], // Bottom (-Y)
  [4, 7, 6, 5], // Top (+Y)
  [0, 4, 5, 1], // Back (-Z)
  [3, 2, 6, 7], // Front (+Z)
  [0, 3, 7, 4], // Left (-X)
  [1, 5, 6, 2], // Right (+X)
];

const YAW = (36 * Math.PI) / 180;
const PITCH = (26 * Math.PI) / 180;
const COS_Y = Math.cos(YAW);
const SIN_Y = Math.sin(YAW);
const COS_P = Math.cos(PITCH);
const SIN_P = Math.sin(PITCH);

const CAM_RIGHT: Vec3 = { x: COS_Y, y: 0, z: -SIN_Y };
const CAM_UP: Vec3 = { x: -SIN_Y * SIN_P, y: COS_P, z: -COS_Y * SIN_P };
const CAM_DIR: Vec3 = { x: SIN_Y * COS_P, y: SIN_P, z: COS_Y * COS_P };

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function projectOrtho(p: Vec3): { u: number; v: number; depth: number } {
  return {
    u: dot(p, CAM_RIGHT),
    v: -dot(p, CAM_UP),
    depth: dot(p, CAM_DIR),
  };
}

export interface ProjectedLineFace {
  points: string;
  depth: number;
  isSubtle: boolean;
  strokeWidth: number;
}

export interface ProjectedLineDrawing {
  faces: ProjectedLineFace[];
  handlePolylines: Array<{ points: string; depth: number }>;
  viewBox: string;
}

/**
 * Pure vector orthographic line-drawing projection matching the Cut Sheet & BOM preview.
 * Optionally accepts a shared fixed viewBox bounds so animated fold frames do not jitter.
 */
export function computeOrthoLineDrawing(
  params: BoxParams,
  simProgress: number,
  fixedViewBox?: string
): ProjectedLineDrawing {
  const scene = buildBox3DScene(params, simProgress, false);

  const renderedFaces: ProjectedLineFace[] = [];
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
          points: pPts.map((p) => `${p.u.toFixed(1)},${p.v.toFixed(1)}`).join(' '),
          depth: avgDepth,
          isSubtle: isFlap,
          strokeWidth: isFlap ? 0.65 : 1.0,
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

      const ndotv = (nx * CAM_DIR.x + ny * CAM_DIR.y + nz * CAM_DIR.z) / nLen;
      if (ndotv <= -0.015) continue;

      const p0 = proj[quad[0]];
      const p1 = proj[quad[1]];
      const p2 = proj[quad[2]];
      const p3 = proj[quad[3]];
      const avgDepth = (p0.depth + p1.depth + p2.depth + p3.depth) * 0.25;

      renderedFaces.push({
        points: `${p0.u.toFixed(1)},${p0.v.toFixed(1)} ${p1.u.toFixed(1)},${p1.v.toFixed(1)} ${p2.u.toFixed(1)},${p2.v.toFixed(1)} ${p3.u.toFixed(1)},${p3.v.toFixed(1)}`,
        depth: avgDepth,
        isSubtle: isFlap,
        strokeWidth: isFlap ? 0.65 : 1.0,
      });
    }

    if ((slab.holes && slab.holes.length > 0) || (slab.rectHoles && slab.rectHoles.length > 0)) {
      const hy = slab.uvFaces?.[0] ? slab.y0 : slab.y1;
      const outerN = transformPoint(slab.m, {
        x: (slab.x0 + slab.x1) * 0.5,
        y: hy + (slab.uvFaces?.[0] ? -1 : 1),
        z: (slab.z0 + slab.z1) * 0.5,
      });
      const outerO = transformPoint(slab.m, {
        x: (slab.x0 + slab.x1) * 0.5,
        y: hy,
        z: (slab.z0 + slab.z1) * 0.5,
      });
      const ndotv =
        (outerN.x - outerO.x) * CAM_DIR.x +
        (outerN.y - outerO.y) * CAM_DIR.y +
        (outerN.z - outerO.z) * CAM_DIR.z;
      if (ndotv > -0.015) {
        if (slab.holes) {
          const segs = 16;
          for (const h of slab.holes) {
            const pts: string[] = [];
            let depthSum = 0;
            for (let i = 0; i < segs; i++) {
              const a = (i / segs) * Math.PI * 2;
              const p = projectOrtho(
                transformPoint(slab.m, {
                  x: h.x + Math.cos(a) * h.r,
                  y: hy,
                  z: h.z + Math.sin(a) * h.r,
                })
              );
              pts.push(`${p.u.toFixed(1)},${p.v.toFixed(1)}`);
              depthSum += p.depth;
            }
            renderedFaces.push({
              points: pts.join(' '),
              depth: depthSum / segs + 0.05,
              isSubtle: false,
              strokeWidth: 0.85,
            });
          }
        }
        if (slab.rectHoles) {
          for (const rh of slab.rectHoles) {
            const hx0 = rh.x - rh.w / 2;
            const hx1 = rh.x + rh.w / 2;
            const hz0 = rh.z - rh.d / 2;
            const hz1 = rh.z + rh.d / 2;
            const localPts: Array<[number, number]> = [
              [hx0, hz0],
              [hx1, hz0],
              [hx1, hz1],
              [hx0, hz1],
            ];
            const projPts = localPts.map(([lx, lz]) =>
              projectOrtho(transformPoint(slab.m, { x: lx, y: hy, z: lz }))
            );
            const avgD =
              projPts.reduce((acc, pt) => acc + pt.depth, 0) / Math.max(1, projPts.length);
            renderedFaces.push({
              points: projPts.map((pt) => `${pt.u.toFixed(1)},${pt.v.toFixed(1)}`).join(' '),
              depth: avgD + 0.05,
              isSubtle: false,
              strokeWidth: 0.85,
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
      const avgDepth =
        projPts.reduce((acc, p) => acc + p.depth, 0) / Math.max(1, projPts.length);
      handlePolylines.push({
        points: projPts.map((p) => `${p.u.toFixed(1)},${p.v.toFixed(1)}`).join(' '),
        depth: avgDepth,
      });
    }
  }

  renderedFaces.sort((a, b) => a.depth - b.depth);

  if (!Number.isFinite(minU)) {
    return { faces: [], handlePolylines: [], viewBox: fixedViewBox ?? '-100 -60 200 120' };
  }

  const spanU = Math.max(10, maxU - minU);
  const spanV = Math.max(10, maxV - minV);
  const padU = spanU * 0.14 + 6;
  const padV = spanV * 0.14 + 6;

  return {
    faces: renderedFaces,
    handlePolylines,
    viewBox:
      fixedViewBox ??
      `${(minU - padU).toFixed(1)} ${(minV - padV).toFixed(1)} ${(spanU + padU * 2).toFixed(1)} ${(spanV + padV * 2).toFixed(1)}`,
  };
}

interface TemplateLineArtProps {
  params: BoxParams;
  playing: boolean;
  label: string;
  restingProgress?: number;
}

/**
 * Interactive square orthographic line-art preview for home template cards.
 * Zero RAF overhead when resting; smoothly animates open <-> close folding on hover/focus.
 */
export function TemplateLineArt({
  params,
  playing,
  label,
  restingProgress = 82,
}: TemplateLineArtProps) {
  const [progress, setProgress] = useState(restingProgress);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Precompute union viewBox across key fold positions once per template so animation stays rock-steady
  const fixedViewBox = useMemo(() => {
    const samples = [18, 52, restingProgress, 96];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const s of samples) {
      const d = computeOrthoLineDrawing(params, s);
      const [x, y, w, h] = d.viewBox.split(' ').map(Number);
      if (Number.isFinite(x)) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x + w > maxX) maxX = x + w;
        if (y + h > maxY) maxY = y + h;
      }
    }
    if (!Number.isFinite(minX)) return '-100 -60 200 120';
    return `${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${(maxY - minY).toFixed(1)}`;
  }, [params, restingProgress]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setProgress(restingProgress);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setProgress(restingProgress);
      return;
    }

    // Start smoothly from the resting pose, sweep open to 12%, then gently fold closed to 98% in a calm loop
    const cycleMs = 2800;
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - startTimeRef.current) % cycleMs;
      const t = elapsed / cycleMs;
      // Smooth cosine wave: starts at 1 (resting/openish), dips to 0 (open flat), rises to closed
      const wave = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
      // Ease curve so the closed and open silhouettes pause gracefully for readability
      const eased = wave * wave * (3 - 2 * wave);
      const next = 14 + eased * 82;
      setProgress(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [playing, restingProgress]);

  const drawing = useMemo(
    () => computeOrthoLineDrawing(params, progress, fixedViewBox),
    [params, progress, fixedViewBox]
  );

  const strokeColor = playing ? '#493c2b' : '#352e24';
  const fillColor = playing ? '#fffdf8' : '#fdfbf7';

  return (
    <svg
      viewBox={drawing.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-full transition-opacity duration-200"
      role="img"
      aria-label={`Line drawing preview of ${label}`}
    >
      {drawing.faces.map((f, i) => (
        <polygon
          key={i}
          points={f.points}
          fill={fillColor}
          stroke={f.isSubtle ? '#8c7e68' : strokeColor}
          strokeWidth={playing ? f.strokeWidth * 1.12 : f.strokeWidth}
          strokeLinejoin="round"
          strokeDasharray={f.isSubtle ? '3 2' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {drawing.handlePolylines.map((hp, i) => (
        <polyline
          key={`h-${i}`}
          points={hp.points}
          fill="none"
          stroke={strokeColor}
          strokeWidth={playing ? 1.55 : 1.3}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function entityToSvgPath(e: CadEntity): string | null {
  if (e.kind === 'line') {
    return `M${e.x1.toFixed(1)},${e.y1.toFixed(1)}L${e.x2.toFixed(1)},${e.y2.toFixed(1)}`;
  }
  if (e.kind === 'arc') {
    const x1 = e.cx + Math.cos(e.startAngle) * e.r;
    const y1 = e.cy + Math.sin(e.startAngle) * e.r;
    const x2 = e.cx + Math.cos(e.endAngle) * e.r;
    const y2 = e.cy + Math.sin(e.endAngle) * e.r;
    let delta = e.endAngle - e.startAngle;
    while (delta < 0) delta += Math.PI * 2;
    while (delta >= Math.PI * 2) delta -= Math.PI * 2;
    const sweep = e.counterClockwise ? 0 : 1;
    const effDelta = e.counterClockwise ? (Math.PI * 2 - delta) % (Math.PI * 2) : delta;
    const largeArc = effDelta > Math.PI ? 1 : 0;
    return `M${x1.toFixed(1)},${y1.toFixed(1)}A${e.r.toFixed(1)},${e.r.toFixed(1)} 0 ${largeArc},${sweep} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  if (e.kind === 'circle') {
    const r = e.r;
    return `M${(e.cx - r).toFixed(1)},${e.cy.toFixed(1)}a${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(r * 2).toFixed(1)},0a${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(-r * 2).toFixed(1)},0`;
  }
  return null;
}

interface FlatDielineSilhouetteProps {
  params: BoxParams;
  className?: string;
}

/**
 * Lightweight flat CAD cut-and-crease silhouette generated from the real geometry engine,
 * designed for whisper-quiet drifting background layers on the welcome screen.
 */
export function FlatDielineSilhouette({ params, className = '' }: FlatDielineSilhouetteProps) {
  const { cutPath, creasePath, viewBox } = useMemo(() => {
    const dl = generateRigidBoxDieline(params);
    const cuts: string[] = [];
    const creases: string[] = [];

    for (const e of dl.entities) {
      if (e.layer === 'CUT') {
        const d = entityToSvgPath(e);
        if (d) cuts.push(d);
      } else if (e.layer === 'V_GROOVE' || e.layer === 'CREASE' || e.layer === 'FOLD') {
        const d = entityToSvgPath(e);
        if (d) creases.push(d);
      }
    }

    const pad = Math.max(dl.bounds.width, dl.bounds.height) * 0.08 + 8;
    const vb = `${(dl.bounds.minX - pad).toFixed(1)} ${(dl.bounds.minY - pad).toFixed(1)} ${(dl.bounds.width + pad * 2).toFixed(1)} ${(dl.bounds.height + pad * 2).toFixed(1)}`;
    return {
      cutPath: cuts.join(' '),
      creasePath: creases.join(' '),
      viewBox: vb,
    };
  }, [params]);

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      {cutPath && (
        <path
          d={cutPath}
          fill="none"
          className="stroke-[#5d4d38] dark:stroke-[#d4b07e]"
          strokeWidth="1.45"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {creasePath && (
        <path
          d={creasePath}
          fill="none"
          className="stroke-[#5d4d38] dark:stroke-[#d4b07e]"
          strokeWidth="1.05"
          strokeDasharray="4 3"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
