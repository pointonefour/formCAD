import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import {
  ensureJsonExtension,
  PROJECT_LOGO_URL,
  slugifyFileName,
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
    const base = (initialFileName || `${slugifyFileName(partName)}.json`).replace(/\.json$/i, '');
    setDraft(base);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
    return () => window.clearTimeout(id);
  }, [isOpen, initialFileName, partName]);

  if (!isOpen) return null;

  const resolvedFileName = ensureJsonExtension(draft || slugifyFileName(partName));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(resolvedFileName);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2412]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-as-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md pdf-panel border border-[#2d4a32]/50 rounded-[10px] shadow-xl overflow-hidden"
      >
        <div className="px-4 py-3 bg-[#94ba7e]/70 border-b border-[#478433]/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={PROJECT_LOGO_URL}
              alt="FormaCAD config file icon"
              className="w-6 h-6 rounded-[4px] object-cover border border-[#2d4a32]/40 shrink-0"
            />
            <h2
              id="save-as-modal-title"
              className="text-sm font-bold text-[#132b16] tracking-tight"
            >
              Save Project Config (.json)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save As dialog"
            className="p-1 rounded-md text-[#162a18] hover:bg-[#dcf2cb]/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 bg-[#e8f2e2]">
          <label className="block">
            <span className="text-xs font-semibold text-[#1f3b22]">File name</span>
            <div className="mt-1.5 flex items-center bg-[#f4f9f1] border border-[#478433]/50 rounded-lg focus-within:border-[#2b614e] focus-within:ring-2 focus-within:ring-[#2b614e]/25 overflow-hidden">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="my-packaging-box"
                className="flex-1 h-9 px-3 text-sm font-mono text-[#162a18] bg-transparent focus:outline-none"
              />
              <span className="px-2.5 h-9 inline-flex items-center text-xs font-mono font-semibold text-[#2d4a32] bg-[#d6e8cc] border-l border-[#478433]/35">
                .json
              </span>
            </div>
          </label>

          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#dcebd4] border border-[#478433]/30 text-xs text-[#2d4a32]">
            <img
              src={PROJECT_LOGO_URL}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-[3px] object-cover border border-[#478433]/40 shrink-0"
            />
            <span className="truncate font-mono font-medium text-[#162a18]">
              {resolvedFileName}
            </span>
          </div>

          <p className="text-[11px] text-[#426046] leading-relaxed">
            Saves box dimensions, glue flap settings, wrap graphics, and insert layouts to a
            portable FormaCAD config file.
          </p>
        </div>

        <div className="px-4 py-3 bg-[#dbead3] border-t border-[#478433]/35 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-[#2d4a32] bg-[#edf5e8] hover:bg-[#ffffff] border border-[#478433]/40 rounded-md transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#f1f7ee] bg-[#2b614e] hover:bg-[#225040] border border-[#1f4839] rounded-md shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            Save .json
          </button>
        </div>
      </form>
    </div>
  );
}
