import React, { useState } from 'react';
import { Briefcase, Building2, ChevronDown, ChevronUp, Clock, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from '../../context/LanguageContext';
import { ProjectTasksPanel } from './ProjectTasksPanel';
import {
  ProjectEntry,
  ProjectViewProps,
  ProgressBar,
  StatusIndicator,
  fillTemplate,
  formatDeadline,
  formatMoney,
} from './projectViewUtils';

/** Client name (or "Internal Project") with icon, shared by several views. */
export const ClientLabel: React.FC<{ entry: ProjectEntry; showCompany?: boolean }> = ({ entry, showCompany = true }) => {
  const { t } = useTranslation();
  const { client } = entry;
  if (!client) {
    return (
      <span className="inline-flex items-center gap-1.5 text-zinc-500 min-w-0">
        <Briefcase className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
        <span className="truncate">{t.projects.internalProject}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-zinc-300 min-w-0">
      <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
      <span className="truncate">{client.name}</span>
      {showCompany && client.company && (
        <span className="hidden sm:inline text-zinc-500 font-normal truncate">({client.company})</span>
      )}
    </span>
  );
};

export const DeadlineLabel: React.FC<{ entry: ProjectEntry; iconClass?: string }> = ({ entry, iconClass = 'w-3 h-3' }) => {
  const { t, language } = useTranslation();
  const { project, isOverdue } = entry;
  if (!project.deadline) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap ${isOverdue ? 'text-rose-400' : 'text-zinc-400'}`}
      title={isOverdue ? t.projects.overdue : undefined}
    >
      <Clock className={`${iconClass} ${isOverdue ? 'text-rose-400' : 'text-zinc-500'}`} />
      <span>{formatDeadline(project.deadline, language === 'it' ? 'it-IT' : 'en-US')}</span>
    </span>
  );
};

export const RowActions: React.FC<{ entry: ProjectEntry; onEdit: ProjectViewProps['onEdit']; onDelete: ProjectViewProps['onDelete'] }> = ({
  entry,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onEdit(entry.project);
        }}
        className="p-2.5 sm:p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded transition-colors"
        title={t.projects.editProject}
        aria-label={t.projects.editProject}
      >
        <Pencil className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(entry.project);
        }}
        className="p-2.5 sm:p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-950/30 rounded transition-colors"
        title={t.projects.deleteProject}
        aria-label={t.projects.deleteProject}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
};

const ProjectCard: React.FC<{
  entry: ProjectEntry;
  expanded: boolean;
  onToggle: () => void;
} & Omit<ProjectViewProps, 'entries'>> = ({ entry, expanded, onToggle, onEdit, onDelete, onEditTask }) => {
  const { t } = useTranslation();
  const tp = t.projects;
  const { project, tasks, doneCount, progress } = entry;

  return (
    <div className="bg-zinc-900/70 border border-zinc-800 hover:border-indigo-500/40 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4 card-hover shadow-sm group flex flex-col">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="space-y-2 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-base font-medium text-zinc-100 group-hover:text-white transition-colors tracking-tight line-clamp-2 sm:line-clamp-1 break-words min-w-0">
              {project.title}
            </h2>
            <StatusIndicator status={project.status} tp={tp} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-zinc-400 min-w-0">
            <ClientLabel entry={entry} />
            <DeadlineLabel entry={entry} />
          </div>
        </div>
        <RowActions entry={entry} onEdit={onEdit} onDelete={onDelete} />
      </div>

      {project.description && (
        <p className="text-xs text-zinc-400 font-mono leading-relaxed line-clamp-3">{project.description}</p>
      )}

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800/60 text-xs font-mono mt-auto">
        <div className="min-w-0">
          <span className="text-zinc-500 text-[10px] block">{tp.budget}</span>
          <span className="text-zinc-200 font-medium">{formatMoney(project.budget)}</span>
        </div>
        <div className="min-w-0">
          <span className="text-zinc-500 text-[10px] block">{tp.quoted}</span>
          <span className="text-zinc-200 font-medium">{formatMoney(project.quoted_price)}</span>
        </div>
        <div className="min-w-0">
          <span className="text-zinc-500 text-[10px] block">{tp.invoiced}</span>
          <span className="text-emerald-400 font-semibold">{formatMoney(project.invoiced_amount)}</span>
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-800/60 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400">{tp.tasksProgress}</span>
            <span className="text-zinc-500">({progress}%)</span>
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="text-xs font-mono text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors min-h-[36px] sm:min-h-0 -my-2 sm:my-0 pl-3 sm:pl-0"
          >
            <span>
              {tasks.length === 0 ? tp.noTasks : fillTemplate(tp.tasksDone, { done: doneCount, total: tasks.length })}
            </span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
        <ProgressBar percent={progress} />
        {expanded && (
          <div className="mt-3">
            <ProjectTasksPanel projectId={project.id} tasks={tasks} onEditTask={onEditTask} />
          </div>
        )}
      </div>
    </div>
  );
};

/** Detailed cards in a responsive grid: one column on phones, two on wide screens. */
export const ProjectCardsView: React.FC<ProjectViewProps> = ({ entries, ...actions }) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {entries.map((entry) => (
        <ProjectCard
          key={entry.project.id}
          entry={entry}
          expanded={Boolean(expandedIds[entry.project.id])}
          onToggle={() => setExpandedIds((prev) => ({ ...prev, [entry.project.id]: !prev[entry.project.id] }))}
          {...actions}
        />
      ))}
    </div>
  );
};
