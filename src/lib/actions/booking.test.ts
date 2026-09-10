import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { db } from '@/lib/db';
import {
  createAppointment as createAppointmentAction,
  getAvailableSlots,
  rescheduleAppointmentAtomic,
  type CreateAppointmentInput,
} from './booking';
import { timeToMinutes, minutesToTime, dateAtMinutes } from '@/lib/availability/time';
import { businessDateFromIsoDate } from '@/lib/business-time';
import {
  createFixture,
  teardownFixture,
  deleteNotificationsFor,
} from '@/lib/test-support/fixtures';
import { normalizePhoneForDisplay } from '@/lib/whatsapp';

// `next/headers` throws outside a real request scope — createAppointment's
// rate-limit check calls it via getClientIp(), so it's stubbed here rather
// than switching every call in this file to `source: 'admin'` (which would
// also skip the rate-limit path this app relies on for the public flow).
// A UNIQUE ip per call, not a fixed one. createAppointment rate-limits at
// 10 bookings per 10 minutes per IP, and the tests don't pass
// `source: 'admin'` (that's the public path they're exercising), so a fixed
// IP made every test in this file share one bucket. Adding a test that
// books three times silently pushed the file past 10 and made LATER,
// unrelated tests fail with `rate_limited` — a cross-test coupling that
// looks like a real regression. Distinct IPs keep the rate-limit code path
// exercised while making each test independent.
let ipCounter = 0;
vi.mock('@/lib/request-ip', () => ({
  getClientIp: async () => `10.0.0.${(ipCounter += 1)}`,
}));

// `auth()` also needs a request scope. rescheduleAppointmentAtomic now calls
// requireAdmin() (it's an independently-invokable Server Action), so stub the
// admin gate to a passing session for these integration tests. The public
// createAppointment path never sets source:'admin', so it never hits
// isAdminSession — its rate-limit/backdate guards stay exercised as before.
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));

// `after` is request-scoped too — createAppointment uses it to dispatch the
// staff notification once the response has been sent, and calling it here
// throws "`after` was called outside a request scope". The stub RUNS the
// callback rather than dropping it, so these tests still exercise the same
// code path production takes; dispatch is a no-op with no transport
// configured, and lib/notifications covers it directly either way.
vi.mock('next/server', () => ({
  after: (callback: () => unknown) => {
    void callback();
  },
}));

// Consent is a required precondition of every normal public booking. The
// individual tests below focus on scheduling, add-ons and idempotency, so
// this helper makes that valid precondition explicit without repeating it in
// every fixture. The raw action stays available for the dedicated security
// tests that exercise missing or false consent.
function createAppointment(
  input: Omit<CreateAppointmentInput, 'consent'> & { consent?: boolean },
) {
  return createAppointmentAction({ consent: true, ...input });
}

/** Monotonic across every describe in this file — see randomPhone(). */
let phoneCounter = 0;

/** Integration tests against the real dev database — see fixtures.ts. */
describe('createAppointment', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  let createdPhones: string[] = [];

  afterEach(async () => {
    await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
    for (const phone of createdPhones) await deleteNotificationsFor(phone);
    await db.client.deleteMany({ where: { phone: { in: createdPhones } } });
    createdPhones = [];
  });

  it('rejects malformed runtime input instead of throwing from a crafted action request', async () => {
    await expect(rescheduleAppointmentAtomic(null as never)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    });
    await expect(
      rescheduleAppointmentAtomic({
        appointmentId: '../'.repeat(40),
        professionalId: null,
        isoDate: fixture.isoDate,
        time: fixture.time,
      }),
    ).resolves.toEqual({ ok: false, reason: 'invalid' });
  });

  function randomPhone() {
    // A counter, not Date.now() + 3 random digits. Six bookings fired
    // concurrently land in the same millisecond, and across 15 pairs those
    // digits collided often enough to matter (~1.5% of runs): two racers
    // shared a phone, therefore shared a Client row, and the second came
    // back `already_booked` instead of `conflict`. The flake was the fixture
    // inventing duplicate people, not the code under test.
    const phone = `+54911${(phoneCounter += 1).toString().padStart(8, '0')}`;
    createdPhones.push(phone);
    return phone;
  }

  it('books successfully and logs a confirmation notification', async () => {
    const phone = randomPhone();
    await db.service.update({
      where: { id: fixture.service.id },
      data: { price: 18_000, priceVisible: true },
    });
    const result = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const appointment = await db.appointment.findUnique({ where: { publicCode: result.publicCode } });
    expect(appointment?.status).toBe('confirmed');
    expect(appointment).toMatchObject({
      serviceNameSnapshot: fixture.service.name,
      serviceDurationMinutesSnapshot: fixture.service.durationMinutes,
      servicePriceVisibleSnapshot: true,
    });
    expect(Number(appointment?.servicePriceSnapshot)).toBe(18_000);

    const notification = await db.notification.findFirst({ where: { to: phone } });
    expect(notification?.template).toBe('appointment_confirmed');
    // Staff fallback is enqueued inside the same transaction as the turno,
    // not after the commit where a transient DB error could lose it.
    const staffNotification = await db.notification.findFirst({
      where: { channel: 'staff', payload: { path: ['publicCode'], equals: result.publicCode } },
    });
    expect(staffNotification?.template).toBe('staff_new_booking');
  });

  it('persists a server-validated add-on snapshot with the reservation', async () => {
    const phone = randomPhone();
    // Cleaned up in the `finally` below. Without it every run left one more
    // "Ritual de hidratación" row behind — teardownFixture removes the
    // service, the professional and the appointments, but never touched
    // AddOn — and /admin/adicionales slowly filled with identical orphans
    // the owner had never created.
    const addOn = await db.addOn.create({
      data: {
        slug: `ritual-${Date.now()}`,
        name: 'Ritual de hidratación',
        price: 4500,
        services: { create: { serviceId: fixture.service.id } },
      },
    });
    try {
      const result = await createAppointment({
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        isoDate: fixture.isoDate,
        time: fixture.time,
        firstName: 'Ada',
        lastName: 'Extras',
        phone,
        notes: 'Consulta breve.',
        addOnIds: [addOn.id],
      });

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const appointment = await db.appointment.findUnique({
        where: { publicCode: result.publicCode },
        include: { addOns: true },
      });
      expect(appointment?.notes).toBe('Consulta breve.');
      expect(appointment?.addOns).toEqual([
        expect.objectContaining({
          addOnId: addOn.id,
          name: 'Ritual de hidratación',
          price: expect.anything(),
        }),
      ]);
    } finally {
      // The appointment rows go first: AppointmentAddOn points at both.
      await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
      await db.serviceAddOn.deleteMany({ where: { addOnId: addOn.id } });
      await db.addOn.delete({ where: { id: addOn.id } }).catch(() => {});
    }
  });

  it('rejects a second booking for the same slot with a conflict, not a double-booking', async () => {
    const phoneA = randomPhone();
    const phoneB = randomPhone();

    const first = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'First',
      lastName: 'Client',
      phone: phoneA,
    });
    expect(first.ok).toBe(true);

    const second = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Second',
      lastName: 'Client',
      phone: phoneB,
    });
    expect(second).toEqual({ ok: false, reason: 'conflict' });

    const activeCount = await db.appointment.count({
      where: { serviceId: fixture.service.id, status: { in: ['pending', 'confirmed'] } },
    });
    expect(activeCount).toBe(1);
  });

  it('rejects malformed contact fields before touching the database', async () => {
    const result = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Bad',
      lastName: 'Phone',
      phone: 'not-a-phone',
    });
    expect(result).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects public bookings and slot probes beyond the visible calendar window', async () => {
    const phone = randomPhone();
    await expect(
      createAppointment({
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        isoDate: '2099-01-01',
        time: fixture.time,
        firstName: 'Future',
        lastName: 'Client',
        phone,
      }),
    ).resolves.toEqual({ ok: false, reason: 'invalid' });

    await expect(
      getAvailableSlots(fixture.service.id, fixture.professional.id, '2099-01-01', true),
    ).rejects.toThrow('slots_unavailable');
    expect(await db.appointment.count({ where: { serviceId: fixture.service.id } })).toBe(0);
  });

  it('rejects a missing runtime payload without throwing', async () => {
    await expect(createAppointmentAction(null as never)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  it('requires explicit privacy consent before a public booking can create evidence of it', async () => {
    const base = {
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Sin',
      lastName: 'Consentimiento',
      phone: randomPhone(),
    };

    await expect(createAppointmentAction({ ...base, consent: false })).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    });
    await expect(createAppointmentAction(base as CreateAppointmentInput)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    });
    await expect(
      db.client.findUnique({ where: { phone: normalizePhoneForDisplay(base.phone) } }),
    ).resolves.toBeNull();
  });

  it('does not consume an unrelated hold id supplied by the client', async () => {
    const phone = randomPhone();
    const date = businessDateFromIsoDate(fixture.isoDate);
    const unrelatedStart = dateAtMinutes(date, timeToMinutes(fixture.time) + 180);
    const unrelatedHold = await db.appointmentHold.create({
      data: {
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt: unrelatedStart,
        endsAt: dateAtMinutes(date, timeToMinutes(fixture.time) + 240),
        expiresAt: new Date(Date.now() + 5 * 60_000),
      },
    });

    const result = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Hold',
      lastName: 'Ajeno',
      phone,
      holdId: unrelatedHold.id,
    });

    expect(result.ok).toBe(true);
    expect(await db.appointmentHold.count({ where: { id: unrelatedHold.id } })).toBe(1);
  });

  it('does not consume an unrelated hold while rejecting invalid contact data', async () => {
    const date = businessDateFromIsoDate(fixture.isoDate);
    const unrelatedHold = await db.appointmentHold.create({
      data: {
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt: dateAtMinutes(date, timeToMinutes(fixture.time) + 180),
        endsAt: dateAtMinutes(date, timeToMinutes(fixture.time) + 240),
        expiresAt: new Date(Date.now() + 5 * 60_000),
      },
    });

    const result = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Dato',
      lastName: 'Inválido',
      phone: 'not-a-phone',
      holdId: unrelatedHold.id,
    });

    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(await db.appointmentHold.count({ where: { id: unrelatedHold.id } })).toBe(1);
  });

  it('returns invalid for malformed runtime values instead of throwing', async () => {
    const result = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 42 as unknown as string,
      lastName: 'Runtime',
      phone: '+5491112345678',
    });

    expect(result).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects overflowing and timestamp-shaped calendar dates', async () => {
    for (const isoDate of ['2026-02-30', '2026-08-12T00:00:00', 'not-a-date']) {
      const result = await createAppointment({
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        isoDate,
        time: fixture.time,
        firstName: 'Bad',
        lastName: 'Date',
        phone: `+549${Date.now()}`,
      });
      expect(result).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('does not book from stale service data when the service is deactivated during submit', async () => {
    const phone = randomPhone();
    const originalFindUnique = db.service.findUnique.bind(db.service);
    let calls = 0;
    const findSpy = vi.spyOn(db.service, 'findUnique');
    findSpy.mockImplementation(
      (async (args: Parameters<typeof originalFindUnique>[0]) => {
        const row = await originalFindUnique(args);
        calls += 1;
        if (calls === 1 && row) {
          await db.service.update({ where: { id: fixture.service.id }, data: { active: false } });
        }
        return row;
      }) as never,
    );

    try {
      const result = await createAppointment({
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        isoDate: fixture.isoDate,
        time: fixture.time,
        firstName: 'Servicio',
        lastName: 'Desactivado',
        phone,
      });

      expect(result).toEqual({ ok: false, reason: 'service_unavailable' });
      expect(await db.appointment.count({ where: { serviceId: fixture.service.id } })).toBe(0);
    } finally {
      findSpy.mockRestore();
      await db.service.update({ where: { id: fixture.service.id }, data: { active: true } });
    }
  });
});

describe('createAppointment — group services with capacity', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture({ serviceMode: 'group', capacity: 2 });
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  let createdPhones: string[] = [];

  afterEach(async () => {
    await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
    for (const phone of createdPhones) await deleteNotificationsFor(phone);
    await db.client.deleteMany({ where: { phone: { in: createdPhones } } });
    createdPhones = [];
  });

  function randomPhone() {
    // A counter, not Date.now() + 3 random digits. Six bookings fired
    // concurrently land in the same millisecond, and across 15 pairs those
    // digits collided often enough to matter (~1.5% of runs): two racers
    // shared a phone, therefore shared a Client row, and the second came
    // back `already_booked` instead of `conflict`. The flake was the fixture
    // inventing duplicate people, not the code under test.
    const phone = `+54912${(phoneCounter += 1).toString().padStart(8, '0')}`;
    createdPhones.push(phone);
    return phone;
  }

  function book(name: string) {
    return createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: name,
      lastName: 'GroupClient',
      phone: randomPhone(),
    });
  }

  // Regression: the DB's partial unique index on (professionalId, startsAt)
  // used to cover group appointments too, so the 2nd client's INSERT always
  // failed with P2002 even though the engine correctly reported the slot as
  // available (booked < capacity). The index now only covers
  // serviceMode = 'individual'; group over-booking is prevented by the
  // Serializable transaction's own booked < capacity re-check.
  it('allows distinct clients up to capacity, then rejects with a conflict', async () => {
    const first = await book('First');
    expect(first.ok).toBe(true);

    const second = await book('Second');
    expect(second.ok).toBe(true);

    const third = await book('Third');
    expect(third).toEqual({ ok: false, reason: 'conflict' });

    const activeCount = await db.appointment.count({
      where: { serviceId: fixture.service.id, status: { in: ['pending', 'confirmed'] } },
    });
    expect(activeCount).toBe(2);
  });

  it('treats local and international formatting of one phone as the same client', async () => {
    const subscriber = Date.now().toString().slice(-8);
    const international = `+54 9 11 ${subscriber.slice(0, 4)} ${subscriber.slice(4)}`;
    const local = `011 15 ${subscriber.slice(0, 4)}-${subscriber.slice(4)}`;
    createdPhones.push(normalizePhoneForDisplay(international));

    const first = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Same',
      lastName: 'Client',
      phone: international,
    });
    expect(first.ok).toBe(true);

    const second = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Same',
      lastName: 'Client',
      phone: local,
    });

    // Reintentar con el mismo teléfono en otro formato NO crea un segundo
    // turno, y le devuelve a la clienta el que ya tiene, con su código.
    expect(second.ok).toBe(true);
    if (!second.ok) throw new Error('inalcanzable');
    expect(second.duplicate).toBe(true);
    expect(first.ok && second.publicCode).toBe(first.ok ? first.publicCode : undefined);
    expect(second.id).toBe(first.ok ? first.id : undefined);
  });

  /**
   * `Client.phone` es la clave única y nadie verifica que quien reserva sea
   * dueño de ese número. La rama de actualización reescribía nombre, apellido
   * y email del registro compartido — el mismo que referencian todos los
   * turnos históricos de esa persona.
   */
  it('no deja que una reserva pública renombre a una clienta que ya existe', async () => {
    const phone = randomPhone();

    const primera = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Marina',
      lastName: 'Gonzalez',
      email: 'marina@ejemplo.com',
      phone,
    });
    expect(primera.ok).toBe(true);

    // Otra reserva con el mismo teléfono, otro servicio/horario, y datos
    // distintos: puede ser un tercero, o la misma persona tipeando mal.
    const otroTiempo = minutesToTime(timeToMinutes(fixture.time) + 120);
    const segunda = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: otroTiempo,
      firstName: 'Impostora',
      lastName: 'Pisada',
      email: 'otra@ejemplo.com',
      phone,
    });
    expect(segunda.ok).toBe(true);

    const cliente = await db.client.findUniqueOrThrow({
      where: { phone: normalizePhoneForDisplay(phone) },
    });
    expect(cliente.firstName).toBe('Marina');
    expect(cliente.lastName).toBe('Gonzalez');
    expect(cliente.email).toBe('marina@ejemplo.com');
    // El consentimiento sí se refresca: el checkbox se volvió a tildar.
    expect(cliente.consentAt).not.toBeNull();
  });

  /**
   * El caso real: la respuesta del primer intento se pierde en el camino y la
   * clienta vuelve a tocar "Confirmar". Antes recibía un error que la mandaba
   * a "revisá tu WhatsApp o el código que te dimos" — el código nunca se
   * había llegado a mostrar y no hay proveedor de WhatsApp conectado, así que
   * quedaba con un turno real en la agenda del salón y ninguna forma de
   * identificarlo, cambiarlo ni cancelarlo.
   */
  it('le devuelve el código del turno que ya tiene, sin duplicarlo ni dejar el hold vivo', async () => {
    const phone = randomPhone();
    const datos = {
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Conexion',
      lastName: 'Cortada',
      phone,
    };

    const primero = await createAppointment(datos);
    expect(primero.ok).toBe(true);
    if (!primero.ok) throw new Error('inalcanzable');
    expect(primero.duplicate).toBeUndefined();

    const reintento = await createAppointment(datos);
    expect(reintento.ok).toBe(true);
    if (!reintento.ok) throw new Error('inalcanzable');
    expect(reintento.publicCode).toBe(primero.publicCode);
    expect(reintento.duplicate).toBe(true);

    // Y sigue habiendo un solo turno.
    const activos = await db.appointment.count({
      where: {
        serviceId: fixture.service.id,
        client: { phone: normalizePhoneForDisplay(phone) },
        status: { in: ['pending', 'confirmed'] },
      },
    });
    expect(activos).toBe(1);
  });

  // The sequential test above cannot fail for the right reason: run one
  // after another, the second transaction always sees the first one's
  // committed row no matter what isolation level is used. So it would stay
  // green even if someone downgraded Serializable to ReadCommitted, dropped
  // the $transaction wrapper, or hoisted the freedom check outside it —
  // any of which permits real overbooking, because the partial unique index
  // deliberately does NOT cover group rows. This one fires the bookings
  // concurrently so the isolation level is what's actually under test.
  it('never exceeds capacity when bookings race each other', async () => {
    const CAPACITY = 2;
    // allSettled, not all, and SIX racers rather than three.
    //
    // With `Promise.all`, a createAppointment that THREW instead of
    // returning a mapped result blew up the whole test with an unhandled
    // rejection, which reads as infrastructure noise rather than the
    // specific defect it is. And three racers rarely produce a COMMIT-time
    // serialization failure — the shape that used to escape
    // createAppointment's catch entirely, because a conflict detected at
    // commit is raised by the pg adapter as a DriverAdapterError and never
    // becomes a P2034 (measured: roughly 3 of every 4 real conflicts).
    // Six racers make that path likely, and `settled` below asserts the
    // thing that actually matters: a losing client must always get a clean
    // `conflict`, never an exception that the UI reports as a connection
    // problem.
    const settled = await Promise.allSettled([
      book('RaceA'),
      book('RaceB'),
      book('RaceC'),
      book('RaceD'),
      book('RaceE'),
      book('RaceF'),
    ]);

    const threw = settled.filter((r) => r.status === 'rejected');
    expect(
      threw.map((r) => String((r as PromiseRejectedResult).reason).slice(0, 200)),
    ).toEqual([]);

    const results = settled.map((r) => (r as PromiseFulfilledResult<Awaited<ReturnType<typeof book>>>).value);
    const accepted = results.filter((r) => r.ok);
    const rejected = results.filter((r) => !r.ok);
    const activeCount = await db.appointment.count({
      where: { serviceId: fixture.service.id, status: { in: ['pending', 'confirmed'] } },
    });

    // The invariant is an UPPER bound, deliberately not an exact split.
    // Serializable is conservative: it aborts on a read-write dependency
    // even when the outcome would have been valid, so racing 3 bookings at
    // a capacity-2 class can legitimately land only 1. Asserting "exactly 2
    // accepted" would make this test fail against correct code. What must
    // never happen is going OVER capacity — there is no DB-level backstop
    // for group rows (the partial unique index covers individual only), so
    // this transaction is the whole guarantee.
    expect(activeCount).toBeLessThanOrEqual(CAPACITY);
    expect(accepted.length).toBe(activeCount);
    expect(accepted.length).toBeGreaterThanOrEqual(1);
    expect(rejected.length).toBe(results.length - accepted.length);
    // Losers must surface as a clean conflict, never an unhandled P2034
    // serialization failure leaking to the user.
    for (const r of rejected) expect(r).toEqual({ ok: false, reason: 'conflict' });
  });
});

describe('rescheduleAppointmentAtomic', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  let createdPhones: string[] = [];

  afterEach(async () => {
    await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
    for (const phone of createdPhones) await deleteNotificationsFor(phone);
    await db.client.deleteMany({ where: { phone: { in: createdPhones } } });
    createdPhones = [];
  });

  function randomPhone() {
    // A counter, not Date.now() + 3 random digits. Six bookings fired
    // concurrently land in the same millisecond, and across 15 pairs those
    // digits collided often enough to matter (~1.5% of runs): two racers
    // shared a phone, therefore shared a Client row, and the second came
    // back `already_booked` instead of `conflict`. The flake was the fixture
    // inventing duplicate people, not the code under test.
    const phone = `+54913${(phoneCounter += 1).toString().padStart(8, '0')}`;
    createdPhones.push(phone);
    return phone;
  }

  // Reschedule target one slot-step after the fixture's own opening time —
  // the fixture always books at `businessHours.opensAt`, so this stays a
  // real, in-hours slot as long as the business day is over an hour long.
  // Computed lazily (not at describe-body eval time) since `fixture` is
  // only populated once `beforeAll` runs.
  function laterTime() {
    return minutesToTime(timeToMinutes(fixture.time) + 60);
  }

  it('rejects rescheduling an appointment that is not pending/confirmed', async () => {
    const phone = randomPhone();
    const created = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Cancelled',
      lastName: 'Client',
      phone,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Simulate a concurrent staff cancellation landing before the
    // reschedule attempt — this is exactly the race the status guard
    // exists to catch (see the comment in rescheduleAppointmentAtomic).
    await db.appointment.update({
      where: { id: created.id },
      data: { status: 'cancelled_by_staff', cancelledAt: new Date() },
    });

    const result = await rescheduleAppointmentAtomic({
      appointmentId: created.id,
      isoDate: fixture.isoDate,
      time: laterTime(),
      professionalId: fixture.professional.id,
    });

    expect(result).toEqual({ ok: false, reason: 'not_active' });

    // The guard must abort before creating any replacement appointment.
    const activeCount = await db.appointment.count({
      where: { serviceId: fixture.service.id, status: { in: ['pending', 'confirmed'] } },
    });
    expect(activeCount).toBe(0);

    // And it must not have clobbered the real cancellation record.
    const stillCancelled = await db.appointment.findUnique({ where: { id: created.id } });
    expect(stillCancelled?.status).toBe('cancelled_by_staff');
  });

  it('cancels the old appointment and creates the new one atomically on success', async () => {
    const phone = randomPhone();
    const created = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Active',
      lastName: 'Client',
      phone,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const result = await rescheduleAppointmentAtomic({
      appointmentId: created.id,
      isoDate: fixture.isoDate,
      time: laterTime(),
      professionalId: fixture.professional.id,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const old = await db.appointment.findUnique({ where: { id: created.id } });
    expect(old?.status).toBe('cancelled_by_staff');

    const replacement = await db.appointment.findUnique({ where: { publicCode: result.publicCode } });
    expect(replacement?.status).toBe('confirmed');

    const activeCount = await db.appointment.count({
      where: { serviceId: fixture.service.id, status: { in: ['pending', 'confirmed'] } },
    });
    expect(activeCount).toBe(1);
  });

  it('retries the whole reschedule when its first public code collides', async () => {
    const phone = randomPhone();
    const created = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Code',
      lastName: 'Collision',
      phone,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Math.random() === 0 generates AAAAAA. Keeping that code on the old
    // (soon cancelled) row forces the replacement INSERT to collide because
    // publicCode remains globally unique across every status.
    await db.appointment.update({ where: { id: created.id }, data: { publicCode: 'AAAAAA' } });
    let randomCalls = 0;
    const randomSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      randomCalls += 1;
      return randomCalls <= 6 ? 0 : 0.5;
    });

    try {
      const result = await rescheduleAppointmentAtomic({
        appointmentId: created.id,
        isoDate: fixture.isoDate,
        time: laterTime(),
        professionalId: fixture.professional.id,
      });

      expect(result.ok).toBe(true);
      if (result.ok) expect(result.publicCode).not.toBe('AAAAAA');
      expect(randomCalls).toBeGreaterThanOrEqual(12);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('keeps the contracted duration and quote snapshot while using the current confirmation policy', async () => {
    const phone = randomPhone();
    const created = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Current',
      lastName: 'Service',
      phone,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const originalFindUnique = db.appointment.findUnique.bind(db.appointment);
    const findSpy = vi.spyOn(db.appointment, 'findUnique');
    let changed = false;
    findSpy.mockImplementation(
      (async (args: Parameters<typeof originalFindUnique>[0]) => {
        const row = await originalFindUnique(args);
        if (!changed && row?.id === created.id) {
          changed = true;
          await db.service.update({
            where: { id: fixture.service.id },
            data: { durationMinutes: 90, confirmationMode: 'manual' },
          });
        }
        return row;
      }) as never,
    );

    try {
      const result = await rescheduleAppointmentAtomic({
        appointmentId: created.id,
        isoDate: fixture.isoDate,
        time: laterTime(),
        professionalId: fixture.professional.id,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      findSpy.mockRestore();
      const replacement = await db.appointment.findUniqueOrThrow({
        where: { publicCode: result.publicCode },
      });
      expect(replacement.endsAt.getTime() - replacement.startsAt.getTime()).toBe(
        fixture.service.durationMinutes * 60_000,
      );
      expect(replacement.status).toBe('pending');
      expect(replacement.serviceNameSnapshot).toBe(fixture.service.name);
      expect(replacement.serviceDurationMinutesSnapshot).toBe(fixture.service.durationMinutes);

      const notice = await db.notification.findFirst({
        where: { to: phone, payload: { path: ['publicCode'], equals: result.publicCode } },
      });
      expect(notice?.payload).toMatchObject({
        serviceName: fixture.service.name,
        clientName: 'Current Service',
      });
    } finally {
      findSpy.mockRestore();
      await db.service.update({
        where: { id: fixture.service.id },
        data: {
          durationMinutes: fixture.service.durationMinutes,
          confirmationMode: fixture.service.confirmationMode,
        },
      });
    }
  });
});
