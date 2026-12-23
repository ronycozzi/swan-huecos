import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '@/lib/db';
import { createFixture, teardownFixture } from '@/lib/test-support/fixtures';
import { eraseClientData } from '@/lib/actions/admin-clients';
import { ERASED_CLIENT_NAME, ERASED_PHONE_PREFIX, isErasedClient } from '@/lib/client-erasure';
import { businessDateFromIsoDate, businessDateAtMinutes } from '@/lib/business-time';
import { timeToMinutes } from '@/lib/availability/time';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));
vi.mock('@/lib/audit', () => ({ logAudit: async () => {} }));

/**
 * La política de privacidad promete borrado a pedido y hasta ahora no había
 * ninguna forma de ejercerlo. Estos tests recorren TODOS los lugares donde
 * vive el dato personal de una clienta en esta base, porque un borrado a
 * medias es peor que no haberlo hecho: el panel diría que está borrado.
 */
describe('borrado de los datos de una clienta', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  const creados: { clientes: string[]; turnos: string[]; avisos: string[] } = {
    clientes: [],
    turnos: [],
    avisos: [],
  };

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await db.notification.deleteMany({ where: { id: { in: creados.avisos } } });
    await db.appointmentHold.deleteMany({ where: { clientId: { in: creados.clientes } } });
    await db.appointment.deleteMany({ where: { id: { in: creados.turnos } } });
    await db.client.deleteMany({ where: { id: { in: creados.clientes } } });
    await teardownFixture(fixture);
  });

  /**
   * Una clienta con todo lo que el sistema llega a guardar de una persona.
   *
   * Cada una ocupa un horario distinto: el índice único parcial impide dos
   * turnos activos de la misma profesional a la misma hora, que es justamente
   * la garantía contra la doble reserva.
   */
  let horarioOcupado = 0;

  async function clientaConHistoria() {
    const sufijo = randomUUID().replace(/\D/g, '').slice(0, 7).padStart(7, '0');
    const phone = `+54911${sufijo}`;
    const client = await db.client.create({
      data: {
        firstName: 'Valentina',
        lastName: 'Gutiérrez',
        phone,
        email: 'valentina@ejemplo.com',
        consentAt: new Date(),
      },
    });
    creados.clientes.push(client.id);

    const date = businessDateFromIsoDate(fixture.isoDate);
    const startsAt = businessDateAtMinutes(
      date,
      timeToMinutes(fixture.time) + (horarioOcupado += 1) * 60,
    );
    const turno = await db.appointment.create({
      data: {
        publicCode: `ERA${randomUUID().slice(0, 3).toUpperCase()}`,
        clientId: client.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 60 * 60_000),
        status: 'confirmed',
        notes: 'Soy alérgica a la parafina',
      },
    });
    creados.turnos.push(turno.id);

    // Los dos avisos que una reserva real deja: el de la clienta (por `to`) y
    // el del salón (que la nombra dentro del payload).
    const avisoCliente = await db.notification.create({
      data: {
        channel: 'whatsapp',
        to: phone,
        template: 'appointment_confirmed',
        payload: { publicCode: turno.publicCode, clientName: 'Valentina Gutiérrez', clientPhone: phone },
        status: 'pending',
      },
    });
    const avisoSalon = await db.notification.create({
      data: {
        channel: 'staff',
        to: 'hola@ejemplo.com',
        template: 'staff_new_booking',
        payload: { publicCode: turno.publicCode, clientName: 'Valentina Gutiérrez', clientPhone: phone },
        status: 'pending',
      },
    });
    creados.avisos.push(avisoCliente.id, avisoSalon.id);

    const hold = await db.appointmentHold.create({
      data: {
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        clientId: client.id,
        startsAt: new Date(startsAt.getTime() + 3 * 60 * 60_000),
        endsAt: new Date(startsAt.getTime() + 4 * 60 * 60_000),
        expiresAt: new Date(Date.now() + 5 * 60_000),
      },
    });

    return { client, turno, phone, holdId: hold.id };
  }

  it('la saca también de la lista de espera', async () => {
    const { client } = await clientaConHistoria();
    await db.waitlistEntry.create({
      data: { clientId: client.id, serviceId: fixture.service.id },
    });

    await eraseClientData(client.id);

    expect(await db.waitlistEntry.count({ where: { clientId: client.id } })).toBe(0);
  });

  it('no deja el dato personal en ninguno de los cinco lugares donde vive', async () => {
    const { client, turno, phone, holdId } = await clientaConHistoria();

    const result = await eraseClientData(client.id);
    expect(result).toEqual({ ok: true, appointments: 1 });

    // 1. La fila de la clienta.
    const despues = await db.client.findUniqueOrThrow({ where: { id: client.id } });
    expect(despues.firstName).toBe(ERASED_CLIENT_NAME);
    expect(despues.lastName).toBe('');
    expect(despues.email).toBeNull();
    // El consentimiento se retira: conservarlo sería guardar la prueba de un
    // permiso que la clienta acaba de revocar.
    expect(despues.consentAt).toBeNull();
    expect(despues.phone).not.toBe(phone);
    expect(despues.phone.startsWith(ERASED_PHONE_PREFIX)).toBe(true);
    expect(isErasedClient(despues.phone)).toBe(true);

    // 2. Las observaciones, que es el campo más sensible del sistema.
    const turnoDespues = await db.appointment.findUniqueOrThrow({ where: { id: turno.id } });
    expect(turnoDespues.notes).toBeNull();

    // 3. Los avisos, por `to` Y por el teléfono dentro del payload.
    const avisos = await db.notification.findMany({
      where: {
        OR: [{ to: phone }, { payload: { path: ['clientPhone'], equals: phone } }],
      },
    });
    expect(avisos).toHaveLength(0);

    // 4. Las retenciones en curso.
    expect(await db.appointmentHold.findUnique({ where: { id: holdId } })).toBeNull();

    // 5. Y una búsqueda por el teléfono viejo, que es como la encontraría
    //    alguien con el dato en la mano, no devuelve nada.
    expect(await db.client.findUnique({ where: { phone } })).toBeNull();
  });

  it('conserva el turno para los registros del salón', async () => {
    const { client, turno } = await clientaConHistoria();
    await eraseClientData(client.id);

    // Lo que la política reserva con "salvo lo que estemos obligados a
    // conservar": el salón sigue sabiendo que ese día a esa hora hubo un turno
    // de ese servicio con esa profesional. Sólo deja de saber de quién era.
    const despues = await db.appointment.findUniqueOrThrow({
      where: { id: turno.id },
      include: { service: true, professional: true },
    });
    expect(despues.status).toBe('confirmed');
    expect(despues.startsAt).toEqual(turno.startsAt);
    expect(despues.service.id).toBe(fixture.service.id);
    expect(despues.professional.id).toBe(fixture.professional.id);
    expect(despues.publicCode).toBe(turno.publicCode);
  });

  it('deja libre el teléfono para que la misma persona pueda volver a reservar', async () => {
    const { client, phone } = await clientaConHistoria();
    await eraseClientData(client.id);

    // Borrar los datos no es una lista negra: si vuelve, reserva de cero y
    // consiente de nuevo. El teléfono tiene que quedar disponible.
    const nueva = await db.client.create({
      data: { firstName: 'Valentina', lastName: 'Gutiérrez', phone, consentAt: new Date() },
    });
    creados.clientes.push(nueva.id);
    expect(nueva.id).not.toBe(client.id);
  });

  it('no borra dos veces ni toca a otra clienta', async () => {
    const primera = await clientaConHistoria();
    const segunda = await clientaConHistoria();

    await eraseClientData(primera.client.id);
    expect(await eraseClientData(primera.client.id)).toEqual({
      ok: false,
      reason: 'already_erased',
    });

    // La otra queda intacta: el borrado es de UNA persona, no del día.
    const otra = await db.client.findUniqueOrThrow({ where: { id: segunda.client.id } });
    expect(otra.firstName).toBe('Valentina');
    expect(otra.phone).toBe(segunda.phone);
    expect(otra.consentAt).not.toBeNull();
    const turnoOtra = await db.appointment.findUniqueOrThrow({ where: { id: segunda.turno.id } });
    expect(turnoOtra.notes).toBe('Soy alérgica a la parafina');
  });

  it('rechaza un id inválido o inexistente sin tocar nada', async () => {
    // Con espacios: los guiones SÍ son válidos en un cuid, así que
    // 'no-es-un-id' pasaría el formato y devolvería not_found.
    expect(await eraseClientData('no es un id')).toEqual({ ok: false, reason: 'invalid' });
    expect(await eraseClientData({ not: '' } as unknown as string)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(await eraseClientData('cmt0000000000000000000000')).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });
});
