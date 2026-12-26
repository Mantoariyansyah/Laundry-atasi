import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DateRangeContext, RANGE_STORAGE_KEY, type DateRangeScopeValue } from './date-range-context';
import { todayDateInput } from '@/lib/clock';
import {
  clampDateKey,
  DEFAULT_RANGE_FROM,
  MIN_RANGE_DATE,
  normalizeDateRange,
  type DateRange,
} from '@/lib/date-range';

function readStoredRange(minDate: string, maxDate: string): DateRange {
  const fallback: DateRange = {
    from: DEFAULT_RANGE_FROM >= minDate && DEFAULT_RANGE_FROM <= maxDate ? DEFAULT_RANGE_FROM : maxDate,
    to: maxDate,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(RANGE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DateRange> | null;
    const from = typeof parsed?.from === 'string' ? clampDateKey(parsed.from, minDate, maxDate) : null;
    const to = typeof parsed?.to === 'string' ? clampDateKey(parsed.to, minDate, maxDate) : null;
    if (!from || !to) return fallback;
    return from <= to ? { from, to } : { from: to, to: from };
  } catch {
    return fallback;
  }
}

/** Global Owner date-range filter ("1 Dec – today" by default) shared by every data page. */
export function DateRangeScopeProvider({ children }: { children: ReactNode }) {
  const minDate = MIN_RANGE_DATE;
  const maxDate = todayDateInput();
  const [range, setRangeState] = useState<DateRange>(() => readStoredRange(minDate, maxDate));

  useEffect(() => {
    try {
      window.localStorage.setItem(RANGE_STORAGE_KEY, JSON.stringify(range));
    } catch {
      /* ignore quota / private mode errors */
    }
  }, [range]);

  const setRange = useCallback(
    (next: { from?: string; to?: string }) => {
      setRangeState((prev) => normalizeDateRange(prev, next, minDate, maxDate));
    },
    [minDate, maxDate],
  );

  const value = useMemo<DateRangeScopeValue>(
    () => ({ from: range.from, to: range.to, setRange, minDate, maxDate }),
    [range.from, range.to, setRange, minDate, maxDate],
  );

  return <DateRangeContext.Provider value={value}>{children}</DateRangeContext.Provider>;
}
