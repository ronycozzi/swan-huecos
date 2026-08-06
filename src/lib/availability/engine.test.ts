import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '@/lib/db';
import { computeDaySlots } from './engine';
import { timeToMinutes, dateAtMinutes } from './time';
import { createFixture, teardownFixture } from '@/lib/test-support/fixtures';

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
      date: new Date(fixture.isoDate),
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    const opening = slots.find((s) => s.time === fixture.time);
    expect(opening?.state).toBe('available');
  });

  it('marks a slot busy once a confirmed appointment occupies it', async () => {
    const date = new Date(fixture.isoDate);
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
    const date = new Date(fixture.isoDate);
    const exception = await db.availabilityException.create({
      data: { professionalId: null, date, isClosed: true, reason: 'Test holiday' },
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
    const date = new Date(fixture.isoDate);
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
});
