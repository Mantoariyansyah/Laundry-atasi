import type {
  Branch as BranchRow,
  BranchStockRecord as BranchStockRecordRow,
  Customer as CustomerRow,
  Employee as EmployeeRow,
  Material as MaterialRow,
  MaterialStock as MaterialStockRow,
  Order as OrderRow,
  OrderItem as OrderItemRow,
  PayrollRun as PayrollRunRow,
  PosShift as PosShiftRow,
  RecipeLine as RecipeLineRow,
  Role as RoleRow,
  RolePermission as RolePermissionRow,
  SalaryRecord as SalaryRecordRow,
  Service as ServiceRow,
  ServiceBranchPrice as ServiceBranchPriceRow,
  Settings as SettingsRow,
  StockMovement as StockMovementRow,
  Transfer as TransferRow,
  TransferItem as TransferItemRow,
  User as UserRow,
} from '../generated/prisma/client.js';
import { dateKey, isoJakarta, isoJakartaOrNull } from './dates.js';
import {
  movementTypeFromDb,
  paymentMethodFromDb,
  serviceUnitFromDb,
  stageFromDb,
  tierFromDb,
} from './enums.js';
import { round1, roundTo } from './numbers.js';
import type {
  Branch,
  BranchStockRecord,
  Customer,
  Employee,
  LaundryService,
  Material,
  Order,
  OwnerSettings,
  PayrollState,
  RecipeLine,
  RecordedExpense,
  RolePermission,
  SalaryRecord,
  SessionUser,
  StockMovement,
  Transfer,
} from '../types/api.js';

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'KA'
  );
}

export function serializeSessionUser(user: UserRow, sessionToken?: string): SessionUser {
  return {
    id: sessionToken ?? user.id,
    name: user.name,
    role: user.role === 'owner' ? 'owner' : 'employee',
    staffId: user.staffId,
    title: user.title,
    branchCode: user.role === 'owner' ? 'ALL' : (user.branchCode ?? 'ALL'),
    email: user.email,
    phone: user.phone,
    joined: dateKey(user.joined),
    initials: initialsOf(user.name),
  };
}

export interface BranchStats {
  staffCount: number;
  orders: number;
  customers: number;
  activeOrders: number;
  completedOrders: number;
  revenue: number;
  payroll: number;
  operating: number;
}

export const EMPTY_BRANCH_STATS: BranchStats = {
  staffCount: 0,
  orders: 0,
  customers: 0,
  activeOrders: 0,
  completedOrders: 0,
  revenue: 0,
  payroll: 0,
  operating: 0,
};

export function serializeBranch(
  row: BranchRow,
  stats: BranchStats = EMPTY_BRANCH_STATS,
  pinUpdatedByName?: string | null,
): Branch {
  return {
    code: row.branchCode,
    name: row.name,
    city: row.city,
    address: row.address,
    phone: row.phone,
    openHours: row.openHours,
    manager: row.manager,
    pin: '',
    staffCount: stats.staffCount,
    orders: stats.orders,
    revenueJt: round1(stats.revenue / 1_000_000),
    customers: stats.customers,
    activeOrders: stats.activeOrders,
    completedOrders: stats.completedOrders,
    expensesJt: round1((stats.payroll + stats.operating) / 1_000_000),
    payrollJt: round1(stats.payroll / 1_000_000),
    operatingJt: round1(stats.operating / 1_000_000),
    openedAt: dateKey(row.openedAt),
    status: 'Open',
    pinUpdatedByUserId: row.pinUpdatedByUserId,
    pinUpdatedAt: isoJakartaOrNull(row.pinUpdatedAt),
    pinUpdatedByName: pinUpdatedByName ?? null,
    logoUrl: row.logoUrl,
  };
}

export function serializeCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    branchCode: row.branchCode,
    memberId: row.memberId,
    tier: tierFromDb(row.tier),
    walletBalance: row.walletBalance,
    points: row.points,
    visits: row.visits,
    lastVisit: isoJakartaOrNull(row.lastVisit),
    joined: isoJakarta(row.joined),
    favoriteService: row.favoriteService,
    tierSince: isoJakarta(row.tierSince),
    totalSpent: row.totalSpent,
    address: row.address ?? undefined,
    note: row.note,
  };
}

export function serializeEmployee(
  row: EmployeeRow,
  today?: { status: 'Present' | 'Late' | 'On_leave'; clockIn: Date | null } | null,
): Employee {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    branchCode: row.branchCode,
    role: row.role,
    shift: row.shift,
    joined: dateKey(row.joined),
    todayStatus: today ? (today.status === 'On_leave' ? 'On leave' : today.status) : 'Present',
    clockIn: today?.clockIn
      ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(today.clockIn)
      : null,
  };
}

export function serializeService(
  row: ServiceRow,
  recipe: RecipeLineRow[],
  prices: ServiceBranchPriceRow[],
): LaundryService {
  const branchOverrides: Record<string, number> = {};
  for (const price of prices) branchOverrides[price.branchCode] = price.price;
  const lines: RecipeLine[] = recipe.map((line) => ({
    materialId: line.materialId,
    qtyPerKg: Number(line.qtyPerKg),
    unit: line.unit,
  }));
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.categoryName,
    price: row.price,
    unit: serviceUnitFromDb(row.unit),
    minQty: Number(row.minQty),
    turnaround: row.turnaround,
    turnaroundDays: row.turnaroundDays,
    active: row.active,
    description: row.description,
    recipe: lines,
    branchOverrides,
  };
}

export function serializeMaterial(row: MaterialRow, stocks: MaterialStockRow[]): Material {
  const stock: Record<string, number> = {};
  for (const item of stocks) stock[item.branchCode] = Number(item.qty);
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    minLevel: Number(row.minLevel),
    costPerUnit: row.costPerUnit,
    usagePerWeek: Number(row.usagePerWeek),
    stock,
  };
}

export function serializeOrder(row: OrderRow, items: OrderItemRow[]): Order {
  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customerName,
    customerTier: tierFromDb(row.customerTier),
    customerPhone: row.customerPhone,
    address: row.address ?? undefined,
    branchCode: row.branchCode,
    createdAt: isoJakarta(row.createdAt),
    createdBy: row.cashierName,
    items: items.map((item) => ({
      serviceId: item.serviceId,
      name: item.name,
      category: item.category,
      qty: Number(item.qty),
      unit: serviceUnitFromDb(item.unit),
      unitPrice: item.unitPrice,
      total: item.total,
      turnaround: item.turnaround,
    })),
    note: row.note,
    subtotal: row.subtotal,
    discount: row.discount,
    total: row.total,
    paymentMethod: paymentMethodFromDb(row.paymentMethod),
    paymentStatus: row.paymentStatus,
    stage: stageFromDb(row.stage),
    completedAt: isoJakartaOrNull(row.completedAt),
    readyAt: isoJakarta(row.readyAt),
    paidAt: isoJakartaOrNull(row.paidAt),
    cashReceived: row.cashReceived,
    change: row.change,
    cashier: row.cashierName,
    terminal: row.terminal,
    shiftId: row.shiftId,
    cashback: row.cashback,
  };
}

export function serializeSettings(
  settings: SettingsRow,
  roles: RoleRow[],
  rolePermissions: RolePermissionRow[],
  memberCounts: Record<string, number>,
): OwnerSettings {
  const whatsapp = (settings.whatsapp ?? {}) as Partial<OwnerSettings['whatsapp']>;
  const inventory = (settings.inventory ?? {}) as Partial<OwnerSettings['inventory']>;
  const roleList: RolePermission[] = roles.map((role) => {
    const permissions: Record<string, boolean> = {};
    for (const item of rolePermissions) {
      if (item.roleKey === role.key) permissions[item.permissionKey] = item.allowed;
    }
    return {
      key: role.key as RolePermission['key'],
      label: role.label,
      description: role.description,
      members: memberCounts[role.key] ?? 0,
      locked: role.locked,
      permissions,
    };
  });
  return {
    businessName: settings.businessName,
    ownerName: settings.ownerName,
    ownerEmail: settings.ownerEmail,
    ownerPhone: settings.ownerPhone,
    address: settings.address,
    timezone: settings.timezone,
    currency: settings.currency,
    dailySummary: settings.dailySummary,
    lowStockAlert: settings.lowStockAlert,
    newTransferRequest: settings.newTransferRequest,
    payrollReminder: settings.payrollReminder,
    whatsapp: {
      orderReceived: whatsapp.orderReceived ?? false,
      orderReady: whatsapp.orderReady ?? false,
      paymentReceipt: whatsapp.paymentReceipt ?? false,
      pickupReminder: whatsapp.pickupReminder ?? false,
    },
    inventory: {
      lowStockOwner: inventory.lowStockOwner ?? false,
      lowStockManager: inventory.lowStockManager ?? false,
      transferApproval: inventory.transferApproval ?? false,
      blockNegativeStock: inventory.blockNegativeStock ?? false,
    },
    roles: roleList,
  };
}

export function serializeStockRecord(row: BranchStockRecordRow, recordedBy: string): BranchStockRecord {
  return {
    id: row.id,
    branchCode: row.branchCode,
    materialName: row.materialName,
    qty: Number(row.qty),
    unit: row.unit,
    price: row.price,
    date: dateKey(row.recordDate),
    note: row.note,
    recordedBy,
    createdAt: isoJakarta(row.createdAt),
  };
}

export function serializeSalaryRecord(row: SalaryRecordRow, recordedBy: string): SalaryRecord {
  return {
    id: row.id,
    branchCode: row.branchCode,
    employeeName: row.employeeName,
    amount: row.amount,
    date: dateKey(row.payDate),
    note: row.note,
    recordedBy,
    createdAt: isoJakarta(row.createdAt),
  };
}

export function serializeExpense(
  row: { id: string; label: string; category: string; amount: number; branchCode: string | null; expenseDate: Date; note: string },
  recordedBy: string,
): RecordedExpense {
  return {
    id: row.id,
    label: row.label,
    category: row.category,
    amount: row.amount,
    branchCode: row.branchCode,
    date: dateKey(row.expenseDate),
    note: row.note,
    recordedBy,
  };
}

export function serializeStockMovement(row: StockMovementRow, recordedBy: string): StockMovement {
  return {
    id: row.id,
    date: isoJakarta(row.occurredAt),
    type: movementTypeFromDb(row.type),
    branchCode: row.branchCode,
    toBranchCode: row.toBranchCode ?? undefined,
    materialId: row.materialId,
    qty: Number(row.qty),
    reference: row.reference,
    recordedBy,
    note: row.note ?? undefined,
  };
}

export function serializeTransfer(
  row: TransferRow,
  items: TransferItemRow[],
  names: Record<string, string>,
): Transfer {
  const lastUpdate = row.receivedAt
    ? `Diterima ${names[row.receivedByUserId ?? ''] ?? ''}`.trim()
    : row.approvedAt
      ? `${row.status === 'Rejected' ? 'Ditolak' : 'Disetujui'} ${names[row.approvedByUserId ?? ''] ?? ''}`.trim()
      : undefined;
  return {
    id: row.id,
    fromCode: row.fromCode,
    toCode: row.toCode,
    items: items.map((item) => ({ materialId: item.materialId, qty: Number(item.qty) })),
    requestedBy: names[row.requestedByUserId] ?? row.requestedByUserId,
    requestedAt: isoJakarta(row.requestedAt),
    status: row.status,
    lastUpdateLabel: lastUpdate,
    approvedBy: row.approvedByUserId ? (names[row.approvedByUserId] ?? row.approvedByUserId) : undefined,
    approvedAt: isoJakartaOrNull(row.approvedAt) ?? undefined,
    receivedBy: row.receivedByUserId ? (names[row.receivedByUserId] ?? row.receivedByUserId) : undefined,
    receivedAt: isoJakartaOrNull(row.receivedAt) ?? undefined,
    note: row.note ?? undefined,
  };
}

export function serializePayroll(run: PayrollRunRow): PayrollState {
  return {
    status: run.status,
    scheduledFor: dateKey(run.scheduledFor),
    totalJt: round1(run.total / 1_000_000),
    baseJt: round1(run.baseTotal / 1_000_000),
    allowancesJt: round1(run.allowancesTotal / 1_000_000),
    overtimeJt: round1(run.overtimeTotal / 1_000_000),
    overtimeHours: Number(run.overtimeHours),
    employees: run.employeeCount,
    processedAt: isoJakartaOrNull(run.processedAt),
  };
}

export function serializePosShiftBasic(row: PosShiftRow, branchCode: string): {
  shiftId: string;
  status: 'Open' | 'Closed';
  countedCash: number | null;
  closedAt: string | null;
  openingFloat: number;
  cashDrop: number;
  openedAt: string;
  endsAt: string;
  label: string;
  cashier: string;
  terminal: string;
  branchCode: string;
  dropTime: string;
  dropRef: string;
} {
  return {
    shiftId: row.id,
    status: row.status,
    countedCash: row.countedCash,
    closedAt: isoJakartaOrNull(row.closedAt),
    openingFloat: row.openingFloat,
    cashDrop: row.cashDrop,
    openedAt: isoJakarta(row.openedAt),
    endsAt: isoJakarta(row.endsAt),
    label: row.label,
    cashier: row.cashierName,
    terminal: row.terminal,
    branchCode: branchCode || row.branchCode,
    dropTime: isoJakarta(row.cashDropTime ?? row.openedAt),
    dropRef: row.dropRef,
  };
}

export { round1, roundTo };
