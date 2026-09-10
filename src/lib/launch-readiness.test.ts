import { afterEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/lib/db';

/**
 * El chequeo de "Aviso automático de reservas nuevas" miraba únicamente si
 * las variables de entorno estaban cargadas, y con eso decía listo. El caso
 * que realmente pasa es otro: API key válida, dominio del remitente sin
 * verificar en Resend. La request se acepta, el envío se rechaza, la fila
 * queda en `failed` con el motivo textual en `lastError` — y ese campo se
 * escribía desde el primer día sin que ninguna pantalla lo leyera. El salón
 * veía "listo" mientras no llegaba un solo mail.
 */
const transportStatusMock = vi.fn();

vi.mock('@/lib/notifications', async () => {
  const actual = await vi.importActual<typeof import('@/lib/notifications')>('@/lib/notifications');
  return { ...actual, transportStatus: () => transportStatusMock() };
});
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));

const { getLaunchReadiness } = await import('@/lib/launch-readiness');

const CONFIGURED = {
  configured: true,
  provider: 'resend',
  from: 'turnos@ejemplo.com',
  staffInbox: 'hola@ejemplo.com',
};

const createdNotificationIds: string[] = [];

async function createStaffNotification(
  status: string,
  fields: { lastError?: string; attemptedAt?: Date; sentAt?: Date },
) {
  const row = await db.notification.create({
    data: {
      channel: 'staff',
      to: 'hola@ejemplo.com',
      template: 'staff_new_booking',
      payload: {},
      status,
      ...fields,
    },
  });
  createdNotificationIds.push(row.id);
  return row;
}

async function notificationsCheck(locale: 'es' | 'en' = 'es') {
  const checks = await getLaunchReadiness(locale);
  const check = checks.find((item) => item.id === 'notifications');
  if (!check) throw new Error('falta el chequeo de notificaciones');
  return check;
}

afterEach(async () => {
  if (createdNotificationIds.length) {
    await db.notification.deleteMany({ where: { id: { in: createdNotificationIds.splice(0) } } });
  }
  vi.clearAllMocks();
});

describe('chequeo de aviso automático en /admin/publicacion', () => {
  it('marca pendiente y explica el motivo cuando el último envío falló', async () => {
    transportStatusMock.mockReturnValue(CONFIGURED);
    await createStaffNotification('failed', {
      attemptedAt: new Date(),
      lastError: 'Resend 403: The domain ejemplo.com is not verified.',
    });

    const check = await notificationsCheck();

    expect(check.done).toBe(false);
    expect(check.detail).toContain('el último envío falló');
    expect(check.detail).toContain('no está verificado en Resend');
    expect(check.detail).toContain('not verified');
    // Y lleva a la pantalla donde está el botón de reintento.
    expect(check.href).toBe('/admin');
  });

  it('reconoce una API key inválida como causa distinta', async () => {
    transportStatusMock.mockReturnValue(CONFIGURED);
    await createStaffNotification('failed', {
      attemptedAt: new Date(),
      lastError: 'Resend 401: API key is invalid',
    });

    expect((await notificationsCheck()).detail).toContain('RESEND_API_KEY no es válida');
  });

  it('ignora un fallo anterior al último envío exitoso', async () => {
    transportStatusMock.mockReturnValue(CONFIGURED);
    const oldFailure = new Date(Date.parse('2026-08-01T10:00:00Z'));
    const laterSuccess = new Date(Date.parse('2026-08-02T10:00:00Z'));
    await createStaffNotification('failed', {
      attemptedAt: oldFailure,
      lastError: 'Resend 403: not verified',
    });
    await createStaffNotification('sent', { sentAt: laterSuccess, attemptedAt: laterSuccess });

    const check = await notificationsCheck();

    // Un error ya resuelto no puede dejar la pantalla en rojo para siempre.
    expect(check.done).toBe(true);
    expect(check.detail).toContain('salen por mail desde turnos@ejemplo.com');
  });

  it('no inventa un fallo de envío cuando el proveedor no está configurado', async () => {
    transportStatusMock.mockReturnValue({
      configured: false,
      missing: ['RESEND_API_KEY', 'NOTIFY_EMAIL_FROM'],
    });
    await createStaffNotification('failed', {
      attemptedAt: new Date(),
      lastError: 'algo viejo',
    });

    const check = await notificationsCheck();

    expect(check.done).toBe(false);
    expect(check.detail).toContain('Sin configurar');
    expect(check.detail).not.toContain('el último envío falló');
  });

  it('returns the same operational state with English copy when requested', async () => {
    transportStatusMock.mockReturnValue({
      configured: false,
      missing: ['RESEND_API_KEY'],
    });

    const check = await notificationsCheck('en');

    expect(check.title).toBe('Automatic new-booking notification');
    expect(check.detail).toContain('Not configured');
    expect(check.detail).toContain('RESEND_API_KEY');
  });
});
