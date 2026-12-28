import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, mockRepository } from '@/mocks/repository';
import { clearSession, setSession } from '@/lib/session';

it('requires opening cash for a cashier branch and records the closing count', async () => {
  const cashier = await mockRepository.login({ role: 'employee', staffId: 'DGO', pin: '3182' });
  setSession(cashier);
  try {
    expect(await mockRepository.getShift()).toMatchObject({ status: 'Closed', branchCode: 'DGO' });
    await expect(mockRepository.openShift(-1)).rejects.toMatchObject({ code: 'VALIDATION' });
    const opened = await mockRepository.openShift(75_000);
    expect(opened).toMatchObject({ status: 'Open', openingFloat: 75_000, expectedCash: 75_000, collected: 0 });
    expect(opened.dailyRevenue).toBe((await mockRepository.getPosDashboard()).collectedToday);
    await expect(mockRepository.openShift(50_000)).rejects.toMatchObject({ code: 'SHIFT_OPEN' });
    expect(await mockRepository.closeShift(74_000)).toMatchObject({
      shiftId: opened.shiftId, status: 'Closed', openingFloat: 75_000, countedCash: 74_000,
    });
    expect((await mockRepository.openShift(0)).shiftId).not.toBe(opened.shiftId);
    await mockRepository.closeShift(0);
  } finally {
    clearSession();
  }
});

describe('mock repository · auth', () => {
  it('signs in the seeded employee and owner demo accounts', async () => {
    const employee = await mockRepository.login({
      role: DEMO_ACCOUNTS.employee.role,
      staffId: DEMO_ACCOUNTS.employee.staffId,
      pin: DEMO_ACCOUNTS.employee.pinHint,
    });
    expect(employee).toMatchObject({ role: 'employee', name: 'Siti Aminah', branchCode: 'KMG', staffId: 'KMG-009' });

    const owner = await mockRepository.login({
      role: DEMO_ACCOUNTS.owner.role,
      staffId: DEMO_ACCOUNTS.owner.staffId,
      pin: DEMO_ACCOUNTS.owner.pinHint,
    });
    expect(owner).toMatchObject({ role: 'owner', name: 'Dewi Anggraini', branchCode: 'ALL' });
  });

  it('rejects a wrong PIN and an unknown staff ID with typed errors', async () => {
    await expect(
      mockRepository.login({ role: 'employee', staffId: 'KMG-009', pin: '0000' }),
    ).rejects.toMatchObject({ name: 'ApiError', code: 'INVALID_PIN', status: 401 });

    await expect(
      mockRepository.login({ role: 'owner', staffId: 'OWN-999', pin: '1812' }),
    ).rejects.toMatchObject({ name: 'ApiError', code: 'INVALID_CREDENTIALS', status: 401 });
  });

  it('signs cashiers in with their branch code and that branch’s own PIN', async () => {
    const dago = await mockRepository.login({ role: 'employee', staffId: 'dgo', pin: '3182' });
    expect(dago).toMatchObject({ role: 'employee', branchCode: 'DGO' });
    expect(dago.staffId).toMatch(/^DGO-\d{3}$/);

    // A staff ID from the branch works too, but another branch’s PIN does not.
    const kemang = await mockRepository.login({ role: 'employee', staffId: 'KMG-009', pin: '2401' });
    expect(kemang).toMatchObject({ role: 'employee', branchCode: 'KMG' });
    await expect(mockRepository.login({ role: 'employee', staffId: 'DGO', pin: '2401' })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_PIN',
      status: 401,
    });
    await expect(mockRepository.login({ role: 'employee', staffId: 'ZZZ', pin: '2401' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      status: 401,
    });
  });
});

describe('mock repository · owner reads', () => {
  it('lists the 8 branches with the seeded network totals', async () => {
    const branches = await mockRepository.listBranches();
    expect(branches.map((branch) => branch.code)).toEqual(['KMG', 'DGO', 'MTG', 'SPD', 'PDI', 'BSD', 'BTR', 'KGD']);
    expect(branches.reduce((sum, branch) => sum + branch.orders, 0)).toBe(2048);
    expect(branches.reduce((sum, branch) => sum + branch.staffCount, 0)).toBe(72);
    expect(branches.reduce((sum, branch) => sum + branch.revenueJt, 0)).toBeCloseTo(78.6, 5);
  });

  it('builds the dashboard for all branches and for a single branch scope', async () => {
    const all = await mockRepository.getDashboard('ALL');
    expect(all).toMatchObject({
      scope: 'ALL',
      scopeLabel: 'All 8 branches',
      branchCount: 8,
      totalRevenueJt: 78.6,
      totalOrders: 2048,
      totalCustomers: 5240,
      netProfitJt: 26.6,
      marginPct: 33.8,
    });
    expect(all.revenueTrend).toHaveLength(12);
    expect(all.revenueTrend.map((row) => row.month)).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]);
    expect(all.revenueTrend[0]).toMatchObject({ key: '2026-01', value: 42.6, highlighted: false });
    expect(all.revenueTrend[6]).toMatchObject({ key: '2026-07', value: 54.2, highlighted: false });
    expect(all.revenueTrend[11]).toMatchObject({ key: '2026-12', value: 78.6, highlighted: true });
    expect(all.revenueTrend.filter((row) => row.highlighted)).toHaveLength(1);
    expect(all.branchPerformance).toHaveLength(8);

    const kemang = await mockRepository.getDashboard('KMG');
    expect(kemang).toMatchObject({
      scope: 'KMG',
      scopeLabel: 'Atasi Kemang',
      branchCount: 1,
      totalRevenueJt: 16.8,
      totalOrders: 412,
      totalCustomers: 1180,
    });
    expect(kemang.branchPerformance).toEqual([{ code: 'KMG', name: 'Kemang', revenueJt: 16.8 }]);
    expect(kemang.revenueTrend).toHaveLength(12);
    expect(kemang.revenueTrend[0]).toMatchObject({ key: '2026-01', value: 9.1 });
    expect(kemang.revenueTrend[11]).toMatchObject({ key: '2026-12', value: 16.8, highlighted: true });
  });

  it('computes finance totals, monthly rows and per-branch margins', async () => {
    const all = await mockRepository.getFinance('ALL');
    expect(all.revenueJt).toBe(78.6);
    expect(all.payrollJt).toBe(24.6);
    expect(all.operatingJt).toBe(27.4);
    expect(all.totalExpensesJt).toBe(52);
    expect(all.netProfitJt).toBe(26.6);
    expect(all.marginPct).toBe(33.8);
    expect(all.branchRows).toHaveLength(8);
    expect(all.monthly.map((row) => row.month)).toEqual([
      'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026',
      'Aug 2026',
      'Sep 2026',
      'Oct 2026',
      'Nov 2026',
      'Dec 2026',
    ]);
    expect(all.monthly[11]).toMatchObject({ revenueJt: 78.6, netProfitJt: 26.6, marginPct: 33.8 });
    expect(all.operatingCosts.map((row) => row.label)).toEqual([
      'Rent & utilities',
      'Water & electricity',
      'Detergent & supplies',
      'Equipment maintenance',
      'Marketing & admin',
    ]);
    expect(all.operatingCosts.reduce((sum, row) => sum + row.amountJt, 0)).toBeCloseTo(27.4, 5);

    const kelapaGading = await mockRepository.getFinance('KGD');
    expect(kelapaGading.branchRows).toHaveLength(1);
    expect(kelapaGading.branchRows[0]).toMatchObject({ code: 'KGD', revenueJt: 5.6, marginPct: 16.1 });
    expect(kelapaGading.revenueJt).toBe(5.6);
  });

  it('scopes dashboard, finance and reports to the selected month', async () => {
    const finance = await mockRepository.getFinance('ALL', '2026-11-01', '2026-11-30');
    expect(finance).toMatchObject({
      from: '2026-11-01', to: '2026-11-30',
      orders: 1892,
      revenueJt: 70.5,
      totalExpensesJt: 48.8,
      netProfitJt: 21.7,
      marginPct: 30.8,
      revenueGrowthPct: 6.8,
      ordersGrowthPct: 8.2,
    });
    expect(finance.monthly.find((row) => row.key === '2026-11')).toMatchObject({
      revenueJt: 70.5,
      expensesJt: 48.8,
      netProfitJt: 21.7,
    });
    expect(finance.monthly[11]).toMatchObject({ key: '2026-12', revenueJt: 78.6 });
    expect(finance.branchRows.reduce((sum, row) => sum + row.orders, 0)).toBe(1892);
    expect(finance.branchRows.reduce((sum, row) => sum + row.revenueJt, 0)).toBeCloseTo(70.5, 5);

    const dashboard = await mockRepository.getDashboard('ALL', '2026-11-01', '2026-11-30');
    expect(dashboard).toMatchObject({
      totalRevenueJt: 70.5,
      totalOrders: 1892,
      activeOrders: 0,
      completedOrders: 1892,
    });
    expect(dashboard.revenueTrend).toHaveLength(12);
    expect(dashboard.revenueTrend.find((row) => row.highlighted)?.month).toBe('Nov');
    expect(dashboard.revenueTrend.find((row) => row.key === '2026-01')).toMatchObject({ value: 42.6, highlighted: false });
    expect(dashboard.recentOrders).toHaveLength(0);
    expect(dashboard.serviceMix).toHaveLength(6);
    expect(dashboard.paymentMix.map((row) => row.label)).toEqual(['Cash', 'QRIS', 'Bank transfer']);

    const kemang = await mockRepository.getDashboard('KMG', '2026-11-01', '2026-11-30');
    expect(kemang.totalRevenueJt).toBe(15.1);
    expect(kemang.totalOrders).toBe(381);

    const report = await mockRepository.getReports('ALL', '2026-11-01', '2026-11-30');
    expect(report.revenueJt).toBe(70.5);
    expect(report.orders).toBe(1892);
  });

  it('builds reports with branch rows, mixes, highlights and loyal members', async () => {
    const report = await mockRepository.getReports('ALL');
    expect(report.branchRows).toHaveLength(8);
    expect(report.branchRows[0]).toMatchObject({ code: 'KMG', orders: 412, revenueJt: 16.8, avgOrder: 40800, sharePct: 21.4 });
    expect(report.branchRows.reduce((sum, row) => sum + row.sharePct, 0)).toBeCloseTo(100, 0);
    expect(report.orders).toBe(2048);
    expect(report.avgOrder).toBe(38400);
    expect(report.serviceMix.map((row) => row.sharePct)).toEqual([38, 24, 14, 10, 8, 6]);
    expect(report.paymentMix.map((row) => row.label)).toEqual(['Cash', 'QRIS', 'Bank transfer']);
    expect(report.paymentMix.reduce((sum, row) => sum + row.sharePct, 0)).toBe(100);
    expect(report.highlights).toHaveLength(3);
    expect(report.loyalMembers.map((member) => member.rank)).toEqual([1, 2, 3]);
    expect(report.loyalMembers[0]).toMatchObject({ name: 'Maya Putri', branch: 'Menteng', tier: 'Gold member', visits: 21 });
    expect(report.loyalMembers[1].visits).toBeLessThanOrEqual(report.loyalMembers[0].visits);

    const seul = await mockRepository.getReports('PDI');
    expect(seul.branchRows).toHaveLength(1);
    expect(seul.branchRows[0].code).toBe('PDI');
    expect(seul.branchRows[0].sharePct).toBe(100);
  });

  it('summarises inventory stock levels across the network', async () => {
    const overview = await mockRepository.getInventoryOverview();
    expect(overview).toMatchObject({
      materialsCount: 7,
      lowStockCount: 9,
      lowBranchesCount: 6,
      totalBranches: 8,
      healthyBranchesCount: 2,
    });
    expect(overview.branchRows.filter((row) => row.healthy).map((row) => row.code)).toEqual(['KMG', 'BSD']);
    expect(overview.lowStockItems).toHaveLength(9);
    expect(overview.totalValue).toBeGreaterThan(0);

    const materials = await mockRepository.listMaterials();
    expect(materials).toHaveLength(7);
    expect(materials.find((item) => item.id === 'mat-detergen')?.stock.KMG).toBe(86);
  });
});

describe('mock repository · payroll and settings', () => {
  it('approves payroll once and rejects a second run', async () => {
    const before = await mockRepository.getPayroll();
    expect(before).toMatchObject({ status: 'Scheduled', totalJt: 24.6, employees: 72, processedAt: null });
    expect(before.scheduledFor).toBe('2026-12-28');

    const approved = await mockRepository.runPayroll();
    expect(approved.status).toBe('Approved');
    expect(approved.processedAt).toBeTruthy();
    expect(approved.totalJt).toBe(24.6);

    await expect(mockRepository.runPayroll()).rejects.toMatchObject({ code: 'ALREADY_APPROVED', status: 409 });
  });

  it('deep-merges notification and WhatsApp settings without dropping other fields', async () => {
    const original = await mockRepository.getSettings();
    const updated = await mockRepository.updateSettings({
      dailySummary: false,
      whatsapp: { ...original.whatsapp, pickupReminder: true, orderReady: false },
    });
    expect(updated.dailySummary).toBe(false);
    expect(updated.lowStockAlert).toBe(true);
    expect(updated.whatsapp).toEqual({
      orderReceived: true,
      orderReady: false,
      paymentReceipt: true,
      pickupReminder: true,
    });
    expect(updated.inventory).toEqual(original.inventory);
    expect(updated.ownerName).toBe(original.ownerName);

    const persisted = await mockRepository.getSettings();
    expect(persisted.whatsapp.pickupReminder).toBe(true);
    expect(persisted.dailySummary).toBe(false);

    // Restore the seeded defaults for any later consumer of the shared in-memory store.
    await mockRepository.updateSettings({
      dailySummary: true,
      whatsapp: original.whatsapp,
    });
  });

  it('updates editable role permissions and refuses to limit the owner role', async () => {
    await expect(mockRepository.updateRolePermissions('owner', { 'finance.view': false })).rejects.toMatchObject({
      code: 'ROLE_LOCKED',
      status: 422,
    });

    const roles = await mockRepository.updateRolePermissions('cashier', { 'inventory.view': true });
    const cashier = roles.find((role) => role.key === 'cashier');
    expect(cashier?.permissions['inventory.view']).toBe(true);
    expect(cashier?.permissions['orders.create']).toBe(true);
    expect(roles.find((role) => role.key === 'owner')?.permissions['finance.view']).toBe(true);

    // Restore the seeded cashier preset.
    const restored = await mockRepository.updateRolePermissions('cashier', { 'inventory.view': false });
    expect(restored.find((role) => role.key === 'cashier')?.permissions['inventory.view']).toBe(false);
  });
});

describe('mock repository · employees and transfers', () => {
  it('adds an employee with the next branch sequence and blocks duplicate emails', async () => {
    const created = await mockRepository.addEmployee({
      name: 'Raka Pratama',
      email: 'raka.pratama@atasilaundry.id',
      phone: '+62 812-3456-7890',
      branchCode: 'DGO',
      role: 'Cashier',
      shift: 'Morning · 08:00–16:00',
    });
    expect(created.id).toMatch(/^DGO-\d{3}$/);
    expect(created).toMatchObject({
      name: 'Raka Pratama',
      branchCode: 'DGO',
      role: 'Cashier',
      todayStatus: 'Present',
    });
    expect(created.clockIn).toBeTruthy();

    const employees = await mockRepository.listEmployees();
    expect(employees.some((item) => item.id === created.id)).toBe(true);
    expect(employees).toHaveLength(73);

    await expect(
      mockRepository.addEmployee({
        name: 'Raka Pratama',
        email: 'RAKA.PRATAMA@atasilaundry.id',
        phone: '+62 812-3456-7890',
        branchCode: 'DGO',
        role: 'Cashier',
        shift: 'Morning · 08:00–16:00',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });

  it('creates a transfer, approves it and only moves stock when it is received', async () => {
    const stockOf = async (code: string) => {
      const materials = await mockRepository.listMaterials();
      return materials.find((item) => item.id === 'mat-detergen')?.stock[code];
    };

    const created = await mockRepository.createTransfer({
      fromCode: 'KMG',
      toCode: 'DGO',
      materialId: 'mat-detergen',
      qty: 5,
      note: 'QA restock',
    });
    expect(created.id).toMatch(/^TRF-\d{4}$/);
    expect(created).toMatchObject({ status: 'Pending', fromCode: 'KMG', toCode: 'DGO', note: 'QA restock' });
    expect(created.items).toEqual([{ materialId: 'mat-detergen', qty: 5 }]);

    const approved = await mockRepository.approveTransfer(created.id);
    expect(approved.status).toBe('Approved');
    expect(approved.approvedBy).toBe('Dewi Anggraini');
    expect(await stockOf('KMG')).toBe(86);
    expect(await stockOf('DGO')).toBe(34);

    const received = await mockRepository.receiveTransfer(created.id);
    expect(received.status).toBe('Received');
    expect(received.receivedBy).toBe('Melati Kusuma');
    expect(await stockOf('KMG')).toBe(81);
    expect(await stockOf('DGO')).toBe(39);
  });

  it('validates transfer requests and only receives approved transfers', async () => {
    await expect(
      mockRepository.createTransfer({ fromCode: 'KMG', toCode: 'KMG', materialId: 'mat-detergen', qty: 1, note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });

    await expect(
      mockRepository.createTransfer({ fromCode: 'KGD', toCode: 'KMG', materialId: 'mat-detergen', qty: 9999, note: '' }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK', status: 422 });

    const pending = await mockRepository.createTransfer({
      fromCode: 'KMG',
      toCode: 'BSD',
      materialId: 'mat-hanger',
      qty: 10,
      note: 'QA reject path',
    });
    await expect(mockRepository.receiveTransfer(pending.id)).rejects.toMatchObject({ code: 'INVALID_STATE', status: 409 });

    const rejected = await mockRepository.rejectTransfer(pending.id);
    expect(rejected.status).toBe('Rejected');
    expect(rejected.approvedBy).toBe('Dewi Anggraini');
    await expect(mockRepository.approveTransfer(pending.id)).rejects.toMatchObject({ code: 'INVALID_STATE', status: 409 });
  });
});

describe('mock repository · POS till', () => {
  it('summarises today’s till from received, paid and completed tickets', async () => {
    const today = await mockRepository.getPosDashboard();
    expect(today.date).toBe('2026-12-16');
    expect(today.receivedToday).toBe(14);
    expect(today.paidToday).toBe(14);
    expect(today.completedToday).toBe(7);
    expect(today.recentOrders).toHaveLength(5);
    expect(today.recentOrders[0].id).toBe('ORD-2493');
    expect(today.recentOrders.every((order) => order.paymentStatus === 'Paid')).toBe(true);
    expect(today.collectedToday).toBe(today.cashCollected + today.qrisCollected + today.otherCollected);
    expect(today.collectedToday).toBeGreaterThan(500_000);
    expect(today.cashCollected).toBeGreaterThan(0);
    expect(today.qrisCollected).toBeGreaterThan(0);
    expect(today.avgTicket).toBe(Math.round(today.collectedToday / today.paidToday / 100) * 100);
    expect(today.topServices.length).toBeGreaterThan(0);
    expect(today.monthlyRevenue.map((row) => row.month)).toEqual([
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ]);
    expect(today.monthlyRevenue.filter((row) => row.highlighted)).toHaveLength(1);
    expect(today.monthlyRevenue[0]).toMatchObject({ key: '2026-01', highlighted: false });
    expect(today.monthlyRevenue[11]).toMatchObject({ key: '2026-12', highlighted: true, value: 16_800_000 });
    expect(today.monthlyRevenue.every((row) => row.value > 0)).toBe(true);

    const explicit = await mockRepository.getPosDashboard('2026-12-16');
    expect(explicit).toEqual(today);

    // Invalid or missing dates fall back to the reference day.
    const fallback = await mockRepository.getPosDashboard('not-a-date');
    expect(fallback.date).toBe('2026-12-16');
    expect(fallback.receivedToday).toBe(14);
  });

  it('filters the dashboard by date and returns an empty summary for days without orders', async () => {
    const dec15 = await mockRepository.getPosDashboard('2026-12-15');
    expect(dec15).toMatchObject({ date: '2026-12-15', receivedToday: 5, paidToday: 5, completedToday: 5 });
    expect(dec15.recentOrders.map((order) => order.id)).toContain('ORD-2438');
    expect(dec15.recentOrders.every((order) => order.stage === 'Completed')).toBe(true);
    expect(dec15.otherCollected).toBe(0);

    const dec14 = await mockRepository.getPosDashboard('2026-12-14');
    expect(dec14).toMatchObject({ date: '2026-12-14', receivedToday: 4, paidToday: 4, completedToday: 4 });
    expect(dec15.yesterdayAvgTicket).toBe(dec14.avgTicket);

    const empty = await mockRepository.getPosDashboard('2026-12-01');
    expect(empty).toMatchObject({
      date: '2026-12-01',
      receivedToday: 0,
      paidToday: 0,
      completedToday: 0,
      collectedToday: 0,
      cashCollected: 0,
      qrisCollected: 0,
      avgTicket: 0,
    });
    expect(empty.recentOrders).toEqual([]);
    expect(empty.topServices).toEqual([]);
    expect(empty.monthlyRevenue.find((row) => row.highlighted)?.key).toBe('2026-12');

    const november = await mockRepository.getPosDashboard('2026-11-20');
    expect(november.monthlyRevenue).toHaveLength(12);
    expect(november.monthlyRevenue.find((row) => row.highlighted)?.key).toBe('2026-11');
    expect(november.monthlyRevenue.find((row) => row.highlighted)?.value).toBe(15_069_000);
  });

  it('moves a ticket forward, stamps completion and rejects regressions', async () => {
    const washing = await mockRepository.updateOrderStage('ORD-2487', 'Washing');
    expect(washing.stage).toBe('Washing');
    expect(washing.completedAt ?? null).toBeNull();

    const packing = await mockRepository.updateOrderStage('ORD-2487', 'Packing');
    expect(packing.stage).toBe('Packing');

    const completed = await mockRepository.updateOrderStage('ORD-2487', 'Completed');
    expect(completed.stage).toBe('Completed');
    expect(completed.completedAt).toBeTruthy();

    // Completing a ticket today raises today's completed count and adds it to the completed-customers report.
    const today = await mockRepository.getPosDashboard('2026-12-16');
    expect(today.completedToday).toBe(8);
    expect(completed.completedAt?.slice(0, 10)).toBe('2026-12-16');

    await expect(mockRepository.updateOrderStage('ORD-2487', 'Washing')).rejects.toMatchObject({
      code: 'INVALID_STAGE',
    });
    const unchanged = await mockRepository.getPosDashboard('2026-12-16');
    expect(unchanged.completedToday).toBe(8);
  });

  it('summarises the shift with Tunai and QRIS only because customers pay at the till', async () => {
    const shift = await mockRepository.getShift();
    expect(shift).toMatchObject({
      shiftId: 'SFT-024',
      status: 'Open',
      paidTickets: 14,
      awaitingTickets: 0,
      collected: 644_250,
      openingFloat: 500_000,
      cashDrop: 150_000,
      expectedCash: 799_250,
    });
    expect(shift.sales.map((sale) => sale.method)).toEqual(['Cash', 'QRIS']);
    expect(shift.sales[0]).toMatchObject({ amount: 449_250, tickets: 10, sharePct: 70 });
    expect(shift.sales[1]).toMatchObject({ amount: 195_000, tickets: 4, sharePct: 30 });
    expect(shift.cashMovements.filter((movement) => movement.id !== 'open' && movement.id !== 'drop')).toHaveLength(10);
  });

  it('rejects stages outside the POS board and unknown orders', async () => {
    await expect(mockRepository.updateOrderStage('ORD-2487', 'Sorting')).rejects.toMatchObject({
      code: 'INVALID_STAGE',
      status: 422,
    });
    await expect(mockRepository.updateOrderStage('ORD-2487', 'Drying')).rejects.toMatchObject({
      code: 'INVALID_STAGE',
      status: 422,
    });
    await expect(mockRepository.updateOrderStage('ORD-0000', 'Washing')).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      status: 404,
    });
  });
});

describe('mock repository · stock & salary ledger', () => {
  it('lists the seeded stock receipts and salary records across months', async () => {
    const stock = await mockRepository.listBranchStockRecords();
    expect(stock).toHaveLength(30);
    expect(stock.filter((record) => record.date.startsWith('2026-12'))).toHaveLength(18);
    expect(stock.filter((record) => record.date.startsWith('2026-11'))).toHaveLength(10);
    expect(stock[0]).toMatchObject({
      id: 'STK-0001',
      branchCode: 'KMG',
      materialName: 'Detergen Powder',
      qty: 30,
      unit: 'kg',
      date: '2026-12-01',
    });

    const salary = await mockRepository.listSalaryRecords();
    expect(salary).toHaveLength(18);
    expect(salary.filter((record) => record.date.startsWith('2026-12'))).toHaveLength(10);
    expect(salary[0]).toMatchObject({
      id: 'SAL-0001',
      branchCode: 'KMG',
      employeeName: 'Rina Kartika',
      amount: 5_500_000,
      date: '2026-12-01',
    });
  });

  it('records typed stock for a branch with trimmed name, quantity and unit', async () => {
    const saved = await mockRepository.recordBranchStock({ price: 30000,
      branchCode: 'DGO',
      materialName: '  Detergen Powder  ',
      qty: 12.5,
      unit: 'kg',
      date: '2026-12-16',
      note: ' Restok cepat ',
    });
    expect(saved).toMatchObject({
      id: 'STK-0031',
      branchCode: 'DGO',
      materialName: 'Detergen Powder',
      qty: 12.5,
      unit: 'kg',
      date: '2026-12-16',
      note: 'Restok cepat',
      recordedBy: 'Dewi Anggraini',
    });

    const next = await mockRepository.recordBranchStock({ price: 30000,
      branchCode: 'KMG',
      materialName: 'Soda Api',
      qty: 4,
      unit: 'kg',
      date: '2026-12-16',
      note: '',
    });
    expect(next.id).toBe('STK-0032');

    const stock = await mockRepository.listBranchStockRecords();
    expect(stock).toHaveLength(32);
    expect(stock[0].id).toBe('STK-0032');
    expect(stock[1].id).toBe('STK-0031');
  });

  it('records a salary for a typed employee name and stores the amount', async () => {
    const saved = await mockRepository.recordSalary({
      branchCode: 'KMG',
      employeeName: '  Budi Santoso ',
      amount: 4_100_000,
      date: '2026-12-16',
      note: 'Gaji Desember 2026',
    });
    expect(saved).toMatchObject({
      id: 'SAL-0019',
      branchCode: 'KMG',
      employeeName: 'Budi Santoso',
      amount: 4_100_000,
      date: '2026-12-16',
      note: 'Gaji Desember 2026',
      recordedBy: 'Dewi Anggraini',
    });

    const next = await mockRepository.recordSalary({
      branchCode: 'KGD',
      employeeName: 'Maya Sari',
      amount: 4_300_000,
      date: '2026-12-16',
      note: '',
    });
    expect(next.id).toBe('SAL-0020');
    expect(await mockRepository.listSalaryRecords()).toHaveLength(20);
  });

  it('rejects incomplete stock or salary records and unknown branches without changing the ledger', async () => {
    await expect(
      mockRepository.recordBranchStock({ price: 30000, branchCode: 'KMG', materialName: ' ', qty: 1, unit: 'kg', date: '2026-12-16', note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(
      mockRepository.recordBranchStock({ price: 30000, branchCode: 'KMG', materialName: 'Detergen Powder', qty: 0, unit: 'kg', date: '2026-12-16', note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(
      mockRepository.recordBranchStock({ price: 30000, branchCode: 'KMG', materialName: 'Detergen Powder', qty: 2, unit: 'kg', date: '2026-13-40', note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(
      mockRepository.recordBranchStock({ price: 30000, branchCode: 'XXX', materialName: 'Detergen Powder', qty: 2, unit: 'kg', date: '2026-12-16', note: '' }),
    ).rejects.toMatchObject({ code: 'BRANCH_NOT_FOUND', status: 404 });

    await expect(
      mockRepository.recordSalary({ branchCode: 'KMG', employeeName: 'A', amount: 1_000_000, date: '2026-12-16', note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(
      mockRepository.recordSalary({ branchCode: 'KMG', employeeName: 'Budi', amount: 0, date: '2026-12-16', note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(
      mockRepository.recordSalary({ branchCode: 'KMG', employeeName: 'Budi', amount: 1_000_000, date: '16-12-2026', note: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(
      mockRepository.recordSalary({ branchCode: 'XXX', employeeName: 'Budi', amount: 1_000_000, date: '2026-12-16', note: '' }),
    ).rejects.toMatchObject({ code: 'BRANCH_NOT_FOUND', status: 404 });

    expect(await mockRepository.listBranchStockRecords()).toHaveLength(32);
    expect(await mockRepository.listSalaryRecords()).toHaveLength(20);
  });
});

describe('mock repository · branch cashier PINs', () => {
  it('seeds a unique 4-digit cashier PIN on every branch', async () => {
    const branches = await mockRepository.listBranches();
    expect(branches.every((branch) => /^\d{4}$/.test(branch.pin))).toBe(true);
    expect(new Set(branches.map((branch) => branch.pin)).size).toBe(branches.length);
    expect(branches.find((branch) => branch.code === 'KMG')?.pin).toBe('2401');
  });

  it('updates a branch PIN after validation, keeps it unique and applies it to sign-in', async () => {
    const updated = await mockRepository.updateBranchPin('dgo', ' 4821 ');
    expect(updated).toMatchObject({ code: 'DGO', pin: '4821' });
    await expect(mockRepository.updateBranchPin('DGO', '12')).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(mockRepository.updateBranchPin('DGO', '2401')).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
    await expect(mockRepository.updateBranchPin('XXX', '4821')).rejects.toMatchObject({ code: 'BRANCH_NOT_FOUND', status: 404 });

    await expect(mockRepository.login({ role: 'employee', staffId: 'DGO', pin: '3182' })).rejects.toMatchObject({
      code: 'INVALID_PIN',
      status: 401,
    });
    const session = await mockRepository.login({ role: 'employee', staffId: 'DGO', pin: '4821' });
    expect(session).toMatchObject({ role: 'employee', branchCode: 'DGO' });

    // Restore the seeded DGO PIN for any later consumer of the shared in-memory store.
    await mockRepository.updateBranchPin('DGO', '3182');
  });

  it('adds a branch with its own cashier PIN and rejects weak or duplicate PINs', async () => {
    const input = {
      name: 'Atasi Bandung',
      code: 'BDG',
      city: 'Bandung',
      address: 'Jl. Braga No. 10, Bandung',
      phone: '+62 22 4200 1234',
      manager: 'Sinta Dewi',
      openHours: '07:00–21:00 WIB',
    };
    await expect(mockRepository.addBranch({ ...input, pin: '12' })).rejects.toMatchObject({ code: 'VALIDATION', status: 422 });
    await expect(mockRepository.addBranch({ ...input, pin: '2401' })).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });

    const created = await mockRepository.addBranch({ ...input, pin: '4821' });
    expect(created).toMatchObject({ code: 'BDG', pin: '4821', staffCount: 0 });

    const session = await mockRepository.login({ role: 'employee', staffId: 'BDG', pin: '4821' });
    expect(session).toMatchObject({ role: 'employee', branchCode: 'BDG', name: 'Kasir Bandung' });
  });
});
