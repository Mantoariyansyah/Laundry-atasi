export type Role = 'owner' | 'employee';

export type PaymentMethod = 'Cash' | 'QRIS' | 'Debit / Transfer' | 'Customer wallet';

export type PaymentStatus = 'Paid' | 'Unpaid';

export type ProductionStage =
  | 'Received'
  | 'Sorting'
  | 'Washing'
  | 'Drying'
  | 'Ironing'
  | 'Packing'
  | 'Ready for pickup'
  | 'Completed';

export type MembershipTier = 'Gold member' | 'Silver member' | 'Member' | 'Basic member' | 'Non-member';

/** Service categories are data-driven so the owner can add new ones in Settings. */
export type ServiceCategory = string;

export type ServiceUnit = 'kg' | 'pcs' | 'm²' | 'pair';

export type MaterialUnit = 'kg' | 'L' | 'roll' | 'pcs';

export type TransferStatus = 'Pending' | 'Approved' | 'Received' | 'Rejected';

export type StockMovementType = 'Stock in' | 'Stock out' | 'Transfer';

export interface SessionUser {
  id: string;
  name: string;
  role: Role;
  staffId: string;
  title: string;
  branchCode: string;
  email: string;
  phone: string;
  joined: string;
  initials: string;
}

export interface Branch {
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  openHours: string;
  manager: string;
  /** 4-digit PIN cashiers enter together with this branch code to sign in to the POS. The API never returns it; treat as empty/unknown when connected to the backend. */
  pin: string;
  /** Name of the owner who last set/reset the branch cashier PIN (status shown in Settings → Branches). */
  pinUpdatedByName?: string | null;
  /** ISO timestamp of the last PIN change (status shown in Settings → Branches). */
  pinUpdatedAt?: string | null;
  staffCount: number;
  orders: number;
  revenueJt: number;
  customers: number;
  activeOrders: number;
  completedOrders: number;
  expensesJt: number;
  payrollJt: number;
  operatingJt: number;
  openedAt: string;
  status: 'Open';
}

/** Public branch option shown in the POS login branch picker (no PIN or financial data). */
export interface BranchOption {
  code: string;
  name: string;
  city: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  branchCode: string;
  memberId: string;
  tier: MembershipTier;
  walletBalance: number;
  points: number;
  visits: number;
  lastVisit: string | null;
  joined: string;
  favoriteService: string;
  tierSince: string;
  totalSpent: number;
  address?: string;
  note: string;
}

export interface RecipeLine {
  materialId: string;
  qtyPerKg: number;
  unit: MaterialUnit;
}

export interface LaundryService {
  id: string;
  code: string;
  name: string;
  category: ServiceCategory;
  price: number;
  unit: ServiceUnit;
  minQty: number;
  turnaround: string;
  turnaroundDays: number;
  active: boolean;
  description: string;
  recipe: RecipeLine[];
  branchOverrides: Record<string, number>;
}

export interface OrderItem {
  serviceId: string;
  name: string;
  category: ServiceCategory;
  qty: number;
  unit: ServiceUnit;
  unitPrice: number;
  total: number;
  turnaround: string;
}

export interface Order {
  id: string;
  customerId: string | null;
  customerName: string;
  customerTier: MembershipTier;
  customerPhone: string;
  address?: string;
  branchCode: string;
  createdAt: string;
  createdBy: string;
  items: OrderItem[];
  note: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  stage: ProductionStage;
  /** Timestamp when the order reached the Completed stage (used by POS completed-customer reports). */
  completedAt?: string | null;
  readyAt: string;
  paidAt: string | null;
  cashReceived: number | null;
  change: number | null;
  cashier: string;
  terminal: string;
  shiftId: string;
  cashback: number;
}

export interface Material {
  id: string;
  name: string;
  unit: MaterialUnit;
  minLevel: number;
  costPerUnit: number;
  usagePerWeek: number;
  stock: Record<string, number>;
}

export interface StockMovement {
  id: string;
  date: string;
  type: StockMovementType;
  branchCode: string;
  toBranchCode?: string;
  materialId: string;
  qty: number;
  reference: string;
  recordedBy: string;
  note?: string;
}

export interface TransferItem {
  materialId: string;
  qty: number;
}

export interface Transfer {
  id: string;
  fromCode: string;
  toCode: string;
  items: TransferItem[];
  requestedBy: string;
  requestedAt: string;
  status: TransferStatus;
  lastUpdateLabel?: string;
  approvedBy?: string;
  approvedAt?: string;
  receivedBy?: string;
  receivedAt?: string;
  note?: string;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  branchCode: string;
  role: string;
  shift: string;
  joined: string;
  todayStatus: 'Present' | 'Late' | 'On leave';
  clockIn: string | null;
}

export interface ServiceSummaryRow {
  serviceName: string;
  category: string;
  tickets: number;
  revenueJt: number;
}

export interface SettingsState {
  dailySummary: boolean;
  lowStockAlert: boolean;
  newTransferRequest: boolean;
  payrollReminder: boolean;
  whatsapp: {
    orderReceived: boolean;
    orderReady: boolean;
    paymentReceipt: boolean;
    pickupReminder: boolean;
  };
  inventory: {
    lowStockOwner: boolean;
    lowStockManager: boolean;
    transferApproval: boolean;
    blockNegativeStock: boolean;
  };
  roles: RolePermission[];
}

export interface RolePermission {
  key: 'owner' | 'branch_manager' | 'senior_cashier' | 'cashier';
  label: string;
  description: string;
  members: number;
  locked?: boolean;
  permissions: Record<string, boolean>;
}

export interface RecordedExpense {
  id: string;
  label: string;
  category: string;
  amount: number;
  branchCode: string | null;
  date: string;
  note: string;
  recordedBy: string;
}

export interface ExpenseInput {
  label: string;
  category: string;
  amount: number;
  branchCode: string | null;
  date: string;
  note: string;
}

export interface EmployeeInput {
  name: string;
  email: string;
  phone: string;
  branchCode: string;
  role: string;
  shift: string;
}

export interface BranchInput {
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  manager: string;
  openHours: string;
  pin: string;
}

export interface PayrollResult {
  status: 'Approved';
  processedAt: string;
  totalJt: number;
  employees: number;
}

export interface PermissionDefinition {
  key: string;
  group: string;
  label: string;
  hint: string;
}

export interface OwnerSettings {
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  address: string;
  timezone: string;
  currency: string;
  dailySummary: boolean;
  lowStockAlert: boolean;
  newTransferRequest: boolean;
  payrollReminder: boolean;
  whatsapp: {
    orderReceived: boolean;
    orderReady: boolean;
    paymentReceipt: boolean;
    pickupReminder: boolean;
  };
  inventory: {
    lowStockOwner: boolean;
    lowStockManager: boolean;
    transferApproval: boolean;
    blockNegativeStock: boolean;
  };
  roles: RolePermission[];
}

export interface PermissionRow {
  key: string;
  group: string;
  label: string;
}

export interface ServiceMixRow {
  label: string;
  sharePct: number;
}

export interface PaymentMixRow {
  label: string;
  amountJt: number;
  sharePct: number;
}

export interface DashboardSummary {
  scope: string;
  scopeLabel: string;
  /** Inclusive start date of the selected range as yyyy-mm-dd. */
  from: string;
  /** Inclusive end date of the selected range as yyyy-mm-dd. */
  to: string;
  branchCount: number;
  totalRevenueJt: number;
  totalOrders: number;
  activeOrders: number;
  inProduction: number;
  completedOrders: number;
  completionRatePct: number;
  totalCustomers: number;
  newCustomers: number;
  operatingExpensesJt: number;
  payrollJt: number;
  netProfitJt: number;
  marginPct: number;
  revenueGrowthPct: number;
  ordersGrowthPct: number;
  revenueTrend: { key: string; month: string; value: number; highlighted: boolean }[];
  branchPerformance: { code: string; name: string; revenueJt: number }[];
  serviceMix: ServiceMixRow[];
  paymentMix: PaymentMixRow[];
  recentOrders: Order[];
}

export interface PosAccountStats {
  transactionsThisMonth: number;
  monthGrowthPct: number;
  attendanceRatePct: number;
  lateCount: number;
  absentCount: number;
  actionsToday: number;
}

export interface MonthlyRevenuePoint {
  /** Month key in yyyy-mm. */
  key: string;
  /** Short English month name, e.g. Jan. */
  month: string;
  /** Collected revenue in rupiah. */
  value: number;
  highlighted: boolean;
}

export interface PosDashboardSummary {
  /** Selected date in yyyy-mm-dd (Asia/Jakarta). */
  date: string;
  /** Tickets received (created) on the selected date. */
  receivedToday: number;
  /** Tickets paid on the selected date. */
  paidToday: number;
  /** Tickets that reached the Completed stage on the selected date. */
  completedToday: number;
  /** Total revenue collected on the selected date across all payment methods. */
  collectedToday: number;
  cashCollected: number;
  qrisCollected: number;
  otherCollected: number;
  avgTicket: number;
  yesterdayAvgTicket: number;
  recentOrders: Order[];
  topServices: { name: string; tickets: number; max: number }[];
  /** Branch revenue per month for the calendar year (rupiah), highlighted for the selected date's month. */
  monthlyRevenue: MonthlyRevenuePoint[];
  shiftEndsAt: string;
  account: PosAccountStats;
}

export interface LowStockItem {
  branchCode: string;
  branchName: string;
  materialId: string;
  materialName: string;
  stock: number;
  minLevel: number;
  unit: MaterialUnit;
}

export interface InventoryOverview {
  totalValue: number;
  materialsCount: number;
  lowStockCount: number;
  lowBranchesCount: number;
  totalBranches: number;
  healthyBranchesCount: number;
  pendingTransfers: number;
  approvedTransfers: number;
  branchRows: { code: string; name: string; city: string; value: number; lowCount: number; healthy: boolean }[];
  lowStockItems: LowStockItem[];
  pendingList: Transfer[];
}

export interface BranchStockRow {
  material: Material;
  stock: number;
  low: boolean;
  coverageWeeks: number;
  usagePerWeek: number;
  value: number;
}

export interface BranchStockView {
  branch: Branch;
  rows: BranchStockRow[];
  totalValue: number;
  lowCount: number;
  healthyCount: number;
  recentMovements: StockMovement[];
}

export interface AdjustStockInput {
  branchCode: string;
  materialId: string;
  delta: number;
  note: string;
}

export interface CustomerInput {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  branchCode: string;
  tier: MembershipTier;
}

export interface ServiceInput {
  name: string;
  category: ServiceCategory;
  price: number;
  unit: ServiceUnit;
  minQty: number;
  turnaround: string;
  turnaroundDays: number;
  description: string;
  active: boolean;
  recipe: RecipeLine[];
}

export interface StockInInput {
  branchCode: string;
  materialId: string;
  qty: number;
  date: string;
  supplier: string;
  invoice: string;
  note: string;
}

export interface StockOutInput {
  branchCode: string;
  materialId: string;
  qty: number;
  date: string;
  reason: string;
  reference: string;
  note: string;
}

export interface TransferInput {
  fromCode: string;
  toCode: string;
  materialId: string;
  qty: number;
  note: string;
}

/* ------------------------------------------------------------------ */
/* Branch ledger (owner records per-branch stock receipts & salaries)  */
/* ------------------------------------------------------------------ */

/** A stock receipt typed by the owner for one branch, e.g. "Detergen Powder · 30 kg". */
export interface BranchStockRecord {
  id: string;
  branchCode: string;
  /** Free-text material name typed by the owner. */
  materialName: string;
  qty: number;
  unit: string;
  /** Purchase price in rupiah for one unit (per kg, L, pcs, roll, pack). */
  price: number;
  /** yyyy-mm-dd */
  date: string;
  note: string;
  recordedBy: string;
  createdAt: string;
}

export interface BranchStockRecordInput {
  branchCode: string;
  materialName: string;
  qty: number;
  unit: string;
  /** Purchase price in rupiah for one unit. */
  price: number;
  date: string;
  note: string;
}

/** A salary payment typed by the owner for one employee of a branch. */
export interface SalaryRecord {
  id: string;
  branchCode: string;
  /** Free-text employee name typed by the owner. */
  employeeName: string;
  amount: number;
  /** yyyy-mm-dd */
  date: string;
  note: string;
  recordedBy: string;
  createdAt: string;
}

export interface SalaryRecordInput {
  branchCode: string;
  employeeName: string;
  amount: number;
  date: string;
  note: string;
}

export interface CheckoutInput {
  orderId: string;
  customerId: string | null;
  customerName: string;
  customerTier: MembershipTier;
  customerPhone: string;
  address?: string;
  orderDate?: string;
  pickupDate?: string;
  branchCode: string;
  items: OrderItem[];
  note: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  cashReceived: number | null;
  cashier: string;
}

export interface ReceiptSnapshot {
  order: Order;
  branch: Branch;
  customer: Customer | null;
}

export interface PipelineCounts {
  Received: number;
  Sorting: number;
  Washing: number;
  Drying: number;
  Ironing: number;
  Packing: number;
  'Ready for pickup': number;
  Completed: number;
}

export interface FinanceBranchRow {
  code: string;
  name: string;
  orders: number;
  revenueJt: number;
  payrollJt: number;
  operatingJt: number;
  totalExpensesJt: number;
  netProfitJt: number;
  marginPct: number;
}

export interface MonthlyFinanceRow {
  /** yyyy-mm */
  key: string;
  month: string;
  revenueJt: number;
  expensesJt: number;
  netProfitJt: number;
  marginPct: number;
}

export interface FinanceData {
  /** Inclusive start date of the selected range as yyyy-mm-dd. */
  from: string;
  /** Inclusive end date of the selected range as yyyy-mm-dd. */
  to: string;
  branchRows: FinanceBranchRow[];
  monthly: MonthlyFinanceRow[];
  operatingCosts: { label: string; amountJt: number }[];
  orders: number;
  revenueJt: number;
  payrollJt: number;
  operatingJt: number;
  totalExpensesJt: number;
  netProfitJt: number;
  marginPct: number;
  revenueGrowthPct: number;
  ordersGrowthPct: number;
}

export interface ReportsData {
  branchRows: {
    code: string;
    name: string;
    orders: number;
    revenueJt: number;
    avgOrder: number;
    sharePct: number;
  }[];
  serviceMix: ServiceMixRow[];
  paymentMix: PaymentMixRow[];
  highlights: string[];
  loyalMembers: { rank: number; name: string; branch: string; tier: MembershipTier; visits: number }[];
  revenueJt: number;
  orders: number;
  avgOrder: number;
  netMarginPct: number;
  netProfitJt: number;
  revenueGrowthPct: number;
  ordersGrowthPct: number;
}

export interface PayrollState {
  status: 'Scheduled' | 'Approved';
  scheduledFor: string;
  totalJt: number;
  baseJt: number;
  allowancesJt: number;
  overtimeJt: number;
  overtimeHours: number;
  employees: number;
  processedAt: string | null;
}

export interface PosShiftSummary {
  shiftId: string;
  status: 'Open' | 'Closed';
  countedCash: number | null;
  closedAt: string | null;
  cashMovements: { id: string; label: string; sublabel: string; amount: number; time: string }[];
  sales: { method: PaymentMethod; label: string; amount: number; tickets: number; sharePct: number; note: string }[];
  collected: number;
  paidTickets: number;
  awaitingTickets: number;
  expectedCash: number;
  openingFloat: number;
  dailyRevenue?: number;
  cashDrop: number;
  openedAt: string;
  endsAt: string;
  label: string;
  cashier: string;
  terminal: string;
  branchCode: string;
  dropTime: string;
  dropRef: string;
}

export interface LoginInput {
  role: Role;
  staffId: string;
  pin: string;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  status: number;
}
