import 'server-only';

import { Prisma } from '@/generated/prisma/client';
import { ACTIVE_APPOINTMENT_STATUSES } from '@/lib/appointment-status';
import { isProfessionalFreeForSlot } from '@/lib/availability/engine';
import { minutesToTime } from '@/lib/availability/time';
import { businessIsoDate, businessMinutes, businessStartOfDay } from '@/lib/business-time';
import { db } from '@/lib/db';
import {
  isSlotRace,
  isUniqueViolation,
  retryOnPublicCodeCollision,
  retryOnSerializationFailure,
} from '@/lib/db-errors';
import { fitsGap } from '@/lib/gaps/match';
import { findCancelled, openGapWhere } from '@/lib/gaps/queries';
import type { NewWaitlistEntry } from '@/lib/gaps/schema';
import { logNotification } from '@/lib/notifications';
import { generatePublicCode } from '@/lib/public-code';
import { normalizePhoneForDisplay } from '@/lib/whatsapp';

/** Un rechazo que se le puede explicar a quien está usando el panel. */
export class GapError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409 = 409,
  ) {
    super(message);
    this.name = 'GapError';
  }
}

export async function addToWaitlist(input: NewWaitlistEntry): Promise<{ id: string }> {
  const service = await db.service.findFirst({
    where: { id: input.serviceId, active: true, mode: 'individual' },
    select: { id: true },
  });
  if (!service) throw new GapError('Ese servicio ya no está disponible. Elegí otro.');

  const phone = normalizePhoneForDisplay(input.phone);
  const { firstName, lastName } = input;
  try {
    // El teléfono identifica a la clienta en todo el sistema. Si ya vino antes
    // es la misma fila, y desde el panel se pueden corregir sus datos.
    return await db.waitlistEntry.create({
      data: {
        window: input.window,
        service: { connect: { id: service.id } },
        client: {
          connect: await db.client.upsert({
            where: { phone },
            create: { firstName, lastName, phone },
            update: { firstName, lastName },
            select: { id: true },
          }),
        },
      },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new GapError('Esa persona ya está esperando ese servicio.');
    }
    throw error;
  }
}

export async function removeFromWaitlist(entryId: string): Promise<void> {
  const removed = await db.waitlistEntry.updateMany({
    where: { id: entryId, status: 'waiting' },
    data: { status: 'removed', resolvedAt: new Date() },
  });
  if (removed.count === 0) throw new GapError('Esa persona ya no está en la espera.', 404);
}

/**
 * Le da el lugar de un turno cancelado a alguien de la espera.
 *
 * Son tres cambios que valen juntos o no valen: se crea el turno, queda atado
 * al que se canceló, y la persona sale de la espera. Todo se vuelve a
 * comprobar ACÁ ADENTRO y no con lo que mostraba la pantalla: entre que se
 * abrió y se tocó el botón, ese horario se pudo reservar desde la web.
 */
export async function assignGap(gapId: string, entryId: string) {
  try {
    const result = await retryOnPublicCodeCollision(() =>
      retryOnSerializationFailure(() =>
        db.$transaction(
          async (tx) => {
            const [gap] = await findCancelled(tx, { ...openGapWhere(new Date()), id: gapId });
            if (!gap) throw new GapError('Ese hueco ya no está libre.');

            const entry = await tx.waitlistEntry.findFirst({
              where: { id: entryId, status: 'waiting', service: { active: true } },
              include: { client: true, service: true },
            });
            if (!entry) throw new GapError('Esa persona ya no está en la espera.');

            const { client, service } = entry;
            const start = businessMinutes(gap.startsAt);
            const fits = fitsGap(
              {
                start,
                end: start + (gap.endsAt.getTime() - gap.startsAt.getTime()) / 60_000,
                serviceIds: new Set(gap.professional.services.map((link) => link.serviceId)),
              },
              {
                serviceId: service.id,
                durationMinutes: service.durationMinutes,
                window: entry.window,
              },
            );
            if (!fits) throw new GapError('Ese servicio no entra en este hueco.');

            const time = minutesToTime(start);
            const free = await isProfessionalFreeForSlot(
              tx,
              gap.professionalId,
              service,
              businessStartOfDay(gap.startsAt),
              time,
            );
            if (!free) throw new GapError('Ese horario se acaba de ocupar.');

            const endsAt = new Date(gap.startsAt.getTime() + service.durationMinutes * 60_000);
            const overlapping = await tx.appointment.findFirst({
              where: {
                clientId: client.id,
                status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
                startsAt: { lt: endsAt },
                endsAt: { gt: gap.startsAt },
              },
              select: { id: true },
            });
            if (overlapping) throw new GapError('Esa persona ya tiene otro turno a esa hora.');

            const appointment = await tx.appointment.create({
              data: {
                publicCode: generatePublicCode(),
                clientId: client.id,
                serviceId: service.id,
                professionalId: gap.professionalId,
                startsAt: gap.startsAt,
                endsAt,
                // Lo carga el salón después de hablar con la persona: no queda
                // nada pendiente de confirmar.
                status: 'confirmed',
                confirmationMode: service.confirmationMode,
                serviceMode: service.mode,
                serviceNameSnapshot: service.name,
                servicePriceSnapshot: service.price,
                servicePriceVisibleSnapshot: service.priceVisible,
                serviceDurationMinutesSnapshot: service.durationMinutes,
                source: 'admin',
                recoveredFromId: gap.id,
              },
            });
            await tx.waitlistEntry.update({
              where: { id: entry.id },
              data: { status: 'assigned', resolvedAt: new Date() },
            });
            return { appointment, client, service, time };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        ),
      ),
    );

    const { appointment, client, service, time } = result;
    await logNotification({
      to: client.phone,
      template: 'appointment_confirmed',
      payload: {
        publicCode: appointment.publicCode,
        serviceId: service.id,
        serviceName: service.name,
        isoDate: businessIsoDate(appointment.startsAt),
        time,
        clientName: `${client.firstName} ${client.lastName}`,
        clientPhone: client.phone,
      },
    });
    return { appointmentId: appointment.id, publicCode: appointment.publicCode };
  } catch (error) {
    if (isSlotRace(error)) throw new GapError('Ese horario se acaba de ocupar.');
    throw error;
  }
}
