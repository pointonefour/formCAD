import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import {
  ensureJsonExtension,
  PROJECT_LOGO_URL,
  sanitizeFileBaseName,
} from '../engine/projectFile';

interface SaveAsModalProps {
  isOpen: boolean;
  initialFileName: string;
  partName: string;
  onClose: () => void;
  onConfirm: (fileName: string) => void;
}

export function SaveAsModal({
  isOpen,
  initialFileName,
  partName,
  onClose,
  onConfirm,
}: SaveAsModalProps) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const base = sanitizeFileBaseName(
      partName || initialFileName,
      sanitizeFileBaseName(initialFileName, 'Untitled Box')
    );
    setDraft(base);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
    return () => window.clearTimeout(id);
  }, [isOpen, initialFileName, partName]);

  if (!isOpen) return null;

  const resolvedFileName = ensureJsonExtension(
    sanitizeFileBaseName(draft || partName, 'Untitled Box')
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(resolvedFileName);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252019]/40 dark:bg-black/65 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-as-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md pdf-panel border border-[#d6ccb8] dark:border-[#2d3138] rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-4 py-3 bg-[#efe8db] dark:bg-[#131518] border-b border-[#d6ccb8] dark:border-[#2d3138] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={PROJECT_LOGO_URL}
              alt="FormaCAD config file icon"
              className="w-6 h-6 rounded-[4px] object-cover border border-[#bdb097] dark:border-[#3c414b] shrink-0"
            />
            <h2
              id="save-as-modal-title"
              className="text-sm font-bold text-[#252019] dark:text-white tracking-tight"
            >
              Save Project Config (.json)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save As dialog"
            className="p-1 rounded-md text-[#544c40] dark:text-[#ece9e2] hover:bg-[#e1d8c5] dark:hover:bg-[#2a2e35] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 bg-[#faf7f0] dark:bg-[#181a1d]">
          <label className="block">
            <span className="text-xs font-semibold text-[#252019] dark:text-white">File name</span>
            <div className="mt-1.5 flex items-center bg-[#fdfbf7] dark:bg-[#1f2226] border border-[#bdb097] dark:border-[#3c414b] rounded-lg focus-within:border-[#5d4d38] dark:focus-within:border-[#cfa268] focus-within:ring-2 focus-within:ring-[#5d4d38]/25 dark:focus-within:ring-[#cfa268]/25 overflow-hidden">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="my-packaging-box"
                className="flex-1 h-9 px-3 text-sm font-mono text-[#252019] dark:text-white bg-transparent focus:outline-none"
              />
              <span className="px-2.5 h-9 inline-flex items-center text-xs font-mono font-semibold text-[#544c40] dark:text-[#ece9e2] bg-[#ebe4d5] dark:bg-[#25292f] border-l border-[#d6ccb8] dark:border-[#3c414b]">
                .json
              </span>
            </div>
          </label>

          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#f3eee3] dark:bg-[#1f2226] border border-[#d6ccb8] dark:border-[#2d3138] text-xs text-[#544c40] dark:text-[#ece9e2]">
            <img
              src={PROJECT_LOGO_URL}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-[3px] object-cover border border-[#bdb097] dark:border-[#3c414b] shrink-0"
            />
            <span className="truncate font-mono font-medium text-[#252019] dark:text-white">
              {resolvedFileName}
            </span>
          </div>

          <p className="text-[11px] text-[#736858] dark:text-[#d8d4cc] leading-relaxed">
            Saves box dimensions, glue flap settings, wrap graphics, and insert layouts to a
            portable FormaCAD config file.
          </p>
        </div>

        <div className="px-4 py-3 bg-[#f3eee3] dark:bg-[#131518] border-t border-[#d6ccb8] dark:border-[#2d3138] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-[#544c40] dark:text-[#ece9e2] bg-[#faf7f0] dark:bg-[#1f2226] hover:bg-[#ffffff] dark:hover:bg-[#2a2e35] border border-[#d6ccb8] dark:border-[#2d3138] rounded-md transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#faf6ed] dark:text-[#111214] bg-[#5d4d38] dark:bg-[#b5894f] hover:bg-[#493c2b] dark:hover:bg-[#c89b5e] border border-[#453929] dark:border-[#cfa268] rounded-md shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            Save .json
          </button>
        </div>
      </form>
    </div>
  );
}
