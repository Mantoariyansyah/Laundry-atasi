import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error.js';
import { writeAudit } from '../../lib/audit.js';
import { authOf, requireAuth, requireOwner } from '../../lib/auth.js';
import { env } from '../../config/env.js';
import { hashPin, PIN_PATTERN, verifyPin } from '../../lib/password.js';
import { getPrisma } from '../../lib/prisma.js';
import { serializeSessionUser } from '../../lib/serializers.js';
import { generateToken, hashToken } from '../../lib/token.js';

const loginSchema = z.object({
  role: z.enum(['owner', 'employee']),
  staffId: z.string().trim().min(3),
  pin: z.string().regex(PIN_PATTERN, 'PIN harus 4 digit angka.'),
  deviceCode: z.string().trim().min(1).optional(),
});

const pinSchema = z.object({
  currentPin: z.string().regex(PIN_PATTERN, 'PIN harus 4 digit angka.'),
  newPin: z.string().regex(PIN_PATTERN, 'PIN baru harus 4 digit angka.'),
});

function splitTenantHint(raw: string): { tenantSlug: string | null; identifier: string } {
  const match = raw.trim().match(/^([a-z0-9-]+)[:/](.+)$/i);
  if (!match) return { tenantSlug: null, identifier: raw.trim() };
  return { tenantSlug: match[1]!.toLowerCase(), identifier: match[2]!.trim() };
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  /** Public list of active POS branches for the login branch picker. Never exposes PINs or tenant secrets. */
  app.get('/auth/branches', async (_request, reply) => {
    const prisma = getPrisma();
    const tenants = await prisma.tenant.findMany({ where: { status: 'active' }, select: { id: true } });
    const tenantIds = tenants.map((tenant) => tenant.id);
    if (tenantIds.length === 0) return reply.send([]);
    const branches = await prisma.branch.findMany({
      where: { tenantId: { in: tenantIds }, status: 'Open' },
      orderBy: [{ branchCode: 'asc' }],
      select: { branchCode: true, name: true, city: true },
    });
    return reply.send(branches.map((branch) => ({ code: branch.branchCode, name: branch.name, city: branch.city })));
  });

  app.post('/auth/login', async (request, reply) => {
    const body = loginSchema.parse(request.body ?? {});
    const prisma = getPrisma();
    const { tenantSlug, identifier } = splitTenantHint(body.staffId);
    const tenant = tenantSlug ? await prisma.tenant.findUnique({ where: { slug: tenantSlug } }) : null;
    if (tenantSlug && (!tenant || tenant.status !== 'active')) {
      throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Bisnis tidak ditemukan atau tidak aktif.');
    }

    let user;
    let branchCode: string | null = null;
    const deviceCode = body.deviceCode ?? (typeof request.headers['x-device-code'] === 'string' ? request.headers['x-device-code'] : undefined);

    if (body.role === 'owner') {
      const candidates = await prisma.user.findMany({
        where: { role: 'owner', isActive: true, staffId: identifier.toUpperCase(), ...(tenant ? { tenantId: tenant.id } : {}) },
      });
      if (candidates.length === 0) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'ID pemilik tidak ditemukan.');
      if (candidates.length > 1) {
        throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Beberapa bisnis memakai ID ini. Gunakan format slug-bisnis:ID.');
      }
      user = candidates[0]!;
      if (!verifyPin(body.pin, user.pinHash)) throw ApiError.unauthorized('INVALID_PIN', 'PIN pemilik tidak cocok.');
    } else {
      const code = identifier.toUpperCase().split('-')[0] ?? '';
      if (!/^[A-Z]{2,8}$/.test(code)) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Kode cabang tidak valid.');
      const branches = await prisma.branch.findMany({ where: { branchCode: code, ...(tenant ? { tenantId: tenant.id } : {}) } });
      if (branches.length === 0) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Kode cabang tidak ditemukan.');
      if (branches.length > 1) {
        throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Beberapa bisnis memakai kode cabang ini. Gunakan format slug-bisnis:KODE.');
      }
      const branch = branches[0]!;
      branchCode = branch.branchCode;
      if (!verifyPin(body.pin, branch.branchPinHash)) throw ApiError.unauthorized('INVALID_PIN', 'PIN cabang tidak cocok.');

      // Login 1 langkah: sistem memilih otomatis akun kasir aktif yang tertaut ke karyawan aktif di cabang.
      const employees = await prisma.employee.findMany({
        where: { tenantId: branch.tenantId, branchCode: code, isActive: true, userId: { not: null } },
        select: { userId: true },
      });
      const users = await prisma.user.findMany({
        where: { tenantId: branch.tenantId, id: { in: employees.map((e) => e.userId!).filter(Boolean) }, isActive: true, role: 'employee' },
        orderBy: { staffId: 'asc' },
      });
      if (users.length === 0) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Tidak ada akun kasir aktif di cabang ini.');
      const upper = identifier.toUpperCase();
      user = users.find((item) => item.staffId.toUpperCase() === upper) ?? users[0]!;

      if (deviceCode) {
        const device = await prisma.device.findFirst({ where: { tenantId: branch.tenantId, branchCode: code, deviceCode, isActive: true, revokedAt: null } });
        if (!device) throw new ApiError('DEVICE_NOT_REGISTERED', 'Perangkat POS tidak terdaftar atau sudah dicabut untuk cabang ini.', 403);
      }
    }

    const tenantId = user.tenantId;
    const resolvedBranchCode = user.role === 'owner' ? null : (branchCode ?? user.branchCode);
    let deviceId: string | null = null;
    if (deviceCode) {
      const device = await prisma.device.findFirst({
        where: { tenantId, ...(resolvedBranchCode ? { branchCode: resolvedBranchCode } : {}), deviceCode, isActive: true, revokedAt: null },
      });
      if (!device) throw new ApiError('DEVICE_NOT_REGISTERED', 'Perangkat POS tidak terdaftar atau sudah dicabut.', 403);
      deviceId = device.id;
    }

    const token = generateToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
    await prisma.$transaction(async (tx) => {
      await tx.loginSession.create({
        data: {
          tenantId, userId: user.id, branchCode: resolvedBranchCode, deviceId, tokenHash: hashToken(token),
          ipAddress: request.ip, deviceInfo: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'].slice(0, 250) : null,
          expiresAt, lastUsedAt: now,
        },
      });
      await tx.user.update({ where: { tenantId_id: { tenantId, id: user.id } }, data: { lastLoginAt: now } });
      if (deviceId) await tx.device.update({ where: { tenantId_id: { tenantId, id: deviceId } }, data: { lastSeenAt: now } });
      await writeAudit(tx, { tenantId, actorUserId: user.id, action: 'auth.login', entityType: 'USER', entityId: user.id, after: { role: user.role, branchCode: resolvedBranchCode } });
    });

    return reply.send(serializeSessionUser(user, token));
  });

  app.post('/auth/logout', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    await getPrisma().loginSession.update({ where: { id: auth.sessionId }, data: { revokedAt: new Date(), revokedReason: 'logout' } });
    return reply.code(204).send();
  });

  app.get('/auth/me', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = authOf(request);
    const user = await getPrisma().user.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: auth.userId } } });
    if (!user) throw ApiError.unauthorized('UNAUTHENTICATED', 'Akun tidak ditemukan.');
    return reply.send(serializeSessionUser(user));
  });

  app.post('/auth/pin', { preHandler: [requireAuth, requireOwner] }, async (request, reply) => {
    const body = pinSchema.parse(request.body ?? {});
    const auth = authOf(request);
    const prisma = getPrisma();
    const user = await prisma.user.findUnique({ where: { tenantId_id: { tenantId: auth.tenantId, id: auth.userId } } });
    if (!user) throw ApiError.unauthorized('UNAUTHENTICATED', 'Akun tidak ditemukan.');
    if (!verifyPin(body.currentPin, user.pinHash)) throw new ApiError('INVALID_PIN', 'PIN saat ini tidak cocok.', 422);
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { tenantId_id: { tenantId: auth.tenantId, id: user.id } }, data: { pinHash: hashPin(body.newPin), pinUpdatedAt: now } });
      await tx.loginSession.updateMany({ where: { tenantId: auth.tenantId, userId: user.id, revokedAt: null }, data: { revokedAt: now, revokedReason: 'pin_change' } });
      await writeAudit(tx, { tenantId: auth.tenantId, actorUserId: user.id, action: 'auth.pin_change', entityType: 'USER', entityId: user.id });
    });
    return reply.code(204).send();
  });
}
