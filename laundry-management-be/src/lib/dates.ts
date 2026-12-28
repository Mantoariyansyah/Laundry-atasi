import { env } from '../config/env.js';

const TIMEZONE = env.APP_TIMEZONE || 'Asia/Jakarta';
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** yyyy-mm-dd of an instant in the business timezone (Asia/Jakarta). */
export function jakartaDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** ISO 8601 with +07:00 offset, e.g. 2026-12-16T10:14:00+07:00 (frontend slices the first 10 chars as the date). */
export function isoJakarta(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return `${shifted.toISOString().slice(0, 19)}+07:00`;
}

export function isoJakartaOrNull(value: Date | string | null | undefined): string | null {
  return value ? isoJakarta(value) : null;
}

/** Calendar date key of a Date stored as @db.Date (Prisma returns UTC midnight). */
export function dateKey(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function dateOnly(value: Date | string): string {
  return dateKey(value);
}

export function isIsoDate(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Date value for a Prisma @db.Date column. */
export function toDateColumn(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** First instant of a Jakarta calendar day, as a UTC Date (used for timestamptz range filters). */
export function startOfJakartaDay(dateKeyValue: string): Date {
  return new Date(`${dateKeyValue}T00:00:00+07:00`);
}

/** Exclusive end instant (start of the following Jakarta day). */
export function endExclusiveOfJakartaDay(dateKeyValue: string): Date {
  const start = startOfJakartaDay(dateKeyValue);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export function addDaysKey(dateKeyValue: string, days: number): string {
  const date = new Date(`${dateKeyValue}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

/** Combine a yyyy-mm-dd order date with the Jakarta time-of-day of `timeSource`. */
export function combineDateWithJakartaTime(orderDate: string, timeSource: Date): Date {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(timeSource);
  return new Date(`${orderDate}T${time}+07:00`);
}

/** "HH:mm" in the business timezone, or null. */
export function jakartaTimeLabel(value: Date | null | undefined): string | null {
  if (!value) return null;
  return new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(value);
}

/** Parse yyyy-mm-dd or ISO datetime into a Date; null if invalid. */
export function parseDateInput(value: string | null | undefined): Date | null {
  if (!value) return null;
  if (DATE_ONLY.test(value)) return toDateColumn(value);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
