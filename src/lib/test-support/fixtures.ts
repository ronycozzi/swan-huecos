import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';

/**
 * Integration-test fixtures for the availability engine / booking flow.
 * These hit the real dev database (docker-compose Postgres) rather than a
 * mock — the engine's correctness lives in how its Prisma queries compose,
 * which a mocked client can't exercise honestly. Business hours are global
 * config (edited from /admin/horarios), so fixtures read the first open
 * weekday instead of assuming one, and everything else is created under a
 * disposable professional/service pair cleaned up in `teardown`.
 */
export async function createFixture() {
  const businessHours = await db.businessHours.findFirst();
  if (!businessHours) {
    throw new Error(
      'No hay BusinessHours configurado — corré `npm run db:seed` antes de los tests de integración.',
    );
  }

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

  // Next occurrence of that weekday, at least 60 days out — far past any
  // near-term data another test or a person might be poking at manually.
  const date = new Date();
  date.setDate(date.getDate() + 60);
  while (date.getDay() !== businessHours.weekday) date.setDate(date.getDate() + 1);
  date.setHours(0, 0, 0, 0);

  const isoDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}T00:00:00`;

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
  await db.professionalService.deleteMany({ where: { professionalId: fixture.professional.id } });
  await db.professionalAvailability.deleteMany({ where: { professionalId: fixture.professional.id } });
  await db.service.delete({ where: { id: fixture.service.id } });
  await db.professional.delete({ where: { id: fixture.professional.id } });
}

/** Notifications aren't linked to a service/professional — clean up by the fake phone a test used. */
export async function deleteNotificationsFor(phone: string) {
  await db.notification.deleteMany({ where: { to: phone } });
}
