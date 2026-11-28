import React, { useState } from 'react';
import { CheckCircle2, Circle, Pencil } from 'lucide-react';
import { Task } from '../../types';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../context/LanguageContext';

interface ProjectTasksPanelProps {
  projectId: string;
  tasks: Task[];
  onEditTask: (task: Task) => void;
}

/** Expanded task list with inline quick-add, shared by the card and list views. */
export const ProjectTasksPanel: React.FC<ProjectTasksPanelProps> = ({ projectId, tasks, onEditTask }) => {
  const { addTask, toggleTaskCompletion } = useApp();
  const { t } = useTranslation();
  const tp = t.projects;
  const [title, setTitle] = useState('');

  const handleAdd = () => {
    const text = title.trim();
    if (!text) return;
    addTask({
      title: text,
      scope: 'projects',
      project_id: projectId,
      status: 'pending',
      priority: 'medium',
      order_index: 0,
    });
    setTitle('');
  };

  return (
    <div className="space-y-2.5 animate-fade-in">
      {tasks.length > 0 ? (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {tasks.map((task) => {
            const isDone = task.status === 'completed';
            return (
              <div
                key={task.id}
                className={`flex items-center justify-between gap-2 p-1 sm:p-2 rounded text-xs font-mono transition-all group/task ${
                  isDone
                    ? 'bg-zinc-950/40 border border-zinc-800/60 opacity-60'
                    : 'bg-zinc-950/70 border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900/60'
                }`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleTaskCompletion(task.id)}
                    className="p-1.5 sm:p-0 text-zinc-500 hover:text-emerald-400 transition-colors shrink-0"
                    aria-label={isDone ? t.tasks.markAsIncomplete : t.tasks.quickComplete}
                  >
                    {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Circle className="w-4 h-4" />}
                  </button>
                  <span className={`truncate ${isDone ? 'line-through text-zinc-500' : 'text-zinc-200'}`}>
                    {task.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[10px] shrink-0">
                  {task.priority === 'high' && (
                    <span className="text-rose-400 font-semibold uppercase">{t.tasks.priorityHigh}</span>
                  )}
                  {task.priority === 'medium' && (
                    <span className="text-amber-400 uppercase">{t.tasks.priorityMedium}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="p-2 sm:p-1 text-zinc-500 hover:text-zinc-200 sm:opacity-60 group-hover/task:opacity-100 rounded transition-opacity"
                    title={t.common.edit}
                    aria-label={t.common.edit}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-zinc-500 font-mono py-1">{tp.noTasksYet}</p>
      )}

      <div className="flex items-center gap-2 pt-1">
        <input
          type="text"
          enterKeyHint="done"
          value={title}
          maxLength={500}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={tp.addTaskToProject}
          className="flex-1 min-w-0 px-3 py-2.5 sm:py-1.5 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded text-zinc-100 placeholder-zinc-600 focus:border-indigo-500/80 transition-colors"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="px-3 py-2.5 sm:py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono rounded transition-colors shrink-0"
        >
          {t.common.add}
        </button>
      </div>
    </div>
  );
};
