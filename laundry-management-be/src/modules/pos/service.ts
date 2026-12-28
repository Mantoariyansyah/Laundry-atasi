import { ApiError } from '../../lib/api-error.js';
import { isoJakarta, isoJakartaOrNull } from '../../lib/dates.js';
import { paymentMethodFromDb } from '../../lib/enums.js';
import type { Tx } from '../../lib/prisma.js';
import { round1 } from '../../lib/numbers.js';
import { serializeBranch, serializeCustomer, serializeOrder } from '../../lib/serializers.js';
import type { PosShiftSummary, ReceiptSnapshot } from '../../types/api.js';
import type { Order as OrderRow, PosShift as PosShiftRow } from '../../generated/prisma/client.js';

/** Computes expected cash: opening float + paid Cash orders in the shift + signed non-sale cash movements. */
export function computeExpectedCash(openingFloat: number, cashOrderTotal: number, cashMovements: { kind: string; amount: number }[]): number {
  const adjustments = cashMovements
    .filter((movement) => movement.kind === 'cash_drop' || movement.kind === 'adjustment')
    .reduce((sum, movement) => sum + movement.amount, 0);
  return openingFloat + cashOrderTotal + adjustments;
}

export async function loadShiftSummary(tx: Tx, tenantId: string, shift: PosShiftRow): Promise<PosShiftSummary> {
  const orders = await tx.order.findMany({ where: { tenantId, shiftId: shift.id } });
  const movements = await tx.cashMovement.findMany({ where: { tenantId, shiftId: shift.id }, orderBy: { occurredAt: 'asc' } });
  const paid = orders.filter((order) => order.paymentStatus === 'Paid');
  const collected = paid.reduce((sum, order) => sum + order.total, 0);
  const cashOrders = paid.filter((order) => order.paymentMethod === 'Cash').reduce((sum, order) => sum + order.total, 0);
  const expectedCash = computeExpectedCash(
    shift.openingFloat,
    cashOrders,
    movements.map((movement) => ({ kind: movement.kind, amount: movement.amount })),
  );
  const methods = ['Cash', 'QRIS', 'Debit / Transfer', 'Customer wallet'] as const;
  const sales = methods.map((method) => {
    const rows = paid.filter((order) => paymentMethodFromDb(order.paymentMethod) === method);
    const amount = rows.reduce((sum, order) => sum + order.total, 0);
    return {
      method,
      label: method,
      amount,
      tickets: rows.length,
      sharePct: collected > 0 ? Math.round((amount / collected) * 100) : 0,
      note: '',
    };
  });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const dailyRows = await tx.order.findMany({ where: { tenantId, branchCode: shift.branchCode, paymentStatus: 'Paid', shiftId: shift.id } });
  const dailyRevenue = dailyRows.reduce((sum, order) => sum + order.total, 0);
  void today;

  return {
    shiftId: shift.id,
    status: shift.status,
    countedCash: shift.countedCash,
    closedAt: isoJakartaOrNull(shift.closedAt),
    cashMovements: movements.map((movement) => ({
      id: movement.id,
      label: movement.label,
      sublabel: movement.sublabel,
      amount: movement.amount,
      time: isoJakarta(movement.occurredAt),
    })),
    sales,
    collected,
    paidTickets: paid.length,
    awaitingTickets: orders.filter((order) => order.paymentStatus === 'Unpaid').length,
    expectedCash,
    openingFloat: shift.openingFloat,
    dailyRevenue,
    cashDrop: shift.cashDrop,
    openedAt: isoJakarta(shift.openedAt),
    endsAt: isoJakarta(shift.endsAt),
    label: shift.label,
    cashier: shift.cashierName,
    terminal: shift.terminal,
    branchCode: shift.branchCode,
    dropTime: isoJakarta(shift.cashDropTime ?? shift.openedAt),
    dropRef: shift.dropRef,
  };
}

export function virtualClosedShift(branchCode: string, cashier = 'Belum ada shift') {
  const now = new Date();
  return {
    shiftId: '',
    status: 'Closed' as const,
    countedCash: null,
    closedAt: null,
    cashMovements: [],
    sales: [],
    collected: 0,
    paidTickets: 0,
    awaitingTickets: 0,
    expectedCash: 0,
    openingFloat: 0,
    dailyRevenue: 0,
    cashDrop: 0,
    openedAt: isoJakarta(now),
    endsAt: isoJakarta(now),
    label: 'Morning shift',
    cashier,
    terminal: `POS · ${branchCode} 01`,
    branchCode,
    dropTime: isoJakarta(now),
    dropRef: '',
  } satisfies PosShiftSummary;
}

/**
 * Applies payment effects to a customer: wallet balance, cashback, points, visits, last visit and total spent,
 * writing wallet/point ledgers in the same transaction.
 */
export async function applyCustomerPaymentEffects(
  tx: Tx,
  tenantId: string,
  order: Pick<OrderRow, 'id' | 'customerId' | 'total' | 'paymentMethod' | 'cashback'>,
  actorUserId: string,
): Promise<void> {
  if (!order.customerId) return;
  const customer = await tx.customer.findUnique({ where: { tenantId_id: { tenantId, id: order.customerId } } });
  if (!customer) return;
  const now = new Date();
  let balance = customer.walletBalance;
  const isWallet = order.paymentMethod === 'Customer_wallet';
  if (isWallet) {
    if (balance < order.total) throw new ApiError('INSUFFICIENT_WALLET', 'Saldo pelanggan tidak cukup.', 422);
    balance -= order.total;
    await tx.walletTransaction.create({
      data: { tenantId, customerId: customer.id, orderId: order.id, type: 'payment', amount: -order.total, balanceAfter: balance, note: 'Pembayaran pesanan', createdByUserId: actorUserId },
    });
  }
  if (order.cashback > 0) {
    balance += order.cashback;
    await tx.walletTransaction.create({
      data: { tenantId, customerId: customer.id, orderId: order.id, type: 'cashback', amount: order.cashback, balanceAfter: balance, note: 'Cashback membership', createdByUserId: actorUserId },
    });
  }
  const pointsEarn = Math.floor(order.total / 1000);
  let nextPoints = customer.points;
  if (pointsEarn > 0) {
    nextPoints += pointsEarn;
    await tx.pointLedger.create({
      data: { tenantId, customerId: customer.id, orderId: order.id, delta: pointsEarn, reason: 'order_earn', balanceAfter: nextPoints, createdByUserId: actorUserId },
    });
  }
  await tx.customer.update({
    where: { tenantId_id: { tenantId, id: customer.id } },
    data: { walletBalance: balance, points: nextPoints, visits: customer.visits + 1, lastVisit: now, totalSpent: customer.totalSpent + order.total },
  });
}

export async function buildReceipt(tx: Tx, tenantId: string, orderId: string): Promise<ReceiptSnapshot | null> {
  const order = await tx.order.findUnique({ where: { tenantId_id: { tenantId, id: orderId } } });
  if (!order) return null;
  const items = await tx.orderItem.findMany({ where: { tenantId, orderId } });
  const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId, branchCode: order.branchCode } } });
  const customer = order.customerId ? await tx.customer.findUnique({ where: { tenantId_id: { tenantId, id: order.customerId } } }) : null;
  if (!branch) return null;
  return {
    order: serializeOrder(order, items),
    branch: serializeBranch(branch),
    customer: customer ? serializeCustomer(customer) : null,
  };
}

export function roundShare(part: number, total: number): number {
  return total > 0 ? round1((part / total) * 100) : 0;
}
