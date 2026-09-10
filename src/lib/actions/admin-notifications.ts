'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import {
  NOTIFICATION_STATUS,
  dispatchPendingNotifications,
  unattendedStaffWhere,
} from '@/lib/notifications';
import type { DispatchResult } from '@/lib/notifications/dispatch';
import { isValidEntityId } from '@/lib/validation/entity-id';
import { UNATTENDED_DASHBOARD_LIMIT } from '@/lib/queries/admin-dashboard';



/**
 * Marks the salon's outstanding booking alerts as acknowledged.
 *
 * `seen`, not `sent`: nothing was delivered, a person looked at it. Keeping
 * the two apart is what lets /admin/publicacion answer "is email delivery
 * actually working?" — collapsing them would make an unconfigured install
 * indistinguishable from a working one.
 *
 * Takes the ids that were ON SCREEN. It used to be an unfiltered
 * `updateMany` over every unattended row, while the dashboard renders at
 * most UNATTENDED_DASHBOARD_LIMIT of them — so with more outstanding than
 * that, the operator saw a few, pressed the button, and the ones they never
 * laid eyes on were marked seen and gone. On a component that exists
 * precisely so a booking cannot fall through the gap, the dismiss button was
 * opening one. Passing ids also means a booking that arrives between render
 * and click is not swallowed by it.
 */
export async function acknowledgeStaffNotifications(ids: string[]): Promise<void> {
  const user = await requireAdmin();
  // Server Action arguments are untrusted at runtime despite the TypeScript
  // signature. Bound this to the same rows the dashboard can display —
  // importado, no vuelto a escribir: la constante decía 20 mientras el
  // Dashboard mostraba 8, y dos números que tienen que ser el mismo no
  // pueden vivir en dos archivos.
  if (!Array.isArray(ids)) return;
  const safeIds = [...new Set(ids)].filter(isValidEntityId).slice(0, UNATTENDED_DASHBOARD_LIMIT);
  if (safeIds.length === 0) return;

  const { count } = await db.notification.updateMany({
    // Mismo filtro que el que las mostró: si el Dashboard lista un reclamo
    // vencido, el botón tiene que poder descartarlo. Con el filtro viejo el
    // botón lo dejaba en pantalla y la dueña lo apretaba una y otra vez.
    where: { id: { in: safeIds }, ...unattendedStaffWhere() },
    data: { status: NOTIFICATION_STATUS.seen },
  });

  if (count > 0) {
    await logAudit(user.id, 'notifications.acknowledged', 'Notification', undefined, { count });
  }
  revalidatePath('/admin');
}

/**
 * Retries delivery on demand. Useful right after configuring the provider:
 * without it the backlog would only drain on the next booking, which is the
 * one moment nobody wants to be testing credentials.
 *
 * Devuelve el resultado, y eso es el arreglo: antes era `Promise<void>` y el
 * botón mostraba "Reintento de envío ejecutado." en verde con sólo no haber
 * tirado una excepción. Con el dominio del remitente sin verificar en Resend
 * fallan los diez envíos y el cartel decía que salió todo bien; la dueña lo
 * apretaba de nuevo, verde otra vez, y las filas seguían en rojo abajo.
 */
export async function retryNotificationDispatch(): Promise<DispatchResult> {
  await requireAdmin();
  const result = await dispatchPendingNotifications({ retryFailed: true });
  revalidatePath('/admin');
  revalidatePath('/admin/publicacion');
  return result;
}
