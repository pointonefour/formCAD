import * as THREE from 'three';

export interface PaperPbrTextureSet {
  boardRoughness: THREE.DataTexture;
  boardNormal: THREE.DataTexture;
  paperRoughness: THREE.DataTexture;
  paperNormal: THREE.DataTexture;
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
  normalStrength: number;
  channel: 0 | 1;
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
    normalStrength,
    channel,
  } = opts;

  const height = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);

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

      // Very subtle micro pulp sparkle at pixel scale (filtered linearly via mipmaps)
      const micro = (hash2D(x, y, size, seed + 997) - 0.5) * grainAmp;
      const idx = y * size + x;
      height[idx] = val + micro;
    }
  }

  // Soft Gaussian cellulose flecks (seamless wrap, zero hard stroke edges)
  if (fleckCount > 0) {
    const rng = mulberry32(seed + 4242);
    for (let i = 0; i < fleckCount; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const radius = 1.6 + rng() * 2.2;
      const rSq = radius * radius;
      const amp = (rng() > 0.45 ? 1 : -1) * (0.08 + rng() * 0.14);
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
          if (d2 < rSq * 3.2) {
            height[wy * size + wx] += amp * Math.exp(-d2 / rSq);
          }
        }
      }
    }
  }

  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const idx = y * size + x;
      const p = idx * 4;

      // Calibrated roughness value [0..1] -> [0..255]
      const rVal = Math.max(
        0.08,
        Math.min(0.99, baseRoughness + height[idx] * roughnessVar)
      );
      const rByte = Math.round(rVal * 255);
      roughData[p] = rByte;
      roughData[p + 1] = rByte;
      roughData[p + 2] = rByte;
      roughData[p + 3] = 255;

      // Central difference tangent-space normal
      const hL = height[y * size + xm];
      const hR = height[y * size + xp];
      const hD = height[ym * size + x];
      const hU = height[yp * size + x];
      const nx = (hL - hR) * normalStrength;
      const ny = (hD - hU) * normalStrength;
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

/**
 * Generates seamless 512x512 multi-octave procedural tangent-space normal & roughness maps
 * calibrated for rigid greyboard/cardboard, uncoated paper, and satin wrap stock.
 *
 * - board* textures use UV channel 0 (`uv`, world-scaled 32 mm/tile)
 * - paper* and satin* textures use UV channel 1 (`uv1`, world-scaled 32 mm/tile) so wrap
 *   panels keep high-res [0..1] artwork on `uv` while sampling crisp micro-grain on `uv1`.
 */
export function createPaperPbrTextures(anisotropy = 4): PaperPbrTextureSet {
  const size = 512;
  const maxAniso = Math.max(1, Math.min(8, anisotropy));

  // Rigid Greyboard / Kraft Cardboard: directional machine fiber + organic pulp (channel 0)
  const board = createSeamlessPaperPair(
    {
      size,
      seed: 104729,
      baseRoughness: 0.89,
      roughnessVar: 0.045,
      octaves: [
        { periodX: 16, periodY: 32, weight: 0.25 },
        { periodX: 32, periodY: 64, weight: 0.35 },
        { periodX: 64, periodY: 128, weight: 0.25 },
        { periodX: 128, periodY: 256, weight: 0.15 },
      ],
      grainAmp: 0.14,
      fleckCount: 160,
      normalStrength: 1.55,
      channel: 0,
    },
    maxAniso
  );

  // Uncoated Packaging Paper / Cardstock: subtle velvety tooth (channel 1)
  const paper = createSeamlessPaperPair(
    {
      size,
      seed: 350377,
      baseRoughness: 0.84,
      roughnessVar: 0.035,
      octaves: [
        { periodX: 32, periodY: 32, weight: 0.28 },
        { periodX: 64, periodY: 64, weight: 0.36 },
        { periodX: 128, periodY: 128, weight: 0.24 },
        { periodX: 256, periodY: 256, weight: 0.12 },
      ],
      grainAmp: 0.11,
      fleckCount: 55,
      normalStrength: 0.95,
      channel: 1,
    },
    maxAniso
  );

  // Satin Coated Wrap Stock: ultra-fine calendered surface sheen (channel 1)
  const satin = createSeamlessPaperPair(
    {
      size,
      seed: 611953,
      baseRoughness: 0.43,
      roughnessVar: 0.025,
      octaves: [
        { periodX: 32, periodY: 32, weight: 0.35 },
        { periodX: 64, periodY: 64, weight: 0.4 },
        { periodX: 128, periodY: 128, weight: 0.25 },
      ],
      grainAmp: 0.04,
      fleckCount: 0,
      normalStrength: 0.35,
      channel: 1,
    },
    maxAniso
  );

  return {
    boardRoughness: board.roughness,
    boardNormal: board.normal,
    paperRoughness: paper.roughness,
    paperNormal: paper.normal,
    satinRoughness: satin.roughness,
    satinNormal: satin.normal,
    dispose: () => {
      board.roughness.dispose();
      board.normal.dispose();
      paper.roughness.dispose();
      paper.normal.dispose();
      satin.roughness.dispose();
      satin.normal.dispose();
    },
  };
}

/**
 * Generates a realistic dark-room product studio IBL with directional softbox panels
 * (warm overhead softbox, soft cool fill card, subtle rim strip) so white/light paperboard
 * keeps smooth tonal gradation instead of blowing out under omnidirectional white walls.
 */
export function createStudioSoftboxEnvironment(
  pmremGen: THREE.PMREMGenerator
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0d10);

  const disposables: Array<{ dispose: () => void }> = [];

  // Dark studio cyclorama shell
  const shellGeo = new THREE.SphereGeometry(28, 32, 24);
  const shellMat = new THREE.MeshBasicMaterial({
    color: 0x101318,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(shellGeo, shellMat));
  disposables.push(shellGeo, shellMat);

  // Subtle floor bounce disc
  const floorGeo = new THREE.CircleGeometry(22, 32);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x181b20 });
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
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Warm overhead primary softbox
  addSoftbox(14, 10, [5, 13, 6], [0, 0, 0], [3.1, 2.98, 2.82]);
  // Soft cool fill bounce card
  addSoftbox(12, 8, [-13, 4.5, 8], [0, 0, 0], [0.95, 1.04, 1.18]);
  // Crisp rear rim strip for edge catchlights
  addSoftbox(11, 3.6, [4, 6.5, -13], [0, 0, 0], [1.65, 1.7, 1.8]);
  // Low side fill card to softly lift shaded walls
  addSoftbox(9, 6, [12, 2.0, -5], [0, 0, 0], [0.55, 0.58, 0.62]);

  const rt = pmremGen.fromScene(envScene, 0.035);
  for (const d of disposables) d.dispose();
  return rt;
}
