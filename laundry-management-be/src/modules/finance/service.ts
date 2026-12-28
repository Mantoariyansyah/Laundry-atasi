import { ApiError } from '../../lib/api-error.js';
import { addDaysKey, isIsoDate, jakartaDateKey, startOfJakartaDay, endExclusiveOfJakartaDay, toDateColumn } from '../../lib/dates.js';
import { paymentMethodFromDb, tierFromDb } from '../../lib/enums.js';
import { round1, roundTo, safePercent } from '../../lib/numbers.js';
import type { Tx } from '../../lib/prisma.js';
import { serializeOrder } from '../../lib/serializers.js';
import type {
  DashboardSummary,
  FinanceBranchRow,
  FinanceData,
  MonthlyFinanceRow,
  PaymentMixRow,
  ReportsData,
  ServiceMixRow,
} from '../../types/api.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface NormalizedRange {
  from: string;
  to: string;
}

/** Validates and normalizes the inclusive Owner date range (defaults to the current Jakarta month to today). */
export function normalizeOwnerRange(from?: string, to?: string): NormalizedRange {
  const today = jakartaDateKey();
  const fallbackFrom = `${today.slice(0, 7)}-01`;
  const start = from && from.length > 0 ? from : fallbackFrom;
  const end = to && to.length > 0 ? to : today;
  if (!isIsoDate(start) || !isIsoDate(end)) throw ApiError.validation('Format tanggal harus yyyy-mm-dd.');
  if (start > end) throw ApiError.validation('Tanggal mulai tidak boleh setelah tanggal akhir.');
  return { from: start, to: end };
}

export async function assertScope(tx: Tx, tenantId: string, scope: string): Promise<string> {
  const code = (scope || 'ALL').trim().toUpperCase();
  if (code === 'ALL') return 'ALL';
  const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId, branchCode: code } } });
  if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${code} tidak ditemukan.`);
  return code;
}

function previousRange(from: string, to: string): NormalizedRange {
  const startMs = new Date(`${from}T00:00:00Z`).getTime();
  const endMs = new Date(`${to}T00:00:00Z`).getTime();
  const days = Math.round((endMs - startMs) / 86_400_000) + 1;
  const prevTo = addDaysKey(from, -1);
  const prevFrom = addDaysKey(prevTo, -(days - 1));
  return { from: prevFrom, to: prevTo };
}

interface RangeData {
  orders: Awaited<ReturnType<Tx['order']['findMany']>>;
  expenses: Awaited<ReturnType<Tx['expense']['findMany']>>;
  salaries: Awaited<ReturnType<Tx['salaryRecord']['findMany']>>;
  stockRecords: Awaited<ReturnType<Tx['branchStockRecord']['findMany']>>;
}

async function loadRangeData(tx: Tx, tenantId: string, scope: string, from: string, to: string): Promise<RangeData> {
  const branchFilter = scope === 'ALL' ? {} : { branchCode: scope };
  const dateFrom = toDateColumn(from);
  const dateTo = toDateColumn(to);
  const orders = await tx.order.findMany({ where: { tenantId, ...branchFilter, createdAt: { gte: startOfJakartaDay(from), lt: endExclusiveOfJakartaDay(to) } }, orderBy: { createdAt: 'desc' } });
  const expenses = await tx.expense.findMany({ where: { tenantId, ...branchFilter, expenseDate: { gte: dateFrom, lte: dateTo } } });
  const salaries = await tx.salaryRecord.findMany({ where: { tenantId, ...branchFilter, payDate: { gte: dateFrom, lte: dateTo } } });
  const stockRecords = await tx.branchStockRecord.findMany({ where: { tenantId, ...branchFilter, recordDate: { gte: dateFrom, lte: dateTo } } });
  return { orders, expenses, salaries, stockRecords };
}

function stockValue(rows: { qty: unknown; price: number }[]): number {
  return rows.reduce((sum, row) => sum + Math.round(Number(row.qty) * row.price), 0);
}

function sumWhere<T>(items: T[], predicate: (item: T) => boolean, value: (item: T) => number): number {
  return items.reduce((sum, item) => (predicate(item) ? sum + value(item) : sum), 0);
}

export async function computeFinanceData(tx: Tx, tenantId: string, scopeInput: string, from: string, to: string): Promise<FinanceData> {
  const scope = await assertScope(tx, tenantId, scopeInput);
  const branches = await tx.branch.findMany({ where: scope === 'ALL' ? { tenantId } : { tenantId, branchCode: scope }, orderBy: { branchCode: 'asc' } });
  const current = await loadRangeData(tx, tenantId, scope, from, to);
  const prevRange = previousRange(from, to);
  const previous = await loadRangeData(tx, tenantId, scope, prevRange.from, prevRange.to);

  const isPaid = (status: string) => status === 'Paid';
  const paidRevenue = sumWhere(current.orders, (o) => isPaid(o.paymentStatus), (o) => o.total);
  const prevPaidRevenue = sumWhere(previous.orders, (o) => isPaid(o.paymentStatus), (o) => o.total);

  const payrollTotal = current.salaries.reduce((sum, row) => sum + row.amount, 0);
  const branchExpenses = current.expenses.filter((row) => row.branchCode !== null).reduce((sum, row) => sum + row.amount, 0);
  const centerExpenses = current.expenses.filter((row) => row.branchCode === null).reduce((sum, row) => sum + row.amount, 0);
  const stockTotal = stockValue(current.stockRecords);
  const operatingTotal = branchExpenses + stockTotal + (scope === 'ALL' ? centerExpenses : 0);
  const totalExpenses = payrollTotal + operatingTotal;
  const netProfit = paidRevenue - totalExpenses;

  const branchRows: FinanceBranchRow[] = branches.map((branch) => {
    const branchOrders = current.orders.filter((o) => o.branchCode === branch.branchCode);
    const revenue = sumWhere(branchOrders, (o) => isPaid(o.paymentStatus), (o) => o.total);
    const payroll = current.salaries.filter((s) => s.branchCode === branch.branchCode).reduce((sum, s) => sum + s.amount, 0);
    const operating =
      current.expenses.filter((x) => x.branchCode === branch.branchCode).reduce((sum, x) => sum + x.amount, 0) +
      stockValue(current.stockRecords.filter((r) => r.branchCode === branch.branchCode));
    const expenses = payroll + operating;
    const net = revenue - expenses;
    return {
      code: branch.branchCode,
      name: branch.name,
      orders: branchOrders.length,
      revenueJt: round1(revenue / 1_000_000),
      payrollJt: round1(payroll / 1_000_000),
      operatingJt: round1(operating / 1_000_000),
      totalExpensesJt: round1(expenses / 1_000_000),
      netProfitJt: round1(net / 1_000_000),
      marginPct: revenue > 0 ? round1((net / revenue) * 100) : 0,
    };
  });

  // Operating cost breakdown from recorded expenses + stock purchases
  const costMap = new Map<string, number>();
  for (const expense of current.expenses) costMap.set(expense.category, (costMap.get(expense.category) ?? 0) + expense.amount);
  if (stockTotal > 0) costMap.set('Pembelian stok', (costMap.get('Pembelian stok') ?? 0) + stockTotal);
  const operatingCosts = Array.from(costMap.entries())
    .filter(([, amount]) => amount > 0)
    .map(([label, amount]) => ({ label, amountJt: round1(amount / 1_000_000) }))
    .sort((a, b) => b.amountJt - a.amountJt);

  // Monthly summary for January–December of the `to` year
  const year = Number(to.slice(0, 4));
  const yearFrom = `${year}-01-01`;
  const yearTo = `${year}-12-31`;
  const yearData = await loadRangeData(tx, tenantId, scope, yearFrom, yearTo);
  const monthly: MonthlyFinanceRow[] = MONTHS.map((label, index) => {
    const key = `${year}-${String(index + 1).padStart(2, '0')}`;
    const inMonth = (date: Date) => jakartaDateKey(date).slice(0, 7) === key;
    const revenue = sumWhere(yearData.orders, (o) => inMonth(o.createdAt) && isPaid(o.paymentStatus), (o) => o.total);
    const expenses =
      yearData.salaries.filter((s) => jakartaDateKey(s.payDate).slice(0, 7) === key).reduce((sum, s) => sum + s.amount, 0) +
      yearData.expenses.filter((x) => jakartaDateKey(x.expenseDate).slice(0, 7) === key).reduce((sum, x) => sum + x.amount, 0) +
      stockValue(yearData.stockRecords.filter((r) => jakartaDateKey(r.recordDate).slice(0, 7) === key));
    const net = revenue - expenses;
    return {
      key,
      month: `${label} ${year}`,
      revenueJt: round1(revenue / 1_000_000),
      expensesJt: round1(expenses / 1_000_000),
      netProfitJt: round1(net / 1_000_000),
      marginPct: revenue > 0 ? round1((net / revenue) * 100) : 0,
    };
  });

  return {
    from,
    to,
    branchRows,
    monthly,
    operatingCosts,
    orders: current.orders.length,
    revenueJt: round1(paidRevenue / 1_000_000),
    payrollJt: round1(payrollTotal / 1_000_000),
    operatingJt: round1(operatingTotal / 1_000_000),
    totalExpensesJt: round1(totalExpenses / 1_000_000),
    netProfitJt: round1(netProfit / 1_000_000),
    marginPct: paidRevenue > 0 ? round1((netProfit / paidRevenue) * 100) : 0,
    revenueGrowthPct: prevPaidRevenue > 0 ? round1(((paidRevenue - prevPaidRevenue) / prevPaidRevenue) * 100) : 0,
    ordersGrowthPct: previous.orders.length > 0 ? round1(((current.orders.length - previous.orders.length) / previous.orders.length) * 100) : 0,
  };
}

async function buildOrderMix(tx: Tx, tenantId: string, scope: string, orders: { id: string; total: number; paymentMethod: Parameters<typeof paymentMethodFromDb>[0]; paymentStatus: string }[]): Promise<{ serviceMix: ServiceMixRow[]; paymentMix: PaymentMixRow[] }> {
  const paid = orders.filter((order) => order.paymentStatus === 'Paid');
  const paidTotal = paid.reduce((sum, order) => sum + order.total, 0);
  const orderIds = orders.map((order) => order.id);
  const items = orderIds.length > 0 ? await tx.orderItem.findMany({ where: { tenantId, orderId: { in: orderIds } } }) : [];
  const revenueByService = new Map<string, number>();
  for (const item of items) revenueByService.set(item.name, (revenueByService.get(item.name) ?? 0) + item.total);
  const serviceTotal = Array.from(revenueByService.values()).reduce((sum, value) => sum + value, 0);
  const serviceMix: ServiceMixRow[] = Array.from(revenueByService.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value]) => ({ label, sharePct: serviceTotal > 0 ? Math.round((value / serviceTotal) * 100) : 0 }));

  const amountByMethod = new Map<string, number>();
  for (const order of paid) {
    const method = paymentMethodFromDb(order.paymentMethod);
    amountByMethod.set(method, (amountByMethod.get(method) ?? 0) + order.total);
  }
  const paymentMix: PaymentMixRow[] = ['Cash', 'QRIS', 'Debit / Transfer', 'Customer wallet']
    .map((label) => {
      const amount = amountByMethod.get(label) ?? 0;
      return { label, amountJt: round1(amount / 1_000_000), sharePct: paidTotal > 0 ? Math.round((amount / paidTotal) * 100) : 0 };
    })
    .filter((row) => row.amountJt > 0 || row.label === 'Cash' || row.label === 'QRIS');
  void scope;
  return { serviceMix, paymentMix };
}

export async function computeDashboardSummary(tx: Tx, tenantId: string, scopeInput: string, from: string, to: string): Promise<DashboardSummary> {
  const scope = await assertScope(tx, tenantId, scopeInput);
  const finance = await computeFinanceData(tx, tenantId, scope, from, to);
  const branches = await tx.branch.findMany({ where: scope === 'ALL' ? { tenantId } : { tenantId, branchCode: scope }, orderBy: { branchCode: 'asc' } });
  const rangeData = await loadRangeData(tx, tenantId, scope, from, to);
  const today = jakartaDateKey();
  const includesToday = from <= today && to >= today;
  const branchFilter = scope === 'ALL' ? {} : { branchCode: scope };

  const liveOrders = includesToday
    ? await tx.order.findMany({ where: { tenantId, ...branchFilter, paymentStatus: 'Paid', stage: { not: 'Completed' } }, select: { stage: true } })
    : [];
  const activeOrders = liveOrders.length;
  const inProduction = liveOrders.filter((o) => o.stage !== 'Ready_for_pickup').length;
  const completedInRange = rangeData.orders.filter((o) => o.stage === 'Completed').length;

  const dateFrom = toDateColumn(from);
  const dateTo = toDateColumn(to);
  const newCustomers = await tx.customer.count({ where: { tenantId, ...branchFilter, joined: { gte: startOfJakartaDay(from), lt: endExclusiveOfJakartaDay(to) } } });
  const totalCustomers = await tx.customer.count({ where: { tenantId, ...branchFilter } });
  void dateFrom;
  void dateTo;

  const { serviceMix, paymentMix } = await buildOrderMix(tx, tenantId, scope, rangeData.orders);
  const recentOrders = rangeData.orders.slice(0, 5);
  const recentItems = recentOrders.length > 0 ? await tx.orderItem.findMany({ where: { tenantId, orderId: { in: recentOrders.map((order) => order.id) } } }) : [];
  const revenueTrend = finance.monthly.map((row) => ({
    key: row.key,
    month: row.month.slice(0, 3),
    value: row.revenueJt,
    highlighted: row.key >= from.slice(0, 7) && row.key <= to.slice(0, 7),
  }));

  return {
    scope,
    scopeLabel: scope === 'ALL' ? 'All 8 branches' : (branches[0]?.name ?? scope),
    from,
    to,
    branchCount: branches.length,
    totalRevenueJt: finance.revenueJt,
    totalOrders: finance.orders,
    activeOrders,
    inProduction,
    completedOrders: completedInRange,
    completionRatePct: finance.orders > 0 ? round1((completedInRange / finance.orders) * 100) : 100,
    totalCustomers,
    newCustomers,
    operatingExpensesJt: finance.totalExpensesJt,
    payrollJt: finance.payrollJt,
    netProfitJt: finance.netProfitJt,
    marginPct: finance.marginPct,
    revenueGrowthPct: finance.revenueGrowthPct,
    ordersGrowthPct: finance.ordersGrowthPct,
    revenueTrend,
    branchPerformance: finance.branchRows.map((row) => ({ code: row.code, name: row.name.replace('Atasi ', ''), revenueJt: row.revenueJt })),
    serviceMix,
    paymentMix,
    recentOrders: recentOrders.map((order) => serializeOrder(order, recentItems.filter((item) => item.orderId === order.id))),
  };
}

export async function computeReports(tx: Tx, tenantId: string, scopeInput: string, from: string, to: string): Promise<ReportsData> {
  const scope = await assertScope(tx, tenantId, scopeInput);
  const finance = await computeFinanceData(tx, tenantId, scope, from, to);
  const rangeData = await loadRangeData(tx, tenantId, scope, from, to);
  const { serviceMix, paymentMix } = await buildOrderMix(tx, tenantId, scope, rangeData.orders);
  const revenue = finance.revenueJt * 1_000_000;
  const branchRows = finance.branchRows
    .map((row) => ({
      code: row.code,
      name: row.name,
      orders: row.orders,
      revenueJt: row.revenueJt,
      avgOrder: row.orders > 0 ? roundTo((row.revenueJt * 1_000_000) / row.orders, 100) : 0,
      sharePct: safePercent(row.revenueJt, finance.revenueJt),
    }))
    .sort((a, b) => b.revenueJt - a.revenueJt);

  const branches = await tx.branch.findMany({ where: scope === 'ALL' ? { tenantId } : { tenantId, branchCode: scope } });
  const branchName = new Map(branches.map((branch) => [branch.branchCode, branch.name.replace('Atasi ', '')]));
  const topCustomers = await tx.customer.findMany({ where: { tenantId, ...(scope === 'ALL' ? {} : { branchCode: scope }) }, orderBy: { visits: 'desc' }, take: 3 });
  const loyalMembers = topCustomers.map((customer, index) => ({
    rank: index + 1,
    name: customer.name,
    branch: branchName.get(customer.branchCode) ?? customer.branchCode,
    tier: tierFromDb(customer.tier),
    visits: customer.visits,
  }));

  const totalOrders = finance.orders;
  const avgOrder = totalOrders > 0 ? roundTo(revenue / totalOrders, 100) : 0;
  const top = branchRows[0];
  const highlights = [
    top ? `${top.name} contributes ${safePercent(top.revenueJt, finance.revenueJt)}% of network revenue with ${top.orders} orders in this period.` : 'No branch revenue in this period.',
    paymentMix[0] ? `${paymentMix[0].label} leads payments with ${paymentMix[0].sharePct}% of collected revenue.` : 'No paid orders in this period.',
    serviceMix[0] ? `${serviceMix[0].label} is the top service at ${serviceMix[0].sharePct}% of service revenue.` : 'No service revenue in this period.',
  ];

  return {
    branchRows,
    serviceMix,
    paymentMix,
    highlights,
    loyalMembers,
    revenueJt: finance.revenueJt,
    orders: totalOrders,
    avgOrder,
    netMarginPct: finance.marginPct,
    netProfitJt: finance.netProfitJt,
    revenueGrowthPct: finance.revenueGrowthPct,
    ordersGrowthPct: finance.ordersGrowthPct,
  };
}
