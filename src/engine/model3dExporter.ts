import {
  BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  Matrix4,
  Path,
  Quaternion,
  Shape,
  ShapeGeometry,
  ShapeUtils,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import {
  BoxParams,
  CompartmentMeshState,
  CompartmentMode,
  DrawerCompartmentConfig,
  FoamDesignState,
  PaperCompartmentBody,
  WrapDesignMap,
  WrapSurfaceDesign,
  WrapTargetId,
} from '../types/dieline';
import {
  buildBox3DScene,
  CordHandleSpec,
  easeInOut,
  Mat4,
  SlabSpec,
  transformNormal,
  transformPoint,
  UvQuad,
  Vec3,
} from './box3dGeometry';
import {
  getCavityInteriorBounds,
  getFaceCutoutsInLocal2D,
  getSmallestEnclosingLoopIndex2D,
} from './compartmentMeshEngine';
import {
  buildSolidifiedFaceGeometry,
  computeSheetSolidifyOffsets,
} from './compartmentSolidify';
import { buildFoamBooleanTiers } from './foamBooleanEngine';
import {
  getAvailableWrapTargets,
  getWrapTemplateLayout,
  renderWrapPrintMaskToCanvas,
  renderWrapTextureToCanvas,
} from './wrapUvEngine';

type WrapPaperFinish = WrapSurfaceDesign['paperFinish'];

export type Model3DScale = 'meters' | 'millimeters' | 'custom';
export type GlbAnimationMode = 'none' | 'unfold-fold' | 'fold' | 'unfold';

export function resolveModel3DUnitScale(
  scaleMode: Model3DScale = 'millimeters',
  customScaleFactor = 1.0
): number {
  if (scaleMode === 'meters') return 0.001;
  if (scaleMode === 'custom') {
    const safe = Number.isFinite(customScaleFactor) ? customScaleFactor : 1.0;
    return Math.max(0.0001, Math.min(1000, safe));
  }
  return 1.0;
}

export function formatModel3DScaleSummary(
  scaleMode: Model3DScale = 'millimeters',
  customScaleFactor = 1.0
): { shortLabel: string; ratioLabel: string; detailLabel: string; isOneToOne: boolean } {
  const factor = resolveModel3DUnitScale(scaleMode, customScaleFactor);
  if (scaleMode === 'millimeters' || Math.abs(factor - 1) < 1e-6) {
    return {
      shortLabel: '1:1 (mm)',
      ratioLabel: '1:1',
      detailLabel: '1:1 · Full size (1 unit = 1 mm)',
      isOneToOne: true,
    };
  }
  if (scaleMode === 'meters' || Math.abs(factor - 0.001) < 1e-7) {
    return {
      shortLabel: '1:1000 (m)',
      ratioLabel: '1:1000 (smaller)',
      detailLabel: '1:1000 smaller · 1 unit = 1 m (0.001×)',
      isOneToOne: false,
    };
  }
  const mmPerUnit = 1 / factor;
  const ratioLabel =
    factor < 1
      ? `1:${Number((1 / factor).toFixed(factor < 0.01 ? 0 : 2))} (smaller)`
      : `${Number(factor.toFixed(2))}:1 (larger)`;
  return {
    shortLabel: `Custom (${Number(factor.toFixed(4))}×)`,
    ratioLabel,
    detailLabel: `Custom ${ratioLabel} · 1 unit = ${Number(mmPerUnit.toFixed(mmPerUnit < 1 ? 3 : 2))} mm`,
    isOneToOne: false,
  };
}

export interface GlbSurfaceSettings {
  paperSheen: number;
  printGloss: number;
  printRoughness: number;
  printRelief: number;
  wrapResolution?: number;
}

export interface BakedWrapTextures {
  targetId: WrapTargetId;
  paperFinish: WrapPaperFinish;
  paperColor: string;
  hasPrintElements: boolean;
  baseColorPng: Uint8Array;
  metallicRoughnessPng: Uint8Array;
  normalPng: Uint8Array;
  clearcoatPng?: Uint8Array;
  width: number;
  height: number;
}

export interface BakedBoardTextures {
  roughnessPng: Uint8Array;
  normalPng: Uint8Array;
}

export interface InsertExportData {
  compartmentMode: CompartmentMode;
  paperBodies?: PaperCompartmentBody[];
  paperMesh?: CompartmentMeshState;
  foamState?: FoamDesignState;
  drawerCompartments?: DrawerCompartmentConfig[];
}

export interface ExportGlbOptions {
  simProgress?: number;
  scaleMode?: Model3DScale;
  customScaleFactor?: number;
  wrapDesigns?: WrapDesignMap;
  includeWrapArtwork?: boolean;
  includeInserts?: boolean;
  inserts?: InsertExportData;
  surfaceSettings?: GlbSurfaceSettings;
  prebakedWraps?: Map<WrapTargetId, BakedWrapTextures>;
  prebakedBoard?: BakedBoardTextures | null;
  animationMode?: GlbAnimationMode;
  animationDurationSec?: number;
  animationFps?: number;
  showFlapsHighlight?: boolean;
}

export interface ExportObjOptions {
  simProgress?: number;
  scaleMode?: Model3DScale;
  customScaleFactor?: number;
  wrapDesigns?: WrapDesignMap;
  includeWrapArtwork?: boolean;
  includeInserts?: boolean;
  inserts?: InsertExportData;
  showFlapsHighlight?: boolean;
}

export const DEFAULT_GLB_SURFACE_SETTINGS: GlbSurfaceSettings = {
  paperSheen: 0.42,
  printGloss: 0.92,
  printRoughness: 0.11,
  printRelief: 0.45,
  wrapResolution: 2048,
};

interface FaceDef {
  faceIdx: 0 | 1 | 2 | 3 | 4 | 5;
  idx: [number, number, number, number];
  normal: Vec3;
  isEdge: boolean;
}

// CCW outward-facing faces matching Assembly3DView.tsx FACE_ORDER 1:1
const BOX_FACES: FaceDef[] = [
  { faceIdx: 0, idx: [0, 1, 2, 3], normal: { x: 0, y: -1, z: 0 }, isEdge: false }, // Bottom (-Y)
  { faceIdx: 1, idx: [4, 7, 6, 5], normal: { x: 0, y: 1, z: 0 }, isEdge: false },  // Top (+Y)
  { faceIdx: 2, idx: [0, 4, 5, 1], normal: { x: 0, y: 0, z: -1 }, isEdge: true },  // Back (-Z)
  { faceIdx: 3, idx: [3, 2, 6, 7], normal: { x: 0, y: 0, z: 1 }, isEdge: true },   // Front (+Z)
  { faceIdx: 4, idx: [0, 3, 7, 4], normal: { x: -1, y: 0, z: 0 }, isEdge: true },  // Left (-X)
  { faceIdx: 5, idx: [1, 5, 6, 2], normal: { x: 1, y: 0, z: 0 }, isEdge: true },   // Right (+X)
];

function srgbChannelToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinearSrgb(hex: string, alpha = 1.0): [number, number, number, number] {
  const h = (hex || '#cccccc').replace('#', '').padEnd(6, '0');
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return [
    Number(srgbChannelToLinear(Number.isFinite(r) ? r : 0.8).toFixed(5)),
    Number(srgbChannelToLinear(Number.isFinite(g) ? g : 0.8).toFixed(5)),
    Number(srgbChannelToLinear(Number.isFinite(b) ? b : 0.8).toFixed(5)),
    alpha,
  ];
}

function bilerpUv(corners: UvQuad, s: number, t: number): [number, number] {
  const w00 = (1 - s) * (1 - t);
  const w10 = s * (1 - t);
  const w11 = s * t;
  const w01 = (1 - s) * t;
  return [
    corners[0][0] * w00 + corners[1][0] * w10 + corners[2][0] * w11 + corners[3][0] * w01,
    corners[0][1] * w00 + corners[1][1] * w10 + corners[2][1] * w11 + corners[3][1] * w01,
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

function mat4RowToThree(m: Mat4, out: Matrix4): Matrix4 {
  return out.set(
    m[0], m[1], m[2], m[3],
    m[4], m[5], m[6], m[7],
    m[8], m[9], m[10], m[11],
    m[12], m[13], m[14], m[15]
  );
}

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const mask = period - 1;
  const x = (ix & mask) | 0;
  const y = (iy & mask) | 0;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return ((h >>> 0) & 0xffffff) / 0x1000000;
}

function quintic(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function samplePeriodicNoise(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number
): number {
  const gx = u * periodX;
  const gy = v * periodY;
  const ix0 = Math.floor(gx);
  const iy0 = Math.floor(gy);
  const fx = quintic(gx - ix0);
  const fy = quintic(gy - iy0);

  const maskX = periodX - 1;
  const maskY = periodY - 1;
  const x0 = ix0 & maskX;
  const y0 = iy0 & maskY;
  const x1 = (ix0 + 1) & maskX;
  const y1 = (iy0 + 1) & maskY;

  const n00 = hash2D(x0, y0, periodX, seed);
  const n10 = hash2D(x1, y0, periodX, seed);
  const n01 = hash2D(x0, y1, periodX, seed);
  const n11 = hash2D(x1, y1, periodX, seed);

  const nx0 = n00 + (n10 - n00) * fx;
  const nx1 = n01 + (n11 - n01) * fx;
  return (nx0 + (nx1 - nx0) * fy) * 2 - 1;
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (blob) {
      return new Uint8Array(await blob.arrayBuffer());
    }
  }
  const dataUrl = canvas.toDataURL('image/png');
  const b64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Decodes all image data URLs referenced in wrapDesigns into HTMLImageElements
 * so renderWrapTextureToCanvas / renderWrapPrintMaskToCanvas embed full photos & adjustments.
 */
export async function loadWrapImages(
  wrapDesigns: WrapDesignMap
): Promise<Map<string, HTMLImageElement>> {
  const urls = new Set<string>();
  for (const surface of Object.values(wrapDesigns)) {
    for (const el of surface.elements) {
      if (el.kind === 'image' && el.imageDataUrl) {
        urls.add(el.imageDataUrl);
      }
    }
  }
  const map = new Map<string, HTMLImageElement>();
  if (urls.size === 0) return map;

  await Promise.all(
    Array.from(urls).map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new window.Image();
          img.onload = () => {
            map.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );
  return map;
}

/**
 * Bakes a small seamless greyboard/kraft roughness + normal texture pair for bare board edges.
 */
export async function bakeBoardPbrTextures(): Promise<BakedBoardTextures | null> {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const val =
        samplePeriodicNoise(u, v, 16, 32, 104729) * 0.35 +
        samplePeriodicNoise(u, v, 32, 64, 112648) * 0.4 +
        samplePeriodicNoise(u, v, 64, 128, 120567) * 0.25;
      height[y * size + x] = val;
    }
  }

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  if (!rCtx || !nCtx) return null;

  const rImg = rCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const idx = y * size + x;
      const p = idx * 4;

      const rByte = Math.round(Math.max(0.75, Math.min(0.98, 0.89 + height[idx] * 0.05)) * 255);
      // glTF metallicRoughnessTexture: G = roughness, B = metalness (0)
      rImg.data[p] = 255;
      rImg.data[p + 1] = rByte;
      rImg.data[p + 2] = 0;
      rImg.data[p + 3] = 255;

      const nx = (height[y * size + xm] - height[y * size + xp]) * 0.95;
      const ny = (height[ym * size + x] - height[yp * size + x]) * 0.95;
      const invLen = 1 / Math.hypot(nx, ny, 1);
      nImg.data[p] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;
    }
  }

  rCtx.putImageData(rImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  const [roughnessPng, normalPng] = await Promise.all([
    canvasToPngBytes(rCanvas),
    canvasToPngBytes(nCanvas),
  ]);
  return { roughnessPng, normalPng };
}

/**
 * Bakes per-wrap-surface sRGB albedo (with photos, adjustments, text, color bands, kraft/linen texture),
 * linear metallicRoughness (ink mask blended with finish roughness), tangent-space normal
 * (paper grain + embossed ink relief), and clearcoat mask PNGs ready for glTF 2.0 / Blender.
 */
export async function bakeWrapTexturesForGlb(
  params: BoxParams,
  wrapDesigns: WrapDesignMap,
  surfaceSettings: GlbSurfaceSettings = DEFAULT_GLB_SURFACE_SETTINGS,
  existingImageMap?: Map<string, HTMLImageElement>
): Promise<Map<WrapTargetId, BakedWrapTextures>> {
  const result = new Map<WrapTargetId, BakedWrapTextures>();
  if (typeof document === 'undefined') return result;

  const imageMap = existingImageMap ?? (await loadWrapImages(wrapDesigns));
  const targets = getAvailableWrapTargets(params.style);
  const colorMaxRes = surfaceSettings.wrapResolution === 4096 ? 4096 : 2048;
  const pbrMaxRes = Math.min(1024, colorMaxRes);

  const printRoughness = Math.max(0.04, Math.min(0.85, surfaceSettings.printRoughness));
  const printRelief = Math.max(0, Math.min(1.5, surfaceSettings.printRelief));
  const printGloss = Math.max(0, Math.min(1, surfaceSettings.printGloss));

  for (const t of targets) {
    const design: WrapSurfaceDesign | undefined = wrapDesigns[t.id];
    if (!design) continue;
    const layout = getWrapTemplateLayout(params, t.id);

    // 1. Albedo (sRGB color + photos + image adjustments + paper finish texture)
    const colorCanvas = document.createElement('canvas');
    renderWrapTextureToCanvas(colorCanvas, layout, design, imageMap, colorMaxRes);

    // 2. Ink coverage mask canvas (for per-pixel roughness, clearcoat, and embossed normal relief)
    const maskCanvas = document.createElement('canvas');
    renderWrapPrintMaskToCanvas(maskCanvas, layout, design, imageMap, pbrMaxRes);
    const mw = maskCanvas.width;
    const mh = maskCanvas.height;

    const maskCtx = maskCanvas.getContext('2d');
    const maskData = maskCtx ? maskCtx.getImageData(0, 0, mw, mh).data : null;

    const isSatin = design.paperFinish === 'satin';
    const isKraft = design.paperFinish === 'kraft';
    const isLinen = design.paperFinish === 'linen';
    const baseRoughness = isSatin ? 0.43 : isKraft ? 0.9 : isLinen ? 0.86 : 0.84;
    const roughVar = isSatin ? 0.025 : isKraft ? 0.05 : 0.035;
    const normAmt = isSatin ? 0.14 : isKraft ? 0.42 : isLinen ? 0.36 : 0.28;
    const hasPrintElements = design.elements.length > 0;

    // 3. Build metallicRoughness, normal, and clearcoat canvases at pbrMaxRes
    const mrCanvas = document.createElement('canvas');
    mrCanvas.width = mw;
    mrCanvas.height = mh;
    const mrCtx = mrCanvas.getContext('2d')!;
    const mrImg = mrCtx.createImageData(mw, mh);

    const nCanvas = document.createElement('canvas');
    nCanvas.width = mw;
    nCanvas.height = mh;
    const nCtx = nCanvas.getContext('2d')!;
    const nImg = nCtx.createImageData(mw, mh);

    const ccCanvas = document.createElement('canvas');
    ccCanvas.width = mw;
    ccCanvas.height = mh;
    const ccCtx = ccCanvas.getContext('2d')!;
    const ccImg = ccCtx.createImageData(mw, mh);

    // Tile scale matching ~32 mm/tile of paper grain across wrap sheet
    const tilesX = Math.max(2, layout.sheetWidth / 32);
    const tilesY = Math.max(2, layout.sheetHeight / 32);

    const readMask = (ix: number, iy: number): number => {
      if (!maskData || !hasPrintElements) return 0;
      const cx = ix < 0 ? 0 : ix >= mw ? mw - 1 : ix;
      const cy = iy < 0 ? 0 : iy >= mh ? mh - 1 : iy;
      return maskData[(cy * mw + cx) * 4] / 255;
    };

    const sampleGrainHeight = (x: number, y: number): number => {
      const u = (x / mw) * tilesX;
      const v = (y / mh) * tilesY;
      if (isLinen) {
        const wX = Math.sin(u * Math.PI * 16) * 0.5;
        const wY = Math.sin(v * Math.PI * 16) * 0.5;
        return wX * wY * 0.9 + samplePeriodicNoise(u, v, 32, 32, 611953) * 0.25;
      }
      if (isKraft) {
        return (
          samplePeriodicNoise(u, v, 16, 32, 104729) * 0.5 +
          samplePeriodicNoise(u, v, 32, 64, 112648) * 0.35 +
          samplePeriodicNoise(u, v, 64, 64, 120567) * 0.15
        );
      }
      if (isSatin) {
        return samplePeriodicNoise(u, v, 32, 32, 611953) * 0.28;
      }
      return (
        samplePeriodicNoise(u, v, 16, 16, 350377) * 0.55 +
        samplePeriodicNoise(u, v, 32, 32, 358296) * 0.45
      );
    };

    // Precompute grain heights once for fast central differences
    const grainBuf = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        grainBuf[y * mw + x] = sampleGrainHeight(x, y);
      }
    }

    const baseCcFactor = isSatin ? 0.1 : 0.0;
    const ccMax = Math.max(baseCcFactor, printGloss, 0.001);

    for (let y = 0; y < mh; y++) {
      const ym = y > 0 ? y - 1 : 0;
      const yp = y < mh - 1 ? y + 1 : mh - 1;
      for (let x = 0; x < mw; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < mw - 1 ? x + 1 : mw - 1;
        const idx = y * mw + x;
        const p = idx * 4;

        const m = hasPrintElements && maskData ? maskData[p] / 255 : 0;
        const gH = grainBuf[idx];

        // Roughness: bare paper grain blended toward smooth ink roughness
        const paperR = Math.max(0.08, Math.min(0.99, baseRoughness + gH * roughVar));
        const finalR = paperR * (1 - m) + printRoughness * m;
        mrImg.data[p] = 255;
        mrImg.data[p + 1] = Math.round(finalR * 255);
        mrImg.data[p + 2] = 0;
        mrImg.data[p + 3] = 255;

        // Tangent-space normal: paper fiber grain (damped under ink) + ink edge relief
        const grainDamp = 1 - m * 0.82;
        const gdx = (grainBuf[y * mw + xm] - grainBuf[y * mw + xp]) * normAmt * 1.15 * grainDamp;
        const gdy = (grainBuf[ym * mw + x] - grainBuf[yp * mw + x]) * normAmt * 1.15 * grainDamp;

        let idxGradX = 0;
        let idxGradY = 0;
        if (hasPrintElements && printRelief > 0.001) {
          idxGradX = (readMask(xm, y) - readMask(xp, y)) * printRelief * 2.1;
          idxGradY = (readMask(x, ym) - readMask(x, yp)) * printRelief * 2.1;
        }
        const nx = gdx + idxGradX;
        const ny = gdy + idxGradY;
        const invLen = 1 / Math.hypot(nx, ny, 1);
        nImg.data[p] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        nImg.data[p + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        nImg.data[p + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
        nImg.data[p + 3] = 255;

        // Clearcoat factor texture (R channel normalized by ccMax)
        const ccVal = baseCcFactor * (1 - m) + printGloss * m;
        const ccByte = Math.round(Math.max(0, Math.min(1, ccVal / ccMax)) * 255);
        ccImg.data[p] = ccByte;
        ccImg.data[p + 1] = ccByte;
        ccImg.data[p + 2] = ccByte;
        ccImg.data[p + 3] = 255;
      }
    }

    mrCtx.putImageData(mrImg, 0, 0);
    nCtx.putImageData(nImg, 0, 0);
    ccCtx.putImageData(ccImg, 0, 0);

    const [baseColorPng, metallicRoughnessPng, normalPng, clearcoatPng] = await Promise.all([
      canvasToPngBytes(colorCanvas),
      canvasToPngBytes(mrCanvas),
      canvasToPngBytes(nCanvas),
      hasPrintElements && printGloss > 0.01 ? canvasToPngBytes(ccCanvas) : Promise.resolve(undefined),
    ]);

    result.set(t.id, {
      targetId: t.id,
      paperFinish: design.paperFinish,
      paperColor: design.paperColor,
      hasPrintElements,
      baseColorPng,
      metallicRoughnessPng,
      normalPng,
      clearcoatPng,
      width: colorCanvas.width,
      height: colorCanvas.height,
    });
  }

  return result;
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

interface TexturedTri {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  n: Vec3;
  uvA?: [number, number];
  uvB?: [number, number];
  uvC?: [number, number];
  wrapTarget?: WrapTargetId;
}

function computeTriNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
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
  return { x: nx / nLen, y: ny / nLen, z: nz / nLen };
}

/**
 * Tessellates a slab into triangles in either local slab coordinates (for animated nodes)
 * or baked world coordinates (for static exports), preserving exact Wrap UV mappings.
 */
function tessellateSlabTris(
  slab: SlabSpec,
  unitScale: number,
  options: {
    localSpace: boolean;
    localCenter?: Vec3;
    showWrapArtwork: boolean;
    hasWrapTarget: (target: WrapTargetId) => boolean;
  }
): TexturedTri[] {
  const { localSpace, localCenter, showWrapArtwork, hasWrapTarget } = options;
  const cx = localCenter?.x ?? 0;
  const cy = localCenter?.y ?? 0;
  const cz = localCenter?.z ?? 0;

  const mapPt = (p: Vec3): Vec3 => {
    if (localSpace) {
      return {
        x: (p.x - cx) * unitScale,
        y: (p.y - cy) * unitScale,
        z: (p.z - cz) * unitScale,
      };
    }
    const w = transformPoint(slab.m, p);
    return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
  };

  const out: TexturedTri[] = [];

  if (slab.poly3D) {
    const poly = slab.poly3D;
    const nPts = poly.bot.length;
    const ptsBot = poly.bot.map(mapPt);
    const ptsTop = poly.top.map(mapPt);

    const hasWrapUv = Boolean(
      showWrapArtwork &&
        poly.uvTop &&
        poly.uvTop.length === nPts &&
        poly.wrapTarget &&
        hasWrapTarget(poly.wrapTarget)
    );

    // Exact 2D affine UV solver matching Assembly3DView.tsx
    let affineOk = false;
    let ax0 = 0;
    let az0 = 0;
    let adx1 = 1;
    let adz1 = 0;
    let adx2 = 0;
    let adz2 = 1;
    let aDet = 1;
    let au0 = 0;
    let av0 = 0;
    let adu1 = 0;
    let adv1 = 0;
    let adu2 = 0;
    let adv2 = 0;

    if (hasWrapUv && poly.uvTop) {
      let bestI1 = 1;
      let bestDist = 0;
      for (let k = 1; k < nPts; k++) {
        const d = Math.hypot(
          poly.top[k].x - poly.top[0].x,
          poly.top[k].z - poly.top[0].z
        );
        if (d > bestDist) {
          bestDist = d;
          bestI1 = k;
        }
      }
      let bestI2 = 2;
      let bestArea = 0;
      for (let k = 1; k < nPts; k++) {
        const det =
          (poly.top[bestI1].x - poly.top[0].x) * (poly.top[k].z - poly.top[0].z) -
          (poly.top[k].x - poly.top[0].x) * (poly.top[bestI1].z - poly.top[0].z);
        if (Math.abs(det) > bestArea) {
          bestArea = Math.abs(det);
          bestI2 = k;
        }
      }
      if (bestArea > 1e-4) {
        ax0 = poly.top[0].x;
        az0 = poly.top[0].z;
        adx1 = poly.top[bestI1].x - ax0;
        adz1 = poly.top[bestI1].z - az0;
        adx2 = poly.top[bestI2].x - ax0;
        adz2 = poly.top[bestI2].z - az0;
        aDet = adx1 * adz2 - adx2 * adz1;
        au0 = poly.uvTop[0][0];
        av0 = poly.uvTop[0][1];
        adu1 = poly.uvTop[bestI1][0] - au0;
        adv1 = poly.uvTop[bestI1][1] - av0;
        adu2 = poly.uvTop[bestI2][0] - au0;
        adv2 = poly.uvTop[bestI2][1] - av0;
        affineOk = true;
      }
    }

    const computeUv = (idx: number): [number, number] | undefined => {
      if (!hasWrapUv || !poly.uvTop) return undefined;
      if (!affineOk) return poly.uvTop[idx];
      const lp = poly.top[idx];
      const bx = lp.x - ax0;
      const bz = lp.z - az0;
      const s = (bx * adz2 - bz * adx2) / aDet;
      const t = (adx1 * bz - adz1 * bx) / aDet;
      return [au0 + adu1 * s + adu2 * t, av0 + adv1 * s + adv2 * t];
    };

    for (let i = 1; i < nPts - 1; i++) {
      const nTop = computeTriNormal(ptsTop[0], ptsTop[i], ptsTop[i + 1]);
      out.push({
        a: ptsTop[0],
        b: ptsTop[i],
        c: ptsTop[i + 1],
        n: nTop,
        uvA: hasWrapUv ? computeUv(0) : undefined,
        uvB: hasWrapUv ? computeUv(i) : undefined,
        uvC: hasWrapUv ? computeUv(i + 1) : undefined,
        wrapTarget: hasWrapUv ? poly.wrapTarget : undefined,
      });

      const nBot = computeTriNormal(ptsBot[0], ptsBot[i + 1], ptsBot[i]);
      out.push({ a: ptsBot[0], b: ptsBot[i + 1], c: ptsBot[i], n: nBot });
    }
    for (let i = 0; i < nPts; i++) {
      const j = (i + 1) % nPts;
      const n1 = computeTriNormal(ptsBot[i], ptsBot[j], ptsTop[j]);
      out.push({ a: ptsBot[i], b: ptsBot[j], c: ptsTop[j], n: n1 });
      const n2 = computeTriNormal(ptsBot[i], ptsTop[j], ptsTop[i]);
      out.push({ a: ptsBot[i], b: ptsTop[j], c: ptsTop[i], n: n2 });
    }
    return out;
  }

  if (
    (slab.holes && slab.holes.length > 0) ||
    (slab.rectHoles && slab.rectHoles.length > 0)
  ) {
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

    const dxSpan = Math.max(1e-4, slab.x1 - slab.x0);
    const dzSpan = Math.max(1e-4, slab.z1 - slab.z0);
    const uvSpec0 = showWrapArtwork ? slab.uvFaces?.[0] : undefined;
    const uvSpec1 = showWrapArtwork ? slab.uvFaces?.[1] : undefined;
    const hasUv0 = Boolean(uvSpec0 && hasWrapTarget(uvSpec0.target));
    const hasUv1 = Boolean(uvSpec1 && hasWrapTarget(uvSpec1.target));

    const localBot = allPts2D.map((p) => ({ x: p.x, y: yMin, z: -p.y }));
    const localTop = allPts2D.map((p) => ({ x: p.x, y: yMax, z: -p.y }));
    const botPts = localBot.map(mapPt);
    const topPts = localTop.map(mapPt);

    for (const [ia, ib, ic] of faces) {
      const nt = computeTriNormal(topPts[ia], topPts[ib], topPts[ic]);
      if (hasUv1 && uvSpec1) {
        out.push({
          a: topPts[ia],
          b: topPts[ib],
          c: topPts[ic],
          n: nt,
          uvA: bilerpUv(uvSpec1.corners, (localTop[ia].z - slab.z0) / dzSpan, (localTop[ia].x - slab.x0) / dxSpan),
          uvB: bilerpUv(uvSpec1.corners, (localTop[ib].z - slab.z0) / dzSpan, (localTop[ib].x - slab.x0) / dxSpan),
          uvC: bilerpUv(uvSpec1.corners, (localTop[ic].z - slab.z0) / dzSpan, (localTop[ic].x - slab.x0) / dxSpan),
          wrapTarget: uvSpec1.target,
        });
      } else {
        out.push({ a: topPts[ia], b: topPts[ib], c: topPts[ic], n: nt });
      }

      const nb = computeTriNormal(botPts[ia], botPts[ic], botPts[ib]);
      if (hasUv0 && uvSpec0) {
        out.push({
          a: botPts[ia],
          b: botPts[ic],
          c: botPts[ib],
          n: nb,
          uvA: bilerpUv(uvSpec0.corners, (localBot[ia].x - slab.x0) / dxSpan, (localBot[ia].z - slab.z0) / dzSpan),
          uvB: bilerpUv(uvSpec0.corners, (localBot[ic].x - slab.x0) / dxSpan, (localBot[ic].z - slab.z0) / dzSpan),
          uvC: bilerpUv(uvSpec0.corners, (localBot[ib].x - slab.x0) / dxSpan, (localBot[ib].z - slab.z0) / dzSpan),
          wrapTarget: uvSpec0.target,
        });
      } else {
        out.push({ a: botPts[ia], b: botPts[ic], c: botPts[ib], n: nb });
      }
    }

    let offset = 0;
    for (const loop of [contour, ...holeLoops]) {
      const n = loop.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const idxI = offset + i;
        const idxJ = offset + j;
        const n1 = computeTriNormal(botPts[idxI], botPts[idxJ], topPts[idxJ]);
        out.push({ a: botPts[idxI], b: botPts[idxJ], c: topPts[idxJ], n: n1 });
        const n2 = computeTriNormal(botPts[idxI], topPts[idxJ], topPts[idxI]);
        out.push({ a: botPts[idxI], b: topPts[idxJ], c: topPts[idxI], n: n2 });
      }
      offset += n;
    }
    return out;
  }

  // Standard 6-face axis-aligned slab
  const localCorners = getSlabCorners(slab);
  const corners = localCorners.map(mapPt);

  for (const face of BOX_FACES) {
    const n = localSpace ? face.normal : transformNormal(slab.m, face.normal);
    const p0 = corners[face.idx[0]];
    const p1 = corners[face.idx[1]];
    const p2 = corners[face.idx[2]];
    const p3 = corners[face.idx[3]];

    const uvSpec = showWrapArtwork ? slab.uvFaces?.[face.faceIdx] : undefined;
    if (uvSpec && hasWrapTarget(uvSpec.target)) {
      const [uv0, uv1, uv2, uv3] = uvSpec.corners;
      out.push({ a: p0, b: p1, c: p2, n, uvA: uv0, uvB: uv1, uvC: uv2, wrapTarget: uvSpec.target });
      out.push({ a: p0, b: p2, c: p3, n, uvA: uv0, uvB: uv2, uvC: uv3, wrapTarget: uvSpec.target });
    } else {
      out.push({ a: p0, b: p1, c: p2, n });
      out.push({ a: p0, b: p2, c: p3, n });
    }
  }
  return out;
}

/**
 * Generates clear PET window film triangles for a slab with windowFilm=true.
 */
function tessellateWindowFilmTris(
  slab: SlabSpec,
  unitScale: number,
  localSpace: boolean,
  localCenter?: Vec3
): TexturedTri[] {
  if (!slab.windowFilm) return [];
  const midY = (slab.y0 + slab.y1) * 0.5;
  const cx = localCenter?.x ?? 0;
  const cy = localCenter?.y ?? 0;
  const cz = localCenter?.z ?? 0;

  const mapPt = (x: number, y: number, z: number): Vec3 => {
    if (localSpace) {
      return { x: (x - cx) * unitScale, y: (y - cy) * unitScale, z: (z - cz) * unitScale };
    }
    const w = transformPoint(slab.m, { x, y, z });
    return { x: w.x * unitScale, y: w.y * unitScale, z: w.z * unitScale };
  };

  const out: TexturedTri[] = [];
  const pushLoop = (pts2D: Array<[number, number]>) => {
    if (pts2D.length < 3) return;
    const contour = pts2D.map(([px, pz]) => new Vector2(px, -pz));
    const tris = ShapeUtils.triangulateShape(contour, []);
    const pts3D = pts2D.map(([px, pz]) => mapPt(px, midY, pz));
    for (const [ia, ib, ic] of tris) {
      const n = computeTriNormal(pts3D[ia], pts3D[ib], pts3D[ic]);
      out.push({ a: pts3D[ia], b: pts3D[ib], c: pts3D[ic], n });
    }
  };

  if (slab.holes) {
    const segs = 24;
    for (const h of slab.holes) {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push([h.x + Math.cos(a) * (h.r + 0.15), h.z + Math.sin(a) * (h.r + 0.15)]);
      }
      pushLoop(pts);
    }
  }
  if (slab.rectHoles) {
    for (const rh of slab.rectHoles) {
      const ring = sampleRectHoleRing2D(rh);
      if (ring.length >= 3) {
        pushLoop(ring.map((v) => [v.x, -v.y]));
      }
    }
  }
  return out;
}

/**
 * Generates bag cord handle tubes & brass grommet toruses matching Assembly3DView.tsx.
 */
function tessellateCordHandles(
  cordHandles: CordHandleSpec[],
  unitScale: number
): { cords: Array<{ tris: TexturedTri[]; color: string }>; grommets: TexturedTri[] } {
  const cords: Array<{ tris: TexturedTri[]; color: string }> = [];
  const grommets: TexturedTri[] = [];
  const zAxis = new Vector3(0, 0, 1);

  for (const ch of cordHandles) {
    if (ch.points.length < 2) continue;
    const curve = new CatmullRomCurve3(ch.points.map((p) => new Vector3(p.x, p.y, p.z)));
    const tube = new TubeGeometry(curve, 32, ch.radius, 10, false);
    const nonIdx = tube.index ? tube.toNonIndexed() : tube;
    const pos = nonIdx.getAttribute('position');
    const norm = nonIdx.getAttribute('normal');
    const tris: TexturedTri[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      tris.push({
        a: { x: pos.getX(i) * unitScale, y: pos.getY(i) * unitScale, z: pos.getZ(i) * unitScale },
        b: { x: pos.getX(i + 1) * unitScale, y: pos.getY(i + 1) * unitScale, z: pos.getZ(i + 1) * unitScale },
        c: { x: pos.getX(i + 2) * unitScale, y: pos.getY(i + 2) * unitScale, z: pos.getZ(i + 2) * unitScale },
        n: { x: norm.getX(i), y: norm.getY(i), z: norm.getZ(i) },
      });
    }
    cords.push({ tris, color: ch.color });
    if (nonIdx !== tube) nonIdx.dispose();
    tube.dispose();

    if (ch.grommets) {
      for (const g of ch.grommets) {
        const tor = new TorusGeometry(g.radius, 0.55, 8, 18);
        const q = new Quaternion().setFromUnitVectors(
          zAxis,
          new Vector3(g.normal.x, g.normal.y, g.normal.z).normalize()
        );
        const m4 = new Matrix4().compose(
          new Vector3(g.pos.x, g.pos.y, g.pos.z),
          q,
          new Vector3(1, 1, 1)
        );
        tor.applyMatrix4(m4);
        const gNon = tor.index ? tor.toNonIndexed() : tor;
        const gPos = gNon.getAttribute('position');
        const gNorm = gNon.getAttribute('normal');
        for (let i = 0; i < gPos.count; i += 3) {
          grommets.push({
            a: { x: gPos.getX(i) * unitScale, y: gPos.getY(i) * unitScale, z: gPos.getZ(i) * unitScale },
            b: { x: gPos.getX(i + 1) * unitScale, y: gPos.getY(i + 1) * unitScale, z: gPos.getZ(i + 1) * unitScale },
            c: { x: gPos.getX(i + 2) * unitScale, y: gPos.getY(i + 2) * unitScale, z: gPos.getZ(i + 2) * unitScale },
            n: { x: gNorm.getX(i), y: gNorm.getY(i), z: gNorm.getZ(i) },
          });
        }
        if (gNon !== tor) gNon.dispose();
        tor.dispose();
      }
    }
  }
  return { cords, grommets };
}

function bufferGeometryToTris(
  geo: BufferGeometry,
  unitScale: number,
  worldMat?: Mat4
): TexturedTri[] {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (!nonIdx.getAttribute('normal')) {
    nonIdx.computeVertexNormals();
  }
  const pos = nonIdx.getAttribute('position');
  const out: TexturedTri[] = [];
  if (pos) {
    for (let i = 0; i < pos.count; i += 3) {
      let a: Vec3 = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) };
      let b: Vec3 = { x: pos.getX(i + 1), y: pos.getY(i + 1), z: pos.getZ(i + 1) };
      let c: Vec3 = { x: pos.getX(i + 2), y: pos.getY(i + 2), z: pos.getZ(i + 2) };
      if (worldMat) {
        a = transformPoint(worldMat, a);
        b = transformPoint(worldMat, b);
        c = transformPoint(worldMat, c);
      }
      a = { x: a.x * unitScale, y: a.y * unitScale, z: a.z * unitScale };
      b = { x: b.x * unitScale, y: b.y * unitScale, z: b.z * unitScale };
      c = { x: c.x * unitScale, y: c.y * unitScale, z: c.z * unitScale };
      out.push({ a, b, c, n: computeTriNormal(a, b, c) });
    }
  }
  if (nonIdx !== geo) nonIdx.dispose();
  return out;
}

interface BuiltInsertMesh {
  name: string;
  colorHex: string;
  partGroup: 'insert-paper' | 'insert-foam-body' | 'insert-foam-floor';
  doubleSided: boolean;
  tris: TexturedTri[];
}

interface BuiltInsertSlot {
  slotIndex: number;
  name: string;
  meshes: BuiltInsertMesh[];
}

function sanitizeNodeName(raw: string, fallback: string): string {
  const clean = (raw || fallback).trim().replace(/[^a-zA-Z0-9_-]+/g, '_');
  return clean || fallback;
}

function buildInsertSlots(
  params: BoxParams,
  inserts: InsertExportData | undefined,
  unitScale: number
): BuiltInsertSlot[] {
  if (!inserts) return [];

  const slotConfigs: Array<{
    slotIndex: number;
    mode: CompartmentMode;
    bodies?: PaperCompartmentBody[];
    fallbackMesh?: CompartmentMeshState;
    foam?: FoamDesignState;
  }> =
    params.style === 'drawer' &&
    inserts.drawerCompartments &&
    inserts.drawerCompartments.length > 0
      ? inserts.drawerCompartments.map((cfg, idx) => ({
          slotIndex: idx,
          mode: cfg.mode,
          bodies: cfg.paperBodies,
          fallbackMesh: cfg.paperBodies[0]?.mesh,
          foam: cfg.foamState,
        }))
      : [
          {
            slotIndex: 0,
            mode: inserts.compartmentMode,
            bodies: inserts.paperBodies,
            fallbackMesh: inserts.paperMesh,
            foam: inserts.foamState,
          },
        ];

  const { innerL, innerW } = getCavityInteriorBounds(params);
  const builtSlots: BuiltInsertSlot[] = [];

  for (const slot of slotConfigs) {
    const slotTag = slotConfigs.length > 1 ? `Drawer${slot.slotIndex + 1}` : 'Cavity';
    const meshes: BuiltInsertMesh[] = [];

    if (slot.mode === 'paper') {
      const activeBodies: Array<{ name: string; colorHex: string; mesh: CompartmentMeshState }> =
        slot.bodies && slot.bodies.length > 0
          ? slot.bodies
              .filter((b) => b.visible)
              .map((b, i) => ({
                name: sanitizeNodeName(b.name, `PaperBody_${i + 1}`),
                colorHex: b.colorHex || '#f5ebd6',
                mesh: b.mesh,
              }))
          : slot.fallbackMesh
            ? [{ name: 'PaperInsert', colorHex: '#f5ebd6', mesh: slot.fallbackMesh }]
            : [];

      for (const body of activeBodies) {
        const bodyMesh = body.mesh;
        const bodyIsSolid = Boolean(bodyMesh.isSolidified ?? bodyMesh.isConfirmed ?? false);
        const paperT = Math.max(
          0.2,
          Math.min(6.0, bodyMesh.paperThicknessMm ?? Math.min(params.boardThickness, 3.0))
        );
        const useSolidify = bodyIsSolid && paperT >= 0.15;
        const solidifyMap = useSolidify ? computeSheetSolidifyOffsets(bodyMesh, paperT) : null;
        const bodyTris: TexturedTri[] = [];

        for (const face of Object.values(bodyMesh.faces)) {
          const { basis, clipped } = getFaceCutoutsInLocal2D(bodyMesh, face, slot.bodies);
          const validLoops = clipped.outerLoops.filter((loop) => loop.length >= 3);
          if (validLoops.length === 0) continue;

          let sheetGeo: BufferGeometry | null = null;
          if (useSolidify && solidifyMap) {
            sheetGeo = buildSolidifiedFaceGeometry(
              bodyMesh,
              face,
              solidifyMap,
              paperT,
              slot.bodies,
              true
            );
          } else {
            const shapes: Shape[] = validLoops.map((loop) => {
              const s = new Shape();
              s.moveTo(loop[0].x, loop[0].y);
              for (let i = 1; i < loop.length; i++) s.lineTo(loop[i].x, loop[i].y);
              s.closePath();
              return s;
            });
            for (const hole of clipped.holes) {
              const ownerIdx = getSmallestEnclosingLoopIndex2D(hole.center, validLoops);
              if (ownerIdx >= 0) {
                const p = new Path();
                p.absarc(hole.center.x, hole.center.y, hole.r, 0, Math.PI * 2, true);
                shapes[ownerIdx].holes.push(p);
              }
            }
            for (const pHole of clipped.polyHoles) {
              if (pHole.ring.length < 3) continue;
              const ownerIdx = getSmallestEnclosingLoopIndex2D(pHole.ring[0], validLoops);
              if (ownerIdx >= 0) {
                const p = new Path();
                p.moveTo(pHole.ring[0].x, pHole.ring[0].y);
                for (let i = 1; i < pHole.ring.length; i++) {
                  p.lineTo(pHole.ring[i].x, pHole.ring[i].y);
                }
                p.closePath();
                shapes[ownerIdx].holes.push(p);
              }
            }
            sheetGeo = new ShapeGeometry(shapes, 20);
            const posAttr = sheetGeo.getAttribute('position');
            for (let i = 0; i < posAttr.count; i++) {
              const lx = posAttr.getX(i);
              const ly = posAttr.getY(i);
              const lz = posAttr.getZ(i);
              posAttr.setXYZ(
                i,
                basis.origin.x + basis.uAxis.x * lx + basis.vAxis.x * ly + basis.normal.x * lz,
                basis.origin.y + basis.uAxis.y * lx + basis.vAxis.y * ly + basis.normal.y * lz,
                basis.origin.z + basis.uAxis.z * lx + basis.vAxis.z * ly + basis.normal.z * lz
              );
            }
            posAttr.needsUpdate = true;
            sheetGeo.computeVertexNormals();
          }

          if (sheetGeo) {
            bodyTris.push(...bufferGeometryToTris(sheetGeo, unitScale));
            sheetGeo.dispose();
          }
        }

        if (bodyTris.length > 0) {
          meshes.push({
            name: `Insert_${slotTag}_${body.name}`,
            colorHex: body.colorHex,
            partGroup: 'insert-paper',
            doubleSided: !useSolidify,
            tris: bodyTris,
          });
        }
      }
    } else if (slot.mode === 'foam' && slot.foam) {
      const tiers = buildFoamBooleanTiers(slot.foam, innerL, innerW);
      const bodyTris: TexturedTri[] = [];
      const floorTris: TexturedTri[] = [];

      for (const tier of tiers) {
        if (tier.elevationY <= 0.2) continue;
        const dst = tier.cutDepth === 0 ? bodyTris : floorTris;

        for (const poly of tier.polygons) {
          if (poly.outer.length < 3) continue;
          const shape = new Shape();
          poly.outer.forEach(([px, pz], idx) => {
            if (idx === 0) shape.moveTo(px, -pz);
            else shape.lineTo(px, -pz);
          });
          shape.closePath();

          for (const holePts of poly.holes) {
            if (holePts.length < 3) continue;
            const hole = new Path();
            holePts.forEach(([px, pz], idx) => {
              if (idx === 0) hole.moveTo(px, -pz);
              else hole.lineTo(px, -pz);
            });
            hole.closePath();
            shape.holes.push(hole);
          }

          try {
            const tierGeom = new ExtrudeGeometry(shape, {
              depth: tier.elevationY,
              bevelEnabled: false,
              curveSegments: 8,
            });
            tierGeom.rotateX(-Math.PI / 2);
            dst.push(...bufferGeometryToTris(tierGeom, unitScale));
            tierGeom.dispose();
          } catch {
            // Skip malformed tier polygon cleanly
          }
        }
      }

      if (bodyTris.length > 0) {
        meshes.push({
          name: `Insert_${slotTag}_FoamBody`,
          colorHex: '#334155',
          partGroup: 'insert-foam-body',
          doubleSided: false,
          tris: bodyTris,
        });
      }
      if (floorTris.length > 0) {
        meshes.push({
          name: `Insert_${slotTag}_FoamFloor`,
          colorHex: '#1e293b',
          partGroup: 'insert-foam-floor',
          doubleSided: false,
          tris: floorTris,
        });
      }
    }

    if (meshes.length > 0) {
      builtSlots.push({
        slotIndex: slot.slotIndex,
        name: `InsertSlot_${slotTag}`,
        meshes,
      });
    }
  }

  return builtSlots;
}

function getSlotTransformForScene(
  scene: ReturnType<typeof buildBox3DScene>,
  slotIndex: number
): Mat4 {
  if (scene.drawerCavityTransforms && scene.drawerCavityTransforms.length > 0) {
    return scene.drawerCavityTransforms[slotIndex] ?? scene.drawerCavityTransforms[0];
  }
  return scene.cavityRootTransform;
}

function buildAnimationSamples(
  mode: GlbAnimationMode,
  durationSec: number,
  fps: number
): { times: number[]; progresses: number[]; clipName: string } {
  const safeDur = Math.max(1, Math.min(20, durationSec));
  const safeFps = Math.max(12, Math.min(60, fps));
  const totalSteps = Math.max(12, Math.round(safeDur * safeFps));
  const times: number[] = [];
  const progresses: number[] = [];

  for (let i = 0; i <= totalSteps; i++) {
    const u = i / totalSteps;
    times.push(Number((u * safeDur).toFixed(4)));

    if (mode === 'fold') {
      progresses.push(easeInOut(u) * 100);
    } else if (mode === 'unfold') {
      progresses.push((1 - easeInOut(u)) * 100);
    } else {
      // 'unfold-fold': 0% flat -> fold to 100% -> brief hold -> unfold back to 0%
      if (u < 0.42) {
        progresses.push(easeInOut(u / 0.42) * 100);
      } else if (u < 0.58) {
        progresses.push(100);
      } else {
        progresses.push((1 - easeInOut((u - 0.58) / 0.42)) * 100);
      }
    }
  }

  const clipName =
    mode === 'fold'
      ? 'Box_Fold'
      : mode === 'unfold'
        ? 'Box_Unfold'
        : 'Box_Unfold_Fold_Loop';

  return { times, progresses, clipName };
}

/**
 * Exports the 3D box assembly as a self-contained glTF 2.0 Binary (.glb) file with:
 * - Full embedded wrap artwork PNGs (including uploaded photos, image adjustments, text, bands)
 * - Surface PBR finish maps (metallicRoughness, normal with ink relief, KHR_materials_clearcoat, KHR_materials_sheen)
 * - Clear PET window film and cord handles + brass grommets
 * - Optional Blender-ready Fold / Unfold TRS keyframe animation imported natively on the Blender timeline
 */
export function exportToGlb(
  params: BoxParams,
  simProgressOrOptions: number | ExportGlbOptions = 100,
  legacyScaleMode: Model3DScale = 'meters'
): {
  buffer: Uint8Array;
  previewText: string;
  triangleCount: number;
  vertexCount: number;
  objectCount: number;
  byteLength: number;
  texturedTargets: string[];
  insertObjectCount: number;
  animationClipName?: string;
} {
  const opts: ExportGlbOptions =
    typeof simProgressOrOptions === 'number'
      ? { simProgress: simProgressOrOptions, scaleMode: legacyScaleMode }
      : simProgressOrOptions;

  const simProgress = opts.simProgress ?? 100;
  const scaleMode = opts.scaleMode ?? 'millimeters';
  const unitScale = resolveModel3DUnitScale(scaleMode, opts.customScaleFactor);
  const scaleSummary = formatModel3DScaleSummary(scaleMode, opts.customScaleFactor);
  const includeWrap = opts.includeWrapArtwork !== false;
  const includeInserts = opts.includeInserts !== false;
  const builtInsertSlots = includeInserts
    ? buildInsertSlots(params, opts.inserts, unitScale)
    : [];
  const prebakedWraps = includeWrap ? opts.prebakedWraps : undefined;
  const prebakedBoard = opts.prebakedBoard ?? null;
  const surface = { ...DEFAULT_GLB_SURFACE_SETTINGS, ...(opts.surfaceSettings ?? {}) };
  const animMode: GlbAnimationMode = opts.animationMode ?? 'none';
  const animDuration = opts.animationDurationSec ?? 4.0;
  const animFps = opts.animationFps ?? 24;
  const showFlapsHighlight = opts.showFlapsHighlight ?? false;

  const hasWrapTarget = (t: WrapTargetId) => Boolean(prebakedWraps && prebakedWraps.has(t));

  // Binary buffer packing helpers
  const binChunks: Uint8Array[] = [];
  let binOffset = 0;

  interface BufferViewEntry {
    buffer: number;
    byteOffset: number;
    byteLength: number;
    target?: number;
  }
  const bufferViews: BufferViewEntry[] = [];

  const appendAlignedBytes = (bytes: Uint8Array, target?: number): number => {
    const viewIndex = bufferViews.length;
    const entry: BufferViewEntry = {
      buffer: 0,
      byteOffset: binOffset,
      byteLength: bytes.byteLength,
    };
    if (target !== undefined) entry.target = target;
    bufferViews.push(entry);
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

  interface AccessorEntry {
    bufferView: number;
    componentType: number;
    count: number;
    type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4';
    min?: number[];
    max?: number[];
  }
  const accessors: AccessorEntry[] = [];

  // Textures & images
  const gltfImages: Array<{ name: string; bufferView: number; mimeType: string }> = [];
  const gltfTextures: Array<{ sampler: number; source: number }> = [];
  const gltfSamplers: Array<{
    magFilter: number;
    minFilter: number;
    wrapS: number;
    wrapT: number;
  }> = [
    // Sampler 0: Wrap artwork (CLAMP_TO_EDGE so panel edges never bleed)
    { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 },
    // Sampler 1: Tileable board micro-grain (REPEAT)
    { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 },
  ];

  const addPngTexture = (name: string, bytes: Uint8Array, samplerIndex: number): number => {
    const bv = appendAlignedBytes(bytes);
    const imgIdx = gltfImages.length;
    gltfImages.push({ name, bufferView: bv, mimeType: 'image/png' });
    const texIdx = gltfTextures.length;
    gltfTextures.push({ sampler: samplerIndex, source: imgIdx });
    return texIdx;
  };

  const extensionsUsed = new Set<string>();
  const gltfMaterials: Array<Record<string, unknown>> = [];

  // Shared board PBR textures if baked
  const boardMrTex = prebakedBoard
    ? addPngTexture('Board_MetallicRoughness', prebakedBoard.roughnessPng, 1)
    : undefined;
  const boardNormalTex = prebakedBoard
    ? addPngTexture('Board_Normal', prebakedBoard.normalPng, 1)
    : undefined;

  // Solid / board / insert materials cache
  const solidMatMap = new Map<string, number>();
  const getSolidMaterialIndex = (
    colorHex: string,
    partGroup: string,
    doubleSided = false
  ): number => {
    const key = `${partGroup}_${colorHex}_${doubleSided ? 'ds' : 'ss'}`;
    const existing = solidMatMap.get(key);
    if (existing !== undefined) return existing;
    const idx = gltfMaterials.length;
    solidMatMap.set(key, idx);
    const isFoam = partGroup === 'insert-foam-body' || partGroup === 'insert-foam-floor';
    const pbr: Record<string, unknown> = {
      baseColorFactor: hexToLinearSrgb(colorHex),
      metallicFactor: 0.0,
      roughnessFactor: isFoam
        ? partGroup === 'insert-foam-floor'
          ? 0.97
          : 0.96
        : boardMrTex !== undefined
          ? 1.0
          : 0.88,
    };
    if (!isFoam && boardMrTex !== undefined) {
      pbr.metallicRoughnessTexture = { index: boardMrTex, texCoord: 0 };
    }
    const matDef: Record<string, unknown> = {
      name: `Mat_${partGroup}_${colorHex.replace('#', '')}`,
      pbrMetallicRoughness: pbr,
    };
    if (doubleSided) {
      matDef.doubleSided = true;
    }
    if (!isFoam && boardNormalTex !== undefined) {
      matDef.normalTexture = { index: boardNormalTex, texCoord: 0, scale: 0.32 };
    }
    if (isFoam) {
      extensionsUsed.add('KHR_materials_sheen');
      matDef.extensions = {
        KHR_materials_sheen: {
          sheenColorFactor: [0.04, 0.04, 0.045],
          sheenRoughnessFactor: 0.92,
        },
      };
    } else if (surface.paperSheen > 0.02) {
      extensionsUsed.add('KHR_materials_sheen');
      const sh = Math.min(1, surface.paperSheen * 0.72);
      matDef.extensions = {
        KHR_materials_sheen: {
          sheenColorFactor: [Number(sh.toFixed(3)), Number((sh * 0.96).toFixed(3)), Number((sh * 0.9).toFixed(3))],
          sheenRoughnessFactor: 0.72,
        },
      };
    }
    gltfMaterials.push(matDef);
    return idx;
  };

  // Wrap PBR materials (with embedded photo albedo, roughness, normal ink relief, clearcoat, sheen)
  const wrapMatMap = new Map<WrapTargetId, number>();
  const texturedTargets: string[] = [];
  if (prebakedWraps) {
    for (const [targetId, baked] of prebakedWraps.entries()) {
      const baseTex = addPngTexture(`Wrap_${targetId}_Albedo`, baked.baseColorPng, 0);
      const mrTex = addPngTexture(`Wrap_${targetId}_Roughness`, baked.metallicRoughnessPng, 0);
      const normTex = addPngTexture(`Wrap_${targetId}_Normal`, baked.normalPng, 0);
      const isSatin = baked.paperFinish === 'satin';
      const matExt: Record<string, unknown> = {};

      if (baked.clearcoatPng && surface.printGloss > 0.01) {
        const ccTex = addPngTexture(`Wrap_${targetId}_Clearcoat`, baked.clearcoatPng, 0);
        extensionsUsed.add('KHR_materials_clearcoat');
        matExt.KHR_materials_clearcoat = {
          clearcoatFactor: Number(Math.max(isSatin ? 0.1 : 0, surface.printGloss).toFixed(3)),
          clearcoatTexture: { index: ccTex, texCoord: 0 },
          clearcoatRoughnessFactor: Number(
            Math.max(0.045, surface.printRoughness * 0.72).toFixed(3)
          ),
        };
      } else if (isSatin) {
        extensionsUsed.add('KHR_materials_clearcoat');
        matExt.KHR_materials_clearcoat = {
          clearcoatFactor: 0.1,
          clearcoatRoughnessFactor: 0.35,
        };
      }

      const effSheen = isSatin ? surface.paperSheen * 0.25 : surface.paperSheen;
      if (effSheen > 0.02) {
        extensionsUsed.add('KHR_materials_sheen');
        const sh = Math.min(1, effSheen * 0.85);
        matExt.KHR_materials_sheen = {
          sheenColorFactor: [
            Number(sh.toFixed(3)),
            Number((sh * 0.96).toFixed(3)),
            Number((sh * 0.91).toFixed(3)),
          ],
          sheenRoughnessFactor: 0.68,
        };
      }

      const matDef: Record<string, unknown> = {
        name: `Mat_Wrap_${targetId}_${baked.paperFinish}`,
        pbrMetallicRoughness: {
          baseColorTexture: { index: baseTex, texCoord: 0 },
          metallicRoughnessTexture: { index: mrTex, texCoord: 0 },
          metallicFactor: 0.0,
          roughnessFactor: 1.0,
        },
        normalTexture: {
          index: normTex,
          texCoord: 0,
          scale: isSatin ? 0.55 : 0.9,
        },
      };
      if (Object.keys(matExt).length > 0) {
        matDef.extensions = matExt;
      }

      const matIdx = gltfMaterials.length;
      gltfMaterials.push(matDef);
      wrapMatMap.set(targetId, matIdx);
      texturedTargets.push(`${targetId} (${baked.paperFinish}, ${baked.width}×${baked.height})`);
    }
  }

  let windowFilmMatIdx: number | null = null;
  const getWindowFilmMatIdx = (): number => {
    if (windowFilmMatIdx !== null) return windowFilmMatIdx;
    extensionsUsed.add('KHR_materials_clearcoat');
    windowFilmMatIdx = gltfMaterials.length;
    gltfMaterials.push({
      name: 'Mat_PET_WindowFilm',
      alphaMode: 'BLEND',
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [0.78, 0.92, 0.98, 0.16],
        metallicFactor: 0.04,
        roughnessFactor: 0.06,
      },
      extensions: {
        KHR_materials_clearcoat: {
          clearcoatFactor: 1.0,
          clearcoatRoughnessFactor: 0.04,
        },
      },
    });
    return windowFilmMatIdx;
  };

  let grommetMatIdx: number | null = null;
  const getGrommetMatIdx = (): number => {
    if (grommetMatIdx !== null) return grommetMatIdx;
    grommetMatIdx = gltfMaterials.length;
    gltfMaterials.push({
      name: 'Mat_Brass_Grommet',
      pbrMetallicRoughness: {
        baseColorFactor: hexToLinearSrgb('#d4af37'),
        metallicFactor: 0.78,
        roughnessFactor: 0.28,
      },
    });
    return grommetMatIdx;
  };

  interface PackedPrimBuilder {
    positions: number[];
    normals: number[];
    uvs: number[];
    indices: number[];
    min: [number, number, number];
    max: [number, number, number];
    hasUv: boolean;
    materialIndex: number;
  }

  const pushTriToPrim = (prim: PackedPrimBuilder, t: TexturedTri) => {
    const baseVertex = prim.positions.length / 3;
    const pts = [t.a, t.b, t.c];
    const uvs = [t.uvA, t.uvB, t.uvC];
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      prim.positions.push(p.x, p.y, p.z);
      prim.normals.push(t.n.x, t.n.y, t.n.z);
      const uv = uvs[i] ?? [0, 0];
      prim.uvs.push(uv[0], uv[1]);
      if (p.x < prim.min[0]) prim.min[0] = p.x;
      if (p.y < prim.min[1]) prim.min[1] = p.y;
      if (p.z < prim.min[2]) prim.min[2] = p.z;
      if (p.x > prim.max[0]) prim.max[0] = p.x;
      if (p.y > prim.max[1]) prim.max[1] = p.y;
      if (p.z > prim.max[2]) prim.max[2] = p.z;
    }
    prim.indices.push(baseVertex, baseVertex + 1, baseVertex + 2);
  };

  let totalTriangles = 0;
  let totalVertices = 0;

  const gltfMeshes: Array<{
    name: string;
    primitives: Array<{
      attributes: Record<string, number>;
      indices: number;
      material: number;
    }>;
  }> = [];

  const packMeshFromPrims = (name: string, prims: PackedPrimBuilder[]): number => {
    const primEntries: Array<{
      attributes: Record<string, number>;
      indices: number;
      material: number;
    }> = [];

    for (const p of prims) {
      if (p.indices.length === 0) continue;
      const posView = appendAlignedBytes(new Uint8Array(new Float32Array(p.positions).buffer), 34962);
      const posAcc = accessors.length;
      accessors.push({
        bufferView: posView,
        componentType: 5126,
        count: p.positions.length / 3,
        type: 'VEC3',
        min: p.min,
        max: p.max,
      });

      const normView = appendAlignedBytes(new Uint8Array(new Float32Array(p.normals).buffer), 34962);
      const normAcc = accessors.length;
      accessors.push({
        bufferView: normView,
        componentType: 5126,
        count: p.normals.length / 3,
        type: 'VEC3',
      });

      const attrs: Record<string, number> = { POSITION: posAcc, NORMAL: normAcc };
      if (p.hasUv) {
        const uvView = appendAlignedBytes(new Uint8Array(new Float32Array(p.uvs).buffer), 34962);
        const uvAcc = accessors.length;
        accessors.push({
          bufferView: uvView,
          componentType: 5126,
          count: p.uvs.length / 2,
          type: 'VEC2',
        });
        attrs.TEXCOORD_0 = uvAcc;
      }

      const idxView = appendAlignedBytes(new Uint8Array(new Uint32Array(p.indices).buffer), 34963);
      const idxAcc = accessors.length;
      accessors.push({
        bufferView: idxView,
        componentType: 5125,
        count: p.indices.length,
        type: 'SCALAR',
      });

      primEntries.push({ attributes: attrs, indices: idxAcc, material: p.materialIndex });
      totalTriangles += p.indices.length / 3;
      totalVertices += p.positions.length / 3;
    }

    const meshIdx = gltfMeshes.length;
    gltfMeshes.push({ name, primitives: primEntries });
    return meshIdx;
  };

  const buildPrimsForTriangles = (
    tris: TexturedTri[],
    fallbackMatIdx: number,
    filmTris: TexturedTri[] = []
  ): PackedPrimBuilder[] => {
    const map = new Map<number, PackedPrimBuilder>();
    const ensure = (matIdx: number, hasUv: boolean) => {
      let p = map.get(matIdx);
      if (!p) {
        p = {
          positions: [],
          normals: [],
          uvs: [],
          indices: [],
          min: [Infinity, Infinity, Infinity],
          max: [-Infinity, -Infinity, -Infinity],
          hasUv,
          materialIndex: matIdx,
        };
        map.set(matIdx, p);
      } else if (hasUv) {
        p.hasUv = true;
      }
      return p;
    };

    for (const t of tris) {
      const wrapMat = t.wrapTarget ? wrapMatMap.get(t.wrapTarget) : undefined;
      if (wrapMat !== undefined && t.uvA && t.uvB && t.uvC) {
        pushTriToPrim(ensure(wrapMat, true), t);
      } else {
        pushTriToPrim(ensure(fallbackMatIdx, false), t);
      }
    }

    if (filmTris.length > 0) {
      const fMat = getWindowFilmMatIdx();
      for (const ft of filmTris) {
        pushTriToPrim(ensure(fMat, false), ft);
      }
    }
    return Array.from(map.values());
  };

  interface NodeEntry {
    name: string;
    children?: number[];
    mesh?: number;
    translation?: [number, number, number];
    rotation?: [number, number, number, number];
    scale?: [number, number, number];
  }
  const rootName = (params.partNumber || 'RigidBox').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const gltfNodes: NodeEntry[] = [{ name: rootName, children: [] }];
  const gltfAnimations: Array<{
    name: string;
    samplers: Array<{ input: number; interpolation: 'LINEAR' | 'STEP'; output: number }>;
    channels: Array<{ sampler: number; target: { node: number; path: 'translation' | 'rotation' | 'scale' } }>;
  }> = [];

  let exportedObjectCount = 0;
  let insertObjectCount = 0;
  let animationClipName: string | undefined;

  if (animMode === 'none') {
    // Static pose: group slabs by objectName for clean Blender Outliner hierarchy
    const scene = buildBox3DScene(params, simProgress, showFlapsHighlight);
    const objectOrder: string[] = [];
    const objectMap = new Map<string, SlabSpec[]>();
    for (const s of scene.slabs) {
      let list = objectMap.get(s.objectName);
      if (!list) {
        list = [];
        objectMap.set(s.objectName, list);
        objectOrder.push(s.objectName);
      }
      list.push(s);
    }

    for (const objName of objectOrder) {
      const objSlabs = objectMap.get(objName)!;
      const allPrims = new Map<number, PackedPrimBuilder>();
      const mergeInto = (prims: PackedPrimBuilder[]) => {
        for (const p of prims) {
          let dst = allPrims.get(p.materialIndex);
          if (!dst) {
            dst = {
              positions: [],
              normals: [],
              uvs: [],
              indices: [],
              min: [Infinity, Infinity, Infinity],
              max: [-Infinity, -Infinity, -Infinity],
              hasUv: p.hasUv,
              materialIndex: p.materialIndex,
            };
            allPrims.set(p.materialIndex, dst);
          }
          if (p.hasUv) dst.hasUv = true;
          const vOff = dst.positions.length / 3;
          dst.positions.push(...p.positions);
          dst.normals.push(...p.normals);
          dst.uvs.push(...p.uvs);
          for (const idx of p.indices) dst.indices.push(idx + vOff);
          for (let k = 0; k < 3; k++) {
            if (p.min[k] < dst.min[k]) dst.min[k] = p.min[k];
            if (p.max[k] > dst.max[k]) dst.max[k] = p.max[k];
          }
        }
      };

      for (const slab of objSlabs) {
        const tris = tessellateSlabTris(slab, unitScale, {
          localSpace: false,
          showWrapArtwork: includeWrap,
          hasWrapTarget,
        });
        const filmTris = tessellateWindowFilmTris(slab, unitScale, false);
        const fallbackMat = getSolidMaterialIndex(slab.color, slab.partGroup);
        mergeInto(buildPrimsForTriangles(tris, fallbackMat, filmTris));
      }

      const meshIdx = packMeshFromPrims(objName, Array.from(allPrims.values()));
      const nodeIdx = gltfNodes.length;
      gltfNodes.push({ name: objName, mesh: meshIdx });
      gltfNodes[0].children!.push(nodeIdx);
      exportedObjectCount++;
    }

    if (scene.cordHandles && scene.cordHandles.length > 0) {
      const { cords, grommets } = tessellateCordHandles(scene.cordHandles, unitScale);
      cords.forEach((c, idx) => {
        const matIdx = getSolidMaterialIndex(c.color, 'cord');
        const meshIdx = packMeshFromPrims(
          `CordHandle_${idx + 1}`,
          buildPrimsForTriangles(c.tris, matIdx)
        );
        const nodeIdx = gltfNodes.length;
        gltfNodes.push({ name: `CordHandle_${idx + 1}`, mesh: meshIdx });
        gltfNodes[0].children!.push(nodeIdx);
        exportedObjectCount++;
      });
      if (grommets.length > 0) {
        const matIdx = getGrommetMatIdx();
        const meshIdx = packMeshFromPrims(
          'CordGrommets',
          buildPrimsForTriangles(grommets, matIdx)
        );
        const nodeIdx = gltfNodes.length;
        gltfNodes.push({ name: 'CordGrommets', mesh: meshIdx });
        gltfNodes[0].children!.push(nodeIdx);
        exportedObjectCount++;
      }
    }

    // Export paper compartment & foam boolean inserts seated inside cavityRootTransform / drawerCavityTransforms
    for (const slot of builtInsertSlots) {
      const slotMat = getSlotTransformForScene(scene, slot.slotIndex);
      const tMat = new Matrix4();
      const sPos = new Vector3();
      const sQuat = new Quaternion();
      const sScale = new Vector3();
      mat4RowToThree(slotMat, tMat);
      tMat.decompose(sPos, sQuat, sScale);
      sQuat.normalize();

      const slotNodeIdx = gltfNodes.length;
      const slotNode: NodeEntry = {
        name: slot.name,
        children: [],
        translation: [sPos.x * unitScale, sPos.y * unitScale, sPos.z * unitScale],
        rotation: [sQuat.x, sQuat.y, sQuat.z, sQuat.w],
        scale: [sScale.x, sScale.y, sScale.z],
      };
      gltfNodes.push(slotNode);
      gltfNodes[0].children!.push(slotNodeIdx);

      for (const m of slot.meshes) {
        const matIdx = getSolidMaterialIndex(m.colorHex, m.partGroup, m.doubleSided);
        const meshIdx = packMeshFromPrims(m.name, buildPrimsForTriangles(m.tris, matIdx));
        const childIdx = gltfNodes.length;
        gltfNodes.push({ name: m.name, mesh: meshIdx });
        slotNode.children!.push(childIdx);
        exportedObjectCount++;
        insertObjectCount++;
      }
    }
  } else {
    // Animated glTF 2.0 (.glb): per-slab TRS keyframes natively imported by Blender!
    const { times, progresses, clipName } = buildAnimationSamples(animMode, animDuration, animFps);
    animationClipName = clipName;

    const frames = progresses.map((p) => buildBox3DScene(params, p, showFlapsHighlight));

    // Track every unique slab key (`objectName#occurrence`) across all frames
    interface SlabTrack {
      key: string;
      name: string;
      refSlab: SlabSpec;
      refCenter: Vec3;
      refSize: Vec3;
      isBoxSlab: boolean;
      translations: number[];
      rotations: number[];
      scales: number[];
      prevQuat: Quaternion | null;
    }

    const trackMap = new Map<string, SlabTrack>();
    const trackOrder: string[] = [];

    const tmpMat = new Matrix4();
    const tmpOff = new Matrix4();
    const tmpScaleMat = new Matrix4();
    const tmpFinal = new Matrix4();
    const tmpPos = new Vector3();
    const tmpQuat = new Quaternion();
    const tmpScale = new Vector3();

    // First pass: register reference slab geometry (prefer folded pose frame if available)
    const registerOrder = [...frames].reverse();
    for (const f of registerOrder) {
      const seenCounts = new Map<string, number>();
      for (const slab of f.slabs) {
        const occ = seenCounts.get(slab.objectName) ?? 0;
        seenCounts.set(slab.objectName, occ + 1);
        const key = `${slab.objectName}#${occ}`;
        if (trackMap.has(key)) continue;

        const isBoxSlab =
          !slab.poly3D &&
          !(slab.holes && slab.holes.length > 0) &&
          !(slab.rectHoles && slab.rectHoles.length > 0);
        const refCenter: Vec3 = isBoxSlab
          ? {
              x: (slab.x0 + slab.x1) * 0.5,
              y: (slab.y0 + slab.y1) * 0.5,
              z: (slab.z0 + slab.z1) * 0.5,
            }
          : { x: 0, y: 0, z: 0 };
        const refSize: Vec3 = {
          x: Math.max(1e-4, Math.abs(slab.x1 - slab.x0)),
          y: Math.max(1e-4, Math.abs(slab.y1 - slab.y0)),
          z: Math.max(1e-4, Math.abs(slab.z1 - slab.z0)),
        };

        trackMap.set(key, {
          key,
          name: occ === 0 ? slab.objectName : `${slab.objectName}_${occ + 1}`,
          refSlab: slab,
          refCenter,
          refSize,
          isBoxSlab,
          translations: [],
          rotations: [],
          scales: [],
          prevQuat: null,
        });
        trackOrder.push(key);
      }
    }

    // Second pass: sample exact decomposed TRS at every keyframe
    for (let fi = 0; fi < frames.length; fi++) {
      const f = frames[fi];
      const byKey = new Map<string, SlabSpec>();
      const seenCounts = new Map<string, number>();
      for (const slab of f.slabs) {
        const occ = seenCounts.get(slab.objectName) ?? 0;
        seenCounts.set(slab.objectName, occ + 1);
        byKey.set(`${slab.objectName}#${occ}`, slab);
      }

      for (const key of trackOrder) {
        const tr = trackMap.get(key)!;
        const slab = byKey.get(key);

        if (!slab) {
          // Slab not active at this fold phase (e.g. bag gusset facet swap): collapse cleanly via scale=0
          const lastIdx = tr.translations.length - 3;
          const lx = lastIdx >= 0 ? tr.translations[lastIdx] : 0;
          const ly = lastIdx >= 0 ? tr.translations[lastIdx + 1] : 0;
          const lz = lastIdx >= 0 ? tr.translations[lastIdx + 2] : 0;
          const lq = tr.prevQuat ?? new Quaternion();
          tr.translations.push(lx, ly, lz);
          tr.rotations.push(lq.x, lq.y, lq.z, lq.w);
          tr.scales.push(0, 0, 0);
          continue;
        }

        mat4RowToThree(slab.m, tmpMat);

        if (tr.isBoxSlab) {
          const cx = (slab.x0 + slab.x1) * 0.5;
          const cy = (slab.y0 + slab.y1) * 0.5;
          const cz = (slab.z0 + slab.z1) * 0.5;
          const sx = Math.max(1e-4, Math.abs(slab.x1 - slab.x0)) / tr.refSize.x;
          const sy = Math.max(1e-4, Math.abs(slab.y1 - slab.y0)) / tr.refSize.y;
          const sz = Math.max(1e-4, Math.abs(slab.z1 - slab.z0)) / tr.refSize.z;
          tmpOff.makeTranslation(cx, cy, cz);
          tmpScaleMat.makeScale(sx, sy, sz);
          tmpFinal.copy(tmpMat).multiply(tmpOff).multiply(tmpScaleMat);
        } else {
          tmpFinal.copy(tmpMat);
        }

        tmpFinal.decompose(tmpPos, tmpQuat, tmpScale);
        tmpQuat.normalize();
        // Ensure shortest-arc quaternion continuity for smooth Blender interpolation
        if (tr.prevQuat && tr.prevQuat.dot(tmpQuat) < 0) {
          tmpQuat.set(-tmpQuat.x, -tmpQuat.y, -tmpQuat.z, -tmpQuat.w);
        }
        tr.prevQuat = tmpQuat.clone();

        tr.translations.push(
          tmpPos.x * unitScale,
          tmpPos.y * unitScale,
          tmpPos.z * unitScale
        );
        tr.rotations.push(tmpQuat.x, tmpQuat.y, tmpQuat.z, tmpQuat.w);
        tr.scales.push(tmpScale.x, tmpScale.y, tmpScale.z);
      }
    }

    // Pack shared TIME accessor
    const timeView = appendAlignedBytes(new Uint8Array(new Float32Array(times).buffer));
    const timeAcc = accessors.length;
    accessors.push({
      bufferView: timeView,
      componentType: 5126,
      count: times.length,
      type: 'SCALAR',
      min: [times[0]],
      max: [times[times.length - 1]],
    });

    const samplers: Array<{ input: number; interpolation: 'LINEAR' | 'STEP'; output: number }> = [];
    const channels: Array<{
      sampler: number;
      target: { node: number; path: 'translation' | 'rotation' | 'scale' };
    }> = [];

    for (const key of trackOrder) {
      const tr = trackMap.get(key)!;
      const tris = tessellateSlabTris(tr.refSlab, unitScale, {
        localSpace: true,
        localCenter: tr.refCenter,
        showWrapArtwork: includeWrap,
        hasWrapTarget,
      });
      const filmTris = tessellateWindowFilmTris(tr.refSlab, unitScale, true, tr.refCenter);
      const fallbackMat = getSolidMaterialIndex(tr.refSlab.color, tr.refSlab.partGroup);
      const prims = buildPrimsForTriangles(tris, fallbackMat, filmTris);
      const meshIdx = packMeshFromPrims(tr.name, prims);

      const nodeIdx = gltfNodes.length;
      gltfNodes.push({
        name: tr.name,
        mesh: meshIdx,
        translation: [tr.translations[0], tr.translations[1], tr.translations[2]],
        rotation: [tr.rotations[0], tr.rotations[1], tr.rotations[2], tr.rotations[3]],
        scale: [tr.scales[0], tr.scales[1], tr.scales[2]],
      });
      gltfNodes[0].children!.push(nodeIdx);
      exportedObjectCount++;

      // Translation track
      const tView = appendAlignedBytes(new Uint8Array(new Float32Array(tr.translations).buffer));
      const tAcc = accessors.length;
      accessors.push({ bufferView: tView, componentType: 5126, count: times.length, type: 'VEC3' });
      const tSampler = samplers.length;
      samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: tAcc });
      channels.push({ sampler: tSampler, target: { node: nodeIdx, path: 'translation' } });

      // Rotation track
      const rView = appendAlignedBytes(new Uint8Array(new Float32Array(tr.rotations).buffer));
      const rAcc = accessors.length;
      accessors.push({ bufferView: rView, componentType: 5126, count: times.length, type: 'VEC4' });
      const rSampler = samplers.length;
      samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: rAcc });
      channels.push({ sampler: rSampler, target: { node: nodeIdx, path: 'rotation' } });

      // Scale track (for slight kerf expansion + bag facet swap visibility)
      let scaleChanges = false;
      for (let i = 3; i < tr.scales.length; i += 3) {
        if (
          Math.abs(tr.scales[i] - tr.scales[0]) > 1e-4 ||
          Math.abs(tr.scales[i + 1] - tr.scales[1]) > 1e-4 ||
          Math.abs(tr.scales[i + 2] - tr.scales[2]) > 1e-4
        ) {
          scaleChanges = true;
          break;
        }
      }
      if (scaleChanges) {
        const sView = appendAlignedBytes(new Uint8Array(new Float32Array(tr.scales).buffer));
        const sAcc = accessors.length;
        accessors.push({ bufferView: sView, componentType: 5126, count: times.length, type: 'VEC3' });
        const sSampler = samplers.length;
        samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: sAcc });
        channels.push({ sampler: sSampler, target: { node: nodeIdx, path: 'scale' } });
      }
    }

    // Export bag cord handles synced to their visible frames (scale 0 when flat/absent)
    const foldedFrame = frames.reduce(
      (best, f) =>
        (f.cordHandles?.length ?? 0) > (best.cordHandles?.length ?? 0) ? f : best,
      frames[0]
    );
    if (foldedFrame.cordHandles && foldedFrame.cordHandles.length > 0) {
      const { cords, grommets } = tessellateCordHandles(foldedFrame.cordHandles, unitScale);
      const cordScaleVals: number[] = [];
      for (const f of frames) {
        const present = f.cordHandles && f.cordHandles.length > 0 ? 1 : 0;
        cordScaleVals.push(present, present, present);
      }
      const cView = appendAlignedBytes(new Uint8Array(new Float32Array(cordScaleVals).buffer));
      const cAcc = accessors.length;
      accessors.push({ bufferView: cView, componentType: 5126, count: times.length, type: 'VEC3' });
      const cSampler = samplers.length;
      samplers.push({ input: timeAcc, interpolation: 'STEP', output: cAcc });

      cords.forEach((c, idx) => {
        const matIdx = getSolidMaterialIndex(c.color, 'cord');
        const meshIdx = packMeshFromPrims(
          `CordHandle_${idx + 1}`,
          buildPrimsForTriangles(c.tris, matIdx)
        );
        const nodeIdx = gltfNodes.length;
        gltfNodes.push({
          name: `CordHandle_${idx + 1}`,
          mesh: meshIdx,
          scale: [cordScaleVals[0], cordScaleVals[1], cordScaleVals[2]],
        });
        gltfNodes[0].children!.push(nodeIdx);
        channels.push({ sampler: cSampler, target: { node: nodeIdx, path: 'scale' } });
        exportedObjectCount++;
      });
      if (grommets.length > 0) {
        const matIdx = getGrommetMatIdx();
        const meshIdx = packMeshFromPrims(
          'CordGrommets',
          buildPrimsForTriangles(grommets, matIdx)
        );
        const nodeIdx = gltfNodes.length;
        gltfNodes.push({
          name: 'CordGrommets',
          mesh: meshIdx,
          scale: [cordScaleVals[0], cordScaleVals[1], cordScaleVals[2]],
        });
        gltfNodes[0].children!.push(nodeIdx);
        channels.push({ sampler: cSampler, target: { node: nodeIdx, path: 'scale' } });
        exportedObjectCount++;
      }
    }

    // Export paper compartment & foam inserts animated along cavityRootTransform / drawerCavityTransforms
    for (const slot of builtInsertSlots) {
      const translations: number[] = [];
      const rotations: number[] = [];
      const scales: number[] = [];
      let prevQ: Quaternion | null = null;

      for (const f of frames) {
        const slotMat = getSlotTransformForScene(f, slot.slotIndex);
        mat4RowToThree(slotMat, tmpMat);
        tmpMat.decompose(tmpPos, tmpQuat, tmpScale);
        tmpQuat.normalize();
        if (prevQ && prevQ.dot(tmpQuat) < 0) {
          tmpQuat.set(-tmpQuat.x, -tmpQuat.y, -tmpQuat.z, -tmpQuat.w);
        }
        prevQ = tmpQuat.clone();

        translations.push(
          tmpPos.x * unitScale,
          tmpPos.y * unitScale,
          tmpPos.z * unitScale
        );
        rotations.push(tmpQuat.x, tmpQuat.y, tmpQuat.z, tmpQuat.w);
        scales.push(tmpScale.x, tmpScale.y, tmpScale.z);
      }

      const slotNodeIdx = gltfNodes.length;
      const slotNode: NodeEntry = {
        name: slot.name,
        children: [],
        translation: [translations[0], translations[1], translations[2]],
        rotation: [rotations[0], rotations[1], rotations[2], rotations[3]],
        scale: [scales[0], scales[1], scales[2]],
      };
      gltfNodes.push(slotNode);
      gltfNodes[0].children!.push(slotNodeIdx);

      for (const m of slot.meshes) {
        const matIdx = getSolidMaterialIndex(m.colorHex, m.partGroup, m.doubleSided);
        const meshIdx = packMeshFromPrims(m.name, buildPrimsForTriangles(m.tris, matIdx));
        const childIdx = gltfNodes.length;
        gltfNodes.push({ name: m.name, mesh: meshIdx });
        slotNode.children!.push(childIdx);
        exportedObjectCount++;
        insertObjectCount++;
      }

      const itView = appendAlignedBytes(new Uint8Array(new Float32Array(translations).buffer));
      const itAcc = accessors.length;
      accessors.push({ bufferView: itView, componentType: 5126, count: times.length, type: 'VEC3' });
      const itSampler = samplers.length;
      samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: itAcc });
      channels.push({ sampler: itSampler, target: { node: slotNodeIdx, path: 'translation' } });

      const irView = appendAlignedBytes(new Uint8Array(new Float32Array(rotations).buffer));
      const irAcc = accessors.length;
      accessors.push({ bufferView: irView, componentType: 5126, count: times.length, type: 'VEC4' });
      const irSampler = samplers.length;
      samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: irAcc });
      channels.push({ sampler: irSampler, target: { node: slotNodeIdx, path: 'rotation' } });

      let slotScaleChanges = false;
      for (let i = 3; i < scales.length; i += 3) {
        if (
          Math.abs(scales[i] - scales[0]) > 1e-4 ||
          Math.abs(scales[i + 1] - scales[1]) > 1e-4 ||
          Math.abs(scales[i + 2] - scales[2]) > 1e-4
        ) {
          slotScaleChanges = true;
          break;
        }
      }
      if (slotScaleChanges) {
        const isView = appendAlignedBytes(new Uint8Array(new Float32Array(scales).buffer));
        const isAcc = accessors.length;
        accessors.push({ bufferView: isView, componentType: 5126, count: times.length, type: 'VEC3' });
        const isSampler = samplers.length;
        samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: isAcc });
        channels.push({ sampler: isSampler, target: { node: slotNodeIdx, path: 'scale' } });
      }
    }

    gltfAnimations.push({
      name: clipName,
      samplers,
      channels,
    });
  }

  const gltfJsonObj: Record<string, unknown> = {
    asset: {
      version: '2.0',
      generator: 'FormaCAD Rigid Box Engine (PBR + Wrap + Blender Animation)',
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
    buffers: [{ byteLength: binOffset }],
  };

  if (gltfImages.length > 0) {
    gltfJsonObj.samplers = gltfSamplers;
    gltfJsonObj.images = gltfImages;
    gltfJsonObj.textures = gltfTextures;
  }
  if (extensionsUsed.size > 0) {
    gltfJsonObj.extensionsUsed = Array.from(extensionsUsed);
  }
  if (gltfAnimations.length > 0) {
    gltfJsonObj.animations = gltfAnimations;
  }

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
    out[20 + rawJsonBytes.byteLength + i] = 0x20;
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

  const wrapSummary =
    texturedTargets.length > 0 ? texturedTargets.join(', ') : 'Solid board colors only';
  const animSummary = animationClipName
    ? `${animationClipName} (${animDuration.toFixed(1)}s @ ${animFps} fps)`
    : `Static pose (${Math.round(simProgress)}%)`;

  return {
    buffer: out,
    previewText: `// Binary glTF 2.0 (.glb) Container
// Size: ${(totalByteLength / 1024).toFixed(1)} KB | Scale: ${scaleSummary.detailLabel}
// Wrap PBR Surfaces: ${wrapSummary}
// Inserts Included: ${insertObjectCount > 0 ? `${insertObjectCount} mesh${insertObjectCount > 1 ? 'es' : ''}` : 'None'}
// Surface Finish: Sheen ${surface.paperSheen.toFixed(2)} | Print Gloss ${surface.printGloss.toFixed(2)} | Roughness ${surface.printRoughness.toFixed(2)} | Relief ${surface.printRelief.toFixed(2)}
// Animation: ${animSummary}
// Embedded JSON Manifest:
${jsonPretty}`,
    triangleCount: totalTriangles,
    vertexCount: totalVertices,
    objectCount: exportedObjectCount,
    byteLength: totalByteLength,
    texturedTargets,
    insertObjectCount,
    animationClipName,
  };
}

/**
 * Exports the 3D box assembly as a standard Wavefront OBJ (.obj) mesh
 * grouped by component (`o <part>`), with UVs (`vt`) and material slots (`usemtl`).
 */
export function exportToObj(
  params: BoxParams,
  simProgressOrOptions: number | ExportObjOptions = 100,
  legacyScaleMode: Model3DScale = 'meters'
): {
  content: string;
  triangleCount: number;
  vertexCount: number;
  objectCount: number;
} {
  const opts: ExportObjOptions =
    typeof simProgressOrOptions === 'number'
      ? { simProgress: simProgressOrOptions, scaleMode: legacyScaleMode }
      : simProgressOrOptions;

  const simProgress = opts.simProgress ?? 100;
  const scaleMode = opts.scaleMode ?? 'millimeters';
  const unitScale = resolveModel3DUnitScale(scaleMode, opts.customScaleFactor);
  const scaleSummary = formatModel3DScaleSummary(scaleMode, opts.customScaleFactor);
  const decimals = unitScale < 0.01 ? 6 : unitScale < 0.1 ? 5 : 3;
  const includeWrap = opts.includeWrapArtwork !== false;
  const showFlapsHighlight = opts.showFlapsHighlight ?? false;
  const availableTargets = new Set(getAvailableWrapTargets(params.style).map((t) => t.id));
  const hasWrapTarget = (t: WrapTargetId) => includeWrap && availableTargets.has(t);

  const scene = buildBox3DScene(params, simProgress, showFlapsHighlight);

  const objectOrder: string[] = [];
  const objectMap = new Map<string, SlabSpec[]>();
  for (const s of scene.slabs) {
    let list = objectMap.get(s.objectName);
    if (!list) {
      list = [];
      objectMap.set(s.objectName, list);
      objectOrder.push(s.objectName);
    }
    list.push(s);
  }

  const lines: string[] = [
    `# FormaCAD Rigid Box 3D Export (Wavefront OBJ with UVs)`,
    `# Part: ${params.partName} (${params.partNumber})`,
    `# Style: ${params.style.toUpperCase()} | Fold State: ${Math.round(simProgress)}%`,
    `# Scale: ${scaleSummary.detailLabel}`,
    `# Tip: Use GLB export to embed full wrap photos, PBR surface finishes & fold animation.`,
    ``,
  ];

  let globalV = 1;
  let globalVt = 1;
  let globalN = 1;
  let totalTriangles = 0;
  let totalVertices = 0;
  let currentMtl = '';

  const emitTris = (tris: TexturedTri[], fallbackMtl: string) => {
    for (const t of tris) {
      const mtl = t.wrapTarget ? `Mat_Wrap_${t.wrapTarget}` : fallbackMtl;
      if (mtl !== currentMtl) {
        lines.push(`usemtl ${mtl}`);
        currentMtl = mtl;
      }
      const vStart = globalV;
      for (const p of [t.a, t.b, t.c]) {
        lines.push(`v ${p.x.toFixed(decimals)} ${p.y.toFixed(decimals)} ${p.z.toFixed(decimals)}`);
        globalV++;
        totalVertices++;
      }
      const hasUv = Boolean(t.uvA && t.uvB && t.uvC);
      const vtStart = globalVt;
      if (hasUv && t.uvA && t.uvB && t.uvC) {
        // OBJ UV origin is bottom-left while wrap canvas origin is top-left -> flip V
        for (const uv of [t.uvA, t.uvB, t.uvC]) {
          lines.push(`vt ${uv[0].toFixed(5)} ${(1 - uv[1]).toFixed(5)}`);
          globalVt++;
        }
      }
      lines.push(`vn ${t.n.x.toFixed(5)} ${t.n.y.toFixed(5)} ${t.n.z.toFixed(5)}`);
      const nIdx = globalN++;
      if (hasUv) {
        lines.push(
          `f ${vStart}/${vtStart}/${nIdx} ${vStart + 1}/${vtStart + 1}/${nIdx} ${vStart + 2}/${vtStart + 2}/${nIdx}`
        );
      } else {
        lines.push(`f ${vStart}//${nIdx} ${vStart + 1}//${nIdx} ${vStart + 2}//${nIdx}`);
      }
      totalTriangles++;
    }
  };

  for (const objName of objectOrder) {
    lines.push(`o ${objName}`);
    currentMtl = '';
    for (const slab of objectMap.get(objName)!) {
      const tris = tessellateSlabTris(slab, unitScale, {
        localSpace: false,
        showWrapArtwork: includeWrap,
        hasWrapTarget,
      });
      emitTris(tris, `Mat_${slab.partGroup}`);
      const filmTris = tessellateWindowFilmTris(slab, unitScale, false);
      if (filmTris.length > 0) emitTris(filmTris, 'Mat_PET_WindowFilm');
    }
    lines.push('');
  }

  if (scene.cordHandles && scene.cordHandles.length > 0) {
    const { cords, grommets } = tessellateCordHandles(scene.cordHandles, unitScale);
    cords.forEach((c, idx) => {
      lines.push(`o CordHandle_${idx + 1}`);
      currentMtl = '';
      emitTris(c.tris, 'Mat_Cord');
      lines.push('');
    });
    if (grommets.length > 0) {
      lines.push(`o CordGrommets`);
      currentMtl = '';
      emitTris(grommets, 'Mat_Brass_Grommet');
      lines.push('');
    }
  }

  const objInsertSlots =
    opts.includeInserts !== false ? buildInsertSlots(params, opts.inserts, 1.0) : [];
  let objInsertCount = 0;
  for (const slot of objInsertSlots) {
    const slotMat = getSlotTransformForScene(scene, slot.slotIndex);
    for (const m of slot.meshes) {
      lines.push(`o ${m.name}`);
      currentMtl = '';
      const worldTris = m.tris.map((t) => {
        const a = transformPoint(slotMat, t.a);
        const b = transformPoint(slotMat, t.b);
        const c = transformPoint(slotMat, t.c);
        const sa = { x: a.x * unitScale, y: a.y * unitScale, z: a.z * unitScale };
        const sb = { x: b.x * unitScale, y: b.y * unitScale, z: b.z * unitScale };
        const sc = { x: c.x * unitScale, y: c.y * unitScale, z: c.z * unitScale };
        return { a: sa, b: sb, c: sc, n: computeTriNormal(sa, sb, sc) };
      });
      emitTris(worldTris, `Mat_${m.partGroup}`);
      lines.push('');
      objInsertCount++;
    }
  }

  return {
    content: lines.join('\n'),
    triangleCount: totalTriangles,
    vertexCount: totalVertices,
    objectCount: objectOrder.length + objInsertCount,
  };
}
