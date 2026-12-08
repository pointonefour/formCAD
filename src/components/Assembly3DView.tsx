import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Box,
  Layers,
  Eye,
  Download,
} from 'lucide-react';
import { BoxParams } from '../types/dieline';
import { formatDim } from '../engine/presets';
import {
  buildBox3DScene,
  matMul,
  matRotX,
  matRotY,
  transformPoint,
  Vec3,
} from '../engine/box3dGeometry';

interface Assembly3DViewProps {
  params: BoxParams;
  simProgress: number;
  onChangeSimProgress: React.Dispatch<React.SetStateAction<number>>;
  onExport3D: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clampByte(r * factor)}, ${clampByte(g * factor)}, ${clampByte(b * factor)})`;
}

function shadeHexFloat(hex: string, factor: number): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [
    Math.max(0, Math.min(1, (r * factor) / 255)),
    Math.max(0, Math.min(1, (g * factor) / 255)),
    Math.max(0, Math.min(1, (b * factor) / 255)),
  ];
}

const FACE_ORDER: Array<{ idx: [number, number, number, number]; isEdge: boolean }> = [
  { idx: [0, 1, 2, 3], isEdge: false }, // Bottom (-Y)
  { idx: [4, 7, 6, 5], isEdge: false }, // Top (+Y)
  { idx: [0, 4, 5, 1], isEdge: true },  // Back (-Z)
  { idx: [3, 2, 6, 7], isEdge: true },  // Front (+Z)
  { idx: [0, 3, 7, 4], isEdge: true },  // Left (-X)
  { idx: [1, 5, 6, 2], isEdge: true },  // Right (+X)
];

const SLAB_EDGE_PAIRS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const GL_VERT_SRC = `
  attribute vec3 a_pos;
  attribute vec4 a_color;
  uniform mat4 u_proj;
  varying vec4 v_color;
  void main() {
    gl_Position = u_proj * vec4(a_pos, 1.0);
    v_color = a_color;
  }
`;

const GL_FRAG_SRC = `
  precision mediump float;
  varying vec4 v_color;
  void main() {
    gl_FragColor = v_color;
  }
`;

interface GlResources {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  triBuffer: WebGLBuffer;
  lineBuffer: WebGLBuffer;
  posLoc: number;
  colorLoc: number;
  projLoc: WebGLUniformLocation | null;
}

function initWebGl(canvas: HTMLCanvasElement): GlResources | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  const compileShader = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compileShader(gl.VERTEX_SHADER, GL_VERT_SRC);
  const fs = compileShader(gl.FRAGMENT_SHADER, GL_FRAG_SRC);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const triBuffer = gl.createBuffer();
  const lineBuffer = gl.createBuffer();
  if (!triBuffer || !lineBuffer) return null;

  return {
    gl,
    program,
    triBuffer,
    lineBuffer,
    posLoc: gl.getAttribLocation(program, 'a_pos'),
    colorLoc: gl.getAttribLocation(program, 'a_color'),
    projLoc: gl.getUniformLocation(program, 'u_proj'),
  };
}

export function Assembly3DView({
  params,
  simProgress,
  onChangeSimProgress,
  onExport3D,
}: Assembly3DViewProps) {
  const [yaw, setYaw] = useState(38);
  const [pitch, setPitch] = useState(28);
  const [zoom, setZoom] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [showFlapsHighlight, setShowFlapsHighlight] = useState(true);
  const [viewportSize, setViewportSize] = useState({ width: 960, height: 600 });
  const [webglReady, setWebglReady] = useState(true);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glResRef = useRef<GlResources | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const res = initWebGl(canvas);
    if (!res) {
      setWebglReady(false);
      return;
    }
    glResRef.current = res;
    return () => {
      const { gl, program, triBuffer, lineBuffer } = res;
      gl.deleteBuffer(triBuffer);
      gl.deleteBuffer(lineBuffer);
      gl.deleteProgram(program);
      glResRef.current = null;
    };
  }, []);

  // Smooth folding animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      onChangeSimProgress((prev) => {
        const next = prev + dt * 22; // ~4.5 seconds full flat-to-assembled cycle
        if (next >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, onChangeSimProgress]);

  const T = params.boardThickness;
  const clear = params.fitClearance;
  const isVGroove = params.creaseMethod === 'v-groove';

  const { slabs, hinges, sceneScaleRef, wallFoldRad, flapFoldRad } = useMemo(
    () => buildBox3DScene(params, simProgress, showFlapsHighlight),
    [params, simProgress, showFlapsHighlight]
  );

  // Camera, WebGL geometry buffers, and SVG hinge/fallback data
  const { renderedFaces, renderedHinges, glGeometry } = useMemo(() => {
    const camYaw = (yaw * Math.PI) / 180;
    const camPitch = (pitch * Math.PI) / 180;
    const viewMat = matMul(matRotX(camPitch), matRotY(camYaw));
    const vw = viewportSize.width;
    const vh = viewportSize.height;
    const scale = ((Math.min(vw, vh) * 0.6) / sceneScaleRef) * zoom;
    const camDist = sceneScaleRef * 4.2;

    // Light direction in camera space (normalized)
    const lRawLen = Math.hypot(0.42, 0.72, 0.55);
    const lx = 0.42 / lRawLen;
    const ly = 0.72 / lRawLen;
    const lz = 0.55 / lRawLen;

    const faces: Array<{
      points: string;
      depth: number;
      fill: string;
      stroke: string;
    }> = [];

    // 7 floats per vertex: x, y, z, r, g, b, a
    const triVerts = new Float32Array(slabs.length * 36 * 7);
    const lineVerts = new Float32Array(slabs.length * 24 * 7);
    let triOffset = 0;
    let lineOffset = 0;

    const pushVert = (arr: Float32Array, off: number, p: Vec3, r: number, g: number, b: number, a: number) => {
      arr[off] = p.x;
      arr[off + 1] = p.y;
      arr[off + 2] = p.z;
      arr[off + 3] = r;
      arr[off + 4] = g;
      arr[off + 5] = b;
      arr[off + 6] = a;
      return off + 7;
    };

    for (const slab of slabs) {
      const mv = matMul(viewMat, slab.m);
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

      const camVerts = localCorners.map((v) => transformPoint(mv, v));
      const [er, eg, eb] = shadeHexFloat(slab.edgeColor, 1);

      for (const [ia, ib] of SLAB_EDGE_PAIRS) {
        lineOffset = pushVert(lineVerts, lineOffset, camVerts[ia], er, eg, eb, 1);
        lineOffset = pushVert(lineVerts, lineOffset, camVerts[ib], er, eg, eb, 1);
      }

      for (const f of FACE_ORDER) {
        const p0 = camVerts[f.idx[0]];
        const p1 = camVerts[f.idx[1]];
        const p2 = camVerts[f.idx[2]];
        const p3 = camVerts[f.idx[3]];

        // Outward face normal in camera space
        const ux = p1.x - p0.x;
        const uy = p1.y - p0.y;
        const uz = p1.z - p0.z;
        const vx = p2.x - p0.x;
        const vy = p2.y - p0.y;
        const vz = p2.z - p0.z;

        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;

        const nLen = Math.hypot(nx, ny, nz) || 1;
        const ndotl = Math.max(0, (nx * lx + ny * ly + nz * lz) / nLen);
        const shade = (f.isEdge ? 0.72 : 0.8) + ndotl * 0.24;
        const [fr, fg, fb] = shadeHexFloat(slab.color, shade);

        // Emit 2 CCW triangles for WebGL Z-buffered rendering
        triOffset = pushVert(triVerts, triOffset, p0, fr, fg, fb, 1);
        triOffset = pushVert(triVerts, triOffset, p1, fr, fg, fb, 1);
        triOffset = pushVert(triVerts, triOffset, p2, fr, fg, fb, 1);

        triOffset = pushVert(triVerts, triOffset, p0, fr, fg, fb, 1);
        triOffset = pushVert(triVerts, triOffset, p2, fr, fg, fb, 1);
        triOffset = pushVert(triVerts, triOffset, p3, fr, fg, fb, 1);

        if (!webglReady) {
          // Perspective backface cull relative to camera position (0, 0, camDist)
          const fcx = (p0.x + p2.x) * 0.5;
          const fcy = (p0.y + p2.y) * 0.5;
          const fcz = (p0.z + p2.z) * 0.5;
          const viewDot = nx * -fcx + ny * -fcy + nz * (camDist - fcz);
          if (!wireframe && viewDot <= 0) continue;

          const proj = [p0, p1, p2, p3].map((p) => {
            const persp = camDist / Math.max(camDist * 0.15, camDist - p.z);
            return {
              sx: vw * 0.5 + p.x * scale * persp,
              sy: vh * 0.5 - p.y * scale * persp,
              z: p.z,
            };
          });

          const avgZ = (proj[0].z + proj[1].z + proj[2].z + proj[3].z) / 4;
          const maxZ = Math.max(proj[0].z, proj[1].z, proj[2].z, proj[3].z);

          faces.push({
            points: proj.map((pt) => `${pt.sx.toFixed(1)},${pt.sy.toFixed(1)}`).join(' '),
            depth: avgZ * 0.75 + maxZ * 0.25,
            fill: wireframe ? 'none' : shadeHex(slab.color, shade),
            stroke: slab.edgeColor,
          });
        }
      }
    }

    if (!webglReady) {
      faces.sort((a, b) => a.depth - b.depth);
    }

    const hingeLines = hinges.map((h) => {
      const mv = matMul(viewMat, h.m);
      const pa = transformPoint(mv, h.a);
      const pb = transformPoint(mv, h.b);
      const pA = camDist / Math.max(camDist * 0.15, camDist - pa.z);
      const pB = camDist / Math.max(camDist * 0.15, camDist - pb.z);
      return {
        x1: vw * 0.5 + pa.x * scale * pA,
        y1: vh * 0.5 - pa.y * scale * pA,
        x2: vw * 0.5 + pb.x * scale * pB,
        y2: vh * 0.5 - pb.y * scale * pB,
        color: h.color,
      };
    });

    return {
      renderedFaces: faces,
      renderedHinges: hingeLines,
      glGeometry: { triVerts, lineVerts, scale, camDist },
    };
  }, [slabs, hinges, yaw, pitch, zoom, sceneScaleRef, wireframe, viewportSize, webglReady]);

  // Draw hardware Z-buffered WebGL scene whenever camera or geometry updates
  useEffect(() => {
    const res = glResRef.current;
    const canvas = canvasRef.current;
    if (!res || !canvas || !webglReady) return;

    const { gl, program, triBuffer, lineBuffer, posLoc, colorLoc, projLoc } = res;
    const { width: vw, height: vh } = viewportSize;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(vw * dpr));
    const targetH = Math.max(1, Math.round(vh * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    gl.viewport(0, 0, targetW, targetH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const { triVerts, lineVerts, scale, camDist } = glGeometry;
    const sx = (scale * camDist) / (vw * 0.5);
    const sy = (scale * camDist) / (vh * 0.5);
    const near = Math.max(10, camDist * 0.1);
    const far = camDist * 3.5;
    const A = (far + near) / (far - near);
    const B = (-2 * near * far) / (far - near);

    // Column-major perspective matrix matching SVG screen coordinates
    const projMat = new Float32Array([
      sx, 0, 0, 0,
      0, sy, 0, 0,
      0, 0, -A, -1,
      0, 0, A * camDist + B, camDist,
    ]);

    gl.useProgram(program);
    gl.uniformMatrix4fv(projLoc, false, projMat);

    const stride = 7 * 4;

    if (!wireframe) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.frontFace(gl.CCW);
      gl.cullFace(gl.BACK);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2.0);

      gl.bindBuffer(gl.ARRAY_BUFFER, triBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, triVerts, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(colorLoc);
      gl.vertexAttribPointer(colorLoc, 4, gl.FLOAT, false, stride, 3 * 4);
      gl.drawArrays(gl.TRIANGLES, 0, triVerts.length / 7);

      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.CULL_FACE);
    } else {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
    }

    // Crisp CAD edge outlines (occluded by Z-buffer in Solid Board mode, transparent in Wireframe mode)
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, lineVerts, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(colorLoc);
    gl.vertexAttribPointer(colorLoc, 4, gl.FLOAT, false, stride, 3 * 4);
    gl.drawArrays(gl.LINES, 0, lineVerts.length / 7);
  }, [glGeometry, viewportSize, wireframe, webglReady]);

  const handleMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setYaw(dragRef.current.yaw + dx * 0.5);
    setPitch(Math.max(-85, Math.min(85, dragRef.current.pitch + dy * 0.45)));
  };

  const handleMouseUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.45, Math.min(2.8, z * (e.deltaY > 0 ? 0.92 : 1.09))));
  };

  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (simProgress >= 99) onChangeSimProgress(0);
      setIsPlaying(true);
    }
  };

  const phaseLabel =
    simProgress < 48
      ? 'Phase 1 · Folding Box Walls'
      : simProgress < 72
        ? 'Phase 2 · Tucking Corner Glue Flaps'
        : simProgress < 100
          ? 'Phase 3 · Component Assembly'
          : 'Assembled Rigid Box';

  return (
    <div className="flex-1 flex flex-col bg-slate-50 h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Top Toolbar */}
      <div className="h-11 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-semibold text-slate-900">
            3D Folding &amp; Assembly Simulation
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-xs font-mono text-blue-700 font-medium tabular-nums">
            {phaseLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Camera Views */}
          <div className="hidden xl:flex items-center gap-1 p-0.5 bg-slate-100 rounded border border-slate-200">
            {[
              { label: 'Iso', y: 38, p: 28 },
              { label: 'Top', y: 0, p: 82 },
              { label: 'Front', y: 0, p: 12 },
              { label: 'Corner', y: 45, p: 36 },
            ].map((cam) => (
              <button
                key={cam.label}
                type="button"
                onClick={() => {
                  setYaw(cam.y);
                  setPitch(cam.p);
                  setZoom(cam.label === 'Corner' ? 1.45 : 1);
                }}
                className="px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-white rounded-sm transition-colors cursor-pointer"
              >
                {cam.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowFlapsHighlight((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors whitespace-nowrap ${
              showFlapsHighlight
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Glue Flaps</span>
          </button>

          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors whitespace-nowrap ${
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
              setYaw(38);
              setPitch(28);
              setZoom(1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Camera</span>
          </button>

          <button
            type="button"
            onClick={onExport3D}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export 3D (.GLB / .OBJ)</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div
        ref={viewportRef}
        className="flex-1 relative select-none cursor-grab active:cursor-grabbing bg-slate-100 overflow-hidden"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #E2E8F0 1px, transparent 1px), linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        {webglReady && (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full block pointer-events-none"
          />
        )}

        <svg
          viewBox={`0 0 ${viewportSize.width} ${viewportSize.height}`}
          className="absolute inset-0 w-full h-full block pointer-events-none"
        >
          {!webglReady &&
            renderedFaces.map((f, i) => (
              <polygon
                key={i}
                points={f.points}
                fill={f.fill}
                fillOpacity={wireframe ? 0 : 0.96}
                stroke={f.stroke}
                strokeWidth={wireframe ? 0.95 : 0.85}
                strokeLinejoin="round"
              />
            ))}

          {/* Score / V-Groove Hinge Axes on flat/partially-folded sheets */}
          {simProgress < 96 &&
            renderedHinges.map((h, i) => (
              <line
                key={`hinge-${i}`}
                x1={h.x1}
                y1={h.y1}
                x2={h.x2}
                y2={h.y2}
                stroke={h.color}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            ))}
        </svg>

        {/* Top-left Live Kinematic Telemetry Card */}
        <div className="absolute top-3 left-3 bg-white/95 border border-slate-200 rounded-md px-3.5 py-2.5 text-xs shadow-xs pointer-events-none">
          <div className="font-semibold text-slate-900 mb-1.5 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span>Cut-Sheet Fold Kinematics</span>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-1 font-mono text-[11px] tabular-nums">
            <span className="text-slate-500">Board Caliper T:</span>
            <span className="text-slate-900 font-medium text-right">
              {formatDim(T, params.unit, 2)} {params.unit}
            </span>
            <span className="text-slate-500">Score Method:</span>
            <span className="text-slate-900 font-medium text-right">
              {isVGroove ? `${params.vGrooveAngle}° V-Groove` : `2× Crease (K=${params.kFactor})`}
            </span>
            <span className="text-slate-500">Wall Fold Angle:</span>
            <span className="text-blue-700 font-semibold text-right">
              {((wallFoldRad * 180) / Math.PI).toFixed(1)}°
            </span>
            <span className="text-slate-500">Glue Flap Angle:</span>
            <span className="text-amber-700 font-semibold text-right">
              {((flapFoldRad * 180) / Math.PI).toFixed(1)}°
            </span>
            <span className="text-slate-500">Fit Clearance:</span>
            <span className="text-slate-900 font-medium text-right">
              {formatDim(clear, params.unit, 2)} {params.unit}
            </span>
          </div>
        </div>

        {/* Orbit Hint */}
        <div className="absolute bottom-3 left-3 bg-white/90 border border-slate-200 rounded px-2.5 py-1 text-[11px] text-slate-600 font-mono tabular-nums pointer-events-none">
          Drag to orbit · Scroll to zoom ({Math.round(zoom * 100)}%)
        </div>
      </div>

      {/* Bottom Folding Sequence Control Bar */}
      <div className="bg-white border-t border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors cursor-pointer shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : simProgress >= 99 ? 'Replay Fold' : 'Simulate Fold'}</span>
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
            className="flex-1 accent-blue-600 cursor-pointer"
          />

          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums w-11 text-right">
            {Math.round(simProgress)}%
          </span>
        </div>

        {/* Phase Jump Presets */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded border border-slate-200 shrink-0">
          {[
            { label: '0% Flat Sheet', val: 0 },
            { label: '48% Walls 90°', val: 48 },
            { label: '72% Flaps Tucked', val: 72 },
            { label: '100% Assembled', val: 100 },
          ].map((step) => {
            const active = Math.abs(simProgress - step.val) < 3;
            return (
              <button
                key={step.val}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  onChangeSimProgress(step.val);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
