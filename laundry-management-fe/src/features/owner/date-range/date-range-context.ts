import { createContext } from 'react';
import type { DateRange } from '@/lib/date-range';

export interface DateRangeScopeValue extends DateRange {
  /** Update one or both ends; values are clamped and from > to is normalized. */
  setRange: (next: { from?: string; to?: string }) => void;
  /** Earliest selectable date (yyyy-mm-dd). */
  minDate: string;
  /** Latest selectable date (yyyy-mm-dd, today). */
  maxDate: string;
}

export const DateRangeContext = createContext<DateRangeScopeValue | null>(null);
export const RANGE_STORAGE_KEY = 'atasi.range.v1';
