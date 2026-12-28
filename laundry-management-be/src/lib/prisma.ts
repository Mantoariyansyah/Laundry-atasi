import { PrismaPg } from '@prisma/adapter-pg';
import { env, requireDatabaseUrl } from '../config/env.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';

const globalForPrisma = globalThis as unknown as { atasiPrisma?: PrismaClient };

/** Lazily created Prisma client (Prisma 7 requires a driver adapter for PostgreSQL). */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.atasiPrisma) {
    const adapter = new PrismaPg({ connectionString: requireDatabaseUrl() });
    globalForPrisma.atasiPrisma = new PrismaClient({ adapter });
  }
  return globalForPrisma.atasiPrisma;
}

export type Tx = Prisma.TransactionClient;

/**
 * Runs `fn` inside a transaction with the PostgreSQL RLS context (`app.tenant_id`) set locally.
 * Every tenant-scoped query must go through this helper.
 */
export async function withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return getPrisma().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

/** Transaction without a tenant context — only for authentication/tenant resolution lookups. */
export async function withAuthTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return getPrisma().$transaction(async (tx) => fn(tx));
}

export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.atasiPrisma) {
    await globalForPrisma.atasiPrisma.$disconnect();
    globalForPrisma.atasiPrisma = undefined;
  }
}

export function isTestEnv(): boolean {
  return env.NODE_ENV === 'test';
}
