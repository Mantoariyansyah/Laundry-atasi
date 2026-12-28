import type { MembershipTier, ServiceUnit } from '../types/api.js';

export interface PricedItem {
  serviceId: string;
  name: string;
  category: string;
  qty: number;
  unit: ServiceUnit;
  unitPrice: number;
  total: number;
  turnaround: string;
  turnaroundDays: number;
}

export function roundMoney(value: number): number {
  return Math.round(value);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function qtyStep(unit: ServiceUnit): number {
  return unit === 'kg' || unit === 'm²' ? 0.5 : 1;
}

export function roundQty(qty: number, unit: ServiceUnit): number {
  const step = qtyStep(unit);
  const rounded = Math.round(qty / step) * step;
  return Math.round(rounded * 100) / 100;
}

/** Price one line: qty clamped to the service minimum, branch override applied when present. */
export function priceLine(
  service: { id: string; name: string; category: string; price: number; unit: ServiceUnit; minQty: number; turnaround: string; turnaroundDays: number; override?: number | null },
  qtyInput: number,
  branchCode: string,
): PricedItem {
  void branchCode;
  const qty = Math.max(service.minQty, roundQty(qtyInput, service.unit));
  const unitPrice = typeof service.override === 'number' && service.override > 0 ? service.override : service.price;
  return {
    serviceId: service.id,
    name: service.name,
    category: service.category,
    qty,
    unit: service.unit,
    unitPrice,
    total: roundMoney(unitPrice * qty),
    turnaround: service.turnaround,
    turnaroundDays: service.turnaroundDays,
  };
}

export const CASHBACK_RATE: Record<MembershipTier, number> = {
  'Gold member': 0.05,
  'Silver member': 0.03,
  Member: 0.02,
  'Basic member': 0.01,
  'Non-member': 0,
};

export function isMember(tier: MembershipTier): boolean {
  return tier !== 'Non-member';
}

export interface Totals {
  subtotal: number;
  discount: number;
  total: number;
  cashback: number;
}

export function computeTotals(items: { total: number }[], tier: MembershipTier): Totals {
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const discount = 0;
  const total = Math.max(0, subtotal - discount);
  const cashback = isMember(tier) ? roundMoney(total * CASHBACK_RATE[tier]) : 0;
  return { subtotal, discount, total, cashback };
}

export interface ReadyEstimate {
  readyAt: Date;
  expressOnly: boolean;
}

/** Slowest service in the ticket; regular services are promised at 14:00 WIB on (date + N days); express-only = +6 hours. */
export function estimateReady(items: { turnaroundDays: number }[], now: Date): ReadyEstimate | null {
  if (items.length === 0) return null;
  const maxDays = Math.max(...items.map((item) => item.turnaroundDays));
  if (maxDays <= 0) return { readyAt: new Date(now.getTime() + 6 * 60 * 60 * 1000), expressOnly: true };
  // calendar date in Jakarta + maxDays at 14:00 WIB
  const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const base = new Date(`${dateKey}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + maxDays);
  return { readyAt: new Date(`${base.toISOString().slice(0, 10)}T14:00:00+07:00`), expressOnly: false };
}
