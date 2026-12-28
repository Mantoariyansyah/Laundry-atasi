export function roundMoney(value: number): number {
  return Math.round(value);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function safePercent(part: number, total: number, digits = 1): number {
  if (!(total > 0)) return 0;
  const factor = 10 ** digits;
  return Math.round((part / total) * 100 * factor) / factor;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
