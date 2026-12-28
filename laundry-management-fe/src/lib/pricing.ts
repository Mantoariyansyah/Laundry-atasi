import { addDays, addMinutes, formatDateShort, formatTime, toJakartaIso } from '@/lib/format';
import { CASHBACK_RATE, isMember } from '@/lib/labels';
import type { LaundryService, MembershipTier, OrderItem, PaymentMethod, ServiceUnit } from '@/types/domain';

export function effectivePrice(service: LaundryService, branchCode: string): number {
  const override = service.branchOverrides[branchCode];
  return typeof override === 'number' ? override : service.price;
}

export function qtyStep(unit: ServiceUnit): number {
  return unit === 'kg' || unit === 'm²' ? 0.5 : 1;
}

export function roundQty(qty: number, unit: ServiceUnit): number {
  const step = qtyStep(unit);
  const rounded = Math.round(qty / step) * step;
  return Math.round(rounded * 100) / 100;
}

export function roundMoney(value: number): number {
  return Math.round(value);
}

/** Price a single line: qty is clamped to the service minimum and the branch override (if any) applies. */
export function priceLine(service: LaundryService, qtyInput: number, branchCode: string): OrderItem {
  const qty = Math.max(service.minQty, roundQty(qtyInput, service.unit));
  const unitPrice = effectivePrice(service, branchCode);
  return {
    serviceId: service.id,
    name: service.name,
    category: service.category,
    qty,
    unit: service.unit,
    unitPrice,
    total: roundMoney(unitPrice * qty),
    turnaround: service.turnaround,
  };
}

export interface Totals {
  subtotal: number;
  discount: number;
  pickup: number;
  total: number;
  cashback: number;
  itemCount: number;
}

export function computeTotals(items: OrderItem[], tier: MembershipTier): Totals {
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const discount = 0;
  const pickup = 0;
  const total = Math.max(0, subtotal - discount + pickup);
  const cashback = isMember(tier) ? roundMoney(total * CASHBACK_RATE[tier]) : 0;
  return { subtotal, discount, pickup, total, cashback, itemCount: items.length };
}

export interface ReadyEstimate {
  readyAt: string;
  turnaround: string;
  maxDays: number;
  expressOnly: boolean;
}

/**
 * Estimated completion = slowest service in the ticket.
 * Regular services are promised at 14:00 WIB on (today + N days); express-only tickets are ready in 6 hours.
 */
export function estimateReady(
  items: { turnaroundDays: number; turnaround: string }[],
  nowIso: string,
): ReadyEstimate | null {
  if (items.length === 0) return null;
  const maxDays = Math.max(...items.map((item) => item.turnaroundDays));
  const slowest = items.find((item) => item.turnaroundDays === maxDays) ?? items[0];
  if (maxDays <= 0) {
    return {
      readyAt: addMinutes(nowIso, 6 * 60),
      turnaround: slowest.turnaround,
      maxDays: 0,
      expressOnly: true,
    };
  }
  const dayIso = addDays(nowIso, maxDays);
  const datePart = toJakartaIso(new Date(dayIso)).slice(0, 10);
  return {
    readyAt: `${datePart}T14:00:00+07:00`,
    turnaround: slowest.turnaround,
    maxDays,
    expressOnly: false,
  };
}

export function readyCaption(estimate: ReadyEstimate, branchName: string): string {
  if (estimate.expressOnly) {
    return `${estimate.turnaround} · ${branchName} pickup`;
  }
  return `${estimate.turnaround} · pickup at 14:00`;
}

export function readyHeadline(estimate: ReadyEstimate): string {
  const date = formatDateShort(estimate.readyAt);
  return estimate.expressOnly
    ? `${date} · ${formatTime(estimate.readyAt)} WIB`
    : `${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(estimate.readyAt))} · 14:00 WIB`;
}

export interface ChangeResult {
  change: number;
  sufficient: boolean;
  shortfall: number;
}

export function changeFor(
  total: number,
  method: PaymentMethod,
  cashReceived: number | null,
  walletBalance: number,
): ChangeResult {
  if (method === 'Cash') {
    const received = cashReceived ?? 0;
    const sufficient = received >= total && total >= 0;
    return { change: sufficient ? roundMoney(received - total) : 0, sufficient, shortfall: sufficient ? 0 : Math.max(0, total - received) };
  }
  if (method === 'Customer wallet') {
    const sufficient = walletBalance >= total;
    return { change: 0, sufficient, shortfall: sufficient ? 0 : total - walletBalance };
  }
  return { change: 0, sufficient: true, shortfall: 0 };
}

/** Quick cash chips: exact amount, then the next three tidy notes above the total. */
export function cashSuggestions(total: number): number[] {
  const ceilTo = (step: number) => Math.ceil(total / step) * step;
  const values = [total, ceilTo(10_000), ceilTo(50_000), ceilTo(50_000) + 50_000];
  return Array.from(new Set(values.filter((value, index) => index === 0 || value > total))).slice(0, 4);
}

/** Format a quantity for display: "4,6 kg", "1 pcs", "2 m²". */
export function formatQtyValue(qty: number, unit: ServiceUnit | string): string {
  const digits = unit === 'kg' || unit === 'm²' ? (Number.isInteger(qty) ? 0 : 1) : 0;
  return `${qty.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${unit}`;
}

/** Parse qty input allowing both comma and dot decimals. */
export function parseQty(raw: string): number | null {
  const cleaned = raw.replace(',', '.').replace(/[^\d.]/g, '');
  if (!cleaned) return null;
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : null;
}
