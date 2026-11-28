import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Circle, Pencil, Plus, Trash2 } from 'lucide-react';
import { Task } from '../../types';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../context/LanguageContext';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface ProjectTasksPanelProps {
  projectId: string;
  tasks: Task[];
  onEditTask: (task: Task) => void;
}

const autoGrow = (el: HTMLTextAreaElement | null, min = 28) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(min, Math.min(el.scrollHeight, 140))}px`;
};

/**
 * Expanded task drawer shared by the card and list views: select and bulk delete,
 * complete, inline title edit (double click), single delete and quick-add.
 */
export const ProjectTasksPanel: React.FC<ProjectTasksPanelProps> = ({ projectId, tasks, onEditTask }) => {
  const { addTask, toggleTaskCompletion, updateTask, bulkDeleteTasks, canEditTask } = useApp();
  const { t } = useTranslation();
  const tp = t.projects;
  const [title, setTitle] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [toDelete, setToDelete] = useState<{ ids: string[]; title?: string } | null>(null);

  // Forget selections for tasks that no longer exist
  useEffect(() => {
    setSelected((prev) => {
      const next = prev.filter((id) => tasks.some((task) => task.id === id));
      return next.length === prev.length ? prev : next;
    });
  }, [tasks]);

  const selectable = tasks.filter(canEditTask);
  const allSelected = selectable.length > 0 && selectable.every((task) => selected.includes(task.id));
  const someSelected = selected.length > 0;

  const toggleSelect = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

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

  const startEditing = (task: Task) => {
    if (!canEditTask(task)) return;
    setEditingId(task.id);
    setEditingValue(task.title);
  };

  const commitEditing = (task: Task) => {
    const next = editingValue.trim();
    setEditingId(null);
    if (next && next !== task.title) updateTask(task.id, { title: next });
  };

  const checkbox = (checked: boolean, partial = false) => (
    <span
      className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
        checked
          ? 'bg-indigo-600 border-indigo-600 text-white'
          : partial
          ? 'border-indigo-500 bg-indigo-950/40'
          : 'border-zinc-600 bg-transparent hover:border-indigo-500'
      }`}
    >
      {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
      {partial && !checked && <span className="w-1.5 h-1.5 rounded-sm bg-indigo-400" />}
    </span>
  );

  return (
    <div className="space-y-2.5 animate-fade-in">
      {tasks.length > 0 ? (
        <>
          {/* Selection bar */}
          {selectable.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] font-mono bg-zinc-950/60 border border-zinc-800 rounded">
              <button
                type="button"
                onClick={() => setSelected(allSelected ? [] : selectable.map((task) => task.id))}
                className="flex items-center gap-2 min-h-[32px] sm:min-h-0 text-zinc-400 hover:text-zinc-200 transition-colors"
                aria-pressed={allSelected}
              >
                {checkbox(allSelected, someSelected)}
                <span>
                  {someSelected
                    ? t.cal.selectedCount.replace('{n}', String(selected.length))
                    : t.cal.selectAll}
                </span>
              </button>
              {someSelected && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setToDelete({ ids: selected, title: tasks.find((task) => task.id === selected[0])?.title })
                    }
                    className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-0 px-2 py-0.5 rounded border border-rose-500/30 bg-rose-950/30 text-rose-400 hover:bg-rose-950/50 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    {t.common.delete} ({selected.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected([])}
                    className="min-h-[32px] sm:min-h-0 px-1.5 text-zinc-500 hover:text-zinc-300"
                  >
                    {t.cal.clearSelection}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {tasks.map((task) => {
              const isDone = task.status === 'completed';
              const editable = canEditTask(task);
              const isSelected = selected.includes(task.id);
              return (
                <div
                  key={task.id}
                  className={`flex items-center justify-between gap-2 p-1 sm:p-2 rounded text-xs font-mono border transition-all group/task ${
                    isDone
                      ? 'bg-zinc-950/40 border-zinc-800/60 opacity-60'
                      : isSelected
                      ? 'bg-indigo-950/20 border-indigo-500/40'
                      : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                    {editable && (
                      <button
                        type="button"
                        onClick={() => toggleSelect(task.id)}
                        className="p-1.5 sm:p-0 shrink-0"
                        aria-label={t.cal.selectTask}
                        aria-pressed={isSelected}
                      >
                        {checkbox(isSelected)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleTaskCompletion(task.id)}
                      disabled={!editable}
                      className="p-1.5 sm:p-0 text-zinc-500 hover:text-emerald-400 transition-colors shrink-0 disabled:opacity-50"
                      aria-label={isDone ? t.tasks.markAsIncomplete : t.tasks.quickComplete}
                    >
                      {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Circle className="w-4 h-4" />}
                    </button>
                    {editingId === task.id ? (
                      <textarea
                        autoFocus
                        rows={1}
                        value={editingValue}
                        ref={(el) => autoGrow(el)}
                        onChange={(e) => {
                          setEditingValue(e.target.value);
                          autoGrow(e.target);
                        }}
                        onBlur={() => commitEditing(task)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            commitEditing(task);
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        maxLength={500}
                        className="flex-1 min-w-0 px-2 py-1 text-xs bg-zinc-900 border border-indigo-500/70 rounded text-zinc-100 resize-none leading-relaxed"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startEditing(task)}
                        title={editable ? t.flow.doubleClickToEdit : undefined}
                        className={`truncate ${editable ? 'cursor-text' : ''} ${
                          isDone ? 'line-through text-zinc-500' : 'text-zinc-200 hover:text-white'
                        }`}
                      >
                        {task.title}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2 text-[10px] shrink-0">
                    {task.priority === 'high' && (
                      <span className="text-rose-400 font-semibold uppercase">{t.tasks.priorityHigh}</span>
                    )}
                    {task.priority === 'medium' && (
                      <span className="hidden sm:inline text-amber-400 uppercase">{t.tasks.priorityMedium}</span>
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
                    {editable && (
                      <button
                        type="button"
                        onClick={() => setToDelete({ ids: [task.id], title: task.title })}
                        className="p-2 sm:p-1 text-zinc-500 hover:text-rose-400 sm:opacity-60 group-hover/task:opacity-100 rounded transition-opacity"
                        title={t.common.delete}
                        aria-label={t.common.delete}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className="text-xs text-zinc-500 font-mono py-1">{tp.noTasksYet}</p>
      )}

      {/* Quick-add: Enter adds, Shift+Enter starts a new line */}
      <div className="flex items-stretch gap-2 pt-1">
        <textarea
          rows={1}
          enterKeyHint="done"
          value={title}
          maxLength={500}
          onChange={(e) => {
            setTitle(e.target.value);
            autoGrow(e.target, 36);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              handleAdd();
              requestAnimationFrame(() => autoGrow(e.target as HTMLTextAreaElement, 36));
            }
          }}
          placeholder={tp.addTaskToProject}
          className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded text-zinc-100 placeholder-zinc-600 focus:border-indigo-500/80 transition-colors resize-none leading-relaxed"
          style={{ minHeight: '36px' }}
        />
        <button
          type="button"
          onClick={handleAdd}
          aria-label={t.common.add}
          className="inline-flex items-center gap-1 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono rounded transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5 sm:hidden" />
          <span className="hidden sm:inline">{t.common.add}</span>
        </button>
      </div>

      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        title={t.common.delete}
        message={
          toDelete && toDelete.ids.length > 1
            ? t.cal.deleteSelectedConfirm.replace('{n}', String(toDelete.ids.length))
            : t.cal.deleteTaskConfirm.replace('{title}', toDelete?.title || '')
        }
        confirmLabel={t.common.delete}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            bulkDeleteTasks(toDelete.ids);
            setSelected((prev) => prev.filter((id) => !toDelete.ids.includes(id)));
          }
          setToDelete(null);
        }}
      />
    </div>
  );
};
