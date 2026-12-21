import { Grid3x3, RotateCcw } from 'lucide-react';

export type WrapTextureRes = 2048 | 4096;
export type StudioPresetId = 'blender-dark' | 'blender-grey' | 'studio-light' | 'soft-sage';

export interface StudioSceneSettings {
  presetId: StudioPresetId | 'custom';
  bgColor: string;
  showGrid: boolean;
  fogEnabled: boolean;
  keyColor: string;
  keyIntensity: number;
  keyAzimuthDeg: number;
  keyElevationDeg: number;
  fillIntensity: number;
  rimIntensity: number;
  ambientIntensity: number;
  envIntensity: number;
  shadowOpacity: number;
  shadowRadius: number;
  exposure: number;
  wrapResolution: WrapTextureRes;
  paperSheen: number;
  printGloss: number;
  printRoughness: number;
  printRelief: number;
}

export const STUDIO_SETTINGS_STORAGE_KEY = 'foldcraft.assembly3d.studioSettings.v2';

export const STUDIO_PRESETS: Record<StudioPresetId, { label: string; settings: StudioSceneSettings }> = {
  'blender-dark': {
    label: 'Blender Dark',
    settings: {
      presetId: 'blender-dark',
      bgColor: '#262626',
      showGrid: false,
      fogEnabled: false,
      keyColor: '#fffcf7',
      keyIntensity: 1.95,
      keyAzimuthDeg: 38,
      keyElevationDeg: 52,
      fillIntensity: 0.32,
      rimIntensity: 0.36,
      ambientIntensity: 0.26,
      envIntensity: 0.34,
      shadowOpacity: 0.46,
      shadowRadius: 1.8,
      exposure: 1.0,
      wrapResolution: 4096,
      paperSheen: 0.42,
      printGloss: 0.92,
      printRoughness: 0.11,
      printRelief: 0.45,
    },
  },
  'blender-grey': {
    label: 'Blender Grey',
    settings: {
      presetId: 'blender-grey',
      bgColor: '#707070',
      showGrid: false,
      fogEnabled: false,
      keyColor: '#fffcf7',
      keyIntensity: 1.9,
      keyAzimuthDeg: 36,
      keyElevationDeg: 50,
      fillIntensity: 0.34,
      rimIntensity: 0.32,
      ambientIntensity: 0.3,
      envIntensity: 0.36,
      shadowOpacity: 0.4,
      shadowRadius: 2.0,
      exposure: 1.0,
      wrapResolution: 4096,
      paperSheen: 0.4,
      printGloss: 0.92,
      printRoughness: 0.11,
      printRelief: 0.45,
    },
  },
  'studio-light': {
    label: 'Light',
    settings: {
      presetId: 'studio-light',
      bgColor: '#e8ebe6',
      showGrid: true,
      fogEnabled: false,
      keyColor: '#fff9f0',
      keyIntensity: 1.65,
      keyAzimuthDeg: 40,
      keyElevationDeg: 54,
      fillIntensity: 0.48,
      rimIntensity: 0.38,
      ambientIntensity: 0.44,
      envIntensity: 0.48,
      shadowOpacity: 0.24,
      shadowRadius: 2.6,
      exposure: 0.98,
      wrapResolution: 4096,
      paperSheen: 0.38,
      printGloss: 0.9,
      printRoughness: 0.12,
      printRelief: 0.42,
    },
  },
  'soft-sage': {
    label: 'Sage',
    settings: {
      presetId: 'soft-sage',
      bgColor: '#46534c',
      showGrid: true,
      fogEnabled: true,
      keyColor: '#fff4e2',
      keyIntensity: 1.65,
      keyAzimuthDeg: 44,
      keyElevationDeg: 52,
      fillIntensity: 0.44,
      rimIntensity: 0.55,
      ambientIntensity: 0.48,
      envIntensity: 0.5,
      shadowOpacity: 0.28,
      shadowRadius: 2.6,
      exposure: 1.0,
      wrapResolution: 4096,
      paperSheen: 0.42,
      printGloss: 0.92,
      printRoughness: 0.11,
      printRelief: 0.45,
    },
  },
};

export const BG_SWATCHES = ['#262626', '#707070', '#e8ebe6', '#46534c', '#111827', '#ffffff'];

export function loadInitialStudioSettings(): StudioSceneSettings {
  try {
    const raw = window.localStorage.getItem(STUDIO_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioSceneSettings>;
      return { ...STUDIO_PRESETS['blender-dark'].settings, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return { ...STUDIO_PRESETS['blender-dark'].settings };
}

export function saveStudioSettings(next: StudioSceneSettings): void {
  try {
    window.localStorage.setItem(STUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.58;
}

interface StudioSceneControlsProps {
  studio: StudioSceneSettings;
  onUpdateStudio: (patch: Partial<StudioSceneSettings>) => void;
  onApplyPreset: (id: StudioPresetId) => void;
  showWrapQuality?: boolean;
}

export function StudioSceneControls({
  studio,
  onUpdateStudio,
  onApplyPreset,
  showWrapQuality = false,
}: StudioSceneControlsProps) {
  return (
    <div className="space-y-3 text-[11px]">
      {/* Scene Presets */}
      <div className="grid grid-cols-2 gap-1.5">
        {(Object.keys(STUDIO_PRESETS) as StudioPresetId[]).map((pid) => {
          const active = studio.presetId === pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => onApplyPreset(pid)}
              className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#b2ea95] border-[#2d4a32]/55 text-[#162a18] font-semibold'
                  : 'bg-[#ecf4e7] border-[#478433]/30 text-[#2d4a32] hover:bg-[#c9dfc0]'
              }`}
            >
              {STUDIO_PRESETS[pid].label}
            </button>
          );
        })}
      </div>

      {/* Background Color Picker & Swatches */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#2d4a32]">Background</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-[#48664d] uppercase">
              {studio.bgColor}
            </span>
            <input
              type="color"
              aria-label="3D scene background color"
              value={studio.bgColor}
              onChange={(e) => onUpdateStudio({ bgColor: e.target.value })}
              className="w-6 h-5 rounded border border-[#478433]/40 bg-transparent cursor-pointer p-0"
            />
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {BG_SWATCHES.map((sw) => (
            <button
              key={sw}
              type="button"
              title={sw}
              onClick={() => onUpdateStudio({ bgColor: sw })}
              className={`w-5 h-5 rounded border cursor-pointer transition-transform ${
                studio.bgColor.toLowerCase() === sw.toLowerCase()
                  ? 'border-[#162a18] ring-1 ring-[#2b614e] scale-110'
                  : 'border-[#478433]/40 hover:scale-105'
              }`}
              style={{ backgroundColor: sw }}
            />
          ))}
        </div>
      </div>

      {/* Grid, Fog & optional Wrap Texture Quality */}
      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#478433]/20">
        <button
          type="button"
          onClick={() => onUpdateStudio({ showGrid: !studio.showGrid })}
          className={`inline-flex items-center justify-center gap-1 py-1 px-2 rounded-md border font-medium cursor-pointer ${
            studio.showGrid
              ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee]'
              : 'bg-[#ecf4e7] border-[#478433]/30 text-[#2d4a32] hover:bg-[#c9dfc0]'
          }`}
        >
          <Grid3x3 className="w-3 h-3" aria-hidden="true" />
          <span>{studio.showGrid ? 'Grid On' : 'Grid Off'}</span>
        </button>
        <button
          type="button"
          onClick={() => onUpdateStudio({ fogEnabled: !studio.fogEnabled })}
          className={`py-1 px-2 rounded-md border font-medium cursor-pointer ${
            studio.fogEnabled
              ? 'bg-[#2b614e] border-[#1f4839] text-[#f1f7ee]'
              : 'bg-[#ecf4e7] border-[#478433]/30 text-[#2d4a32] hover:bg-[#c9dfc0]'
          }`}
        >
          {studio.fogEnabled ? 'Fog On' : 'Fog Off'}
        </button>
      </div>

      {showWrapQuality && (
        <div className="space-y-2 pt-2 border-t border-[#478433]/20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#48664d]">Wrap Quality</span>
            <div className="flex items-center gap-0.5 p-0.5 bg-[#ecf4e7] rounded border border-[#478433]/30">
              {([2048, 4096] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => onUpdateStudio({ wrapResolution: res })}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded cursor-pointer ${
                    studio.wrapResolution === res
                      ? 'bg-[#b2ea95] text-[#162a18] font-semibold'
                      : 'text-[#2d4a32] hover:text-[#162a18]'
                  }`}
                >
                  {res === 4096 ? '4K' : '2K'}
                </button>
              ))}
            </div>
          </div>

          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#2d4a32] pt-1">
            Paper &amp; Print Finish
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#48664d]">
                <span>Paper Sheen</span>
                <span className="font-mono tabular-nums">{studio.paperSheen.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={studio.paperSheen}
                onChange={(e) => onUpdateStudio({ paperSheen: Number(e.target.value) })}
                className="w-full accent-[#2b614e] cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#48664d]">
                <span>Print Gloss</span>
                <span className="font-mono tabular-nums">{studio.printGloss.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={studio.printGloss}
                onChange={(e) => onUpdateStudio({ printGloss: Number(e.target.value) })}
                className="w-full accent-[#2b614e] cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#48664d]">
                <span>Print Rough</span>
                <span className="font-mono tabular-nums">{studio.printRoughness.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.04}
                max={0.65}
                step={0.01}
                value={studio.printRoughness}
                onChange={(e) => onUpdateStudio({ printRoughness: Number(e.target.value) })}
                className="w-full accent-[#2b614e] cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#48664d]">
                <span>Ink Relief</span>
                <span className="font-mono tabular-nums">{studio.printRelief.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={studio.printRelief}
                onChange={(e) => onUpdateStudio({ printRelief: Number(e.target.value) })}
                className="w-full accent-[#2b614e] cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* Lighting Sliders */}
      <div className="space-y-2 pt-2 border-t border-[#478433]/20">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#2d4a32]">Key Light</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-[#48664d] tabular-nums">
              {studio.keyIntensity.toFixed(2)}
            </span>
            <input
              type="color"
              aria-label="Key light color"
              value={studio.keyColor}
              onChange={(e) => onUpdateStudio({ keyColor: e.target.value })}
              className="w-5 h-4 rounded border border-[#478433]/40 bg-transparent cursor-pointer p-0"
            />
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={4}
          step={0.05}
          value={studio.keyIntensity}
          onChange={(e) => onUpdateStudio({ keyIntensity: Number(e.target.value) })}
          className="w-full accent-[#2b614e] cursor-pointer"
        />

        <div className="space-y-1">
          <div className="flex justify-between text-[#48664d]">
            <span>Key Azimuth</span>
            <span className="font-mono tabular-nums">{studio.keyAzimuthDeg}°</span>
          </div>
          <input
            type="range"
            min={-180}
            max={180}
            step={2}
            value={studio.keyAzimuthDeg}
            onChange={(e) => onUpdateStudio({ keyAzimuthDeg: Number(e.target.value) })}
            className="w-full accent-[#2b614e] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[#48664d]">
            <span>Key Elevation</span>
            <span className="font-mono tabular-nums">{studio.keyElevationDeg}°</span>
          </div>
          <input
            type="range"
            min={10}
            max={88}
            step={1}
            value={studio.keyElevationDeg}
            onChange={(e) => onUpdateStudio({ keyElevationDeg: Number(e.target.value) })}
            className="w-full accent-[#2b614e] cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#48664d]">
              <span>Fill</span>
              <span className="font-mono tabular-nums">{studio.fillIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.04}
              value={studio.fillIntensity}
              onChange={(e) => onUpdateStudio({ fillIntensity: Number(e.target.value) })}
              className="w-full accent-[#2b614e] cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#48664d]">
              <span>Rim</span>
              <span className="font-mono tabular-nums">{studio.rimIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.04}
              value={studio.rimIntensity}
              onChange={(e) => onUpdateStudio({ rimIntensity: Number(e.target.value) })}
              className="w-full accent-[#2b614e] cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#48664d]">
              <span>Ambient</span>
              <span className="font-mono tabular-nums">{studio.ambientIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.8}
              step={0.04}
              value={studio.ambientIntensity}
              onChange={(e) => onUpdateStudio({ ambientIntensity: Number(e.target.value) })}
              className="w-full accent-[#2b614e] cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#48664d]">
              <span>Env IBL</span>
              <span className="font-mono tabular-nums">{studio.envIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.02}
              value={studio.envIntensity}
              onChange={(e) => onUpdateStudio({ envIntensity: Number(e.target.value) })}
              className="w-full accent-[#2b614e] cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#48664d]">
              <span>Shadow</span>
              <span className="font-mono tabular-nums">{studio.shadowOpacity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.02}
              value={studio.shadowOpacity}
              onChange={(e) => onUpdateStudio({ shadowOpacity: Number(e.target.value) })}
              className="w-full accent-[#2b614e] cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#48664d]">
              <span>Softness</span>
              <span className="font-mono tabular-nums">{studio.shadowRadius.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={6}
              step={0.1}
              value={studio.shadowRadius}
              onChange={(e) => onUpdateStudio({ shadowRadius: Number(e.target.value) })}
              className="w-full accent-[#2b614e] cursor-pointer"
            />
          </div>
        </div>

        <div className="space-y-0.5">
          <div className="flex justify-between text-[#48664d]">
            <span>Exposure</span>
            <span className="font-mono tabular-nums">{studio.exposure.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.6}
            step={0.02}
            value={studio.exposure}
            onChange={(e) => onUpdateStudio({ exposure: Number(e.target.value) })}
            className="w-full accent-[#2b614e] cursor-pointer"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onApplyPreset('blender-dark')}
        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium rounded-md border bg-[#ecf4e7] border-[#478433]/35 text-[#2d4a32] hover:bg-[#c9dfc0] cursor-pointer"
      >
        <RotateCcw className="w-3 h-3" aria-hidden="true" />
        <span>Reset Scene</span>
      </button>
    </div>
  );
}
