import { businessName, saveBusinessName } from '@/hooks/useBusinessName';
import { ApiError } from '@/lib/api-error';
import { REFERENCE_NOW } from '@/lib/clock';
import {
  DEFAULT_RANGE_FROM,
  MIN_RANGE_DATE,
  daysInRange,
  isDateInRange,
  isIsoDate,
  monthKeyOf,
  monthOverlapsRange,
} from '@/lib/date-range';
import { formatIDR, formatTime, toJakartaIso } from '@/lib/format';
import { computeTotals, estimateReady, priceLine, roundMoney } from '@/lib/pricing';
import type {
  AdjustStockInput,
  Branch,
  BranchInput,
  BranchStockRecord,
  BranchStockRecordInput,
  BranchStockView,
  CheckoutInput,
  Customer,
  CustomerInput,
  DashboardSummary,
  Employee,
  EmployeeInput,
  ExpenseInput,
  FinanceBranchRow,
  FinanceData,
  InventoryOverview,
  LaundryService,
  LoginInput,
  Material,
  Order,
  OwnerSettings,
  PaymentMethod,
  PaymentMixRow,
  PayrollState,
  PosDashboardSummary,
  PosShiftSummary,
  ProductionStage,
  ReceiptSnapshot,
  RecordedExpense,
  ReportsData,
  RolePermission,
  SalaryRecord,
  SalaryRecordInput,
  ServiceInput,
  ServiceMixRow,
  SessionUser,
  SettingsState,
  StockInInput,
  StockMovement,
  StockOutInput,
  Transfer,
  TransferInput,
} from '@/types/domain';
import { PIPELINE_ORDER, PRODUCTION_STAGES } from '@/lib/labels';
import { POS_WRITABLE_STAGES, posStageIndex } from '@/features/pos/pos-stages';
import { getSession } from '@/lib/session';
import { buildShiftSummary, createSeedDb, type MockDb, type ShiftRecord } from './seed';

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

const db: MockDb = createSeedDb();
const bootedAt = Date.now();
const baseMs = new Date(REFERENCE_NOW).getTime();
const cashierShifts = new Map<string, ShiftRecord>();
let nextShift = 25;

function currentShift(): ShiftRecord {
  const session = getSession();
  if (session?.role !== 'employee') return db.shift;
  return cashierShifts.get(session.branchCode) ?? {
    ...db.shift,
    shiftId: '',
    branchCode: session.branchCode,
    cashier: session.name,
    status: 'Closed',
    openingFloat: 0,
    cashDrop: 0,
    countedCash: null,
    closedAt: null,
  };
}

/** Current mock time, anchored to the design's reference moment. */
export function mockNow(): string {
  return toJakartaIso(new Date(baseMs + (Date.now() - bootedAt)));
}

function delay(ms = 180): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms + Math.random() * 90));
}

/** Deep copy so callers can never mutate the in-memory store directly. */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function findBranch(code: string): Branch {
  const branch = db.branches.find((item) => item.code === code);
  if (!branch) throw new ApiError('BRANCH_NOT_FOUND', `Branch ${code} was not found.`, 404);
  return branch;
}

function findMaterial(id: string): Material {
  const material = db.materials.find((item) => item.id === id);
  if (!material) throw new ApiError('MATERIAL_NOT_FOUND', 'Material was not found.', 404);
  return material;
}

function findService(id: string): LaundryService {
  const service = db.services.find((item) => item.id === id);
  if (!service) throw new ApiError('SERVICE_NOT_FOUND', 'Service was not found.', 404);
  return service;
}

function findOrder(id: string): Order {
  const order = db.orders.find((item) => item.id === id);
  if (!order) throw new ApiError('ORDER_NOT_FOUND', `Order #${id} was not found.`, 404);
  return order;
}

function findTransfer(id: string): Transfer {
  const transfer = db.transfers.find((item) => item.id === id);
  if (!transfer) throw new ApiError('TRANSFER_NOT_FOUND', `Transfer ${id} was not found.`, 404);
  return transfer;
}

function findCustomer(id: string): Customer {
  const customer = db.customers.find((item) => item.id === id);
  if (!customer) throw new ApiError('CUSTOMER_NOT_FOUND', 'Customer was not found.', 404);
  return customer;
}

const OWNER_NAME = 'Dewi Anggraini';
const CASHIER_NAME = 'Siti Aminah';
const STAFF_ID = 'KMG-009';
const OWNER_ID = 'OWN-001';
const TODAY = '2026-12-16';

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

const CASHIER_ROLES = ['Senior Cashier', 'Cashier'];

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'KA'
  );
}

/** Cashier on duty for a branch: the seeded senior cashier/cashier, or a branch till account as fallback. */
function employeeSession(branch: Branch): SessionUser {
  const employee = db.employees.find((item) => item.branchCode === branch.code && CASHIER_ROLES.includes(item.role));
  if (employee) {
    return {
      id: employee.id === STAFF_ID ? 'emp-009' : `emp-${employee.id.toLowerCase()}`,
      name: employee.name,
      role: 'employee',
      staffId: employee.id,
      title: employee.role,
      branchCode: branch.code,
      email: employee.email,
      phone: employee.phone,
      joined: employee.joined,
      initials: initialsOf(employee.name),
    };
  }
  const name = `Kasir ${branch.name.replace('Atasi ', '')}`;
  return {
    id: `emp-${branch.code.toLowerCase()}`,
    name,
    role: 'employee',
    staffId: `${branch.code}-001`,
    title: 'Cashier',
    branchCode: branch.code,
    email: `kasir.${branch.code.toLowerCase()}@atasilaundry.id`,
    phone: branch.phone,
    joined: branch.openedAt,
    initials: initialsOf(name),
  };
}

function ownerSession(): SessionUser {
  const settings = db.settings;
  return {
    id: 'own-001',
    name: settings.ownerName,
    role: 'owner',
    staffId: OWNER_ID,
    title: 'Owner',
    branchCode: 'ALL',
    email: settings.ownerEmail,
    phone: settings.ownerPhone,
    joined: '2021-03-08',
    initials: 'DA',
  };
}

/**
 * Owners sign in with their owner ID and owner PIN. Cashiers sign in with a branch code (or any staff ID
 * from that branch) plus the 4-digit cashier PIN configured for that branch in Settings → Branches.
 */
async function login(input: LoginInput): Promise<SessionUser> {
  await delay(320);
  const identifier = input.staffId.trim().toUpperCase().split(' ')[0] ?? '';
  const pin = input.pin.trim();
  if (input.role === 'employee') {
    const code = identifier.split('-')[0] ?? '';
    const branch = db.branches.find((item) => item.code === code);
    if (!branch) {
      throw new ApiError('INVALID_CREDENTIALS', 'We couldn’t find that branch code. Check the code and try again.', 401);
    }
    if (pin !== branch.pin) {
      throw new ApiError('INVALID_PIN', 'That PIN doesn’t match this branch. Try again or ask the owner to check the branch PIN.', 401);
    }
    return employeeSession(branch);
  }
  if (identifier !== OWNER_ID) {
    throw new ApiError('INVALID_CREDENTIALS', 'We couldn’t find that owner ID. Check the ID and try again.', 401);
  }
  if (pin !== db.pins.owner) {
    throw new ApiError('INVALID_PIN', 'That PIN doesn’t match the owner account. Try again.', 401);
  }
  return ownerSession();
}

async function changePin(currentPin: string, newPin: string): Promise<void> {
  await delay();
  const branch = findBranch('KMG');
  if (currentPin !== branch.pin) throw new ApiError('INVALID_PIN', 'Your current PIN is incorrect.', 422);
  if (!/^\d{4}$/.test(newPin)) throw new ApiError('INVALID_PIN', 'The new PIN must be exactly 4 digits.', 422);
  if (db.branches.some((item) => item.code !== branch.code && item.pin === newPin)) {
    throw new ApiError('CONFLICT', 'That PIN is already used by another branch.', 409);
  }
  branch.pin = newPin;
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

async function listBranches(): Promise<Branch[]> {
  await delay(60);
  return clone(
    db.branches.map((branch) => ({
      ...branch,
      pinUpdatedByName: branch.pinUpdatedByName ?? OWNER_NAME,
      pinUpdatedAt: branch.pinUpdatedAt ?? REFERENCE_NOW,
    })),
  );
}

async function listCustomers(): Promise<Customer[]> {
  await delay(80);
  return clone(db.customers);
}

async function listServices(): Promise<LaundryService[]> {
  await delay(80);
  return clone(db.services);
}

async function listCategories(): Promise<string[]> {
  await delay(40);
  return [...db.categories];
}

async function listEmployees(): Promise<Employee[]> {
  await delay(80);
  return clone(db.employees);
}

async function listOrders(): Promise<Order[]> {
  await delay(90);
  return clone(db.orders);
}

async function listMovements(): Promise<StockMovement[]> {
  await delay(80);
  return clone(db.movements);
}

async function listTransfers(): Promise<Transfer[]> {
  await delay(80);
  return clone(db.transfers);
}

async function listMaterials(): Promise<Material[]> {
  await delay(60);
  return clone(db.materials);
}

/* ------------------------------------------------------------------ */
/* POS                                                                 */
/* ------------------------------------------------------------------ */

function dateKeyOf(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

function shiftDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function getPosDashboard(date?: string): Promise<PosDashboardSummary> {
  await delay();
  const branchCode = currentShift().branchCode;
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : TODAY;
  const branch = findBranch(branchCode);
  const branchOrders = db.orders.filter((order) => order.branchCode === branchCode);
  const branchShare = branch.revenueJt / 78.6;
  const selectedMonth = day.slice(0, 7);

  // "Diterima" follows the order date; revenue and completion follow their own timestamps on the same day.
  const received = branchOrders.filter((order) => dateKeyOf(order.createdAt) === day);
  const paid = branchOrders.filter(
    (order) => order.paymentStatus === 'Paid' && dateKeyOf(order.paidAt ?? order.createdAt) === day,
  );
  const completed = branchOrders.filter(
    (order) => order.stage === 'Completed' && dateKeyOf(order.completedAt ?? order.createdAt) === day,
  );
  const collected = paid.reduce((sum, order) => sum + order.total, 0);
  const cash = paid.filter((order) => order.paymentMethod === 'Cash').reduce((sum, order) => sum + order.total, 0);
  const qris = paid.filter((order) => order.paymentMethod === 'QRIS').reduce((sum, order) => sum + order.total, 0);

  const previousDay = shiftDateKey(day, -1);
  const previousPaid = branchOrders.filter(
    (order) => order.paymentStatus === 'Paid' && dateKeyOf(order.paidAt ?? order.createdAt) === previousDay,
  );
  const previousCollected = previousPaid.reduce((sum, order) => sum + order.total, 0);

  const serviceCounts = new Map<string, number>();
  for (const order of received) {
    for (const item of order.items) {
      serviceCounts.set(item.name, (serviceCounts.get(item.name) ?? 0) + 1);
    }
  }
  const sortedCounts = Array.from(serviceCounts.entries()).sort((a, b) => b[1] - a[1]);
  const maxCount = sortedCounts[0]?.[1] ?? 1;

  return clone({
    date: day,
    receivedToday: received.length,
    paidToday: paid.length,
    completedToday: completed.length,
    collectedToday: collected,
    cashCollected: cash,
    qrisCollected: qris,
    otherCollected: Math.max(0, collected - cash - qris),
    avgTicket: paid.length ? Math.round(collected / paid.length / 100) * 100 : 0,
    yesterdayAvgTicket: previousPaid.length ? Math.round(previousCollected / previousPaid.length / 100) * 100 : 0,
    recentOrders: received
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 5),
    topServices: sortedCounts.slice(0, 4).map(([name, tickets]) => ({ name, tickets, max: maxCount })),
    monthlyRevenue: REVENUE_TREND_BASE.map((row) => ({
      key: row.key,
      month: row.month.slice(0, 3),
      value: Math.round((row.revenueJt * branchShare * 1_000_000) / 1000) * 1000,
      highlighted: row.key === selectedMonth,
    })),
    shiftEndsAt: currentShift().endsAt,
    account: {
      transactionsThisMonth: 284,
      monthGrowthPct: 18,
      attendanceRatePct: 96,
      lateCount: 4,
      absentCount: 0,
      actionsToday: 28,
    },
  });
}

async function createCustomer(input: CustomerInput): Promise<Customer> {
  await delay();
  const name = input.name.trim();
  if (name.length < 2) throw new ApiError('VALIDATION', 'Customer name is required.', 422);
  const phone = input.phone.trim();
  const duplicate = db.customers.find((item) => item.phone.replace(/\D/g, '') === phone.replace(/\D/g, ''));
  if (duplicate) throw new ApiError('DUPLICATE_PHONE', `${duplicate.name} already uses ${phone}. Pick that customer instead.`, 409);
  findBranch(input.branchCode);
  const seq = db.nextCustomerSeq;
  db.nextCustomerSeq += 1;
  const now = mockNow();
  const customer: Customer = {
    id: `c-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${seq}`,
    name,
    phone,
    email: input.email?.trim() ?? '',
    branchCode: input.branchCode,
    memberId: `${input.branchCode}-C-${String(seq).padStart(4, '0')}`,
    tier: input.tier,
    walletBalance: 0,
    points: 0,
    visits: 0,
    lastVisit: null,
    joined: now,
    favoriteService: '—',
    tierSince: now,
    totalSpent: 0,
    address: input.address?.trim() ?? '',
    note: '',
  };
  db.customers.unshift(customer);
  return clone(customer);
}

function applyPaidOrderEffects(order: Order): void {
  const now = mockNow();
  order.paymentStatus = 'Paid';
  order.paidAt = now;
  order.cashback = computeTotals(order.items, order.customerTier).cashback;
  order.cashier = CASHIER_NAME;
  if (order.customerId) {
    const customer = db.customers.find((item) => item.id === order.customerId);
    if (customer) {
      if (order.paymentMethod === 'Customer wallet') customer.walletBalance -= order.total;
      customer.walletBalance += order.cashback;
      customer.points += Math.floor(order.total / 1000);
      customer.visits += 1;
      customer.lastVisit = now;
      customer.totalSpent += order.total;
    }
  }
}

async function checkout(input: CheckoutInput): Promise<ReceiptSnapshot> {
  await delay(420);
  const shift = currentShift();
  if (shift.status !== 'Open' || shift.branchCode !== input.branchCode) {
    throw new ApiError('SHIFT_CLOSED', 'This shift is closed. Reopen the shift or ask your manager before taking payments.', 409);
  }
  if (input.items.length === 0) throw new ApiError('EMPTY_TICKET', 'Add at least one service before taking payment.', 422);
  findBranch(input.branchCode);

  // Re-price every line on the "server" using the catalog and branch overrides.
  const items = input.items.map((line) => {
    const service = findService(line.serviceId);
    if (!service.active) throw new ApiError('SERVICE_INACTIVE', `${service.name} is not available for new orders.`, 422);
    return priceLine(service, line.qty, input.branchCode);
  });
  const totals = computeTotals(items, input.customerTier);

  let cashReceived: number | null = null;
  let change: number | null = null;
  if (input.paymentMethod === 'Cash') {
    cashReceived = input.cashReceived ?? 0;
    if (cashReceived < totals.total) {
      throw new ApiError('INSUFFICIENT_CASH', `Cash received is ${formatIDR(totals.total - cashReceived)} short of the amount due.`, 422);
    }
    change = roundMoney(cashReceived - totals.total);
  }
  if (input.paymentMethod === 'Customer wallet') {
    const customer = input.customerId ? findCustomer(input.customerId) : null;
    if (!customer) throw new ApiError('WALLET_UNAVAILABLE', 'Wallet payments need a registered member.', 422);
    if (customer.walletBalance < totals.total) {
      throw new ApiError('INSUFFICIENT_WALLET', `Wallet balance is ${formatIDR(totals.total - customer.walletBalance)} short of the amount due.`, 422);
    }
  }

  const now = mockNow();
  const createdAt = input.orderDate ? `${input.orderDate}T${now.slice(11)}` : now;
  const seedLines = items.map((item) => {
    const service = findService(item.serviceId);
    return { turnaroundDays: service.turnaroundDays, turnaround: service.turnaround };
  });
  const estimate = estimateReady(seedLines, createdAt);
  const readyAt = input.pickupDate ? `${input.pickupDate}T14:00:00+07:00` : estimate?.readyAt ?? createdAt;
  const customer = input.customerId ? findCustomer(input.customerId) : null;
  const address = input.address?.trim() || customer?.address || '';
  const order: Order = {
    id: `ORD-${db.nextOrderSeq}`,
    customerId: input.customerId,
    customerName: customer ? customer.name : 'Walk-in customer',
    customerTier: input.customerTier,
    customerPhone: customer ? customer.phone : '—',
    address,
    branchCode: input.branchCode,
    createdAt,
    createdBy: CASHIER_NAME,
    items,
    note: input.note.trim(),
    subtotal: totals.subtotal,
    discount: totals.discount,
    total: totals.total,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'Paid',
    stage: 'Received',
    readyAt,
    paidAt: now,
    cashReceived,
    change,
    cashier: CASHIER_NAME,
    terminal: shift.terminal,
    shiftId: shift.shiftId,
    cashback: totals.cashback,
  };
  db.nextOrderSeq += 1;
  applyPaidOrderEffects(order);
  db.orders.unshift(order);
  db.latestReceiptOrderId = order.id;

  return clone({
    order,
    branch: findBranch(order.branchCode),
    customer: order.customerId ? findCustomer(order.customerId) : null,
  });
}

async function payOrder(orderId: string, method: PaymentMethod, cashReceived: number | null): Promise<ReceiptSnapshot> {
  await delay(420);
  const shift = currentShift();
  const order = findOrder(orderId);
  if (shift.status !== 'Open' || (getSession()?.role === 'employee' && shift.branchCode !== order.branchCode)) {
    throw new ApiError('SHIFT_CLOSED', 'This shift is closed. Reopen the shift before taking payments.', 409);
  }
  if (order.paymentStatus === 'Paid') throw new ApiError('ALREADY_PAID', `Order #${orderId} is already paid.`, 409);
  order.paymentMethod = method;
  if (method === 'Cash') {
    const received = cashReceived ?? 0;
    if (received < order.total) {
      throw new ApiError('INSUFFICIENT_CASH', `Cash received is ${formatIDR(order.total - received)} short of the amount due.`, 422);
    }
    order.cashReceived = received;
    order.change = roundMoney(received - order.total);
  } else if (method === 'Customer wallet') {
    const customer = order.customerId ? findCustomer(order.customerId) : null;
    if (!customer) throw new ApiError('WALLET_UNAVAILABLE', 'Wallet payments need a registered member.', 422);
    if (customer.walletBalance < order.total) {
      throw new ApiError('INSUFFICIENT_WALLET', `Wallet balance is ${formatIDR(order.total - customer.walletBalance)} short of the amount due.`, 422);
    }
    order.cashReceived = null;
    order.change = 0;
  } else {
    order.cashReceived = null;
    order.change = 0;
  }
  order.shiftId = shift.shiftId;
  order.terminal = shift.terminal;
  applyPaidOrderEffects(order);
  db.latestReceiptOrderId = order.id;
  return clone({
    order,
    branch: findBranch(order.branchCode),
    customer: order.customerId ? findCustomer(order.customerId) : null,
  });
}

async function getOrder(orderId: string): Promise<Order> {
  await delay(90);
  return clone(findOrder(orderId));
}

async function getReceipt(orderId?: string): Promise<ReceiptSnapshot | null> {
  await delay(120);
  const id = orderId ?? db.latestReceiptOrderId;
  const order = db.orders.find((item) => item.id === id);
  if (!order) return null;
  return clone({
    order,
    branch: findBranch(order.branchCode),
    customer: order.customerId ? (db.customers.find((item) => item.id === order.customerId) ?? null) : null,
  });
}

function shiftSummary(): PosShiftSummary {
  const shift = currentShift();
  const summary = buildShiftSummary({ ...db, shift });
  const today = dateKeyOf(mockNow());
  const dailyRevenue = db.orders.reduce((total, order) =>
    order.branchCode === shift.branchCode && order.paymentStatus === 'Paid' &&
      dateKeyOf(order.paidAt ?? order.createdAt) === today ? total + order.total : total, 0);
  return clone({
    ...summary,
    dailyRevenue,
    openedAt: shift.openedAt,
    endsAt: shift.endsAt,
    label: shift.label,
    cashier: shift.cashier,
    terminal: shift.terminal,
    branchCode: shift.branchCode,
    dropTime: shift.cashDropTime,
    dropRef: shift.dropRef,
  });
}

async function getShift(): Promise<PosShiftSummary> {
  await delay(120);
  return shiftSummary();
}

async function closeShift(countedCash: number): Promise<PosShiftSummary> {
  await delay(380);
  const shift = currentShift();
  if (shift.status !== 'Open') throw new ApiError('SHIFT_CLOSED', 'This shift is already closed.', 409);
  if (!Number.isFinite(countedCash) || countedCash < 0) throw new ApiError('VALIDATION', 'Enter the counted cash in the drawer.', 422);
  shift.status = 'Closed';
  shift.countedCash = roundMoney(countedCash);
  shift.closedAt = mockNow();
  return shiftSummary();
}

async function openShift(openingFloat: number): Promise<PosShiftSummary> {
  await delay();
  const session = getSession();
  if (session?.role !== 'employee') throw new ApiError('INVALID_ROLE', 'A cashier session is required.', 403);
  const shift = currentShift();
  if (shift.status === 'Open') throw new ApiError('SHIFT_OPEN', 'This shift is already open.', 409);
  if (!Number.isSafeInteger(openingFloat) || openingFloat < 0) {
    throw new ApiError('VALIDATION', 'Enter a valid opening cash amount.', 422);
  }
  const openedAt = mockNow();
  cashierShifts.set(session.branchCode, {
    ...shift,
    shiftId: `SFT-${String(nextShift++).padStart(3, '0')}`,
    cashier: session.name,
    terminal: `POS · ${session.branchCode}`,
    openedAt,
    endsAt: toJakartaIso(new Date(new Date(openedAt).getTime() + 8 * 60 * 60 * 1000)),
    status: 'Open',
    openingFloat,
    cashDrop: 0,
    cashDropTime: openedAt,
    dropRef: '',
    countedCash: null,
    closedAt: null,
  });
  return shiftSummary();
}

async function reopenShift(): Promise<PosShiftSummary> {
  await delay(300);
  if (db.shift.status === 'Open') throw new ApiError('SHIFT_OPEN', 'This shift is already open.', 409);
  db.shift.status = 'Open';
  db.shift.countedCash = null;
  db.shift.closedAt = null;
  return shiftSummary();
}

/* ------------------------------------------------------------------ */
/* Owner · Dashboard, branches, orders                                 */
/* ------------------------------------------------------------------ */

async function getDashboard(scope: string, from?: string, to?: string): Promise<DashboardSummary> {
  await delay();
  const range = normalizeFinanceRange(from, to);
  const finance = financeSnapshot(scope, range.from, range.to);
  const branch = scope === 'ALL' ? null : findBranch(scope);
  const scopedBranches = branch ? [branch] : db.branches;
  const share = branch ? branch.revenueJt / NETWORK_BASE_REVENUE_JT : 1;
  // Live counters describe the till right now, so they only apply when the range reaches today.
  const includesToday = range.from <= TODAY && range.to >= TODAY;
  const activeOrders = includesToday ? (branch ? branch.activeOrders : 36) : 0;
  const inProduction = includesToday ? (branch ? branch.activeOrders : 28) : 0;
  const completedOrders = includesToday ? Math.max(0, finance.orders - activeOrders) : finance.orders;
  const newCustomerBase = branch ? (branch.customers * 186) / 5240 : 186;
  const newCustomers = Math.round(
    newCustomerBase * (finance.orders / Math.max(branch ? branch.orders : NETWORK_BASE_ORDERS, 1)),
  );

  return clone({
    scope: branch ? branch.code : 'ALL',
    scopeLabel: branch ? branch.name : 'All 8 branches',
    from: range.from,
    to: range.to,
    branchCount: scopedBranches.length,
    totalRevenueJt: finance.revenueJt,
    totalOrders: finance.orders,
    activeOrders,
    inProduction,
    completedOrders,
    completionRatePct: finance.orders > 0 ? round1((completedOrders / finance.orders) * 100) : 100,
    totalCustomers: scopedBranches.reduce((sum, item) => sum + item.customers, 0),
    newCustomers,
    operatingExpensesJt: finance.totalExpensesJt,
    payrollJt: finance.payrollJt,
    netProfitJt: finance.netProfitJt,
    marginPct: finance.marginPct,
    revenueGrowthPct: finance.revenueGrowthPct,
    ordersGrowthPct: finance.ordersGrowthPct,
    revenueTrend: REVENUE_TREND_BASE.map((row) => ({
      key: row.key,
      month: row.month.slice(0, 3),
      value: round1(row.revenueJt * share),
      highlighted: monthOverlapsRange(row.key, range.from, range.to),
    })),
    branchPerformance: finance.branchRows.map((row) => ({
      code: row.code,
      name: row.name.replace('Atasi ', ''),
      revenueJt: row.revenueJt,
    })),
    serviceMix: SERVICE_MIX,
    paymentMix: PAYMENT_MIX.map((row) => ({ ...row, amountJt: round1((finance.revenueJt * row.sharePct) / 100) })),
    recentOrders: db.orders
      .filter(
        (order) =>
          isDateInRange(order.createdAt, range.from, range.to) && (scope === 'ALL' || order.branchCode === scope),
      )
      .slice(0, 5),
  });
}

async function addBranch(input: BranchInput): Promise<Branch> {
  await delay();
  const code = input.code.trim().toUpperCase();
  const pin = input.pin.trim();
  if (!/^[A-Z]{2,4}$/.test(code)) throw new ApiError('VALIDATION', 'Branch code must be 2–4 letters (for example KMG).', 422);
  if (db.branches.some((b) => b.code === code)) throw new ApiError('CONFLICT', `Branch code ${code} is already in use.`, 409);
  if (!/^\d{4}$/.test(pin)) throw new ApiError('VALIDATION', 'Branch PIN must be exactly 4 digits.', 422);
  if (db.branches.some((b) => b.pin === pin)) throw new ApiError('CONFLICT', `PIN ${pin} is already used by another branch.`, 409);
  const branch: Branch = {
    code,
    name: input.name.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    openHours: input.openHours.trim() || '07:00–21:00 WIB',
    manager: input.manager.trim(),
    pin,
    staffCount: 0,
    orders: 0,
    revenueJt: 0,
    customers: 0,
    activeOrders: 0,
    completedOrders: 0,
    expensesJt: 0,
    payrollJt: 0,
    operatingJt: 0,
    openedAt: TODAY,
    status: 'Open',
    pinUpdatedByName: OWNER_NAME,
    pinUpdatedAt: mockNow(),
  };
  db.branches.push(branch);
  for (const material of db.materials) material.stock[code] = 0;
  return clone(branch);
}

/** Replace the 4-digit cashier sign-in PIN of one branch. */
async function updateBranchPin(code: string, pin: string): Promise<Branch> {
  await delay(260);
  const branch = db.branches.find((item) => item.code === code.trim().toUpperCase());
  if (!branch) throw new ApiError('BRANCH_NOT_FOUND', `Branch ${code} was not found.`, 404);
  const nextPin = pin.trim();
  if (!/^\d{4}$/.test(nextPin)) throw new ApiError('VALIDATION', 'Branch PIN must be exactly 4 digits.', 422);
  if (db.branches.some((item) => item.code !== branch.code && item.pin === nextPin)) {
    throw new ApiError('CONFLICT', `PIN ${nextPin} is already used by another branch.`, 409);
  }
  branch.pin = nextPin;
  branch.pinUpdatedByName = OWNER_NAME;
  branch.pinUpdatedAt = mockNow();
  return clone(branch);
}

async function advanceOrderStage(orderId: string): Promise<Order> {
  await delay(260);
  const order = findOrder(orderId);
  if (order.paymentStatus !== 'Paid') {
    throw new ApiError('ORDER_UNPAID', 'Collect payment before moving this ticket into production.', 409);
  }
  const index = PRODUCTION_STAGES.indexOf(order.stage);
  if (index >= PRODUCTION_STAGES.length - 1) throw new ApiError('INVALID_STAGE', 'This order is already completed.', 422);
  order.stage = PRODUCTION_STAGES[index + 1];
  if (order.stage === 'Completed') order.completedAt = mockNow();
  return clone(order);
}

/** POS stage board: move a ticket straight to one of the six till stages (Dalam Proses … Selesai). */
async function updateOrderStage(orderId: string, stage: ProductionStage): Promise<Order> {
  await delay(220);
  const order = findOrder(orderId);
  if (!POS_WRITABLE_STAGES.includes(stage)) {
    throw new ApiError('INVALID_STAGE', 'That stage is not available on the POS order board.', 422);
  }
  if (order.stage === stage) return clone(order);
  if (posStageIndex(stage) <= posStageIndex(order.stage)) {
    throw new ApiError('INVALID_STAGE', 'An order can only move forward.', 422);
  }
  order.stage = stage;
  order.completedAt = stage === 'Completed' ? mockNow() : null;
  return clone(order);
}

export function pipelineCounts(orders: Order[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const stage of PIPELINE_ORDER) counts[stage] = 0;
  for (const order of orders) counts[order.stage] = (counts[order.stage] ?? 0) + 1;
  return counts;
}

/* ------------------------------------------------------------------ */
/* Finance & reports                                                   */
/* ------------------------------------------------------------------ */

/** Reference network totals for December 2026 (tracked month-to-date through TODAY). */
const NETWORK_BASE_REVENUE_JT = 78.6;
const NETWORK_BASE_EXPENSES_JT = 52.0;
const NETWORK_BASE_OPERATING_JT = 27.4;
const NETWORK_BASE_ORDERS = 2048;
const CURRENT_FINANCE_MONTH = '2026-12';

interface FinanceMonthBase {
  key: string;
  month: string;
  revenueJt: number;
  expensesJt: number;
  orders: number;
}

const FINANCE_MONTH_BASE: FinanceMonthBase[] = [
  { key: '2026-01', month: 'Jan 2026', revenueJt: 42.6, expensesJt: 32.4, orders: 1064 },
  { key: '2026-02', month: 'Feb 2026', revenueJt: 44.1, expensesJt: 33.2, orders: 1108 },
  { key: '2026-03', month: 'Mar 2026', revenueJt: 46.0, expensesJt: 34.4, orders: 1164 },
  { key: '2026-04', month: 'Apr 2026', revenueJt: 48.2, expensesJt: 35.8, orders: 1228 },
  { key: '2026-05', month: 'May 2026', revenueJt: 50.1, expensesJt: 36.9, orders: 1284 },
  { key: '2026-06', month: 'Jun 2026', revenueJt: 52.3, expensesJt: 38.1, orders: 1352 },
  { key: '2026-07', month: 'Jul 2026', revenueJt: 54.2, expensesJt: 38.9, orders: 1372 },
  { key: '2026-08', month: 'Aug 2026', revenueJt: 57.8, expensesJt: 41.2, orders: 1488 },
  { key: '2026-09', month: 'Sep 2026', revenueJt: 61.4, expensesJt: 43.6, orders: 1612 },
  { key: '2026-10', month: 'Oct 2026', revenueJt: 66.0, expensesJt: 46.5, orders: 1748 },
  { key: '2026-11', month: 'Nov 2026', revenueJt: 70.5, expensesJt: 48.8, orders: 1892 },
  { key: '2026-12', month: 'Dec 2026', revenueJt: 78.6, expensesJt: 52.0, orders: 2048 },
];

/** December 2025 closes the previous year so January still has a month-over-month comparison. */
const PREV_YEAR_DEC_BASE: FinanceMonthBase = {
  key: '2025-12',
  month: 'Dec 2025',
  revenueJt: 40.9,
  expensesJt: 31.4,
  orders: 1018,
};

/**
 * Dashboard revenue trend: the full calendar year, January through December,
 * built from the same monthly base as the finance ledger so every view agrees.
 */
const REVENUE_TREND_BASE: { key: string; month: string; revenueJt: number }[] = FINANCE_MONTH_BASE.map((row) => ({
  key: row.key,
  month: row.month,
  revenueJt: row.revenueJt,
}));

const SERVICE_MIX: ServiceMixRow[] = [
  { label: 'Cuci Kering Lipat', sharePct: 38 },
  { label: 'Cuci Kering Setrika', sharePct: 24 },
  { label: 'Express Wash', sharePct: 14 },
  { label: 'Dry Clean', sharePct: 10 },
  { label: 'Setrika Saja', sharePct: 8 },
  { label: 'Others', sharePct: 6 },
];

const PAYMENT_MIX: PaymentMixRow[] = [
  { label: 'Cash', amountJt: 0, sharePct: 46 },
  { label: 'QRIS', amountJt: 0, sharePct: 34 },
  { label: 'Bank transfer', amountJt: 0, sharePct: 20 },
];

interface FinanceRange {
  from: string;
  to: string;
}

/** Inclusive range clamped to the seeded period (1 Jan 2026 → today); reversed dates are swapped. */
function normalizeFinanceRange(from?: string, to?: string): FinanceRange {
  let start = from && isIsoDate(from) ? from : DEFAULT_RANGE_FROM;
  let end = to && isIsoDate(to) ? to : TODAY;
  if (start < MIN_RANGE_DATE) start = MIN_RANGE_DATE;
  if (start > TODAY) start = TODAY;
  if (end > TODAY) end = TODAY;
  if (end < MIN_RANGE_DATE) end = MIN_RANGE_DATE;
  if (start > end) [start, end] = [end, start];
  return { from: start, to: end };
}

function lastDayOfMonth(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${monthKey}-${String(day).padStart(2, '0')}`;
}

interface FinanceMonthWeight {
  row: FinanceMonthBase;
  previous: FinanceMonthBase;
  /** Share of the month's effective days that falls inside the selected range (0–1). */
  weight: number;
}

/**
 * Every month touched by the range, weighted by how many of its effective days are selected.
 * Full months use calendar days; the current month (December) counts as month-to-date through TODAY.
 */
function financeMonthWeights(range: FinanceRange): FinanceMonthWeight[] {
  const result: FinanceMonthWeight[] = [];
  FINANCE_MONTH_BASE.forEach((row, index) => {
    const start = `${row.key}-01`;
    const end = row.key === CURRENT_FINANCE_MONTH ? TODAY : lastDayOfMonth(row.key);
    if (range.to < start || range.from > end) return;
    const overlapStart = range.from > start ? range.from : start;
    const overlapEnd = range.to < end ? range.to : end;
    const effectiveDays = daysInRange(start, end);
    const overlapDays = daysInRange(overlapStart, overlapEnd);
    if (effectiveDays <= 0 || overlapDays <= 0) return;
    result.push({
      row,
      previous: index > 0 ? FINANCE_MONTH_BASE[index - 1] : PREV_YEAR_DEC_BASE,
      weight: overlapDays / effectiveDays,
    });
  });
  return result;
}

/** Sum recorded expense amounts in millions of rupiah. */
function sumExpensesJt(items: RecordedExpense[]): number {
  return items.reduce((sum, item) => sum + item.amount, 0) / 1_000_000;
}

/** Finance snapshot for a scope and inclusive date range, shared by the dashboard, finance and reports reads. */
function financeSnapshot(scope: string, from?: string, to?: string): FinanceData {
  const range = normalizeFinanceRange(from, to);
  const months = financeMonthWeights(range);
  const weightsByKey = new Map(months.map((item) => [item.row.key, item.weight]));
  const recordedInRange = db.expenses.filter((item) => isDateInRange(item.date, range.from, range.to));

  let weightedRevenue = 0;
  let weightedExpenses = 0;
  let weightedOrders = 0;
  let weightedPrevRevenue = 0;
  let weightedPrevOrders = 0;
  for (const { row, previous, weight } of months) {
    weightedRevenue += row.revenueJt * weight;
    weightedExpenses += row.expensesJt * weight;
    weightedOrders += row.orders * weight;
    weightedPrevRevenue += previous.revenueJt * weight;
    weightedPrevOrders += previous.orders * weight;
  }

  const rangeRevenue = round1(weightedRevenue);
  const rangeExpenses = round1(weightedExpenses);
  const rangeOrders = Math.round(weightedOrders);
  const scoped = scope === 'ALL' ? db.branches : [findBranch(scope)];
  const revenueFactor = rangeRevenue / NETWORK_BASE_REVENUE_JT;
  const expenseFactor = rangeExpenses / NETWORK_BASE_EXPENSES_JT;
  const orderFactor = rangeOrders / NETWORK_BASE_ORDERS;
  const branchShare = scope === 'ALL' ? 1 : scoped[0].revenueJt / NETWORK_BASE_REVENUE_JT;

  const branchRows: FinanceBranchRow[] = scoped.map((branch) => {
    const extra = sumExpensesJt(recordedInRange.filter((item) => item.branchCode === branch.code));
    const revenue = round1(branch.revenueJt * revenueFactor);
    const payroll = round1(branch.payrollJt * expenseFactor);
    const operating = round1(branch.operatingJt * expenseFactor + extra);
    const totalExpenses = round1(payroll + operating);
    const net = round1(revenue - totalExpenses);
    return {
      code: branch.code,
      name: branch.name,
      orders: Math.round(branch.orders * orderFactor),
      revenueJt: revenue,
      payrollJt: payroll,
      operatingJt: operating,
      totalExpensesJt: totalExpenses,
      netProfitJt: net,
      marginPct: revenue > 0 ? round1((net / revenue) * 100) : 0,
    };
  });

  // Absorb rounding drift in the last branch so the network totals match the published base.
  if (scope === 'ALL' && branchRows.length > 0) {
    const last = branchRows[branchRows.length - 1];
    const recalc = () => {
      last.totalExpensesJt = round1(last.payrollJt + last.operatingJt);
      last.netProfitJt = round1(last.revenueJt - last.totalExpensesJt);
      last.marginPct = last.revenueJt > 0 ? round1((last.netProfitJt / last.revenueJt) * 100) : 0;
    };
    const revenueDrift = round1(rangeRevenue - branchRows.reduce((sum, row) => sum + row.revenueJt, 0));
    if (Math.abs(revenueDrift) >= 0.05) {
      last.revenueJt = round1(last.revenueJt + revenueDrift);
      recalc();
    }
    const branchExtras = sumExpensesJt(recordedInRange.filter((item) => item.branchCode !== null));
    const expensesDrift = round1(rangeExpenses + branchExtras - branchRows.reduce((sum, row) => sum + row.totalExpensesJt, 0));
    if (Math.abs(expensesDrift) >= 0.05) {
      last.operatingJt = round1(last.operatingJt + expensesDrift);
      recalc();
    }
    const ordersDrift = rangeOrders - branchRows.reduce((sum, row) => sum + row.orders, 0);
    if (ordersDrift !== 0) last.orders += ordersDrift;
  }

  const revenueJt = round1(branchRows.reduce((sum, row) => sum + row.revenueJt, 0));
  const payrollJt = round1(branchRows.reduce((sum, row) => sum + row.payrollJt, 0));
  const branchOperating = round1(branchRows.reduce((sum, row) => sum + row.operatingJt, 0));
  // Unassigned (network) expenses only join a single-branch view, matching the existing ledger rule.
  const networkExpenses =
    scope === 'ALL' ? 0 : round1(sumExpensesJt(recordedInRange.filter((item) => item.branchCode === null)));
  const operatingJt = round1(branchOperating + networkExpenses);
  const totalExpensesJt = round1(payrollJt + operatingJt);
  const netProfitJt = round1(revenueJt - totalExpensesJt);
  const orders = branchRows.reduce((sum, row) => sum + row.orders, 0);

  const baseCosts = [
    { label: 'Rent & utilities', amountJt: 10.2 },
    { label: 'Water & electricity', amountJt: 6.8 },
    { label: 'Detergent & supplies', amountJt: 5.1 },
    { label: 'Equipment maintenance', amountJt: 2.4 },
    { label: 'Marketing & admin', amountJt: 2.9 },
  ];
  const costScale =
    operatingJt > 0
      ? scope === 'ALL'
        ? expenseFactor
        : (scoped[0].operatingJt / NETWORK_BASE_OPERATING_JT) * expenseFactor
      : 0;
  const operatingCosts = baseCosts.map((row) => ({ label: row.label, amountJt: round1(row.amountJt * costScale) }));
  // Branch-specific expenses already sit inside the branch rows; list every recorded expense in the range.
  const recordedCost =
    scope === 'ALL'
      ? round1(sumExpensesJt(recordedInRange.filter((item) => item.branchCode !== null)))
      : round1(
          sumExpensesJt(
            recordedInRange.filter((item) => item.branchCode === scoped[0].code || item.branchCode === null),
          ),
        );
  const baseTarget = round1(operatingJt - recordedCost);
  const diff = round1(baseTarget - operatingCosts.reduce((sum, row) => sum + row.amountJt, 0));
  if (Math.abs(diff) >= 0.05 && operatingCosts.length > 0) {
    operatingCosts[operatingCosts.length - 1].amountJt = round1(operatingCosts[operatingCosts.length - 1].amountJt + diff);
  }
  if (Math.abs(recordedCost) >= 0.05) operatingCosts.push({ label: 'Recorded expenses', amountJt: recordedCost });

  const monthExtrasJt = (monthKey: string) =>
    sumExpensesJt(
      recordedInRange.filter(
        (item) =>
          monthKeyOf(item.date) === monthKey &&
          (scope === 'ALL'
            ? item.branchCode !== null
            : item.branchCode === scoped[0].code || item.branchCode === null),
      ),
    );

  const monthly = FINANCE_MONTH_BASE.map((row) => {
    const weight = weightsByKey.get(row.key) ?? 0;
    let revenue: number;
    let expenses: number;
    if (weight <= 0) {
      // Months outside the range stay as reference values, scaled to the branch when one is in focus.
      revenue = scope === 'ALL' ? row.revenueJt : round1(row.revenueJt * branchShare);
      expenses = scope === 'ALL' ? row.expensesJt : round1(row.expensesJt * branchShare);
    } else if (scope === 'ALL') {
      revenue = round1(row.revenueJt * weight);
      expenses = round1(row.expensesJt * weight + monthExtrasJt(row.key));
    } else {
      const branch = scoped[0];
      revenue = round1(branch.revenueJt * weight * (row.revenueJt / NETWORK_BASE_REVENUE_JT));
      const payroll = branch.payrollJt * weight * (row.expensesJt / NETWORK_BASE_EXPENSES_JT);
      const operating = branch.operatingJt * weight * (row.expensesJt / NETWORK_BASE_EXPENSES_JT);
      expenses = round1(round1(payroll) + round1(operating) + monthExtrasJt(row.key));
    }
    const net = round1(revenue - expenses);
    return {
      key: row.key,
      month: row.month,
      revenueJt: revenue,
      expensesJt: expenses,
      netProfitJt: net,
      marginPct: revenue > 0 ? round1((net / revenue) * 100) : 0,
    };
  });

  const revenueGrowthPct =
    weightedPrevRevenue > 0 ? round1(((weightedRevenue - weightedPrevRevenue) / weightedPrevRevenue) * 100) : 0;
  const ordersGrowthPct =
    weightedPrevOrders > 0 ? round1(((weightedOrders - weightedPrevOrders) / weightedPrevOrders) * 100) : 0;

  return clone({
    from: range.from,
    to: range.to,
    branchRows,
    monthly,
    operatingCosts,
    orders,
    revenueJt,
    payrollJt,
    operatingJt,
    totalExpensesJt,
    netProfitJt,
    marginPct: revenueJt > 0 ? round1((netProfitJt / revenueJt) * 100) : 0,
    revenueGrowthPct,
    ordersGrowthPct,
  });
}

async function getFinance(scope: string, from?: string, to?: string): Promise<FinanceData> {
  await delay();
  return financeSnapshot(scope, from, to);
}

async function recordExpense(input: ExpenseInput): Promise<RecordedExpense> {
  await delay();
  if (!input.label.trim()) throw new ApiError('VALIDATION', 'Expense label is required.', 422);
  if (!(input.amount > 0)) throw new ApiError('VALIDATION', 'Amount must be greater than zero.', 422);
  if (input.branchCode) findBranch(input.branchCode);
  const expense: RecordedExpense = {
    id: `EXP-${String(db.nextExpenseSeq).padStart(3, '0')}`,
    label: input.label.trim(),
    category: input.category,
    amount: roundMoney(input.amount),
    branchCode: input.branchCode,
    date: `${input.date}T09:00:00+07:00`,
    note: input.note.trim(),
    recordedBy: OWNER_NAME,
  };
  db.nextExpenseSeq += 1;
  db.expenses.unshift(expense);
  return clone(expense);
}

async function getReports(scope: string, from?: string, to?: string): Promise<ReportsData> {
  await delay();
  const finance = financeSnapshot(scope, from, to);
  const revenueJt = finance.revenueJt;
  const branchRows = finance.branchRows.map((row) => ({
    code: row.code,
    name: row.name,
    orders: row.orders,
    revenueJt: row.revenueJt,
    avgOrder: row.orders > 0 ? roundTo((row.revenueJt * 1_000_000) / row.orders, 100) : 0,
    sharePct: revenueJt > 0 ? round1((row.revenueJt / revenueJt) * 100) : 0,
  }));
  const orders = finance.orders;
  const avgOrder = orders > 0 ? roundTo((revenueJt * 1_000_000) / orders, 100) : 0;

  const loyal = db.customers
    .slice()
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 3)
    .map((customer, index) => ({
      rank: index + 1,
      name: customer.name,
      branch: findBranch(customer.branchCode).name.replace('Atasi ', ''),
      tier: customer.tier,
      visits: customer.visits,
    }));

  return clone({
    branchRows,
    serviceMix: SERVICE_MIX,
    paymentMix: PAYMENT_MIX.map((row) => ({ ...row, amountJt: round1((revenueJt * row.sharePct) / 100) })),
    highlights: [
      'Atasi Kemang contributes 21,4% of network revenue with the highest average order value (Rp 40.800).',
      'Atasi Bintaro (17,2%) and Atasi Kelapa Gading (16,1%) are still below a 20% net margin.',
      'Express Wash contributes 14% of revenue and uses 5 branch-specific price overrides.',
    ],
    loyalMembers: loyal,
    revenueJt,
    orders,
    avgOrder,
    netMarginPct: finance.marginPct,
    netProfitJt: finance.netProfitJt,
    revenueGrowthPct: finance.revenueGrowthPct,
    ordersGrowthPct: finance.ordersGrowthPct,
  });
}

/* ------------------------------------------------------------------ */
/* Services & pricing                                                  */
/* ------------------------------------------------------------------ */

async function addService(input: ServiceInput): Promise<LaundryService> {
  await delay();
  if (!input.name.trim()) throw new ApiError('VALIDATION', 'Service name is required.', 422);
  if (!(input.price > 0)) throw new ApiError('VALIDATION', 'Price must be greater than zero.', 422);
  const seq = db.nextServiceSeq;
  db.nextServiceSeq += 1;
  const service: LaundryService = {
    id: `svc-${String(seq).padStart(3, '0')}`,
    code: `SVC-${String(seq).padStart(3, '0')}`,
    name: input.name.trim(),
    category: input.category,
    price: roundMoney(input.price),
    unit: input.unit,
    minQty: input.minQty,
    turnaround: input.turnaround.trim() || '2–3 days',
    turnaroundDays: input.turnaroundDays,
    active: input.active,
    description: input.description.trim(),
    recipe: input.recipe.map((line) => ({ ...line })),
    branchOverrides: {},
  };
  db.services.push(service);
  return clone(service);
}

async function updateService(id: string, input: ServiceInput): Promise<LaundryService> {
  await delay();
  const service = findService(id);
  if (!input.name.trim()) throw new ApiError('VALIDATION', 'Service name is required.', 422);
  if (!(input.price > 0)) throw new ApiError('VALIDATION', 'Price must be greater than zero.', 422);
  service.name = input.name.trim();
  service.category = input.category;
  service.price = roundMoney(input.price);
  service.unit = input.unit;
  service.minQty = input.minQty;
  service.turnaround = input.turnaround.trim() || service.turnaround;
  service.turnaroundDays = input.turnaroundDays;
  service.active = input.active;
  service.description = input.description.trim();
  service.recipe = input.recipe.filter((line) => line.qtyPerKg > 0).map((line) => ({ ...line }));
  return clone(service);
}

async function updatePricing(serviceId: string, overrides: Record<string, number>): Promise<LaundryService> {
  await delay(260);
  const service = findService(serviceId);
  const clean: Record<string, number> = {};
  for (const [code, price] of Object.entries(overrides)) {
    findBranch(code);
    if (!(price > 0)) throw new ApiError('VALIDATION', 'Override prices must be greater than zero.', 422);
    if (Math.round(price) !== Math.round(service.price)) clean[code] = roundMoney(price);
  }
  service.branchOverrides = clean;
  return clone(service);
}

async function addCategory(name: string): Promise<string[]> {
  await delay(200);
  const clean = name.trim();
  if (clean.length < 2) throw new ApiError('VALIDATION', 'Category name must be at least 2 characters.', 422);
  if (db.categories.some((item) => item.toLowerCase() === clean.toLowerCase())) {
    throw new ApiError('CONFLICT', `Category “${clean}” already exists.`, 409);
  }
  db.categories.push(clean);
  return [...db.categories];
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

function branchUsage(material: Material, branch: Branch): number {
  // The seed's usagePerWeek is the Kemang (flagship) consumption; other branches scale with revenue.
  const reference = db.branches.find((item) => item.code === 'KMG') ?? db.branches[0];
  const ratio = reference && reference.revenueJt > 0 ? branch.revenueJt / reference.revenueJt : 1;
  return Math.max(0.5, round1(material.usagePerWeek * ratio));
}

function addMovement(entry: Omit<StockMovement, 'id'>): StockMovement {
  const movement: StockMovement = { ...entry, id: `mv-${String(db.nextMovementSeq).padStart(3, '0')}` };
  db.nextMovementSeq += 1;
  db.movements.unshift(movement);
  return movement;
}

async function getInventoryOverview(): Promise<InventoryOverview> {
  await delay();
  const lowStockItems: InventoryOverview['lowStockItems'] = [];
  const branchRows: InventoryOverview['branchRows'] = [];
  let totalValue = 0;

  for (const branch of db.branches) {
    let value = 0;
    let lowCount = 0;
    for (const material of db.materials) {
      const stock = material.stock[branch.code] ?? 0;
      value += stock * material.costPerUnit;
      if (stock < material.minLevel) {
        lowCount += 1;
        lowStockItems.push({
          branchCode: branch.code,
          branchName: branch.name,
          materialId: material.id,
          materialName: material.name,
          stock,
          minLevel: material.minLevel,
          unit: material.unit,
        });
      }
    }
    totalValue += value;
    branchRows.push({ code: branch.code, name: branch.name, city: branch.city, value, lowCount, healthy: lowCount === 0 });
  }

  const pendingList = db.transfers.filter((item) => item.status === 'Pending');
  return clone({
    totalValue: Math.round(totalValue),
    materialsCount: db.materials.length,
    lowStockCount: lowStockItems.length,
    lowBranchesCount: branchRows.filter((row) => !row.healthy).length,
    totalBranches: db.branches.length,
    healthyBranchesCount: branchRows.filter((row) => row.healthy).length,
    pendingTransfers: pendingList.length,
    approvedTransfers: db.transfers.filter((item) => item.status === 'Approved').length,
    branchRows,
    lowStockItems,
    pendingList,
  });
}

async function getBranchStock(branchCode: string): Promise<BranchStockView> {
  await delay();
  const branch = findBranch(branchCode);
  let totalValue = 0;
  let lowCount = 0;
  const rows = db.materials.map((material) => {
    const stock = material.stock[branch.code] ?? 0;
    const usagePerWeek = branchUsage(material, branch);
    const low = stock < material.minLevel;
    if (low) lowCount += 1;
    const value = stock * material.costPerUnit;
    totalValue += value;
    return {
      material,
      stock,
      low,
      usagePerWeek,
      coverageWeeks: usagePerWeek > 0 ? round1(stock / usagePerWeek) : 0,
      value,
    };
  });
  const recentMovements = db.movements.filter((item) => item.branchCode === branch.code || item.toBranchCode === branch.code).slice(0, 4);
  return clone({
    branch,
    rows,
    totalValue: Math.round(totalValue),
    lowCount,
    healthyCount: db.materials.length - lowCount,
    recentMovements,
  });
}

async function recordStockIn(input: StockInInput): Promise<StockMovement> {
  await delay();
  const branch = findBranch(input.branchCode);
  const material = findMaterial(input.materialId);
  if (!(input.qty > 0)) throw new ApiError('VALIDATION', 'Quantity must be greater than zero.', 422);
  if (!input.supplier.trim()) throw new ApiError('VALIDATION', 'Supplier is required.', 422);
  material.stock[branch.code] = round1((material.stock[branch.code] ?? 0) + input.qty);
  return clone(
    addMovement({
      date: mockNow(),
      type: 'Stock in',
      branchCode: branch.code,
      materialId: material.id,
      qty: input.qty,
      reference: `${input.invoice.trim() || 'NO-INVOICE'} · ${input.supplier.trim()}`,
      recordedBy: OWNER_NAME,
      note: input.note.trim(),
    }),
  );
}

async function recordStockOut(input: StockOutInput): Promise<StockMovement> {
  await delay();
  const branch = findBranch(input.branchCode);
  const material = findMaterial(input.materialId);
  if (!(input.qty > 0)) throw new ApiError('VALIDATION', 'Quantity must be greater than zero.', 422);
  const available = material.stock[branch.code] ?? 0;
  if (input.qty > available) {
    throw new ApiError('INSUFFICIENT_STOCK', `Only ${available} ${material.unit} of ${material.name} is available at ${branch.name}.`, 422);
  }
  material.stock[branch.code] = round1(available - input.qty);
  return clone(
    addMovement({
      date: mockNow(),
      type: 'Stock out',
      branchCode: branch.code,
      materialId: material.id,
      qty: input.qty,
      reference: input.reference.trim() || `${input.reason} · 16 Dec`,
      recordedBy: OWNER_NAME,
      note: input.note.trim(),
    }),
  );
}

async function adjustStock(input: AdjustStockInput): Promise<void> {
  await delay();
  const branch = findBranch(input.branchCode);
  const material = findMaterial(input.materialId);
  if (!Number.isFinite(input.delta) || input.delta === 0) throw new ApiError('VALIDATION', 'Enter a non-zero adjustment.', 422);
  const available = material.stock[branch.code] ?? 0;
  const next = round1(available + input.delta);
  if (next < 0) throw new ApiError('INSUFFICIENT_STOCK', `Only ${available} ${material.unit} of ${material.name} is on hand at ${branch.name}.`, 422);
  material.stock[branch.code] = next;
  addMovement({
    date: mockNow(),
    type: input.delta > 0 ? 'Stock in' : 'Stock out',
    branchCode: branch.code,
    materialId: material.id,
    qty: Math.abs(input.delta),
    reference: input.note.trim() || 'Stock adjustment',
    recordedBy: OWNER_NAME,
    note: `Stock adjusted from ${available} to ${next} ${material.unit}.`,
  });
}

function updateTransferMovement(transferId: string, suffix: string, recordedBy?: string): void {
  for (const movement of db.movements) {
    if (movement.reference.startsWith(`${transferId} · `)) {
      movement.reference = `${transferId} · ${suffix}`;
      if (recordedBy) movement.recordedBy = recordedBy;
    }
  }
}

async function createTransfer(input: TransferInput): Promise<Transfer> {
  await delay();
  const from = findBranch(input.fromCode);
  const to = findBranch(input.toCode);
  if (from.code === to.code) throw new ApiError('VALIDATION', 'Choose two different branches.', 422);
  const material = findMaterial(input.materialId);
  if (!(input.qty > 0)) throw new ApiError('VALIDATION', 'Quantity must be greater than zero.', 422);
  const available = material.stock[from.code] ?? 0;
  if (input.qty > available) {
    throw new ApiError('INSUFFICIENT_STOCK', `${from.name} only has ${available} ${material.unit} of ${material.name}.`, 422);
  }
  const id = `TRF-${String(db.nextTransferSeq).padStart(4, '0')}`;
  db.nextTransferSeq += 1;
  const now = mockNow();
  const transfer: Transfer = {
    id,
    fromCode: from.code,
    toCode: to.code,
    items: [{ materialId: material.id, qty: input.qty }],
    requestedBy: OWNER_NAME,
    requestedAt: now,
    status: 'Pending',
    note: input.note.trim() || undefined,
  };
  db.transfers.unshift(transfer);
  addMovement({
    date: now,
    type: 'Transfer',
    branchCode: from.code,
    toBranchCode: to.code,
    materialId: material.id,
    qty: input.qty,
    reference: `${id} · Pending`,
    recordedBy: OWNER_NAME,
  });
  return clone(transfer);
}

async function approveTransfer(transferId: string): Promise<Transfer> {
  await delay(280);
  const transfer = findTransfer(transferId);
  if (transfer.status !== 'Pending') throw new ApiError('INVALID_STATE', `Transfer ${transferId} is already ${transfer.status.toLowerCase()}.`, 409);
  transfer.status = 'Approved';
  transfer.approvedBy = OWNER_NAME;
  transfer.approvedAt = mockNow();
  updateTransferMovement(transferId, 'Approved');
  return clone(transfer);
}

async function rejectTransfer(transferId: string): Promise<Transfer> {
  await delay(280);
  const transfer = findTransfer(transferId);
  if (transfer.status !== 'Pending') throw new ApiError('INVALID_STATE', `Transfer ${transferId} is already ${transfer.status.toLowerCase()}.`, 409);
  transfer.status = 'Rejected';
  transfer.approvedBy = OWNER_NAME;
  transfer.approvedAt = mockNow();
  updateTransferMovement(transferId, 'Rejected');
  return clone(transfer);
}

async function receiveTransfer(transferId: string): Promise<Transfer> {
  await delay(320);
  const transfer = findTransfer(transferId);
  if (transfer.status !== 'Approved') throw new ApiError('INVALID_STATE', `Only approved transfers can be received. This one is ${transfer.status.toLowerCase()}.`, 409);
  const from = findBranch(transfer.fromCode);
  const to = findBranch(transfer.toCode);
  for (const item of transfer.items) {
    const material = findMaterial(item.materialId);
    const available = material.stock[from.code] ?? 0;
    if (item.qty > available) {
      throw new ApiError('INSUFFICIENT_STOCK', `${from.name} only has ${available} ${material.unit} of ${material.name} left.`, 422);
    }
  }
  for (const item of transfer.items) {
    const material = findMaterial(item.materialId);
    material.stock[from.code] = round1((material.stock[from.code] ?? 0) - item.qty);
    material.stock[to.code] = round1((material.stock[to.code] ?? 0) + item.qty);
  }
  transfer.status = 'Received';
  transfer.receivedBy = to.manager;
  transfer.receivedAt = mockNow();
  updateTransferMovement(transferId, 'Received', to.manager);
  return clone(transfer);
}

async function updateInventorySettings(input: { minLevels: Record<string, number>; inventory: SettingsState['inventory'] }): Promise<{ materials: Material[]; settings: OwnerSettings }> {
  await delay(280);
  for (const [materialId, minLevel] of Object.entries(input.minLevels)) {
    const material = db.materials.find((item) => item.id === materialId);
    if (!material) continue;
    if (!(minLevel >= 0)) throw new ApiError('VALIDATION', `Minimum level for ${material.name} must be 0 or more.`, 422);
    material.minLevel = round1(minLevel);
  }
  db.settings.inventory = { ...db.settings.inventory, ...input.inventory };
  return clone({ materials: db.materials, settings: db.settings });
}

/* ------------------------------------------------------------------ */
/* Branch ledger: stock receipts & employee salaries                   */
/* ------------------------------------------------------------------ */

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function listBranchStockRecords(): Promise<BranchStockRecord[]> {
  await delay(80);
  return clone(db.stockRecords);
}

async function recordBranchStock(input: BranchStockRecordInput): Promise<BranchStockRecord> {
  await delay(260);
  const branch = findBranch(input.branchCode);
  const materialName = input.materialName.trim();
  if (materialName.length < 2) throw new ApiError('VALIDATION', 'Nama bahan minimal 2 karakter.', 422);
  const qty = Math.round(input.qty * 100) / 100;
  if (!(qty > 0)) throw new ApiError('VALIDATION', 'Jumlah harus lebih dari nol.', 422);
  const price = roundMoney(input.price);
  if (!(price > 0)) throw new ApiError('VALIDATION', 'Harga satuan harus lebih dari nol.', 422);
  if (!isValidDateInput(input.date)) throw new ApiError('VALIDATION', 'Tanggal tidak valid.', 422);
  const unit = input.unit.trim() || 'kg';
  const record: BranchStockRecord = {
    id: `STK-${String(db.nextStockSeq).padStart(4, '0')}`,
    branchCode: branch.code,
    materialName,
    qty,
    unit,
    price,
    date: input.date,
    note: input.note.trim(),
    recordedBy: OWNER_NAME,
    createdAt: mockNow(),
  };
  db.nextStockSeq += 1;
  db.stockRecords.unshift(record);
  return clone(record);
}

async function listSalaryRecords(): Promise<SalaryRecord[]> {
  await delay(80);
  return clone(db.salaryRecords);
}

async function recordSalary(input: SalaryRecordInput): Promise<SalaryRecord> {
  await delay(260);
  const branch = findBranch(input.branchCode);
  const employeeName = input.employeeName.trim();
  if (employeeName.length < 2) throw new ApiError('VALIDATION', 'Nama karyawan minimal 2 karakter.', 422);
  const amount = roundMoney(input.amount);
  if (!(amount > 0)) throw new ApiError('VALIDATION', 'Gaji harus lebih dari nol.', 422);
  if (!isValidDateInput(input.date)) throw new ApiError('VALIDATION', 'Tanggal tidak valid.', 422);
  const record: SalaryRecord = {
    id: `SAL-${String(db.nextSalarySeq).padStart(4, '0')}`,
    branchCode: branch.code,
    employeeName,
    amount,
    date: input.date,
    note: input.note.trim(),
    recordedBy: OWNER_NAME,
    createdAt: mockNow(),
  };
  db.nextSalarySeq += 1;
  db.salaryRecords.unshift(record);
  return clone(record);
}

/* ------------------------------------------------------------------ */
/* Employees & payroll                                                 */
/* ------------------------------------------------------------------ */

async function addEmployee(input: EmployeeInput): Promise<Employee> {
  await delay();
  const branch = findBranch(input.branchCode);
  if (!input.name.trim()) throw new ApiError('VALIDATION', 'Employee name is required.', 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new ApiError('VALIDATION', 'Enter a valid email address.', 422);
  if (db.employees.some((item) => item.email.toLowerCase() === input.email.toLowerCase())) {
    throw new ApiError('CONFLICT', 'An employee with that email already exists.', 409);
  }
  const maxSeq = db.employees
    .filter((item) => item.branchCode === branch.code)
    .reduce((max, item) => Math.max(max, Number(item.id.split('-')[1] ?? 0)), 0);
  const now = mockNow();
  const employee: Employee = {
    id: `${branch.code}-${String(maxSeq + 1).padStart(3, '0')}`,
    name: input.name.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    branchCode: branch.code,
    role: input.role,
    shift: input.shift,
    joined: TODAY,
    todayStatus: 'Present',
    clockIn: formatTime(now),
  };
  db.employees.push(employee);
  branch.staffCount += 1;
  db.payroll.employees += 1;
  return clone(employee);
}

async function getPayroll(): Promise<PayrollState> {
  await delay(100);
  return clone(db.payroll);
}

async function runPayroll(): Promise<PayrollState> {
  await delay(520);
  if (db.payroll.status === 'Approved') throw new ApiError('ALREADY_APPROVED', 'Payroll for December 2026 has already been approved.', 409);
  db.payroll.status = 'Approved';
  db.payroll.processedAt = mockNow();
  return clone(db.payroll);
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

async function getSettings(): Promise<OwnerSettings> {
  await delay(100);
  return clone({ ...db.settings, businessName: businessName() });
}

async function updateSettings(patch: Partial<OwnerSettings>): Promise<OwnerSettings> {
  await delay(300);
  if (patch.businessName) saveBusinessName(patch.businessName);
  db.settings = {
    ...db.settings,
    businessName: businessName(),
    ...patch,
    roles: patch.roles ?? db.settings.roles,
    whatsapp: { ...db.settings.whatsapp, ...(patch.whatsapp ?? {}) },
    inventory: { ...db.settings.inventory, ...(patch.inventory ?? {}) },
  };
  return clone(db.settings);
}

async function updateRolePermissions(roleKey: RolePermission['key'], permissions: Record<string, boolean>): Promise<RolePermission[]> {
  await delay(300);
  const role = db.settings.roles.find((item) => item.key === roleKey);
  if (!role) throw new ApiError('ROLE_NOT_FOUND', 'Role was not found.', 404);
  if (role.locked) throw new ApiError('ROLE_LOCKED', 'The Owner role always keeps full access and cannot be limited.', 422);
  role.permissions = { ...role.permissions, ...permissions };
  return clone(db.settings.roles);
}

/* ------------------------------------------------------------------ */
/* Exported repository                                                 */
/* ------------------------------------------------------------------ */

export const mockRepository = {
  login,
  changePin,
  listBranches,
  listCustomers,
  listServices,
  listCategories,
  listEmployees,
  listOrders,
  listMovements,
  listTransfers,
  listMaterials,
  listBranchStockRecords,
  recordBranchStock,
  listSalaryRecords,
  recordSalary,
  getPosDashboard,
  updateOrderStage,
  createCustomer,
  checkout,
  payOrder,
  getOrder,
  getReceipt,
  getShift,
  closeShift,
  openShift,
  reopenShift,
  getDashboard,
  addBranch,
  updateBranchPin,
  advanceOrderStage,
  getFinance,
  recordExpense,
  getReports,
  addService,
  updateService,
  updatePricing,
  addCategory,
  getInventoryOverview,
  getBranchStock,
  recordStockIn,
  recordStockOut,
  adjustStock,
  createTransfer,
  approveTransfer,
  rejectTransfer,
  receiveTransfer,
  updateInventorySettings,
  addEmployee,
  getPayroll,
  runPayroll,
  getSettings,
  updateSettings,
  updateRolePermissions,
};

export type MockRepository = typeof mockRepository;

/** Demo helpers for the login screen so reviewers can find the seeded accounts. */
export const DEMO_ACCOUNTS = {
  employee: { role: 'employee' as const, staffId: 'KMG', name: CASHIER_NAME, pinHint: '2401', label: 'KMG' },
  owner: { role: 'owner' as const, staffId: OWNER_ID, name: OWNER_NAME, pinHint: '1812', label: 'OWN-001' },
};
