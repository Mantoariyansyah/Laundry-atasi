import { CalendarDays } from 'lucide-react';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { formatDateRangeLabel } from '@/lib/date-range';

/** Date-range picker ("Dari" → "Sampai") shown at the top right of every Owner data page. */
export function DateRangeFilter({ className }: { className?: string }) {
  const { tr, locale } = useI18n();
  const { from, to, setRange, minDate, maxDate } = useDateRangeScope();
  const dateInputClass =
    'h-7 w-full min-w-0 cursor-pointer rounded-lg bg-transparent px-1 text-[11px] font-semibold text-ink outline-none transition hover:bg-tint focus-visible:bg-tint focus-visible:ring-2 focus-visible:ring-forest/30 sm:w-[116px] sm:text-[11.5px] [color-scheme:light]';

  return (
    <div
      role="group"
      aria-label={tr('Filter rentang tanggal', 'Date range filter')}
      title={formatDateRangeLabel(from, to, locale, true)}
      className={cn(
        'flex h-10 w-full min-w-0 max-w-full items-center gap-1 rounded-full border border-line bg-surface pr-2 pl-2.5 shadow-card sm:w-auto',
        className,
      )}
    >
      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-forest-600" aria-hidden="true" />
      <label className="flex min-w-0 flex-1 items-center gap-1.5 sm:flex-none" htmlFor="owner-range-from">
        <span className="hidden text-[9.5px] font-semibold tracking-[0.05em] text-faint uppercase xl:inline">
          {tr('Dari', 'From')}
        </span>
        <input
          id="owner-range-from"
          type="date"
          aria-label={tr('Dari tanggal', 'From date')}
          value={from}
          min={minDate}
          max={maxDate}
          onChange={(event) => setRange({ from: event.target.value })}
          className={dateInputClass}
        />
      </label>
      <span className="shrink-0 px-0.5 text-[11px] text-faint" aria-hidden="true">
        →
      </span>
      <label className="flex min-w-0 flex-1 items-center gap-1.5 sm:flex-none" htmlFor="owner-range-to">
        <span className="hidden text-[9.5px] font-semibold tracking-[0.05em] text-faint uppercase xl:inline">
          {tr('Sampai', 'To')}
        </span>
        <input
          id="owner-range-to"
          type="date"
          aria-label={tr('Sampai tanggal', 'To date')}
          value={to}
          min={minDate}
          max={maxDate}
          onChange={(event) => setRange({ to: event.target.value })}
          className={dateInputClass}
        />
      </label>
    </div>
  );
}
