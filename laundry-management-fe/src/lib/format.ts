import { getLocale, intlLocale } from '@/i18n/locale';

const TIME_ZONE = 'Asia/Jakarta';

function formatInJakarta(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(intlLocale(), { timeZone: TIME_ZONE, ...options }).format(new Date(iso));
}

/** Rp 64.500 */
export function formatIDR(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '−' : '';
  return `${sign}Rp ${Math.abs(rounded).toLocaleString('id-ID')}`;
}

/** +Rp 3.225 / −Rp 12.000 */
export function formatSignedIDR(amount: number): string {
  const sign = amount < 0 ? '−' : '+';
  return `${sign}${formatIDR(Math.abs(amount))}`;
}

/** Rp 78,6 jt */
export function formatJt(valueJt: number, digits = 1): string {
  const formatted = valueJt.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `Rp ${formatted} jt`;
}

/** 2.048 */
export function formatNumber(value: number): string {
  return value.toLocaleString('id-ID');
}

/** 4,6 */
export function formatDecimal(value: number, digits = 1): string {
  return value.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 4,6 kg · 1 pcs · 2 m² */
export function formatQty(qty: number, unit: string): string {
  const digits = unit === 'pcs' ? 0 : Number.isInteger(qty) && unit !== 'kg' ? 0 : 1;
  return `${formatDecimal(qty, digits)} ${unit}`;
}

/** 10:12 */
export function formatTime(iso: string): string {
  return formatInJakarta(iso, { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** 10:12 WIB */
export function formatTimeWib(iso: string): string {
  return `${formatTime(iso)} WIB`;
}

/** 16 Dec 2026 */
export function formatDateShort(iso: string): string {
  return formatInJakarta(iso, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 16 Dec · 10:12 */
export function formatDateCompact(iso: string): string {
  return `${formatInJakarta(iso, { day: 'numeric', month: 'short' })} · ${formatTime(iso)}`;
}

/** 16 Dec · 10:02 */
export function formatDateTimeShort(iso: string): string {
  return `${formatInJakarta(iso, { day: 'numeric', month: 'short' })} · ${formatTime(iso)}`;
}

/** Wednesday, 16 December 2026 */
export function formatWeekdayLong(iso: string): string {
  return formatInJakarta(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** Wednesday, 16 December 2026 · 10:14 WIB */
export function formatWeekdayLongTime(iso: string): string {
  return `${formatWeekdayLong(iso)} · ${formatTimeWib(iso)}`;
}

/** Wed, 16 Dec 2026 */
export function formatWeekdayShort(iso: string): string {
  return formatInJakarta(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

/** Fri, 18 Dec · 14:00 WIB */
export function formatDayTime(iso: string): string {
  return `${formatInJakarta(iso, { weekday: 'short', day: 'numeric', month: 'short' })} · ${formatTimeWib(iso)}`;
}

/** Fri, 18 Dec 2026 · 14:00 WIB */
export function formatDayDateTime(iso: string): string {
  return `${formatInJakarta(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${formatTimeWib(iso)}`;
}

/** Friday, 18 December 2026 */
export function formatDateLong(iso: string): string {
  return formatInJakarta(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** December 2026 */
export function formatMonthYear(iso: string): string {
  return formatInJakarta(iso, { month: 'long', year: 'numeric' });
}

/** March 2025 */
export function formatMonthLong(iso: string): string {
  return formatInJakarta(iso, { month: 'long', year: 'numeric' });
}

/** Add calendar days keeping the +07:00 offset of the original ISO string. */
export function addDays(iso: string, days: number): string {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toJakartaIso(date);
}

export function addMinutes(iso: string, minutes: number): string {
  const date = new Date(iso);
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return toJakartaIso(date);
}

/** Serialize a Date as an ISO string expressed in Jakarta time (+07:00). */
export function toJakartaIso(date: Date): string {
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return `${shifted.toISOString().slice(0, 19)}+07:00`;
}

/** Convert a yyyy-mm-dd input value into a Jakarta ISO timestamp. */
export function dateInputToIso(value: string, time = '09:00'): string {
  return `${value}T${time}:00+07:00`;
}

/** Convert an ISO string into yyyy-mm-dd for input[type=date]. */
export function isoToDateInput(iso: string): string {
  return formatInJakarta(iso, { year: 'numeric', month: '2-digit', day: '2-digit' })
    .split('/')
    .reverse()
    .join('-');
}

/** 2h 14m / 2j 14m */
export function formatLongDuration(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const unit = getLocale() === 'id' ? 'j' : 'h';
  return `${Math.floor(minutes / 60)}${unit} ${minutes % 60}m`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return phone;
  return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function percent(value: number, digits = 1): string {
  return `${formatDecimal(value, digits)}%`;
}

/** Customer avatar tone from the design palette. */
export function avatarTone(seed: string): { bg: string; fg: string } {
  const tones = [
    { bg: '#F9D8D2', fg: '#8C3A2E' },
    { bg: '#DFF0E5', fg: '#1D7347' },
    { bg: '#FBE7CF', fg: '#945607' },
    { bg: '#E3E7F8', fg: '#3B4C9A' },
    { bg: '#E2ECE5', fg: '#165736' },
    { bg: '#F6E3E8', fg: '#9A3A5B' },
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  return tones[hash % tones.length];
}
