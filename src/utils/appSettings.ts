import { useCallback, useEffect, useState } from 'react';
import type { Unit } from '../types/dieline';
import type { AaMode } from './threeAaComposer';
import { applyWindowBandGradientToDom, loadWindowBandGradient } from './windowBandGradient';

export type ThemePreference = 'light' | 'dark' | 'system';
export type VSyncMode = 'vsync' | '60fps' | '30fps' | 'uncapped';
export type PixelRatioCap = 1 | 1.5 | 2;
export type UndoStepsOption = 20 | 50 | 80 | 150 | 300;
export type CacheLimitMbOption = 64 | 128 | 256 | 512;
export type AutoSaveIntervalOption = 0 | 15 | 30 | 60;

export interface AppSettings {
  // Appearance
  theme: ThemePreference;
  reducedMotion: boolean;
  highContrastMode: boolean;
  compactInterface: boolean;

  // Graphics & 3D Viewport
  antiAliasing: AaMode;
  vsyncMode: VSyncMode;
  pixelRatioCap: PixelRatioCap;
  shadowsEnabled: boolean;

  // History, Memory & Cache
  maxUndoSteps: UndoStepsOption;
  cacheLimitMb: CacheLimitMbOption;

  // Files & Auto-Save
  saveFolderName: string;
  fileNamePrefix: string;
  autoSaveIntervalSec: AutoSaveIntervalOption;
  exportNamingIncludeDims: boolean;

  // General Website Settings
  defaultUnit: Unit;
  showGridByDefault: boolean;
  adaptiveCursor: boolean;
  confirmBeforeDelete: boolean;
  keyboardShortcuts: boolean;
  toastNotifications: boolean;
}

export const APP_SETTINGS_STORAGE_KEY = 'formacad_app_settings_v1';
export const SETTINGS_CHANGED_EVENT = 'formacad:settings-changed';
export const CLEAR_CACHES_EVENT = 'formacad:clear-caches';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'light',
  reducedMotion: false,
  highContrastMode: false,
  compactInterface: false,
  antiAliasing: 'msaa-4x',
  vsyncMode: 'vsync',
  pixelRatioCap: 2,
  shadowsEnabled: true,
  maxUndoSteps: 80,
  cacheLimitMb: 256,
  saveFolderName: 'Downloads (Browser Default)',
  fileNamePrefix: '',
  autoSaveIntervalSec: 15,
  exportNamingIncludeDims: false,
  defaultUnit: 'mm',
  showGridByDefault: true,
  adaptiveCursor: true,
  confirmBeforeDelete: true,
  keyboardShortcuts: true,
  toastNotifications: true,
};

function sanitizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APP_SETTINGS };
  const validThemes: ThemePreference[] = ['light', 'dark', 'system'];
  const validAa: AaMode[] = ['off', 'fxaa', 'msaa-2x', 'msaa-4x', 'msaa-8x'];
  const validVsync: VSyncMode[] = ['vsync', '60fps', '30fps', 'uncapped'];
  const validDpr: PixelRatioCap[] = [1, 1.5, 2];
  const validUndo: UndoStepsOption[] = [20, 50, 80, 150, 300];
  const validCache: CacheLimitMbOption[] = [64, 128, 256, 512];
  const validAutoSave: AutoSaveIntervalOption[] = [0, 15, 30, 60];

  return {
    theme: validThemes.includes(raw.theme as ThemePreference)
      ? (raw.theme as ThemePreference)
      : DEFAULT_APP_SETTINGS.theme,
    reducedMotion:
      typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : DEFAULT_APP_SETTINGS.reducedMotion,
    highContrastMode:
      typeof raw.highContrastMode === 'boolean'
        ? raw.highContrastMode
        : DEFAULT_APP_SETTINGS.highContrastMode,
    compactInterface:
      typeof raw.compactInterface === 'boolean'
        ? raw.compactInterface
        : DEFAULT_APP_SETTINGS.compactInterface,
    antiAliasing: validAa.includes(raw.antiAliasing as AaMode)
      ? (raw.antiAliasing as AaMode)
      : DEFAULT_APP_SETTINGS.antiAliasing,
    vsyncMode: validVsync.includes(raw.vsyncMode as VSyncMode)
      ? (raw.vsyncMode as VSyncMode)
      : DEFAULT_APP_SETTINGS.vsyncMode,
    pixelRatioCap: validDpr.includes(raw.pixelRatioCap as PixelRatioCap)
      ? (raw.pixelRatioCap as PixelRatioCap)
      : DEFAULT_APP_SETTINGS.pixelRatioCap,
    shadowsEnabled:
      typeof raw.shadowsEnabled === 'boolean'
        ? raw.shadowsEnabled
        : DEFAULT_APP_SETTINGS.shadowsEnabled,
    maxUndoSteps: validUndo.includes(raw.maxUndoSteps as UndoStepsOption)
      ? (raw.maxUndoSteps as UndoStepsOption)
      : DEFAULT_APP_SETTINGS.maxUndoSteps,
    cacheLimitMb: validCache.includes(raw.cacheLimitMb as CacheLimitMbOption)
      ? (raw.cacheLimitMb as CacheLimitMbOption)
      : DEFAULT_APP_SETTINGS.cacheLimitMb,
    saveFolderName:
      typeof raw.saveFolderName === 'string' && raw.saveFolderName.trim()
        ? raw.saveFolderName.trim()
        : DEFAULT_APP_SETTINGS.saveFolderName,
    fileNamePrefix:
      typeof raw.fileNamePrefix === 'string'
        ? raw.fileNamePrefix.slice(0, 28)
        : DEFAULT_APP_SETTINGS.fileNamePrefix,
    autoSaveIntervalSec: validAutoSave.includes(raw.autoSaveIntervalSec as AutoSaveIntervalOption)
      ? (raw.autoSaveIntervalSec as AutoSaveIntervalOption)
      : DEFAULT_APP_SETTINGS.autoSaveIntervalSec,
    exportNamingIncludeDims:
      typeof raw.exportNamingIncludeDims === 'boolean'
        ? raw.exportNamingIncludeDims
        : DEFAULT_APP_SETTINGS.exportNamingIncludeDims,
    defaultUnit: raw.defaultUnit === 'in' ? 'in' : 'mm',
    showGridByDefault:
      typeof raw.showGridByDefault === 'boolean'
        ? raw.showGridByDefault
        : DEFAULT_APP_SETTINGS.showGridByDefault,
    adaptiveCursor:
      typeof raw.adaptiveCursor === 'boolean'
        ? raw.adaptiveCursor
        : DEFAULT_APP_SETTINGS.adaptiveCursor,
    confirmBeforeDelete:
      typeof raw.confirmBeforeDelete === 'boolean'
        ? raw.confirmBeforeDelete
        : DEFAULT_APP_SETTINGS.confirmBeforeDelete,
    keyboardShortcuts:
      typeof raw.keyboardShortcuts === 'boolean'
        ? raw.keyboardShortcuts
        : DEFAULT_APP_SETTINGS.keyboardShortcuts,
    toastNotifications:
      typeof raw.toastNotifications === 'boolean'
        ? raw.toastNotifications
        : DEFAULT_APP_SETTINGS.toastNotifications,
  };
}

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_APP_SETTINGS };
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    return sanitizeSettings(JSON.parse(raw) as Partial<AppSettings>);
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function resolveEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyAppSettingsToDom(settings: AppSettings): 'light' | 'dark' {
  const effective = resolveEffectiveTheme(settings.theme);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const isDark = effective === 'dark';
    root.classList.toggle('dark', isDark);
    root.classList.toggle('fc-reduce-motion', settings.reducedMotion);
    root.classList.toggle('fc-high-contrast', settings.highContrastMode);
    root.classList.toggle('fc-compact', settings.compactInterface);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    applyWindowBandGradientToDom(loadWindowBandGradient(), isDark);
  }
  return effective;
}

export function saveAppSettings(next: AppSettings): void {
  const clean = sanitizeSettings(next);
  try {
    window.localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore quota errors
  }
  applyAppSettingsToDom(clean);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<AppSettings>(SETTINGS_CHANGED_EVENT, { detail: clean }));
  }
}

export function useAppSettings() {
  const [settings, setSettingsState] = useState<AppSettings>(() => {
    const loaded = loadAppSettings();
    applyAppSettingsToDom(loaded);
    return loaded;
  });

  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>(() =>
    resolveEffectiveTheme(settings.theme)
  );

  useEffect(() => {
    const eff = applyAppSettingsToDom(settings);
    setEffectiveTheme(eff);
  }, [settings]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onSettingsEvent = (e: Event) => {
      const detail = (e as CustomEvent<AppSettings>).detail;
      if (detail) setSettingsState(sanitizeSettings(detail));
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === APP_SETTINGS_STORAGE_KEY) {
        setSettingsState(loadAppSettings());
      }
    };

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const onMqChange = () => {
      const latest = loadAppSettings();
      if (latest.theme === 'system') {
        const eff = applyAppSettingsToDom(latest);
        setEffectiveTheme(eff);
      }
    };

    window.addEventListener(SETTINGS_CHANGED_EVENT, onSettingsEvent);
    window.addEventListener('storage', onStorage);
    mq?.addEventListener('change', onMqChange);

    return () => {
      window.removeEventListener(SETTINGS_CHANGED_EVENT, onSettingsEvent);
      window.removeEventListener('storage', onStorage);
      mq?.removeEventListener('change', onMqChange);
    };
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => {
      const current = loadAppSettings();
      const next =
        typeof patch === 'function'
          ? sanitizeSettings(patch(current))
          : sanitizeSettings({ ...current, ...patch });
      setSettingsState(next);
      saveAppSettings(next);
    },
    []
  );

  const resetSettings = useCallback(() => {
    const fresh = { ...DEFAULT_APP_SETTINGS };
    saveAppSettings(fresh);
    setSettingsState(fresh);
  }, []);

  return {
    settings,
    effectiveTheme,
    isDark: effectiveTheme === 'dark',
    updateSettings,
    resetSettings,
  };
}

export interface StorageBreakdown {
  totalBytes: number;
  projectsBytes: number;
  presetsBytes: number;
  transientBytes: number;
  otherBytes: number;
}

const TRANSIENT_UI_KEYS = [
  'formacad_3d_preview_width_v1',
  'formacad_show_3d_preview_v1',
  'formacad_studio_controls_v1',
];

export function estimateAppStorageBytes(): StorageBreakdown {
  if (typeof window === 'undefined') {
    return { totalBytes: 0, projectsBytes: 0, presetsBytes: 0, transientBytes: 0, otherBytes: 0 };
  }
  let projectsBytes = 0;
  let presetsBytes = 0;
  let transientBytes = 0;
  let otherBytes = 0;

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const val = window.localStorage.getItem(key) ?? '';
      const bytes = (key.length + val.length) * 2;
      if (key === 'formacad_projects_workspace_v1') {
        projectsBytes += bytes;
      } else if (key === 'formacad_saved_presets_v1') {
        presetsBytes += bytes;
      } else if (TRANSIENT_UI_KEYS.includes(key)) {
        transientBytes += bytes;
      } else if (key.startsWith('formacad_')) {
        otherBytes += bytes;
      }
    }
  } catch {
    // ignore storage read errors
  }

  return {
    totalBytes: projectsBytes + presetsBytes + transientBytes + otherBytes,
    projectsBytes,
    presetsBytes,
    transientBytes,
    otherBytes,
  };
}

export function clearAppTransientCaches(): number {
  let clearedCount = 0;
  if (typeof window !== 'undefined') {
    for (const key of TRANSIENT_UI_KEYS) {
      try {
        if (window.localStorage.getItem(key) !== null) {
          window.localStorage.removeItem(key);
          clearedCount++;
        }
      } catch {
        // ignore
      }
    }
    window.dispatchEvent(new CustomEvent(CLEAR_CACHES_EVENT));
  }
  return clearedCount;
}

export function getMinFrameIntervalMs(vsyncMode: VSyncMode): number {
  switch (vsyncMode) {
    case '60fps':
      return 1000 / 60;
    case '30fps':
      return 1000 / 30;
    case 'uncapped':
    case 'vsync':
    default:
      return 0;
  }
}
