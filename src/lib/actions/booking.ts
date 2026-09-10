'use server';

import { after } from 'next/server';

import { db } from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';
import {
  computeDaySlots,
  isProfessionalFreeForSlot,
  resolveAnyProfessional,
  type ComputedSlot,
} from '@/lib/availability/engine';
import { timeToMinutes, dateAtMinutes } from '@/lib/availability/time';
import {
  logNotification,
  staffNotificationData,
  dispatchPendingNotifications,
} from '@/lib/notifications';
import {
  isValidPhone,
  isValidEmail,
  isValidTime,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
} from '@/lib/validation/contact';
import { rateLimit, subjectNamespace } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/request-ip';
import { requireAdmin, isAdminSession } from '@/lib/auth/require-admin';
import {
  isSlotRace,
  retryOnPublicCodeCollision,
  retryOnSerializationFailure,
} from '@/lib/db-errors';
import { isValidIsoDate } from '@/lib/calendar-range';
import { businessDateFromIsoDate } from '@/lib/business-time';
import { isContactablePhone, normalizePhoneForDisplay } from '@/lib/whatsapp';
import { isValidEntityId, isValidOptionalEntityId } from '@/lib/validation/entity-id';
import { isWithinPublicBookingWindow } from '@/lib/booking-window';
import { RESCHEDULE_REASON_PREFIX } from '@/lib/appointment-status';
import { clampExtraMinutes, sumAddOnMinutes } from '@/lib/availability/add-on-duration';

export async function getAvailableSlots(
  serviceId: string,
  professionalId: string | null,
  isoDate: string,
  /**
   * Force the exact grid a logged-out client would see. Needed by the
   * availability preview in /admin/horarios, whose whole purpose is to show
   * "el mismo cálculo que ve una clienta" — deriving the admin allowance
   * purely from the session made it silently show today's elapsed hours,
   * contradicting its own label on the day an admin is most likely to check.
   */
  asClient = false,
  /**
   * Minutes the visitor's chosen add-ons put on top of the service. The
   * estimate step runs BEFORE the date step, so the grid can and must offer
   * only slots the whole appointment actually fits into.
   */
  extraMinutes = 0,
): Promise<ComputedSlot[]> {
  // Public, unauthenticated endpoint that fans out to several DB queries per
  // eligible professional — throttle it like its siblings (createHold /
  // createAppointment) so it can't be scripted into a DB-load amplifier.
  // Generous cap: a real user clicking around dates stays well under it.
  const ip = await getClientIp();
  if (!(await rateLimit(`slots:${ip}`, 60, 60_000, { namespace: subjectNamespace('slots', ip) }))) {
    // THROWS rather than returning []. An empty array is indistinguishable
    // from a legitimately empty day, so a throttled lookup rendered as the
    // factual claim "no hay horarios disponibles" AND silently disabled
    // "Continuar" (selectedTimeIsAvailable needs the slot to be present).
    // Throwing routes it to the caller's catch, which shows a real message.
    // A plain Error, not a custom class: a 'use server' module may only
    // export async functions, so the marker class this started as broke the
    // build. The client doesn't discriminate anyway — its catch shows one
    // message that is true for both a throttle and a dropped connection.
    throw new Error('slots_unavailable');
  }

  // Admin surfaces may legitimately look at hours that already passed today
  // — createAppointment allows staff to log a walk-in, and the manual form
  // can only submit a slot this grid offered.
  const includeElapsedToday = asClient ? false : await isAdminSession();

  if (
    !isValidEntityId(serviceId) ||
    !isValidOptionalEntityId(professionalId) ||
    !isValidIsoDate(isoDate)
  ) {
    throw new Error('slots_unavailable');
  }
  if (!includeElapsedToday && !isWithinPublicBookingWindow(isoDate)) {
    throw new Error('slots_unavailable');
  }
  const date = businessDateFromIsoDate(isoDate);
  // Clamped, not trusted: this arrives from the browser and only ever
  // lengthens the appointment. A silly value must not be able to empty the
  // grid or, worse, shorten the booked window.
  const safeExtraMinutes = clampExtraMinutes(extraMinutes);
  return computeDaySlots({
    date,
    serviceId,
    professionalId,
    includeElapsedToday,
    extraMinutes: safeExtraMinutes,
  });
}

export type CreateAppointmentInput = {
  serviceId: string;
  professionalId: string | null;
  isoDate: string;
  time: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** Explicit acceptance of the privacy policy in the public booking flow. */
  consent: boolean;
  email?: string;
  notes?: string;
  addOnIds?: string[];
  /** 'web' (public booking flow, default) or 'admin' (manual/reschedule from the panel). */
  source?: string;
  /** Hold id from `createHold`, if the client went through the hold step. */
  holdId?: string;
};

export type CreateAppointmentResult =
  // `status` is part of the contract on purpose: a service with
  // confirmationMode 'manual' is created as 'pending', and without this the
  // success screen had no way to know — it hardcoded "Reserva confirmada"
  // and a green check for every booking, telling a client their turno was
  // confirmed when the salon still had to review it.
  | {
      ok: true;
      publicCode: string;
      id: string;
      status: 'pending' | 'confirmed';
      /**
       * El turno ya existía: esta llamada no creó nada.
       *
       * Pasa de verdad, y es el peor caso del flujo público: la reserva
       * commitea, la respuesta se pierde en el camino (4G del subte), la
       * clienta vuelve a tocar "Confirmar" y el segundo intento encuentra su
       * propio turno. Antes eso devolvía un error que la mandaba a "revisá
       * tu WhatsApp o el código que te dimos" — dos cosas que no existían: el
       * código nunca se llegó a mostrar y no hay proveedor de WhatsApp
       * conectado. Quedaba con un turno real en la agenda y ninguna forma de
       * identificarlo. Ahora se le devuelve el código del turno que YA tiene.
       */
      duplicate?: boolean;
    }
  // Same reasoning as CreateHoldResult: a deactivated service and an
  // elapsed slot are not "revisá los datos". Blaming the client's typing
  // for a state change on the salon's side leaves them re-checking a form
  // that was never wrong.
  | {
      ok: false;
      reason:
        | 'conflict'
        | 'invalid'
        | 'rate_limited'
        | 'service_unavailable'
        | 'past_slot'
        // This exact person already holds this exact slot. Distinct from
        // `conflict`: telling them somebody else took it would send them
        // looking for another time when they are, in fact, already booked.
        | 'already_booked';
    };

/**
 * Every rejection below happens BEFORE the transaction that would normally
 * consume `input.holdId` (see the comment inside it) — without this, a hold
 * from a rejected submission (bad input, rate limit, a slot that went past
 * while the client sat on the details step) never gets deleted server-side,
 * leaking the slot as unavailable to other visitors for up to its 5-minute
 * TTL even though both sides have already abandoned the attempt.
 */
async function releaseHoldIfPresent(input: CreateAppointmentInput): Promise<void> {
  if (
    !input.holdId ||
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
  await db.appointmentHold
    .deleteMany({
      where: {
        id: input.holdId,
        serviceId: input.serviceId,
        startsAt,
        ...(input.professionalId ? { professionalId: input.professionalId } : {}),
      },
    })
    .catch(() => {});
}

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
  if (!input || typeof input !== 'object') return { ok: false, reason: 'invalid' };
  // `source` is a caller-supplied string, so an 'admin' claim is only
  // trusted after verifying an actual admin session — otherwise a direct
  // POST (Server Actions are public endpoints) claiming source:'admin'
  // would skip the rate limit AND the no-backdated-slots guard below, and
  // the fraudulent row would even read as staff-authored. Only checked when
  // the flag claims admin, so the public path never touches auth().
  const isAdmin = input.source === 'admin' ? await isAdminSession() : false;

  // Manual/reschedule bookings from the admin panel are already behind auth
  // — only the public web flow needs protecting from automated flooding.
  if (!isAdmin) {
    const ip = await getClientIp();
    if (
      !(await rateLimit(`booking:${ip}`, 10, 10 * 60_000, {
        namespace: subjectNamespace('booking', ip),
      }))
    ) {
      await releaseHoldIfPresent(input);
      return { ok: false, reason: 'rate_limited' };
    }
  }

  // TypeScript types do not validate a Server Action request at runtime.
  // Guard every scalar before calling `.trim()` or sending an identifier to
  // Prisma, otherwise a crafted serialized value can turn a normal invalid
  // request into an unhandled 500.
  if (
    !isValidEntityId(input.serviceId) ||
    !isValidOptionalEntityId(input.professionalId) ||
    (input.holdId !== undefined && !isValidEntityId(input.holdId)) ||
    typeof input.isoDate !== 'string' ||
    typeof input.time !== 'string' ||
    typeof input.firstName !== 'string' ||
    typeof input.lastName !== 'string' ||
    typeof input.phone !== 'string' ||
    typeof input.consent !== 'boolean' ||
    (input.email !== undefined && typeof input.email !== 'string') ||
    (input.notes !== undefined && typeof input.notes !== 'string') ||
    (input.addOnIds !== undefined &&
      (!Array.isArray(input.addOnIds) ||
        input.addOnIds.length > 20 ||
        input.addOnIds.some((id) => !isValidEntityId(id))))
  ) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }

  // A Server Action is reachable by a direct POST, so the checkbox cannot be
  // enforced only by the client UI. An untrusted caller previously could omit
  // it and still create a booking while the database recorded `consentAt` as
  // if the person had accepted the privacy policy. Manual admin entries are
  // a separate, authenticated workflow and do not assert web consent.
  if (!isAdmin && input.consent !== true) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const phoneInput = input.phone.trim();
  const email = input.email?.trim() || undefined;
  const notes = input.notes?.trim() || undefined;

  if (!firstName || !lastName || !phoneInput) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }
  if (firstName.length > MAX_NAME_LENGTH || lastName.length > MAX_NAME_LENGTH) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }
  if (!isValidPhone(phoneInput) || !isContactablePhone(phoneInput)) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }
  if (email && (email.length > MAX_EMAIL_LENGTH || !isValidEmail(email))) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }
  if (notes && notes.length > MAX_NOTES_LENGTH) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }
  if (!isValidTime(input.time)) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }

  if (!isValidIsoDate(input.isoDate)) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }

  if (!isAdmin && !isWithinPublicBookingWindow(input.isoDate)) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'invalid' };
  }

  // Formatting characters must not create a second Client identity. Without
  // canonical storage, "011 15..." and "+54 9 11..." could reserve two
  // seats in the same class while representing the same person.
  const phone = normalizePhoneForDisplay(phoneInput);
  const date = businessDateFromIsoDate(input.isoDate);

  const service = await db.service.findUnique({ where: { id: input.serviceId, active: true } });
  if (!service) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'service_unavailable' };
  }

  const startMinutes = timeToMinutes(input.time);
  const startsAt = dateAtMinutes(date, startMinutes);

  // Only the public flow is guarded — admin/reschedule bookings may
  // legitimately log a walk-in or past slot (see Phase 2 audit: neither the
  // UI nor the server previously rejected a backdated public booking).
  // Gated on the verified `isAdmin`, not the raw `source` string.
  if (!isAdmin && startsAt.getTime() < Date.now()) {
    await releaseHoldIfPresent(input);
    return { ok: false, reason: 'past_slot' };
  }

  try {
    const result = await retryOnPublicCodeCollision(() =>
      retryOnSerializationFailure(() =>
        db.$transaction(
      async (tx) => {
        // The public pre-check above gives a fast friendly response, but it
        // is outside this transaction. Re-read the service here so an admin
        // deactivating it or changing duration/capacity while the visitor is
        // submitting cannot create a booking from a stale configuration.
        const currentService = await tx.service.findUnique({
          where: { id: input.serviceId, active: true },
          include: {
            addOns: {
              where: { addOn: { active: true } },
              include: {
                addOn: {
                  select: { id: true, name: true, price: true, durationMinutes: true },
                },
              },
            },
          },
        });
        if (!currentService) throw new ServiceUnavailableError();

        const selectedAddOnIds = [...new Set(input.addOnIds ?? [])];
        const allowedAddOns = new Map(
          currentService.addOns.map(({ addOn }) => [addOn.id, addOn]),
        );
        const selectedAddOns = selectedAddOnIds.map((id) => allowedAddOns.get(id));
        // An additional must still be active AND connected to this service
        // at commit time. This rejects stale/tampered browser selections
        // instead of recording a price for the wrong treatment.
        if (selectedAddOns.some((addOn) => !addOn)) throw new ServiceUnavailableError();

        /**
         * The appointment is as long as the service PLUS everything the
         * client added to it.
         *
         * Booking only `service.durationMinutes` meant the salon blocked an
         * hour for a turno that genuinely took ninety minutes: the
         * professional showed as free while she was still working, and the
         * next client's slot was already gone by the time she arrived. Read
         * from the catalog inside the transaction, never from the browser,
         * so the length can't be understated by a tampered request.
         */
        const extraMinutes = sumAddOnMinutes(selectedAddOns);

        // Consume the hold before checking freedom, so the client's own
        // hold doesn't count against itself in the check below. If the
        // check then fails and the transaction rolls back, the delete rolls
        // back with it — harmless, since a real conflict means someone
        // else's confirmed appointment already occupies the slot.
        if (input.holdId) {
          // The id is client-controlled. Constrain it to the booking being
          // submitted so a leaked/stale id from another slot cannot release
          // that unrelated visitor's courtesy hold.
          await tx.appointmentHold.deleteMany({
            where: {
              id: input.holdId,
              serviceId: currentService.id,
              startsAt,
              ...(input.professionalId ? { professionalId: input.professionalId } : {}),
            },
          });
        }

        const professionalId = input.professionalId
          ? (await isProfessionalFreeForSlot(
              tx,
              input.professionalId,
              currentService,
              date,
              input.time,
              { extraMinutes },
            ))
            ? input.professionalId
            : null
          : await resolveAnyProfessional(
              tx,
              input.serviceId,
              currentService,
              date,
              input.time,
              extraMinutes,
            );

        if (!professionalId) {
          throw new SlotConflictError();
        }

        /**
         * El nombre de una clienta que ya existe no se pisa desde la web.
         *
         * `phone` es la clave única y nadie verifica que quien reserva sea
         * dueño de ese número. La rama `update` reescribía `firstName`,
         * `lastName` y `email` del registro compartido — el mismo que
         * referencian TODOS sus turnos históricos. Alcanzaba con reservar con
         * el teléfono de otra persona para renombrarla en toda la agenda del
         * salón, y basta con un apellido mal tipeado para hacerlo sin mala
         * intención.
         *
         * Desde el panel sí se pisa: ahí hay una persona autenticada y es la
         * fuente autorizada para corregir los datos de su propia clienta.
         *
         * `consentAt` only changes for the public flow after the server has
         * verified an explicit checkbox value. A manual appointment must not
         * manufacture consent evidence merely because an administrator typed
         * a client's details into the calendar.
         */
        const existingClient = await tx.client.findUnique({
          where: { phone },
          select: { id: true, firstName: true, lastName: true, email: true },
        });

        const consentAt = isAdmin ? null : new Date();
        const client = existingClient
          ? await tx.client.update({
              where: { phone },
              data: {
                ...(consentAt ? { consentAt } : {}),
                // Sólo se completan huecos, salvo que la carga venga del panel.
                ...(isAdmin
                  ? { firstName, lastName, email }
                  : {
                      ...(existingClient.firstName.trim() ? {} : { firstName }),
                      ...(existingClient.lastName.trim() ? {} : { lastName }),
                      ...(existingClient.email ? {} : { email }),
                    }),
              },
            })
          : await tx.client.create({
              data: { firstName, lastName, phone, email, ...(consentAt ? { consentAt } : {}) },
            });

        /**
         * One person, one seat.
         *
         * For an individual service the partial unique index already makes a
         * second booking of the same slot impossible. Group rows are
         * deliberately excluded from it (capacity is the limit, not
         * uniqueness), so the only control was the aggregate
         * `booked < capacity` — and the same client could take two of the
         * eight seats. Verified against the database: two bookings, same
         * clientId, same startsAt, both accepted.
         *
         * What makes it worse than untidy is what the UI promises around it:
         * the network-failure copy in reservas-section says "volvé a
         * intentar — si el turno ya se había guardado, te va a avisar que
         * ese horario ya está ocupado". True for an individual service,
         * false for a class. The retry produced a second turno with a
         * different code and a second "Reserva confirmada", and the class
         * lost a seat to somebody already in it.
         */
        const alreadyBooked = await tx.appointment.findFirst({
          where: {
            clientId: client.id,
            serviceId: currentService.id,
            startsAt,
            status: { in: ['pending', 'confirmed'] },
          },
          // El código y el estado viajan con el error para poder devolvérselos
          // a la clienta: es SU turno, lo único que le falta es el número.
          select: { id: true, publicCode: true, status: true },
        });
        if (alreadyBooked) {
          throw new AlreadyBookedError({
            id: alreadyBooked.id,
            publicCode: alreadyBooked.publicCode,
            status: alreadyBooked.status === 'pending' ? 'pending' : 'confirmed',
          });
        }

        const code = generatePublicCode();
        const status =
          currentService.confirmationMode === 'automatic'
            ? ('confirmed' as const)
            : ('pending' as const);
        const endsAt = dateAtMinutes(
          date,
          startMinutes + currentService.durationMinutes + extraMinutes,
        );

        const created = await tx.appointment.create({
          data: {
            publicCode: code,
            clientId: client.id,
            serviceId: currentService.id,
            professionalId,
            startsAt,
            endsAt,
            status,
            confirmationMode: currentService.confirmationMode,
            serviceMode: currentService.mode,
            serviceNameSnapshot: currentService.name,
            servicePriceSnapshot: currentService.price,
            servicePriceVisibleSnapshot: currentService.priceVisible,
            serviceDurationMinutesSnapshot: currentService.durationMinutes,
            notes,
            addOns: {
              create: selectedAddOns.map((addOn) => ({
                addOnId: addOn!.id,
                name: addOn!.name,
                price: addOn!.price,
                durationMinutes: addOn!.durationMinutes,
              })),
            },
            // Stored from the verified session, not the raw claim — a forged
            // source:'admin' from an unauthenticated POST is recorded as
            // 'web', never mislabeled as staff-authored.
            source: isAdmin ? 'admin' : 'web',
          },
        });

        // The staff outbox is part of the booking transaction. Before this,
        // a DB failure after the appointment commit could leave a confirmed
        // turno with neither an email attempt nor the dashboard's manual
        // fallback row. A public booking now either creates both facts or
        // rolls back both; the eventual email send still stays post-response.
        if (!isAdmin) {
          await tx.notification.create({
            data: staffNotificationData({
              template: 'staff_new_booking',
              payload: {
                publicCode: code,
                serviceId: currentService.id,
                serviceName: currentService.name,
                addOns: selectedAddOns.map((addOn) => addOn!.name),
                extraMinutes,
                isoDate: input.isoDate,
                time: input.time,
                clientName: `${client.firstName} ${client.lastName}`,
                clientPhone: client.phone,
              },
            }),
          });
        }

        return {
          id: created.id,
          code,
          phone: client.phone,
          status,
          professionalId,
          serviceName: currentService.name,
          clientName: `${client.firstName} ${client.lastName}`,
          // Carried out of the transaction so the salon's alert can name
          // what was actually booked. Without this the add-ons were stored
          // and never surfaced anywhere: the client paid for the upsell in
          // her head, and the salon read "Tratamientos faciales" and blocked
          // the base duration.
          addOnNames: selectedAddOns.map((addOn) => addOn!.name),
          extraMinutes,
        };
      },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
      ),
    );

    const notificationPayload = {
      publicCode: result.code,
      serviceId: input.serviceId,
      serviceName: result.serviceName,
      addOns: result.addOnNames,
      extraMinutes: result.extraMinutes,
      isoDate: input.isoDate,
      time: input.time,
      clientName: result.clientName,
      clientPhone: result.phone,
    };

    await logNotification({
      to: result.phone,
      template: result.status === 'confirmed' ? 'appointment_confirmed' : 'appointment_pending',
      payload: notificationPayload,
    });

    // `after`, not a bare floating promise. Awaiting a third-party HTTP call
    // here would put the provider's latency (and its outages) in front of a
    // client who already has their turno — but `void dispatch()` only
    // survives on a host that keeps the process alive after responding.
    // docs/despliegue.md offers Vercel as a target, where the function is
    // frozen the moment the response is sent: the send would have been
    // killed mid-flight and the salon's alert would silently never go out.
    // `after` is the supported way to run work past the response on both
    // kinds of host, and it still runs when the action redirects or throws.
    after(() => dispatchPendingNotifications().catch(() => {}));

    return { ok: true, publicCode: result.code, id: result.id, status: result.status };
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
    await releaseHoldIfPresent(input);
      return { ok: false, reason: 'service_unavailable' };
    }
    if (error instanceof AlreadyBookedError) {
      // El hold ya no tiene sentido: el turno existe. Sin esto quedaba vivo
      // sus cinco minutos y, en un servicio grupal, se comía un cupo real.
      await releaseHoldIfPresent(input);
      // Desde el panel sí es un error: la dueña está intentando cargar algo
      // que ya está cargado y tiene que enterarse. Desde la web es la misma
      // reserva que la clienta acaba de hacer, así que se le devuelve como
      // éxito, con su código.
      if (isAdmin) return { ok: false, reason: 'already_booked' };
      return {
        ok: true,
        publicCode: error.existing.publicCode,
        id: error.existing.id,
        status: error.existing.status,
        duplicate: true,
      };
    }
    if (error instanceof SlotConflictError) return { ok: false, reason: 'conflict' };
    // isSlotRace, not a bare P2002/P2034 check: a conflict detected at COMMIT
    // never becomes a P2034 — the pg adapter raises its own
    // DriverAdapterError and Prisma passes it through. Measured on this
    // database, that is roughly three out of four real conflicts. They were
    // all rethrown here and reported to the client as a connection problem.
    if (isSlotRace(error)) return { ok: false, reason: 'conflict' };
    throw error;
  }
}

export type RescheduleAppointmentInput = {
  appointmentId: string;
  isoDate: string;
  time: string;
  professionalId: string | null;
};

export type RescheduleAppointmentResult =
  | { ok: true; publicCode: string }
  | { ok: false; reason: 'conflict' | 'invalid' | 'not_found' | 'not_active' };

/**
 * Cancels the old appointment and creates its replacement inside ONE
 * Serializable transaction. `createAppointment` opens its own transaction,
 * so the previous reschedule flow (create via `createAppointment`, then a
 * separate `appointment.update` to cancel the old one) had a real — if
 * narrow — window: a crash between those two writes left both the new and
 * the old appointment active instead of one rescheduled slot. Reuses the
 * same professional-resolution/conflict logic as `createAppointment`, just
 * against the client already on the existing appointment instead of
 * upserting one.
 */
export async function rescheduleAppointmentAtomic(
  input: RescheduleAppointmentInput,
): Promise<RescheduleAppointmentResult> {
  // Admin-only — reschedule is never part of the public flow. Exported from
  // a 'use server' file, so it's independently POST-able and must guard
  // itself rather than trust the calling action's own requireAdmin().
  await requireAdmin();

  if (
    !input ||
    typeof input !== 'object' ||
    !isValidEntityId(input.appointmentId) ||
    !isValidOptionalEntityId(input.professionalId) ||
    typeof input.isoDate !== 'string' ||
    typeof input.time !== 'string'
  ) {
    return { ok: false, reason: 'invalid' };
  }

  // Existence (and status) checked BEFORE format validation — a stale page
  // double-submitting against an appointment that's already gone should
  // always report "not found", never fall through to the generic "invalid"
  // message just because the also-stale date/time also happens to fail
  // validation.
  const existing = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    // `addOns` included: rescheduling creates a REPLACEMENT appointment, and
    // without them the replacement silently lost everything the client had
    // added — both the commercial record and the minutes those add-ons
    // occupy. See the comment where they are re-created below.
    include: { client: true, addOns: true },
  });
  if (!existing) return { ok: false, reason: 'not_found' };
  // Fast, friendly pre-check for the common case — but NOT the authoritative
  // guard: `confirmAppointment`/`completeAppointment`/`markNoShow`/
  // `cancelAppointment` in admin-appointments.ts are plain, non-transactional
  // updates, so a status change landing between this read and the
  // transaction below would sail past a check made only here. The real
  // guard is the re-read of `existing.status` as the FIRST statement inside
  // the transaction (see below) — Postgres takes its Serializable snapshot
  // at that first statement, so it will either see an already-committed
  // concurrent change, or hit a genuine write-write conflict (caught below
  // as 'conflict') if one commits mid-transaction. This first check just
  // avoids opening a transaction at all for the obviously-already-inactive
  // case.
  if (existing.status !== 'pending' && existing.status !== 'confirmed') {
    return { ok: false, reason: 'not_active' };
  }

  if (!isValidTime(input.time)) return { ok: false, reason: 'invalid' };
  if (!isValidIsoDate(input.isoDate)) return { ok: false, reason: 'invalid' };
  const date = businessDateFromIsoDate(input.isoDate);

  const startMinutes = timeToMinutes(input.time);
  const startsAt = dateAtMinutes(date, startMinutes);

  try {
    const result = await retryOnPublicCodeCollision(() =>
      retryOnSerializationFailure(() =>
        db.$transaction(
      async (tx) => {
        const code = generatePublicCode();

        // The appointment read above is intentionally only a friendly
        // pre-check. Service duration, mode and confirmation policy can be
        // edited while the reschedule dialog is open, so re-read them in
        // the same transaction that creates the replacement.
        const currentService = await tx.service.findUniqueOrThrow({
          where: { id: existing.serviceId },
        });
        // The catalog remains the authority for eligibility, buffers and
        // confirmation policy. Duration is different: a reschedule must keep
        // the time the client originally agreed to, when that snapshot exists.
        // Legacy appointments have no honest snapshot, so they retain the
        // established current-catalog fallback.
        const scheduledService = {
          ...currentService,
          durationMinutes:
            existing.serviceDurationMinutesSnapshot ?? currentService.durationMinutes,
        };

        // Authoritative status guard, performed as a real write: this
        // UPDATE's WHERE clause is evaluated against the transaction's own
        // Serializable snapshot (established by the service read just
        // above). If another already-committed action
        // cancelled/completed this appointment first, the filter simply
        // won't match — `count` is 0, nothing here gets corrupted, we abort
        // before ever touching the new appointment. A transaction racing
        // truly concurrently for the same row instead surfaces as a P2034
        // write conflict, caught below as 'conflict'. This also replaces
        // the separate cancel-update that used to run at the end — doing it
        // first means a later failure (slot no longer free) rolls back the
        // cancellation too, since the whole transaction aborts together.
        const cancelled = await tx.appointment.updateMany({
          where: { id: existing.id, status: { in: ['pending', 'confirmed'] } },
          data: {
            status: 'cancelled_by_staff',
            cancelledAt: new Date(),
            cancellationReason: `${RESCHEDULE_REASON_PREFIX}${input.isoDate} ${input.time} (nuevo código ${code})`,
          },
        });
        if (cancelled.count === 0) {
          throw new AppointmentNotActiveError();
        }

        // Frozen on the original appointment's own rows — see the note on
        // `endsAt` below. Needed here too: the slot has to be validated for
        // the length the turno actually is, not for the bare service.
        const rescheduleExtraMinutes = sumAddOnMinutes(existing.addOns);

        const professionalId = input.professionalId
          ? (await isProfessionalFreeForSlot(
              tx,
              input.professionalId,
               scheduledService,
              date,
              input.time,
              // Moving the turno onto the professional it ALREADY has is not
              // a new assignment, so it doesn't have to re-satisfy the
              // service-eligibility rule. Without this, an admin who later
              // unlinked that service from her could never reschedule the
              // existing appointment — and the failure surfaced as "ese
              // horario ya está ocupado", which blames the time slot and
              // never resolves by picking a different one.
              {
                skipServiceEligibility: input.professionalId === existing.professionalId,
                extraMinutes: rescheduleExtraMinutes,
              },
            ))
            ? input.professionalId
            : null
          : await resolveAnyProfessional(
              tx,
              existing.serviceId,
               scheduledService,
              date,
              input.time,
              rescheduleExtraMinutes,
            );

        if (!professionalId) {
          throw new SlotConflictError();
        }

        const status = currentService.confirmationMode === 'automatic' ? 'confirmed' : 'pending';
        /**
         * The replacement is as long as what was actually booked, add-ons
         * included.
         *
         * Measured before the fix: a 60-minute service with a 30-minute
         * add-on came out of a reschedule as a 60-minute turno with zero
         * add-ons. Deterministic, not a race. Two things broke at once — the
         * salon lost the record of what the client had contracted, and the
         * engine saw the professional free half an hour before she actually
         * was, so it SOLD the following slot. The next client arrived to
         * find her still working.
         *
         * Taken from the original appointment's own frozen rows, not from
         * the live catalog: re-pricing or re-timing an add-on tomorrow must
         * not rewrite a turno that was already agreed.
         */
        const endsAt = dateAtMinutes(
          date,
           startMinutes + scheduledService.durationMinutes + rescheduleExtraMinutes,
        );

        await tx.appointment.create({
          data: {
            publicCode: code,
            clientId: existing.clientId,
            serviceId: existing.serviceId,
            professionalId,
            startsAt,
            endsAt,
            status,
            confirmationMode: currentService.confirmationMode,
            serviceMode: currentService.mode,
            // Existing snapshot wins: renaming/repricing the catalog must
            // not alter a turn already agreed. Null is preserved for legacy
            // records rather than inventing historical commercial data.
            serviceNameSnapshot: existing.serviceNameSnapshot,
            servicePriceSnapshot: existing.servicePriceSnapshot,
            servicePriceVisibleSnapshot: existing.servicePriceVisibleSnapshot,
            serviceDurationMinutesSnapshot: existing.serviceDurationMinutesSnapshot,
            notes: existing.notes,
            // Copied, not re-read from the catalog: these rows ARE the
            // commercial record of what the client agreed to, frozen at the
            // moment she booked. The original is about to be cancelled, so
            // without this the only surviving copy would sit on a cancelled
            // row nobody looks at, and /admin/reservas would stop showing
            // the salon what to prepare and what to charge.
            addOns: {
              create: existing.addOns.map((addOn) => ({
                addOnId: addOn.addOnId,
                name: addOn.name,
                price: addOn.price,
                durationMinutes: addOn.durationMinutes,
              })),
            },
            source: 'admin',
          },
        });

        return {
          code,
          phone: existing.client.phone,
          status,
           serviceName: existing.serviceNameSnapshot ?? currentService.name,
          clientName: `${existing.client.firstName} ${existing.client.lastName}`,
        };
      },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
      ),
    );

    await logNotification({
      to: result.phone,
      template: result.status === 'confirmed' ? 'appointment_confirmed' : 'appointment_pending',
      payload: {
        publicCode: result.code,
        serviceId: existing.serviceId,
        serviceName: result.serviceName,
        isoDate: input.isoDate,
        time: input.time,
        clientName: result.clientName,
      },
    });

    return { ok: true, publicCode: result.code };
  } catch (error) {
    if (error instanceof AppointmentNotActiveError) return { ok: false, reason: 'not_active' };
    if (error instanceof SlotConflictError) return { ok: false, reason: 'conflict' };
    if (isSlotRace(error)) return { ok: false, reason: 'conflict' };
    throw error;
  }
}

class SlotConflictError extends Error {}
/** Lleva el turno que YA existe, para poder devolverle el código a la clienta. */
class AlreadyBookedError extends Error {
  constructor(
    readonly existing: { id: string; publicCode: string; status: 'pending' | 'confirmed' },
  ) {
    super('already booked');
  }
}
class AppointmentNotActiveError extends Error {}
class ServiceUnavailableError extends Error {}

// Client model needs a unique constraint on phone for the upsert above.
// (declared in prisma/schema.prisma)
