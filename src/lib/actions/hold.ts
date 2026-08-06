'use server';

import { db } from '@/lib/db';
import { isProfessionalFreeForSlot, resolveAnyProfessional } from '@/lib/availability/engine';
import { timeToMinutes, dateAtMinutes } from '@/lib/availability/time';
import { isValidTime } from '@/lib/validation/contact';
import { rateLimit } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/request-ip';

const HOLD_TTL_MINUTES = 5;

export type CreateHoldInput = {
  serviceId: string;
  professionalId: string | null;
  isoDate: string;
  time: string;
};

export type CreateHoldResult =
  | { ok: true; holdId: string; expiresAt: string }
  | { ok: false; reason: 'conflict' | 'invalid' | 'rate_limited' };

class HoldConflictError extends Error {}

/**
 * Reserves a slot for HOLD_TTL_MINUTES while the client fills in their
 * details, so a second visitor can't reach checkout for the same slot in
 * the meantime. This is a UX improvement, not the correctness guarantee —
 * `createAppointment` still re-validates inside a serializable transaction
 * regardless of whether a hold exists.
 */
export async function createHold(input: CreateHoldInput): Promise<CreateHoldResult> {
  const ip = await getClientIp();
  if (!rateLimit(`hold:${ip}`, 30, 5 * 60_000)) return { ok: false, reason: 'rate_limited' };

  if (!isValidTime(input.time)) return { ok: false, reason: 'invalid' };

  const date = new Date(input.isoDate);
  if (Number.isNaN(date.getTime())) return { ok: false, reason: 'invalid' };

  const service = await db.service.findUnique({ where: { id: input.serviceId, active: true } });
  if (!service) return { ok: false, reason: 'invalid' };

  const startMinutes = timeToMinutes(input.time);
  const startsAt = dateAtMinutes(date, startMinutes);
  const endsAt = dateAtMinutes(date, startMinutes + service.durationMinutes);
  const expiresAt = new Date(Date.now() + HOLD_TTL_MINUTES * 60_000);

  try {
    const hold = await db.$transaction(async (tx) => {
      // Opportunistic cleanup — no background job in this deployment target,
      // so expired holds are swept whenever a new one is created instead.
      await tx.appointmentHold.deleteMany({ where: { expiresAt: { lt: new Date() } } });

      const professionalId = input.professionalId
        ? (await isProfessionalFreeForSlot(tx, input.professionalId, service, date, input.time))
          ? input.professionalId
          : null
        : await resolveAnyProfessional(tx, input.serviceId, service, date, input.time);

      if (!professionalId) throw new HoldConflictError();

      return tx.appointmentHold.create({
        data: { serviceId: service.id, professionalId, startsAt, endsAt, expiresAt },
      });
    });

    return { ok: true, holdId: hold.id, expiresAt: hold.expiresAt.toISOString() };
  } catch (error) {
    if (error instanceof HoldConflictError) return { ok: false, reason: 'conflict' };
    throw error;
  }
}

/** Best-effort release — safe to call with a stale or already-expired id. */
export async function releaseHold(holdId: string): Promise<void> {
  await db.appointmentHold.deleteMany({ where: { id: holdId } });
}
