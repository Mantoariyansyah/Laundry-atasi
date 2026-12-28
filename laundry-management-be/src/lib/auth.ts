import type { FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';
import { ApiError } from './api-error.js';
import { ALL_PERMISSION_KEYS } from './permissions.js';
import { getPrisma } from './prisma.js';
import { hashToken } from './token.js';

export interface AuthContext {
  sessionId: string;
  tenantId: string;
  tenantSlug: string;
  userId: string;
  staffId: string;
  name: string;
  title: string;
  sessionRole: 'owner' | 'employee';
  roleKey: string;
  branchCode: string | null;
  permissions: Set<string>;
  deviceId: string | null;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

/** Resolves `Authorization: Bearer <token>` into request.auth. Throws 401 on any problem. */
export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const header = request.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Sesi tidak ditemukan. Silakan masuk kembali.');
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) throw ApiError.unauthorized('UNAUTHENTICATED', 'Sesi tidak ditemukan. Silakan masuk kembali.');

  const prisma = getPrisma();
  const session = await prisma.loginSession.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.');
  }
  const user = await prisma.user.findUnique({
    where: { tenantId_id: { tenantId: session.tenantId, id: session.userId } },
  });
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Akun tidak aktif. Hubungi pemilik.');
  }
  const tenant = await prisma.tenant.findUnique({ where: { id: session.tenantId } });
  if (!tenant || tenant.status !== 'active') {
    throw ApiError.forbidden('Akses tenant tidak aktif.');
  }

  let permissions: Set<string>;
  if (user.role === 'owner') {
    permissions = new Set(ALL_PERMISSION_KEYS);
  } else {
    const rows = await prisma.rolePermission.findMany({
      where: { tenantId: session.tenantId, roleKey: user.roleKey, allowed: true },
      select: { permissionKey: true },
    });
    permissions = new Set(rows.map((row) => row.permissionKey));
  }

  request.auth = {
    sessionId: session.id,
    tenantId: session.tenantId,
    tenantSlug: tenant.slug,
    userId: user.id,
    staffId: user.staffId,
    name: user.name,
    title: user.title,
    sessionRole: user.role === 'owner' ? 'owner' : 'employee',
    roleKey: user.roleKey,
    branchCode: user.role === 'owner' ? null : (session.branchCode ?? user.branchCode),
    permissions,
    deviceId: session.deviceId,
  };
}

export async function requireOwner(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!request.auth) throw ApiError.unauthorized('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  if (request.auth.sessionRole !== 'owner') {
    throw ApiError.forbidden('Area ini khusus pemilik.');
  }
}

/** Allows the request when the user holds at least one of the listed permissions. */
export function requirePermission(...keys: string[]): preHandlerHookHandler {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    if (!request.auth) throw ApiError.unauthorized('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
    const allowed = request.auth.sessionRole === 'owner' || keys.some((key) => request.auth?.permissions.has(key));
    if (!allowed) throw ApiError.forbidden('Anda tidak memiliki izin untuk tindakan ini.');
  };
}

export function authOf(request: FastifyRequest): AuthContext {
  if (!request.auth) throw ApiError.unauthorized('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  return request.auth;
}

/** Employee sessions are always bound to their own branch; owner sessions may choose any branch in the tenant. */
export function resolveWriteBranch(auth: AuthContext, requestedBranchCode: string | null | undefined): string {
  if (auth.sessionRole === 'owner') {
    const code = (requestedBranchCode ?? '').trim().toUpperCase();
    if (!code) throw ApiError.validation('Kode cabang wajib diisi.');
    return code;
  }
  const code = (auth.branchCode ?? '').trim().toUpperCase();
  if (!code) throw ApiError.forbidden('Sesi kasir tidak terikat pada cabang.');
  if (requestedBranchCode && requestedBranchCode.trim().toUpperCase() !== code) {
    throw ApiError.forbidden('Kasir hanya dapat mengakses data cabangnya sendiri.');
  }
  return code;
}

export function resolveReadBranch(auth: AuthContext): string | null {
  if (auth.sessionRole === 'owner') return null;
  return auth.branchCode;
}
