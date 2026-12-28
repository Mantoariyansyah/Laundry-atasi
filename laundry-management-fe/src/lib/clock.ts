/**
 * The mock dataset is anchored to the design's reference moment:
 * Wednesday, 16 December 2026 · 10:14 WIB (UTC+7).
 * Real-time UI (live clock, new orders) is derived from this anchor so the
 * seeded copy, shifts and "today" figures stay consistent while exploring.
 */
export const REFERENCE_NOW = '2026-12-16T10:14:00+07:00';

export const BRAND = {
  name: 'Atasi Laundry',
  legalName: 'Atasi Laundry Indonesia',
  email: 'hello@atasilaundry.id',
  phone: '+62 21 5088 1234',
  whatsapp: '+62 811-9000-241',
  currency: 'IDR',
  timezone: 'Asia/Jakarta (WIB)',
  version: 'Employee POS v1.0',
  terminal: 'Terminal 02',
} as const;

export function todayDateInput(): string {
  return '2026-12-16';
}

/** Format a number with Indonesian thousands separators: 64.500 */
export function formatThousands(value: number): string {
  return Math.round(value).toLocaleString('id-ID');
}

/** Format raw digit text with Indonesian thousands separators while typing: "300000" → "300.000" */
export function formatRupiahDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

/** Parse a loosely typed numeric input ("Rp 70.000", "4,6", "4.6") into a number. */
export function parseNumberInput(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw
    .replace(/[^\d.,-]/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.');
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : 0;
}
