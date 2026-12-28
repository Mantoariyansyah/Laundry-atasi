import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error.js';
import { writeAudit } from '../../lib/audit.js';
import { authOf, requireAuth, requirePermission, resolveWriteBranch } from '../../lib/auth.js';
import { addHours, combineDateWithJakartaTime, dateKey, isIsoDate, isoJakarta, jakartaDateKey } from '../../lib/dates.js';
import {
  MEMBERSHIP_TIERS,
  PAYMENT_METHODS,
  POS_WRITABLE_STAGES,
  PRODUCTION_STAGES,
  paymentMethodToDb,
  posStageIndex,
  serviceUnitFromDb,
  serviceUnitToDb,
  stageFromDb,
  stageToDb,
  tierFromDb,
  tierToDb,
} from '../../lib/enums.js';
import { nextCounter, nextId } from '../../lib/ids.js';
import { normalizePhone, round1, roundMoney, slugify } from '../../lib/numbers.js';
import { computeTotals, estimateReady, priceLine, CASHBACK_RATE } from '../../lib/pricing.js';
import { withTenant, type Tx } from '../../lib/prisma.js';
import { serializeCustomer, serializeOrder } from '../../lib/serializers.js';
import type { MembershipTier, PaymentMethod, PosDashboardSummary, ProductionStage } from '../../types/api.js';
import { applyCustomerPaymentEffects, buildReceipt, loadShiftSummary, virtualClosedShift } from './service.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dashboardQuerySchema = z.object({ date: z.string().trim().optional(), branchCode: z.string().trim().optional() });
const shiftQuerySchema = z.object({ branchCode: z.string().trim().optional() });
const shiftOpenSchema = z.object({ openingFloat: z.coerce.number().int('Modal awal harus bilangan bulat.').min(0, 'Modal awal tidak boleh negatif.'), deviceCode: z.string().trim().optional() });
const shiftCloseSchema = z.object({ countedCash: z.coerce.number().finite('Masukkan uang hitung yang valid.').min(0, 'Uang hitung tidak boleh negatif.') });
const orderIdParams = z.object({ orderId: z.string().trim().min(1) });

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Nama pelanggan minimal 2 karakter.').max(80, 'Nama terlalu panjang.'),
  phone: z
    .string()
    .trim()
    .refine((value) => {
      const length = normalizePhone(value).length;
      return length >= 9 && length <= 15;
    }, 'Masukkan nomor telepon yang valid (9–15 digit).'),
  email: z.union([z.literal(''), z.string().trim().email('Masukkan alamat email yang valid.')]).optional(),
  address: z.string().trim().max(240, 'Alamat terlalu panjang.').optional(),
  branchCode: z.string().trim().min(2).optional(),
  tier: z.enum(MEMBERSHIP_TIERS as [MembershipTier, ...MembershipTier[]]).optional(),
});

const checkoutSchema = z.object({
  customerId: z.string().nullable().optional(),
  customerName: z.string().optional(),
  customerTier: z.enum(MEMBERSHIP_TIERS as [MembershipTier, ...MembershipTier[]]).optional(),
  customerPhone: z.string().optional(),
  address: z.string().max(240).optional(),
  orderDate: z.string().optional(),
  pickupDate: z.string().optional(),
  branchCode: z.string().trim().optional(),
  items: z
    .array(z.object({ serviceId: z.string().trim().min(1), qty: z.coerce.number().positive('Jumlah harus lebih dari nol.') }))
    .min(1, 'Tambahkan minimal satu layanan.'),
  note: z.string().max(500).optional().default(''),
  paymentMethod: z.enum(PAYMENT_METHODS as [PaymentMethod, ...PaymentMethod[]]),
  cashReceived: z.coerce.number().nullable().optional(),
});

const paySchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS as [PaymentMethod, ...PaymentMethod[]]),
  cashReceived: z.coerce.number().nullable().optional(),
});

const stageSchema = z.object({ stage: z.enum(PRODUCTION_STAGES as [ProductionStage, ...ProductionStage[]]) });

async function resolvePosBranch(tx: Tx, auth: ReturnType<typeof authOf>, requested?: string): Promise<string> {
  if (auth.sessionRole !== 'owner') {
    if (!auth.branchCode) throw ApiError.forbidden('Sesi kasir tidak terikat pada cabang.');
    return auth.branchCode;
  }
  const code = (requested ?? '').trim().toUpperCase();
  const branch = code
    ? await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode: code } } })
    : await tx.branch.findFirst({ where: { tenantId: auth.tenantId }, orderBy: { branchCode: 'asc' } });
  if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${code || '(pertama)'} tidak ditemukan.`);
  return branch.branchCode;
}

export async function posRoutes(app: FastifyInstance): Promise<void> {
  /* ---------------- Dashboard ---------------- */
  app.get('/pos/dashboard', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const query = dashboardQuerySchema.parse(request.query ?? {});
    const day = query.date && isIsoDate(query.date) ? query.date : jakartaDateKey();
    const data = await withTenant(auth.tenantId, async (tx) => {
      const branchCode = await resolvePosBranch(tx, auth, query.branchCode);
      const branchOrders = await tx.order.findMany({ where: { tenantId: auth.tenantId, branchCode }, orderBy: { createdAt: 'desc' } });
      const onDay = (date: Date | null | undefined, key: string) => Boolean(date) && dateKey(date!) === key;
      const received = branchOrders.filter((order) => dateKey(order.createdAt) === day);
      const paid = branchOrders.filter((order) => order.paymentStatus === 'Paid' && onDay(order.paidAt ?? order.createdAt, day));
      const completed = branchOrders.filter((order) => order.stage === 'Completed' && onDay(order.completedAt ?? order.createdAt, day));
      const collected = paid.reduce((sum, order) => sum + order.total, 0);
      const cash = paid.filter((order) => order.paymentMethod === 'Cash').reduce((sum, order) => sum + order.total, 0);
      const qris = paid.filter((order) => order.paymentMethod === 'QRIS').reduce((sum, order) => sum + order.total, 0);
      const yesterday = new Date(new Date(`${day}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
      const previousPaid = branchOrders.filter((order) => order.paymentStatus === 'Paid' && onDay(order.paidAt ?? order.createdAt, yesterday));
      const previousCollected = previousPaid.reduce((sum, order) => sum + order.total, 0);

      const receivedIds = received.map((order) => order.id);
      const receivedItems = receivedIds.length > 0 ? await tx.orderItem.findMany({ where: { tenantId: auth.tenantId, orderId: { in: receivedIds } } }) : [];
      const itemsByOrder = new Map<string, typeof receivedItems>();
      for (const item of receivedItems) {
        const list = itemsByOrder.get(item.orderId) ?? [];
        list.push(item);
        itemsByOrder.set(item.orderId, list);
      }
      const serviceCounts = new Map<string, number>();
      for (const item of receivedItems) serviceCounts.set(item.name, (serviceCounts.get(item.name) ?? 0) + 1);
      const sortedServices = Array.from(serviceCounts.entries()).sort((a, b) => b[1] - a[1]);
      const maxCount = sortedServices[0]?.[1] ?? 1;

      const year = day.slice(0, 4);
      const monthKey = day.slice(0, 7);
      const monthlyRevenue = MONTHS.map((label, index) => {
        const key = `${year}-${String(index + 1).padStart(2, '0')}`;
        const value = branchOrders
          .filter((order) => order.paymentStatus === 'Paid' && dateKey(order.paidAt ?? order.createdAt).slice(0, 7) === key)
          .reduce((sum, order) => sum + order.total, 0);
        return { key, month: label, value, highlighted: key === monthKey };
      });

      const openShift = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode, status: 'Open' }, orderBy: { openedAt: 'desc' } });
      const monthPaid = branchOrders.filter((order) => order.paymentStatus === 'Paid' && dateKey(order.paidAt ?? order.createdAt).slice(0, 7) === monthKey).length;
      const prevMonthDate = new Date(`${monthKey}-01T00:00:00Z`);
      prevMonthDate.setUTCMonth(prevMonthDate.getUTCMonth() - 1);
      const prevMonthKey = prevMonthDate.toISOString().slice(0, 7);
      const prevMonthPaid = branchOrders.filter((order) => order.paymentStatus === 'Paid' && dateKey(order.paidAt ?? order.createdAt).slice(0, 7) === prevMonthKey).length;
      const branchEmployees = await tx.employee.findMany({ where: { tenantId: auth.tenantId, branchCode }, select: { id: true } });
      const attendance = await tx.attendance.findMany({ where: { tenantId: auth.tenantId, employeeId: { in: branchEmployees.map((e) => e.id) } } });
      const monthAttendance = attendance.filter((row) => dateKey(row.workDate).slice(0, 7) === monthKey);
      const lateCount = monthAttendance.filter((row) => row.status === 'Late').length;
      const absentCount = monthAttendance.filter((row) => row.status === 'On_leave').length;
      const presentCount = monthAttendance.filter((row) => row.status === 'Present' || row.status === 'Late').length;

      const summary: PosDashboardSummary = {
        date: day,
        receivedToday: received.length,
        paidToday: paid.length,
        completedToday: completed.length,
        collectedToday: collected,
        cashCollected: cash,
        qrisCollected: qris,
        otherCollected: Math.max(0, collected - cash - qris),
        avgTicket: paid.length > 0 ? Math.round(collected / paid.length / 100) * 100 : 0,
        yesterdayAvgTicket: previousPaid.length > 0 ? Math.round(previousCollected / previousPaid.length / 100) * 100 : 0,
        recentOrders: received.slice(0, 5).map((order) => serializeOrder(order, itemsByOrder.get(order.id) ?? [])),
        topServices: sortedServices.slice(0, 4).map(([name, tickets]) => ({ name, tickets, max: maxCount })),
        monthlyRevenue,
        shiftEndsAt: openShift ? isoJakarta(openShift.endsAt) : `${day}T16:00:00+07:00`,
        account: {
          transactionsThisMonth: monthPaid,
          monthGrowthPct: prevMonthPaid > 0 ? round1(((monthPaid - prevMonthPaid) / prevMonthPaid) * 100) : 0,
          attendanceRatePct: monthAttendance.length > 0 ? Math.round((presentCount / monthAttendance.length) * 100) : 100,
          lateCount,
          absentCount,
          actionsToday: received.length + paid.length + completed.length,
        },
      };
      return summary;
    });
    return reply.send(data);
  });

  /* ---------------- Shifts ---------------- */
  app.get('/pos/shift', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const query = shiftQuerySchema.parse(request.query ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const branchCode = await resolvePosBranch(tx, auth, query.branchCode);
      const open = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode, status: 'Open' }, orderBy: { openedAt: 'desc' } });
      const shift = open ?? (await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode }, orderBy: { openedAt: 'desc' } }));
      if (!shift) return virtualClosedShift(branchCode);
      return loadShiftSummary(tx, auth.tenantId, shift);
    });
    return reply.send(data);
  });

  app.post('/pos/shift/open', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    if (auth.sessionRole !== 'employee' || !auth.branchCode) throw new ApiError('INVALID_ROLE', 'Sesi kasir diperlukan untuk membuka shift.', 403);
    const body = shiftOpenSchema.parse(request.body ?? {});
    const branchCode = auth.branchCode;
    const data = await withTenant(auth.tenantId, async (tx) => {
      const existing = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode, status: 'Open' } });
      if (existing) throw ApiError.conflict('SHIFT_OPEN', 'Shift cabang ini masih terbuka.');
      let deviceId = auth.deviceId;
      if (body.deviceCode) {
        const device = await tx.device.findFirst({ where: { tenantId: auth.tenantId, branchCode, deviceCode: body.deviceCode, isActive: true, revokedAt: null } });
        if (!device) throw new ApiError('DEVICE_NOT_REGISTERED', 'Perangkat POS tidak terdaftar atau sudah dicabut.', 403);
        deviceId = device.id;
      }
      const now = new Date();
      const id = await nextId(tx, auth.tenantId, 'shift', 'SFT-', 3);
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(now));
      const shift = await tx.posShift.create({
        data: {
          tenantId: auth.tenantId, id, branchCode, openedByUserId: auth.userId, deviceId, cashierName: auth.name, terminal: `POS · ${branchCode} 01`,
          label: hour >= 16 ? 'Afternoon shift' : 'Morning shift', status: 'Open', openingFloat: body.openingFloat, cashDrop: 0, openedAt: now, endsAt: addHours(now, 8), dropRef: '',
        },
      });
      await tx.cashMovement.create({
        data: { tenantId: auth.tenantId, shiftId: id, kind: 'opening', label: 'Opening float', sublabel: 'Modal awal shift', amount: body.openingFloat, occurredAt: now, createdByUserId: auth.userId },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'shift.open', entityType: 'POS_SHIFT', entityId: id, after: { openingFloat: body.openingFloat, branchCode } });
      return loadShiftSummary(tx, auth.tenantId, shift);
    });
    return reply.code(201).send(data);
  });

  app.post('/pos/shift/close', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    if (auth.sessionRole !== 'employee' || !auth.branchCode) throw new ApiError('INVALID_ROLE', 'Sesi kasir diperlukan untuk menutup shift.', 403);
    const body = shiftCloseSchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const shift = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode: auth.branchCode!, status: 'Open' } });
      if (!shift) throw ApiError.conflict('SHIFT_CLOSED', 'Shift ini sudah ditutup.');
      const updated = await tx.posShift.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id: shift.id } },
        data: { status: 'Closed', countedCash: roundMoney(body.countedCash), closedAt: new Date() },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'shift.close', entityType: 'POS_SHIFT', entityId: shift.id, after: { countedCash: body.countedCash } });
      return loadShiftSummary(tx, auth.tenantId, updated);
    });
    return reply.send(data);
  });

  app.post('/pos/shift/reopen', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    if (auth.sessionRole !== 'employee' || !auth.branchCode) throw new ApiError('INVALID_ROLE', 'Sesi kasir diperlukan untuk membuka ulang shift.', 403);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const open = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode: auth.branchCode!, status: 'Open' } });
      if (open) throw ApiError.conflict('SHIFT_OPEN', 'Shift cabang ini masih terbuka.');
      const latest = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode: auth.branchCode! }, orderBy: { openedAt: 'desc' } });
      if (!latest) throw ApiError.notFound('NOT_FOUND', 'Belum ada shift untuk dibuka ulang.');
      const updated = await tx.posShift.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id: latest.id } },
        data: { status: 'Open', countedCash: null, closedAt: null },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'shift.reopen', entityType: 'POS_SHIFT', entityId: latest.id });
      return loadShiftSummary(tx, auth.tenantId, updated);
    });
    return reply.send(data);
  });

  /* ---------------- Customers ---------------- */
  app.post('/customers', { preHandler: [requireAuth, requirePermission('customers.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = customerSchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const requestedCode = body.branchCode?.trim().toUpperCase();
      let branchCode: string;
      if (auth.sessionRole === 'owner') {
        if (!requestedCode) throw ApiError.validation('Kode cabang wajib diisi.');
        branchCode = requestedCode;
      } else {
        branchCode = auth.branchCode ?? '';
        if (!branchCode) throw ApiError.forbidden('Sesi kasir tidak terikat pada cabang.');
        if (requestedCode && requestedCode !== branchCode) throw ApiError.forbidden('Kasir hanya dapat mendaftarkan pelanggan cabangnya sendiri.');
      }
      const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode } } });
      if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${branchCode} tidak ditemukan.`);
      const phone = body.phone.trim();
      const phoneNormalized = normalizePhone(phone);
      const duplicate = await tx.customer.findFirst({ where: { tenantId: auth.tenantId, phoneNormalized } });
      if (duplicate) throw ApiError.conflict('DUPLICATE_PHONE', `${duplicate.name} sudah memakai ${phone}. Pilih pelanggan tersebut.`);
      const seq = await nextCounter(tx, auth.tenantId, 'customer');
      const id = `c-${slugify(body.name)}-${seq}`;
      const now = new Date();
      const created = await tx.customer.create({
        data: {
          tenantId: auth.tenantId, id, name: body.name, phone, phoneNormalized, email: body.email?.trim() ?? '', branchCode, memberId: `${branchCode}-C-${String(seq).padStart(4, '0')}`,
          tier: tierToDb(body.tier ?? 'Non-member'), walletBalance: 0, points: 0, visits: 0, joined: now, tierSince: now, favoriteService: '—', totalSpent: 0, address: body.address?.trim() ?? '', note: '',
        },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'customer.create', entityType: 'CUSTOMER', entityId: id, after: created });
      return serializeCustomer(created);
    });
    return reply.code(201).send(data);
  });

  /* ---------------- Checkout & payment ---------------- */
  app.post('/pos/checkout', { preHandler: [requireAuth, requirePermission('orders.create', 'orders.payment')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = checkoutSchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const branchCode = resolveWriteBranch(auth, body.branchCode);
      const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode } } });
      if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${branchCode} tidak ditemukan.`);
      const shift = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode, status: 'Open' }, orderBy: { openedAt: 'desc' } });
      if (!shift) throw ApiError.conflict('SHIFT_CLOSED', 'Shift cabang ini belum dibuka atau sudah ditutup.');

      const serviceIds = Array.from(new Set(body.items.map((line) => line.serviceId)));
      const services = await tx.service.findMany({ where: { tenantId: auth.tenantId, id: { in: serviceIds } } });
      const prices = await tx.serviceBranchPrice.findMany({ where: { tenantId: auth.tenantId, branchCode, serviceId: { in: serviceIds } } });
      const serviceMap = new Map(services.map((service) => [service.id, service]));
      const priced = body.items.map((line) => {
        const service = serviceMap.get(line.serviceId);
        if (!service) throw ApiError.notFound('SERVICE_NOT_FOUND', `Layanan ${line.serviceId} tidak ditemukan.`);
        if (!service.active) throw new ApiError('SERVICE_INACTIVE', `${service.name} tidak tersedia untuk pesanan baru.`, 422);
        const override = prices.find((price) => price.serviceId === service.id)?.price;
        return priceLine(
          {
            id: service.id, name: service.name, category: service.categoryName, price: service.price, unit: serviceUnitFromDb(service.unit), minQty: Number(service.minQty),
            turnaround: service.turnaround, turnaroundDays: service.turnaroundDays, override,
          },
          line.qty,
          branchCode,
        );
      });

      const customer = body.customerId ? await tx.customer.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: body.customerId } } }) : null;
      if (body.customerId && !customer) throw ApiError.notFound('NOT_FOUND', 'Pelanggan tidak ditemukan.');
      const tier: MembershipTier = customer ? tierFromDb(customer.tier) : (body.customerTier ?? 'Non-member');
      const totals = computeTotals(priced, tier);
      const methodDb = paymentMethodToDb(body.paymentMethod);
      let cashReceived: number | null = null;
      let change: number | null = 0;
      if (methodDb === 'Cash') {
        const received = roundMoney(body.cashReceived ?? 0);
        if (received < totals.total) throw new ApiError('INSUFFICIENT_CASH', `Uang tunai kurang Rp ${(totals.total - received).toLocaleString('id-ID')}.`, 422);
        cashReceived = received;
        change = roundMoney(received - totals.total);
      } else if (methodDb === 'Customer_wallet') {
        if (!customer) throw new ApiError('WALLET_UNAVAILABLE', 'Pembayaran saldo membutuhkan pelanggan terdaftar.', 422);
        if (customer.walletBalance < totals.total) throw new ApiError('INSUFFICIENT_WALLET', 'Saldo pelanggan tidak cukup.', 422);
      }

      const now = new Date();
      const createdAt = body.orderDate && isIsoDate(body.orderDate) ? combineDateWithJakartaTime(body.orderDate, now) : now;
      const estimate = estimateReady(priced, createdAt);
      const readyAt = body.pickupDate && isIsoDate(body.pickupDate) ? new Date(`${body.pickupDate}T14:00:00+07:00`) : (estimate?.readyAt ?? createdAt);
      const orderId = await nextId(tx, auth.tenantId, 'order', 'ORD-', 0);
      const created = await tx.order.create({
        data: {
          tenantId: auth.tenantId, id: orderId, branchCode, customerId: customer?.id ?? null, shiftId: shift.id, createdByUserId: auth.userId, cashierName: auth.name,
          customerName: customer?.name ?? 'Walk-in customer', customerTier: tierToDb(tier), customerPhone: customer?.phone ?? '—', address: body.address?.trim() || customer?.address || '',
          note: body.note, subtotal: totals.subtotal, discount: totals.discount, total: totals.total, paymentMethod: methodDb, paymentStatus: 'Paid', stage: 'Received',
          cashReceived, change, cashback: totals.cashback, createdAt, readyAt, paidAt: now, terminal: shift.terminal,
        },
      });
      await tx.orderItem.createMany({
        data: priced.map((item) => ({
          tenantId: auth.tenantId, orderId, serviceId: item.serviceId, name: item.name, category: item.category, qty: item.qty, unit: serviceUnitToDb(item.unit), unitPrice: item.unitPrice, total: item.total, turnaround: item.turnaround,
        })),
      });
      await applyCustomerPaymentEffects(tx, auth.tenantId, created, auth.userId);
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'order.checkout', entityType: 'ORDER', entityId: orderId, after: { total: created.total, paymentMethod: created.paymentMethod } });
      const receipt = await buildReceipt(tx, auth.tenantId, orderId);
      if (!receipt) throw ApiError.notFound('NOT_FOUND', 'Struk tidak ditemukan.');
      return receipt;
    });
    return reply.code(201).send(data);
  });

  app.post('/pos/orders/:orderId/pay', { preHandler: [requireAuth, requirePermission('orders.payment')] }, async (request, reply) => {
    const auth = authOf(request);
    const { orderId } = orderIdParams.parse(request.params ?? {});
    const body = paySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const order = await tx.order.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } } });
      if (!order) throw ApiError.notFound('NOT_FOUND', `Pesanan #${orderId} tidak ditemukan.`);
      if (auth.sessionRole !== 'owner' && order.branchCode !== auth.branchCode) throw ApiError.notFound('NOT_FOUND', `Pesanan #${orderId} tidak ditemukan.`);
      if (order.paymentStatus === 'Paid') throw ApiError.conflict('ALREADY_PAID', `Pesanan #${orderId} sudah dibayar.`);
      const shift = await tx.posShift.findFirst({ where: { tenantId: auth.tenantId, branchCode: order.branchCode, status: 'Open' }, orderBy: { openedAt: 'desc' } });
      if (!shift) throw ApiError.conflict('SHIFT_CLOSED', 'Shift cabang ini belum dibuka atau sudah ditutup.');
      const methodDb = paymentMethodToDb(body.paymentMethod);
      let cashReceived: number | null = null;
      let change = 0;
      const customer = order.customerId ? await tx.customer.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: order.customerId } } }) : null;
      if (methodDb === 'Cash') {
        const received = roundMoney(body.cashReceived ?? 0);
        if (received < order.total) throw new ApiError('INSUFFICIENT_CASH', `Uang tunai kurang Rp ${(order.total - received).toLocaleString('id-ID')}.`, 422);
        cashReceived = received;
        change = roundMoney(received - order.total);
      } else if (methodDb === 'Customer_wallet') {
        if (!customer) throw new ApiError('WALLET_UNAVAILABLE', 'Pembayaran saldo membutuhkan pelanggan terdaftar.', 422);
        if (customer.walletBalance < order.total) throw new ApiError('INSUFFICIENT_WALLET', 'Saldo pelanggan tidak cukup.', 422);
      }
      const tier = tierFromDb(order.customerTier);
      const cashback = tier === 'Non-member' ? 0 : roundMoney(order.total * CASHBACK_RATE[tier]);
      const now = new Date();
      const updated = await tx.order.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } },
        data: { paymentMethod: methodDb, paymentStatus: 'Paid', paidAt: now, cashReceived, change, cashback, cashierName: auth.name, terminal: shift.terminal, shiftId: shift.id },
      });
      await applyCustomerPaymentEffects(tx, auth.tenantId, updated, auth.userId);
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'order.pay', entityType: 'ORDER', entityId: orderId, after: { paymentMethod: methodDb, total: updated.total } });
      const receipt = await buildReceipt(tx, auth.tenantId, orderId);
      if (!receipt) throw ApiError.notFound('NOT_FOUND', 'Struk tidak ditemukan.');
      return receipt;
    });
    return reply.send(data);
  });

  /* ---------------- Stage & order detail ---------------- */
  app.patch('/pos/orders/:orderId/stage', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    if (auth.sessionRole === 'owner' && !auth.permissions.has('orders.stage')) throw ApiError.forbidden('Anda tidak memiliki izin untuk tindakan ini.');
    const { orderId } = orderIdParams.parse(request.params ?? {});
    const body = stageSchema.parse(request.body ?? {});
    if (!POS_WRITABLE_STAGES.includes(body.stage)) throw new ApiError('INVALID_STAGE', 'Tahap tersebut tidak tersedia di papan POS.', 422);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const order = await tx.order.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } } });
      if (!order || (auth.sessionRole !== 'owner' && order.branchCode !== auth.branchCode)) throw ApiError.notFound('NOT_FOUND', `Pesanan #${orderId} tidak ditemukan.`);
      const current = stageFromDb(order.stage);
      if (current === body.stage) {
        const items = await tx.orderItem.findMany({ where: { tenantId: auth.tenantId, orderId } });
        return serializeOrder(order, items);
      }
      if (posStageIndex(body.stage) <= posStageIndex(current)) throw new ApiError('INVALID_STAGE', 'Pesanan hanya dapat maju ke tahap berikutnya.', 422);
      const updated = await tx.order.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } },
        data: { stage: stageToDb(body.stage), completedAt: body.stage === 'Completed' ? new Date() : null },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'order.stage', entityType: 'ORDER', entityId: orderId, before: { stage: current }, after: { stage: body.stage } });
      const items = await tx.orderItem.findMany({ where: { tenantId: auth.tenantId, orderId } });
      return serializeOrder(updated, items);
    });
    return reply.send(data);
  });

  app.get('/orders/:orderId', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const { orderId } = orderIdParams.parse(request.params ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const order = await tx.order.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } } });
      if (!order || (auth.sessionRole !== 'owner' && order.branchCode !== auth.branchCode)) throw ApiError.notFound('NOT_FOUND', `Pesanan #${orderId} tidak ditemukan.`);
      const items = await tx.orderItem.findMany({ where: { tenantId: auth.tenantId, orderId } });
      return serializeOrder(order, items);
    });
    return reply.send(data);
  });

  /* ---------------- Receipts ---------------- */
  app.get('/pos/receipts/latest', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const branchFilter = auth.sessionRole === 'owner' ? {} : { branchCode: auth.branchCode ?? '' };
      const order = await tx.order.findFirst({ where: { tenantId: auth.tenantId, ...branchFilter, paymentStatus: 'Paid' }, orderBy: { createdAt: 'desc' } });
      if (!order) return null;
      return buildReceipt(tx, auth.tenantId, order.id);
    });
    return reply.send(data);
  });

  app.get('/pos/receipts/:orderId', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const { orderId } = orderIdParams.parse(request.params ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const order = await tx.order.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } } });
      if (!order || (auth.sessionRole !== 'owner' && order.branchCode !== auth.branchCode)) return null;
      return buildReceipt(tx, auth.tenantId, orderId);
    });
    return reply.send(data);
  });
}
