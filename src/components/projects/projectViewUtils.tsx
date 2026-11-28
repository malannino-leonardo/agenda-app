import React, { useEffect, useState } from 'react';
import { Client, Project, ProjectStatus, Task } from '../../types';
import { Translations } from '../../i18n/types';

export type ProjectViewMode = 'cards' | 'list' | 'table' | 'board';

export const PROJECT_VIEW_MODES: ProjectViewMode[] = ['cards', 'list', 'table', 'board'];
export const PROJECT_VIEW_MODE_KEY = 'agenda_projects_view_mode';

/** Board column / filter order. */
export const PROJECT_STATUSES: ProjectStatus[] = ['in_progress', 'pending', 'completed', 'archived'];

/** Everything a view needs about a project, computed once per render of the module. */
export interface ProjectEntry {
  project: Project;
  client: Client | null;
  tasks: Task[];
  doneCount: number;
  progress: number;
  isOverdue: boolean;
}

export interface ProjectViewProps {
  entries: ProjectEntry[];
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
  onEditTask: (task: Task) => void;
}

type ProjectsT = Translations['projects'];

export const STATUS_STYLES: Record<ProjectStatus, { dot: string; text: string; bar: string }> = {
  in_progress: { dot: 'bg-amber-400', text: 'text-amber-400', bar: 'bg-amber-400' },
  pending: { dot: 'bg-sky-400', text: 'text-sky-400', bar: 'bg-sky-400' },
  completed: { dot: 'bg-emerald-400', text: 'text-emerald-400', bar: 'bg-emerald-400' },
  archived: { dot: 'bg-zinc-600', text: 'text-zinc-500', bar: 'bg-zinc-600' },
};

export const statusLabel = (status: ProjectStatus, tp: ProjectsT): string => {
  switch (status) {
    case 'in_progress':
      return tp.statusInProgress;
    case 'pending':
      return tp.statusPending;
    case 'completed':
      return tp.statusCompleted;
    case 'archived':
      return tp.statusArchived;
  }
};

export const StatusIndicator: React.FC<{ status: ProjectStatus; tp: ProjectsT }> = ({ status, tp }) => {
  const s = STATUS_STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-mono whitespace-nowrap ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />
      <span>{statusLabel(status, tp)}</span>
    </span>
  );
};

export const formatMoney = (value: number | undefined | null): string =>
  `€${(Number(value) || 0).toLocaleString()}`;

export const formatDeadline = (deadline: string, locale: string): string =>
  new Date(deadline).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' });

export const fillTemplate = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''));

/** Thin progress bar shared by every view. */
export const ProgressBar: React.FC<{ percent: number; className?: string }> = ({ percent, className = '' }) => (
  <div className={`w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800/80 ${className}`}>
    <div
      style={{ width: `${percent}%` }}
      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
    />
  </div>
);

export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
};

export const readStoredViewMode = (): ProjectViewMode => {
  try {
    const stored = localStorage.getItem(PROJECT_VIEW_MODE_KEY);
    if (stored && (PROJECT_VIEW_MODES as string[]).includes(stored)) return stored as ProjectViewMode;
  } catch {
    // storage unavailable
  }
  return 'cards';
};

export const storeViewMode = (mode: ProjectViewMode) => {
  try {
    localStorage.setItem(PROJECT_VIEW_MODE_KEY, mode);
  } catch {
    // storage unavailable
  }
};
