import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { db } from '@/lib/db';
import {
  confirmAppointment,
  markCompleted,
  markNoShow,
  cancelAppointment,
} from './admin-appointments';
import { createFixture, teardownFixture, deleteNotificationsFor } from '@/lib/test-support/fixtures';
import { businessDateAtMinutes, businessDateFromIsoDate } from '@/lib/business-time';

// These actions call revalidatePath, which needs a real request scope.
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

// requireAdmin() calls auth(), which also needs a request scope.
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));

// logAudit writes an AuditLog row with a userId FK to a real User — the
// mocked 'test-admin' id doesn't exist, so stub it out. What these tests
// pin is the status guard and the notification, not the audit trail.
vi.mock('@/lib/audit', () => ({ logAudit: async () => {} }));

/**
 * Integration tests against the real dev database — see fixtures.ts.
 *
 * These pin the guarded `updateMany` in admin-appointments.ts: each action
 * only applies to an appointment still in pending/confirmed, so a stale
 * admin page (or a second staff member acting on the same row first) can't
 * silently overwrite a status another session already committed.
 */
describe('admin appointment actions — status guard', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  let phones: string[] = [];

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  afterEach(async () => {
    await db.appointment.deleteMany({ where: { serviceId: fixture.service.id } });
    for (const phone of phones) await deleteNotificationsFor(phone);
    await db.client.deleteMany({ where: { phone: { in: phones } } });
    phones = [];
  });

  it.each([
    ['confirmAppointment', confirmAppointment],
    ['markCompleted', markCompleted],
    ['markNoShow', markNoShow],
    ['cancelAppointment', cancelAppointment],
  ])('%s rejects a malformed Server Action id', async (_name, action) => {
    await expect(action('../'.repeat(40))).resolves.toEqual({
      ok: false,
      reason: 'not_active',
    });
  });

  async function createAppointmentRow(
    status: 'pending' | 'confirmed' | 'cancelled_by_staff',
    /**
     * `'past'` para los desenlaces que describen algo ya ocurrido. La fecha
     * del fixture está 60+ días adelante, así que por defecto toda fila creada
     * acá es un turno FUTURO — que es exactamente lo que markCompleted y
     * markNoShow ahora rechazan.
     */
    when: 'future' | 'past' = 'future',
  ) {
    const phone = `+549${Date.now()}${Math.floor(Math.random() * 1000)}`;
    phones.push(phone);
    const client = await db.client.create({
      data: { firstName: 'Test', lastName: 'Client', phone },
    });
    const startsAt =
      when === 'past'
        ? new Date(Date.now() - 2 * 60 * 60_000)
        : businessDateAtMinutes(businessDateFromIsoDate(fixture.isoDate), 10 * 60);
    const endsAt = new Date(startsAt.getTime() + 60 * 60_000);
    const appointment = await db.appointment.create({
      data: {
        publicCode: `T${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        clientId: client.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt,
        status,
        serviceMode: fixture.service.mode,
        ...(status === 'cancelled_by_staff'
          ? { cancelledAt: new Date(), cancellationReason: 'Cancelado antes del test' }
          : {}),
      },
    });
    return { appointment, phone };
  }

  it.each([
    ['confirmAppointment', confirmAppointment],
    ['markCompleted', markCompleted],
    ['markNoShow', markNoShow],
    ['cancelAppointment', cancelAppointment],
  ])('%s refuses to act on an already-cancelled appointment', async (_name, action) => {
    const { appointment } = await createAppointmentRow('cancelled_by_staff');

    const result = await action(appointment.id);

    expect(result).toEqual({ ok: false, reason: 'not_active' });
    // The original cancellation must survive untouched — this is the whole
    // point of the guard, not just the returned value.
    const after = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(after.status).toBe('cancelled_by_staff');
    expect(after.cancellationReason).toBe('Cancelado antes del test');
  });

  it('confirmAppointment promotes a pending appointment and notifies the client', async () => {
    const { appointment, phone } = await createAppointmentRow('pending');

    const result = await confirmAppointment(appointment.id);

    expect(result).toEqual({ ok: true });
    const after = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(after.status).toBe('confirmed');

    // Mirrors what the public/automatic flow sends for the same transition —
    // without it, a client on a manual-confirmation service never hears back.
    const notifications = await db.notification.findMany({ where: { to: phone } });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].template).toBe('appointment_confirmed');
    expect(notifications[0].payload).toMatchObject({
      publicCode: after.publicCode,
      serviceId: fixture.service.id,
      serviceName: fixture.service.name,
      time: '10:00',
      clientName: 'Test Client',
    });
  });

  it('confirmAppointment refuses a second confirm and does not re-notify', async () => {
    // Regression: ACTIVE_STATUSES includes 'confirmed', so a confirm on an
    // already-confirmed turno matched the guard again and fired a duplicate
    // "tu turno fue confirmado" at the client. Two admin tabs both showing
    // the row as pending is enough to reproduce it.
    const { appointment, phone } = await createAppointmentRow('pending');

    expect(await confirmAppointment(appointment.id)).toEqual({ ok: true });
    expect(await confirmAppointment(appointment.id)).toEqual({ ok: false, reason: 'not_active' });

    expect(await db.notification.count({ where: { to: phone } })).toBe(1);
    const after = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(after.status).toBe('confirmed');
  });

  it('cancelAppointment cancels a confirmed appointment and notifies exactly once', async () => {
    const { appointment, phone } = await createAppointmentRow('confirmed');

    expect(await cancelAppointment(appointment.id)).toEqual({ ok: true });

    const after = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(after.status).toBe('cancelled_by_staff');
    expect(after.cancelledAt).not.toBeNull();

    const notifications = await db.notification.findMany({ where: { to: phone } });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].template).toBe('appointment_cancelled_by_staff');
    expect(notifications[0].payload).toMatchObject({
      publicCode: after.publicCode,
      serviceName: fixture.service.name,
      isoDate: fixture.isoDate,
      time: '10:00',
      clientName: 'Test Client',
    });

    // A second call must be refused by the guard rather than firing another
    // "your appointment was cancelled" message at the client.
    expect(await cancelAppointment(appointment.id)).toEqual({ ok: false, reason: 'not_active' });
    expect(await db.notification.count({ where: { to: phone } })).toBe(1);
  });

  it.each([
    ['markCompleted', markCompleted, 'completed'],
    ['markNoShow', markNoShow, 'no_show'],
  ])('%s sets the terminal status without notifying the client', async (_name, action, expected) => {
    const { appointment, phone } = await createAppointmentRow('confirmed', 'past');

    expect(await action(appointment.id)).toEqual({ ok: true });

    const after = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(after.status).toBe(expected);
    // No template exists for these statuses — guards the asymmetry against a
    // future "extract a shared helper" refactor across the four actions.
    expect(await db.notification.count({ where: { to: phone } })).toBe(0);
  });

  it.each([
    ['markCompleted', markCompleted],
    ['markNoShow', markNoShow],
  ])('%s refuses a turno that has not started yet', async (_name, action) => {
    // Los dos desenlaces describen algo que YA pasó: no se puede haber
    // completado el turno de dentro de dos meses, y nadie faltó todavía a un
    // turno que no empezó. Los dos liberan el horario y no se deshacen desde
    // el panel, así que un toque de más sobre una fila futura le borra el
    // turno a una clienta que después llega igual. El panel ya no dibuja esos
    // botones antes de la hora de inicio, pero una Server Action es una
    // entrada HTTP: el guard que cuenta es este.
    const { appointment } = await createAppointmentRow('confirmed');

    expect(await action(appointment.id)).toEqual({ ok: false, reason: 'not_started' });

    const after = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(after.status).toBe('confirmed');
  });

  it('markCompleted still says not_active — not not_started — on a cancelled future turno', async () => {
    // Los dos guards rebotan sobre la misma fila y se arreglan de formas
    // distintas: "ya no está activo" es una carrera entre dos sesiones,
    // "todavía no empezó" es un error de la persona. El estado manda.
    const { appointment } = await createAppointmentRow('cancelled_by_staff');

    expect(await markCompleted(appointment.id)).toEqual({ ok: false, reason: 'not_active' });
  });
});
