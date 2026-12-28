import * as PrismaEnums from '../generated/prisma/enums.js';
import type { MembershipTier, PaymentMethod, ProductionStage, ServiceUnit, StockMovementType } from '../types/api.js';

type DbTier = (typeof PrismaEnums.MembershipTier)[keyof typeof PrismaEnums.MembershipTier];
type DbPaymentMethod = (typeof PrismaEnums.PaymentMethod)[keyof typeof PrismaEnums.PaymentMethod];
type DbStage = (typeof PrismaEnums.ProductionStage)[keyof typeof PrismaEnums.ProductionStage];
type DbServiceUnit = (typeof PrismaEnums.ServiceUnit)[keyof typeof PrismaEnums.ServiceUnit];
type DbMovementType = (typeof PrismaEnums.StockMovementType)[keyof typeof PrismaEnums.StockMovementType];

const TIER_FROM_DB: Record<DbTier, MembershipTier> = {
  Gold_member: 'Gold member',
  Silver_member: 'Silver member',
  Member: 'Member',
  Basic_member: 'Basic member',
  Non_member: 'Non-member',
};
const TIER_TO_DB: Record<MembershipTier, DbTier> = {
  'Gold member': 'Gold_member',
  'Silver member': 'Silver_member',
  Member: 'Member',
  'Basic member': 'Basic_member',
  'Non-member': 'Non_member',
};
const PAYMENT_FROM_DB: Record<DbPaymentMethod, PaymentMethod> = {
  Cash: 'Cash',
  QRIS: 'QRIS',
  Debit_Transfer: 'Debit / Transfer',
  Customer_wallet: 'Customer wallet',
};
const PAYMENT_TO_DB: Record<PaymentMethod, DbPaymentMethod> = {
  Cash: 'Cash',
  QRIS: 'QRIS',
  'Debit / Transfer': 'Debit_Transfer',
  'Customer wallet': 'Customer_wallet',
};
const STAGE_FROM_DB: Record<DbStage, ProductionStage> = {
  Received: 'Received',
  Sorting: 'Sorting',
  Washing: 'Washing',
  Drying: 'Drying',
  Ironing: 'Ironing',
  Packing: 'Packing',
  Ready_for_pickup: 'Ready for pickup',
  Completed: 'Completed',
};
const STAGE_TO_DB: Record<ProductionStage, DbStage> = {
  Received: 'Received',
  Sorting: 'Sorting',
  Washing: 'Washing',
  Drying: 'Drying',
  Ironing: 'Ironing',
  Packing: 'Packing',
  'Ready for pickup': 'Ready_for_pickup',
  Completed: 'Completed',
};
const UNIT_FROM_DB: Record<DbServiceUnit, ServiceUnit> = { kg: 'kg', pcs: 'pcs', m2: 'm²', pair: 'pair' };
const UNIT_TO_DB: Record<ServiceUnit, DbServiceUnit> = { kg: 'kg', pcs: 'pcs', 'm²': 'm2', pair: 'pair' };
const MOVEMENT_FROM_DB: Record<DbMovementType, StockMovementType> = {
  Stock_in: 'Stock in',
  Stock_out: 'Stock out',
  Transfer: 'Transfer',
};

export const tierFromDb = (value: DbTier): MembershipTier => TIER_FROM_DB[value] ?? 'Non-member';
export const tierToDb = (value: MembershipTier): DbTier => TIER_TO_DB[value] ?? 'Non_member';
export const paymentMethodFromDb = (value: DbPaymentMethod): PaymentMethod => PAYMENT_FROM_DB[value] ?? 'Cash';
export const paymentMethodToDb = (value: PaymentMethod): DbPaymentMethod => PAYMENT_TO_DB[value] ?? 'Cash';
export const stageFromDb = (value: DbStage): ProductionStage => STAGE_FROM_DB[value] ?? 'Received';
export const stageToDb = (value: ProductionStage): DbStage => STAGE_TO_DB[value] ?? 'Received';
export const serviceUnitFromDb = (value: DbServiceUnit): ServiceUnit => UNIT_FROM_DB[value] ?? 'kg';
export const serviceUnitToDb = (value: ServiceUnit): DbServiceUnit => UNIT_TO_DB[value] ?? 'kg';
export const movementTypeFromDb = (value: DbMovementType): StockMovementType => MOVEMENT_FROM_DB[value] ?? 'Transfer';
export const attendanceStatusFromDb = (value: 'Present' | 'Late' | 'On_leave'): 'Present' | 'Late' | 'On leave' =>
  value === 'On_leave' ? 'On leave' : value;

export const MEMBERSHIP_TIERS: MembershipTier[] = ['Gold member', 'Silver member', 'Member', 'Basic member', 'Non-member'];
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'QRIS', 'Debit / Transfer', 'Customer wallet'];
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
export const POS_WRITABLE_STAGES: ProductionStage[] = ['Received', 'Washing', 'Ironing', 'Packing', 'Ready for pickup', 'Completed'];
export const SERVICE_UNITS: ServiceUnit[] = ['kg', 'pcs', 'm²', 'pair'];
export const MATERIAL_UNITS = ['kg', 'L', 'roll', 'pcs'] as const;

/** POS board index: Received/Sorting=0, Washing/Drying=1, Ironing=2, Packing=3, Ready for pickup=4, Completed=5. */
export function posStageIndex(stage: ProductionStage): number {
  switch (stage) {
    case 'Received':
    case 'Sorting':
      return 0;
    case 'Washing':
    case 'Drying':
      return 1;
    case 'Ironing':
      return 2;
    case 'Packing':
      return 3;
    case 'Ready for pickup':
      return 4;
    case 'Completed':
      return 5;
    default:
      return 0;
  }
}

export const EXPENSE_CATEGORIES = [
  'Rent & utilities',
  'Water & electricity',
  'Detergent & supplies',
  'Equipment maintenance',
  'Marketing & admin',
  'Other',
] as const;
