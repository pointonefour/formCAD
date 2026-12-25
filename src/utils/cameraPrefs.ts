export type PreferredCameraProjection = 'perspective' | 'orthographic';

const CAMERA_PROJECTION_STORAGE_KEY = 'formacad_camera_projection_v1';

export function loadPreferredCameraProjection(): PreferredCameraProjection {
  try {
    const raw = window.localStorage.getItem(CAMERA_PROJECTION_STORAGE_KEY);
    if (raw === 'orthographic' || raw === 'ortho') return 'orthographic';
    if (raw === 'perspective' || raw === 'persp') return 'perspective';
  } catch {
    // Ignore storage access errors (private browsing, sandboxed iframes)
  }
  return 'perspective';
}

export function savePreferredCameraProjection(mode: PreferredCameraProjection): void {
  try {
    window.localStorage.setItem(CAMERA_PROJECTION_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
