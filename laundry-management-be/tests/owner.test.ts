import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { bearer, closeTestDb, createTestApp, ownerToken, resetDatabase } from './helpers/app';

describe('owner API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });
  beforeEach(async () => {
    await resetDatabase();
  });

  it('computes dashboard, finance and reports from real orders/expenses/salaries in the date range', async () => {
    const token = await ownerToken(app);
    const finance = await app.inject({ method: 'GET', url: '/api/owner/finance?scope=ALL&from=2026-12-01&to=2026-12-16', headers: bearer(token) });
    expect(finance.statusCode).toBe(200);
    const data = finance.json();
    expect(data).toMatchObject({ from: '2026-12-01', to: '2026-12-16', orders: 90, revenueJt: 26.6, payrollJt: 18.8, operatingJt: 5, totalExpensesJt: 23.8, netProfitJt: 2.8 });
    expect(data.marginPct).toBeGreaterThan(0);
    expect(data.revenueGrowthPct).toBeGreaterThan(0);
    expect(data.ordersGrowthPct).toBeGreaterThan(0);
    expect(data.branchRows).toHaveLength(8);
    expect(data.monthly).toHaveLength(12);
    expect(data.monthly.find((row: { key: string }) => row.key === '2026-12')).toBeTruthy();
    expect(data.operatingCosts.map((row: { label: string }) => row.label)).toEqual(expect.arrayContaining(['Water & electricity', 'Marketing & admin', 'Pembelian stok']));

    const dashboard = await app.inject({ method: 'GET', url: '/api/owner/dashboard?scope=ALL&from=2026-12-01&to=2026-12-16', headers: bearer(token) });
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json()).toMatchObject({ scope: 'ALL', totalOrders: 90, totalRevenueJt: 26.6, branchCount: 8, newCustomers: 0 });
    expect(dashboard.json().revenueTrend).toHaveLength(12);
    expect(dashboard.json().serviceMix.length).toBeGreaterThan(0);
    expect(dashboard.json().paymentMix.reduce((sum: number, row: { sharePct: number }) => sum + row.sharePct, 0)).toBeGreaterThan(90);

    const single = await app.inject({ method: 'GET', url: '/api/owner/finance?scope=KMG&from=2026-12-01&to=2026-12-16', headers: bearer(token) });
    expect(single.statusCode).toBe(200);
    expect(single.json()).toMatchObject({ orders: 16, revenueJt: 4 });

    const reports = await app.inject({ method: 'GET', url: '/api/owner/reports?scope=ALL&from=2026-12-01&to=2026-12-16', headers: bearer(token) });
    expect(reports.statusCode).toBe(200);
    expect(reports.json().branchRows[0]).toHaveProperty('sharePct');
    expect(reports.json().loyalMembers).toHaveLength(3);
    expect(reports.json().highlights).toHaveLength(3);

    const invalid = await app.inject({ method: 'GET', url: '/api/owner/finance?scope=ALL&from=2026-12-16&to=2026-12-01', headers: bearer(token) });
    expect(invalid.statusCode).toBe(422);
  });

  it('reads and patches owner settings, derives roles and protects the owner role', async () => {
    const token = await ownerToken(app);
    const settings = await app.inject({ method: 'GET', url: '/api/owner/settings', headers: bearer(token) });
    expect(settings.statusCode).toBe(200);
    const body = settings.json();
    expect(body).toMatchObject({ businessName: 'Atasi Laundry', ownerName: 'Dewi Anggraini', dailySummary: true });
    expect(body.whatsapp.orderReceived).toBe(true);
    const ownerRole = body.roles.find((role: { key: string }) => role.key === 'owner');
    expect(ownerRole.members).toBe(1);
    expect(ownerRole.locked).toBe(true);
    expect(ownerRole.permissions['roles.manage']).toBe(true);
    const cashierRole = body.roles.find((role: { key: string }) => role.key === 'cashier');
    expect(cashierRole.members).toBe(7);
    expect(Object.values(cashierRole.permissions).filter(Boolean)).toHaveLength(5);

    const patch = await app.inject({
      method: 'PATCH', url: '/api/owner/settings', headers: bearer(token),
      payload: { businessName: 'Atasi Laundry Baru', whatsapp: { pickupReminder: true }, dailySummary: false },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json()).toMatchObject({ businessName: 'Atasi Laundry Baru', dailySummary: false });
    expect(patch.json().whatsapp).toMatchObject({ orderReceived: true, pickupReminder: true });

    const invalidPatch = await app.inject({ method: 'PATCH', url: '/api/owner/settings', headers: bearer(token), payload: { businessName: 'A' } });
    expect(invalidPatch.statusCode).toBe(422);

    const locked = await app.inject({ method: 'PUT', url: '/api/owner/settings/roles/owner', headers: bearer(token), payload: { permissions: { 'finance.view': false } } });
    expect(locked.statusCode).toBe(422);
    expect(locked.json()).toMatchObject({ code: 'ROLE_LOCKED' });

    const cashierUpdate = await app.inject({ method: 'PUT', url: '/api/owner/settings/roles/cashier', headers: bearer(token), payload: { permissions: { 'inventory.view': true } } });
    expect(cashierUpdate.statusCode).toBe(200);
    const updatedCashier = (cashierUpdate.json() as { key: string; permissions: Record<string, boolean> }[]).find((role) => role.key === 'cashier')!;
    expect(updatedCashier.permissions['inventory.view']).toBe(true);
    expect(Object.values(updatedCashier.permissions).filter(Boolean)).toHaveLength(6);
  });

  it('creates branches with hashed PINs, never returns PINs, and revokes branch sessions on PIN reset', async () => {
    const token = await ownerToken(app);
    const created = await app.inject({
      method: 'POST', url: '/api/owner/branches', headers: bearer(token),
      payload: { name: 'Atasi Test', code: 'TST', city: 'Depok', address: 'Jl. Test No. 1', phone: '+62 21 0000 1111', manager: 'Manajer Test', openHours: '07:00–21:00 WIB', pin: '1234' },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ code: 'TST', pin: '', pinUpdatedByName: 'Dewi Anggraini' });
    expect(created.json().pinUpdatedAt).toBeTruthy();

    const duplicate = await app.inject({
      method: 'POST', url: '/api/owner/branches', headers: bearer(token),
      payload: { name: 'Atasi Test 2', code: 'TST', city: 'Depok', address: 'Jl. Test No. 2', phone: '+62 21 0000 1111', manager: 'Manajer Test', openHours: '07:00–21:00 WIB', pin: '5678' },
    });
    expect(duplicate.statusCode).toBe(409);

    const reusedPin = await app.inject({
      method: 'POST', url: '/api/owner/branches', headers: bearer(token),
      payload: { name: 'Atasi Test 3', code: 'TGA', city: 'Depok', address: 'Jl. Test No. 3', phone: '+62 21 0000 1111', manager: 'Manajer Test', openHours: '07:00–21:00 WIB', pin: '2401' },
    });
    expect(reusedPin.statusCode).toBe(409);

    // A branch without cashier users cannot be used to sign in yet.
    const noCashier = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'employee', staffId: 'TST', pin: '1234' } });
    expect(noCashier.statusCode).toBe(401);

    // Reset KMG PIN: existing KMG cashier session is revoked, new PIN works, response never exposes PIN.
    const kmgSession = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'employee', staffId: 'KMG', pin: '2401' } });
    const kmgToken = kmgSession.json().token as string;
    const reset = await app.inject({ method: 'PUT', url: '/api/owner/branches/KMG/pin', headers: bearer(token), payload: { pin: '2468' } });
    expect(reset.statusCode).toBe(200);
    expect(reset.json().pin).toBe('');
    expect(reset.json()).toMatchObject({ code: 'KMG', pinUpdatedByName: 'Dewi Anggraini' });

    const oldToken = await app.inject({ method: 'GET', url: '/api/auth/me', headers: bearer(kmgToken) });
    expect(oldToken.statusCode).toBe(401);
    const oldPin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'employee', staffId: 'KMG', pin: '2401' } });
    expect(oldPin.statusCode).toBe(401);
    const newPin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'employee', staffId: 'KMG', pin: '2468' } });
    expect(newPin.statusCode).toBe(200);
  });

  it('manages categories, services, recipes and branch pricing', async () => {
    const token = await ownerToken(app);
    const category = await app.inject({ method: 'POST', url: '/api/owner/services/categories', headers: bearer(token), payload: { name: 'Sepatu' } });
    expect(category.statusCode).toBe(201);
    expect(category.json()).toContain('Sepatu');
    const dupCategory = await app.inject({ method: 'POST', url: '/api/owner/services/categories', headers: bearer(token), payload: { name: 'sepatu' } });
    expect(dupCategory.statusCode).toBe(409);

    const created = await app.inject({
      method: 'POST', url: '/api/owner/services', headers: bearer(token),
      payload: { name: 'Cuci Sneaker', category: 'Sepatu', price: 40000, unit: 'pair', minQty: 1, turnaround: '2 days', turnaroundDays: 2, description: 'Sneaker wash', active: true, recipe: [{ materialId: 'mat-detergen', qtyPerKg: 0.01, unit: 'kg' }] },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ id: 'svc-010', code: 'SVC-010', category: 'Sepatu', price: 40000, unit: 'pair' });
    expect(created.json().recipe).toHaveLength(1);

    const updated = await app.inject({
      method: 'PUT', url: '/api/owner/services/svc-010', headers: bearer(token),
      payload: { name: 'Cuci Sneaker Premium', category: 'Sepatu', price: 45000, unit: 'pair', minQty: 1, turnaround: '2 days', turnaroundDays: 2, description: '', active: true, recipe: [] },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ name: 'Cuci Sneaker Premium', price: 45000, recipe: [] });

    const pricing = await app.inject({ method: 'PUT', url: '/api/owner/services/svc-005/pricing', headers: bearer(token), payload: { overrides: { KMG: 17500, DGO: 15000, MTG: 16500 } } });
    expect(pricing.statusCode).toBe(200);
    expect(pricing.json().branchOverrides).toEqual({ KMG: 17500, MTG: 16500 });
  });

  it('records expenses and owner stock/salary ledger rows with generated IDs and prices', async () => {
    const token = await ownerToken(app);
    const expense = await app.inject({
      method: 'POST', url: '/api/owner/finance/expenses', headers: bearer(token),
      payload: { label: 'Perbaikan mesin', category: 'Equipment maintenance', amount: 500000, branchCode: 'KMG', date: '2026-12-16', note: 'Servis' },
    });
    expect(expense.statusCode).toBe(201);
    expect(expense.json()).toMatchObject({ id: 'EXP-003', label: 'Perbaikan mesin', amount: 500000, branchCode: 'KMG', date: '2026-12-16', recordedBy: 'Dewi Anggraini' });

    const stock = await app.inject({
      method: 'POST', url: '/api/owner/inventory/stock-records', headers: bearer(token),
      payload: { branchCode: 'KMG', materialName: 'Detergen Powder', qty: 12.5, unit: 'kg', price: 31000, date: '2026-12-16', note: 'Restok' },
    });
    expect(stock.statusCode).toBe(201);
    expect(stock.json()).toMatchObject({ id: 'STK-0031', branchCode: 'KMG', qty: 12.5, price: 31000, date: '2026-12-16', recordedBy: 'Dewi Anggraini' });

    const salary = await app.inject({
      method: 'POST', url: '/api/owner/inventory/salary-records', headers: bearer(token),
      payload: { branchCode: 'KMG', employeeName: 'Siti Aminah', amount: 5600000, date: '2026-12-16', note: 'Bonus' },
    });
    expect(salary.statusCode).toBe(201);
    expect(salary.json()).toMatchObject({ id: 'SAL-0019', amount: 5600000, date: '2026-12-16' });

    const list = await app.inject({ method: 'GET', url: '/api/owner/inventory/stock-records', headers: bearer(token) });
    expect(list.statusCode).toBe(200);
    expect(list.json().some((row: { id: string; price: number }) => row.id === 'STK-0031' && row.price === 31000)).toBe(true);
  });

  it('advances owner order stages sequentially and runs payroll only once', async () => {
    const token = await ownerToken(app);
    const advance = await app.inject({ method: 'POST', url: '/api/owner/orders/ORD-2491/advance', headers: bearer(token) });
    expect(advance.statusCode).toBe(200);
    expect(advance.json().stage).toBe('Packing');

    const payroll = await app.inject({ method: 'GET', url: '/api/owner/payroll', headers: bearer(token) });
    expect(payroll.json()).toMatchObject({ status: 'Scheduled', scheduledFor: '2026-12-28', totalJt: 24.6, employees: 72 });
    const run = await app.inject({ method: 'POST', url: '/api/owner/payroll/run', headers: bearer(token) });
    expect(run.statusCode).toBe(200);
    expect(run.json().status).toBe('Approved');
    const again = await app.inject({ method: 'POST', url: '/api/owner/payroll/run', headers: bearer(token) });
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ code: 'ALREADY_APPROVED' });
  });
});
