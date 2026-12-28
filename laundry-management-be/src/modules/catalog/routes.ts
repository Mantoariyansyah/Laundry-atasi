import type { FastifyInstance } from 'fastify';
import { authOf, requireAuth, requireOwner, requirePermission } from '../../lib/auth.js';
import { toDateColumn, jakartaDateKey } from '../../lib/dates.js';
import { withTenant, type Tx } from '../../lib/prisma.js';
import {
  EMPTY_BRANCH_STATS,
  serializeBranch,
  serializeCustomer,
  serializeEmployee,
  serializeMaterial,
  serializeOrder,
  serializeService,
  serializeStockMovement,
  serializeTransfer,
  type BranchStats,
} from '../../lib/serializers.js';

interface BranchStatsRow {
  branch_code: string;
  staff_count: number;
  customers: number;
  orders: number;
  active_orders: number;
  completed_orders: number;
  revenue: number;
  payroll: number;
  operating: number;
}

export async function loadBranchStats(tx: Tx, tenantId: string): Promise<Map<string, BranchStats>> {
  const rows = await tx.$queryRaw<BranchStatsRow[]>`
    SELECT b.branch_code,
      (SELECT count(*) FROM employees e WHERE e.tenant_id = b.tenant_id AND e.branch_code = b.branch_code)::int AS staff_count,
      (SELECT count(*) FROM customers c WHERE c.tenant_id = b.tenant_id AND c.branch_code = b.branch_code)::int AS customers,
      (SELECT count(*) FROM orders o WHERE o.tenant_id = b.tenant_id AND o.branch_code = b.branch_code)::int AS orders,
      (SELECT count(*) FROM orders o WHERE o.tenant_id = b.tenant_id AND o.branch_code = b.branch_code AND o.payment_status = 'Paid' AND o.stage <> 'Completed')::int AS active_orders,
      (SELECT count(*) FROM orders o WHERE o.tenant_id = b.tenant_id AND o.branch_code = b.branch_code AND o.stage = 'Completed')::int AS completed_orders,
      (SELECT COALESCE(sum(o.total), 0) FROM orders o WHERE o.tenant_id = b.tenant_id AND o.branch_code = b.branch_code AND o.payment_status = 'Paid')::int AS revenue,
      (SELECT COALESCE(sum(s.amount), 0) FROM salary_records s WHERE s.tenant_id = b.tenant_id AND s.branch_code = b.branch_code)::int AS payroll,
      (SELECT COALESCE(sum(x.amount), 0) FROM expenses x WHERE x.tenant_id = b.tenant_id AND x.branch_code = b.branch_code)::int AS operating
    FROM branches b
    WHERE b.tenant_id = ${tenantId}::uuid
  `;
  const map = new Map<string, BranchStats>();
  for (const row of rows) {
    map.set(row.branch_code, {
      staffCount: Number(row.staff_count),
      customers: Number(row.customers),
      orders: Number(row.orders),
      activeOrders: Number(row.active_orders),
      completedOrders: Number(row.completed_orders),
      revenue: Number(row.revenue),
      payroll: Number(row.payroll),
      operating: Number(row.operating),
    });
  }
  return map;
}

export async function loadUserNames(tx: Tx, tenantId: string): Promise<Record<string, string>> {
  const users = await tx.user.findMany({ where: { tenantId }, select: { id: true, name: true } });
  return Object.fromEntries(users.map((u) => [u.id, u.name]));
}

export async function catalogRoutes(app: FastifyInstance): Promise<void> {
  app.get('/branches', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const where = auth.sessionRole === 'owner' ? { tenantId: auth.tenantId } : { tenantId: auth.tenantId, branchCode: auth.branchCode ?? '' };
      const branches = await tx.branch.findMany({ where, orderBy: { branchCode: 'asc' } });
      const stats = await loadBranchStats(tx, auth.tenantId);
      const names = await loadUserNames(tx, auth.tenantId);
      return branches.map((branch) => serializeBranch(branch, stats.get(branch.branchCode) ?? EMPTY_BRANCH_STATS, branch.pinUpdatedByUserId ? names[branch.pinUpdatedByUserId] : null));
    });
    return reply.send(data);
  });

  app.get('/customers', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const where = auth.sessionRole === 'owner' ? { tenantId: auth.tenantId } : { tenantId: auth.tenantId, branchCode: auth.branchCode ?? '' };
      const customers = await tx.customer.findMany({ where, orderBy: { name: 'asc' } });
      return customers.map(serializeCustomer);
    });
    return reply.send(data);
  });

  app.get('/services', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const services = await tx.service.findMany({ where: { tenantId: auth.tenantId }, orderBy: { id: 'asc' } });
      const recipe = await tx.recipeLine.findMany({ where: { tenantId: auth.tenantId } });
      const prices = await tx.serviceBranchPrice.findMany({ where: { tenantId: auth.tenantId } });
      return services.map((service) =>
        serializeService(
          service,
          recipe.filter((line) => line.serviceId === service.id),
          prices.filter((price) => price.serviceId === service.id),
        ),
      );
    });
    return reply.send(data);
  });

  app.get('/services/categories', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const categories = await tx.serviceCategory.findMany({ where: { tenantId: auth.tenantId }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      return categories.map((category) => category.name);
    });
    return reply.send(data);
  });

  app.get('/employees', { preHandler: [requireAuth, requireOwner, requirePermission('employees.manage', 'payroll.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const today = toDateColumn(jakartaDateKey());
      const employees = await tx.employee.findMany({ where: { tenantId: auth.tenantId }, orderBy: [{ branchCode: 'asc' }, { id: 'asc' }] });
      const attendance = await tx.attendance.findMany({ where: { tenantId: auth.tenantId, workDate: today } });
      return employees.map((employee) => {
        const record = attendance.find((item) => item.employeeId === employee.id);
        return serializeEmployee(employee, record ? { status: record.status, clockIn: record.clockIn } : null);
      });
    });
    return reply.send(data);
  });

  app.get('/orders', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const where = auth.sessionRole === 'owner' ? { tenantId: auth.tenantId } : { tenantId: auth.tenantId, branchCode: auth.branchCode ?? '' };
      const orders = await tx.order.findMany({ where, orderBy: { createdAt: 'desc' } });
      const orderIds = orders.map((order) => order.id);
      const items = orderIds.length > 0 ? await tx.orderItem.findMany({ where: { tenantId: auth.tenantId, orderId: { in: orderIds } } }) : [];
      const byOrder = new Map<string, typeof items>();
      for (const item of items) {
        const list = byOrder.get(item.orderId) ?? [];
        list.push(item);
        byOrder.set(item.orderId, list);
      }
      return orders.map((order) => serializeOrder(order, byOrder.get(order.id) ?? []));
    });
    return reply.send(data);
  });

  app.get('/inventory/materials', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const materials = await tx.material.findMany({ where: { tenantId: auth.tenantId }, orderBy: { id: 'asc' } });
      const stocks = await tx.materialStock.findMany({ where: { tenantId: auth.tenantId } });
      return materials.map((material) => serializeMaterial(material, stocks.filter((stock) => stock.materialId === material.id)));
    });
    return reply.send(data);
  });

  app.get('/inventory/movements', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const movements = await tx.stockMovement.findMany({ where: { tenantId: auth.tenantId }, orderBy: { occurredAt: 'desc' } });
      const names = await loadUserNames(tx, auth.tenantId);
      return movements.map((movement) => serializeStockMovement(movement, names[movement.recordedByUserId] ?? movement.recordedByUserId));
    });
    return reply.send(data);
  });

  app.get('/inventory/transfers', { preHandler: [requireAuth, requireOwner, requirePermission('inventory.view')] }, async (request, reply) => {
    const auth = authOf(request);
    const data = await withTenant(auth.tenantId, async (tx) => {
      const transfers = await tx.transfer.findMany({ where: { tenantId: auth.tenantId }, orderBy: { requestedAt: 'desc' } });
      const items = await tx.transferItem.findMany({ where: { tenantId: auth.tenantId } });
      const names = await loadUserNames(tx, auth.tenantId);
      return transfers.map((transfer) => serializeTransfer(transfer, items.filter((item) => item.transferId === transfer.id), names));
    });
    return reply.send(data);
  });
}
