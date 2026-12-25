import * as THREE from 'three';

export interface PaperPbrTextureSet {
  boardRoughness: THREE.DataTexture;
  boardNormal: THREE.DataTexture;
  paperRoughness: THREE.DataTexture;
  paperNormal: THREE.DataTexture;
  kraftRoughness: THREE.DataTexture;
  kraftNormal: THREE.DataTexture;
  linenRoughness: THREE.DataTexture;
  linenNormal: THREE.DataTexture;
  satinRoughness: THREE.DataTexture;
  satinNormal: THREE.DataTexture;
  dispose: () => void;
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

/**
 * Tileable periodic 2D value noise evaluated on a power-of-two lattice.
 */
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

  const hash = (x: number, y: number) => {
    let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return ((h >>> 0) & 0xffffff) / 0x1000000;
  };

  const n00 = hash(x0, y0);
  const n10 = hash(x1, y0);
  const n01 = hash(x0, y1);
  const n11 = hash(x1, y1);

  const nx0 = n00 + (n10 - n00) * fx;
  const nx1 = n01 + (n11 - n01) * fx;
  return (nx0 + (nx1 - nx0) * fy) * 2 - 1;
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

interface FieldOptions {
  size: number;
  seed: number;
  baseRoughness: number;
  roughnessVar: number;
  octaves: Array<{ periodX: number; periodY: number; weight: number }>;
  grainAmp: number;
  fleckCount?: number;
  fiberCount?: number;
  fiberLenRange?: [number, number];
  weaveFreq?: number;
  weaveAmp?: number;
  normalStrength: number;
  channel: 0 | 1;
}

function bakeHeightToPair(
  height: Float32Array,
  size: number,
  baseRoughness: number,
  roughnessVar: number,
  normalStrength: number,
  channel: 0 | 1,
  anisotropy: number
): { roughness: THREE.DataTexture; normal: THREE.DataTexture } {
  const roughData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    const ym2 = (y - 2) & mask;
    const yp2 = (y + 2) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const xm2 = (x - 2) & mask;
      const xp2 = (x + 2) & mask;
      const idx = y * size + x;
      const p = idx * 4;

      const rVal = Math.max(
        0.08,
        Math.min(0.99, baseRoughness + height[idx] * roughnessVar)
      );
      const rByte = Math.round(rVal * 255);
      roughData[p] = rByte;
      roughData[p + 1] = rByte;
      roughData[p + 2] = rByte;
      roughData[p + 3] = 255;

      // Sobel-weighted central difference for cleaner, aliasing-free surface normals
      const dX =
        (height[y * size + xm] - height[y * size + xp]) * 0.72 +
        (height[ym * size + xm] - height[ym * size + xp]) * 0.14 +
        (height[yp * size + xm] - height[yp * size + xp]) * 0.14 +
        (height[y * size + xm2] - height[y * size + xp2]) * 0.22;
      const dY =
        (height[ym * size + x] - height[yp * size + x]) * 0.72 +
        (height[ym * size + xm] - height[yp * size + xm]) * 0.14 +
        (height[ym * size + xp] - height[yp * size + xp]) * 0.14 +
        (height[ym2 * size + x] - height[yp2 * size + x]) * 0.22;

      const nx = dX * normalStrength;
      const ny = dY * normalStrength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      normalData[p] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normalData[p + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normalData[p + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normalData[p + 3] = 255;
    }
  }

  const configureTex = (data: Uint8Array) => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = anisotropy;
    tex.channel = channel;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    roughness: configureTex(roughData),
    normal: configureTex(normalData),
  };
}

function createSeamlessPaperPair(
  opts: FieldOptions,
  anisotropy: number
): { roughness: THREE.DataTexture; normal: THREE.DataTexture } {
  const {
    size,
    seed,
    baseRoughness,
    roughnessVar,
    octaves,
    grainAmp,
    fleckCount = 0,
    fiberCount = 0,
    fiberLenRange = [6, 18],
    weaveFreq = 0,
    weaveAmp = 0,
    normalStrength,
    channel,
  } = opts;

  const height = new Float32Array(size * size);
  let weightSum = 0;
  for (const oct of octaves) weightSum += oct.weight;
  const invWeight = weightSum > 0 ? 1 / weightSum : 1;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let val = 0;
      for (let o = 0; o < octaves.length; o++) {
        const oct = octaves[o];
        val += samplePeriodicNoise(u, v, oct.periodX, oct.periodY, seed + o * 7919) * oct.weight;
      }
      val *= invWeight;

      // Optional woven orthogonal thread embossing (seamless periodic linen)
      if (weaveFreq > 0 && weaveAmp > 0) {
        const phaseU = u * weaveFreq * Math.PI * 2;
        const phaseV = v * weaveFreq * Math.PI * 2;
        const cellU = Math.floor(u * weaveFreq);
        const cellV = Math.floor(v * weaveFreq);
        const overUnder = (cellU + cellV) & 1;
        const warp = Math.pow(Math.abs(Math.sin(phaseU * 0.5)), 0.72);
        const weft = Math.pow(Math.abs(Math.sin(phaseV * 0.5)), 0.72);
        const weaveHeight = overUnder ? warp * 0.7 + weft * 0.3 : weft * 0.7 + warp * 0.3;
        val = val * 0.35 + (weaveHeight * 2 - 1) * weaveAmp;
      }

      const micro = (hash2D(x, y, size, seed + 997) - 0.5) * grainAmp;
      height[y * size + x] = val + micro;
    }
  }

  // Soft Gaussian cellulose flecks (seamless wrap)
  if (fleckCount > 0) {
    const rng = mulberry32(seed + 4242);
    for (let i = 0; i < fleckCount; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const radius = 1.6 + rng() * 2.6;
      const rSq = radius * radius;
      const amp = (rng() > 0.42 ? 1 : -1) * (0.14 + rng() * 0.22);
      const minX = Math.floor(cx - radius * 2);
      const maxX = Math.ceil(cx + radius * 2);
      const minY = Math.floor(cy - radius * 2);
      const maxY = Math.ceil(cy + radius * 2);
      for (let py = minY; py <= maxY; py++) {
        const wy = ((py % size) + size) % size;
        const dy = py - cy;
        for (let px = minX; px <= maxX; px++) {
          const wx = ((px % size) + size) % size;
          const dx = px - cx;
          const d2 = dx * dx + dy * dy;
          if (d2 < rSq * 3.0) {
            height[wy * size + wx] += amp * Math.exp(-d2 / rSq);
          }
        }
      }
    }
  }

  // Organic elongated pulp fibers for realistic cardboard & kraft stock
  if (fiberCount > 0) {
    const rng = mulberry32(seed + 8821);
    const mask = size - 1;
    const [minLen, maxLen] = fiberLenRange;
    for (let i = 0; i < fiberCount; i++) {
      const sx = rng() * size;
      const sy = rng() * size;
      const angle = (rng() - 0.5) * Math.PI * (i % 3 === 0 ? 1.0 : 0.45);
      const len = minLen + rng() * (maxLen - minLen);
      const amp = (rng() > 0.48 ? 1 : -1) * (0.12 + rng() * 0.16);
      const steps = Math.max(4, Math.ceil(len));
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const fade = Math.sin(t * Math.PI);
        const px = Math.round(sx + dx * s) & mask;
        const py = Math.round(sy + dy * s) & mask;
        height[py * size + px] += amp * fade;
        // Soft adjacent bleed so fibers catch soft directional light cleanly without aliasing
        height[py * size + ((px + 1) & mask)] += amp * fade * 0.35;
        height[((py + 1) & mask) * size + px] += amp * fade * 0.35;
      }
    }
  }

  return bakeHeightToPair(height, size, baseRoughness, roughnessVar, normalStrength, channel, anisotropy);
}

/**
 * Generates seamless 512x512 multi-octave procedural tangent-space normal & roughness maps
 * calibrated for rigid greyboard, uncoated paper, raw kraft fibers, woven linen, and satin wrap.
 *
 * - board* textures use UV channel 0 (`uv`, world-scaled 32 mm/tile)
 * - paper*, kraft*, linen*, satin* textures use UV channel 1 (`uv1`) so wrap panels keep
 *   high-res [0..1] artwork on `uv` while sampling crisp micro-relief on `uv1`.
 */
export function createPaperPbrTextures(anisotropy = 4): PaperPbrTextureSet {
  const size = 512;
  const maxAniso = Math.max(1, Math.min(8, anisotropy));

  // Rigid Greyboard / Cardboard: pronounced machine grain + organic pulp fibers (channel 0)
  const board = createSeamlessPaperPair(
    {
      size,
      seed: 104729,
      baseRoughness: 0.88,
      roughnessVar: 0.085,
      octaves: [
        { periodX: 16, periodY: 32, weight: 0.24 },
        { periodX: 32, periodY: 64, weight: 0.36 },
        { periodX: 64, periodY: 128, weight: 0.26 },
        { periodX: 128, periodY: 256, weight: 0.14 },
      ],
      grainAmp: 0.2,
      fleckCount: 210,
      fiberCount: 420,
      fiberLenRange: [7, 22],
      normalStrength: 2.85,
      channel: 0,
    },
    maxAniso
  );

  // Uncoated Matte Packaging Paper: tactile cotton vellum tooth (channel 1)
  const paper = createSeamlessPaperPair(
    {
      size,
      seed: 350377,
      baseRoughness: 0.84,
      roughnessVar: 0.065,
      octaves: [
        { periodX: 32, periodY: 32, weight: 0.26 },
        { periodX: 64, periodY: 64, weight: 0.38 },
        { periodX: 128, periodY: 128, weight: 0.24 },
        { periodX: 256, periodY: 256, weight: 0.12 },
      ],
      grainAmp: 0.16,
      fleckCount: 110,
      fiberCount: 180,
      fiberLenRange: [5, 13],
      normalStrength: 1.95,
      channel: 1,
    },
    maxAniso
  );

  // Raw Kraft Stock: directional elongated wood-pulp fibers & speckles (channel 1)
  const kraft = createSeamlessPaperPair(
    {
      size,
      seed: 499796,
      baseRoughness: 0.87,
      roughnessVar: 0.095,
      octaves: [
        { periodX: 16, periodY: 64, weight: 0.28 },
        { periodX: 32, periodY: 128, weight: 0.36 },
        { periodX: 64, periodY: 128, weight: 0.22 },
        { periodX: 128, periodY: 256, weight: 0.14 },
      ],
      grainAmp: 0.22,
      fleckCount: 240,
      fiberCount: 540,
      fiberLenRange: [9, 28],
      normalStrength: 3.1,
      channel: 1,
    },
    maxAniso
  );

  // Woven Linen Wrap: crisp orthogonal warp/weft embossed fabric texture (channel 1)
  const linen = createSeamlessPaperPair(
    {
      size,
      seed: 736878,
      baseRoughness: 0.81,
      roughnessVar: 0.075,
      octaves: [
        { periodX: 32, periodY: 32, weight: 0.35 },
        { periodX: 64, periodY: 64, weight: 0.4 },
        { periodX: 128, periodY: 128, weight: 0.25 },
      ],
      grainAmp: 0.08,
      weaveFreq: 48,
      weaveAmp: 0.78,
      normalStrength: 2.55,
      channel: 1,
    },
    maxAniso
  );

  // Satin Coated Wrap Stock: refined calendered micro-grain (channel 1)
  const satin = createSeamlessPaperPair(
    {
      size,
      seed: 611953,
      baseRoughness: 0.39,
      roughnessVar: 0.045,
      octaves: [
        { periodX: 32, periodY: 32, weight: 0.35 },
        { periodX: 64, periodY: 64, weight: 0.4 },
        { periodX: 128, periodY: 128, weight: 0.25 },
      ],
      grainAmp: 0.06,
      fleckCount: 0,
      normalStrength: 0.62,
      channel: 1,
    },
    maxAniso
  );

  return {
    boardRoughness: board.roughness,
    boardNormal: board.normal,
    paperRoughness: paper.roughness,
    paperNormal: paper.normal,
    kraftRoughness: kraft.roughness,
    kraftNormal: kraft.normal,
    linenRoughness: linen.roughness,
    linenNormal: linen.normal,
    satinRoughness: satin.roughness,
    satinNormal: satin.normal,
    dispose: () => {
      board.roughness.dispose();
      board.normal.dispose();
      paper.roughness.dispose();
      paper.normal.dispose();
      kraft.roughness.dispose();
      kraft.normal.dispose();
      linen.roughness.dispose();
      linen.normal.dispose();
      satin.roughness.dispose();
      satin.normal.dispose();
    },
  };
}

/**
 * Generates a soft-feathered canvas gradient texture for realistic wrap-around studio softboxes.
 */
function createSoftboxFalloffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.52, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.84, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Generates a soft directional studio photography IBL with feathered wrap-around softboxes
 * so normal-mapped paper fibers, embossed linen, and cardboard edges catch velvety tonal roll-off.
 */
export function createStudioSoftboxEnvironment(
  pmremGen: THREE.PMREMGenerator
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x131417);

  const disposables: Array<{ dispose: () => void }> = [];
  const falloffTex = createSoftboxFalloffTexture();
  disposables.push(falloffTex);

  // Subtle warm-neutral cyclorama enclosure for soft indirect ambient bounce
  const shellGeo = new THREE.SphereGeometry(28, 32, 24);
  const shellMat = new THREE.MeshBasicMaterial({
    color: 0x1e2024,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(shellGeo, shellMat));
  disposables.push(shellGeo, shellMat);

  // Soft warm table bounce disc so underside box bevels never crush to pure black
  const floorGeo = new THREE.CircleGeometry(24, 32);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x36312a });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, -8, 0);
  envScene.add(floor);
  disposables.push(floorGeo, floorMat);

  const addSoftbox = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    rgb: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
      alphaMap: falloffTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Large warm overhead key softbox (soft wrap around top edges & normal relief)
  addSoftbox(22, 16, [6, 13, 8], [0, 0, 0], [3.4, 3.22, 2.95]);
  // Broad cool bounce card opposite the key for smooth shadow gradation
  addSoftbox(18, 13, [-14, 5.5, 9], [0, 0, 0], [1.25, 1.36, 1.54]);
  // Grazing rear rim strip to reveal paper texture & crisp folded corners
  addSoftbox(16, 6.5, [3, 6.5, -13], [0, 0, 0], [2.1, 2.08, 2.15]);
  // Subtle warm side bounce card for shaded folds
  addSoftbox(14, 10, [13, 2.5, -5], [0, 0, 0], [0.85, 0.82, 0.78]);

  const rt = pmremGen.fromScene(envScene, 0.045);
  for (const d of disposables) d.dispose();
  return rt;
}
