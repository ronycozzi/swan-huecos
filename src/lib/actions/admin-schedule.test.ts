import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '@/lib/db';
import { createFixture, teardownFixture } from '@/lib/test-support/fixtures';
import {
  updateBusinessHours,
  updateProfessionalAvailability,
} from '@/lib/actions/admin-schedule';
import {
  availabilityFingerprint,
  businessHoursFingerprint,
  scheduleFingerprint,
} from '@/lib/schedule-fingerprint';
import { createException } from '@/lib/actions/admin-schedule';
import { NEEDS_CONFIRMATION_PREFIX } from '@/lib/schedule-impact';
import { businessDateFromIsoDate, businessDateAtMinutes } from '@/lib/business-time';
import { randomUUID } from 'node:crypto';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));
vi.mock('@/lib/audit', () => ({ logAudit: async () => {} }));

/**
 * Las dos formas de /admin/horarios reemplazan la grilla ENTERA. Sin un
 * chequeo de concurrencia, la última en guardar pisa a la anterior y la
 * pantalla igual dice "Cambios guardados": el escenario real es la pestaña
 * que quedó abierta desde ayer.
 */
function availabilityForm(baseline: string | undefined, weekday: number, from: string, to: string) {
  const form = new FormData();
  form.set(`open-${weekday}`, 'on');
  form.set(`startsAt-${weekday}`, from);
  form.set(`endsAt-${weekday}`, to);
  if (baseline !== undefined) form.set('baseline', baseline);
  return form;
}

describe('concurrencia en /admin/horarios', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  // BusinessHours es global y lo comparte toda la suite. Los tests de acá
  // sólo ejercitan el camino de rechazo, pero se guarda y se restaura igual:
  // desactivar el guard a mano para comprobar que el test falla sin él deja
  // la tabla escrita, y eso rompe la base de desarrollo entera.
  let businessHoursSnapshot: { weekday: number; opensAt: string; closesAt: string }[] = [];

  beforeAll(async () => {
    fixture = await createFixture();
    businessHoursSnapshot = (await db.businessHours.findMany({ orderBy: { weekday: 'asc' } })).map(
      ({ weekday, opensAt, closesAt }) => ({ weekday, opensAt, closesAt }),
    );
  });

  afterAll(async () => {
    await db.businessHours.deleteMany({});
    await db.businessHours.createMany({ data: businessHoursSnapshot });
    await teardownFixture(fixture);
  });

  async function currentAvailability() {
    return db.professionalAvailability.findMany({
      where: { professionalId: fixture.professional.id },
      orderBy: { weekday: 'asc' },
    });
  }

  it('rechaza un guardado que no trae su huella', async () => {
    const before = await currentAvailability();

    const result = await updateProfessionalAvailability(
      fixture.professional.id,
      undefined,
      availabilityForm(undefined, 3, '10:00', '18:00'),
    );

    expect(result).toContain('Recargá');
    expect(await currentAvailability()).toEqual(before);
  });

  it('no deja que una pestaña vieja pise lo que ya guardó otra', async () => {
    const snapshot = availabilityFingerprint(await currentAvailability());

    // Pestaña A guarda primero, sobre el estado que las dos vieron.
    const first = await updateProfessionalAvailability(
      fixture.professional.id,
      undefined,
      availabilityForm(snapshot, 3, '10:00', '18:00'),
    );
    expect(first).toBeUndefined();

    // Pestaña B manda el MISMO snapshot: viene de antes del cambio de A.
    const second = await updateProfessionalAvailability(
      fixture.professional.id,
      undefined,
      availabilityForm(snapshot, 5, '08:00', '12:00'),
    );
    expect(second).toContain('Recargá');

    // Y lo de A sigue en pie: nadie lo pisó en silencio.
    const rows = await currentAvailability();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ weekday: 3, startsAt: '10:00', endsAt: '18:00' });
  });

  it('deja guardar cuando la huella está al día', async () => {
    const fresh = availabilityFingerprint(await currentAvailability());

    const result = await updateProfessionalAvailability(
      fixture.professional.id,
      undefined,
      availabilityForm(fresh, 5, '08:00', '12:00'),
    );

    expect(result).toBeUndefined();
    const rows = await currentAvailability();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ weekday: 5, startsAt: '08:00', endsAt: '12:00' });
  });

  it('protege igual el horario general del negocio', async () => {
    // Sólo el camino de rechazo: BusinessHours es global y compartido por
    // el resto de la suite, así que este test no puede escribirlo.
    const before = await db.businessHours.findMany({ orderBy: { weekday: 'asc' } });

    const form = new FormData();
    form.set('open-1', 'on');
    form.set('opensAt-1', '07:00');
    form.set('closesAt-1', '23:00');
    form.set('baseline', 'huella-de-otro-momento');

    const result = await updateBusinessHours(undefined, form);

    expect(result).toContain('Recargá');
    expect(await db.businessHours.findMany({ orderBy: { weekday: 'asc' } })).toEqual(before);
  });

  it('acepta la huella real del horario general', async () => {
    const rows = await db.businessHours.findMany({ orderBy: { weekday: 'asc' } });
    const form = new FormData();
    for (const row of rows) {
      form.set(`open-${row.weekday}`, 'on');
      form.set(`opensAt-${row.weekday}`, row.opensAt);
      form.set(`closesAt-${row.weekday}`, row.closesAt);
    }
    form.set('baseline', businessHoursFingerprint(rows));

    // Reenvía exactamente lo que ya hay: pasa el chequeo y no cambia nada.
    expect(await updateBusinessHours(undefined, form)).toBeUndefined();
    expect(await db.businessHours.findMany({ orderBy: { weekday: 'asc' } })).toEqual(rows);
  });
});

describe('scheduleFingerprint', () => {
  it('no depende del orden en que vinieron las filas', () => {
    const a = [
      { weekday: 1, from: '09:00', to: '18:00' },
      { weekday: 5, from: '10:00', to: '14:00' },
    ];
    expect(scheduleFingerprint(a)).toBe(scheduleFingerprint([...a].reverse()));
  });

  it('cambia si cambia cualquier horario, día o cantidad de filas', () => {
    const base = [{ weekday: 1, from: '09:00', to: '18:00' }];
    expect(scheduleFingerprint(base)).not.toBe(
      scheduleFingerprint([{ weekday: 1, from: '09:00', to: '19:00' }]),
    );
    expect(scheduleFingerprint(base)).not.toBe(
      scheduleFingerprint([{ weekday: 2, from: '09:00', to: '18:00' }]),
    );
    expect(scheduleFingerprint(base)).not.toBe(
      scheduleFingerprint([...base, { weekday: 3, from: '09:00', to: '18:00' }]),
    );
  });

  it('marca la grilla vacía con un valor propio, no con string vacío', () => {
    // Un '' se confundiría con "el campo oculto no llegó", que es el caso
    // que la acción rechaza de entrada.
    expect(scheduleFingerprint([])).toBe('vacio');
    expect(scheduleFingerprint([])).not.toBe('');
  });
});

/**
 * Cerrar un día no cancela los turnos que ya están reservados: cada uno tiene
 * su propio `startsAt` y sobrevive intacto. La dueña cargaba "lunes feriado",
 * veía el cartel verde de "Cambios guardados", y el lunes a las diez
 * golpeaban la puerta tres clientas con turno confirmado.
 */
describe('avisar antes de cerrar un día con turnos', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  let appointmentId: string;
  let clientId: string;

  beforeAll(async () => {
    fixture = await createFixture();
    const client = await db.client.create({
      data: {
        firstName: 'Feriado',
        lastName: 'Afectada',
        phone: `+5491299${randomUUID().replace(/\D/g, '').slice(0, 6).padStart(6, '0')}`,
      },
    });
    clientId = client.id;

    const date = businessDateFromIsoDate(fixture.isoDate);
    const [hours, minutes] = fixture.time.split(':').map(Number);
    const startsAt = businessDateAtMinutes(date, hours * 60 + minutes);
    const appointment = await db.appointment.create({
      data: {
        publicCode: `TST${randomUUID().slice(0, 3).toUpperCase()}`,
        clientId: client.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 60 * 60_000),
        status: 'confirmed',
      },
    });
    appointmentId = appointment.id;
  });

  afterAll(async () => {
    await db.appointment.deleteMany({ where: { id: appointmentId } });
    await db.client.deleteMany({ where: { id: clientId } });
    await db.availabilityException.deleteMany({ where: { professionalId: fixture.professional.id } });
    await teardownFixture(fixture);
  });

  function exceptionForm(confirm: boolean) {
    const form = new FormData();
    form.set('date', fixture.isoDate);
    form.set('professionalId', fixture.professional.id);
    form.set('isClosed', 'on');
    form.set('reason', 'Feriado de prueba');
    if (confirm) form.set('confirmAffected', 'on');
    return form;
  }

  it('no cierra el día en silencio: avisa cuántos turnos quedan agendados', async () => {
    const result = await createException(undefined, exceptionForm(false));

    expect(result).toContain(NEEDS_CONFIRMATION_PREFIX);
    expect(result).toContain('1 turno');
    // Y no escribió nada: el pedido de confirmación no es un guardado a medias.
    expect(
      await db.availabilityException.count({ where: { professionalId: fixture.professional.id } }),
    ).toBe(0);
    // El turno sigue igual, que es justamente el punto del aviso.
    const turno = await db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    expect(turno.status).toBe('confirmed');
  });

  it('guarda cuando la dueña confirma, y el turno sigue en pie', async () => {
    const result = await createException(undefined, exceptionForm(true));

    expect(result).toBeUndefined();
    expect(
      await db.availabilityException.count({
        where: { professionalId: fixture.professional.id, isClosed: true },
      }),
    ).toBe(1);
    // Cerrar NO cancela — por eso hace falta el aviso, no un borrado automático.
    const turno = await db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    expect(turno.status).toBe('confirmed');
  });
});
