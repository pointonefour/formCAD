import {
  BoxParams,
  DrawerCompartmentConfig,
  FoamDesignState,
  ImportedMeshMeta,
  PartScope,
  WrapDesignMap,
  WrapElement,
  WrapTargetId,
} from '../types/dieline';
import {
  CREASER_DOCUMENT_FORMAT,
  type CreaserDocumentArtworkItem,
} from './creaserFormat';
import { clonePaperBody, createPaperCompartmentBody } from './compartmentMeshEngine';
import { createInitialFoamState } from './foamBooleanEngine';
import { clonePaperTrays, cloneSubContainers } from './insertAddonsEngine';
import { DEFAULT_BOX_PARAMS, getDrawerCount } from './presets';
import { createDefaultWrapDesigns, getDefaultWrapTargetForStyle } from './wrapUvEngine';
import { saveBlobWithLocation } from '../utils/fileLocationManager';

export type ProjectWorkspaceView =
  | 'dieline'
  | 'wrap'
  | 'compartment'
  | 'assembly3d'
  | 'spec'
  | 'presets';

export const PROJECT_LOGO_URL = '/assets/aistudio/newlogolightmode_531c016e.png';
export const PROJECTS_STORAGE_KEY = 'formacad_projects_workspace_v1';

export interface ProjectDocument {
  id: string;
  fileName: string;
  updatedAt: string;
  savedAt: string | null;
  isDirty: boolean;
  isOpen: boolean;
  lastActiveView: ProjectWorkspaceView;
  params: BoxParams;
  scope: PartScope;
  wrapDesigns: WrapDesignMap;
  wrapTarget: WrapTargetId;
  drawerSlots: DrawerCompartmentConfig[];
  activeDrawerIndex: number;
  simProgress: number;
}

export interface FormaCadProjectJson {
  format: 'formacad-project';
  version: 1;
  app: 'Creaser' | 'FormaCAD';
  fileName: string;
  savedAt: string;
  params: BoxParams;
  scope: PartScope;
  wrapDesigns: WrapDesignMap;
  wrapTarget: WrapTargetId;
  drawerSlots: DrawerCompartmentConfig[];
  activeDrawerIndex: number;
  simProgress: number;
}

export interface StoredWorkspaceState {
  projects: ProjectDocument[];
  activeProjectId: string | null;
}

export function createProjectId(): string {
  return `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeFileBaseName(name: string, fallback = 'Untitled Box'): string {
  const cleaned = name
    .trim()
    .replace(/\.(json|pdf|svg|dxf|glb|obj)$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^-+|-+$/g, '')
    .trim();
  return cleaned || fallback;
}

export function slugifyFileName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/\.json$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'untitled-box';
}

export function ensureJsonExtension(name: string): string {
  const trimmed = name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-');
  if (!trimmed) return 'Untitled Box.json';
  return /\.json$/i.test(trimmed) ? trimmed : `${trimmed}.json`;
}

export function cloneFoamState(f: FoamDesignState): FoamDesignState {
  return {
    ...f,
    cutouts: Array.isArray(f.cutouts)
      ? f.cutouts.map((c) =>
          c.kind === 'sdf'
            ? {
                ...c,
                contours: c.contours.map((loop) =>
                  loop.map(([x, z]) => [x, z] as [number, number])
                ),
              }
            : { ...c }
        )
      : [],
  };
}

export function cloneImportedMetasList(list: ImportedMeshMeta[]): ImportedMeshMeta[] {
  if (!Array.isArray(list)) return [];
  return list.map((m) => ({
    ...m,
    position: [...m.position] as [number, number, number],
    rotationDeg: [...m.rotationDeg] as [number, number, number],
    rawSizeMm: [...m.rawSizeMm] as [number, number, number],
  }));
}

export function createDefaultDrawerSlot(params: BoxParams): DrawerCompartmentConfig {
  const initialBody = createPaperCompartmentBody(params, 0);
  return {
    mode: 'paper',
    paperBodies: [initialBody],
    activePaperBodyId: initialBody.id,
    foamState: createInitialFoamState(params),
    importedMeshes: [],
    subContainers: [],
    paperTrays: [],
  };
}

export function cloneDrawerSlot(src: DrawerCompartmentConfig): DrawerCompartmentConfig {
  const clonedBodies =
    Array.isArray(src.paperBodies) && src.paperBodies.length > 0
      ? src.paperBodies.map(clonePaperBody)
      : [];
  return {
    mode: src.mode === 'foam' ? 'foam' : 'paper',
    paperBodies: clonedBodies,
    activePaperBodyId: clonedBodies.some((b) => b.id === src.activePaperBodyId)
      ? src.activePaperBodyId
      : clonedBodies[0]?.id ?? 'body-1',
    foamState: cloneFoamState(src.foamState),
    importedMeshes: cloneImportedMetasList(src.importedMeshes ?? []),
    subContainers: cloneSubContainers(src.subContainers),
    paperTrays: clonePaperTrays(src.paperTrays),
  };
}

function cloneWrapDesigns(designs: WrapDesignMap): WrapDesignMap {
  return JSON.parse(JSON.stringify(designs)) as WrapDesignMap;
}

export function createProjectDocument(
  paramsInput?: Partial<BoxParams>,
  overrides?: Partial<ProjectDocument>
): ProjectDocument {
  const params: BoxParams = {
    ...DEFAULT_BOX_PARAMS,
    ...paramsInput,
  };
  const count = getDrawerCount(params);
  const now = new Date().toISOString();
  const baseName = overrides?.fileName ?? `${sanitizeFileBaseName(params.partName, 'Untitled Box')}.json`;
  return {
    id: overrides?.id ?? createProjectId(),
    fileName: ensureJsonExtension(baseName),
    updatedAt: overrides?.updatedAt ?? now,
    savedAt: overrides?.savedAt ?? null,
    isDirty: overrides?.isDirty ?? false,
    isOpen: overrides?.isOpen ?? true,
    lastActiveView: overrides?.lastActiveView ?? 'dieline',
    params,
    scope: overrides?.scope ?? 'all',
    wrapDesigns: overrides?.wrapDesigns
      ? cloneWrapDesigns(overrides.wrapDesigns)
      : createDefaultWrapDesigns(),
    wrapTarget: overrides?.wrapTarget ?? getDefaultWrapTargetForStyle(params.style),
    drawerSlots:
      overrides?.drawerSlots && overrides.drawerSlots.length > 0
        ? overrides.drawerSlots.map((slot) => cloneDrawerSlot(slot))
        : Array.from({ length: count }, () => createDefaultDrawerSlot(params)),
    activeDrawerIndex: overrides?.activeDrawerIndex ?? 0,
    simProgress: typeof overrides?.simProgress === 'number' ? overrides.simProgress : 100,
  };
}

export function duplicateProjectDocument(src: ProjectDocument): ProjectDocument {
  const nextPartName = `${src.params.partName || 'Untitled Project'} Copy`;
  const now = new Date().toISOString();
  return {
    ...src,
    id: createProjectId(),
    fileName: ensureJsonExtension(`${sanitizeFileBaseName(nextPartName, 'Untitled Project Copy')}.json`),
    updatedAt: now,
    savedAt: null,
    isDirty: true,
    isOpen: true,
    params: {
      ...src.params,
      partName: nextPartName,
    },
    wrapDesigns: cloneWrapDesigns(src.wrapDesigns),
    drawerSlots: src.drawerSlots.map((slot) => cloneDrawerSlot(slot)),
  };
}

export function serializeProjectJson(doc: ProjectDocument, fileNameOverride?: string): {
  fileName: string;
  json: string;
  savedAt: string;
} {
  const fileName = ensureJsonExtension(fileNameOverride ?? doc.fileName);
  const savedAt = new Date().toISOString();
  const payload: FormaCadProjectJson = {
    format: 'formacad-project',
    version: 1,
    app: 'Creaser',
    fileName,
    savedAt,
    params: doc.params,
    scope: doc.scope,
    wrapDesigns: doc.wrapDesigns,
    wrapTarget: doc.wrapTarget,
    drawerSlots: doc.drawerSlots.map((slot) => ({
      ...slot,
      // Live Three.js mesh groups cannot be serialized into JSON config files
      importedMeshes: [],
    })),
    activeDrawerIndex: doc.activeDrawerIndex,
    simProgress: doc.simProgress,
  };
  return {
    fileName,
    json: JSON.stringify(payload, null, 2),
    savedAt,
  };
}

export function downloadProjectJson(
  doc: ProjectDocument,
  fileNameOverride?: string,
  fileNamePrefix = ''
): {
  fileName: string;
  savedAt: string;
} {
  const { fileName, json, savedAt } = serializeProjectJson(doc, fileNameOverride);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  void saveBlobWithLocation(blob, fileName, fileNamePrefix);
  return { fileName, savedAt };
}

function hydrateDrawerSlots(rawSlots: unknown, params: BoxParams): DrawerCompartmentConfig[] {
  const count = getDrawerCount(params);
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
    return Array.from({ length: count }, () => createDefaultDrawerSlot(params));
  }
  const hydrated = rawSlots.map((entry) => {
    const fallback = createDefaultDrawerSlot(params);
    if (!entry || typeof entry !== 'object') return fallback;
    const obj = entry as Partial<DrawerCompartmentConfig>;
    const validBodies =
      Array.isArray(obj.paperBodies) && obj.paperBodies.length > 0
        ? obj.paperBodies
            .filter((b) => b && typeof b === 'object' && b.mesh && b.mesh.faces)
            .map((b) => clonePaperBody(b))
        : fallback.paperBodies;
    const activePaperBodyId =
      typeof obj.activePaperBodyId === 'string' &&
      validBodies.some((b) => b.id === obj.activePaperBodyId)
        ? obj.activePaperBodyId
        : validBodies[0].id;
    const foamState =
      obj.foamState && typeof obj.foamState === 'object' && Array.isArray(obj.foamState.cutouts)
        ? cloneFoamState({ ...fallback.foamState, ...obj.foamState })
        : fallback.foamState;
    return {
      mode: obj.mode === 'foam' ? 'foam' : 'paper',
      paperBodies: validBodies,
      activePaperBodyId,
      foamState,
      importedMeshes: [],
    } satisfies DrawerCompartmentConfig;
  });
  while (hydrated.length < count) {
    hydrated.push(createDefaultDrawerSlot(params));
  }
  return hydrated;
}

function hydrateWrapDesigns(raw: unknown): WrapDesignMap {
  const defaults = createDefaultWrapDesigns();
  if (!raw || typeof raw !== 'object') return defaults;
  const merged: WrapDesignMap = { ...defaults };
  const record = raw as Record<string, unknown>;
  for (const key of Object.keys(defaults) as WrapTargetId[]) {
    const incoming = record[key];
    if (incoming && typeof incoming === 'object') {
      merged[key] = {
        ...defaults[key],
        ...(incoming as Partial<WrapDesignMap[WrapTargetId]>),
      };
    }
  }
  return merged;
}

export function parseProjectJson(
  rawText: string,
  sourceFileName: string
):
  | {
      ok: true;
      project: ProjectDocument;
      recommendedView?: ProjectWorkspaceView;
      warning?: string;
    }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Invalid Creaser configuration file.' };
  }

  const obj = parsed as Record<string, unknown>;
  const isCreaserDoc = obj.format === CREASER_DOCUMENT_FORMAT;
  const hasParamsObject = obj.params && typeof obj.params === 'object';
  const rawParams = hasParamsObject
    ? (obj.params as Partial<BoxParams>)
    : typeof obj.style === 'string' && typeof obj.length === 'number'
      ? (obj as unknown as Partial<BoxParams>)
      : null;

  if (!rawParams) {
    return {
      ok: false,
      error: 'Missing Creaser box parameters in this .json file.',
    };
  }

  const validStyles: BoxParams['style'][] = [
    'telescoping',
    'shoulder',
    'magnetic',
    'drawer',
    'rte',
    'ste',
    'crashlock',
    'rsc',
    'reft',
    'bag',
    'gable',
    'cylinder',
    'pillow',
    'polygon',
    'pizza',
  ];
  const rawStyle = rawParams.style as string | undefined;
  const migratedStyle: BoxParams['style'] =
    rawStyle === 'tuck-top'
      ? 'reft'
      : validStyles.includes(rawStyle as BoxParams['style'])
        ? (rawStyle as BoxParams['style'])
        : DEFAULT_BOX_PARAMS.style;
  const mergedParams: BoxParams = {
    ...DEFAULT_BOX_PARAMS,
    ...rawParams,
    style: migratedStyle,
    reftLockType:
      rawStyle === 'tuck-top' ? rawParams.reftLockType ?? 'cherry' : rawParams.reftLockType,
  };

  const validScopes: PartScope[] = ['all', 'primary', 'secondary', 'tertiary'];
  const scope: PartScope = validScopes.includes(obj.scope as PartScope)
    ? (obj.scope as PartScope)
    : 'all';

  const wrapDesigns = hydrateWrapDesigns(obj.wrapDesigns);
  const validTargets = Object.keys(createDefaultWrapDesigns()) as WrapTargetId[];
  const wrapTarget: WrapTargetId = validTargets.includes(obj.wrapTarget as WrapTargetId)
    ? (obj.wrapTarget as WrapTargetId)
    : getDefaultWrapTargetForStyle(mergedParams.style);

  // Hydrate embedded panel artwork exported from Creaser for Figma (.creaser.json)
  let importedArtworkCount = 0;
  if (isCreaserDoc && Array.isArray(obj.artwork)) {
    for (const rawItem of obj.artwork) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<CreaserDocumentArtworkItem>;
      if (
        typeof item.imageDataUrl !== 'string' ||
        !item.imageDataUrl.startsWith('data:image/')
      ) {
        continue;
      }
      const targetId: WrapTargetId =
        item.targetId && validTargets.includes(item.targetId) ? item.targetId : wrapTarget;
      const w = typeof item.width === 'number' && Number.isFinite(item.width) ? Math.max(1, item.width) : 20;
      const h = typeof item.height === 'number' && Number.isFinite(item.height) ? Math.max(1, item.height) : 20;
      const el: WrapElement = {
        id: typeof item.id === 'string' && item.id ? item.id : `figma-${importedArtworkCount + 1}`,
        kind: 'image',
        x: typeof item.x === 'number' && Number.isFinite(item.x) ? item.x : 0,
        y: typeof item.y === 'number' && Number.isFinite(item.y) ? item.y : 0,
        width: w,
        height: h,
        rotation: typeof item.rotation === 'number' && Number.isFinite(item.rotation) ? item.rotation : 0,
        opacity:
          typeof item.opacity === 'number' && Number.isFinite(item.opacity)
            ? Math.max(0, Math.min(1, item.opacity))
            : 1,
        color: '#ffffff',
        imageDataUrl: item.imageDataUrl,
        imageAspect: w / h,
        isSvg: Boolean(item.isSvg || item.imageDataUrl.startsWith('data:image/svg+xml')),
        label: typeof item.label === 'string' && item.label ? item.label : `Figma Panel (${item.panelId ?? 'panel'})`,
      };
      wrapDesigns[targetId] = {
        ...wrapDesigns[targetId],
        elements: [...wrapDesigns[targetId].elements, el],
      };
      importedArtworkCount++;
    }
  }

  const drawerSlots = hydrateDrawerSlots(obj.drawerSlots, mergedParams);
  const rawDrawerIndex =
    typeof obj.activeDrawerIndex === 'number' ? Math.round(obj.activeDrawerIndex) : 0;
  const activeDrawerIndex = Math.max(0, Math.min(drawerSlots.length - 1, rawDrawerIndex));
  const simProgress =
    typeof obj.simProgress === 'number'
      ? Math.max(0, Math.min(100, obj.simProgress))
      : 100;

  const savedAt =
    typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString();
  const fileName = ensureJsonExtension(
    sourceFileName || (typeof obj.fileName === 'string' ? obj.fileName : mergedParams.partName)
  );

  const recommendedView: ProjectWorkspaceView =
    isCreaserDoc && importedArtworkCount > 0 ? 'assembly3d' : 'dieline';
  const warning =
    isCreaserDoc && obj.structureModified === true
      ? typeof obj.structureNotes === 'string' && obj.structureNotes.trim()
        ? obj.structureNotes.trim()
        : 'Cut or crease lines were modified in Figma — review the folded structure carefully before production.'
      : undefined;

  return {
    ok: true,
    recommendedView,
    ...(warning ? { warning } : {}),
    project: {
      id: createProjectId(),
      fileName,
      updatedAt: savedAt,
      savedAt,
      isDirty: false,
      isOpen: true,
      lastActiveView: recommendedView,
      params: mergedParams,
      scope,
      wrapDesigns,
      wrapTarget,
      drawerSlots,
      activeDrawerIndex,
      simProgress,
    },
  };
}

export function loadStoredWorkspace(): StoredWorkspaceState {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) {
      const starter = createProjectDocument(DEFAULT_BOX_PARAMS);
      return { projects: [starter], activeProjectId: starter.id };
    }
    const parsed = JSON.parse(raw) as Partial<StoredWorkspaceState>;
    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      const starter = createProjectDocument(DEFAULT_BOX_PARAMS);
      return { projects: [starter], activeProjectId: starter.id };
    }

    const validProjects: ProjectDocument[] = parsed.projects
      .filter((p) => p && typeof p === 'object' && p.params)
      .map((p) => {
        const legacyStyle = p.params.style as string | undefined;
        const mergedParams: BoxParams = {
          ...DEFAULT_BOX_PARAMS,
          ...p.params,
          style: legacyStyle === 'tuck-top' ? 'reft' : p.params.style,
          reftLockType:
            legacyStyle === 'tuck-top'
              ? p.params.reftLockType ?? 'cherry'
              : p.params.reftLockType,
        };
        return {
          id: typeof p.id === 'string' ? p.id : createProjectId(),
          fileName: ensureJsonExtension(
            typeof p.fileName === 'string'
              ? p.fileName
              : sanitizeFileBaseName(mergedParams.partName, 'Untitled Box')
          ),
          updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
          savedAt: typeof p.savedAt === 'string' ? p.savedAt : null,
          isDirty: Boolean(p.isDirty),
          isOpen: p.isOpen !== false,
          lastActiveView: (
            ['dieline', 'wrap', 'compartment', 'assembly3d', 'spec', 'presets'] as ProjectWorkspaceView[]
          ).includes(p.lastActiveView)
            ? p.lastActiveView
            : 'dieline',
          params: mergedParams,
          scope: (['all', 'primary', 'secondary', 'tertiary'] as PartScope[]).includes(p.scope)
            ? p.scope
            : 'all',
          wrapDesigns: hydrateWrapDesigns(p.wrapDesigns),
          wrapTarget: p.wrapTarget ?? getDefaultWrapTargetForStyle(mergedParams.style),
          drawerSlots: hydrateDrawerSlots(p.drawerSlots, mergedParams),
          activeDrawerIndex:
            typeof p.activeDrawerIndex === 'number' ? Math.max(0, p.activeDrawerIndex) : 0,
          simProgress:
            typeof p.simProgress === 'number' ? Math.max(0, Math.min(100, p.simProgress)) : 100,
        };
      });

    if (validProjects.length === 0) {
      const starter = createProjectDocument(DEFAULT_BOX_PARAMS);
      return { projects: [starter], activeProjectId: starter.id };
    }

    const openProject = validProjects.find((p) => p.id === parsed.activeProjectId && p.isOpen);
    const firstOpen = validProjects.find((p) => p.isOpen);
    return {
      projects: validProjects,
      activeProjectId: openProject?.id ?? firstOpen?.id ?? null,
    };
  } catch {
    const starter = createProjectDocument(DEFAULT_BOX_PARAMS);
    return { projects: [starter], activeProjectId: starter.id };
  }
}

export function saveStoredWorkspace(state: StoredWorkspaceState): void {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors (large embedded wrap logos still save cleanly via .json export)
  }
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Not saved yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getBoxStyleDisplayLabel(style: BoxParams['style']): string {
  switch (style) {
    case 'telescoping':
      return 'Telescoping';
    case 'shoulder':
      return 'Neck / Shoulder';
    case 'magnetic':
      return 'Magnetic Book';
    case 'drawer':
      return 'Drawer Sleeve';
    case 'rte':
      return 'Reverse Tuck';
    case 'ste':
      return 'Straight Tuck';
    case 'crashlock':
      return 'Crash-Lock Bottom';
    case 'rsc':
      return 'RSC (FEFCO 0201)';
    case 'reft':
      return 'Roll-End Front Tuck';
    case 'bag':
      return 'Paper Bag';
    case 'gable':
      return 'Gable Box';
    case 'cylinder':
      return 'Round Cylinder Tube';
    case 'pillow':
      return 'Pillow Box';
    case 'polygon':
      return 'Polygon Box';
    case 'pizza':
      return 'Pizza Box (0426)';
    default:
      return style;
  }
}
