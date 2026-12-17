import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';

export type AxisViewDirection = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

export interface CameraOrientationGizmoHandle {
  syncQuaternion: (q: THREE.Quaternion) => void;
}

interface AxisDef {
  id: AxisViewDirection;
  vec: [number, number, number];
  label: string;
  shortLabel: string;
  positive: boolean;
  fill: string;
  stroke: string;
  textColor: string;
}

const AXES: AxisDef[] = [
  {
    id: '+x',
    vec: [1, 0, 0],
    label: '+X Right',
    shortLabel: 'X',
    positive: true,
    fill: '#ef4444',
    stroke: '#b91c1c',
    textColor: '#ffffff',
  },
  {
    id: '-x',
    vec: [-1, 0, 0],
    label: '-X Left',
    shortLabel: '-X',
    positive: false,
    fill: '#7f1d1d',
    stroke: '#ef4444',
    textColor: '#fecaca',
  },
  {
    id: '+y',
    vec: [0, 1, 0],
    label: '+Y Top',
    shortLabel: 'Y',
    positive: true,
    fill: '#22c55e',
    stroke: '#15803d',
    textColor: '#ffffff',
  },
  {
    id: '-y',
    vec: [0, -1, 0],
    label: '-Y Bottom',
    shortLabel: '-Y',
    positive: false,
    fill: '#14532d',
    stroke: '#22c55e',
    textColor: '#bbf7d0',
  },
  {
    id: '+z',
    vec: [0, 0, 1],
    label: '+Z Front',
    shortLabel: 'Z',
    positive: true,
    fill: '#3b82f6',
    stroke: '#1d4ed8',
    textColor: '#ffffff',
  },
  {
    id: '-z',
    vec: [0, 0, -1],
    label: '-Z Back',
    shortLabel: '-Z',
    positive: false,
    fill: '#1e3a8a',
    stroke: '#3b82f6',
    textColor: '#bfdbfe',
  },
];

const _invQ = new THREE.Quaternion();
const _v = new THREE.Vector3();

interface ProjectedHandle {
  axis: AxisDef;
  sx: number;
  sy: number;
  sz: number;
  radius: number;
}

interface CameraOrientationGizmoProps {
  onSelectAxis: (axis: AxisViewDirection) => void;
  size?: number;
  className?: string;
}

export const CameraOrientationGizmo = React.forwardRef<
  CameraOrientationGizmoHandle,
  CameraOrientationGizmoProps
>(function CameraOrientationGizmo({ onSelectAxis, size = 92, className = '' }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastQuatRef = useRef(new THREE.Quaternion());
  const projectedRef = useRef<ProjectedHandle[]>([]);
  const hoveredAxisRef = useRef<AxisViewDirection | null>(null);

  const draw = (camQuat: THREE.Quaternion) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = Math.round(size * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const armLen = size * 0.31;

    // Subtle dark-slate circular backing plate for effortless visual readability
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.stroke();

    _invQ.copy(camQuat).invert();

    const projected: ProjectedHandle[] = AXES.map((axis) => {
      _v.set(axis.vec[0], axis.vec[1], axis.vec[2]).applyQuaternion(_invQ);
      const depthScale = 0.85 + (_v.z + 1) * 0.12;
      const baseR = axis.positive ? 9.2 : 6.4;
      return {
        axis,
        sx: cx + _v.x * armLen,
        sy: cy - _v.y * armLen,
        sz: _v.z,
        radius: baseR * depthScale,
      };
    });

    // Draw back-to-front by view-space Z
    projected.sort((a, b) => a.sz - b.sz);
    projectedRef.current = projected;

    // Center pivot dot
    ctx.beginPath();
    ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();

    for (const item of projected) {
      const isHovered = hoveredAxisRef.current === item.axis.id;
      const alpha = item.sz < -0.15 ? 0.55 : item.sz < 0.15 ? 0.82 : 1;

      ctx.save();
      ctx.globalAlpha = isHovered ? 1 : alpha;

      // Stem line from center to handle
      if (item.axis.positive || isHovered) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(item.sx, item.sy);
        ctx.strokeStyle = item.axis.positive ? item.axis.fill : item.axis.stroke;
        ctx.lineWidth = item.axis.positive ? 2.4 : 1.3;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.setLineDash([2, 2]);
        ctx.moveTo(cx, cy);
        ctx.lineTo(item.sx, item.sy);
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Axis orb
      const r = isHovered ? item.radius + 1.5 : item.radius;
      ctx.beginPath();
      ctx.arc(item.sx, item.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = item.axis.fill;
      ctx.fill();
      ctx.lineWidth = isHovered ? 2 : 1.25;
      ctx.strokeStyle = isHovered ? '#ffffff' : item.axis.stroke;
      ctx.stroke();

      // Axis letter
      ctx.fillStyle = item.axis.textColor;
      ctx.font = item.axis.positive
        ? '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
        : '700 8px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.axis.shortLabel, item.sx, item.sy + 0.5);

      ctx.restore();
    }

    ctx.restore();
  };

  useImperativeHandle(
    ref,
    () => ({
      syncQuaternion: (q: THREE.Quaternion) => {
        lastQuatRef.current.copy(q);
        draw(q);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size]
  );

  useEffect(() => {
    draw(lastQuatRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  const hitTestAxis = (clientX: number, clientY: number): AxisDef | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    // Check front-most handles first
    const items = projectedRef.current;
    for (let i = items.length - 1; i >= 0; i--) {
      const h = items[i];
      if (Math.hypot(px - h.sx, py - h.sy) <= h.radius + 3.5) {
        return h.axis;
      }
    }
    return null;
  };

  return (
    <div
      className={`select-none ${className}`}
      style={{ width: size, height: size }}
      title="3D Camera Orientation Gizmo — Click X / Y / Z axis orb to snap view"
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block cursor-pointer"
        onPointerMove={(e) => {
          const hit = hitTestAxis(e.clientX, e.clientY);
          const nextId = hit ? hit.id : null;
          if (hoveredAxisRef.current !== nextId) {
            hoveredAxisRef.current = nextId;
            if (canvasRef.current) {
              canvasRef.current.title = hit
                ? `Snap Camera to ${hit.label}`
                : '3D Camera Orientation Gizmo — Click X / Y / Z axis orb to snap view';
            }
            draw(lastQuatRef.current);
          }
        }}
        onPointerLeave={() => {
          if (hoveredAxisRef.current !== null) {
            hoveredAxisRef.current = null;
            draw(lastQuatRef.current);
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          const hit = hitTestAxis(e.clientX, e.clientY);
          if (hit) {
            onSelectAxis(hit.id);
          }
        }}
      />
    </div>
  );
});
