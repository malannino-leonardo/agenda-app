import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from '../../context/LanguageContext';
import { ProjectTasksPanel } from './ProjectTasksPanel';
import { ClientLabel, DeadlineLabel, RowActions } from './ProjectCardsView';
import { ProjectViewProps, ProgressBar, STATUS_STYLES, statusLabel, formatMoney } from './projectViewUtils';

/** Dense one-line-per-project list. Click a row to reveal its tasks, use the pencil to edit. */
export const ProjectListView: React.FC<ProjectViewProps> = ({ entries, onEdit, onDelete, onEditTask }) => {
  const { t } = useTranslation();
  const tp = t.projects;
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggle = (id: string) => setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl divide-y divide-zinc-800/80 overflow-hidden">
      {entries.map((entry) => {
        const { project, tasks, doneCount, progress } = entry;
        const expanded = Boolean(expandedIds[project.id]);
        const status = STATUS_STYLES[project.status];
        return (
          <div key={project.id} className="group">
            <div
              role="button"
              tabIndex={0}
              aria-expanded={expanded}
              aria-controls={`project-tasks-${project.id}`}
              title={tp.showTasks}
              onClick={() => toggle(project.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(project.id);
                }
              }}
              className="flex items-center gap-3 px-3 sm:px-4 py-3 cursor-pointer hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:bg-zinc-900"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${status.dot}`}
                title={statusLabel(project.status, tp)}
                aria-label={statusLabel(project.status, tp)}
              />

              {/* Title + meta */}
              <div className="min-w-[8rem] flex-1">
                <p className="text-sm font-medium text-zinc-100 truncate">{project.title}</p>
                <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap text-[11px] font-mono text-zinc-400 mt-0.5 min-w-0">
                  <ClientLabel entry={entry} showCompany={false} />
                  <span className="md:hidden">
                    <DeadlineLabel entry={entry} />
                  </span>
                  <span className={`sm:hidden ${status.text}`}>{statusLabel(project.status, tp)}</span>
                </div>
              </div>

              {/* Status (sm+) */}
              <span className={`hidden sm:inline-flex w-24 xl:w-28 shrink-0 text-xs font-mono ${status.text}`}>
                {statusLabel(project.status, tp)}
              </span>

              {/* Deadline (md+) */}
              <span className="hidden md:inline-flex w-28 xl:w-32 shrink-0 text-xs font-mono">
                <DeadlineLabel entry={entry} />
              </span>

              {/* Progress (lg+) */}
              <div className="hidden lg:flex items-center gap-2 w-28 xl:w-36 shrink-0">
                <ProgressBar percent={progress} />
                <span className="text-[11px] font-mono text-zinc-500 w-10 text-right shrink-0">{progress}%</span>
              </div>

              {/* Money (xl+) */}
              <div className="hidden xl:block w-40 shrink-0 text-right text-xs font-mono">
                <span className="text-emerald-400 font-semibold">{formatMoney(project.invoiced_amount)}</span>
                <span className="text-zinc-500"> / {formatMoney(project.budget)}</span>
              </div>

              {/* Tasks count + expand indicator (the whole row is the toggle) */}
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-end gap-1 w-16 px-2 py-1.5 rounded text-[11px] font-mono text-indigo-400 group-hover:text-indigo-300 transition-colors shrink-0"
              >
                <span>{tasks.length === 0 ? '0' : `${doneCount}/${tasks.length}`}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
              </span>

              <div className="hidden sm:flex">
                <RowActions entry={entry} onEdit={onEdit} onDelete={onDelete} />
              </div>
            </div>

            {expanded && (
              <div id={`project-tasks-${project.id}`} className="px-3 sm:px-4 pb-4 pt-1 bg-zinc-950/40 space-y-3">
                {/* Phones have no room for actions on the row, so they live in the drawer */}
                <div className="flex sm:hidden items-center justify-between gap-2">
                  <ProgressBar percent={progress} className="flex-1" />
                  <RowActions entry={entry} onEdit={onEdit} onDelete={onDelete} />
                </div>
                <ProjectTasksPanel projectId={project.id} tasks={tasks} onEditTask={onEditTask} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
