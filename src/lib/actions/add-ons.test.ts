import { randomUUID } from 'node:crypto';
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';

import { db } from '@/lib/db';
import { createAppointment, rescheduleAppointmentAtomic } from './booking';
import { getBookingEstimate } from './hold';
import { computeDaySlots, isProfessionalFreeForSlot } from '@/lib/availability/engine';
import { timeToMinutes, minutesToTime } from '@/lib/availability/time';
import { businessDateFromIsoDate } from '@/lib/business-time';
import { createFixture, teardownFixture, deleteNotificationsFor } from '@/lib/test-support/fixtures';

// Same request-scoped stubs the sibling booking tests use.
let ipCounter = 0;
vi.mock('@/lib/request-ip', () => ({
  getClientIp: async () => `10.9.0.${(ipCounter += 1)}`,
}));
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));
vi.mock('next/server', () => ({
  after: (callback: () => unknown) => {
    void callback();
  },
}));

/**
 * Add-ons are a commercial feature, but the part that can hurt somebody is
 * the schedule: an add-on the client ticks makes the appointment longer, and
 * for a while nothing in the system knew that. The salon blocked the bare
 * service's duration, the professional showed as free while she was still
 * working, and the next client's slot was already gone when she arrived.
 */
describe('adicionales que alargan el turno', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  let addOnId: string;
  let phoneCounter = 0;
  const createdPhones: string[] = [];

  beforeAll(async () => {
    fixture = await createFixture();
    const addOn = await db.addOn.create({
      data: {
        slug: `test-addon-${randomUUID().slice(0, 8)}`,
        name: 'Test Adicional',
        price: 5000,
        durationMinutes: 30,
        active: true,
      },
    });
    addOnId = addOn.id;
    await db.serviceAddOn.create({ data: { serviceId: fixture.service.id, addOnId } });
  });

  afterAll(async () => {
    await db.serviceAddOn.deleteMany({ where: { addOnId } });
    await db.addOn.delete({ where: { id: addOnId } });
    await teardownFixture(fixture);
  });

  afterEach(async () => {
    await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
    for (const phone of createdPhones) await deleteNotificationsFor(phone);
    await db.client.deleteMany({ where: { phone: { in: createdPhones } } });
    createdPhones.length = 0;
  });

  function nextPhone() {
    // 13 digits total, the shape isContactablePhone accepts. A distinct
    // prefix from booking.test.ts so the two files cannot mint the same
    // client while running in parallel.
    const phone = `+54922${(phoneCounter += 1).toString().padStart(8, '0')}`;
    createdPhones.push(phone);
    return phone;
  }

  it('books an appointment that ends later when an add-on is chosen', async () => {
    const result = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Con',
      lastName: 'Adicional',
      phone: nextPhone(),
      consent: true,
      addOnIds: [addOnId],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const appointment = await db.appointment.findUniqueOrThrow({
      where: { publicCode: result.publicCode },
      include: { addOns: true, service: true },
    });

    const minutes =
      (appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000;
    // 60 (fixture service) + 30 (add-on), not 60.
    expect(minutes).toBe(appointment.service.durationMinutes + 30);

    // And the snapshot keeps the minutes it was booked with, so re-pricing
    // or re-timing the catalog tomorrow cannot rewrite this turno.
    expect(appointment.addOns).toHaveLength(1);
    expect(appointment.addOns[0].durationMinutes).toBe(30);
    expect(Number(appointment.addOns[0].price)).toBe(5000);
  });

  it('refuses a slot the longer appointment no longer fits into', async () => {
    // The last slot of the day fits the bare service exactly. With the
    // add-on it runs past closing time, so it must stop being offered — and
    // must stop being bookable, which is the half that actually matters.
    // The same row createFixture picked the fixture date from.
    const businessHours = await db.businessHours.findFirstOrThrow();
    const closes = timeToMinutes(businessHours.closesAt);
    const lastFitting = minutesToTime(closes - fixture.service.durationMinutes);

    const withoutAddOn = await isProfessionalFreeForSlot(
      db,
      fixture.professional.id,
      fixture.service,
      businessDateFromIsoDate(fixture.isoDate),
      lastFitting,
    );
    expect(withoutAddOn).toBe(true);

    const withAddOn = await isProfessionalFreeForSlot(
      db,
      fixture.professional.id,
      fixture.service,
      businessDateFromIsoDate(fixture.isoDate),
      lastFitting,
      { extraMinutes: 30 },
    );
    expect(withAddOn).toBe(false);

    // The public grid agrees with the booking check — the client is never
    // shown a slot she would then be refused.
    const slots = await computeDaySlots({
      date: businessDateFromIsoDate(fixture.isoDate),
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      extraMinutes: 30,
    });
    expect(slots.some((slot) => slot.time === lastFitting)).toBe(false);
  });

  it('blocks the following hour once the add-on pushes into it', async () => {
    const first = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Primera',
      lastName: 'Clienta',
      phone: nextPhone(),
      consent: true,
      addOnIds: [addOnId],
    });
    expect(first.ok).toBe(true);

    // The 60-minute service alone would have freed this hour. The add-on
    // means the professional is still working, so it must read as busy.
    const nextHour = minutesToTime(timeToMinutes(fixture.time) + 60);
    const slots = await computeDaySlots({
      date: businessDateFromIsoDate(fixture.isoDate),
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
    });
    expect(slots.find((slot) => slot.time === nextHour)?.state).toBe('busy');
  });

  it('keeps the add-ons and the real length when the turno is rescheduled', async () => {
    // Rescheduling creates a REPLACEMENT appointment, and it used to be
    // built from the bare service: the add-ons were not copied and the
    // duration dropped back to the service's own. Deterministic, not a race.
    // Two things broke at once — the salon lost the record of what the
    // client had contracted, and the engine saw the professional free half
    // an hour before she was, so it SOLD the following slot.
    const booked = await createAppointment({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
      firstName: 'Repro',
      lastName: 'Grama',
      phone: nextPhone(),
      consent: true,
      addOnIds: [addOnId],
    });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;

    const minutesOf = (a: { startsAt: Date; endsAt: Date }) =>
      (a.endsAt.getTime() - a.startsAt.getTime()) / 60_000;

    const before = await db.appointment.findUniqueOrThrow({
      where: { publicCode: booked.publicCode },
      include: { addOns: true },
    });
    expect(minutesOf(before)).toBe(fixture.service.durationMinutes + 30);

    const newTime = minutesToTime(timeToMinutes(fixture.time) + 120);
    const moved = await rescheduleAppointmentAtomic({
      appointmentId: before.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: newTime,
    });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;

    const after = await db.appointment.findUniqueOrThrow({
      where: { publicCode: moved.publicCode },
      include: { addOns: true },
    });

    expect(minutesOf(after)).toBe(fixture.service.durationMinutes + 30);
    expect(after.addOns).toHaveLength(1);
    expect(after.addOns[0].name).toBe('Test Adicional');
    expect(after.addOns[0].durationMinutes).toBe(30);
    expect(Number(after.addOns[0].price)).toBe(5000);
  });

  it('ignores an add-on id that does not belong to the service', async () => {
    const orphan = await db.addOn.create({
      data: {
        slug: `test-orphan-${randomUUID().slice(0, 8)}`,
        name: 'Orphan',
        price: 9999,
        durationMinutes: 45,
        active: true,
      },
    });

    try {
      const result = await createAppointment({
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        isoDate: fixture.isoDate,
        time: fixture.time,
        firstName: 'Sin',
        lastName: 'Permiso',
        phone: nextPhone(),
        consent: true,
        addOnIds: [orphan.id],
      });
      // Rejected rather than silently booked without it: the client asked
      // for something the salon does not offer with this service, and
      // quietly dropping it would confirm a turno she did not request.
      expect(result).toEqual({ ok: false, reason: 'service_unavailable' });
    } finally {
      await db.addOn.delete({ where: { id: orphan.id } });
    }
  });
});

describe('getBookingEstimate', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  it('honours the price switch inside the quote', async () => {
    // The landing is always price-free. This switch deliberately controls
    // the next step, where a visitor sees the quote after selecting service.
    await db.service.update({
      where: { id: fixture.service.id },
      data: { price: 15000, priceVisible: false },
    });
    expect((await getBookingEstimate(fixture.service.id))?.price).toBeNull();

    await db.service.update({
      where: { id: fixture.service.id },
      data: { priceVisible: true },
    });
    expect((await getBookingEstimate(fixture.service.id))?.price).toBe(15000);
  });
});
