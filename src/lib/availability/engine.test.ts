import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '@/lib/db';
import { computeDaySlots, isProfessionalFreeForSlot, resolveAnyProfessional } from './engine';
import { timeToMinutes, minutesToTime, dateAtMinutes } from './time';
import { createFixture, teardownFixture } from '@/lib/test-support/fixtures';
import { toIsoDate } from '@/lib/calendar-range';
import {
  businessAddDays,
  businessDateFromIsoDate,
  businessStartOfDay,
  businessWeekday,
} from '@/lib/business-time';

/**
 * Integration tests against the real dev database — see fixtures.ts for
 * why this isn't mocked. Requires `docker compose up -d` and a seeded
 * BusinessHours row (`npm run db:seed`).
 */
describe('computeDaySlots', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  it('marks the opening slot available with no bookings yet', async () => {
    const slots = await computeDaySlots({
      date: businessDateFromIsoDate(fixture.isoDate),
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    const opening = slots.find((s) => s.time === fixture.time);
    expect(opening?.state).toBe('available');
  });

  it('marks a slot busy once a confirmed appointment occupies it', async () => {
    const date = businessDateFromIsoDate(fixture.isoDate);
    const startMinutes = timeToMinutes(fixture.time);
    const startsAt = dateAtMinutes(date, startMinutes);
    const endsAt = dateAtMinutes(date, startMinutes + 60);

    const client = await db.client.create({
      data: { firstName: 'Test', lastName: 'Client', phone: `+549${Date.now()}` },
    });
    const appointment = await db.appointment.create({
      data: {
        publicCode: `TST${Date.now()}`,
        clientId: client.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt,
        status: 'confirmed',
      },
    });

    const slots = await computeDaySlots({
      date,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    expect(slots.find((s) => s.time === fixture.time)?.state).toBe('busy');

    await db.appointment.delete({ where: { id: appointment.id } });
    await db.client.delete({ where: { id: client.id } });
  });

  it('closes the whole day when a business-wide exception applies', async () => {
    const date = businessDateFromIsoDate(fixture.isoDate);
    // Written the way createException does it — UTC midnight derived from
    // the calendar date (admin-schedule.ts). The test used to write LOCAL
    // midnight, which at UTC-3 and at UTC (CI) produces the same @db.Date
    // string as the old local-midnight LOOKUP did — so it passed either
    // way and gave the read-side fix zero coverage. Now the two sides only
    // agree if the engine really derives its key the same way production
    // writes it.
    const utcMidnight = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0),
    );
    const exception = await db.availabilityException.create({
      data: { professionalId: null, date: utcMidnight, isClosed: true, reason: 'Test holiday' },
    });

    const slots = await computeDaySlots({
      date,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    expect(slots).toEqual([]);

    await db.availabilityException.delete({ where: { id: exception.id } });
  });

  it('treats an active AppointmentHold as busy, and an expired one as free', async () => {
    const date = businessDateFromIsoDate(fixture.isoDate);
    const startMinutes = timeToMinutes(fixture.time);
    const startsAt = dateAtMinutes(date, startMinutes);
    const endsAt = dateAtMinutes(date, startMinutes + 60);

    const expiredHold = await db.appointmentHold.create({
      data: {
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt,
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    let slots = await computeDaySlots({
      date,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    expect(slots.find((s) => s.time === fixture.time)?.state).toBe('available');
    await db.appointmentHold.delete({ where: { id: expiredHold.id } });

    const activeHold = await db.appointmentHold.create({
      data: {
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt,
        expiresAt: new Date(Date.now() + 5 * 60_000),
      },
    });
    slots = await computeDaySlots({
      date,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    expect(slots.find((s) => s.time === fixture.time)?.state).toBe('busy');
    await db.appointmentHold.delete({ where: { id: activeHold.id } });
  });

  it('excludes a professional who does not offer the requested service', async () => {
    // Active, with the same weekly availability as the fixture's own
    // professional, but deliberately never linked via ProfessionalService —
    // this is the exact shape of professional that used to slip through
    // (assignable to a service they don't perform) before the engine
    // started checking eligibility, not just active/free-by-schedule.
    const suffix = randomUUID().slice(0, 8);
    const businessHours = await db.businessHours.findFirst();
    if (!businessHours) throw new Error('No BusinessHours seeded.');

    const outsider = await db.professional.create({
      data: {
        slug: `test-outsider-${suffix}`,
        name: `Test Outsider ${suffix}`,
        active: true,
        visibleOnLanding: false,
      },
    });
    await db.professionalAvailability.create({
      data: {
        professionalId: outsider.id,
        weekday: businessHours.weekday,
        startsAt: businessHours.opensAt,
        endsAt: businessHours.closesAt,
      },
    });

    try {
      const date = businessDateFromIsoDate(fixture.isoDate);
      const slots = await computeDaySlots({
        date,
        serviceId: fixture.service.id,
        professionalId: outsider.id,
      });
      expect(slots).toEqual([]);

      const free = await isProfessionalFreeForSlot(
        db,
        outsider.id,
        fixture.service,
        date,
        fixture.time,
      );
      expect(free).toBe(false);
    } finally {
      await db.professionalAvailability.deleteMany({ where: { professionalId: outsider.id } });
      await db.professional.delete({ where: { id: outsider.id } });
    }
  });

  it('keeps an existing appointment blocking after its service is flipped to group', async () => {
    // The regression this covers is a real double-booking, not a display
    // glitch. The engine used to branch on the service's LIVE mode, so
    // switching a service individual -> group made every appointment
    // already booked under it fall into the group branch, record no
    // occupied window, and free the professional on top of confirmed
    // turnos. The partial unique index does not catch it either: it is
    // exact-equality on startsAt, so it only ever sees collisions that
    // begin on the same minute, never the partial overlaps that 50/75/90
    // minute services actually produce.
    const date = businessDateFromIsoDate(fixture.isoDate);
    const startMinutes = timeToMinutes(fixture.time);
    const startsAt = dateAtMinutes(date, startMinutes);
    const endsAt = dateAtMinutes(date, startMinutes + 60);

    const client = await db.client.create({
      data: { firstName: 'Flip', lastName: 'Test', phone: `+549flip${Date.now()}` },
    });
    const appointment = await db.appointment.create({
      data: {
        publicCode: `FLP${Date.now()}`,
        clientId: client.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt,
        status: 'confirmed',
        // Frozen at creation time, exactly as booking.ts writes it.
        serviceMode: 'individual',
      },
    });

    // A second individual service the same professional also performs —
    // this is who used to be handed the occupied slot.
    const suffix = randomUUID().slice(0, 8);
    const otherService = await db.service.create({
      data: {
        slug: `test-other-${suffix}`,
        name: `Test Other ${suffix}`,
        category: 'Test',
        shortDescription: 'Second individual service.',
        fullDescription: 'Second individual service.',
        benefits: [],
        durationMinutes: 60,
        active: true,
        mode: 'individual',
      },
    });
    await db.professionalService.create({
      data: { professionalId: fixture.professional.id, serviceId: otherService.id },
    });

    try {
      await db.service.update({
        where: { id: fixture.service.id },
        data: { mode: 'group', capacity: 8 },
      });

      const otherSlots = await computeDaySlots({
        date,
        serviceId: otherService.id,
        professionalId: fixture.professional.id,
      });
      expect(otherSlots.find((s) => s.time === fixture.time)?.state).toBe('busy');

      // And the flipped service itself must not offer the hour either: the
      // professional is in a real individual turno, so she cannot also
      // start a class at that time no matter how much capacity is free.
      const flippedService = await db.service.findUniqueOrThrow({
        where: { id: fixture.service.id },
      });
      const freeForClass = await isProfessionalFreeForSlot(
        db,
        fixture.professional.id,
        flippedService,
        date,
        fixture.time,
      );
      expect(freeForClass).toBe(false);
    } finally {
      await db.service.update({
        where: { id: fixture.service.id },
        data: { mode: 'individual', capacity: null },
      });
      await db.professionalService.deleteMany({ where: { serviceId: otherService.id } });
      await db.service.delete({ where: { id: otherService.id } });
      await db.appointment.delete({ where: { id: appointment.id } });
      await db.client.delete({ where: { id: client.id } });
    }
  });

  it('opens a weekday with no BusinessHours row when a business exception sets hours', async () => {
    // "Apertura especial" was a silent no-op: the engine required a
    // BusinessHours row BEFORE it ever read the exception, so an exception
    // could only narrow an already-open day, never open a closed one. The
    // admin saved it, got "Cambios guardados", saw it listed — and nothing
    // was bookable, with nothing anywhere saying why.
    const openWeekdays = new Set(
      (await db.businessHours.findMany({ select: { weekday: true } })).map((r) => r.weekday),
    );
    const targetWeekday = [0, 1, 2, 3, 4, 5, 6].find((w) => !openWeekdays.has(w));
    if (targetWeekday === undefined) {
      throw new Error('El negocio abre los 7 días — este test necesita al menos uno cerrado.');
    }

    // Next occurrence of that closed weekday, well past any real data.
    let date = businessAddDays(businessStartOfDay(new Date()), 60);
    while (businessWeekday(date) !== targetWeekday) date = businessAddDays(date, 1);
    const utcMidnight = new Date(`${toIsoDate(date)}T00:00:00Z`);

    const businessException = await db.availabilityException.create({
      data: {
        professionalId: null,
        date: utcMidnight,
        isClosed: false,
        startsAt: '10:00',
        endsAt: '14:00',
        reason: 'Test apertura especial',
      },
    });
    // The professional needs hours that day too — she has no weekly
    // availability for a weekday the salon never opens.
    const professionalException = await db.availabilityException.create({
      data: {
        professionalId: fixture.professional.id,
        date: utcMidnight,
        isClosed: false,
        startsAt: '10:00',
        endsAt: '14:00',
        reason: 'Test apertura especial',
      },
    });

    try {
      const slots = await computeDaySlots({
        date,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
      });
      expect(slots.length).toBeGreaterThan(0);
      expect(slots.find((s) => s.time === '10:00')?.state).toBe('available');
      // The special hours are the boundary, not the (absent) weekly ones.
      expect(slots.some((s) => s.time < '10:00')).toBe(false);
    } finally {
      await db.availabilityException.delete({ where: { id: businessException.id } });
      await db.availabilityException.delete({ where: { id: professionalException.id } });
    }
  });

  it('still treats a weekday with neither business hours nor an exception as closed', async () => {
    const openWeekdays = new Set(
      (await db.businessHours.findMany({ select: { weekday: true } })).map((r) => r.weekday),
    );
    const targetWeekday = [0, 1, 2, 3, 4, 5, 6].find((w) => !openWeekdays.has(w));
    if (targetWeekday === undefined) {
      throw new Error('El negocio abre los 7 días — este test necesita al menos uno cerrado.');
    }

    let date = businessAddDays(businessStartOfDay(new Date()), 60);
    while (businessWeekday(date) !== targetWeekday) date = businessAddDays(date, 1);

    const slots = await computeDaySlots({
      date,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    expect(slots).toEqual([]);
  });

  it('marks hours nobody works as "closed", not as "busy"', async () => {
    // `busy` says "El horario ya fue reservado". For an hour inside the
    // salon's opening times that no professional works, that is simply
    // false — nobody booked it and nobody ever will. A salon open 09–20
    // with one professional working 09–14 showed six red "Ocupado" chips
    // every day, and screen readers read them out as "14:00 — Ocupado".
    const businessHours = await db.businessHours.findFirstOrThrow({
      where: { weekday: businessWeekday(businessDateFromIsoDate(fixture.isoDate)) },
    });
    const openStart = timeToMinutes(businessHours.opensAt);
    // Two hours of real availability, then nothing for the rest of the day.
    const shortEnd = minutesToTime(openStart + 120);

    await db.professionalAvailability.updateMany({
      where: { professionalId: fixture.professional.id },
      data: { endsAt: shortEnd },
    });

    try {
      const slots = await computeDaySlots({
        date: businessDateFromIsoDate(fixture.isoDate),
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
      });

      const afterHours = slots.filter((s) => timeToMinutes(s.time) >= openStart + 120);
      expect(afterHours.length).toBeGreaterThan(0);
      expect(afterHours.every((s) => s.state === 'closed')).toBe(true);
      // And the hours she DOES work are still offered.
      expect(slots.find((s) => s.time === businessHours.opensAt)?.state).toBe('available');
    } finally {
      await db.professionalAvailability.updateMany({
        where: { professionalId: fixture.professional.id },
        data: { endsAt: businessHours.closesAt },
      });
    }
  });
});

describe('isProfessionalFreeForSlot — clases grupales', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture({ serviceMode: 'group', capacity: 8 });
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  /** Books one seat in a group class at `time`, frozen as group. */
  async function bookClass(serviceId: string, time: string) {
    const date = businessDateFromIsoDate(fixture.isoDate);
    const startMinutes = timeToMinutes(time);
    const service = await db.service.findUniqueOrThrow({ where: { id: serviceId } });
    const client = await db.client.create({
      data: { firstName: 'Grupo', lastName: 'Test', phone: `+549grp${Date.now()}${startMinutes}` },
    });
    return db.appointment.create({
      data: {
        publicCode: `GRP${Date.now()}${startMinutes}`.slice(0, 12),
        clientId: client.id,
        serviceId,
        professionalId: fixture.professional.id,
        startsAt: dateAtMinutes(date, startMinutes),
        endsAt: dateAtMinutes(date, startMinutes + service.durationMinutes),
        status: 'confirmed',
        serviceMode: 'group',
      },
    });
  }

  it('does not let one professional teach two different classes at the same hour', async () => {
    // The group branch skipped the ENTIRE groupWindows list so a class would
    // not block itself. Too broad: it also stopped a class blocking a
    // DIFFERENT class. groupCounts is keyed by serviceId, so the 8 seats of
    // one never touch the other's capacity — and nothing at all stopped the
    // person from being in two rooms at once. Not caught downstream either:
    // the partial unique index deliberately excludes group rows, and
    // createAppointment re-validates with this very function.
    const suffix = randomUUID().slice(0, 8);
    const otherClass = await db.service.create({
      data: {
        slug: `test-yoga-${suffix}`,
        name: `Test Yoga ${suffix}`,
        category: 'Test',
        shortDescription: 'Segunda clase grupal.',
        fullDescription: 'Segunda clase grupal.',
        benefits: [],
        durationMinutes: 60,
        active: true,
        mode: 'group',
        capacity: 10,
      },
    });
    await db.professionalService.create({
      data: { professionalId: fixture.professional.id, serviceId: otherClass.id },
    });

    const booked = await bookClass(fixture.service.id, fixture.time);

    try {
      const free = await isProfessionalFreeForSlot(
        db,
        fixture.professional.id,
        otherClass,
        businessDateFromIsoDate(fixture.isoDate),
        fixture.time,
      );
      expect(free).toBe(false);
    } finally {
      await db.appointment.delete({ where: { id: booked.id } });
      await db.client.delete({ where: { id: booked.clientId } });
      await db.professionalService.deleteMany({ where: { serviceId: otherClass.id } });
      await db.service.delete({ where: { id: otherClass.id } });
    }
  });

  it('does not let a class start while the previous run of itself is still going', async () => {
    // Same hole without needing a second service: give the class a buffer
    // (an ordinary /admin/servicios field) and its 10:00 run occupies past
    // 11:00. Different start time, so the self-exclusion must not apply —
    // and skipping the whole list meant it did.
    const service = await db.service.update({
      where: { id: fixture.service.id },
      data: { bufferAfterMinutes: 20 },
    });
    const nextHour = minutesToTime(timeToMinutes(fixture.time) + 60);
    const booked = await bookClass(service.id, fixture.time);

    try {
      const free = await isProfessionalFreeForSlot(
        db,
        fixture.professional.id,
        service,
        businessDateFromIsoDate(fixture.isoDate),
        nextHour,
      );
      expect(free).toBe(false);
    } finally {
      await db.appointment.delete({ where: { id: booked.id } });
      await db.client.delete({ where: { id: booked.clientId } });
      await db.service.update({
        where: { id: fixture.service.id },
        data: { bufferAfterMinutes: 0 },
      });
    }
  });

  it('still lets a class fill up to capacity at its own start time', async () => {
    // The self-exclusion has to survive: a class must not block its own
    // remaining seats. Getting the fix wrong in this direction would make
    // every group service unbookable past its first attendee.
    const booked = await bookClass(fixture.service.id, fixture.time);
    try {
      const free = await isProfessionalFreeForSlot(
        db,
        fixture.professional.id,
        fixture.service,
        businessDateFromIsoDate(fixture.isoDate),
        fixture.time,
      );
      expect(free).toBe(true);
    } finally {
      await db.appointment.delete({ where: { id: booked.id } });
      await db.client.delete({ where: { id: booked.clientId } });
    }
  });
});

describe('isProfessionalFreeForSlot — horario del negocio', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  it('refuses a slot on a day the business closed, even though the professional is free', async () => {
    // The worst of the set. This function is what `createHold` and
    // `createAppointment` authorise bookings with, inside the Serializable
    // transaction — and it never read BusinessHours or the business-wide
    // closure at all. Only `computeDaySlots` did. So a client who had the
    // widget open when the owner declared a holiday could press Continuar,
    // pass both checks, and land on "Reserva confirmada" for a day the
    // salon is shut. No forged request: the window is however long the tab
    // stays open.
    // A week PAST the fixture date, deliberately. A business-wide exception
    // is global — it closes that calendar date for every professional and
    // every service — and vitest runs test files in parallel, so writing one
    // on the shared fixture date made concurrent bookings in
    // actions/booking.test.ts fail. (Which is the fix working: before it,
    // a business closure had no effect on the booking path at all.) Same
    // weekday, so the salon is open and the professional's weekly
    // availability still applies.
    const date = businessDateFromIsoDate(fixture.isoDate);
    date.setDate(date.getDate() + 7);
    const utcMidnight = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0),
    );

    // Free before the holiday exists.
    expect(
      await isProfessionalFreeForSlot(db, fixture.professional.id, fixture.service, date, fixture.time),
    ).toBe(true);

    const holiday = await db.availabilityException.create({
      data: { professionalId: null, date: utcMidnight, isClosed: true, reason: 'Feriado' },
    });

    try {
      expect(
        await isProfessionalFreeForSlot(
          db,
          fixture.professional.id,
          fixture.service,
          date,
          fixture.time,
        ),
      ).toBe(false);
    } finally {
      await db.availabilityException.delete({ where: { id: holiday.id } });
    }
  });

  it('refuses a slot outside the business hours even if the professional is available then', async () => {
    // Same hole, quieter shape: an availability row wider than the salon's
    // own hours (nothing validates one against the other when saving) made
    // the professional bookable after closing time.
    const date = businessDateFromIsoDate(fixture.isoDate);
    const businessHours = await db.businessHours.findFirstOrThrow({
      where: { weekday: businessWeekday(date) },
    });
    const afterClosing = minutesToTime(timeToMinutes(businessHours.closesAt));

    await db.professionalAvailability.updateMany({
      where: { professionalId: fixture.professional.id },
      data: { endsAt: '23:59' },
    });

    try {
      expect(
        await isProfessionalFreeForSlot(
          db,
          fixture.professional.id,
          fixture.service,
          date,
          afterClosing,
        ),
      ).toBe(false);
    } finally {
      await db.professionalAvailability.updateMany({
        where: { professionalId: fixture.professional.id },
        data: { endsAt: businessHours.closesAt },
      });
    }
  });
});

/**
 * `resolveAnyProfessional` decide a quién le cae "cualquier profesional
 * disponible", y no tenía un solo test — pese a que sus dos reglas están
 * documentadas en el código como bugs ya vividos: el orden determinístico y
 * el salto de nombres placeholder. Si se rompe, el turno se le asigna a
 * alguien que no debería y nadie se entera hasta que la clienta llega.
 *
 * Esta es también la red de seguridad para reducirle consultas: hoy emite
 * 10 statements cuando la primera está libre y 10 + 9 por cada ocupada que
 * tiene que caminar (medido), todo secuencial y adentro de la transacción
 * Serializable de la reserva.
 */
describe('resolveAnyProfessional', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  const extras: string[] = [];
  const clientes: string[] = [];
  const turnos: string[] = [];

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await db.appointment.deleteMany({ where: { id: { in: turnos } } });
    await db.client.deleteMany({ where: { id: { in: clientes } } });
    await db.professionalService.deleteMany({ where: { professionalId: { in: extras } } });
    await db.professionalAvailability.deleteMany({ where: { professionalId: { in: extras } } });
    await db.professional.deleteMany({ where: { id: { in: extras } } });
    await teardownFixture(fixture);
  });

  /** Otra profesional del mismo servicio, con el mismo horario que la del fixture. */
  async function agregarProfesional(name: string, displayOrder: number) {
    const suffix = randomUUID().slice(0, 8);
    const pro = await db.professional.create({
      data: {
        slug: `test-resolver-${suffix}`,
        name,
        active: true,
        visibleOnLanding: false,
        displayOrder,
      },
    });
    extras.push(pro.id);
    await db.professionalService.create({
      data: { professionalId: pro.id, serviceId: fixture.service.id },
    });
    const base = await db.professionalAvailability.findFirstOrThrow({
      where: { professionalId: fixture.professional.id },
    });
    await db.professionalAvailability.create({
      data: {
        professionalId: pro.id,
        weekday: base.weekday,
        startsAt: base.startsAt,
        endsAt: base.endsAt,
      },
    });
    return pro;
  }

  async function ocupar(professionalId: string) {
    const suffix = randomUUID().replace(/\D/g, '').slice(0, 6).padStart(6, '0');
    const cliente = await db.client.create({
      data: { firstName: 'Ocupa', lastName: 'Slot', phone: `+549117${suffix}` },
    });
    clientes.push(cliente.id);
    const date = businessDateFromIsoDate(fixture.isoDate);
    const startsAt = dateAtMinutes(date, timeToMinutes(fixture.time));
    const turno = await db.appointment.create({
      data: {
        publicCode: `RSV${randomUUID().slice(0, 3).toUpperCase()}`,
        clientId: cliente.id,
        serviceId: fixture.service.id,
        professionalId,
        startsAt,
        endsAt: dateAtMinutes(date, timeToMinutes(fixture.time) + 60),
        status: 'confirmed',
      },
    });
    turnos.push(turno.id);
    return turno.id;
  }

  async function resolver() {
    // El servicio REAL, no un stub: el resolver necesita duracion, buffers y
    // modo para decidir si entra en la ventana de la profesional.
    const service = await db.service.findUniqueOrThrow({ where: { id: fixture.service.id } });
    return resolveAnyProfessional(
      db,
      fixture.service.id,
      service,
      businessDateFromIsoDate(fixture.isoDate),
      fixture.time,
    );
  }

  it('devuelve una profesional libre cuando la hay', async () => {
    const elegida = await resolver();
    expect(elegida).toBe(fixture.professional.id);
  });

  it('salta a la siguiente cuando la primera está ocupada', async () => {
    const segunda = await agregarProfesional('Segunda Libre', 900);
    await ocupar(fixture.professional.id);

    const elegida = await resolver();
    expect(elegida).toBe(segunda.id);
  });

  it('devuelve null cuando no queda ninguna libre', async () => {
    // La segunda del test anterior sigue existiendo; ocupamos también a ella.
    const activas = await db.professionalService.findMany({
      where: { serviceId: fixture.service.id },
      select: { professionalId: true },
    });
    const yaOcupadas = new Set(
      (
        await db.appointment.findMany({
          where: { id: { in: turnos } },
          select: { professionalId: true },
        })
      ).map((row) => row.professionalId),
    );
    for (const link of activas) {
      if (!yaOcupadas.has(link.professionalId)) await ocupar(link.professionalId);
    }

    expect(await resolver()).toBeNull();
  });

  it('nunca elige a una profesional cuyo nombre sigue siendo el placeholder', async () => {
    // Todas ocupadas del test anterior; la única libre tiene nombre placeholder.
    const placeholder = await agregarProfesional('[Nombre profesional pendiente]', 950);
    expect(await resolver()).toBeNull();

    // Y en cuanto se le pone un nombre real, sí la elige — o sea que lo que
    // la excluía era el placeholder y no otra cosa.
    await db.professional.update({
      where: { id: placeholder.id },
      data: { name: 'Nombre Real' },
    });
    expect(await resolver()).toBe(placeholder.id);
  });
});
