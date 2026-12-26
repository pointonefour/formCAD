import { sanitizeFileBaseName } from '../engine/projectFile';

export interface SaveLocationSupport {
  supported: boolean;
  reason?: string;
}

interface DirectoryHandleLike {
  name: string;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob | BufferSource | string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
  queryPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

let activeDirectoryHandle: DirectoryHandleLike | null = null;

export function getDirectoryPickerSupport(): SaveLocationSupport {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'Unavailable outside browser environment.' };
  }
  const picker = (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker;
  if (typeof picker !== 'function') {
    return {
      supported: false,
      reason: 'Browser downloads folder is used (File System Access API unavailable here).',
    };
  }
  try {
    if (window.self !== window.top) {
      return {
        supported: true,
        reason: 'Note: embedded previews may fall back to browser Downloads if folder access is blocked.',
      };
    }
  } catch {
    return {
      supported: true,
      reason: 'Embedded context may fall back to browser Downloads.',
    };
  }
  return { supported: true };
}

export function getActiveDirectoryName(): string | null {
  return activeDirectoryHandle?.name ?? null;
}

export function clearActiveDirectoryHandle(): void {
  activeDirectoryHandle = null;
}

export async function pickSaveDirectory(): Promise<{
  ok: boolean;
  folderName?: string;
  error?: string;
}> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Directory picker is unavailable.' };
  }
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'readwrite' | 'read' }) => Promise<DirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  if (typeof picker !== 'function') {
    return {
      ok: false,
      error: 'Direct folder selection is not supported in this browser; exports use your Downloads folder.',
    };
  }
  try {
    const handle = await picker({ mode: 'readwrite' });
    activeDirectoryHandle = handle;
    return { ok: true, folderName: handle.name };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false };
    }
    return {
      ok: false,
      error:
        'Browser blocked direct folder selection in this frame. Exports will save to your Downloads folder with your chosen prefix.',
    };
  }
}

export function applyFilePrefixToFileName(fileName: string, prefix: string): string {
  const cleanPrefix = sanitizeFileBaseName(prefix, '');
  if (!cleanPrefix) return fileName;
  const trimmed = fileName.trim();
  const normalizedPrefix = `${cleanPrefix}-`;
  if (trimmed.toLowerCase().startsWith(normalizedPrefix.toLowerCase())) {
    return trimmed;
  }
  return `${cleanPrefix}-${trimmed}`;
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function saveBlobWithLocation(
  blob: Blob,
  fileName: string,
  prefix = ''
): Promise<{ fileName: string; method: 'folder' | 'download'; folderName?: string }> {
  const finalName = applyFilePrefixToFileName(fileName, prefix);

  if (activeDirectoryHandle) {
    try {
      let granted = true;
      if (typeof activeDirectoryHandle.queryPermission === 'function') {
        const state = await activeDirectoryHandle.queryPermission({ mode: 'readwrite' });
        if (state !== 'granted' && typeof activeDirectoryHandle.requestPermission === 'function') {
          granted = (await activeDirectoryHandle.requestPermission({ mode: 'readwrite' })) === 'granted';
        } else {
          granted = state === 'granted';
        }
      }
      if (granted) {
        const fileHandle = await activeDirectoryHandle.getFileHandle(finalName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return { fileName: finalName, method: 'folder', folderName: activeDirectoryHandle.name };
      }
    } catch {
      // Fallback gracefully to browser download
    }
  }

  triggerBrowserDownload(blob, finalName);
  return { fileName: finalName, method: 'download' };
}
