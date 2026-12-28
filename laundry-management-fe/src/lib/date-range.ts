import type { Locale } from '@/i18n/locale';

/** Inclusive date range in yyyy-mm-dd. */
export interface DateRange {
  from: string;
  to: string;
}

/** Earliest date the Owner date-range filter can pick. */
export const MIN_RANGE_DATE = '2026-01-01';
/** Default start date: the first day of the reference month. */
export const DEFAULT_RANGE_FROM = '2026-12-01';

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_ID_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date formatted as yyyy-mm-dd (rejects 2026-13-40). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** "2026-12-16" or "2026-12-16T09:42:00+07:00" → "2026-12-16". */
export function dateKeyOf(value: string): string {
  return value.slice(0, 10);
}

/** "2026-12-16" or "2026-12" → "2026-12". */
export function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}

/** "2026-12" → "Desember 2026" / "December 2026" (or short month names). */
export function monthLabel(monthKey: string, locale: Locale = 'id', short = false): string {
  const [year, month] = monthKey.split('-').map(Number);
  const index = (month ?? 0) - 1;
  if (!Number.isInteger(year) || index < 0 || index > 11) return monthKey;
  const names = locale === 'id' ? (short ? MONTHS_ID_SHORT : MONTHS_ID) : short ? MONTHS_EN_SHORT : MONTHS_EN;
  return `${names[index]} ${year}`;
}

function parseDateParts(date: string): { year: number; month: number; day: number } | null {
  if (!isIsoDate(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

/**
 * Friendly label for an inclusive date range:
 * "1–16 Des 2026", "28 Nov – 5 Des 2026", "28 Des 2025 – 3 Jan 2026".
 */
export function formatDateRangeLabel(from: string, to: string, locale: Locale = 'id', long = false): string {
  const start = parseDateParts(from);
  const end = parseDateParts(to);
  if (!start || !end) return `${from} – ${to}`;
  const names = locale === 'id' ? (long ? MONTHS_ID : MONTHS_ID_SHORT) : long ? MONTHS_EN : MONTHS_EN_SHORT;
  const startMonth = names[start.month - 1];
  const endMonth = names[end.month - 1];
  if (from === to) return `${start.day} ${startMonth} ${start.year}`;
  if (start.year === end.year && start.month === end.month) return `${start.day}–${end.day} ${endMonth} ${end.year}`;
  if (start.year === end.year) return `${start.day} ${startMonth} – ${end.day} ${endMonth} ${end.year}`;
  return `${start.day} ${startMonth} ${start.year} – ${end.day} ${endMonth} ${end.year}`;
}

/** Add days to a yyyy-mm-dd date (calendar-safe, no timezone drift). */
export function addDays(date: string, days: number): string {
  const parts = parseDateParts(date);
  if (!parts) return date;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days)).toISOString().slice(0, 10);
}

/** Inclusive day count between two yyyy-mm-dd dates (0 when invalid or reversed). */
export function daysInRange(from: string, to: string): number {
  if (!isIsoDate(from) || !isIsoDate(to) || to < from) return 0;
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000) + 1;
}

/** True when the date (yyyy-mm-dd or ISO datetime) falls inside the inclusive range. */
export function isDateInRange(date: string, from: string, to: string): boolean {
  const day = dateKeyOf(date);
  return day >= from && day <= to;
}

/** True when a yyyy-mm month has at least one day inside the inclusive range. */
export function monthOverlapsRange(monthKey: string, from: string, to: string): boolean {
  return monthKey >= monthKeyOf(from) && monthKey <= monthKeyOf(to);
}

/** Clamp a date to [min, max]; invalid values return null. */
export function clampDateKey(value: string, min: string, max: string): string | null {
  if (!isIsoDate(value)) return null;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Keep a range valid while the owner edits one end: each end is clamped to [min, max];
 * moving the start past the end pulls the end along (and vice versa).
 */
export function normalizeDateRange(
  current: DateRange,
  next: { from?: string; to?: string },
  min: string,
  max: string,
): DateRange {
  const nextFrom = next.from !== undefined ? clampDateKey(next.from, min, max) : null;
  const nextTo = next.to !== undefined ? clampDateKey(next.to, min, max) : null;
  let from = nextFrom ?? current.from;
  let to = nextTo ?? current.to;
  if (next.from !== undefined && next.to === undefined && from > to) to = from;
  else if (next.to !== undefined && next.from === undefined && to < from) from = to;
  else if (from > to) [from, to] = [to, from];
  return { from, to };
}

/** Grow a range just enough to include a date (used after recording stock or salary). */
export function expandDateRange(range: DateRange, date: string): DateRange {
  const day = dateKeyOf(date);
  if (!isIsoDate(day)) return range;
  const from = day < range.from ? day : range.from;
  const to = day > range.to ? day : range.to;
  return { from, to };
}
