import { getLocale, intlLocale } from '@/i18n/locale';
import type { MembershipTier, PaymentMethod, PaymentStatus, ProductionStage } from '@/types/domain';

/** Design copy shows "Transfer" in compact tables for the "Debit / Transfer" method. */
export function paymentLabel(method: PaymentMethod, compact = false): string {
  const id = getLocale() === 'id';
  if (method === 'Debit / Transfer') return compact ? 'Transfer' : 'Debit / Transfer';
  if (method === 'Cash') return id ? 'Tunai' : 'Cash';
  if (method === 'Customer wallet') return id ? 'Saldo pelanggan' : 'Customer wallet';
  return method;
}

export function paymentShortLabel(method: PaymentMethod): string {
  const id = getLocale() === 'id';
  if (method === 'Debit / Transfer') return 'Debit';
  if (method === 'Customer wallet') return id ? 'Saldo' : 'Wallet';
  if (method === 'Cash') return id ? 'Tunai' : 'Cash';
  return method;
}

export function tierShort(tier: MembershipTier): string {
  const id = getLocale() === 'id';
  switch (tier) {
    case 'Gold member':
      return 'Gold';
    case 'Silver member':
      return 'Silver';
    case 'Member':
      return 'Member';
    case 'Basic member':
      return 'Basic';
    default:
      return id ? 'Non-member' : 'Walk-in';
  }
}

export function isMember(tier: MembershipTier): boolean {
  return tier !== 'Non-member';
}

export const CASHBACK_RATE: Record<MembershipTier, number> = {
  'Gold member': 0.05,
  'Silver member': 0.03,
  Member: 0.02,
  'Basic member': 0.01,
  'Non-member': 0,
};

export const PRODUCTION_STAGES: ProductionStage[] = [
  'Received',
  'Sorting',
  'Washing',
  'Drying',
  'Ironing',
  'Packing',
  'Ready for pickup',
  'Completed',
];

export const STAGE_TONE: Record<ProductionStage, 'info' | 'forest' | 'amber' | 'muted' | 'success'> = {
  Received: 'info',
  Sorting: 'forest',
  Washing: 'forest',
  Drying: 'forest',
  Ironing: 'forest',
  Packing: 'amber',
  'Ready for pickup': 'amber',
  Completed: 'success',
};

export const PIPELINE_ORDER: ProductionStage[] = [
  'Received',
  'Sorting',
  'Washing',
  'Drying',
  'Ironing',
  'Packing',
  'Ready for pickup',
  'Completed',
];

export const IN_PRODUCTION_STAGES: ProductionStage[] = [
  'Received',
  'Sorting',
  'Washing',
  'Drying',
  'Ironing',
  'Packing',
];

export function statusGroup(
  stage: ProductionStage,
  paymentStatus: PaymentStatus,
): 'Awaiting payment' | 'In production' | 'Ready for pickup' | 'Completed' {
  if (paymentStatus === 'Unpaid') return 'Awaiting payment';
  if (stage === 'Completed') return 'Completed';
  if (stage === 'Ready for pickup') return 'Ready for pickup';
  return 'In production';
}

/** Human readable "4,6 kg + 1 pcs" summary of order quantities. */
export function qtySummary(items: { qty: number; unit: string }[]): string {
  const byUnit = new Map<string, number>();
  for (const item of items) byUnit.set(item.unit, (byUnit.get(item.unit) ?? 0) + item.qty);
  return Array.from(byUnit.entries())
    .map(([unit, qty]) => {
      const value = unit === 'pcs' || unit === 'pair' ? Math.round(qty).toString() : qty.toLocaleString('id-ID', { maximumFractionDigits: 1 });
      return `${value} ${unit}`;
    })
    .join(' + ');
}

export function plural(count: number, singular: string, pluralWord = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

export function serviceCountLabel(count: number): string {
  return getLocale() === 'id' ? `${count} layanan` : plural(count, 'service');
}

export function shiftLabelClass(shift: string): string {
  return shift.toLowerCase().includes('afternoon') ? 'bg-[#E8EEFD] text-[#2F55C9]' : 'bg-tint text-forest-600';
}

export function tierSinceLabel(iso: string): string {
  return new Intl.DateTimeFormat(intlLocale(), { timeZone: 'Asia/Jakarta', month: 'long', year: 'numeric' }).format(new Date(iso));
}

export function shortMonth(iso: string): string {
  return new Intl.DateTimeFormat(intlLocale(), { timeZone: 'Asia/Jakarta', month: 'long' }).format(new Date(iso));
}
