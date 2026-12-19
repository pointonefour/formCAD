import * as THREE from 'three';

export interface PaperPbrTextureSet {
  boardRoughness: THREE.CanvasTexture;
  boardBump: THREE.CanvasTexture;
  paperRoughness: THREE.CanvasTexture;
  paperBump: THREE.CanvasTexture;
  satinRoughness: THREE.CanvasTexture;
  satinBump: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawWrappedStroke(
  ctx: CanvasRenderingContext2D,
  size: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): void {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      ctx.beginPath();
      ctx.moveTo(x0 + ox * size, y0 + oy * size);
      ctx.lineTo(x1 + ox * size, y1 + oy * size);
      ctx.stroke();
    }
  }
}

function makeLinearRepeatTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createGrainCanvas(opts: {
  size: number;
  seed: number;
  baseVal: number;
  noiseAmp: number;
  fiberCount: number;
  fiberLength: [number, number];
  fiberWidth: [number, number];
  fiberAlpha: number;
  directionalBias?: boolean;
  speckleCount?: number;
  speckleAlpha?: number;
}): HTMLCanvasElement {
  const {
    size,
    seed,
    baseVal,
    noiseAmp,
    fiberCount,
    fiberLength,
    fiberWidth,
    fiberAlpha,
    directionalBias = false,
    speckleCount = 0,
    speckleAlpha = 0.08,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rng = mulberry32(seed);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  // Base subtle pulp variation
  for (let i = 0; i < size * size; i++) {
    const n = (rng() - 0.5) * 2 * noiseAmp;
    const v = Math.max(0, Math.min(255, Math.round(baseVal + n)));
    const p = i * 4;
    d[p] = v;
    d[p + 1] = v;
    d[p + 2] = v;
    d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Seamless cellulose fibers
  ctx.lineCap = 'round';
  for (let i = 0; i < fiberCount; i++) {
    const x0 = rng() * size;
    const y0 = rng() * size;
    const angle = directionalBias
      ? (rng() < 0.72 ? (rng() - 0.5) * 0.45 : rng() * Math.PI * 2)
      : rng() * Math.PI * 2;
    const len = fiberLength[0] + rng() * (fiberLength[1] - fiberLength[0]);
    const x1 = x0 + Math.cos(angle) * len;
    const y1 = y0 + Math.sin(angle) * len;
    const light = rng() > 0.48;
    const lum = light ? Math.min(255, baseVal + 24) : Math.max(0, baseVal - 26);
    const alpha = fiberAlpha * (0.5 + rng() * 0.5);
    ctx.strokeStyle = `rgba(${lum},${lum},${lum},${alpha.toFixed(3)})`;
    ctx.lineWidth = fiberWidth[0] + rng() * (fiberWidth[1] - fiberWidth[0]);
    drawWrappedStroke(ctx, size, x0, y0, x1, y1);
  }

  // Subtle recycled kraft/greyboard pulp flecks
  for (let i = 0; i < speckleCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.5 + rng() * 1.15;
    const dark = rng() > 0.3;
    const lum = dark ? Math.max(0, baseVal - 42) : Math.min(255, baseVal + 20);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},${(speckleAlpha * (0.45 + rng() * 0.55)).toFixed(3)})`;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        ctx.beginPath();
        ctx.arc(x + ox * size, y + oy * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return canvas;
}

/**
 * Generates seamless tileable linear roughness & bump CanvasTextures
 * calibrated for rigid greyboard/cardboard, uncoated paper, and satin wrap stock.
 */
export function createPaperPbrTextures(anisotropy = 4): PaperPbrTextureSet {
  const size = 256;
  const maxAniso = Math.max(1, Math.min(8, anisotropy));

  // Rigid Greyboard / Kraft Cardboard: smooth matte roughness ~0.85–0.94 with subtle grain
  const boardRoughCanvas = createGrainCanvas({
    size,
    seed: 104729,
    baseVal: 229,
    noiseAmp: 6,
    fiberCount: 280,
    fiberLength: [10, 30],
    fiberWidth: [0.8, 1.8],
    fiberAlpha: 0.08,
    directionalBias: true,
    speckleCount: 45,
    speckleAlpha: 0.05,
  });
  const boardBumpCanvas = createGrainCanvas({
    size,
    seed: 224737,
    baseVal: 128,
    noiseAmp: 5,
    fiberCount: 300,
    fiberLength: [10, 28],
    fiberWidth: [0.9, 1.8],
    fiberAlpha: 0.09,
    directionalBias: true,
    speckleCount: 40,
    speckleAlpha: 0.05,
  });

  // Uncoated Paper / Cardstock: velvet matte roughness ~0.82–0.90 with gentle tooth
  const paperRoughCanvas = createGrainCanvas({
    size,
    seed: 350377,
    baseVal: 220,
    noiseAmp: 5,
    fiberCount: 200,
    fiberLength: [6, 18],
    fiberWidth: [0.7, 1.4],
    fiberAlpha: 0.06,
    speckleCount: 18,
    speckleAlpha: 0.03,
  });
  const paperBumpCanvas = createGrainCanvas({
    size,
    seed: 479909,
    baseVal: 128,
    noiseAmp: 4,
    fiberCount: 220,
    fiberLength: [6, 16],
    fiberWidth: [0.7, 1.3],
    fiberAlpha: 0.06,
    speckleCount: 16,
    speckleAlpha: 0.03,
  });

  // Satin Coated Wrap Paper: smooth calendered roughness ~0.40–0.48
  const satinRoughCanvas = createGrainCanvas({
    size,
    seed: 611953,
    baseVal: 112,
    noiseAmp: 3,
    fiberCount: 80,
    fiberLength: [8, 20],
    fiberWidth: [0.6, 1.1],
    fiberAlpha: 0.03,
  });
  const satinBumpCanvas = createGrainCanvas({
    size,
    seed: 746773,
    baseVal: 128,
    noiseAmp: 2,
    fiberCount: 80,
    fiberLength: [8, 18],
    fiberWidth: [0.6, 1.0],
    fiberAlpha: 0.03,
  });

  const boardRoughness = makeLinearRepeatTexture(boardRoughCanvas, maxAniso);
  const boardBump = makeLinearRepeatTexture(boardBumpCanvas, maxAniso);
  const paperRoughness = makeLinearRepeatTexture(paperRoughCanvas, maxAniso);
  const paperBump = makeLinearRepeatTexture(paperBumpCanvas, maxAniso);
  const satinRoughness = makeLinearRepeatTexture(satinRoughCanvas, maxAniso);
  const satinBump = makeLinearRepeatTexture(satinBumpCanvas, maxAniso);

  return {
    boardRoughness,
    boardBump,
    paperRoughness,
    paperBump,
    satinRoughness,
    satinBump,
    dispose: () => {
      boardRoughness.dispose();
      boardBump.dispose();
      paperRoughness.dispose();
      paperBump.dispose();
      satinRoughness.dispose();
      satinBump.dispose();
    },
  };
}
