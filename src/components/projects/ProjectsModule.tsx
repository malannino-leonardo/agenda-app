import React, { useState, useMemo } from 'react';
import { Columns3, FolderKanban, LayoutGrid, List, Plus, Search, Table2 } from 'lucide-react';
import { Project, ProjectStatus, Task } from '../../types';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../context/LanguageContext';
import { ProjectModal } from './ProjectModal';
import { TaskModal } from '../tasks/TaskModal';
import { ProjectCardsView } from './ProjectCardsView';
import { ProjectListView } from './ProjectListView';
import { ProjectTableView } from './ProjectTableView';
import { ProjectBoardView } from './ProjectBoardView';
import {
  PROJECT_STATUSES,
  ProjectEntry,
  ProjectViewMode,
  fillTemplate,
  readStoredViewMode,
  statusLabel,
  storeViewMode,
  useMediaQuery,
} from './projectViewUtils';

export const ProjectsModule: React.FC = () => {
  const { projects, clients, tasks, deleteProject } = useApp();
  const { t } = useTranslation();

  const tp = t.projects;
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [viewMode, setViewModeState] = useState<ProjectViewMode>(readStoredViewMode);

  const setViewMode = (mode: ProjectViewMode) => {
    setViewModeState(mode);
    storeViewMode(mode);
  };
  // The table needs width; on phones it falls back to the list without forgetting the choice.
  const effectiveMode: ProjectViewMode = viewMode === 'table' && !isDesktop ? 'list' : viewMode;

  const VIEW_OPTIONS: { mode: ProjectViewMode; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { mode: 'cards', icon: LayoutGrid, label: tp.viewCards },
    { mode: 'list', icon: List, label: tp.viewList },
    { mode: 'table', icon: Table2, label: tp.viewTable },
    { mode: 'board', icon: Columns3, label: tp.viewBoard },
  ];

  // Client lookup map
  const clientMap = useMemo(() => {
    const map = new Map<string, (typeof clients)[0]>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  // Per-project derived data, shared by every view
  const entries = useMemo<ProjectEntry[]>(() => {
    const tasksByProject = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.project_id) continue;
      const list = tasksByProject.get(task.project_id);
      if (list) list.push(task);
      else tasksByProject.set(task.project_id, [task]);
    }
    const now = new Date();
    return projects.map((project) => {
      const projectTasks = (tasksByProject.get(project.id) || []).sort(
        (a, b) => Number(a.status === 'completed') - Number(b.status === 'completed')
      );
      const doneCount = projectTasks.filter((task) => task.status === 'completed').length;
      return {
        project,
        client: project.client_id ? clientMap.get(project.client_id) || null : null,
        tasks: projectTasks,
        doneCount,
        progress: projectTasks.length ? Math.round((doneCount / projectTasks.length) * 100) : 0,
        isOverdue: Boolean(project.deadline && new Date(project.deadline) < now && project.status !== 'completed'),
      };
    });
  }, [projects, tasks, clientMap]);

  // Search applies to every view; the status filter too (on the board it picks the columns)
  const filteredEntries = useMemo(() => {
    const q = searchFilter.toLowerCase().trim();
    return entries.filter(({ project: p, client }) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        Boolean(p.description && p.description.toLowerCase().includes(q)) ||
        Boolean(client && client.name.toLowerCase().includes(q)) ||
        Boolean(client?.company && client.company.toLowerCase().includes(q))
      );
    });
  }, [entries, statusFilter, searchFilter]);

  // Project Metrics
  const activeCount = projects.filter((p) => p.status === 'in_progress').length;
  const completedCount = projects.filter((p) => p.status === 'completed').length;
  const totalBudget = projects.reduce((acc, p) => acc + (Number(p.budget) || 0), 0);
  const totalInvoiced = projects.reduce((acc, p) => acc + (Number(p.invoiced_amount) || 0), 0);

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | ProjectStatus, number> = {
      all: projects.length,
      in_progress: 0,
      pending: 0,
      completed: 0,
      archived: 0,
    };
    for (const p of projects) if (p.status in counts) counts[p.status] += 1;
    return counts;
  }, [projects]);

  const handleOpenNew = () => {
    setEditingProject(null);
    setIsModalOpen(true);
  };

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setIsModalOpen(true);
  };

  const handleDelete = (project: Project) => {
    if (window.confirm(fillTemplate(tp.deleteConfirm, { title: project.title }))) {
      deleteProject(project.id);
    }
  };

  const viewProps = {
    entries: filteredEntries,
    onEdit: handleEdit,
    onDelete: handleDelete,
    onEditTask: setEditingTask,
  };

  return (
    <div className="space-y-5 sm:space-y-8 animate-fade-in pb-16">
      {/* Top Header & New Project Action */}
      <div className="flex items-start sm:items-center justify-between gap-3 sm:gap-4 border-b border-zinc-850 pb-4 sm:pb-5">
        <div className="min-w-0">
          <h1 className="text-xl font-medium text-zinc-100 tracking-tight flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-indigo-400" />
            <span>{t.projects?.title || 'Projects'}</span>
          </h1>
          <p className="hidden sm:block text-xs text-zinc-400 mt-1 font-mono">
            {t.projects?.subtitle || 'Manage client deliverables, internal roadmaps, and project tasks'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] px-3 sm:px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs font-mono uppercase tracking-wider rounded transition-colors shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.projects?.newProject || 'New Project'}</span>
        </button>
      </div>

      {/* KPI / Metrics Overview Cards with Tasteful Colors */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        <div className="px-3 py-2.5 sm:p-4 bg-zinc-900/70 border border-zinc-800 hover:border-amber-500/40 rounded-xl space-y-0.5 sm:space-y-1 transition-all min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            
            <span>{t.projects?.activeProjects || 'Active Projects'}</span>
            <span className="w-2 h-2 rounded-full bg-amber-400" />
          </div>
          <p className="text-lg sm:text-2xl font-semibold font-mono truncate text-zinc-100">{activeCount}</p>
        </div>

        <div className="px-3 py-2.5 sm:p-4 bg-zinc-900/70 border border-zinc-800 hover:border-emerald-500/40 rounded-xl space-y-0.5 sm:space-y-1 transition-all min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            
            <span>{t.projects?.completedProjects || 'Completed'}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <p className="text-lg sm:text-2xl font-semibold font-mono truncate text-zinc-100">{completedCount}</p>
        </div>

        <div className="px-3 py-2.5 sm:p-4 bg-zinc-900/70 border border-zinc-800 hover:border-indigo-500/40 rounded-xl space-y-0.5 sm:space-y-1 transition-all min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            
            <span>{t.projects?.totalBudget || 'Total Budget'}</span>
            <span className="w-2 h-2 rounded-full bg-indigo-400" />
          </div>
          <p className="text-lg sm:text-2xl font-semibold font-mono truncate text-zinc-100">
            €{totalBudget.toLocaleString()}
          </p>
        </div>

        <div className="px-3 py-2.5 sm:p-4 bg-zinc-900/70 border border-zinc-800 hover:border-emerald-500/40 rounded-xl space-y-0.5 sm:space-y-1 transition-all min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            
            <span>{t.projects?.totalEarned || 'Invoiced'}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <p className="text-lg sm:text-2xl font-semibold font-mono truncate text-emerald-400">
            €{totalInvoiced.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Filter, Search and View Switcher */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5 sm:gap-3 sm:pt-2">
        {/* Status Filter Tabs */}
        <div
          role="tablist"
          aria-label={t.common.status}
          className="no-scrollbar flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-1 text-xs font-mono overflow-x-auto"
        >
          {(['all', ...PROJECT_STATUSES] as const).map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              role="tab"
              aria-selected={statusFilter === statusKey}
              onClick={() => setStatusFilter(statusKey)}
              className={`shrink-0 min-h-[36px] sm:min-h-0 px-3 py-1 rounded transition-colors whitespace-nowrap ${
                statusFilter === statusKey
                  ? 'bg-zinc-800 text-zinc-100 font-semibold'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {statusKey === 'all' ? t.common.all : statusLabel(statusKey, tp)}{' '}
              <span className="text-zinc-500 font-normal">{statusCounts[statusKey]}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Search Input */}
          <div className="relative flex-1 xl:flex-none xl:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              enterKeyHint="search"
              value={searchFilter}
              maxLength={200}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={tp.searchPlaceholder}
              aria-label={tp.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 sm:py-1.5 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded text-zinc-100 placeholder-zinc-500 focus:border-indigo-500/60 transition-colors"
            />
          </div>

          {/* View Mode Switcher */}
          <div
            role="radiogroup"
            aria-label={tp.viewMode}
            className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 shrink-0"
          >
            {VIEW_OPTIONS.filter((o) => isDesktop || o.mode !== 'table').map(({ mode, icon: Icon, label }) => {
              const active = effectiveMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setViewMode(mode)}
                  title={label}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] sm:min-h-0 min-w-[36px] px-2 xl:px-2.5 py-1.5 rounded text-xs font-mono transition-colors ${
                    active ? 'bg-zinc-800 text-zinc-100 font-semibold shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{label}</span>
                  <span className="sr-only xl:hidden">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Projects */}
      {filteredEntries.length === 0 ? (
        <div className="p-12 text-center bg-zinc-900/30 border border-zinc-850 rounded-xl space-y-4">
          <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
            <FolderKanban className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-zinc-300">
              {projects.length === 0 ? tp.noProjects : tp.noMatches}
            </p>
            {projects.length === 0 && <p className="text-xs text-zinc-500 font-mono">{tp.emptyHint}</p>}
          </div>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-300 text-zinc-950 font-medium text-xs font-mono uppercase tracking-wider rounded transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tp.newProject}</span>
            </button>
          )}
        </div>
      ) : effectiveMode === 'board' ? (
        <ProjectBoardView
          {...viewProps}
          statuses={statusFilter === 'all' ? PROJECT_STATUSES : [statusFilter]}
        />
      ) : effectiveMode === 'table' ? (
        <ProjectTableView {...viewProps} />
      ) : effectiveMode === 'list' ? (
        <ProjectListView {...viewProps} />
      ) : (
        <ProjectCardsView {...viewProps} />
      )}

      {/* Project Create / Edit Modal */}
      <ProjectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        projectToEdit={editingProject}
      />

      {/* Task Edit Modal */}
      <TaskModal
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        taskToEdit={editingTask}
        defaultScope="projects"
      />
    </div>
  );
};
