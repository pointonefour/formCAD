import {
  AlertCircle,
  Clock,
  Copy,
  Download,
  FolderOpen,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatRelativeTime,
  getBoxStyleDisplayLabel,
  PROJECT_LOGO_URL,
  ProjectDocument,
} from '../engine/projectFile';
import { BUILTIN_PRESETS, formatDim } from '../engine/presets';
import { BoxParams } from '../types/dieline';

interface HomeViewProps {
  projects: ProjectDocument[];
  activeProjectId: string | null;
  importError: string | null;
  onDismissImportError: () => void;
  onNewProject: (starterParams?: BoxParams) => void;
  onOpenJsonFile: () => void;
  onOpenProject: (id: string) => void;
  onSaveProjectJson: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export function HomeView({
  projects,
  activeProjectId,
  importError,
  onDismissImportError,
  onNewProject,
  onOpenJsonFile,
  onOpenProject,
  onSaveProjectJson,
  onDuplicateProject,
  onDeleteProject,
}: HomeViewProps) {
  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  return (
    <section className="flex-1 min-h-0 pdf-panel border rounded-[6px] overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-7">
        {/* Hero / Quick Actions Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#478433]/30">
          <div className="flex items-center gap-3.5">
            <img
              src={PROJECT_LOGO_URL}
              alt="FormaCAD"
              className="w-12 h-12 rounded-[10px] object-cover border border-[#478433]/55 shadow-sm shrink-0"
            />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#132b16]">
                Projects
              </h1>
              <p className="text-xs sm:text-sm text-[#426046] mt-0.5">
                Open saved <span className="font-mono font-semibold text-[#1f3b22]">.json</span>{' '}
                configs or manage multiple packaging designs in tabs.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenJsonFile}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#162a18] bg-[#e6f0e1] hover:bg-[#d5e7cb] border border-[#478433]/50 rounded-md transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 text-[#2b614e]" aria-hidden="true" />
              Open .json Config
            </button>
            <button
              type="button"
              onClick={() => onNewProject()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#f1f7ee] bg-[#2b614e] hover:bg-[#225040] border border-[#1f4839] rounded-md shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Project
            </button>
          </div>
        </div>

        {/* File import validation banner */}
        {importError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#fbeae5] border border-[#b84c35]/45 text-[#752717] text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-medium">{importError}</span>
            </div>
            <button
              type="button"
              onClick={onDismissImportError}
              aria-label="Dismiss error"
              className="p-0.5 rounded hover:bg-[#f2d0c6] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick-Start Box Templates */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#2d4a32]">
              Start New Design
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {BUILTIN_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onNewProject(preset.params)}
                className="group text-left p-3 rounded-[8px] bg-[#eaf3e5] hover:bg-[#dcf2cb] border border-[#478433]/35 hover:border-[#2d4a32]/60 transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wide text-[#2b614e]">
                      {getBoxStyleDisplayLabel(preset.params.style)}
                    </span>
                    <Plus className="w-3.5 h-3.5 text-[#48664d] group-hover:text-[#162a18] transition-colors shrink-0" />
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#162a18] leading-snug line-clamp-2">
                    {preset.name}
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[#48664d] tabular-nums">
                  {preset.params.length} × {preset.params.width} × {preset.params.height} mm
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Open & Recent Projects Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#2d4a32]">
              Workspace Files ({sortedProjects.length})
            </h2>
            <span className="text-[11px] font-mono text-[#48664d]">
              FormaCAD .json configs
            </span>
          </div>

          {sortedProjects.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[#478433]/45 bg-[#ebf3e6]/60 px-6 py-12 text-center space-y-3">
              <img
                src={PROJECT_LOGO_URL}
                alt=""
                aria-hidden="true"
                className="w-10 h-10 rounded-lg mx-auto opacity-85 border border-[#478433]/40"
              />
              <p className="text-sm font-medium text-[#2d4a32]">No projects in workspace yet.</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onNewProject()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#f1f7ee] bg-[#2b614e] hover:bg-[#225040] rounded-md cursor-pointer"
                >
                  Create Project
                </button>
                <button
                  type="button"
                  onClick={onOpenJsonFile}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#162a18] bg-[#e6f0e1] hover:bg-[#d5e7cb] border border-[#478433]/45 rounded-md cursor-pointer"
                >
                  Open .json
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {sortedProjects.map((project) => {
                const isActive = project.id === activeProjectId && project.isOpen;
                const { params } = project;
                const dims = `${formatDim(params.length, params.unit, params.unit === 'in' ? 2 : 0)} × ${formatDim(
                  params.width,
                  params.unit,
                  params.unit === 'in' ? 2 : 0
                )} × ${formatDim(params.height, params.unit, params.unit === 'in' ? 2 : 0)} ${params.unit}`;

                return (
                  <article
                    key={project.id}
                    className={`rounded-[9px] border transition-all flex flex-col justify-between overflow-hidden ${
                      isActive
                        ? 'bg-[#e3f2d7] border-[#2d4a32]/65 shadow-sm'
                        : 'bg-[#edf5e8] border-[#478433]/35 hover:border-[#2d4a32]/55'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="text-left p-4 space-y-3 cursor-pointer flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2b614e]"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={PROJECT_LOGO_URL}
                            alt="FormaCAD .json file"
                            className="w-9 h-9 rounded-[7px] object-cover border border-[#478433]/55 shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#132b16] truncate leading-tight">
                              {params.partName || 'Untitled Project'}
                            </h3>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-mono text-[#48664d] truncate">
                              <span>{params.partNumber || 'NO-DWG'}</span>
                              <span>·</span>
                              <span className="truncate">{project.fileName}</span>
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                            project.isDirty
                              ? 'bg-[#f8eadc] text-[#874316] border-[#c47a43]/45'
                              : 'bg-[#dcf2cb] text-[#1f4d26] border-[#478433]/40'
                          }`}
                        >
                          {project.isDirty ? 'Unsaved' : 'Saved'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#2d4a32] pt-2 border-t border-[#478433]/20">
                        <span className="font-semibold">
                          {getBoxStyleDisplayLabel(params.style)}
                        </span>
                        <span className="font-mono tabular-nums text-[#48664d]">{dims}</span>
                        {project.isOpen && (
                          <span className="text-[10px] font-semibold text-[#2b614e] uppercase tracking-wider">
                            Open Tab
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#557359]">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Updated {formatRelativeTime(project.updatedAt)}</span>
                      </div>
                    </button>

                    <div className="px-3 py-2 bg-[#dfeeda]/90 border-t border-[#478433]/25 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#f1f7ee] bg-[#2b614e] hover:bg-[#225040] rounded-md transition-colors cursor-pointer"
                      >
                        {project.isOpen ? 'Open Tab' : 'Reopen'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSaveProjectJson(project.id)}
                          title="Download .json config"
                          className="p-1.5 rounded-md text-[#2d4a32] hover:bg-[#c8e3b7] transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(project.id)}
                          title="Duplicate project"
                          className="p-1.5 rounded-md text-[#2d4a32] hover:bg-[#c8e3b7] transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project.id)}
                          title="Delete project from workspace"
                          className="p-1.5 rounded-md text-[#7c3526] hover:bg-[#f2d4cc] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
