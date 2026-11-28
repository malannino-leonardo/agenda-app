import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useTranslation } from '../../context/LanguageContext';
import { ClientLabel, DeadlineLabel, RowActions } from './ProjectCardsView';
import {
  PROJECT_STATUSES,
  ProjectEntry,
  ProjectViewProps,
  ProgressBar,
  StatusIndicator,
  fillTemplate,
  formatMoney,
} from './projectViewUtils';

type SortKey = 'title' | 'client' | 'status' | 'deadline' | 'budget' | 'quoted' | 'invoiced' | 'progress';
interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

const SORT_STORAGE_KEY = 'agenda_projects_table_sort';
const SORT_KEYS: SortKey[] = ['title', 'client', 'status', 'deadline', 'budget', 'quoted', 'invoiced', 'progress'];

const readSort = (): SortState | null => {
  try {
    const raw = localStorage.getItem(SORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SortState>;
    if (parsed && SORT_KEYS.includes(parsed.key as SortKey) && (parsed.dir === 'asc' || parsed.dir === 'desc')) {
      return { key: parsed.key as SortKey, dir: parsed.dir };
    }
  } catch {
    // ignore bad storage
  }
  return null;
};

const sortValue = (e: ProjectEntry, key: SortKey): string | number | null => {
  switch (key) {
    case 'title':
      return e.project.title.toLowerCase();
    case 'client':
      return e.client ? e.client.name.toLowerCase() : null;
    case 'status':
      return PROJECT_STATUSES.indexOf(e.project.status);
    case 'deadline':
      return e.project.deadline ? new Date(e.project.deadline).getTime() : null;
    case 'budget':
      return Number(e.project.budget) || 0;
    case 'quoted':
      return Number(e.project.quoted_price) || 0;
    case 'invoiced':
      return Number(e.project.invoiced_amount) || 0;
    case 'progress':
      return e.tasks.length ? e.progress : -1;
  }
};

/** Spreadsheet-like view with sortable columns. Built for desktop; scrolls sideways if squeezed. */
export const ProjectTableView: React.FC<ProjectViewProps> = ({ entries, onEdit, onDelete }) => {
  const { t } = useTranslation();
  const tp = t.projects;
  const [sort, setSortState] = useState<SortState | null>(readSort);

  const setSort = (key: SortKey) => {
    setSortState((prev) => {
      // asc -> desc -> unsorted
      const next: SortState | null =
        !prev || prev.key !== key ? { key, dir: 'asc' } : prev.dir === 'asc' ? { key, dir: 'desc' } : null;
      try {
        if (next) localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(next));
        else localStorage.removeItem(SORT_STORAGE_KEY);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const sorted = useMemo(() => {
    if (!sort) return entries;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...entries].sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      // Empty values always go last regardless of direction
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va < vb) return -1 * factor;
      if (va > vb) return 1 * factor;
      return 0;
    });
  }, [entries, sort]);

  const columns: { key: SortKey; label: string; align?: 'right'; className?: string }[] = [
    { key: 'title', label: tp.colProject, className: 'min-w-[200px]' },
    { key: 'client', label: tp.client, className: 'min-w-[150px]' },
    { key: 'status', label: t.common.status },
    { key: 'deadline', label: tp.deadline },
    { key: 'budget', label: tp.budget, align: 'right' },
    { key: 'quoted', label: tp.quoted, align: 'right' },
    { key: 'invoiced', label: tp.invoiced, align: 'right' },
    { key: 'progress', label: tp.colTasks, className: 'min-w-[150px]' },
  ];

  const totals = useMemo(
    () =>
      entries.reduce(
        (acc, e) => ({
          budget: acc.budget + (Number(e.project.budget) || 0),
          quoted: acc.quoted + (Number(e.project.quoted_price) || 0),
          invoiced: acc.invoiced + (Number(e.project.invoiced_amount) || 0),
        }),
        { budget: 0, quoted: 0, invoiced: 0 }
      ),
    [entries]
  );

  return (
    <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl overflow-x-auto">
      <table className="w-full text-xs font-mono border-collapse">
        <thead>
          <tr className="border-b border-zinc-800 text-zinc-500">
            {columns.map((col) => {
              const active = sort?.key === col.key;
              const Icon = !active ? ArrowUpDown : sort?.dir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={active ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={`px-3 py-2.5 font-medium whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'} ${col.className || ''}`}
                >
                  <button
                    type="button"
                    onClick={() => setSort(col.key)}
                    className={`inline-flex items-center gap-1 uppercase tracking-wider text-[10px] hover:text-zinc-200 transition-colors ${
                      active ? 'text-zinc-200' : ''
                    } ${col.align === 'right' ? 'flex-row-reverse' : ''}`}
                  >
                    <span>{col.label}</span>
                    <Icon className={`w-3 h-3 ${active ? '' : 'opacity-40'}`} />
                  </button>
                </th>
              );
            })}
            <th scope="col" className="px-3 py-2.5 w-20">
              <span className="sr-only">{t.common.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/60">
          {sorted.map((entry) => {
            const { project, tasks, doneCount, progress } = entry;
            return (
              <tr
                key={project.id}
                onClick={() => onEdit(project)}
                className="group cursor-pointer hover:bg-zinc-900 transition-colors"
              >
                <td className="px-3 py-2.5 max-w-[320px]">
                  <span className="block text-sm font-sans font-medium text-zinc-100 truncate" title={project.title}>
                    {project.title}
                  </span>
                </td>
                <td className="px-3 py-2.5 max-w-[220px]">
                  <span className="flex min-w-0">
                    <ClientLabel entry={entry} showCompany={false} />
                  </span>
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <StatusIndicator status={project.status} tp={tp} />
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  {project.deadline ? <DeadlineLabel entry={entry} /> : <span className="text-zinc-600">-</span>}
                </td>
                <td className="px-3 py-2.5 text-right text-zinc-200 whitespace-nowrap">{formatMoney(project.budget)}</td>
                <td className="px-3 py-2.5 text-right text-zinc-200 whitespace-nowrap">{formatMoney(project.quoted_price)}</td>
                <td className="px-3 py-2.5 text-right text-emerald-400 font-semibold whitespace-nowrap">
                  {formatMoney(project.invoiced_amount)}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <ProgressBar percent={progress} className="w-20" />
                    <span className="text-zinc-500 whitespace-nowrap">
                      {tasks.length === 0 ? tp.noTasks : fillTemplate(tp.tasksDone, { done: doneCount, total: tasks.length })}
                    </span>
                  </div>
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex justify-end opacity-60 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <RowActions entry={entry} onEdit={onEdit} onDelete={onDelete} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-zinc-800 text-zinc-400">
            <td className="px-3 py-2.5 text-[10px] uppercase tracking-wider" colSpan={4}>
              {entries.length} {tp.title.toLowerCase()}
            </td>
            <td className="px-3 py-2.5 text-right whitespace-nowrap">{formatMoney(totals.budget)}</td>
            <td className="px-3 py-2.5 text-right whitespace-nowrap">{formatMoney(totals.quoted)}</td>
            <td className="px-3 py-2.5 text-right whitespace-nowrap text-emerald-400 font-semibold">
              {formatMoney(totals.invoiced)}
            </td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
