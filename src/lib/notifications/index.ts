import { db } from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';

import { staffInbox } from './transport';
import type { NotificationTemplate } from './templates';

export type { NotificationTemplate } from './templates';
export { renderNotification } from './templates';
export { transportStatus, resolveTransport, staffInbox } from './transport';
export { dispatchPendingNotifications } from './dispatch';

/**
 * Delivery states for a `Notification` row.
 *
 * - `pending`      nobody has been told yet. Staff rows in this state are what
 *                  the dashboard surfaces as "reservas sin avisar".
 * - `processing`   un worker reclamó la fila y está enviando. Es un estado
 *                  TRANSITORIO, pero sobrevive a la muerte del proceso: si la
 *                  función serverless se corta entre el reclamo y la
 *                  respuesta del proveedor, la fila queda acá para siempre.
 *                  Por eso el reclamo vence (`STALE_CLAIM_MS`) y por eso una
 *                  fila vencida cuenta como sin atender: si no, el mail no
 *                  salió y el panel —que es el canal de respaldo justamente
 *                  para que no se pierda una reserva— mostraba cero
 *                  pendientes.
 * - `sent`     a transport delivered it (see transport.ts).
 * - `seen`     no transport was configured, but a person acknowledged it in
 *              the panel. Distinct from `sent` on purpose: one means the
 *              system delivered it, the other means a human noticed. Merging
 *              them would make "did the email actually go out?" unanswerable.
 * - `failed`   a transport tried and the provider rejected it. Stays visible
 *              in the panel, because a failed notification is exactly the
 *              case where somebody has to act manually.
 */
export const NOTIFICATION_STATUS = {
  pending: 'pending',
  processing: 'processing',
  sent: 'sent',
  seen: 'seen',
  failed: 'failed',
} as const;

/**
 * Cuánto puede durar un reclamo antes de considerarse abandonado.
 *
 * Vive acá y no en dispatch.ts porque lo usan los dos lados: el despachador
 * para poder volver a tomar una fila colgada, y el panel para poder
 * mostrarla. Si los dos números se separan aparece la peor combinación
 * posible — una fila que el despachador no vuelve a tomar y el panel tampoco
 * muestra.
 */
export const STALE_CLAIM_MS = 5 * 60_000;

/** Rows the salon still has to act on. */
export const UNATTENDED_STATUSES = [NOTIFICATION_STATUS.pending, NOTIFICATION_STATUS.failed];

/**
 * Filtro de "avisos que el salón todavía tiene que atender".
 *
 * Incluye los reclamos vencidos, que es lo que hacía falta: una fila colgada
 * en `processing` no está ni en `pending` ni en `failed`, así que
 * desaparecía del panel sin que el mail hubiera salido. La dueña abría el
 * Dashboard, veía todo limpio, y la clienta aparecía al otro día a un turno
 * que nadie había preparado.
 */
export function unattendedStaffWhere(now: Date = new Date()): Prisma.NotificationWhereInput {
  return {
    channel: 'staff',
    OR: [
      { status: { in: [...UNATTENDED_STATUSES] } },
      {
        status: NOTIFICATION_STATUS.processing,
        attemptedAt: { lt: new Date(now.getTime() - STALE_CLAIM_MS) },
      },
    ],
  };
}

type LogNotificationInput = {
  to: string;
  template: NotificationTemplate;
  payload: Prisma.InputJsonObject;
};

type StaffNotificationInput = Pick<LogNotificationInput, 'template' | 'payload'>;

/**
 * The plain record is exported so a booking can enqueue its staff outbox row
 * inside the SAME transaction as the appointment. `notifyStaff()` remains
 * the convenient best-effort API for actions that do not have a transaction.
 */
export function staffNotificationData({ template, payload }: StaffNotificationInput) {
  return {
    channel: 'staff',
    // Resolve at write time: the row records the intended inbox, and `panel`
    // truthfully represents the fallback when email is not configured yet.
    to: staffInbox() ?? 'panel',
    template,
    payload,
    status: NOTIFICATION_STATUS.pending,
  } as const;
}

/**
 * Records the intent to notify a CLIENT.
 *
 * Still `channel: 'whatsapp'` and still not delivered: there is no WhatsApp
 * Business API provider connected, and inventing one would be worse than
 * the honest `pending`. What changed is that these rows are no longer the
 * only thing that happens — `notifyStaff` below covers the case that
 * actually mattered, which was the salon never finding out at all.
 */
export async function logNotification({ to, template, payload }: LogNotificationInput): Promise<void> {
  try {
    await db.notification.create({
      data: { channel: 'whatsapp', to, template, payload, status: NOTIFICATION_STATUS.pending },
    });
  } catch {
    // Best-effort — never let a notification-record failure break the
    // booking/cancellation flow that triggered it.
  }
}

/**
 * Records that the salon needs to know something.
 *
 * This is the row the dashboard reads and the dispatcher emails. Written
 * even when no email transport is configured: without a provider the panel
 * IS the delivery channel, and a row that was never created can't be shown
 * there either.
 */
export async function notifyStaff({
  template,
  payload,
}: {
  template: NotificationTemplate;
  payload: Prisma.InputJsonObject;
}): Promise<void> {
  try {
    await db.notification.create({ data: staffNotificationData({ template, payload }) });
  } catch {
    // Same contract as logNotification: the booking already committed.
  }
}
