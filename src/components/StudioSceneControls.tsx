import { ArrowLeftRight, Grid3x3, RotateCcw } from 'lucide-react';

export type WrapTextureRes = 2048 | 4096;
export type StudioPresetId = 'blender-dark' | 'blender-grey' | 'studio-light' | 'soft-sage';

export interface StudioSceneSettings {
  presetId: StudioPresetId | 'custom';
  bgColor: string;
  bgColor2: string;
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

export const STUDIO_SETTINGS_STORAGE_KEY = 'foldcraft.assembly3d.studioSettings.v3';

export const STUDIO_PRESETS: Record<StudioPresetId, { label: string; settings: StudioSceneSettings }> = {
  'blender-dark': {
    label: 'Blender Dark',
    settings: {
      presetId: 'blender-dark',
      bgColor: '#353535',
      bgColor2: '#171717',
      showGrid: false,
      fogEnabled: false,
      keyColor: '#fff6ea',
      keyIntensity: 1.85,
      keyAzimuthDeg: 42,
      keyElevationDeg: 44,
      fillIntensity: 0.56,
      rimIntensity: 0.62,
      ambientIntensity: 0.34,
      envIntensity: 0.52,
      shadowOpacity: 0.34,
      shadowRadius: 4.5,
      exposure: 1.0,
      wrapResolution: 4096,
      paperSheen: 0.46,
      printGloss: 0.92,
      printRoughness: 0.11,
      printRelief: 0.55,
    },
  },
  'blender-grey': {
    label: 'Blender Grey',
    settings: {
      presetId: 'blender-grey',
      bgColor: '#828282',
      bgColor2: '#525252',
      showGrid: false,
      fogEnabled: false,
      keyColor: '#fff8ef',
      keyIntensity: 1.78,
      keyAzimuthDeg: 40,
      keyElevationDeg: 46,
      fillIntensity: 0.58,
      rimIntensity: 0.56,
      ambientIntensity: 0.38,
      envIntensity: 0.5,
      shadowOpacity: 0.3,
      shadowRadius: 4.6,
      exposure: 1.0,
      wrapResolution: 4096,
      paperSheen: 0.44,
      printGloss: 0.92,
      printRoughness: 0.11,
      printRelief: 0.52,
    },
  },
  'studio-light': {
    label: 'Light',
    settings: {
      presetId: 'studio-light',
      bgColor: '#f6f1e6',
      bgColor2: '#d8ccb8',
      showGrid: true,
      fogEnabled: false,
      keyColor: '#fff5e6',
      keyIntensity: 1.62,
      keyAzimuthDeg: 42,
      keyElevationDeg: 48,
      fillIntensity: 0.66,
      rimIntensity: 0.52,
      ambientIntensity: 0.46,
      envIntensity: 0.54,
      shadowOpacity: 0.22,
      shadowRadius: 5.0,
      exposure: 0.98,
      wrapResolution: 4096,
      paperSheen: 0.42,
      printGloss: 0.9,
      printRoughness: 0.12,
      printRelief: 0.48,
    },
  },
  'soft-sage': {
    label: 'Cardboard',
    settings: {
      presetId: 'soft-sage',
      bgColor: '#6d6253',
      bgColor2: '#3f372c',
      showGrid: true,
      fogEnabled: true,
      keyColor: '#fff1dc',
      keyIntensity: 1.72,
      keyAzimuthDeg: 46,
      keyElevationDeg: 44,
      fillIntensity: 0.6,
      rimIntensity: 0.68,
      ambientIntensity: 0.48,
      envIntensity: 0.56,
      shadowOpacity: 0.26,
      shadowRadius: 4.8,
      exposure: 1.0,
      wrapResolution: 4096,
      paperSheen: 0.48,
      printGloss: 0.92,
      printRoughness: 0.11,
      printRelief: 0.55,
    },
  },
};

export const BG_GRADIENT_SWATCHES: Array<{ label: string; c1: string; c2: string }> = [
  { label: 'Dark Studio', c1: '#353535', c2: '#171717' },
  { label: 'Neutral Grey', c1: '#828282', c2: '#525252' },
  { label: 'Warm Paper', c1: '#f6f1e6', c2: '#d8ccb8' },
  { label: 'Cardboard', c1: '#6d6253', c2: '#3f372c' },
  { label: 'Espresso Noir', c1: '#2f271e', c2: '#15110c' },
  { label: 'Soft Sage', c1: '#e6ece4', c2: '#c5d0c2' },
];

export function loadInitialStudioSettings(): StudioSceneSettings {
  try {
    const raw = window.localStorage.getItem(STUDIO_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioSceneSettings>;
      const merged = { ...STUDIO_PRESETS['blender-dark'].settings, ...parsed };
      if (!parsed.bgColor2) {
        merged.bgColor2 = merged.bgColor;
      }
      return merged;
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
                  ? 'bg-[#d6cab3] dark:bg-[#3a414e] border-[#4d453a]/55 dark:border-[#c99a5b]/70 text-[#252019] dark:text-white font-semibold'
                  : 'bg-[#f4efe4] dark:bg-[#1f2329] border-[#c4b8a1]/30 dark:border-[#323842] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
              }`}
            >
              {STUDIO_PRESETS[pid].label}
            </button>
          );
        })}
      </div>

      {/* Background Gradient (Color 1 & Color 2) + Dual Swatches */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#4d453a] dark:text-[#f2f0ec]">Background Gradient</span>
          <button
            type="button"
            title="Swap Color 1 & Color 2"
            onClick={() =>
              onUpdateStudio({ bgColor: studio.bgColor2, bgColor2: studio.bgColor })
            }
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#c4b8a1]/40 dark:border-[#383e48] bg-[#f4efe4] dark:bg-[#1f2329] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] text-[10px] text-[#4d453a] dark:text-[#f2f0ec] cursor-pointer"
          >
            <ArrowLeftRight className="w-2.5 h-2.5" aria-hidden="true" />
            <span>Swap</span>
          </button>
        </div>

        <div
          className="h-2.5 w-full rounded border border-[#c4b8a1]/45 dark:border-[#3a404a]"
          style={{
            background: `linear-gradient(90deg, ${studio.bgColor} 0%, ${studio.bgColor2} 100%)`,
          }}
        />

        <div className="grid grid-cols-2 gap-1.5">
          <label className="flex items-center justify-between gap-1.5 px-2 py-1 rounded border border-[#c4b8a1]/35 dark:border-[#343a44] bg-[#f4efe4]/80 dark:bg-[#1f2329]/85 cursor-pointer">
            <div className="min-w-0">
              <span className="block text-[9px] text-[#6b6152] dark:text-[#d8d4cc] leading-tight">Color 1</span>
              <span className="font-mono text-[10px] text-[#252019] dark:text-white uppercase">
                {studio.bgColor}
              </span>
            </div>
            <input
              type="color"
              aria-label="3D scene background gradient Color 1"
              value={studio.bgColor}
              onChange={(e) => onUpdateStudio({ bgColor: e.target.value })}
              className="w-6 h-5 rounded border border-[#c4b8a1]/40 dark:border-[#383e48] bg-transparent cursor-pointer p-0 shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-1.5 px-2 py-1 rounded border border-[#c4b8a1]/35 dark:border-[#343a44] bg-[#f4efe4]/80 dark:bg-[#1f2329]/85 cursor-pointer">
            <div className="min-w-0">
              <span className="block text-[9px] text-[#6b6152] dark:text-[#d8d4cc] leading-tight">Color 2</span>
              <span className="font-mono text-[10px] text-[#252019] dark:text-white uppercase">
                {studio.bgColor2}
              </span>
            </div>
            <input
              type="color"
              aria-label="3D scene background gradient Color 2"
              value={studio.bgColor2}
              onChange={(e) => onUpdateStudio({ bgColor2: e.target.value })}
              className="w-6 h-5 rounded border border-[#c4b8a1]/40 dark:border-[#383e48] bg-transparent cursor-pointer p-0 shrink-0"
            />
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          {BG_GRADIENT_SWATCHES.map((sw) => {
            const active =
              studio.bgColor.toLowerCase() === sw.c1.toLowerCase() &&
              studio.bgColor2.toLowerCase() === sw.c2.toLowerCase();
            return (
              <button
                key={sw.label}
                type="button"
                title={`${sw.label} (${sw.c1} → ${sw.c2})`}
                onClick={() => onUpdateStudio({ bgColor: sw.c1, bgColor2: sw.c2 })}
                className={`w-6 h-5 rounded border cursor-pointer transition-transform ${
                  active
                    ? 'border-[#252019] dark:border-white ring-1 ring-[#5d4d38] scale-110'
                    : 'border-[#c4b8a1]/40 dark:border-[#383e48] hover:scale-105'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${sw.c1} 0%, ${sw.c2} 100%)`,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Grid, Fog & optional Wrap Texture Quality */}
      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#c4b8a1]/20 dark:border-[#2a2f38]">
        <button
          type="button"
          onClick={() => onUpdateStudio({ showGrid: !studio.showGrid })}
          className={`inline-flex items-center justify-center gap-1 py-1 px-2 rounded-md border font-medium cursor-pointer ${
            studio.showGrid
              ? 'bg-[#5d4d38] dark:bg-[#8a6534] border-[#453929] dark:border-[#b5894f] text-[#faf6ed]'
              : 'bg-[#f4efe4] dark:bg-[#1f2329] border-[#c4b8a1]/30 dark:border-[#323842] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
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
              ? 'bg-[#5d4d38] dark:bg-[#8a6534] border-[#453929] dark:border-[#b5894f] text-[#faf6ed]'
              : 'bg-[#f4efe4] dark:bg-[#1f2329] border-[#c4b8a1]/30 dark:border-[#323842] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44]'
          }`}
        >
          {studio.fogEnabled ? 'Fog On' : 'Fog Off'}
        </button>
      </div>

      {showWrapQuality && (
        <div className="space-y-2 pt-2 border-t border-[#c4b8a1]/20 dark:border-[#2a2f38]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#6b6152] dark:text-[#d8d4cc]">Wrap Quality</span>
            <div className="flex items-center gap-0.5 p-0.5 bg-[#f4efe4] dark:bg-[#1f2329] rounded border border-[#c4b8a1]/30 dark:border-[#323842]">
              {([2048, 4096] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => onUpdateStudio({ wrapResolution: res })}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded cursor-pointer ${
                    studio.wrapResolution === res
                      ? 'bg-[#d6cab3] dark:bg-[#3a414e] text-[#252019] dark:text-white font-semibold'
                      : 'text-[#4d453a] dark:text-[#f2f0ec] hover:text-[#252019] dark:hover:text-white'
                  }`}
                >
                  {res === 4096 ? '4K' : '2K'}
                </button>
              ))}
            </div>
          </div>

          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#4d453a] dark:text-[#f2f0ec] pt-1">
            Paper &amp; Print Finish
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
                className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
                className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
                className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
                className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* Lighting Sliders */}
      <div className="space-y-2 pt-2 border-t border-[#c4b8a1]/20 dark:border-[#2a2f38]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#4d453a] dark:text-[#f2f0ec]">Key Light</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-[#6b6152] dark:text-[#d8d4cc] tabular-nums">
              {studio.keyIntensity.toFixed(2)}
            </span>
            <input
              type="color"
              aria-label="Key light color"
              value={studio.keyColor}
              onChange={(e) => onUpdateStudio({ keyColor: e.target.value })}
              className="w-5 h-4 rounded border border-[#c4b8a1]/40 dark:border-[#383e48] bg-transparent cursor-pointer p-0"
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
          className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
        />

        <div className="space-y-1">
          <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
            className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
            className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
              className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
            />
          </div>
        </div>

        <div className="space-y-0.5">
          <div className="flex justify-between text-[#6b6152] dark:text-[#d8d4cc]">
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
            className="w-full accent-[#5d4d38] dark:accent-[#c99a5b] cursor-pointer"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onApplyPreset('blender-dark')}
        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium rounded-md border bg-[#f4efe4] dark:bg-[#1f2329] border-[#c4b8a1]/35 dark:border-[#343a44] text-[#4d453a] dark:text-[#f2f0ec] hover:bg-[#dcd2be] dark:hover:bg-[#343a44] cursor-pointer"
      >
        <RotateCcw className="w-3 h-3" aria-hidden="true" />
        <span>Reset Scene</span>
      </button>
    </div>
  );
}
