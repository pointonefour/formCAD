import * as THREE from 'three';

export interface DepthFloorHandle {
  mesh: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
  geometry: THREE.CircleGeometry;
  update: (opts: {
    color1Hex: string;
    color2Hex: string;
    keyAzimuthDeg: number;
    keyIntensity: number;
    ambientIntensity: number;
    radius: number;
    centerY: number;
  }) => void;
  dispose: () => void;
}

const _col1 = new THREE.Color();
const _col2 = new THREE.Color();
const _centerColor = new THREE.Color();
const _midColor = new THREE.Color();
const _edgeColor = new THREE.Color();
const _horizonColor = new THREE.Color();
const _hsl1 = { h: 0, s: 0, l: 0 };
const _hsl2 = { h: 0, s: 0, l: 0 };

function computeFloorPalette(
  color1Hex: string,
  color2Hex: string,
  keyIntensity: number,
  ambientIntensity: number
) {
  _col1.set(color1Hex);
  _col2.set(color2Hex);
  _col1.getHSL(_hsl1);
  _col2.getHSL(_hsl2);

  const isLight1 = _hsl1.l >= 0.45;
  const lightBoost = THREE.MathUtils.clamp(
    0.76 + keyIntensity * 0.14 + ambientIntensity * 0.1,
    0.68,
    1.16
  );

  // Inner lit studio pool driven by Color 1 (brighter near subject)
  _centerColor.setHSL(
    _hsl1.h,
    _hsl1.s * 0.85,
    isLight1
      ? Math.min(0.99, (_hsl1.l + 0.06) * lightBoost)
      : Math.min(0.62, (_hsl1.l + 0.16) * lightBoost)
  );

  // Midground blends smoothly from Color 1 toward Color 2 with softened luminance
  _midColor.copy(_col1).lerp(_col2, 0.52);
  _midColor.multiplyScalar(isLight1 ? 0.92 : 0.86);

  // Farther outer ground value drops further into deep Color 2 tone
  _edgeColor.copy(_col2).multiplyScalar(_hsl2.l >= 0.45 ? 0.68 : 0.52);

  // Outer rim feathers cleanly into the bottom backdrop Color 2
  _horizonColor.copy(_col2);
}

/**
 * Generates / updates a smooth vertical 2-color studio backdrop texture
 * (top = Color 1, bottom = Color 2) with subtle anti-banding dither.
 */
export function createSceneBackgroundGradientTexture(
  color1Hex: string,
  color2Hex: string
): THREE.DataTexture {
  const height = 256;
  const data = new Uint8Array(2 * height * 4);
  const tex = new THREE.DataTexture(data, 2, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  updateSceneBackgroundGradientTexture(tex, color1Hex, color2Hex);
  return tex;
}

const _gradTop = new THREE.Color();
const _gradBottom = new THREE.Color();
const _gradSample = new THREE.Color();

export function updateSceneBackgroundGradientTexture(
  tex: THREE.DataTexture,
  color1Hex: string,
  color2Hex: string
): void {
  const width = tex.image.width || 2;
  const height = tex.image.height || 256;
  const data = tex.image.data as Uint8Array;
  // DataTexture row 0 is bottom of viewport, row height-1 is top of viewport
  _gradTop.set(color1Hex);
  _gradBottom.set(color2Hex);

  for (let y = 0; y < height; y++) {
    const v = y / Math.max(1, height - 1); // 0 = bottom (Color 2), 1 = top (Color 1)
    const smoothT = v * v * (3 - 2 * v);
    _gradSample.copy(_gradBottom).lerp(_gradTop, smoothT);
    const rF = Math.pow(Math.max(0, _gradSample.r), 1 / 2.2) * 255;
    const gF = Math.pow(Math.max(0, _gradSample.g), 1 / 2.2) * 255;
    const bF = Math.pow(Math.max(0, _gradSample.b), 1 / 2.2) * 255;
    for (let x = 0; x < width; x++) {
      // Ordered subtle dither prevents 8-bit gradient banding
      const dither = (((x + y) & 1) - 0.5) * 0.8;
      const idx = (y * width + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(rF + dither)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(gF + dither)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(bF + dither)));
      data[idx + 3] = 255;
    }
  }
  tex.needsUpdate = true;
}

/**
 * Creates a smooth radial depth-mapped studio floor whose light value attenuates
 * organically with distance from the subject (brighter near the box using Color 1,
 * falling off darker toward Color 2 farther away) with anti-banding dithering.
 */
export function createDepthMappedFloor(initialRadius = 1800): DepthFloorHandle {
  const geometry = new THREE.CircleGeometry(1, 96);
  geometry.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCenterColor: { value: new THREE.Color(0xf6f1e6) },
      uMidColor: { value: new THREE.Color(0xd1c7b6) },
      uEdgeColor: { value: new THREE.Color(0x9a8f7e) },
      uBgColor: { value: new THREE.Color(0xe6dfd3) },
      uKeyOffset: { value: new THREE.Vector2(0.08, 0.08) },
      uRadius: { value: initialRadius },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalXZ;
      void main() {
        vLocalXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCenterColor;
      uniform vec3 uMidColor;
      uniform vec3 uEdgeColor;
      uniform vec3 uBgColor;
      uniform vec2 uKeyOffset;
      uniform float uRadius;
      varying vec2 vLocalXZ;

      // Subtle screen-space hash dither to prevent 8-bit gradient banding rings
      float fcHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 shifted = vLocalXZ - uKeyOffset;
        float dist = length(shifted);
        // Photographic inverse-square-inspired depth falloff:
        // brightest right beneath the subject, progressively darker farther away
        float rNorm = clamp(dist, 0.0, 1.0);
        float nearFalloff = smoothstep(0.0, 0.54, rNorm);
        float farFalloff = smoothstep(0.22, 0.92, rNorm);
        float rimFade = 1.0 - smoothstep(0.74, 1.0, length(vLocalXZ));

        // Exponential light-value decay curve
        float lightValue = mix(1.0, 0.34, pow(rNorm, 1.15));
        vec3 grad = mix(uCenterColor, uMidColor, nearFalloff);
        grad = mix(grad, uEdgeColor, farFalloff);
        grad *= mix(0.84, 1.04, lightValue);

        // Feather outer edge seamlessly into Color 2 backdrop
        float alpha = rimFade * 0.9;
        vec3 finalCol = mix(uBgColor, grad, rimFade);

        // Tiny anti-banding dither (+/- 0.6/255)
        finalCol += (fcHash(gl_FragCoord.xy) - 0.5) / 220.0;

        gl_FragColor = vec4(finalCol, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(initialRadius, 1, initialRadius);
  mesh.renderOrder = -3;
  mesh.frustumCulled = false;

  const update: DepthFloorHandle['update'] = ({
    color1Hex,
    color2Hex,
    keyAzimuthDeg,
    keyIntensity,
    ambientIntensity,
    radius,
    centerY,
  }) => {
    computeFloorPalette(color1Hex, color2Hex, keyIntensity, ambientIntensity);
    const az = THREE.MathUtils.degToRad(keyAzimuthDeg);
    material.uniforms.uCenterColor.value.copy(_centerColor);
    material.uniforms.uMidColor.value.copy(_midColor);
    material.uniforms.uEdgeColor.value.copy(_edgeColor);
    material.uniforms.uBgColor.value.copy(_horizonColor);
    // Offset bright pool slightly toward the key light so the gradient reads directional & physical
    material.uniforms.uKeyOffset.value.set(Math.sin(az) * 0.085, Math.cos(az) * 0.085);
    const safeR = Math.max(200, radius);
    material.uniforms.uRadius.value = safeR;
    mesh.scale.set(safeR, 1, safeR);
    mesh.position.y = centerY;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { mesh, material, geometry, update, dispose };
}
