import { FolderOpen, Plus, Save, SaveAll, X } from 'lucide-react';
import { ProjectDocument, PROJECT_LOGO_URL } from '../engine/projectFile';

interface ProjectTabBarProps {
  openProjects: ProjectDocument[];
  activeProjectId: string | null;
  isHomeActive: boolean;
  onGoHome: () => void;
  onSelectProject: (id: string) => void;
  onCloseProject: (id: string) => void;
  onNewProject: () => void;
  onOpenFile: () => void;
  onSaveActive: () => void;
  onSaveAsActive: () => void;
}

/**
 * CAD-style document tab bar matching the olive-sage bar + forest Home icon +
 * vertical divider + light-mint pill tabs layout.
 */
export function ProjectTabBar({
  openProjects,
  activeProjectId,
  isHomeActive,
  onGoHome,
  onSelectProject,
  onCloseProject,
  onNewProject,
  onOpenFile,
  onSaveActive,
  onSaveAsActive,
}: ProjectTabBarProps) {
  const canSaveActive = Boolean(activeProjectId) && !isHomeActive;

  return (
    <div
      className="h-10 px-2.5 sm:px-3 bg-[#94ba7e] border border-[#478433]/80 rounded-[6px] flex items-center gap-2 shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
      role="tablist"
      aria-label="Open CAD projects"
    >
      {/* Home house button (matching dark forest silhouette from reference SVG) */}
      <button
        type="button"
        onClick={onGoHome}
        role="tab"
        aria-selected={isHomeActive}
        aria-label="Projects Home"
        title="Projects Home"
        className={`w-7 h-7 rounded-[6px] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#133a18] ${
          isHomeActive
            ? 'bg-[#dcf2cb] ring-1 ring-[#133a18]/50 shadow-2xs'
            : 'hover:bg-[#b5d69f]'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[18px] h-[18px] text-[#0d3311]"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2.4a1.5 1.5 0 0 0-1.02.4L3.48 9.75A1.5 1.5 0 0 0 3 10.85V20a1.6 1.6 0 0 0 1.6 1.6H9.2V16a2.8 2.8 0 0 1 5.6 0v5.6h4.6A1.6 1.6 0 0 0 21 20v-9.15a1.5 1.5 0 0 0-.48-1.1L13.02 2.8A1.5 1.5 0 0 0 12 2.4Z" />
        </svg>
      </button>

      {/* Crisp vertical divider matching reference */}
      <span
        className="w-[2px] h-5 rounded-full bg-[#0d3311]/85 shrink-0"
        aria-hidden="true"
      />

      {/* Horizontally scrollable project pill tabs */}
      <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {openProjects.map((project) => {
          const isActive = !isHomeActive && project.id === activeProjectId;
          const displayLabel = project.params.partName?.trim() || project.fileName.replace(/\.json$/i, '');
          return (
            <div
              key={project.id}
              role="tab"
              aria-selected={isActive}
              title={`${displayLabel} · ${project.fileName}${project.isDirty ? ' (unsaved)' : ''}`}
              className={`group h-7 pl-2 pr-1.5 rounded-[7px] inline-flex items-center gap-1.5 max-w-[205px] shrink-0 transition-all border ${
                isActive
                  ? 'bg-[#dcf2cb] text-[#0d2210] border-[#2d4a32]/50 font-semibold shadow-2xs'
                  : 'bg-[#cde6ba]/80 text-[#1d3920] border-transparent hover:bg-[#daf0c8] font-medium'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectProject(project.id)}
                className="inline-flex items-center gap-1.5 min-w-0 cursor-pointer focus-visible:outline-none"
              >
                <img
                  src={PROJECT_LOGO_URL}
                  alt=""
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-[2px] object-cover border border-[#2d4a32]/30 shrink-0"
                />
                <span className="text-xs truncate leading-none">{displayLabel}</span>
                {project.isDirty && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#9a4b1f] shrink-0"
                    title="Unsaved changes"
                    aria-label="Unsaved changes"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseProject(project.id);
                }}
                aria-label={`Close ${displayLabel}`}
                title="Close tab"
                className="w-4 h-4 rounded-sm inline-flex items-center justify-center text-[#0d2210]/70 hover:text-[#0d2210] hover:bg-[#94ba7e]/50 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onNewProject}
          aria-label="New project tab"
          title="New Project"
          className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[#0d3311] bg-[#b5d69f]/70 hover:bg-[#dcf2cb] border border-[#2d4a32]/25 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#133a18]"
        >
          <Plus className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
        </button>
      </div>

      {/* Right-side compact .json file actions */}
      <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-[#0d3311]/25">
        <button
          type="button"
          onClick={onOpenFile}
          title="Open FormaCAD .json config"
          className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[11px] font-semibold text-[#132b16] bg-[#dcf2cb]/85 hover:bg-[#ebf8e1] border border-[#2d4a32]/35 transition-colors cursor-pointer whitespace-nowrap"
        >
          <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Open .json</span>
        </button>

        {canSaveActive && (
          <>
            <button
              type="button"
              onClick={onSaveActive}
              title="Save project (.json)"
              className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[11px] font-semibold text-[#132b16] bg-[#dcf2cb]/85 hover:bg-[#ebf8e1] border border-[#2d4a32]/35 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Save</span>
            </button>
            <button
              type="button"
              onClick={onSaveAsActive}
              title="Save project as new .json file"
              className="h-7 px-2 rounded-[6px] hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-[#132b16] bg-[#dcf2cb]/70 hover:bg-[#ebf8e1] border border-[#2d4a32]/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SaveAll className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Save As</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
