'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { isValidEntityId } from '@/lib/validation/entity-id';
import { ERASED_CLIENT_NAME, erasedPhoneFor, isErasedClient } from '@/lib/client-erasure';

export type EraseClientResult =
  | { ok: true; appointments: number }
  | { ok: false; reason: 'invalid' | 'not_found' | 'already_erased' };

/**
 * Ejercita el derecho al borrado que la política de privacidad promete.
 *
 * Ver `lib/client-erasure.ts` para por qué se anonimiza en vez de borrar la
 * fila. Acá está el barrido completo: dónde vive el dato personal de una
 * clienta en esta base y qué pasa con cada lugar.
 *
 * Todo dentro de una transacción: un borrado a medias —el nombre limpio pero
 * el teléfono todavía en un aviso pendiente— es peor que no haberlo hecho,
 * porque el panel diría que está borrado.
 */
export async function eraseClientData(clientId: string): Promise<EraseClientResult> {
  const user = await requireAdmin();
  if (!isValidEntityId(clientId)) return { ok: false, reason: 'invalid' };

  const client = await db.client.findUnique({
    where: { id: clientId },
    select: { id: true, firstName: true, lastName: true, phone: true },
  });
  if (!client) return { ok: false, reason: 'not_found' };
  if (isErasedClient(client.phone)) return { ok: false, reason: 'already_erased' };

  const appointments = await db.appointment.count({ where: { clientId } });

  await db.$transaction(async (tx) => {
    // 1. La fila de la clienta. El teléfono no puede quedar vacío: es la clave
    //    única, y dos borrados chocarían entre sí.
    await tx.client.update({
      where: { id: clientId },
      data: {
        firstName: ERASED_CLIENT_NAME,
        lastName: '',
        phone: erasedPhoneFor(clientId),
        email: null,
        // El consentimiento se retira junto con los datos: dejarlo sería
        // conservar la prueba de un permiso que acaba de revocarse.
        consentAt: null,
      },
    });

    // 2. Las observaciones de SUS turnos. Ahí es donde entra "soy alérgica a
    //    la parafina": es justamente el campo con la información más sensible
    //    de todo el sistema, y el que nadie recuerda que existe.
    await tx.appointment.updateMany({
      where: { clientId, notes: { not: null } },
      data: { notes: null },
    });

    // 3. Los avisos. `Notification.to` guarda el teléfono, y el `payload`
    //    guarda además `clientName` y `clientPhone` (ver el objeto que arma
    //    booking.ts). Son registros de entrega, no documentación contable, así
    //    que se borran enteros en vez de anonimizarse.
    await tx.notification.deleteMany({
      where: {
        OR: [{ to: client.phone }, { payload: { path: ['clientPhone'], equals: client.phone } }],
      },
    });

    // 4. Retenciones en curso. Son transitorias por definición (cinco
    //    minutos), pero mientras viven referencian a la clienta.
    await tx.appointmentHold.deleteMany({ where: { clientId } });

    // 5. La lista de espera. Quien pidió que la borren ya no espera nada, y
    //    dejarla ofrecería su lugar a un contacto que no existe.
    await tx.waitlistEntry.deleteMany({ where: { clientId } });
  });

  // El audit log registra QUE se borró y cuándo, sin repetir lo borrado: es la
  // prueba de que se cumplió el pedido, no una copia de respaldo del dato.
  await logAudit(user.id, 'client.erased', 'Client', clientId, { appointments });

  revalidatePath('/admin/reservas');
  revalidatePath('/admin/calendario');
  revalidatePath('/admin');

  return { ok: true, appointments };
}
