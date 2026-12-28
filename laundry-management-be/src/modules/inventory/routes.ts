import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error.js';
import { writeAudit } from '../../lib/audit.js';
import { authOf, requireAuth, requireOwner, requirePermission } from '../../lib/auth.js';
import { combineDateWithJakartaTime, isIsoDate, toDateColumn } from '../../lib/dates.js';
import { nextId } from '../../lib/ids.js';
import { round1, round2, roundMoney } from '../../lib/numbers.js';
import { withTenant, type Tx } from '../../lib/prisma.js';
import {
  EMPTY_BRANCH_STATS,
  serializeBranch,
  serializeMaterial,
  serializeSalaryRecord,
  serializeStockMovement,
  serializeStockRecord,
  serializeTransfer,
} from '../../lib/serializers.js';
import type { BranchStockView, InventoryOverview } from '../../types/api.js';
import { loadBranchStats, loadUserNames } from '../catalog/routes.js';
import { loadSerializedSettings } from '../owner/routes.js';

const stockRecordSchema = z.object({
  branchCode: z.string().trim().min(1, 'Pilih cabang.'),
  materialName: z.string().trim().min(2, 'Ketik nama bahan (minimal 2 karakter).'),
  qty: z.coerce.number().positive('Jumlah harus lebih dari nol.'),
  unit: z.string().trim().min(1, 'Pilih satuan.').optional().default('kg'),
  price: z.coerce.number().positive('Masukkan harga satuan dalam rupiah.'),
  date: z.string().trim().refine(isIsoDate, 'Tanggal tidak valid.'),
  note: z.string().trim().max(240, 'Maksimal 240 karakter.').optional().default(''),
});

const salaryRecordSchema = z.object({
  branchCode: z.string().trim().min(1, 'Pilih cabang.'),
  employeeName: z.string().trim().min(2, 'Ketik nama karyawan (minimal 2 karakter).'),
  amount: z.coerce.number().positive('Gaji harus lebih dari nol.'),
  date: z.string().trim().refine(isIsoDate, 'Tanggal tidak valid.'),
  note: z.string().trim().max(240, 'Maksimal 240 karakter.').optional().default(''),
});

const stockInSchema = z.object({
  branchCode: z.string().trim().min(1),
  materialId: z.string().trim().min(1),
  qty: z.coerce.number().positive('Jumlah harus lebih dari nol.'),
  date: z.string().trim().refine(isIsoDate, 'Tanggal tidak valid.'),
  supplier: z.string().trim().min(1, 'Supplier wajib diisi.'),
  invoice: z.string().trim().optional().default(''),
  note: z.string().trim().max(240).optional().default(''),
});

const stockOutSchema = z.object({
  branchCode: z.string().trim().min(1),
  materialId: z.string().trim().min(1),
  qty: z.coerce.number().positive('Jumlah harus lebih dari nol.'),
  date: z.string().trim().refine(isIsoDate, 'Tanggal tidak valid.'),
  reason: z.string().trim().min(1, 'Alasan wajib diisi.'),
  reference: z.string().trim().optional().default(''),
  note: z.string().trim().max(240).optional().default(''),
});

const adjustSchema = z.object({
  branchCode: z.string().trim().min(1),
  materialId: z.string().trim().min(1),
  delta: z.coerce.number().finite().refine((value) => value !== 0, 'Masukkan penyesuaian selain nol.'),
  note: z.string().trim().max(240).optional().default(''),
});

const transferSchema = z.object({
  fromCode: z.string().trim().min(1),
  toCode: z.string().trim().min(1),
  materialId: z.string().trim().min(1),
  qty: z.coerce.number().positive('Jumlah harus lebih dari nol.'),
  note: z.string().trim().max(240).optional().default(''),
});

const inventorySettingsSchema = z.object({
  minLevels: z.record(z.string(), z.coerce.number().min(0, 'Minimum level harus 0 atau lebih.')),
  inventory: z
    .object({ lowStockOwner: z.boolean().optional(), lowStockManager: z.boolean().optional(), transferApproval: z.boolean().optional(), blockNegativeStock: z.boolean().optional() })
    .optional()
    .default({}),
});

const branchParamSchema = z.object({ branchCode: z.string().trim().min(1) });
const idParamSchema = z.object({ id: z.string().trim().min(1) });

async function findBranch(tx: Tx, tenantId: string, code: string) {
  const branch = await tx.branch.findUnique({ where: { tenantId_branchCode: { tenantId, branchCode: code } } });
  if (!branch) throw ApiError.notFound('BRANCH_NOT_FOUND', `Cabang ${code} tidak ditemukan.`);
  return branch;
}

async function blockNegativeStockEnabled(tx: Tx, tenantId: string): Promise<boolean> {
  const settings = await tx.settings.findUnique({ where: { tenantId } });
  const inventory = (settings?.inventory ?? {}) as { blockNegativeStock?: boolean };
  return inventory.blockNegativeStock ?? true;
}

async function serializeTransferById(tx: Tx, tenantId: string, id: string) {
  const transfer = await tx.transfer.findUnique({ where: { tenantId_id: { tenantId, id } } });
  const items = await tx.transferItem.findMany({ where: { tenantId, transferId: id } });
  const names = await loadUserNames(tx, tenantId);
  if (!transfer) throw ApiError.notFound('NOT_FOUND', `Transfer ${id} tidak ditemukan.`);
  return serializeTransfer(transfer, items, names);
}

export async function inventoryRoutes(app: FastifyInstance): Promise<void> {
  /* ---------------- Owner stock & salary ledgers (dipakai UI) ---------------- */
  app.get('/owner/inventory/stock-records', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const records = await tx.branchStockRecord.findMany({ where: { tenantId: auth.tenantId }, orderBy: [{ recordDate: 'desc' }, { createdAt: 'desc' }] });
      const names = await loadUserNames(tx, auth.tenantId);
      return records.map((record) => serializeStockRecord(record, names[record.recordedByUserId] ?? record.recordedByUserId));
    });
    return reply.send(data);
  });

  app.post('/owner/inventory/stock-records', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.adjust')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = stockRecordSchema.parse(request.body ?? {});
    const branchCode = body.branchCode.toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      await findBranch(tx, auth.tenantId, branchCode);
      const materials = await tx.material.findMany({ where: { tenantId: auth.tenantId } });
      const match = materials.find((material) => material.name.toLowerCase() === body.materialName.toLowerCase() && material.unit === body.unit);
      const id = await nextId(tx, auth.tenantId, 'stock_record', 'STK-', 4);
      const created = await tx.branchStockRecord.create({
        data: {
          tenantId: auth.tenantId, id, branchCode, materialId: match?.id ?? null, materialName: body.materialName, qty: round2(body.qty), unit: body.unit, price: roundMoney(body.price),
          recordDate: toDateColumn(body.date), note: body.note, recordedByUserId: auth.userId,
        },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'stock_record.create', entityType: 'BRANCH_STOCK_RECORD', entityId: id, after: created });
      return serializeStockRecord(created, auth.name);
    });
    return reply.code(201).send(data);
  });

  app.get('/owner/inventory/salary-records', { preHandler: [requireAuth, requireOwner, requirePermission('payroll.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const records = await tx.salaryRecord.findMany({ where: { tenantId: auth.tenantId }, orderBy: [{ payDate: 'desc' }, { createdAt: 'desc' }] });
      const names = await loadUserNames(tx, auth.tenantId);
      return records.map((record) => serializeSalaryRecord(record, names[record.recordedByUserId] ?? record.recordedByUserId));
    });
    return reply.send(data);
  });

  app.post('/owner/inventory/salary-records', { preHandler: [requireAuth, requireOwner, requirePermission('payroll.run', 'finance.expense')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = salaryRecordSchema.parse(request.body ?? {});
    const branchCode = body.branchCode.toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      await findBranch(tx, auth.tenantId, branchCode);
      const employees = await tx.employee.findMany({ where: { tenantId: auth.tenantId, branchCode } });
      const match = employees.find((employee) => employee.name.toLowerCase() === body.employeeName.toLowerCase());
      const id = await nextId(tx, auth.tenantId, 'salary_record', 'SAL-', 4);
      const created = await tx.salaryRecord.create({
        data: { tenantId: auth.tenantId, id, branchCode, employeeId: match?.id ?? null, employeeName: body.employeeName, amount: roundMoney(body.amount), payDate: toDateColumn(body.date), note: body.note, recordedByUserId: auth.userId },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'salary_record.create', entityType: 'SALARY_RECORD', entityId: id, after: created });
      return serializeSalaryRecord(created, auth.name);
    });
    return reply.code(201).send(data);
  });

  /* ---------------- Inventory overview & branch stock (kontrak cadangan) ---------------- */
  app.get('/owner/inventory/overview', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx): Promise<InventoryOverview> => {
      const branches = await tx.branch.findMany({ where: { tenantId: auth.tenantId }, orderBy: { branchCode: 'asc' } });
      const materials = await tx.material.findMany({ where: { tenantId: auth.tenantId }, orderBy: { id: 'asc' } });
      const stocks = await tx.materialStock.findMany({ where: { tenantId: auth.tenantId } });
      const transfers = await tx.transfer.findMany({ where: { tenantId: auth.tenantId }, orderBy: { requestedAt: 'desc' } });
      const transferItems = await tx.transferItem.findMany({ where: { tenantId: auth.tenantId } });
      const names = await loadUserNames(tx, auth.tenantId);
      const lowStockItems: InventoryOverview['lowStockItems'] = [];
      const branchRows: InventoryOverview['branchRows'] = [];
      let totalValue = 0;
      for (const branch of branches) {
        let value = 0;
        let lowCount = 0;
        for (const material of materials) {
          const stock = Number(stocks.find((s) => s.materialId === material.id && s.branchCode === branch.branchCode)?.qty ?? 0);
          value += stock * material.costPerUnit;
          if (stock < Number(material.minLevel)) {
            lowCount += 1;
            lowStockItems.push({
              branchCode: branch.branchCode, branchName: branch.name, materialId: material.id, materialName: material.name, stock, minLevel: Number(material.minLevel), unit: material.unit,
            });
          }
        }
        totalValue += value;
        branchRows.push({ code: branch.branchCode, name: branch.name, city: branch.city, value: Math.round(value), lowCount, healthy: lowCount === 0 });
      }
      const pending = transfers.filter((transfer) => transfer.status === 'Pending');
      return {
        totalValue: Math.round(totalValue),
        materialsCount: materials.length,
        lowStockCount: lowStockItems.length,
        lowBranchesCount: branchRows.filter((row) => !row.healthy).length,
        totalBranches: branches.length,
        healthyBranchesCount: branchRows.filter((row) => row.healthy).length,
        pendingTransfers: pending.length,
        approvedTransfers: transfers.filter((transfer) => transfer.status === 'Approved').length,
        branchRows,
        lowStockItems,
        pendingList: pending.map((transfer) => serializeTransfer(transfer, transferItems.filter((item) => item.transferId === transfer.id), names)),
      };
    });
    return reply.send(data);
  });

  app.get('/owner/inventory/branches/:branchCode', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const { branchCode: rawCode } = branchParamSchema.parse(request.params ?? {});
    const code = rawCode.toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx): Promise<BranchStockView> => {
      const branch = await findBranch(tx, auth.tenantId, code);
      const materials = await tx.material.findMany({ where: { tenantId: auth.tenantId }, orderBy: { id: 'asc' } });
      const stocks = await tx.materialStock.findMany({ where: { tenantId: auth.tenantId, branchCode: code } });
      const movements = await tx.stockMovement.findMany({ where: { tenantId: auth.tenantId, OR: [{ branchCode: code }, { toBranchCode: code }] }, orderBy: { occurredAt: 'desc' }, take: 4 });
      const names = await loadUserNames(tx, auth.tenantId);
      const stats = await loadBranchStats(tx, auth.tenantId);
      let totalValue = 0;
      let lowCount = 0;
      const rows = materials.map((material) => {
        const stock = Number(stocks.find((s) => s.materialId === material.id)?.qty ?? 0);
        const usagePerWeek = Number(material.usagePerWeek);
        const low = stock < Number(material.minLevel);
        if (low) lowCount += 1;
        const value = stock * material.costPerUnit;
        totalValue += value;
        return {
          material: serializeMaterial(material, stocks.filter((s) => s.materialId === material.id)),
          stock, low, usagePerWeek, coverageWeeks: usagePerWeek > 0 ? round1(stock / usagePerWeek) : 0, value: Math.round(value),
        };
      });
      return {
        branch: serializeBranch(branch, stats.get(code) ?? EMPTY_BRANCH_STATS, branch.pinUpdatedByUserId ? names[branch.pinUpdatedByUserId] : null),
        rows,
        totalValue: Math.round(totalValue),
        lowCount,
        healthyCount: materials.length - lowCount,
        recentMovements: movements.map((movement) => serializeStockMovement(movement, names[movement.recordedByUserId] ?? movement.recordedByUserId)),
      };
    });
    return reply.send(data);
  });

  /* ---------------- Stock in / out / adjust ---------------- */
  app.post('/owner/inventory/stock-in', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.adjust')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = stockInSchema.parse(request.body ?? {});
    const branchCode = body.branchCode.toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      await findBranch(tx, auth.tenantId, branchCode);
      const material = await tx.material.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: body.materialId } } });
      if (!material) throw ApiError.notFound('MATERIAL_NOT_FOUND', 'Material tidak ditemukan.');
      const qty = round2(body.qty);
      const existingStock = await tx.materialStock.findUnique({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode } } });
      if (existingStock) {
        await tx.materialStock.update({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode } }, data: { qty: { increment: qty } } });
      } else {
        await tx.materialStock.create({ data: { tenantId: auth.tenantId, materialId: material.id, branchCode, qty } });
      }
      const id = await nextId(tx, auth.tenantId, 'movement', 'mv-', 3);
      const now = new Date();
      const created = await tx.stockMovement.create({
        data: {
          tenantId: auth.tenantId, id, branchCode, materialId: material.id, type: 'Stock_in', qty, unitCost: material.costPerUnit,
          reference: `${body.invoice || 'NO-INVOICE'} · ${body.supplier}`, supplier: body.supplier, invoice: body.invoice || null, note: body.note || null,
          recordedByUserId: auth.userId, occurredAt: combineDateWithJakartaTime(body.date, now),
        },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'stock.in', entityType: 'STOCK_MOVEMENT', entityId: id, after: { branchCode, materialId: material.id, qty } });
      return serializeStockMovement(created, auth.name);
    });
    return reply.code(201).send(data);
  });

  app.post('/owner/inventory/stock-out', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.adjust')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = stockOutSchema.parse(request.body ?? {});
    const branchCode = body.branchCode.toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      await findBranch(tx, auth.tenantId, branchCode);
      const material = await tx.material.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: body.materialId } } });
      if (!material) throw ApiError.notFound('MATERIAL_NOT_FOUND', 'Material tidak ditemukan.');
      const stockRow = await tx.materialStock.findUnique({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode } } });
      const available = Number(stockRow?.qty ?? 0);
      const qty = round2(body.qty);
      const blocking = await blockNegativeStockEnabled(tx, auth.tenantId);
      if (blocking && qty > available) throw new ApiError('INSUFFICIENT_STOCK', `Hanya tersedia ${available} ${material.unit} ${material.name}.`, 422);
      if (stockRow) {
        await tx.materialStock.update({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode } }, data: { qty: { decrement: qty } } });
      } else {
        await tx.materialStock.create({ data: { tenantId: auth.tenantId, materialId: material.id, branchCode, qty: -qty } });
      }
      const id = await nextId(tx, auth.tenantId, 'movement', 'mv-', 3);
      const now = new Date();
      const created = await tx.stockMovement.create({
        data: {
          tenantId: auth.tenantId, id, branchCode, materialId: material.id, type: 'Stock_out', qty, unitCost: material.costPerUnit,
          reference: body.reference || body.reason, reason: body.reason, note: body.note || null, recordedByUserId: auth.userId, occurredAt: combineDateWithJakartaTime(body.date, now),
        },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'stock.out', entityType: 'STOCK_MOVEMENT', entityId: id, after: { branchCode, materialId: material.id, qty, reason: body.reason } });
      return serializeStockMovement(created, auth.name);
    });
    return reply.code(201).send(data);
  });

  app.post('/owner/inventory/adjust', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.adjust')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = adjustSchema.parse(request.body ?? {});
    const branchCode = body.branchCode.toUpperCase();
    await withTenant(auth.tenantId, async (tx) => {
      await findBranch(tx, auth.tenantId, branchCode);
      const material = await tx.material.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: body.materialId } } });
      if (!material) throw ApiError.notFound('MATERIAL_NOT_FOUND', 'Material tidak ditemukan.');
      const stockRow = await tx.materialStock.findUnique({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode } } });
      const available = Number(stockRow?.qty ?? 0);
      const next = round2(available + body.delta);
      const blocking = await blockNegativeStockEnabled(tx, auth.tenantId);
      if (next < 0 && blocking) throw new ApiError('INSUFFICIENT_STOCK', `Hanya tersedia ${available} ${material.unit} ${material.name}.`, 422);
      if (stockRow) {
        await tx.materialStock.update({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode } }, data: { qty: next } });
      } else {
        await tx.materialStock.create({ data: { tenantId: auth.tenantId, materialId: material.id, branchCode, qty: next } });
      }
      const id = await nextId(tx, auth.tenantId, 'movement', 'mv-', 3);
      const now = new Date();
      await tx.stockMovement.create({
        data: {
          tenantId: auth.tenantId, id, branchCode, materialId: material.id, type: body.delta > 0 ? 'Stock_in' : 'Stock_out', qty: Math.abs(body.delta), unitCost: material.costPerUnit,
          reference: body.note || 'Stock adjustment', reason: 'Adjustment', note: `Stock adjusted from ${available} to ${next} ${material.unit}.`, recordedByUserId: auth.userId, occurredAt: now,
        },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'stock.adjust', entityType: 'STOCK_MOVEMENT', entityId: id, before: { qty: available }, after: { qty: next } });
    });
    return reply.code(204).send();
  });

  /* ---------------- Transfers ---------------- */
  app.post('/owner/inventory/transfers', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.transfer')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = transferSchema.parse(request.body ?? {});
    const fromCode = body.fromCode.toUpperCase();
    const toCode = body.toCode.toUpperCase();
    const data = await withTenant(auth.tenantId, async (tx) => {
      await findBranch(tx, auth.tenantId, fromCode);
      await findBranch(tx, auth.tenantId, toCode);
      if (fromCode === toCode) throw ApiError.validation('Pilih dua cabang berbeda.');
      const material = await tx.material.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: body.materialId } } });
      if (!material) throw ApiError.notFound('MATERIAL_NOT_FOUND', 'Material tidak ditemukan.');
      const stockRow = await tx.materialStock.findUnique({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: material.id, branchCode: fromCode } } });
      const available = Number(stockRow?.qty ?? 0);
      const qty = round2(body.qty);
      if (qty > available) throw new ApiError('INSUFFICIENT_STOCK', `Cabang ${fromCode} hanya memiliki ${available} ${material.unit} ${material.name}.`, 422);
      const id = await nextId(tx, auth.tenantId, 'transfer', 'TRF-', 4);
      const now = new Date();
      await tx.transfer.create({
        data: { tenantId: auth.tenantId, id, fromCode, toCode, status: 'Pending', requestedByUserId: auth.userId, requestedAt: now, note: body.note || null },
      });
      await tx.transferItem.create({ data: { tenantId: auth.tenantId, transferId: id, materialId: material.id, qty } });
      const movementId = await nextId(tx, auth.tenantId, 'movement', 'mv-', 3);
      await tx.stockMovement.create({
        data: { tenantId: auth.tenantId, id: movementId, branchCode: fromCode, toBranchCode: toCode, materialId: material.id, transferId: id, type: 'Transfer', qty, reference: `${id} · Pending`, recordedByUserId: auth.userId, occurredAt: now },
      });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'transfer.create', entityType: 'TRANSFER', entityId: id, after: { fromCode, toCode, materialId: material.id, qty } });
      return serializeTransferById(tx, auth.tenantId, id);
    });
    return reply.code(201).send(data);
  });

  app.post('/owner/inventory/transfers/:id/approve', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.approve')] }, async (request, reply) => {
    const auth = authOf(request);
    const { id } = idParamSchema.parse(request.params ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const transfer = await tx.transfer.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id } } });
      if (!transfer) throw ApiError.notFound('NOT_FOUND', `Transfer ${id} tidak ditemukan.`);
      if (transfer.status !== 'Pending') throw ApiError.conflict('INVALID_STATE', `Transfer ${id} sudah ${transfer.status.toLowerCase()}.`);
      const now = new Date();
      await tx.transfer.update({ where: { tenantId_id: { tenantId: auth.tenantId, id } }, data: { status: 'Approved', approvedByUserId: auth.userId, approvedAt: now } });
      await tx.$executeRaw`UPDATE stock_movements SET reference = ${`${id} · Approved`}, updated_at = now() WHERE tenant_id = ${auth.tenantId}::uuid AND transfer_id = ${id}`;
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'transfer.approve', entityType: 'TRANSFER', entityId: id });
      return serializeTransferById(tx, auth.tenantId, id);
    });
    return reply.send(data);
  });

  app.post('/owner/inventory/transfers/:id/reject', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.approve')] }, async (request, reply) => {
    const auth = authOf(request);
    const { id } = idParamSchema.parse(request.params ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const transfer = await tx.transfer.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id } } });
      if (!transfer) throw ApiError.notFound('NOT_FOUND', `Transfer ${id} tidak ditemukan.`);
      if (transfer.status !== 'Pending') throw ApiError.conflict('INVALID_STATE', `Transfer ${id} sudah ${transfer.status.toLowerCase()}.`);
      const now = new Date();
      await tx.transfer.update({ where: { tenantId_id: { tenantId: auth.tenantId, id } }, data: { status: 'Rejected', approvedByUserId: auth.userId, approvedAt: now } });
      await tx.$executeRaw`UPDATE stock_movements SET reference = ${`${id} · Rejected`}, updated_at = now() WHERE tenant_id = ${auth.tenantId}::uuid AND transfer_id = ${id}`;
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'transfer.reject', entityType: 'TRANSFER', entityId: id });
      return serializeTransferById(tx, auth.tenantId, id);
    });
    return reply.send(data);
  });

  app.post('/owner/inventory/transfers/:id/receive', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.approve')] }, async (request, reply) => {
    const auth = authOf(request);
    const { id } = idParamSchema.parse(request.params ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      const transfer = await tx.transfer.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id } } });
      if (!transfer) throw ApiError.notFound('NOT_FOUND', `Transfer ${id} tidak ditemukan.`);
      if (transfer.status !== 'Approved') throw ApiError.conflict('INVALID_STATE', `Hanya transfer Approved yang dapat diterima. Status saat ini ${transfer.status.toLowerCase()}.`);
      const items = await tx.transferItem.findMany({ where: { tenantId: auth.tenantId, transferId: id } });
      for (const item of items) {
        const material = await tx.material.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: item.materialId } } });
        if (!material) throw ApiError.notFound('MATERIAL_NOT_FOUND', 'Material tidak ditemukan.');
        const source = await tx.materialStock.findUnique({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: item.materialId, branchCode: transfer.fromCode } } });
        const available = Number(source?.qty ?? 0);
        if (Number(item.qty) > available) throw new ApiError('INSUFFICIENT_STOCK', `Cabang ${transfer.fromCode} hanya memiliki ${available} ${material.unit} ${material.name}.`, 422);
      }
      for (const item of items) {
        await tx.materialStock.update({ where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: item.materialId, branchCode: transfer.fromCode } }, data: { qty: { decrement: item.qty } } });
        await tx.materialStock.upsert({
          where: { tenantId_materialId_branchCode: { tenantId: auth.tenantId, materialId: item.materialId, branchCode: transfer.toCode } },
          create: { tenantId: auth.tenantId, materialId: item.materialId, branchCode: transfer.toCode, qty: item.qty },
          update: { qty: { increment: item.qty } },
        });
      }
      const now = new Date();
      await tx.transfer.update({ where: { tenantId_id: { tenantId: auth.tenantId, id } }, data: { status: 'Received', receivedByUserId: auth.userId, receivedAt: now } });
      await tx.$executeRaw`UPDATE stock_movements SET reference = ${`${id} · Received`}, updated_at = now() WHERE tenant_id = ${auth.tenantId}::uuid AND transfer_id = ${id}`;
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'transfer.receive', entityType: 'TRANSFER', entityId: id });
      return serializeTransferById(tx, auth.tenantId, id);
    });
    return reply.send(data);
  });

  /* ---------------- Inventory settings ---------------- */
  app.put('/owner/inventory/settings', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.adjust', 'settings.manage')] }, async (request, reply) => {
    const auth = authOf(request);
    const body = inventorySettingsSchema.parse(request.body ?? {});
    const data = await withTenant(auth.tenantId, async (tx) => {
      for (const [materialId, minLevel] of Object.entries(body.minLevels)) {
        const material = await tx.material.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: materialId } } });
        if (!material) continue;
        await tx.material.update({ where: { tenantId_id: { tenantId: auth.tenantId, id: materialId } }, data: { minLevel: round1(minLevel) } });
      }
      const settings = await tx.settings.findUnique({ where: { tenantId: auth.tenantId } });
      if (settings) {
        const current = (settings.inventory ?? {}) as Record<string, boolean>;
        await tx.settings.update({ where: { tenantId: auth.tenantId }, data: { inventory: { ...current, ...body.inventory } as never } });
      }
      const materials = await tx.material.findMany({ where: { tenantId: auth.tenantId }, orderBy: { id: 'asc' } });
      const stocks = await tx.materialStock.findMany({ where: { tenantId: auth.tenantId } });
      const serializedSettings = await loadSerializedSettings(tx, auth.tenantId);
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: auth.userId, action: 'inventory.settings_update', entityType: 'SETTINGS', entityId: auth.tenantId, after: body });
      return { materials: materials.map((material) => serializeMaterial(material, stocks.filter((stock) => stock.materialId === material.id))), settings: serializedSettings };
    });
    return reply.send(data);
  });
}
