import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { db } from '@/lib/db';
import { createAppointment } from './booking';
import {
  createFixture,
  teardownFixture,
  deleteNotificationsFor,
} from '@/lib/test-support/fixtures';

// `next/headers` throws outside a real request scope — createAppointment's
// rate-limit check calls it via getClientIp(), so it's stubbed here rather
// than switching every call in this file to `source: 'admin'` (which would
// also skip the rate-limit path this app relies on for the public flow).
vi.mock('@/lib/request-ip', () => ({ getClientIp: async () => '127.0.0.1' }));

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

  function randomPhone() {
    const phone = `+549${Date.now()}${Math.floor(Math.random() * 1000)}`;
    createdPhones.push(phone);
    return phone;
  }

  it('books successfully and logs a confirmation notification', async () => {
    const phone = randomPhone();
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

    const notification = await db.notification.findFirst({ where: { to: phone } });
    expect(notification?.template).toBe('appointment_confirmed');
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
});
