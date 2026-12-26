import { getLocale, type Locale } from './locale';
import type {
  MembershipTier,
  PaymentMethod,
  PaymentStatus,
  ProductionStage,
  StockMovementType,
  TransferStatus,
} from '@/types/domain';

const STAGE_ID: Record<ProductionStage, string> = {
  Received: 'Diterima',
  Sorting: 'Sortir',
  Washing: 'Dicuci',
  Drying: 'Dikeringkan',
  Ironing: 'Disetrika',
  Packing: 'Dikemas',
  'Ready for pickup': 'Siap diambil',
  Completed: 'Selesai',
};

const PAYMENT_STATUS_ID: Record<PaymentStatus, string> = {
  Paid: 'Lunas',
  Unpaid: 'Belum bayar',
};

const STATUS_GROUP_ID: Record<string, string> = {
  'Awaiting payment': 'Menunggu bayar',
  'In production': 'Dalam proses',
  'Ready for pickup': 'Siap diambil',
  Completed: 'Selesai',
};

const MEMBERSHIP_TIER_ID: Record<MembershipTier, string> = {
  'Gold member': 'Member Gold',
  'Silver member': 'Member Silver',
  Member: 'Member',
  'Basic member': 'Member Basic',
  'Non-member': 'Non-member',
};

const PAYMENT_METHOD_ID: Record<PaymentMethod, string> = {
  Cash: 'Tunai',
  QRIS: 'QRIS',
  'Debit / Transfer': 'Debit / Transfer',
  'Customer wallet': 'Saldo pelanggan',
};

const TRANSFER_STATUS_ID: Record<TransferStatus, string> = {
  Pending: 'Menunggu',
  Approved: 'Disetujui',
  Received: 'Diterima',
  Rejected: 'Ditolak',
};

const STOCK_MOVEMENT_ID: Record<StockMovementType, string> = {
  'Stock in': 'Stok masuk',
  'Stock out': 'Stok keluar',
  Transfer: 'Transfer',
};

export function stageLabel(stage: ProductionStage, locale: Locale = getLocale()): string {
  return locale === 'id' ? (STAGE_ID[stage] ?? stage) : stage;
}

export function paymentStatusLabel(status: PaymentStatus, locale: Locale = getLocale()): string {
  return locale === 'id' ? (PAYMENT_STATUS_ID[status] ?? status) : status;
}

export function statusGroupLabel(group: string, locale: Locale = getLocale()): string {
  return locale === 'id' ? (STATUS_GROUP_ID[group] ?? group) : group;
}

export function membershipTierLabel(tier: MembershipTier, locale: Locale = getLocale()): string {
  return locale === 'id' ? (MEMBERSHIP_TIER_ID[tier] ?? tier) : tier;
}

export function paymentMethodLabel(method: PaymentMethod, locale: Locale = getLocale()): string {
  return locale === 'id' ? (PAYMENT_METHOD_ID[method] ?? method) : method;
}

export function transferStatusLabel(status: TransferStatus, locale: Locale = getLocale()): string {
  return locale === 'id' ? (TRANSFER_STATUS_ID[status] ?? status) : status;
}

export function stockMovementLabel(type: StockMovementType, locale: Locale = getLocale()): string {
  return locale === 'id' ? (STOCK_MOVEMENT_ID[type] ?? type) : type;
}

export function employeeStatusLabel(status: string, locale: Locale = getLocale()): string {
  if (locale !== 'id') return status;
  switch (status) {
    case 'Active':
      return 'Aktif';
    case 'On shift':
      return 'Sedang shift';
    case 'On leave':
      return 'Cuti';
    case 'Inactive':
      return 'Nonaktif';
    case 'Present':
      return 'Hadir';
    case 'Late':
      return 'Terlambat';
    case 'Absent':
      return 'Absen';
    case 'Paid':
      return 'Dibayar';
    case 'Scheduled':
      return 'Dijadwalkan';
    default:
      return status;
  }
}

export function stockStatusLabel(status: string, locale: Locale = getLocale()): string {
  if (locale !== 'id') return status;
  switch (status) {
    case 'Healthy':
    case 'In stock':
    case 'Normal':
      return 'Aman';
    case 'Low':
    case 'Low stock':
      return 'Menipis';
    case 'Critical':
      return 'Kritis';
    case 'Out':
    case 'Out of stock':
      return 'Habis';
    default:
      return status;
  }
}
