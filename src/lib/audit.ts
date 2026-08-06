import { db } from '@/lib/db';

export async function logAudit(
  userId: string,
  action: string,
  entity: string,
  entityId?: string,
  metadata?: object,
) {
  await db.auditLog.create({
    data: { userId, action, entity, entityId, metadata },
  });
}
