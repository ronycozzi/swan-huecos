import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import { toIsoDate } from '@/lib/calendar-range';
import {
  businessAddDays,
  businessStartOfDay,
  businessWeekday,
} from '@/lib/business-time';

/**
 * Integration-test fixtures for the availability engine / booking flow.
 * These hit the real dev database (docker-compose Postgres) rather than a
 * mock — the engine's correctness lives in how its Prisma queries compose,
 * which a mocked client can't exercise honestly. Business hours are global
 * config (edited from /admin/horarios), so fixtures read the first open
 * weekday instead of assuming one, and everything else is created under a
 * disposable professional/service pair cleaned up in `teardown`.
 */
/**
 * Cuanto tiene que tener una fila `test-*` para considerarla abandonada. Un
 * fixture vivo tiene segundos; uno de una corrida anterior tiene, como
 * minimo, lo que tardaste en volver a tirar los tests.
 */
const FIXTURE_STALE_MS = 60 * 60_000;

/**
 * Borra fixtures que quedaron de una corrida que no llego a su `afterAll`.
 *
 * `teardownFixture` corre en `afterAll`, y `afterAll` no corre si el worker
 * de vitest se muere en el medio (paso de verdad: una corrida se corto y
 * dejo un "Test Service" activo en la base). El servicio del fixture es
 * `active: true` -- tiene que serlo para que el motor lo considere -- asi
 * que quedo PUBLICADO en la landing, entre los servicios reales, hasta que
 * alguien lo vio de casualidad. La profesional del fixture al menos nace con
 * `visibleOnLanding: false`; el servicio no tiene un equivalente.
 *
 * Limpiar al ARRANCAR, y no solo al terminar, es la unica forma de que esto
 * se recupere solo: un cleanup que depende de terminar bien no sirve
 * justamente para el caso en que no se termina bien.
 */
async function sweepAbandonedFixtures() {
  const cutoff = new Date(Date.now() - FIXTURE_STALE_MS);
  const stale = { slug: { startsWith: 'test-' }, createdAt: { lt: cutoff } };

  const [services, professionals, addOns] = await Promise.all([
    db.service.findMany({ where: stale, select: { id: true } }),
    db.professional.findMany({ where: stale, select: { id: true } }),
    db.addOn.findMany({ where: stale, select: { id: true } }),
  ]);
  if (!services.length && !professionals.length && !addOns.length) return;

  const serviceIds = services.map((row) => row.id);
  const professionalIds = professionals.map((row) => row.id);
  const addOnIds = addOns.map((row) => row.id);
  const touched = {
    OR: [{ serviceId: { in: serviceIds } }, { professionalId: { in: professionalIds } }],
  };

  const orphaned = await db.appointment.findMany({ where: touched, select: { clientId: true } });

  await db.appointment.deleteMany({ where: touched });
  await db.client.deleteMany({ where: { id: { in: orphaned.map((row) => row.clientId) } } });
  await db.appointmentHold.deleteMany({ where: touched });
  await db.availabilityException.deleteMany({ where: { professionalId: { in: professionalIds } } });
  await db.serviceAddOn.deleteMany({
    where: { OR: [{ serviceId: { in: serviceIds } }, { addOnId: { in: addOnIds } }] },
  });
  await db.professionalService.deleteMany({ where: touched });
  await db.professionalAvailability.deleteMany({
    where: { professionalId: { in: professionalIds } },
  });
  await db.addOn.deleteMany({ where: { id: { in: addOnIds } } });
  await db.service.deleteMany({ where: { id: { in: serviceIds } } });
  await db.professional.deleteMany({ where: { id: { in: professionalIds } } });

  console.warn(
    `[fixtures] limpiados ${serviceIds.length} servicios, ${professionalIds.length} profesionales y ${addOnIds.length} adicionales de una corrida anterior que no termino.`,
  );
}

export async function createFixture(options?: {
  serviceMode?: 'individual' | 'group';
  capacity?: number;
}) {
  const businessHours = await db.businessHours.findFirst();
  if (!businessHours) {
    throw new Error(
      'No hay BusinessHours configurado — corré `npm run db:seed` antes de los tests de integración.',
    );
  }

  await sweepAbandonedFixtures();

  const suffix = randomUUID().slice(0, 8);
  const professional = await db.professional.create({
    data: {
      slug: `test-professional-${suffix}`,
      name: `Test Professional ${suffix}`,
      active: true,
      visibleOnLanding: false,
    },
  });

  const service = await db.service.create({
    data: {
      slug: `test-service-${suffix}`,
      name: `Test Service ${suffix}`,
      category: 'Test',
      shortDescription: 'Fixture service for integration tests.',
      fullDescription: 'Fixture service for integration tests.',
      benefits: [],
      durationMinutes: 60,
      active: true,
      mode: options?.serviceMode ?? 'individual',
      capacity: options?.capacity ?? null,
    },
  });

  await db.professionalService.create({
    data: { professionalId: professional.id, serviceId: service.id },
  });

  await db.professionalAvailability.create({
    data: {
      professionalId: professional.id,
      weekday: businessHours.weekday,
      startsAt: businessHours.opensAt,
      endsAt: businessHours.closesAt,
    },
  });

  // Next occurrence of that weekday, at least 42 days out — past any near-term
  // data another test or a person might be poking at manually, but always inside
  // the public booking window (this month plus the next two). At 60 days it fell
  // outside near the end of some months: 30 December + 60 is already March.
  let date = businessAddDays(businessStartOfDay(new Date()), 42);
  while (businessWeekday(date) !== businessHours.weekday) date = businessAddDays(date, 1);

  /**
   * Skip forward past any date carrying a BUSINESS-WIDE exception.
   *
   * Everything else a fixture touches is scoped to the professional and
   * service it just created, so two test files can share a date harmlessly.
   * A `professionalId: null` exception is the one genuinely global write:
   * it closes that calendar date, or narrows its hours, for everybody. Since
   * the booking path started honouring business hours, a test (or a
   * concurrent process on the same dev database) writing one landed on
   * unrelated fixtures as an unexplained "conflict" on a slot that was
   * obviously free. Weekly steps keep the weekday, and therefore the
   * professional's availability, intact.
   */
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const clash = await db.availabilityException.findFirst({
      where: {
        professionalId: null,
        date: new Date(`${toIsoDate(date)}T00:00:00Z`),
      },
      select: { id: true },
    });
    if (!clash) break;
    date = businessAddDays(date, 7);
  }

  const isoDate = toIsoDate(date);

  return { professional, service, isoDate, time: businessHours.opensAt };
}

export async function teardownFixture(fixture: { professional: { id: string }; service: { id: string } }) {
  const appointments = await db.appointment.findMany({
    where: { serviceId: fixture.service.id },
    select: { clientId: true },
  });

  await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
  await db.appointmentHold.deleteMany({ where: { serviceId: fixture.service.id } });
  await db.availabilityException.deleteMany({ where: { professionalId: fixture.professional.id } });
  await db.client.deleteMany({ where: { id: { in: appointments.map((a) => a.clientId) } } });
  // Safety net for add-ons a test attached to this fixture's service. The
  // rows themselves belong to the test that created them, but leaving the
  // join behind would keep a deleted service referenced.
  await db.serviceAddOn.deleteMany({ where: { serviceId: fixture.service.id } });
  await db.professionalService.deleteMany({ where: { professionalId: fixture.professional.id } });
  await db.professionalAvailability.deleteMany({ where: { professionalId: fixture.professional.id } });
  await db.service.delete({ where: { id: fixture.service.id } });
  await db.professional.delete({ where: { id: fixture.professional.id } });
}

/**
 * Notifications aren't linked to a service/professional — clean up by the
 * fake phone a test used.
 *
 * Matches the payload too, not just `to`. Every booking now also writes a
 * STAFF row addressed to the salon's inbox (or 'panel'), which
 * `to: phone` never matched — so the booking tests were leaking one
 * undeletable row per booking into the dev database. Beyond the mess, that
 * leak actually broke a later test: the dispatcher reads the oldest pending
 * rows, and enough leftovers push a freshly-created row out of the window.
 */
export async function deleteNotificationsFor(phone: string) {
  await db.notification.deleteMany({
    where: {
      OR: [{ to: phone }, { payload: { path: ['clientPhone'], equals: phone } }],
    },
  });
}
