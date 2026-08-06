'use server';

import { db } from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';
import {
  computeDaySlots,
  isProfessionalFreeForSlot,
  resolveAnyProfessional,
  type ComputedSlot,
} from '@/lib/availability/engine';
import { timeToMinutes, dateAtMinutes } from '@/lib/availability/time';
import { logNotification } from '@/lib/notifications';

export async function getAvailableSlots(
  serviceId: string,
  professionalId: string | null,
  isoDate: string,
): Promise<ComputedSlot[]> {
  const date = new Date(isoDate);
  return computeDaySlots({ date, serviceId, professionalId });
}

export type CreateAppointmentInput = {
  serviceId: string;
  professionalId: string | null;
  isoDate: string;
  time: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  notes?: string;
  /** 'web' (public booking flow, default) or 'admin' (manual/reschedule from the panel). */
  source?: string;
  /** Hold id from `createHold`, if the client went through the hold step. */
  holdId?: string;
};

export type CreateAppointmentResult =
  | { ok: true; publicCode: string }
  | { ok: false; reason: 'conflict' | 'invalid' };

function generatePublicCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

/**
 * Confirms immediately on success (automatic confirmation policy for green
 * slots, per brief). Never trusts the client's slot state — re-validates
 * inside a Serializable transaction so two concurrent bookings for the same
 * slot can't both succeed; the loser gets a clear conflict result instead of
 * a corrupted double-booking.
 */
export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<CreateAppointmentResult> {
  const date = new Date(input.isoDate);
  const service = await db.service.findUnique({ where: { id: input.serviceId, active: true } });
  if (!service) return { ok: false, reason: 'invalid' };

  if (!input.firstName.trim() || !input.lastName.trim() || !input.phone.trim()) {
    return { ok: false, reason: 'invalid' };
  }

  const startMinutes = timeToMinutes(input.time);
  const startsAt = dateAtMinutes(date, startMinutes);
  const endsAt = dateAtMinutes(date, startMinutes + service.durationMinutes);

  try {
    const result = await db.$transaction(
      async (tx) => {
        // Consume the hold before checking freedom, so the client's own
        // hold doesn't count against itself in the check below. If the
        // check then fails and the transaction rolls back, the delete rolls
        // back with it — harmless, since a real conflict means someone
        // else's confirmed appointment already occupies the slot.
        if (input.holdId) {
          await tx.appointmentHold.deleteMany({ where: { id: input.holdId } });
        }

        const professionalId = input.professionalId
          ? (await isProfessionalFreeForSlot(tx, input.professionalId, service, date, input.time))
            ? input.professionalId
            : null
          : await resolveAnyProfessional(tx, input.serviceId, service, date, input.time);

        if (!professionalId) {
          throw new SlotConflictError();
        }

        const client = await tx.client.upsert({
          where: { phone: input.phone },
          update: { firstName: input.firstName, lastName: input.lastName, email: input.email },
          create: {
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            email: input.email,
            consentAt: new Date(),
          },
        });

        const code = generatePublicCode();
        const status = service.confirmationMode === 'automatic' ? 'confirmed' : 'pending';

        await tx.appointment.create({
          data: {
            publicCode: code,
            clientId: client.id,
            serviceId: service.id,
            professionalId,
            startsAt,
            endsAt,
            status,
            confirmationMode: service.confirmationMode,
            notes: input.notes,
            source: input.source ?? 'web',
          },
        });

        return { code, phone: client.phone, status };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await logNotification({
      to: result.phone,
      template: result.status === 'confirmed' ? 'appointment_confirmed' : 'appointment_pending',
      payload: { publicCode: result.code, serviceId: input.serviceId, isoDate: input.isoDate, time: input.time },
    });

    return { ok: true, publicCode: result.code };
  } catch (error) {
    if (error instanceof SlotConflictError) return { ok: false, reason: 'conflict' };
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      // P2002: unique constraint (exact-slot race) — P2034: serializable write conflict.
      if (error.code === 'P2002' || error.code === 'P2034') {
        return { ok: false, reason: 'conflict' };
      }
    }
    throw error;
  }
}

class SlotConflictError extends Error {}

// Client model needs a unique constraint on phone for the upsert above.
// (declared in prisma/schema.prisma)
