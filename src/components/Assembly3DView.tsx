import React, { useMemo, useRef, useState } from 'react';
import { RotateCcw, Box } from 'lucide-react';
import { BoxParams } from '../types/dieline';
import { formatDim } from '../engine/presets';

interface Assembly3DViewProps {
  params: BoxParams;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface BoxPrism {
  cx: number;
  cy: number;
  cz: number;
  sx: number;
  sy: number;
  sz: number;
  fill: string;
  stroke: string;
  label?: string;
}

function rotatePoint(p: Vec3, yawDeg: number, pitchDeg: number): Vec3 {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;

  // Rotate around Y (yaw)
  const x1 = p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
  const z1 = p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  const y1 = p.y;

  // Rotate around X (pitch)
  const y2 = y1 * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = y1 * Math.sin(pitch) + z1 * Math.cos(pitch);

  return { x: x1, y: y2, z: z2 };
}

function buildHollowTrayPrisms(
  cx: number,
  cy: number,
  cz: number,
  outerL: number,
  outerW: number,
  outerH: number,
  T: number,
  fill: string,
  stroke: string,
  openTop = true
): BoxPrism[] {
  const prisms: BoxPrism[] = [];
  // Floor (or Top) slab
  prisms.push({
    cx,
    cy: openTop ? cy - outerH / 2 + T / 2 : cy + outerH / 2 - T / 2,
    cz,
    sx: outerL,
    sy: T,
    sz: outerW,
    fill,
    stroke,
  });

  const wallH = outerH - T;
  const wallY = openTop ? cy + T / 2 : cy - T / 2;

  // Front & Back walls (along X)
  prisms.push({
    cx,
    cy: wallY,
    cz: cz + outerW / 2 - T / 2,
    sx: outerL,
    sy: wallH,
    sz: T,
    fill,
    stroke,
  });
  prisms.push({
    cx,
    cy: wallY,
    cz: cz - outerW / 2 + T / 2,
    sx: outerL,
    sy: wallH,
    sz: T,
    fill,
    stroke,
  });

  // Left & Right walls (along Z, tucked between front/back)
  prisms.push({
    cx: cx - outerL / 2 + T / 2,
    cy: wallY,
    cz,
    sx: T,
    sy: wallH,
    sz: Math.max(2, outerW - 2 * T),
    fill,
    stroke,
  });
  prisms.push({
    cx: cx + outerL / 2 - T / 2,
    cy: wallY,
    cz,
    sx: T,
    sy: wallH,
    sz: Math.max(2, outerW - 2 * T),
    fill,
    stroke,
  });

  return prisms;
}

export function Assembly3DView({ params }: Assembly3DViewProps) {
  const [yaw, setYaw] = useState(36);
  const [pitch, setPitch] = useState(28);
  const [openAmount, setOpenAmount] = useState(55); // 0 = closed, 100 = open/exploded
  const [wireframe, setWireframe] = useState(false);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const T = params.boardThickness;
  const wT = params.wrapThickness;
  const clear = params.fitClearance;

  const prisms = useMemo(() => {
    const list: BoxPrism[] = [];
    const tOpen = openAmount / 100;

    if (params.style === 'telescoping') {
      const baseOuterL = params.length + 2 * T;
      const baseOuterW = params.width + 2 * T;
      const baseOuterH = params.height + T;

      const lidInnerOffset = T + wT + clear;
      const lidOuterL = params.length + 2 * lidInnerOffset + 2 * T;
      const lidOuterW = params.width + 2 * lidInnerOffset + 2 * T;
      const lidOuterH = params.lidHeight + T;

      list.push(
        ...buildHollowTrayPrisms(0, 0, 0, baseOuterL, baseOuterW, baseOuterH, T, '#E2E8F0', '#334155', true)
      );

      const lift = tOpen * (baseOuterH * 0.85 + 28);
      const lidBaseY = baseOuterH / 2 - lidOuterH / 2 + lift;
      list.push(
        ...buildHollowTrayPrisms(0, lidBaseY, 0, lidOuterL, lidOuterW, lidOuterH, T, '#DBEAFE', '#1D4ED8', false)
      );
    } else if (params.style === 'shoulder') {
      const neckWrapClear = wT + clear * 0.5;
      const baseInnerL = params.length + 2 * T + 2 * neckWrapClear;
      const baseInnerW = params.width + 2 * T + 2 * neckWrapClear;
      const outerL = baseInnerL + 2 * T;
      const outerW = baseInnerW + 2 * T;

      const baseOuterH = params.height + T;
      const lidOuterH = params.lidHeight + T;
      const neckOuterL = params.length + 2 * T;
      const neckOuterW = params.width + 2 * T;
      const neckOuterH = params.height + params.shoulderReveal + params.lidHeight - 2;

      // Base tray
      list.push(
        ...buildHollowTrayPrisms(0, 0, 0, outerL, outerW, baseOuterH, T, '#E2E8F0', '#334155', true)
      );
      // Inner Neck
      const neckY = -baseOuterH / 2 + T + neckOuterH / 2;
      list.push(
        ...buildHollowTrayPrisms(0, neckY, 0, neckOuterL, neckOuterW, neckOuterH, T, '#FEF3C7', '#B45309', true)
      );
      // Flush Shoulder Lid
      const closedLidY = baseOuterH / 2 + params.shoulderReveal + lidOuterH / 2;
      const lift = tOpen * (params.lidHeight + 40);
      list.push(
        ...buildHollowTrayPrisms(0, closedLidY + lift, 0, outerL, outerW, lidOuterH, T, '#DBEAFE', '#1D4ED8', false)
      );
    } else if (params.style === 'magnetic') {
      const trayOuterL = params.length + 2 * T;
      const trayOuterW = params.width + 2 * T;
      const trayOuterH = params.height + T;
      const lip = Math.max(2.5, T * 1.25);
      const coverL = trayOuterL + 2 * lip;
      const coverW = trayOuterW + lip;

      // Back Cover
      list.push({
        cx: 0,
        cy: -trayOuterH / 2 - T / 2,
        cz: lip / 2,
        sx: coverL,
        sy: T,
        sz: coverW,
        fill: '#CBD5E1',
        stroke: '#334155',
      });

      // Inner Tray
      list.push(
        ...buildHollowTrayPrisms(0, 0, 0, trayOuterL, trayOuterW, trayOuterH, T, '#E2E8F0', '#334155', true)
      );

      // Spine
      list.push({
        cx: 0,
        cy: 0,
        cz: -trayOuterW / 2 - T / 2,
        sx: coverL,
        sy: trayOuterH + T,
        sz: T,
        fill: '#94A3B8',
        stroke: '#1E293B',
      });

      // Hinged Front Cover rotating open around spine
      const angle = (tOpen * 115 * Math.PI) / 180;
      const hingeY = trayOuterH / 2 + T / 2;
      const hingeZ = -trayOuterW / 2;
      const midDist = coverW / 2;
      const frontY = hingeY + Math.sin(angle) * midDist;
      const frontZ = hingeZ + Math.cos(angle) * midDist;

      list.push({
        cx: 0,
        cy: frontY,
        cz: frontZ,
        sx: coverL,
        sy: T,
        sz: coverW * Math.max(0.25, Math.abs(Math.cos(angle))),
        fill: '#DBEAFE',
        stroke: '#1D4ED8',
      });
    } else {
      // Drawer & Sleeve
      const trayOuterL = params.length + 2 * T;
      const trayOuterW = params.width + 2 * T;
      const trayOuterH = params.height + T;
      const sleeveInnerL = trayOuterL + 2 * wT + 2 * clear;
      const sleeveInnerH = trayOuterH + 2 * wT + 2 * clear;
      const sleeveOuterL = sleeveInnerL + 2 * T;
      const sleeveOuterH = sleeveInnerH + 2 * T;
      const sleeveW = trayOuterW + 2 * wT + 1;

      const slideZ = tOpen * (trayOuterW * 0.85);

      // Drawer tray sliding out along +Z
      list.push(
        ...buildHollowTrayPrisms(0, 0, slideZ, trayOuterL, trayOuterW, trayOuterH, T, '#E2E8F0', '#334155', true)
      );

      // Outer 4-wall rigid sleeve
      list.push({ cx: 0, cy: sleeveOuterH / 2 - T / 2, cz: 0, sx: sleeveOuterL, sy: T, sz: sleeveW, fill: '#DBEAFE', stroke: '#1D4ED8' });
      list.push({ cx: 0, cy: -sleeveOuterH / 2 + T / 2, cz: 0, sx: sleeveOuterL, sy: T, sz: sleeveW, fill: '#DBEAFE', stroke: '#1D4ED8' });
      list.push({ cx: -sleeveOuterL / 2 + T / 2, cy: 0, cz: 0, sx: T, sy: sleeveInnerH, sz: sleeveW, fill: '#BFDBFE', stroke: '#1D4ED8' });
      list.push({ cx: sleeveOuterL / 2 - T / 2, cy: 0, cz: 0, sx: T, sy: sleeveInnerH, sz: sleeveW, fill: '#BFDBFE', stroke: '#1D4ED8' });
    }

    return list;
  }, [params, T, wT, clear, openAmount]);

  // Project all faces of all prisms with painter's algorithm sorting
  const renderedFaces = useMemo(() => {
    const maxDim = Math.max(params.length, params.width, params.height, 120);
    const scale = 290 / maxDim;
    const camDist = 900;

    const faces: Array<{
      points: string;
      depth: number;
      fill: string;
      stroke: string;
    }> = [];

    const faceIndices = [
      [0, 1, 2, 3], // bottom (-Y)
      [4, 5, 6, 7], // top (+Y)
      [0, 1, 5, 4], // back (-Z)
      [2, 3, 7, 6], // front (+Z)
      [0, 3, 7, 4], // left (-X)
      [1, 2, 6, 5], // right (+X)
    ];

    const shadeFactor = [0.85, 1.0, 0.9, 0.96, 0.88, 0.93];

    for (const box of prisms) {
      const hx = box.sx / 2;
      const hy = box.sy / 2;
      const hz = box.sz / 2;
      const corners: Vec3[] = [
        { x: box.cx - hx, y: box.cy - hy, z: box.cz - hz },
        { x: box.cx + hx, y: box.cy - hy, z: box.cz - hz },
        { x: box.cx + hx, y: box.cy - hy, z: box.cz + hz },
        { x: box.cx - hx, y: box.cy - hy, z: box.cz + hz },
        { x: box.cx - hx, y: box.cy + hy, z: box.cz - hz },
        { x: box.cx + hx, y: box.cy + hy, z: box.cz - hz },
        { x: box.cx + hx, y: box.cy + hy, z: box.cz + hz },
        { x: box.cx - hx, y: box.cy + hy, z: box.cz + hz },
      ].map((c) => rotatePoint(c, yaw, pitch));

      const projected = corners.map((c) => {
        const f = camDist / (camDist - c.z);
        return {
          px: 450 + c.x * scale * f,
          py: 290 - c.y * scale * f,
          z: c.z,
        };
      });

      faceIndices.forEach((idxs, fi) => {
        const pts = idxs.map((i) => projected[i]);
        const avgZ = pts.reduce((a, p) => a + p.z, 0) / 4;
        faces.push({
          points: pts.map((p) => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' '),
          depth: avgZ + fi * 0.001,
          fill: wireframe ? 'none' : box.fill,
          stroke: box.stroke,
        });
        void shadeFactor;
      });
    }

    faces.sort((a, b) => a.depth - b.depth);
    return faces;
  }, [prisms, yaw, pitch, params.length, params.width, params.height, wireframe]);

  const handleMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setYaw(dragRef.current.yaw + dx * 0.5);
    setPitch(Math.max(-80, Math.min(80, dragRef.current.pitch + dy * 0.45)));
  };

  const handleMouseUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Toolbar */}
      <div className="h-11 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-900">
            3D Structural Assembly
          </span>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            T = {formatDim(T, params.unit, 2)} {params.unit} · Clearance = {formatDim(clear, params.unit, 2)} {params.unit}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2.5 text-xs text-slate-700">
            <span className="whitespace-nowrap font-medium">Open / Explode</span>
            <input
              type="range"
              min={0}
              max={100}
              value={openAmount}
              onChange={(e) => setOpenAmount(Number(e.target.value))}
              className="w-28 accent-blue-600 cursor-pointer"
            />
            <span className="font-mono text-xs tabular-nums w-9 text-right">{openAmount}%</span>
          </label>

          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors ${
              wireframe
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{wireframe ? 'Wireframe' : 'Solid Board'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setYaw(36);
              setPitch(28);
              setOpenAmount(55);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D SVG Canvas */}
      <div
        className="flex-1 relative select-none cursor-grab active:cursor-grabbing bg-slate-100"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg viewBox="0 0 900 580" className="w-full h-full block">
          <defs>
            <pattern id="iso-grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="900" height="580" fill="url(#iso-grid)" />
          {renderedFaces.map((f, i) => (
            <polygon
              key={i}
              points={f.points}
              fill={f.fill}
              fillOpacity={wireframe ? 0 : 0.88}
              stroke={f.stroke}
              strokeWidth={1.1}
              strokeLinejoin="round"
            />
          ))}
        </svg>

        <div className="absolute bottom-4 left-4 bg-white/95 border border-slate-200 rounded px-3 py-2 text-xs text-slate-600 font-mono tabular-nums">
          Orbit: Drag anywhere · Yaw {Math.round(yaw)}° · Pitch {Math.round(pitch)}°
        </div>
      </div>
    </div>
  );
}
