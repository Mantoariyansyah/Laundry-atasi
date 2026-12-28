import type { Tx } from './prisma.js';

export interface AuditInput {
  tenantId: string;
  actorUserId?: string | null;
  actorType?: 'user' | 'system';
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
  requestId?: string | null;
}

/** Appends an audit row; never throws to the caller's business flow (best-effort audit). */
export async function writeAudit(tx: Tx, input: AuditInput): Promise<void> {
  try {
    await tx.auditLog.create({
      data: {
        tenantId: input.tenantId,
        actorUserId: input.actorUserId ?? null,
        actorType: input.actorType ?? 'user',
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        beforeData: (input.before ?? undefined) as never,
        afterData: (input.after ?? undefined) as never,
        ipAddress: input.ipAddress ?? null,
        requestId: input.requestId ?? null,
      },
    });
  } catch {
    // Audit failures must not roll back the business transaction.
  }
}
