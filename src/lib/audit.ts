import { db } from '@/lib/db';

/**
 * Records who did what, for the admin audit trail.
 *
 * Best-effort on purpose, mirroring `logNotification`: every caller invokes
 * this AFTER its own mutation has already committed, so letting a failure
 * here propagate would report a successful operation as a failure — the
 * operator sees the admin error page, concludes the turno wasn't confirmed,
 * and re-clicks or calls the client with wrong information. The write that
 * matters is already durable by this point; losing an audit row is strictly
 * less bad than lying about the outcome.
 *
 * This is reachable, not theoretical: `AuditLog.userId` is a foreign key to
 * `User`, and sessions are JWT with no per-request DB check, so a session
 * that outlives its user row commits its mutation and then fails here with
 * a foreign-key violation on every single action.
 */
export async function logAudit(
  userId: string,
  action: string,
  entity: string,
  entityId?: string,
  metadata?: object,
) {
  try {
    await db.auditLog.create({
      data: { userId, action, entity, entityId, metadata },
    });
  } catch (error) {
    console.error('[audit] no se pudo registrar la acción', { action, entity, entityId }, error);
  }
}
