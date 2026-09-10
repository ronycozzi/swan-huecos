'use server';

import { db } from '@/lib/db';
import { isSlotRace } from '@/lib/db-errors';
import { isProfessionalFreeForSlot, resolveAnyProfessional } from '@/lib/availability/engine';
import { timeToMinutes, dateAtMinutes } from '@/lib/availability/time';
import { isValidTime } from '@/lib/validation/contact';
import { rateLimit, subjectNamespace } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/request-ip';
import { isValidIsoDate } from '@/lib/calendar-range';
import { businessDateFromIsoDate } from '@/lib/business-time';
import { isValidEntityId, isValidOptionalEntityId } from '@/lib/validation/entity-id';
import { isWithinPublicBookingWindow } from '@/lib/booking-window';
import { selectedAddOnMinutes } from '@/lib/availability/add-on-duration';

const HOLD_TTL_MINUTES = 5;

export type CreateHoldInput = {
  serviceId: string;
  professionalId: string | null;
  isoDate: string;
  time: string;
  /**
   * Add-ons chosen in the estimate step. They arrive here because they make
   * the appointment LONGER: holding only the bare service's length let a
   * second visitor take the minutes this booking was about to occupy.
   */
  addOnIds?: string[];
};

export type ReleaseHoldInput = CreateHoldInput & { holdId: string };

export type EstimateAddOn = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
};

export type BookingEstimate = {
  serviceName: string;
  durationMinutes: number;
  price: number | null;
  addOns: EstimateAddOn[];
};

/**
 * Price and add-ons for the service the visitor just picked.
 *
 * `priceVisible` is honoured here as the quote's publication switch. The
 * catalogue intentionally never serializes prices; this action is the one
 * place the amount may reach a visitor, after they select a service.
 *
 * Add-ons keep their prices either way — they are separate items the salon
 * published with a price of their own, and hiding those would leave the
 * visitor ticking boxes with no idea what they cost.
 */
export async function getBookingEstimate(serviceId: string): Promise<BookingEstimate | null> {
  if (!isValidEntityId(serviceId)) return null;
  // Endpoint público sin autenticar, igual que sus hermanas: `getAvailableSlots`
  // (60/min), `createHold` (30/5min) y `createAppointment` (10/10min) están
  // limitadas justamente para que no se puedan usar como amplificador de
  // carga contra la base, y ésta era la única que había quedado afuera. El
  // tope es generoso: una visitante toca a lo sumo unos pocos servicios.
  const ip = await getClientIp();
  if (!(await rateLimit(`estimate:${ip}`, 60, 60_000, { namespace: subjectNamespace('estimate', ip) })))
    return null;

  const service = await db.service.findUnique({
    where: { id: serviceId, active: true },
    select: {
      name: true,
      durationMinutes: true,
      price: true,
      priceVisible: true,
      addOns: {
        where: { addOn: { active: true } },
        orderBy: { addOn: { displayOrder: 'asc' } },
        select: {
          addOn: {
            select: { id: true, name: true, description: true, price: true, durationMinutes: true },
          },
        },
      },
    },
  });
  if (!service) return null;

  return {
    serviceName: service.name,
    durationMinutes: service.durationMinutes,
    price: service.priceVisible && service.price != null ? Number(service.price) : null,
    addOns: service.addOns.map(({ addOn }) => ({ ...addOn, price: Number(addOn.price) })),
  };
}

/**
 * `service_unavailable` and `past_slot` used to be folded into `invalid`,
 * and the widget renders anything that isn't `rate_limited` as "Ese horario
 * se acaba de ocupar". So deactivating a service from /admin while someone
 * had the widget open told that client another customer had taken their
 * slot — then told them the same thing about every other slot, and every
 * other date, because the refetch legitimately returns nothing for an
 * inactive service. A dead end, with the blame pointed at the wrong cause.
 */
export type CreateHoldResult =
  | {
      ok: true;
      holdId: string;
      expiresAt: string;
      // Returned only once a real slot is held, never in the initial
      // catalog payload. This lets the final booking estimate show a value
      // without publishing the salon's pricing across the landing page.
      estimate: BookingEstimate;
    }
  | {
      ok: false;
      reason: 'conflict' | 'invalid' | 'rate_limited' | 'service_unavailable' | 'past_slot';
    };

class HoldConflictError extends Error {}
class ServiceUnavailableError extends Error {}

/**
 * Reserves a slot for HOLD_TTL_MINUTES while the client fills in their
 * details, so a second visitor can't reach checkout for the same slot in
 * the meantime. This is a UX improvement, not the correctness guarantee —
 * `createAppointment` still re-validates inside a serializable transaction
 * regardless of whether a hold exists.
 */
export async function createHold(input: CreateHoldInput): Promise<CreateHoldResult> {
  const ip = await getClientIp();
  if (!(await rateLimit(`hold:${ip}`, 30, 5 * 60_000, { namespace: subjectNamespace('hold', ip) }))) {
    return { ok: false, reason: 'rate_limited' };
  }

  if (!input || typeof input !== 'object') return { ok: false, reason: 'invalid' };

  if (
    !isValidEntityId(input.serviceId) ||
    !isValidOptionalEntityId(input.professionalId) ||
    !isValidTime(input.time)
  ) {
    return { ok: false, reason: 'invalid' };
  }

  if (
    input.addOnIds !== undefined &&
    (!Array.isArray(input.addOnIds) ||
      input.addOnIds.length > 20 ||
      input.addOnIds.some((id) => !isValidEntityId(id)))
  ) {
    return { ok: false, reason: 'invalid' };
  }

  if (!isValidIsoDate(input.isoDate)) return { ok: false, reason: 'invalid' };
  if (!isWithinPublicBookingWindow(input.isoDate)) {
    return { ok: false, reason: 'invalid' };
  }
  const date = businessDateFromIsoDate(input.isoDate);

  const startMinutes = timeToMinutes(input.time);
  const startsAt = dateAtMinutes(date, startMinutes);

  // Only the public flow calls this action — a backdated hold has no
  // legitimate use here (see Phase 2 audit).
  if (startsAt.getTime() < Date.now()) return { ok: false, reason: 'past_slot' };

  // Swept OUTSIDE the transaction below, and not awaited for correctness:
  // it is housekeeping, not part of this hold's atomicity. No background job
  // exists in this deployment target, so expired rows are cleared whenever a
  // new hold is created. A failure here is harmless — engine.ts filters
  // expired holds on read anyway, so a leftover row never blocks a slot.
  void db.appointmentHold.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});

  try {
    /**
     * READ COMMITTED, deliberately — this was Serializable for a few hours
     * and it was a clear net loss.
     *
     * The reasoning for Serializable was that this is a check-then-write
     * with no unique index behind it (uniqueness would have to exclude
     * expired rows, and a partial index predicate can't call `now()`), so
     * two visitors clicking "Continuar" on the same slot milliseconds apart
     * could both insert a hold.
     *
     * Then I measured it. Six concurrent holds, four rounds, against this
     * project's own database:
     *
     *     Read Committed   24/24 succeed
     *     Serializable      4/24 succeed
     *
     * and the same 4/24 for visitors holding slots with DIFFERENT
     * professionals, who are not competing for anything. AppointmentHold is
     * intrinsically tiny (5-minute TTL, only bookings in flight), so
     * Postgres always seq-scans it; that escalates to a relation-level
     * predicate lock, and every concurrent insert becomes a read/write
     * conflict. It is structural, not a small-data artifact, and it does not
     * improve as the salon gets busier — it gets worse.
     *
     * So the trade was: prevent a duplicate hold that costs the loser a
     * conflict message at the last step, by making 83% of simultaneous
     * "Continuar" clicks fail outright. Correctness never depended on this
     * transaction — createAppointment re-validates inside its own
     * Serializable transaction, backed by the partial unique index. The hold
     * is a courtesy, and a courtesy must not be the thing that breaks.
    */
    const result = await db.$transaction(async (tx) => {
      // Read the service in the same transaction that creates the hold.
      // Otherwise an admin could deactivate it or change its duration after
      // the public pre-read and we would still return a successful hold built
      // from stale configuration.
      const service = await tx.service.findUnique({
        where: { id: input.serviceId, active: true },
        include: {
          addOns: {
            where: { addOn: { active: true } },
            orderBy: { addOn: { displayOrder: 'asc' } },
            include: {
              addOn: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                  price: true,
                  durationMinutes: true,
                },
              },
            },
          },
        },
      });
      if (!service) throw new ServiceUnavailableError();

      // The add-ons the visitor ticked decide how long this really is. Read
      // each id from this service's current catalog and reject a stale or
      // tampered selection rather than silently dropping it. Otherwise a
      // client could receive a valid hold and estimate without the extra she
      // chose, only to fail five minutes later at final submission.
      const selectedAddOnIds = [...new Set(input.addOnIds ?? [])];
      const availableAddOns = new Map(service.addOns.map(({ addOn }) => [addOn.id, addOn]));
      const selectedAddOns = selectedAddOnIds.map((id) => availableAddOns.get(id));
      if (selectedAddOns.some((addOn) => !addOn)) throw new ServiceUnavailableError();

      const extraMinutes = selectedAddOnMinutes(
        service.addOns.map(({ addOn }) => addOn),
        selectedAddOnIds,
      );

      const professionalId = input.professionalId
        ? (await isProfessionalFreeForSlot(tx, input.professionalId, service, date, input.time, {
            extraMinutes,
          }))
          ? input.professionalId
          : null
        : await resolveAnyProfessional(
            tx,
            input.serviceId,
            service,
            date,
            input.time,
            extraMinutes,
          );

      if (!professionalId) throw new HoldConflictError();

      const endsAt = dateAtMinutes(date, startMinutes + service.durationMinutes + extraMinutes);
      const expiresAt = new Date(Date.now() + HOLD_TTL_MINUTES * 60_000);

      const hold = await tx.appointmentHold.create({
        data: { serviceId: service.id, professionalId, startsAt, endsAt, expiresAt },
      });
      return {
        hold,
        estimate: {
          serviceName: service.name,
          durationMinutes: service.durationMinutes,
          price: service.priceVisible && service.price != null ? Number(service.price) : null,
          addOns: service.addOns.map(({ addOn }) => ({ ...addOn, price: Number(addOn.price) })),
        },
      };
    });

    return {
      ok: true,
      holdId: result.hold.id,
      expiresAt: result.hold.expiresAt.toISOString(),
      estimate: result.estimate,
    };
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      return { ok: false, reason: 'service_unavailable' };
    }
    if (error instanceof HoldConflictError) return { ok: false, reason: 'conflict' };
    // Still possible even at Read Committed if the transaction loses a race
    // some other way; the client's outcome is identical to losing the
    // freedom check, so it gets the same answer rather than a 500.
    if (isSlotRace(error)) return { ok: false, reason: 'conflict' };
    throw error;
  }
}

/** Best-effort release — safe to call with a stale or already-expired id. */
export async function releaseHold(input: ReleaseHoldInput): Promise<void> {
  if (!input || typeof input !== 'object') return;
  // Misma razón que en getBookingEstimate. El tope es alto porque una sola
  // visitante puede liberar varios holds en una sesión larga si va y vuelve
  // entre pasos.
  const ip = await getClientIp();
  if (!(await rateLimit(`release:${ip}`, 60, 5 * 60_000, { namespace: subjectNamespace('release', ip) })))
    return;
  if (
    !isValidEntityId(input.holdId) ||
    !isValidEntityId(input.serviceId) ||
    !isValidOptionalEntityId(input.professionalId) ||
    !isValidIsoDate(input.isoDate) ||
    !isValidTime(input.time)
  ) {
    return;
  }

  const date = businessDateFromIsoDate(input.isoDate);
  const startsAt = dateAtMinutes(date, timeToMinutes(input.time));
  await db.appointmentHold.deleteMany({
    where: {
      id: input.holdId,
      serviceId: input.serviceId,
      startsAt,
      ...(input.professionalId ? { professionalId: input.professionalId } : {}),
    },
  });
}
