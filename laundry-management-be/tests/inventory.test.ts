import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { bearer, closeTestDb, createTestApp, ownerToken, resetDatabase } from './helpers/app';

describe('inventory API', () => {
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

  async function stockOf(token: string, materialId: string, branchCode: string): Promise<number> {
    const res = await app.inject({ method: 'GET', url: '/api/inventory/materials', headers: bearer(token) });
    const material = (res.json() as { id: string; stock: Record<string, number> }[]).find((m) => m.id === materialId)!;
    return material.stock[branchCode]!;
  }

  it('overview and branch stock views are derived from material stock', async () => {
    const token = await ownerToken(app);
    const overview = await app.inject({ method: 'GET', url: '/api/owner/inventory/overview', headers: bearer(token) });
    expect(overview.statusCode).toBe(200);
    const data = overview.json();
    expect(data).toMatchObject({ materialsCount: 7, totalBranches: 8, pendingTransfers: 1, approvedTransfers: 1 });
    expect(data.branchRows).toHaveLength(8);
    expect(data.totalValue).toBeGreaterThan(0);

    const branch = await app.inject({ method: 'GET', url: '/api/owner/inventory/branches/KMG', headers: bearer(token) });
    expect(branch.statusCode).toBe(200);
    expect(branch.json().branch).toMatchObject({ code: 'KMG', pin: '' });
    expect(branch.json().rows).toHaveLength(7);
    expect(branch.json().recentMovements.length).toBeGreaterThan(0);
  });

  it('records stock in, stock out (blocking negative stock by default) and adjustment', async () => {
    const token = await ownerToken(app);
    const before = await stockOf(token, 'mat-detergen', 'KMG');

    const stockIn = await app.inject({
      method: 'POST', url: '/api/owner/inventory/stock-in', headers: bearer(token),
      payload: { branchCode: 'KMG', materialId: 'mat-detergen', qty: 10, date: '2026-12-16', supplier: 'PT Sumber Kimia', invoice: 'INV-2001', note: '' },
    });
    expect(stockIn.statusCode).toBe(201);
    expect(stockIn.json()).toMatchObject({ id: 'mv-100', type: 'Stock in', qty: 10, branchCode: 'KMG', recordedBy: 'Dewi Anggraini' });
    expect(await stockOf(token, 'mat-detergen', 'KMG')).toBe(before + 10);

    const tooMuch = await app.inject({
      method: 'POST', url: '/api/owner/inventory/stock-out', headers: bearer(token),
      payload: { branchCode: 'KMG', materialId: 'mat-detergen', qty: 9999, date: '2026-12-16', reason: 'Daily production usage', reference: '', note: '' },
    });
    expect(tooMuch.statusCode).toBe(422);
    expect(tooMuch.json()).toMatchObject({ code: 'INSUFFICIENT_STOCK' });

    const stockOut = await app.inject({
      method: 'POST', url: '/api/owner/inventory/stock-out', headers: bearer(token),
      payload: { branchCode: 'KMG', materialId: 'mat-detergen', qty: 6, date: '2026-12-16', reason: 'Daily production usage', reference: 'PROD-01', note: '' },
    });
    expect(stockOut.statusCode).toBe(201);
    expect(await stockOf(token, 'mat-detergen', 'KMG')).toBe(before + 4);

    const adjust = await app.inject({
      method: 'POST', url: '/api/owner/inventory/adjust', headers: bearer(token),
      payload: { branchCode: 'KMG', materialId: 'mat-detergen', delta: -2, note: 'Stock opname' },
    });
    expect(adjust.statusCode).toBe(204);
    expect(await stockOf(token, 'mat-detergen', 'KMG')).toBe(before + 2);
  });

  it('moves stock only when an approved transfer is received', async () => {
    const token = await ownerToken(app);
    const kmgBefore = await stockOf(token, 'mat-detergen', 'KMG');
    const dgoBefore = await stockOf(token, 'mat-detergen', 'DGO');

    const create = await app.inject({
      method: 'POST', url: '/api/owner/inventory/transfers', headers: bearer(token),
      payload: { fromCode: 'KMG', toCode: 'DGO', materialId: 'mat-detergen', qty: 4, note: 'Restok Dago' },
    });
    expect(create.statusCode).toBe(201);
    expect(create.json()).toMatchObject({ id: 'TRF-0242', status: 'Pending', fromCode: 'KMG', toCode: 'DGO' });
    expect(create.json().items).toEqual([{ materialId: 'mat-detergen', qty: 4 }]);

    const wrongOrder = await app.inject({ method: 'POST', url: '/api/owner/inventory/transfers/TRF-0242/receive', headers: bearer(token) });
    expect(wrongOrder.statusCode).toBe(409);
    expect(wrongOrder.json()).toMatchObject({ code: 'INVALID_STATE' });

    const approve = await app.inject({ method: 'POST', url: '/api/owner/inventory/transfers/TRF-0242/approve', headers: bearer(token) });
    expect(approve.statusCode).toBe(200);
    expect(approve.json()).toMatchObject({ status: 'Approved', approvedBy: 'Dewi Anggraini' });
    // Stock must not move on approval.
    expect(await stockOf(token, 'mat-detergen', 'KMG')).toBe(kmgBefore);
    expect(await stockOf(token, 'mat-detergen', 'DGO')).toBe(dgoBefore);

    const receive = await app.inject({ method: 'POST', url: '/api/owner/inventory/transfers/TRF-0242/receive', headers: bearer(token) });
    expect(receive.statusCode).toBe(200);
    expect(receive.json()).toMatchObject({ status: 'Received', receivedBy: 'Dewi Anggraini' });
    expect(await stockOf(token, 'mat-detergen', 'KMG')).toBe(kmgBefore - 4);
    expect(await stockOf(token, 'mat-detergen', 'DGO')).toBe(dgoBefore + 4);

    const again = await app.inject({ method: 'POST', url: '/api/owner/inventory/transfers/TRF-0242/receive', headers: bearer(token) });
    expect(again.statusCode).toBe(409);
  });

  it('updates minimum levels and inventory settings', async () => {
    const token = await ownerToken(app);
    const res = await app.inject({
      method: 'PUT', url: '/api/owner/inventory/settings', headers: bearer(token),
      payload: { minLevels: { 'mat-detergen': 45 }, inventory: { blockNegativeStock: false } },
    });
    expect(res.statusCode).toBe(200);
    const data = res.json();
    expect(data.materials.find((m: { id: string }) => m.id === 'mat-detergen').minLevel).toBe(45);
    expect(data.settings.inventory.blockNegativeStock).toBe(false);

    // With negative stock allowed, stock-out below zero is accepted.
    const before = await stockOf(token, 'mat-plastik', 'KGD');
    const stockOut = await app.inject({
      method: 'POST', url: '/api/owner/inventory/stock-out', headers: bearer(token),
      payload: { branchCode: 'KGD', materialId: 'mat-plastik', qty: before + 2, date: '2026-12-16', reason: 'Correction', reference: '', note: '' },
    });
    expect(stockOut.statusCode).toBe(201);
    expect(await stockOf(token, 'mat-plastik', 'KGD')).toBe(-2);
  });
});
