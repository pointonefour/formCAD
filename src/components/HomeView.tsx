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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#c4b8a1]/30 dark:border-[#2d3138]">
          <div className="flex items-center gap-3.5">
            <img
              src={PROJECT_LOGO_URL}
              alt="FormaCAD"
              className="w-12 h-12 rounded-[10px] object-cover border border-[#c4b8a1]/55 dark:border-[#3f4550] shadow-sm shrink-0"
            />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#252019] dark:text-white">
                Projects
              </h1>
              <p className="text-xs sm:text-sm text-[#5d5446] dark:text-[#d4d0c8] mt-0.5">
                Open saved <span className="font-mono font-semibold text-[#2e2820] dark:text-white">.json</span>{' '}
                configs or manage multiple packaging designs in tabs.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenJsonFile}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#252019] dark:text-white bg-[#efe9dc] dark:bg-[#25292f] hover:bg-[#e2d8c5] dark:hover:bg-[#323740] border border-[#c4b8a1]/50 dark:border-[#3f4550] rounded-md transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 text-[#5d4d38] dark:text-[#e0b87f]" aria-hidden="true" />
              Open .json Config
            </button>
            <button
              type="button"
              onClick={() => onNewProject()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#5d4d38] dark:bg-[#8a6534] hover:bg-[#493c2b] dark:hover:bg-[#9f753e] border border-[#453929] dark:border-[#b5894f] rounded-md shadow-xs transition-colors cursor-pointer"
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
            className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#fbeae5] dark:bg-[#3d1d18] border border-[#b84c35]/45 dark:border-[#b84c35]/60 text-[#752717] dark:text-[#ffd8d0] text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-medium">{importError}</span>
            </div>
            <button
              type="button"
              onClick={onDismissImportError}
              aria-label="Dismiss error"
              className="p-0.5 rounded hover:bg-[#f2d0c6] dark:hover:bg-[#522720] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick-Start Box Templates */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#4d453a] dark:text-[#e5e2dc]">
              Start New Design
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {BUILTIN_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onNewProject(preset.params)}
                className="group text-left p-3 rounded-[8px] bg-[#eaf3e5] dark:bg-[#1f2429] hover:bg-[#e8dfd0] dark:hover:bg-[#2a3038] border border-[#c4b8a1]/35 dark:border-[#323842] hover:border-[#4d453a]/60 dark:hover:border-[#c99a5b] transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wide text-[#5d4d38] dark:text-[#e0b87f]">
                      {getBoxStyleDisplayLabel(preset.params.style)}
                    </span>
                    <Plus className="w-3.5 h-3.5 text-[#6b6152] dark:text-[#c8c4bc] group-hover:text-[#252019] dark:group-hover:text-white transition-colors shrink-0" />
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#252019] dark:text-white leading-snug line-clamp-2">
                    {preset.name}
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[#6b6152] dark:text-[#d0ccc4] tabular-nums">
                  {preset.params.length} × {preset.params.width} × {preset.params.height} mm
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Open & Recent Projects Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#4d453a] dark:text-[#e5e2dc]">
              Workspace Files ({sortedProjects.length})
            </h2>
            <span className="text-[11px] font-mono text-[#6b6152] dark:text-[#c8c4bc]">
              FormaCAD .json configs
            </span>
          </div>

          {sortedProjects.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[#c4b8a1]/45 dark:border-[#3f4550] bg-[#ebf3e6]/60 dark:bg-[#1f2226] px-6 py-12 text-center space-y-3">
              <img
                src={PROJECT_LOGO_URL}
                alt=""
                aria-hidden="true"
                className="w-10 h-10 rounded-lg mx-auto opacity-85 border border-[#c4b8a1]/40 dark:border-[#3f4550]"
              />
              <p className="text-sm font-medium text-[#4d453a] dark:text-white">No projects in workspace yet.</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onNewProject()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#5d4d38] dark:bg-[#8a6534] hover:bg-[#493c2b] dark:hover:bg-[#9f753e] rounded-md cursor-pointer"
                >
                  Create Project
                </button>
                <button
                  type="button"
                  onClick={onOpenJsonFile}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#252019] dark:text-white bg-[#efe9dc] dark:bg-[#25292f] hover:bg-[#e2d8c5] dark:hover:bg-[#323740] border border-[#c4b8a1]/45 dark:border-[#3f4550] rounded-md cursor-pointer"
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
                        ? 'bg-[#e3f2d7] dark:bg-[#232b26] border-[#4d453a]/65 dark:border-[#c99a5b] shadow-sm'
                        : 'bg-[#f3ede1] dark:bg-[#1f2226] border-[#c4b8a1]/35 dark:border-[#2d3138] hover:border-[#4d453a]/55 dark:hover:border-[#525965]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="text-left p-4 space-y-3 cursor-pointer flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5d4d38] dark:focus-visible:ring-[#c99a5b]"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={PROJECT_LOGO_URL}
                            alt="FormaCAD .json file"
                            className="w-9 h-9 rounded-[7px] object-cover border border-[#c4b8a1]/55 dark:border-[#3f4550] shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#252019] dark:text-white truncate leading-tight">
                              {params.partName || 'Untitled Project'}
                            </h3>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-mono text-[#6b6152] dark:text-[#d0ccc4] truncate">
                              <span>{params.partNumber || 'NO-DWG'}</span>
                              <span>·</span>
                              <span className="truncate">{project.fileName}</span>
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                            project.isDirty
                              ? 'bg-[#f8eadc] dark:bg-[#3f2814] text-[#874316] dark:text-[#ffd3a8] border-[#c47a43]/45 dark:border-[#c47a43]/55'
                              : 'bg-[#e8dfd0] dark:bg-[#193322] text-[#1f4d26] dark:text-[#a8f0bc] border-[#c4b8a1]/40 dark:border-[#2e6b42]'
                          }`}
                        >
                          {project.isDirty ? 'Unsaved' : 'Saved'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#4d453a] dark:text-[#e5e2dc] pt-2 border-t border-[#c4b8a1]/20 dark:border-[#2d3138]">
                        <span className="font-semibold">
                          {getBoxStyleDisplayLabel(params.style)}
                        </span>
                        <span className="font-mono tabular-nums text-[#6b6152] dark:text-[#d0ccc4]">{dims}</span>
                        {project.isOpen && (
                          <span className="text-[10px] font-semibold text-[#5d4d38] dark:text-[#e0b87f] uppercase tracking-wider">
                            Open Tab
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#6b6152] dark:text-[#c8c4bc]">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Updated {formatRelativeTime(project.updatedAt)}</span>
                      </div>
                    </button>

                    <div className="px-3 py-2 bg-[#dfeeda]/90 dark:bg-[#16181c] border-t border-[#c4b8a1]/25 dark:border-[#2d3138] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#5d4d38] dark:bg-[#8a6534] hover:bg-[#493c2b] dark:hover:bg-[#9f753e] rounded-md transition-colors cursor-pointer"
                      >
                        {project.isOpen ? 'Open Tab' : 'Reopen'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSaveProjectJson(project.id)}
                          title="Download .json config"
                          className="p-1.5 rounded-md text-[#4d453a] dark:text-[#e5e2dc] hover:bg-[#c8e3b7] dark:hover:bg-[#2a2e35] transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(project.id)}
                          title="Duplicate project"
                          className="p-1.5 rounded-md text-[#4d453a] dark:text-[#e5e2dc] hover:bg-[#c8e3b7] dark:hover:bg-[#2a2e35] transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project.id)}
                          title="Delete project from workspace"
                          className="p-1.5 rounded-md text-[#7c3526] dark:text-[#ff9c8a] hover:bg-[#f2d4cc] dark:hover:bg-[#42201b] transition-colors cursor-pointer"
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
