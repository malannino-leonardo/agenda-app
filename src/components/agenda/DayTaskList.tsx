import React from 'react';
import { Task } from '../../types';
import { useTranslation } from '../../context/LanguageContext';
import { QuickCompleteButton } from '../tasks/QuickCompleteButton';
import { formatTimeLabel, hexToRgba, priorityTextClass } from '../../lib/calendarUtils';

interface DayTaskListProps {
  tasks: Task[];
  locale: string;
  colorFor: (task: Task) => string;
  canEdit: (task: Task) => boolean;
  onOpen: (task: Task) => void;
  onToggle: (task: Task) => void;
  /** "card" is the roomy phone layout, "compact" fits the desktop side panel */
  variant?: 'card' | 'compact';
}

const STATUS_TEXT: Record<Task['status'], string> = {
  pending: 'text-zinc-400',
  in_progress: 'text-amber-400',
  completed: 'text-emerald-400',
};

/** Agenda-style list of one day's tasks: color accent, checkbox, title, priority and status, time. */
export const DayTaskList: React.FC<DayTaskListProps> = ({
  tasks,
  locale,
  colorFor,
  canEdit,
  onOpen,
  onToggle,
  variant = 'card',
}) => {
  const { t } = useTranslation();
  const compact = variant === 'compact';

  const statusLabel = (s: Task['status']) =>
    s === 'completed' ? t.tasks.statusCompleted : s === 'in_progress' ? t.tasks.statusInProgress : t.tasks.statusPending;
  const priorityLabel = (p: Task['priority']) =>
    p === 'high' ? t.tasks.priorityHigh : p === 'low' ? t.tasks.priorityLow : t.tasks.priorityMedium;

  return (
    <ul className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {tasks.map((task) => {
        const color = colorFor(task);
        const done = task.status === 'completed';
        const editable = canEdit(task);
        const time = task.due_time ? formatTimeLabel(task.due_time, locale) : t.cal.allDay;
        return (
          <li key={task.id}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpen(task)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpen(task);
                }
              }}
              style={{ backgroundColor: hexToRgba(color, done ? 0.04 : 0.08) }}
              className={`relative flex items-center gap-3 rounded-lg border border-zinc-800 overflow-hidden cursor-pointer transition-colors hover:border-zinc-700 ${
                compact ? 'pl-3 pr-2.5 py-2' : 'min-h-[60px] pl-3.5 pr-3 py-2.5'
              } ${done ? 'opacity-60' : ''}`}
            >
              <span className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: color }} />
              {!compact && (
                <div
                  className="-m-2 p-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <QuickCompleteButton
                    isCompleted={done}
                    onToggle={() => onToggle(task)}
                    disabled={!editable}
                    ariaLabel={done ? t.tasks.markAsIncomplete : t.tasks.quickComplete}
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <span className={`block truncate text-sm ${done ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                  {task.title}
                </span>
                {compact ? (
                  <span className="block text-[11px] font-mono text-zinc-500">{time}</span>
                ) : (
                  <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-mono">
                    <span className={priorityTextClass(task.priority)}>{priorityLabel(task.priority)}</span>
                    <span className="text-zinc-600">&bull;</span>
                    <span className={STATUS_TEXT[task.status]}>{statusLabel(task.status)}</span>
                  </span>
                )}
              </div>
              {!compact && <span className="shrink-0 font-mono text-[11px] text-zinc-400">{time}</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
};
