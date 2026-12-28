import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error.js';
import { writeAudit } from '../../lib/audit.js';
import { authOf, requireAuth, requireOwner, requirePermission } from '../../lib/auth.js';
import { dateKey, isIsoDate, toDateColumn } from '../../lib/dates.js';
import { MATERIAL_UNITS, PRODUCTION_STAGES, SERVICE_UNITS, serviceUnitToDb, stageFromDb, stageToDb } from '../../lib/enums.js';
import { nextId } from '../../lib/ids.js';
import { roundMoney } from '../../lib/numbers.js';
import { hashPin, PIN_PATTERN, verifyPin } from '../../lib/password.js';
import { withTenant, type Tx } from '../../lib/prisma.js';
import {
  serializeBranch,
  serializeEmployee,
  serializeExpense,
  serializeOrder,
  serializePayroll,
  serializeService,
  serializeSettings,
  EMPTY_BRANCH_STATS,
} from '../../lib/serializers.js';
import { PERMISSION_DEFINITIONS } from '../../lib/permissions.js';
import { computeDashboardSummary, computeFinanceData, computeReports, normalizeOwnerRange } from '../finance/service.js';

const rangeQuerySchema = z.object({
  scope: z.string().trim().min(1).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

const codeParamSchema = z.object({ code: z.string().trim().min(1) });
const idParamSchema = z.object({ id: z.string().trim().min(1) });
const roleParamSchema = z.object({ roleKey: z.enum(['owner', 'branch_manager', 'senior_cashier', 'cashier']) });

const pinBodySchema = z.object({ pin: z.string().trim().regex(PIN_PATTERN, 'PIN harus 4 digit angka.') });

const branchBodySchema = z.object({
  name: z.string().trim().min(3, 'Nama cabang minimal 3 karakter.'),
  code: z.string().trim().regex(/^[A-Za-z]{2,4}$/, 'Gunakan 2–4 huruf untuk kode cabang.'),
  city: z.string().trim().min(2, 'Nama kota minimal 2 karakter.'),
  address: z.string().trim().min(6, 'Alamat minimal 6 karakter.'),
  phone: z.string().trim().min(6, 'Nomor telepon minimal 6 karakter.'),
  manager: z.string().trim().min(3, 'Nama manajer minimal 3 karakter.'),
  openHours: z.string().trim().min(5, 'Jam buka minimal 5 karakter.'),
  pin: z.string().trim().regex(PIN_PATTERN, 'PIN kasir harus 4 digit angka.'),
});

const recipeLineSchema = z.object({
  materialId: z.string().trim().min(1),
  qtyPerKg: z.coerce.number().positive('Jumlah resep harus lebih dari nol.'),
  unit: z.enum(MATERIAL_UNITS),
});

const serviceBodySchema = z.object({
  name: z.string().trim().min(2, 'Nama layanan minimal 2 karakter.'),
  category: z.string().trim().min(1, 'Pilih kategori.'),
  price: z.coerce.number().positive('Harga harus lebih dari nol.'),
  unit: z.enum(SERVICE_UNITS),
  minQty: z.coerce.number().positive('Jumlah minimum harus lebih dari nol.'),
  turnaround: z.string().trim().min(2, 'Estimasi waktu minimal 2 karakter.'),
  turnaroundDays: z.coerce.number().int().min(0),
  description: z.string().trim().max(500).optional().default(''),
  active: z.boolean().optional().default(true),
  recipe: z.array(recipeLineSchema).optional().default([]),
});

const pricingBodySchema = z.object({ overrides: z.record(z.string(), z.coerce.number()) });
const categoryBodySchema = z.object({ name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter.').max(40, 'Nama kategori maksimal 40 karakter.') });

const employeeBodySchema = z.object({
  name: z.string().trim().min(2, 'Nama karyawan minimal 2 karakter.'),
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  phone: z.string().trim().min(6, 'Nomor telepon minimal 6 karakter.'),
  branchCode: z.string().trim().min(2),
  role: z.string().trim().min(2),
  shift: z.string().trim().min(2),
});

const expenseBodySchema = z.object({
  label: z.string().trim().min(1, 'Label pengeluaran wajib diisi.'),
  category: z.string().trim().min(2, 'Kategori wajib diisi.'),
  amount: z.coerce.number().positive('Nominal harus lebih dari nol.'),
  branchCode: z.string().trim().nullable().optional(),
  date: z.string().trim().refine(isIsoDate, 'Tanggal tidak valid.'),
  note: z.string().trim().max(240).optional().default(''),
});

const settingsPatchSchema = z.object({
  businessName: z.string().trim().min(2, 'Nama bisnis minimal 2 karakter.').optional(),
  ownerName: z.string().trim().min(2, 'Nama pemilik minimal 2 karakter.').optional(),
  ownerEmail: z.string().trim().email('Masukkan alamat email yang valid.').optional(),
  ownerPhone: z.string().trim().min(8, 'Nomor telepon minimal 8 karakter.').optional(),
  address: z.string().trim().min(8, 'Alamat minimal 8 karakter.').optional(),
  timezone: z.string().trim().min(1).optional(),
  currency: z.string().trim().min(1).optional(),
  dailySummary: z.boolean().optional(),
  lowStockAlert: z.boolean().optional(),
  newTransferRequest: z.boolean().optional(),
  payrollReminder: z.boolean().optional(),
  whatsapp: z
    .object({ orderReceived: z.boolean().optional(), orderReady: z.boolean().optional(), paymentReceipt: z.boolean().optional(), pickupReminder: z.boolean().optional() })
    .optional(),
  inventory: z
    .object({ lowStockOwner: z.boolean().optional(), lowStockManager: z.boolean().optional(), transferApproval: z.boolean().optional(), blockNegativeStock: z.boolean().optional() })
    .optional(),
});

const rolePermissionsSchema = z.object({ permissions: z.record(z.string(), z.boolean()) });

export async function loadSerializedSettings(tx: Tx, tenantId: string) {
  const settings = await tx.settings.findUnique({ where: { tenantId } });
  const roles = await tx.role.findMany({ where: { tenantId }, orderBy: { key: 'asc' } });
  const rolePermissions = await tx.rolePermission.findMany({ where: { tenantId } });
  const users = await tx.user.findMany({ where: { tenantId }, select: { roleKey: true } });
  if (!settings) throw ApiError.notFound('SETTINGS_NOT_FOUND', 'Pengaturan bisnis belum tersedia.');
  const counts: Record<string, number> = {};
  for (const user of users) counts[user.roleKey] = (counts[user.roleKey] ?? 0) + 1;
  const orderedRoles = ['owner', 'branch_manager', 'senior_cashier', 'cashier']
    .map((key) => roles.find((role) => role.key === key))
    .filter((role): role is (typeof roles)[number] => Boolean(role));
  return serializeSettings(settings, orderedRoles, rolePermissions, counts);
}

export async function ownerRoutes(app: FastifyInstance): Promise<void> {
  /* ---------------- Dashboard, finance, reports, expenses ---------------- */

  app.get('/owner/dashboard', { preHandler: [requireAuth, requireOwner, requirePermission('dashboard.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const query = rangeQuerySchema.parse(request.query ?? {});
    const range = normalizeOwnerRange(query.from, query.to);
    const data = await withTenant(auth.tenantId, (tx) => computeDashboardSummary(tx, auth.tenantId, query.scope ?? 'ALL', range.from, range.to));
    return reply.send(data);
  });

  app.get('/owner/finance', { preHandler: [requireAuth, requireOwner, requirePermission('finance.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const query = rangeQuerySchema.parse(request.query ?? {});
    const range = normalizeOwnerRange(query.from, query.to);
    const data = await withTenant(auth.tenantId, (tx) => computeFinanceData(tx, auth.tenantId, query.scope ?? 'ALL', range.from, range.to));
    return reply.send(data);
  });

  app.get('/owner/reports', { preHandler: [requireAuth, requireOwner, requirePermission('reports.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const query = rangeQuerySchema.parse(request.query ?? {});
    const range = normalizeOwnerRange(query.from, query.to);
    const data = await withTenant(auth.tenantId, (tx) => computeReports(tx, auth.tenantId, query.scope ?? 'ALL', range.from, range.to));
    return reply.send(data);
  });

  app.post('/owner/finance/expenses', { preHandler: [requireAuth, requireOwner, requirePermission('finance.expense')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = expenseBodySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      if (body.branchCode) {
        const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode: body.branchCode.trim().toUpperCase() } } });
        if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${body.branchCode} tidak ditemukan.`);
      }
      const id = await nextId(tx, auth.tenantId, 'expense', 'EXP-', 3);
      const created = await tx.expense.create({
        data: {
          tenantId: auth.tenantId, id, branchCode: body.branchCode ? body.branchCode.trim().toUpperCase() : null, label: body.label, category: body.category,
          amount: roundMoney(body.amount), expenseDate: toDateColumn(body.date), note: body.note, recordedByUserId: auth.userId,
        },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'expense.create', entityType: 'EXPENSE', entityId: id, after: created });
      return serializeExpense(created, auth.name);
    });
    return reply.code(201).send(data);
  });

  /* ---------------- Branches ---------------- */

  app.post('/owner/branches', { preHandler: [requireAuth, requireOwner, requirePermission('settings.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = branchBodySchema.parse(request.body ?? {});
    const code = body.code.trim().toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      const existing = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode: code } } });
      if (existing) throw ApiError.conflict('CONFLICT', `Kode cabang ${code} sudah dipakai.`);
      const branches = await tx.branch.findMany({ where: { tenantId: auth.tenantId } });
      if (branches.some((branch) => verifyPin(body.pin, branch.branchPinHash))) {
        throw ApiError.conflict('CONFLICT', `PIN ${body.pin} sudah dipakai cabang lain.`);
      }
      const now = new Date();
      const branch = await tx.branch.create({
        data: {
          tenantId: auth.tenantId, branchCode: code, name: body.name, city: body.city, address: body.address, phone: body.phone, openHours: body.openHours, manager: body.manager,
          branchPinHash: hashPin(body.pin), pinUpdatedByUserId: auth.userId, pinUpdatedAt: now, status: 'Open', openedAt: toDateColumn(dateKey(now)),
        },
      });
      const materials = await tx.material.findMany({ where: { tenantId: auth.tenantId }, select: { id: true } });
      if (materials.length > 0) {
        await tx.materialStock.createMany({ data: materials.map((material) => ({ tenantId: auth.tenantId, materialId: material.id, branchCode: code, qty: 0 })) });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'branch.create', entityType: 'BRANCH', entityId: code, after: { ...branch, branchPinHash: undefined } });
      return serializeBranch(branch, EMPTY_BRANCH_STATS, auth.name);
    });
    return reply.code(201).send(data);
  });

  app.put('/owner/branches/:code/pin', { preHandler: [requireAuth, requireOwner, requirePermission('settings.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const { code: rawCode } = codeParamSchema.parse(request.params ?? {});
    const code = rawCode.toUpperCase();
    const body = pinBodySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode: code } } });
      if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${code} tidak ditemukan.`);
      const others = await tx.branch.findMany({ where: { tenantId: auth.tenantId, branchCode: { not: code } } });
      if (others.some((item) => verifyPin(body.pin, item.branchPinHash))) {
        throw ApiError.conflict('CONFLICT', `PIN ${body.pin} sudah dipakai cabang lain.`);
      }
      const now = new Date();
      const updated = await tx.branch.update({
        where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode: code } },
        data: { branchPinHash: hashPin(body.pin), pinUpdatedAt: now, pinUpdatedByUserId: auth.userId },
      });
      // Revoke all sessions of employees bound to this branch (ganti PIN cabang).
      const branchUsers = await tx.user.findMany({ where: { tenantId: auth.tenantId, branchCode: code, role: 'employee' }, select: { id: true } });
      if (branchUsers.length > 0) {
        await tx.loginSession.updateMany({
          where: { tenantId: auth.tenantId, userId: { in: branchUsers.map((u) => u.id) }, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'pin_change' },
        });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'branch.pin_reset', entityType: 'BRANCH', entityId: code });
      return serializeBranch(updated, EMPTY_BRANCH_STATS, auth.name);
    });
    return reply.send(data);
  });

  /* ---------------- Orders (owner advance) ---------------- */

  app.post('/owner/orders/:orderId/advance', { preHandler: [requireAuth, requireOwner, requirePermission('orders.stage')] }, async (request, reply) => {
    const auth = authOf(request);
    const { orderId } = z.object({ orderId: z.string().trim().min(1) }).parse(request.params ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const order = await tx.order.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } } });
      if (!order) throw ApiError.notFound('NOT_FOUND', `Pesanan #${orderId} tidak ditemukan.`);
      if (order.paymentStatus !== 'Paid') throw ApiError.conflict('ORDER_UNPAID', 'Selesaikan pembayaran sebelum memindahkan tiket ke produksi.');
      const currentStage = stageFromDb(order.stage);
      const index = PRODUCTION_STAGES.indexOf(currentStage);
      if (index >= PRODUCTION_STAGES.length - 1) throw new ApiError('INVALID_STAGE', 'Pesanan ini sudah selesai.', 422);
      const nextStage = PRODUCTION_STAGES[index + 1]!;
      const now = new Date();
      const updated = await tx.order.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id: orderId } },
        data: { stage: stageToDb(nextStage), ...(nextStage === 'Completed' ? { completedAt: now } : {}) },
      });
      const items = await tx.orderItem.findMany({ where: { tenantId: auth.tenantId, orderId } });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'order.stage_advance', entityType: 'ORDER', entityId: orderId, before: { stage: currentStage }, after: { stage: nextStage } });
      return serializeOrder(updated, items);
    });
    return reply.send(data);
  });

  /* ---------------- Services & categories ---------------- */

  async function assertCategoryAndMaterials(tx: Tx, tenantId: string, category: string, recipe: { materialId: string }[]): Promise<void> {
    const cat = await tx.serviceCategory.findUnique({ where: { tenantId_name: { tenantId, name: category } } });
    if (!cat) throw ApiError.validation(`Kategori "${category}" tidak ditemukan.`);
    const materialIds = Array.from(new Set(recipe.map((line) => line.materialId)));
    if (materialIds.length > 0) {
      const found = await tx.material.findMany({ where: { tenantId, id: { in: materialIds } }, select: { id: true } });
      if (found.length !== materialIds.length) throw ApiError.validation('Salah satu bahan pada resep tidak ditemukan.');
    }
  }

  app.post('/owner/services', { preHandler: [requireAuth, requireOwner, requirePermission('services.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = serviceBodySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      await assertCategoryAndMaterials(tx, auth.tenantId, body.category, body.recipe);
      const seq = await nextId(tx, auth.tenantId, 'service', '', 3);
      const id = `svc-${seq}`;
      const code = `SVC-${seq}`;
      const created = await tx.service.create({
        data: {
          tenantId: auth.tenantId, id, code, name: body.name, categoryName: body.category, price: roundMoney(body.price), unit: serviceUnitToDb(body.unit), minQty: body.minQty,
          turnaround: body.turnaround, turnaroundDays: body.turnaroundDays, active: body.active, description: body.description,
        },
      });
      if (body.recipe.length > 0) {
        await tx.recipeLine.createMany({ data: body.recipe.map((line) => ({ tenantId: auth.tenantId, serviceId: id, materialId: line.materialId, qtyPerKg: line.qtyPerKg, unit: line.unit as never })) });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'service.create', entityType: 'SERVICE', entityId: id, after: created });
      const recipe = await tx.recipeLine.findMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      return serializeService(created, recipe, []);
    });
    return reply.code(201).send(data);
  });

  app.put('/owner/services/:id', { preHandler: [requireAuth, requireOwner, requirePermission('services.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const { id } = idParamSchema.parse(request.params ?? {});
    const body = serviceBodySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const existing = await tx.service.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id } } });
      if (!existing) throw ApiError.notFound('SERVICE_NOT_FOUND', 'Layanan tidak ditemukan.');
      await assertCategoryAndMaterials(tx, auth.tenantId, body.category, body.recipe);
      const updated = await tx.service.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id } },
        data: {
          name: body.name, categoryName: body.category, price: roundMoney(body.price), unit: serviceUnitToDb(body.unit), minQty: body.minQty, turnaround: body.turnaround,
          turnaroundDays: body.turnaroundDays, active: body.active, description: body.description,
        },
      });
      await tx.recipeLine.deleteMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      const cleanRecipe = body.recipe.filter((line) => line.qtyPerKg > 0);
      if (cleanRecipe.length > 0) {
        await tx.recipeLine.createMany({ data: cleanRecipe.map((line) => ({ tenantId: auth.tenantId, serviceId: id, materialId: line.materialId, qtyPerKg: line.qtyPerKg, unit: line.unit as never })) });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'service.update', entityType: 'SERVICE', entityId: id, before: existing, after: updated });
      const recipe = await tx.recipeLine.findMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      const prices = await tx.serviceBranchPrice.findMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      return serializeService(updated, recipe, prices);
    });
    return reply.send(data);
  });

  app.put('/owner/services/:id/pricing', { preHandler: [requireAuth, requireOwner, requirePermission('pricing.branch')] }, async (request, reply) => {
    const auth = authOf(request);
    const { id } = idParamSchema.parse(request.params ?? {});
    const body = pricingBodySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const service = await tx.service.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id } } });
      if (!service) throw ApiError.notFound('SERVICE_NOT_FOUND', 'Layanan tidak ditemukan.');
      const clean: { branchCode: string; price: number }[] = [];
      for (const [rawCode, price] of Object.entries(body.overrides)) {
        const code = rawCode.trim().toUpperCase();
        const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode: code } } });
        if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${code} tidak ditemukan.`);
        if (!(price > 0)) throw ApiError.validation('Harga override harus lebih dari nol.');
        if (Math.round(price) !== Math.round(service.price)) clean.push({ branchCode: code, price: roundMoney(price) });
      }
      await tx.serviceBranchPrice.deleteMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      if (clean.length > 0) {
        await tx.serviceBranchPrice.createMany({ data: clean.map((row) => ({ tenantId: auth.tenantId, serviceId: id, branchCode: row.branchCode, price: row.price })) });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'service.pricing_update', entityType: 'SERVICE', entityId: id, before: { count: 0 }, after: clean });
      const recipe = await tx.recipeLine.findMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      const prices = await tx.serviceBranchPrice.findMany({ where: { tenantId: auth.tenantId, serviceId: id } });
      return serializeService(service, recipe, prices);
    });
    return reply.send(data);
  });

  app.post('/owner/services/categories', { preHandler: [requireAuth, requireOwner, requirePermission('services.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = categoryBodySchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const categories = await tx.serviceCategory.findMany({ where: { tenantId: auth.tenantId }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      if (categories.some((item) => item.name.toLowerCase() === body.name.toLowerCase())) {
        throw ApiError.conflict('CONFLICT', `Kategori "${body.name}" sudah ada.`);
      }
      const sortOrder = categories.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
      await tx.serviceCategory.create({ data: { tenantId: auth.tenantId, name: body.name, sortOrder } });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'service_category.create', entityType: 'SERVICE_CATEGORY', entityId: body.name, after: body });
      return [...categories.map((item) => item.name), body.name];
    });
    return reply.code(201).send(data);
  });

  /* ---------------- Employees & payroll (cadangan kontrak) ---------------- */

  app.post('/owner/employees', { preHandler: [requireAuth, requireOwner, requirePermission('employees.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = employeeBodySchema.parse(request.body ?? {});
    const branchCode = body.branchCode.trim().toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId: auth.tenantId, branchCode } } });
      if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${branchCode} tidak ditemukan.`);
      const email = body.email.trim().toLowerCase();
      const existing = await tx.employee.findFirst({ where: { tenantId: auth.tenantId, email: { equals: email, mode: 'insensitive' } } });
      if (existing) throw ApiError.conflict('CONFLICT', 'Karyawan dengan email tersebut sudah ada.');
      const branchEmployees = await tx.employee.findMany({ where: { tenantId: auth.tenantId, branchCode }, select: { id: true } });
      const maxSeq = branchEmployees.reduce((max, item) => {
        const seq = Number(item.id.split('-')[1] ?? 0);
        return Number.isFinite(seq) ? Math.max(max, seq) : max;
      }, 0);
      let nextSeq = maxSeq + 1;
      let id = `${branchCode}-${String(nextSeq).padStart(3, '0')}`;
      while (branchEmployees.some((item) => item.id === id)) {
        nextSeq += 1;
        id = `${branchCode}-${String(nextSeq).padStart(3, '0')}`;
      }
      const created = await tx.employee.create({
        data: { tenantId: auth.tenantId, id, userId: null, branchCode, name: body.name, email, phone: body.phone, role: body.role, shift: body.shift, joined: toDateColumn(dateKey(new Date())), isActive: true },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'employee.create', entityType: 'EMPLOYEE', entityId: id, after: created });
      return serializeEmployee(created, null);
    });
    return reply.code(201).send(data);
  });

  app.get('/owner/payroll', { preHandler: [requireAuth, requireOwner, requirePermission('payroll.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({ where: { tenantId: auth.tenantId }, orderBy: { scheduledFor: 'desc' } });
      if (!run) throw ApiError.notFound('NOT_FOUND', 'Belum ada jadwal payroll.');
      return serializePayroll(run);
    });
    return reply.send(data);
  });

  app.post('/owner/payroll/run', { preHandler: [requireAuth, requireOwner, requirePermission('payroll.run')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({ where: { tenantId: auth.tenantId }, orderBy: { scheduledFor: 'desc' } });
      if (!run) throw ApiError.notFound('NOT_FOUND', 'Belum ada jadwal payroll.');
      if (run.status === 'Approved') throw ApiError.conflict('ALREADY_APPROVED', 'Payroll untuk periode ini sudah disetujui.');
      const now = new Date();
      const updated = await tx.payrollRun.update({
        where: { tenantId_id: { tenantId: auth.tenantId, id: run.id } },
        data: { status: 'Approved', processedAt: now, processedByUserId: auth.userId },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'payroll.run', entityType: 'PAYROLL_RUN', entityId: run.id, before: { status: run.status }, after: { status: updated.status } });
      return serializePayroll(updated);
    });
    return reply.send(data);
  });

  /* ---------------- Settings & roles ---------------- */

  app.get('/owner/settings', { preHandler: [requireAuth, requireOwner, requirePermission('settings.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, (tx) => loadSerializedSettings(tx, auth.tenantId));
    return reply.send(data);
  });

  app.patch('/owner/settings', { preHandler: [requireAuth, requireOwner, requirePermission('settings.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = settingsPatchSchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const current = await tx.settings.findUnique({ where: { tenantId: auth.tenantId } });
      if (!current) throw ApiError.notFound('SETTINGS_NOT_FOUND', 'Pengaturan bisnis belum tersedia.');
      const { whatsapp, inventory, ...rest } = body;
      const currentWhatsapp = (current.whatsapp ?? {}) as Record<string, boolean>;
      const currentInventory = (current.inventory ?? {}) as Record<string, boolean>;
      const updated = await tx.settings.update({
        where: { tenantId: auth.tenantId },
        data: {
          ...rest,
          ...(whatsapp ? { whatsapp: { ...currentWhatsapp, ...whatsapp } as never } : {}),
          ...(inventory ? { inventory: { ...currentInventory, ...inventory } as never } : {}),
        },
      });
      if (body.businessName) {
        await tx.tenant.update({ where: { id: auth.tenantId }, data: { name: body.businessName } });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'settings.update', entityType: 'SETTINGS', entityId: auth.tenantId, before: current, after: updated });
      return loadSerializedSettings(tx, auth.tenantId);
    });
    return reply.send(data);
  });

  app.put('/owner/settings/roles/:roleKey', { preHandler: [requireAuth, requireOwner, requirePermission('roles.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const { roleKey } = roleParamSchema.parse(request.params ?? {});
    const body = rolePermissionsSchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const role = await tx.role.findUnique({ where: { tenantId_key: { tenantId: auth.tenantId, key: roleKey } } });
      if (!role) throw ApiError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
      if (role.locked) throw new ApiError('ROLE_LOCKED', 'Peran Owner selalu memiliki akses penuh dan tidak dapat dibatasi.', 422);
      const known = new Set(PERMISSION_DEFINITIONS.map((item) => item.key));
      for (const [permissionKey, allowed] of Object.entries(body.permissions)) {
        if (!known.has(permissionKey)) throw ApiError.validation(`Permission ${permissionKey} tidak dikenal.`);
        await tx.rolePermission.upsert({
          where: { tenantId_roleKey_permissionKey: { tenantId: auth.tenantId, roleKey, permissionKey } },
          create: { tenantId: auth.tenantId, roleKey, permissionKey, allowed },
          update: { allowed },
        });
      }
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'role.permissions_update', entityType: 'ROLE', entityId: roleKey, after: body.permissions });
      const settings = await loadSerializedSettings(tx, auth.tenantId);
      return settings.roles;
    });
    return reply.send(data);
  });
}
