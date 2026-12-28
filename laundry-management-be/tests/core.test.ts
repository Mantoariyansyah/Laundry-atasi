import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { bearer, cashierToken, closeTestDb, createTestApp, login, ownerToken, resetDatabase } from './helpers/app';

describe('auth & catalog API', () => {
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

  it('logs in owner and cashier with distinct opaque session tokens', async () => {
    const owner = await login(app, 'owner', 'OWN-001', '1812');
    expect(owner.user).toMatchObject({ role: 'owner', staffId: 'OWN-001', branchCode: 'ALL' });
    expect(owner.token).not.toContain('own-001');
    expect(owner.token.length).toBeGreaterThan(20);

    const cashier = await login(app, 'employee', 'KMG', '2401');
    expect(cashier.user).toMatchObject({ role: 'employee', staffId: 'KMG-009', branchCode: 'KMG', name: 'Siti Aminah' });
    expect(cashier.token).not.toContain(cashier.user.staffId);
    expect(cashier.token).not.toContain(owner.user.staffId);
    expect(cashier.token).not.toBe(owner.token);
  });

  it('rejects wrong PIN and wrong branch with documented error codes', async () => {
    const badPin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'employee', staffId: 'KMG', pin: '0000' } });
    expect(badPin.statusCode).toBe(401);
    expect(badPin.json()).toMatchObject({ code: 'INVALID_PIN' });

    const badBranch = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'employee', staffId: 'ZZZ', pin: '2401' } });
    expect(badBranch.statusCode).toBe(401);
    expect(badBranch.json()).toMatchObject({ code: 'INVALID_CREDENTIALS' });

    const badOwner = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role: 'owner', staffId: 'OWN-001', pin: '9999' } });
    expect(badOwner.statusCode).toBe(401);
    expect(badOwner.json()).toMatchObject({ code: 'INVALID_PIN' });
  });

  it('supports tenant-hinted login (slug:identifier) for multi-tenant safety', async () => {
    const owner = await login(app, 'owner', 'atasi:OWN-001', '1812');
    expect(owner.user.staffId).toBe('OWN-001');
    const cashier = await login(app, 'employee', 'atasi:KMG', '2401');
    expect(cashier.user.branchCode).toBe('KMG');
  });

  it('revokes the session on logout and rejects the token afterwards', async () => {
    const token = await ownerToken(app);
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: bearer(token) });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({ staffId: 'OWN-001' });

    const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: bearer(token) });
    expect(logout.statusCode).toBe(204);
    const after = await app.inject({ method: 'GET', url: '/api/auth/me', headers: bearer(token) });
    expect(after.statusCode).toBe(401);
    expect(after.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('changes the owner PIN and revokes existing sessions', async () => {
    const token = await ownerToken(app);
    const res = await app.inject({ method: 'POST', url: '/api/auth/pin', headers: bearer(token), payload: { currentPin: '1812', newPin: '2468' } });
    expect(res.statusCode).toBe(204);
    const oldSession = await app.inject({ method: 'GET', url: '/api/auth/me', headers: bearer(token) });
    expect(oldSession.statusCode).toBe(401);
    const relogin = await login(app, 'owner', 'OWN-001', '2468');
    expect(relogin.user.role).toBe('owner');
  });

  it('rejects employee access to owner-only endpoints', async () => {
    const token = await cashierToken(app);
    const res = await app.inject({ method: 'GET', url: '/api/owner/settings', headers: bearer(token) });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'FORBIDDEN' });
  });

  it('returns owner branches with hidden PINs and cashier only their own branch', async () => {
    const owner = await ownerToken(app);
    const ownerBranches = await app.inject({ method: 'GET', url: '/api/branches', headers: bearer(owner) });
    expect(ownerBranches.statusCode).toBe(200);
    const list = ownerBranches.json() as { code: string; pin: string; pinUpdatedByName: string | null; pinUpdatedAt: string | null }[];
    expect(list).toHaveLength(8);
    expect(list.every((branch) => branch.pin === '')).toBe(true);
    expect(list.find((branch) => branch.code === 'KMG')).toMatchObject({ pinUpdatedByName: 'Dewi Anggraini' });
    expect(list.find((branch) => branch.code === 'KMG')?.pinUpdatedAt).toBeTruthy();

    const cashier = await cashierToken(app, 'DGO');
    const own = await app.inject({ method: 'GET', url: '/api/branches', headers: bearer(cashier) });
    const ownList = own.json() as { code: string; pin: string }[];
    expect(ownList.map((branch) => branch.code)).toEqual(['DGO']);
    expect(ownList[0]?.pin).toBe('');
  });

  it('scopes customers and orders to the cashier branch', async () => {
    const cashier = await cashierToken(app, 'KMG');
    const customers = await app.inject({ method: 'GET', url: '/api/customers', headers: bearer(cashier) });
    const customerList = customers.json() as { id: string; branchCode: string }[];
    expect(customerList.length).toBeGreaterThan(0);
    expect(customerList.every((customer) => customer.branchCode === 'KMG')).toBe(true);

    const orders = await app.inject({ method: 'GET', url: '/api/orders', headers: bearer(cashier) });
    const orderList = orders.json() as { id: string; branchCode: string; items: unknown[] }[];
    expect(orderList.length).toBeGreaterThan(0);
    expect(orderList.every((order) => order.branchCode === 'KMG')).toBe(true);
    expect(orderList[0]?.items.length).toBeGreaterThan(0);

    const forbidden = await app.inject({ method: 'GET', url: '/api/orders/ORD-2489', headers: bearer(cashier) });
    expect(forbidden.statusCode).toBe(404);
  });

  it('reads services with recipes and branch overrides plus category and material lists', async () => {
    const token = await cashierToken(app, 'KMG');
    const services = await app.inject({ method: 'GET', url: '/api/services', headers: bearer(token) });
    const list = services.json() as { id: string; unit: string; recipe: unknown[]; branchOverrides: Record<string, number> }[];
    expect(list).toHaveLength(9);
    expect(list.find((s) => s.id === 'svc-007')?.unit).toBe('m²');
    expect(list.find((s) => s.id === 'svc-005')?.branchOverrides).toMatchObject({ MTG: 16000, KGD: 16000 });
    expect(list.find((s) => s.id === 'svc-001')?.recipe.length).toBe(3);

    const categories = await app.inject({ method: 'GET', url: '/api/services/categories', headers: bearer(token) });
    expect(categories.json()).toContain('Wash & Fold');

    const materials = await app.inject({ method: 'GET', url: '/api/inventory/materials', headers: bearer(token) });
    const mats = materials.json() as { id: string; stock: Record<string, number> }[];
    expect(mats).toHaveLength(7);
    expect(mats.find((m) => m.id === 'mat-detergen')?.stock.KMG).toBe(86);
  });
});
