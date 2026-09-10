import { randomUUID } from 'node:crypto';
import { describe, it, expect, afterEach, vi } from 'vitest';

import { db } from '@/lib/db';
import { notifyStaff, logNotification } from './index';
import { renderNotification } from './templates';
import { transportStatus } from './transport';
import { dispatchPendingNotifications } from './dispatch';
import {
  countUnattendedStaffNotifications,
  getUnattendedStaffNotifications,
} from '@/lib/queries/admin-dashboard';
import { NOTIFICATION_STATUS, STALE_CLAIM_MS } from './index';

vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));

/**
 * Integration tests against the real dev database, like the rest of the
 * suite. The env-var manipulation is deliberate: whether a transport exists
 * is the single branch that decides between "the salon gets an email" and
 * "the panel is the only channel", and both halves have to be exercised.
 */
const created: string[] = [];

function payloadFor(marker: string) {
  return {
    publicCode: marker,
    serviceName: 'Test Service',
    isoDate: '2026-09-15T00:00:00',
    time: '11:00',
    clientName: 'María González',
    clientPhone: '+5491122334455',
  };
}

async function findByCode(marker: string) {
  const rows = await db.notification.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
  return rows.filter((row) => JSON.stringify(row.payload).includes(marker));
}

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  if (created.length > 0) {
    await db.notification.deleteMany({ where: { id: { in: created } } });
    created.length = 0;
  }
});

describe('staff notifications', () => {
  it('records a pending staff row that the dashboard surfaces', async () => {
    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });

    const rows = await findByCode(marker);
    created.push(...rows.map((r) => r.id));

    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe('staff');
    expect(rows[0].status).toBe('pending');

    // The whole point of the row: it has to show up where somebody looks.
    const unattended = await getUnattendedStaffNotifications(50);
    expect(unattended.rows.some((r) => r.id === rows[0].id)).toBe(true);
  });

  it('stops surfacing a row once it is acknowledged', async () => {
    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [row] = await findByCode(marker);
    created.push(row.id);

    await db.notification.update({ where: { id: row.id }, data: { status: 'seen' } });

    const unattended = await getUnattendedStaffNotifications(50);
    expect(unattended.rows.some((r) => r.id === row.id)).toBe(false);
  });
});

describe('dispatchPendingNotifications', () => {
  it('is a no-op with no provider configured, and leaves the row pending', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('NOTIFY_EMAIL_FROM', '');

    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [row] = await findByCode(marker);
    created.push(row.id);

    const result = await dispatchPendingNotifications();
    expect(result).toEqual({ sent: 0, failed: 0, skipped: 0 });

    // Pending, not failed: an absent integration is not a delivery error,
    // and marking it failed would fill the panel with unactionable alarms.
    const after = await db.notification.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.status).toBe('pending');
  });

  it('sends a staff row and marks it sent when a provider is configured', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('NOTIFY_EMAIL_FROM', 'turnos@swanestetica.test');
    vi.stubEnv('NOTIFY_EMAIL_TO', 'salon@swanestetica.test');

    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [row] = await findByCode(marker);
    created.push(row.id);

    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init.body)) });
      return new Response('{}', { status: 200 });
    });

    const result = await dispatchPendingNotifications();

    expect(result.sent).toBeGreaterThanOrEqual(1);
    const sentCall = calls.find((c) => JSON.stringify(c.body).includes(marker));
    expect(sentCall).toBeDefined();
    expect(sentCall?.body.to).toBe('salon@swanestetica.test');
    expect(String(sentCall?.body.subject)).toContain('Nueva reserva');

    const after = await db.notification.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.status).toBe('sent');
    expect(after.sentAt).not.toBeNull();
  });

  it('marks a row failed when the provider rejects it, instead of losing it', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('NOTIFY_EMAIL_FROM', 'turnos@swanestetica.test');
    vi.stubEnv('NOTIFY_EMAIL_TO', 'salon@swanestetica.test');

    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [row] = await findByCode(marker);
    created.push(row.id);

    vi.stubGlobal('fetch', async () => new Response('dominio no verificado', { status: 403 }));

    await dispatchPendingNotifications();

    const after = await db.notification.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.status).toBe('failed');
    expect(after.lastError).toContain('403');

    // A failed row is exactly the one a person has to handle by hand, so it
    // must stay visible in the panel rather than disappear.
    const unattended = await getUnattendedStaffNotifications(50);
    expect(unattended.rows.some((r) => r.id === row.id)).toBe(true);

    // Automatic dispatches do not hammer a broken provider on every later
    // booking, while the explicit admin retry really does retry failures.
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 200 }));
    await dispatchPendingNotifications();
    expect((await db.notification.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
      'failed',
    );
    await dispatchPendingNotifications({ retryFailed: true });
    expect((await db.notification.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
      'sent',
    );
  });

  it('claims a pending row once when two dispatchers race', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('NOTIFY_EMAIL_FROM', 'turnos@swanestetica.test');
    vi.stubEnv('NOTIFY_EMAIL_TO', 'salon@swanestetica.test');

    const marker = `TSTRACE${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [row] = await findByCode(marker);
    created.push(row.id);

    const deliveredMarkers: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const body = String(init.body);
      if (body.includes(marker)) deliveredMarkers.push(marker);
      await new Promise((resolve) => setTimeout(resolve, 25));
      return new Response('{}', { status: 200 });
    });

    await Promise.all([dispatchPendingNotifications(), dispatchPendingNotifications()]);

    expect(deliveredMarkers).toEqual([marker]);
    expect((await db.notification.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
      'sent',
    );
  });

  it('keeps the batch recoverable when claiming a row hits a transient DB error', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('NOTIFY_EMAIL_FROM', 'turnos@swanestetica.test');
    vi.stubEnv('NOTIFY_EMAIL_TO', 'salon@swanestetica.test');

    const marker = `TSTCLAIM${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [row] = await findByCode(marker);
    created.push(row.id);

    vi.spyOn(db.notification, 'updateMany').mockRejectedValueOnce(
      new Error('transient database failure'),
    );
    const result = await dispatchPendingNotifications();

    expect(result.failed).toBeGreaterThanOrEqual(1);
    expect((await db.notification.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
      'pending',
    );
  });

  it('is not starved by a backlog of undeliverable whatsapp rows', async () => {
    // The defect: the dispatcher took the 25 oldest PENDING rows of any
    // channel and then skipped the whatsapp ones. Those can never be
    // delivered (no WhatsApp provider) so they stay pending forever — and
    // every client booking creates one. Past ~25 bookings the batch was
    // entirely permanent leftovers and staff alerts silently stopped going
    // out: configured, working, and then gone a few weeks later.
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('NOTIFY_EMAIL_FROM', 'turnos@swanestetica.test');
    vi.stubEnv('NOTIFY_EMAIL_TO', 'salon@swanestetica.test');

    // More than BATCH_SIZE, all older than the staff row created after them.
    const backlogMarker = `TSTBACK${randomUUID().slice(0, 4).toUpperCase()}`;
    for (let i = 0; i < 30; i += 1) {
      await logNotification({
        to: `+549000000${String(i).padStart(4, '0')}`,
        template: 'appointment_confirmed',
        payload: payloadFor(backlogMarker),
      });
    }
    created.push(...(await findByCode(backlogMarker)).map((r) => r.id));

    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await notifyStaff({ template: 'staff_new_booking', payload: payloadFor(marker) });
    const [staffRow] = await findByCode(marker);
    created.push(staffRow.id);

    vi.stubGlobal('fetch', async () => new Response('{}', { status: 200 }));
    await dispatchPendingNotifications();

    const after = await db.notification.findUniqueOrThrow({ where: { id: staffRow.id } });
    expect(after.status).toBe('sent');
  });

  it('leaves client whatsapp rows alone — there is no WhatsApp provider', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('NOTIFY_EMAIL_FROM', 'turnos@swanestetica.test');

    const marker = `TST${randomUUID().slice(0, 6).toUpperCase()}`;
    await logNotification({
      to: '+5491122334455',
      template: 'appointment_confirmed',
      payload: payloadFor(marker),
    });
    const [row] = await findByCode(marker);
    created.push(row.id);

    const sent: unknown[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response('{}', { status: 200 });
    });

    await dispatchPendingNotifications();

    expect(sent.some((body) => JSON.stringify(body).includes(marker))).toBe(false);
    const after = await db.notification.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.status).toBe('pending');
  });
});

describe('renderNotification', () => {
  it('formats the staff alert with the day, the client and the phone', () => {
    const message = renderNotification('staff_new_booking', payloadFor('ABC123'), 'Swan Estética');
    expect(message.subject).toBe('Nueva reserva — 15/09/2026 a las 11:00');
    expect(message.text).toContain('María González');
    expect(message.text).toContain('+5491122334455');
    expect(message.text).toContain('Test Service');
  });

  it('degrades instead of throwing on a malformed payload', () => {
    // The booking has already committed by the time this runs — a bad
    // payload must not be able to stop the rest of the batch.
    expect(() => renderNotification('staff_new_booking', null, 'Swan')).not.toThrow();
    expect(() => renderNotification('desconocido', { nada: 1 }, 'Swan')).not.toThrow();
    expect(renderNotification('desconocido', { nada: 1 }, 'Swan').subject).toContain('Swan');
  });
});

describe('transportStatus', () => {
  it('names exactly which variables are missing', () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('NOTIFY_EMAIL_FROM', '');
    const status = transportStatus();
    expect(status.configured).toBe(false);
    if (!status.configured) {
      expect(status.missing).toEqual(['RESEND_API_KEY', 'NOTIFY_EMAIL_FROM']);
    }
  });
});

/**
 * El agujero que cierran estos dos: un aviso reclamado por un worker que se
 * muere antes de recibir la respuesta del proveedor queda en `processing`
 * para siempre. El mail no salió, y el panel —que existe justamente para que
 * una reserva no se pierda— mostraba cero pendientes, porque el filtro sólo
 * miraba `pending` y `failed`.
 */
describe('reclamos de envío que quedaron colgados', () => {
  async function crearStaff(marker: string, attemptedAt: Date) {
    const row = await db.notification.create({
      data: {
        channel: 'staff',
        to: 'hola@ejemplo.com',
        template: 'staff_new_booking',
        payload: payloadFor(marker),
        status: NOTIFICATION_STATUS.processing,
        attemptedAt,
      },
    });
    created.push(row.id);
    return row;
  }

  it('vuelve a aparecer en el panel cuando el reclamo venció', async () => {
    const marker = `COLGADO-${randomUUID().slice(0, 6)}`;
    const vencido = new Date(Date.now() - STALE_CLAIM_MS - 60_000);
    const row = await crearStaff(marker, vencido);

    const { rows, total } = await getUnattendedStaffNotifications(50);

    expect(rows.map((item) => item.id)).toContain(row.id);
    expect(total).toBeGreaterThan(0);
    expect(await countUnattendedStaffNotifications()).toBeGreaterThan(0);
  });

  it('no molesta mientras el envío está realmente en curso', async () => {
    const marker = `ENCURSO-${randomUUID().slice(0, 6)}`;
    const row = await crearStaff(marker, new Date());

    const { rows } = await getUnattendedStaffNotifications(50);

    // Recién reclamado: alguien lo está mandando ahora, mostrarlo sería ruido.
    expect(rows.map((item) => item.id)).not.toContain(row.id);
  });
});
