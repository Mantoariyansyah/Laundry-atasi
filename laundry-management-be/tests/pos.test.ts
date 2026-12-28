import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { bearer, cashierToken, closeTestDb, createTestApp, ownerToken, resetDatabase } from './helpers/app';

describe('POS flow', () => {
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

  it('returns the branch dashboard for a date with real order aggregates and monthly revenue', async () => {
    const token = await cashierToken(app, 'KMG');
    const res = await app.inject({ method: 'GET', url: '/api/pos/dashboard?date=2026-12-16', headers: bearer(token) });
    expect(res.statusCode).toBe(200);
    const data = res.json();
    expect(data).toMatchObject({ date: '2026-12-16', receivedToday: 4, paidToday: 4, collectedToday: 157250, cashCollected: 82500, qrisCollected: 74750 });
    expect(data.recentOrders).toHaveLength(4);
    expect(data.monthlyRevenue).toHaveLength(12);
    expect(data.monthlyRevenue.find((row: { highlighted: boolean }) => row.highlighted)?.key).toBe('2026-12');
    expect(data.topServices[0].name).toBe('Cuci Kering Lipat');
  });

  it('computes shift summary from orders and cash movements (expected cash is derived)', async () => {
    const token = await cashierToken(app, 'KMG');
    const res = await app.inject({ method: 'GET', url: '/api/pos/shift', headers: bearer(token) });
    expect(res.statusCode).toBe(200);
    const shift = res.json();
    expect(shift).toMatchObject({ shiftId: 'SFT-024', status: 'Open', openingFloat: 500000, cashDrop: 350000, expectedCash: 232500, paidTickets: 4, collected: 157250 });
    expect(shift.cashMovements.length).toBe(2);
    expect(shift.expectedCash).toBe(500000 + 82500 - 350000);
  });

  it('checks out a cash order: server re-prices, creates ORD-2494 and raises expected cash', async () => {
    const token = await cashierToken(app, 'KMG');
    const res = await app.inject({
      method: 'POST',
      url: '/api/pos/checkout',
      headers: bearer(token),
      payload: {
        customerId: null, customerName: 'Walk-in customer', customerTier: 'Non-member', customerPhone: '—', address: '', orderDate: '2026-12-16', pickupDate: '2026-12-18',
        branchCode: 'KMG', items: [{ serviceId: 'svc-001', qty: 2, unitPrice: 1, total: 1 }], note: '', paymentMethod: 'Cash', cashReceived: 20000, cashier: 'Palsu',
      },
    });
    expect(res.statusCode).toBe(201);
    const receipt = res.json();
    expect(receipt.order).toMatchObject({ id: 'ORD-2494', branchCode: 'KMG', subtotal: 15000, total: 15000, paymentMethod: 'Cash', cashReceived: 20000, change: 5000, cashier: 'Siti Aminah', paymentStatus: 'Paid' });
    expect(receipt.order.items[0]).toMatchObject({ serviceId: 'svc-001', unitPrice: 7500, total: 15000, qty: 2 });
    expect(receipt.branch.code).toBe('KMG');

    const shift = await app.inject({ method: 'GET', url: '/api/pos/shift', headers: bearer(token) });
    expect(shift.json().expectedCash).toBe(232500 + 15000);
  });

  it('rejects cash shortfall, empty tickets, inactive services and a mismatched cashier branch', async () => {
    const token = await cashierToken(app, 'KMG');
    const cashShort = await app.inject({
      method: 'POST', url: '/api/pos/checkout', headers: bearer(token),
      payload: { branchCode: 'KMG', items: [{ serviceId: 'svc-001', qty: 2 }], paymentMethod: 'Cash', cashReceived: 1000 },
    });
    expect(cashShort.statusCode).toBe(422);
    expect(cashShort.json()).toMatchObject({ code: 'INSUFFICIENT_CASH' });

    const empty = await app.inject({ method: 'POST', url: '/api/pos/checkout', headers: bearer(token), payload: { branchCode: 'KMG', items: [], paymentMethod: 'QRIS' } });
    expect(empty.statusCode).toBe(422);
    expect(empty.json()).toMatchObject({ code: 'VALIDATION' });

    const inactive = await app.inject({ method: 'POST', url: '/api/pos/checkout', headers: bearer(token), payload: { branchCode: 'KMG', items: [{ serviceId: 'svc-009', qty: 1 }], paymentMethod: 'QRIS' } });
    expect(inactive.statusCode).toBe(422);
    expect(inactive.json()).toMatchObject({ code: 'SERVICE_INACTIVE' });

    const otherBranch = await app.inject({ method: 'POST', url: '/api/pos/checkout', headers: bearer(token), payload: { branchCode: 'MTG', items: [{ serviceId: 'svc-001', qty: 2 }], paymentMethod: 'QRIS' } });
    expect(otherBranch.statusCode).toBe(403);
  });

  it('pays with customer wallet: debits balance, credits cashback and writes wallet/point ledgers', async () => {
    const token = await cashierToken(app, 'KMG');
    const res = await app.inject({
      method: 'POST', url: '/api/pos/checkout', headers: bearer(token),
      payload: { customerId: 'c-sarah', branchCode: 'KMG', items: [{ serviceId: 'svc-004', qty: 2 }], paymentMethod: 'Customer wallet', orderDate: '2026-12-16', pickupDate: '2026-12-19' },
    });
    expect(res.statusCode).toBe(201);
    const receipt = res.json();
    expect(receipt.order).toMatchObject({ total: 50000, cashback: 1000, paymentMethod: 'Customer wallet', customerTier: 'Member' });
    const customers = await app.inject({ method: 'GET', url: '/api/customers', headers: bearer(token) });
    const sarah = (customers.json() as { id: string; walletBalance: number; points: number; visits: number }[]).find((c) => c.id === 'c-sarah')!;
    expect(sarah.walletBalance).toBe(180000 - 50000 + 1000);
    expect(sarah.points).toBe(890 + 50);
    expect(sarah.visits).toBe(12);
  });

  it('opens and closes a shift, enforcing one open shift per branch', async () => {
    const owner = await ownerToken(app);
    const token = await cashierToken(app, 'KMG');

    const secondOpen = await app.inject({ method: 'POST', url: '/api/pos/shift/open', headers: bearer(token), payload: { openingFloat: 100000 } });
    expect(secondOpen.statusCode).toBe(409);
    expect(secondOpen.json()).toMatchObject({ code: 'SHIFT_OPEN' });

    // Cashier DGO currently has a closed shift and can open a new one.
    const dgo = await cashierToken(app, 'DGO');
    const open = await app.inject({ method: 'POST', url: '/api/pos/shift/open', headers: bearer(dgo), payload: { openingFloat: 250000 } });
    expect(open.statusCode).toBe(201);
    expect(open.json()).toMatchObject({ status: 'Open', openingFloat: 250000, branchCode: 'DGO' });
    expect(open.json().shiftId).toBe('SFT-025');

    const close = await app.inject({ method: 'POST', url: '/api/pos/shift/close', headers: bearer(dgo), payload: { countedCash: 260000 } });
    expect(close.statusCode).toBe(200);
    expect(close.json()).toMatchObject({ status: 'Closed', countedCash: 260000 });

    const ownerShift = await app.inject({ method: 'GET', url: '/api/pos/shift?branchCode=KMG', headers: bearer(owner) });
    expect(ownerShift.statusCode).toBe(200);
    expect(ownerShift.json().shiftId).toBe('SFT-024');
  });

  it('registers a customer with normalized unique phone and rejects duplicates', async () => {
    const token = await cashierToken(app, 'KMG');
    const created = await app.inject({
      method: 'POST', url: '/api/customers', headers: bearer(token),
      payload: { name: 'Pelanggan Baru', phone: '0812-0000-1111', email: '', address: 'Jl. Baru 1', tier: 'Non-member' },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ name: 'Pelanggan Baru', branchCode: 'KMG', tier: 'Non-member', memberId: 'KMG-C-0603' });

    const duplicate = await app.inject({ method: 'POST', url: '/api/customers', headers: bearer(token), payload: { name: 'Pelanggan Lain', phone: '081200001111' } });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ code: 'DUPLICATE_PHONE' });

    const otherBranch = await app.inject({ method: 'POST', url: '/api/customers', headers: bearer(token), payload: { name: 'Cabang Lain', phone: '0812-0000-2222', branchCode: 'DGO' } });
    expect(otherBranch.statusCode).toBe(403);
  });

  it('moves POS stages forward only and completes with completedAt', async () => {
    const token = await cashierToken(app, 'KMG');
    const forward = await app.inject({ method: 'PATCH', url: '/api/pos/orders/ORD-2491/stage', headers: bearer(token), payload: { stage: 'Packing' } });
    expect(forward.statusCode).toBe(200);
    expect(forward.json().stage).toBe('Packing');

    const backward = await app.inject({ method: 'PATCH', url: '/api/pos/orders/ORD-2491/stage', headers: bearer(token), payload: { stage: 'Washing' } });
    expect(backward.statusCode).toBe(422);
    expect(backward.json()).toMatchObject({ code: 'INVALID_STAGE' });

    const invalid = await app.inject({ method: 'PATCH', url: '/api/pos/orders/ORD-2491/stage', headers: bearer(token), payload: { stage: 'Sorting' } });
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json()).toMatchObject({ code: 'INVALID_STAGE' });

    const done = await app.inject({ method: 'PATCH', url: '/api/pos/orders/ORD-2491/stage', headers: bearer(token), payload: { stage: 'Completed' } });
    expect(done.statusCode).toBe(200);
    expect(done.json().stage).toBe('Completed');
    expect(done.json().completedAt).toBeTruthy();
  });
});
