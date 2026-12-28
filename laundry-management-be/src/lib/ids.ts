import type { Tx } from './prisma.js';

/**
 * Atomically increments a per-tenant counter and returns the formatted human-readable ID.
 * Examples: nextId(tx, tenantId, 'order', 'ORD-', 0) → ORD-2494; nextId(..., 'stock_record', 'STK-', 4) → STK-0031.
 */
export async function nextId(tx: Tx, tenantId: string, name: string, prefix: string, width: number): Promise<string> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO counters (tenant_id, name, value, created_at, updated_at)
    VALUES (${tenantId}::uuid, ${name}, 1, now(), now())
    ON CONFLICT (tenant_id, name)
    DO UPDATE SET value = counters.value + 1, updated_at = now()
    RETURNING value
  `;
  const value = Number(rows[0]?.value ?? 1);
  return `${prefix}${String(value).padStart(width, '0')}`;
}

/** Next counter value without formatting (e.g. member sequence). */
export async function nextCounter(tx: Tx, tenantId: string, name: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO counters (tenant_id, name, value, created_at, updated_at)
    VALUES (${tenantId}::uuid, ${name}, 1, now(), now())
    ON CONFLICT (tenant_id, name)
    DO UPDATE SET value = counters.value + 1, updated_at = now()
    RETURNING value
  `;
  return Number(rows[0]?.value ?? 1);
}
