import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateKey, getMonthGrid } from '../../lib/calendarUtils';
import { useTranslation } from '../../context/LanguageContext';

interface MiniMonthProps {
  selected: Date;
  todayKey: string;
  locale: string;
  hasTasks: (dateKey: string) => boolean;
  onSelect: (date: Date) => void;
}

/** Small month picker for the day view side panel; days with tasks get a dot. */
export const MiniMonth: React.FC<MiniMonthProps> = ({ selected, todayKey, locale, hasTasks, onSelect }) => {
  const { t } = useTranslation();
  const selectedKey = formatDateKey(selected);
  const cells = useMemo(() => getMonthGrid(selected, todayKey), [selected, todayKey]);
  // Monday-first narrow weekday labels in the user's language
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'narrow' })),
    [locale]
  );

  const shiftMonth = (dir: 1 | -1) => {
    const next = new Date(selected.getFullYear(), selected.getMonth() + dir, 1);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(selected.getDate(), lastDay));
    onSelect(next);
  };

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label={t.flow.prevMonth}
          className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs font-semibold capitalize text-zinc-100">
          {selected.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
        </span>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label={t.flow.nextMonth}
          className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {weekdays.map((d, i) => (
          <span key={i} className="pb-1 text-[10px] font-mono uppercase text-zinc-500">
            {d}
          </span>
        ))}
        {cells.map(({ date, dateKey, isCurrentMonth, isToday }) => {
          const isSelected = dateKey === selectedKey;
          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelect(date)}
              aria-pressed={isSelected}
              className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs transition-colors ${
                isSelected
                  ? 'bg-indigo-600 font-semibold text-white'
                  : isToday
                  ? 'font-semibold text-indigo-400 ring-1 ring-inset ring-indigo-500/60 hover:bg-zinc-800'
                  : isCurrentMonth
                  ? 'text-zinc-200 hover:bg-zinc-800'
                  : 'text-zinc-600 hover:bg-zinc-800'
              }`}
            >
              {date.getDate()}
              {hasTasks(dateKey) && !isSelected && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-indigo-400" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
