import * as THREE from 'three';

export interface DepthFloorHandle {
  mesh: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
  geometry: THREE.CircleGeometry;
  update: (opts: {
    bgHex: string;
    keyAzimuthDeg: number;
    keyIntensity: number;
    ambientIntensity: number;
    radius: number;
    centerY: number;
  }) => void;
  dispose: () => void;
}

const _bgColor = new THREE.Color();
const _centerColor = new THREE.Color();
const _midColor = new THREE.Color();
const _edgeColor = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };

function computeFloorPalette(
  bgHex: string,
  keyIntensity: number,
  ambientIntensity: number
) {
  _bgColor.set(bgHex);
  _bgColor.getHSL(_hsl);
  const isLight = _hsl.l >= 0.45;
  const lightBoost = THREE.MathUtils.clamp(
    0.72 + keyIntensity * 0.14 + ambientIntensity * 0.1,
    0.65,
    1.18
  );

  if (isLight) {
    // Near the box: crisp warm lifted studio pool; farther out: visibly drops in light value
    _centerColor.setHSL(_hsl.h, Math.min(0.28, _hsl.s * 0.72), Math.min(0.985, (_hsl.l + 0.085) * lightBoost));
    _midColor.setHSL(_hsl.h, Math.min(0.32, _hsl.s * 0.96 + 0.02), Math.max(0.56, _hsl.l - 0.13));
    _edgeColor.setHSL(_hsl.h, Math.min(0.36, _hsl.s + 0.04), Math.max(0.28, _hsl.l - 0.34));
  } else {
    // Dark cyclorama: luminous warm pool beneath box decaying smoothly into deep studio shadow
    _centerColor.setHSL(_hsl.h, Math.min(0.24, _hsl.s * 0.8 + 0.03), Math.min(0.46, (_hsl.l + 0.19) * lightBoost));
    _midColor.setHSL(_hsl.h, Math.min(0.26, _hsl.s + 0.02), Math.max(0.05, _hsl.l - 0.03));
    _edgeColor.setHSL(_hsl.h, _hsl.s, Math.max(0.015, _hsl.l * 0.42));
  }
}

/**
 * Creates a smooth radial depth-mapped studio floor whose light value attenuates
 * organically with distance from the subject (brighter near the box, darker farther away),
 * fading cleanly into the scene background with anti-banding dithering.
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
        float nearFalloff = smoothstep(0.0, 0.56, rNorm);
        float farFalloff = smoothstep(0.24, 0.94, rNorm);
        float rimFade = 1.0 - smoothstep(0.76, 1.0, length(vLocalXZ));

        // Exponential light-value decay curve
        float lightValue = mix(1.0, 0.36, pow(rNorm, 1.15));
        vec3 grad = mix(uCenterColor, uMidColor, nearFalloff);
        grad = mix(grad, uEdgeColor, farFalloff);
        grad *= mix(0.86, 1.04, lightValue);

        // Feather outer edge into the studio backdrop seamlessly
        float alpha = rimFade * 0.88;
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
    bgHex,
    keyAzimuthDeg,
    keyIntensity,
    ambientIntensity,
    radius,
    centerY,
  }) => {
    computeFloorPalette(bgHex, keyIntensity, ambientIntensity);
    const az = THREE.MathUtils.degToRad(keyAzimuthDeg);
    material.uniforms.uCenterColor.value.copy(_centerColor);
    material.uniforms.uMidColor.value.copy(_midColor);
    material.uniforms.uEdgeColor.value.copy(_edgeColor);
    material.uniforms.uBgColor.value.copy(_bgColor);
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
