import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '@/lib/db';
import { createFixture, teardownFixture } from '@/lib/test-support/fixtures';
import { createHold, releaseHold } from './hold';

let ipCounter = 0;
vi.mock('@/lib/request-ip', () => ({
  getClientIp: async () => `10.2.0.${(ipCounter += 1)}`,
}));

describe('appointment holds', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.appointmentHold.deleteMany({ where: { serviceId: fixture.service.id } });
    await db.service.update({
      where: { id: fixture.service.id },
      data: { active: true, durationMinutes: fixture.service.durationMinutes },
    });
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  it('creates and releases a valid hold', async () => {
    const result = await createHold({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.estimate).toMatchObject({
      serviceName: fixture.service.name,
      durationMinutes: fixture.service.durationMinutes,
    });
    expect(await db.appointmentHold.count({ where: { id: result.holdId } })).toBe(1);
    await releaseHold({
      holdId: result.holdId,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
    });
    expect(await db.appointmentHold.count({ where: { id: result.holdId } })).toBe(0);
  });

  it('rejects malformed runtime action payloads without throwing', async () => {
    await expect(createHold(null as never)).resolves.toEqual({ ok: false, reason: 'invalid' });
    await expect(releaseHold(null as never)).resolves.toBeUndefined();
  });

  it('rejects a hold outside the three-month public booking window', async () => {
    const result = await createHold({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: '2099-01-01',
      time: fixture.time,
    });

    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(await db.appointmentHold.count({ where: { serviceId: fixture.service.id } })).toBe(0);
  });

  it('uses the service configuration read inside the creation transaction', async () => {
    await db.service.update({
      where: { id: fixture.service.id },
      data: { durationMinutes: 90 },
    });

    const result = await createHold({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const hold = await db.appointmentHold.findUniqueOrThrow({ where: { id: result.holdId } });
    expect(hold.endsAt.getTime() - hold.startsAt.getTime()).toBe(90 * 60_000);
  });

  it('rejects a service deactivated before the transaction reads it', async () => {
    await db.service.update({ where: { id: fixture.service.id }, data: { active: false } });

    const result = await createHold({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
    });

    expect(result).toEqual({ ok: false, reason: 'service_unavailable' });
    expect(await db.appointmentHold.count({ where: { serviceId: fixture.service.id } })).toBe(0);
  });

  it('rejects a stale add-on before creating a hold or changing the estimate', async () => {
    const orphan = await db.addOn.create({
      data: {
        slug: `hold-orphan-${Date.now()}`,
        name: 'Adicional desvinculado',
        price: 5000,
        durationMinutes: 20,
        active: true,
      },
    });

    try {
      const result = await createHold({
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        isoDate: fixture.isoDate,
        time: fixture.time,
        addOnIds: [orphan.id],
      });

      expect(result).toEqual({ ok: false, reason: 'service_unavailable' });
      expect(await db.appointmentHold.count({ where: { serviceId: fixture.service.id } })).toBe(0);
    } finally {
      await db.addOn.delete({ where: { id: orphan.id } });
    }
  });

  it('ignores oversized release identifiers instead of querying the database', async () => {
    const deleteSpy = vi.spyOn(db.appointmentHold, 'deleteMany');
    await releaseHold({
      holdId: 'x'.repeat(65),
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
    });
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('does not release a hold when its slot context does not match', async () => {
    const result = await createHold({
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: fixture.time,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    await releaseHold({
      holdId: result.holdId,
      serviceId: fixture.service.id,
      professionalId: fixture.professional.id,
      isoDate: fixture.isoDate,
      time: '00:00',
    });

    expect(await db.appointmentHold.count({ where: { id: result.holdId } })).toBe(1);
  });
});
