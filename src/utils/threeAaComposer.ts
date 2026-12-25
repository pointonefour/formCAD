import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

export type AaMode = 'msaa-8x' | 'msaa-4x' | 'msaa-2x' | 'fxaa' | 'off';

export const AA_MODE_OPTIONS: ReadonlyArray<{
  id: AaMode;
  label: string;
  shortLabel: string;
  title: string;
}> = [
  { id: 'off', label: 'Off', shortLabel: 'Off', title: 'Disable Anti-Aliasing (Default — fastest native rendering)' },
  { id: 'fxaa', label: 'FXAA', shortLabel: 'FXAA', title: 'Fast Approximate Post-Process Anti-Aliasing' },
  { id: 'msaa-2x', label: '2× MSAA', shortLabel: '2×', title: 'Hardware 2× Multisample Anti-Aliasing' },
  { id: 'msaa-4x', label: '4× MSAA', shortLabel: '4×', title: 'Hardware 4× Multisample Anti-Aliasing' },
  { id: 'msaa-8x', label: '8× MSAA', shortLabel: '8×', title: 'Hardware 8× Multisample Anti-Aliasing' },
];

export interface AaPipelineInfo {
  requested: AaMode;
  effectiveSamples: number;
  maxSamples: number;
  activeLabel: string;
}

export interface AaPipelineAoOptions {
  enabled: boolean;
  radius: number;
  intensity?: number;
}

export interface AaPipelineController {
  setMode: (mode: AaMode) => AaPipelineInfo;
  setAoRadius: (radius: number) => void;
  resize: (width: number, height: number) => void;
  render: (camera: THREE.Camera) => void;
  getInfo: () => AaPipelineInfo;
  dispose: () => void;
}

export function createAaPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  initialCamera: THREE.Camera,
  initialWidth: number,
  initialHeight: number,
  isSoftwareGl: boolean,
  initialMode: AaMode = 'off',
  aoOptions?: AaPipelineAoOptions
): AaPipelineController {
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const maxSamples = isWebGL2 ? Number(renderer.capabilities.maxSamples ?? 0) : 0;

  let cssW = Math.max(1, Math.round(initialWidth));
  let cssH = Math.max(1, Math.round(initialHeight));
  let mode: AaMode = initialMode;
  let effectiveSamples = 0;

  const aoEnabled = Boolean(aoOptions?.enabled) && !isSoftwareGl;
  let aoRadius = Math.max(6, aoOptions?.radius ?? 22);
  const aoIntensity = Math.max(0, Math.min(1.5, aoOptions?.intensity ?? 0.56));

  let composer: EffectComposer | null = null;
  let renderPass: RenderPass | null = null;
  let gtaoPass: GTAOPass | null = null;
  let outputPass: OutputPass | null = null;
  let fxaaPass: ShaderPass | null = null;
  let activeCam: THREE.Camera = initialCamera;

  const disposeComposer = () => {
    if (fxaaPass) {
      fxaaPass.dispose();
      fxaaPass = null;
    }
    if (outputPass) {
      outputPass.dispose();
      outputPass = null;
    }
    if (gtaoPass) {
      gtaoPass.dispose();
      gtaoPass.gtaoMaterial.dispose();
      gtaoPass.blendMaterial.dispose();
      gtaoPass = null;
    }
    if (renderPass) {
      renderPass.dispose();
      renderPass = null;
    }
    if (composer) {
      composer.dispose();
      composer = null;
    }
  };

  const syncFxaaResolution = () => {
    if (!fxaaPass) return;
    const dpr = renderer.getPixelRatio();
    const res = fxaaPass.material.uniforms['resolution'];
    if (res?.value && typeof res.value.set === 'function') {
      res.value.set(1 / Math.max(1, cssW * dpr), 1 / Math.max(1, cssH * dpr));
    }
  };

  const attachAoPass = (rtW: number, rtH: number) => {
    if (!aoEnabled || !composer) return;
    gtaoPass = new GTAOPass(scene, activeCam, rtW, rtH);
    gtaoPass.updateGtaoMaterial({
      radius: aoRadius,
      distanceExponent: 1.35,
      thickness: 1.0,
      distanceFallOff: 1.0,
      scale: 1.05,
      samples: 12,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 6,
    });
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = aoIntensity;
    composer.addPass(gtaoPass);
  };

  const rebuild = () => {
    disposeComposer();
    effectiveSamples = 0;

    if (mode === 'off') {
      return;
    }

    // Keep software WebGL responsive by skipping heavy offscreen MSAA resolve passes
    if (isSoftwareGl && mode !== 'fxaa') {
      return;
    }

    const dpr = renderer.getPixelRatio();
    const rtW = Math.max(1, Math.round(cssW * dpr));
    const rtH = Math.max(1, Math.round(cssH * dpr));

    if (mode === 'fxaa') {
      const rt = new THREE.WebGLRenderTarget(rtW, rtH, {
        samples: 0,
        type: THREE.HalfFloatType,
      });
      composer = new EffectComposer(renderer, rt);
      composer.setPixelRatio(dpr);
      composer.setSize(cssW, cssH);

      renderPass = new RenderPass(scene, activeCam);
      composer.addPass(renderPass);
      attachAoPass(rtW, rtH);
      outputPass = new OutputPass();
      fxaaPass = new ShaderPass(FXAAShader);
      syncFxaaResolution();
      composer.addPass(outputPass);
      composer.addPass(fxaaPass);
      return;
    }

    const wanted = mode === 'msaa-8x' ? 8 : mode === 'msaa-4x' ? 4 : 2;
    if (maxSamples <= 0) {
      // WebGL1 / zero-sample GPU fallback -> FXAA post-process so edges remain smooth
      const rt = new THREE.WebGLRenderTarget(rtW, rtH, {
        samples: 0,
        type: THREE.HalfFloatType,
      });
      composer = new EffectComposer(renderer, rt);
      composer.setPixelRatio(dpr);
      composer.setSize(cssW, cssH);

      renderPass = new RenderPass(scene, activeCam);
      composer.addPass(renderPass);
      attachAoPass(rtW, rtH);
      outputPass = new OutputPass();
      fxaaPass = new ShaderPass(FXAAShader);
      syncFxaaResolution();
      composer.addPass(outputPass);
      composer.addPass(fxaaPass);
      return;
    }

    effectiveSamples = Math.min(wanted, maxSamples);
    const rt = new THREE.WebGLRenderTarget(rtW, rtH, {
      samples: effectiveSamples,
      type: THREE.HalfFloatType,
    });
    composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(dpr);
    composer.setSize(cssW, cssH);

    renderPass = new RenderPass(scene, activeCam);
    composer.addPass(renderPass);
    attachAoPass(rtW, rtH);
    outputPass = new OutputPass();
    composer.addPass(outputPass);
  };

  const getInfo = (): AaPipelineInfo => {
    let activeLabel = 'Off';
    if (mode === 'fxaa' || (mode !== 'off' && !isSoftwareGl && maxSamples <= 0)) {
      activeLabel = 'FXAA';
    } else if (mode !== 'off') {
      activeLabel = effectiveSamples > 0 ? `${effectiveSamples}× MSAA` : 'Off (SW)';
    }
    return {
      requested: mode,
      effectiveSamples,
      maxSamples,
      activeLabel,
    };
  };

  rebuild();

  return {
    setMode(nextMode: AaMode) {
      if (mode !== nextMode) {
        mode = nextMode;
        rebuild();
      }
      return getInfo();
    },
    setAoRadius(radius: number) {
      aoRadius = Math.max(6, radius);
      if (gtaoPass) {
        gtaoPass.updateGtaoMaterial({ radius: aoRadius });
      }
    },
    resize(width: number, height: number) {
      cssW = Math.max(1, Math.round(width));
      cssH = Math.max(1, Math.round(height));
      if (composer) {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(cssW, cssH);
        syncFxaaResolution();
      }
    },
    render(camera: THREE.Camera) {
      activeCam = camera;
      if (composer && renderPass) {
        renderPass.camera = camera;
        if (gtaoPass) {
          gtaoPass.camera = camera;
          const isPersp = (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? 1 : 0;
          if (gtaoPass.gtaoMaterial.defines.PERSPECTIVE_CAMERA !== isPersp) {
            gtaoPass.gtaoMaterial.defines.PERSPECTIVE_CAMERA = isPersp;
            gtaoPass.gtaoMaterial.needsUpdate = true;
          }
        }
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    getInfo,
    dispose() {
      disposeComposer();
    },
  };
}
