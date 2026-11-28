import React, { useState } from 'react';
import { GripVertical } from 'lucide-react';
import { ProjectStatus } from '../../types';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../context/LanguageContext';
import { ClientLabel, DeadlineLabel } from './ProjectCardsView';
import {
  PROJECT_STATUSES,
  ProjectViewProps,
  ProgressBar,
  STATUS_STYLES,
  fillTemplate,
  formatMoney,
  statusLabel,
} from './projectViewUtils';

const DRAG_MIME = 'application/x-agenda-project';

interface ProjectBoardViewProps extends ProjectViewProps {
  /** Columns to show. Defaults to every status. */
  statuses?: ProjectStatus[];
}

/**
 * Kanban board grouped by status. On desktop cards are dragged between columns;
 * on touch screens (where HTML drag and drop does not work) each card has a status picker.
 */
export const ProjectBoardView: React.FC<ProjectBoardViewProps> = ({ entries, onEdit, statuses = PROJECT_STATUSES }) => {
  const { updateProject } = useApp();
  const { t } = useTranslation();
  const tp = t.projects;
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<ProjectStatus | null>(null);

  const moveTo = (projectId: string, status: ProjectStatus) => {
    const entry = entries.find((e) => e.project.id === projectId);
    if (entry && entry.project.status !== status) updateProject(projectId, { status });
  };

  const colsClass =
    statuses.length >= 4
      ? 'md:grid-cols-2 xl:grid-cols-4'
      : statuses.length === 3
        ? 'md:grid-cols-3'
        : statuses.length === 2
          ? 'md:grid-cols-2'
          : 'md:grid-cols-1';

  return (
    <div
      className={`flex md:grid ${colsClass} gap-3 overflow-x-auto md:overflow-visible snap-x snap-mandatory scroll-px-3 sm:scroll-px-6 md:snap-none -mx-3 px-3 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 pb-2`}
    >
      {statuses.map((status) => {
        const column = entries.filter((e) => e.project.status === status);
        const style = STATUS_STYLES[status];
        const budget = column.reduce((acc, e) => acc + (Number(e.project.budget) || 0), 0);
        const isOver = overStatus === status && dragId !== null;
        return (
          <section
            key={status}
            aria-label={statusLabel(status, tp)}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (overStatus !== status) setOverStatus(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStatus(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData(DRAG_MIME) || dragId;
              if (id) moveTo(id, status);
              setDragId(null);
              setOverStatus(null);
            }}
            className={`snap-start shrink-0 w-[82%] sm:w-[48%] md:w-auto flex flex-col rounded-xl border bg-zinc-900/40 transition-colors min-h-[180px] ${
              isOver ? 'border-indigo-500/60 bg-indigo-500/5' : 'border-zinc-800'
            }`}
          >
            <header className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-zinc-800/80">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200 truncate">
                  {statusLabel(status, tp)}
                </h3>
                <span className="text-[11px] font-mono text-zinc-500">{column.length}</span>
              </div>
              <span className="text-[11px] font-mono text-zinc-500 whitespace-nowrap">{formatMoney(budget)}</span>
            </header>

            <div className="flex-1 p-2 space-y-2">
              {column.length === 0 && (
                <div
                  className={`h-20 flex items-center justify-center rounded-lg border border-dashed text-[11px] font-mono text-center px-2 ${
                    isOver ? 'border-indigo-500/60 text-indigo-300' : 'border-zinc-800 text-zinc-600'
                  }`}
                >
                  {tp.boardEmpty}
                </div>
              )}

              {column.map((entry) => {
                const { project, tasks, doneCount, progress } = entry;
                return (
                  <article
                    key={project.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_MIME, project.id);
                      e.dataTransfer.effectAllowed = 'move';
                      setDragId(project.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverStatus(null);
                    }}
                    onClick={() => onEdit(project)}
                    className={`group relative bg-zinc-900/70 border border-zinc-800 hover:border-indigo-500/40 rounded-lg p-3 space-y-2 cursor-pointer md:cursor-grab active:cursor-grabbing transition-all ${
                      dragId === project.id ? 'opacity-40' : ''
                    }`}
                  >
                    <GripVertical
                      aria-hidden="true"
                      className="hidden md:block absolute left-0.5 top-3.5 w-3 h-3 text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    />
                    <p className="text-sm font-medium text-zinc-100 leading-snug break-words">{project.title}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono min-w-0">
                      <ClientLabel entry={entry} showCompany={false} />
                      <DeadlineLabel entry={entry} />
                    </div>

                    <div className="flex items-center gap-2">
                      <ProgressBar percent={progress} className="flex-1" />
                      <span className="text-[10px] font-mono text-zinc-500 whitespace-nowrap">
                        {tasks.length === 0 ? tp.noTasks : fillTemplate(tp.tasksDone, { done: doneCount, total: tasks.length })}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span>
                        <span className="text-emerald-400 font-semibold">{formatMoney(project.invoiced_amount)}</span>
                        <span className="text-zinc-500"> / {formatMoney(project.budget)}</span>
                      </span>
                      {/* Touch-friendly way to change column, since drag and drop needs a mouse */}
                      <label className="md:hidden" onClick={(e) => e.stopPropagation()}>
                        <span className="sr-only">{tp.moveTo}</span>
                        <select
                          value={project.status}
                          onChange={(e) => moveTo(project.id, e.target.value as ProjectStatus)}
                          className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-[11px] font-mono text-zinc-300"
                        >
                          {PROJECT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {statusLabel(s, tp)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
