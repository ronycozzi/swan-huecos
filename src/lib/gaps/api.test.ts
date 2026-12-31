import { randomInt } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { POST as assignRoute } from '@/app/api/admin/huecos/[id]/asignar/route';
import { GET as gapsRoute } from '@/app/api/admin/huecos/route';
import { DELETE as removeRoute } from '@/app/api/admin/espera/[id]/route';
import { GET as waitlistRoute, POST as addRoute } from '@/app/api/admin/espera/route';
import { timeToMinutes } from '@/lib/availability/time';
import {
  businessAddDays,
  businessDateAtMinutes,
  businessDateFromIsoDate,
} from '@/lib/business-time';
import { db } from '@/lib/db';
import {
  apiErrorSchema,
  createdSchema,
  fieldErrors,
  gapListSchema,
  newWaitlistEntrySchema,
  waitlistSchema,
} from '@/lib/gaps/schema';
import {
  createFixture,
  deleteNotificationsFor,
  teardownFixture,
} from '@/lib/test-support/fixtures';

const session = vi.hoisted(() => ({ active: true }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/audit', () => ({ logAudit: async () => {} }));
vi.mock('@/lib/auth/require-admin', () => {
  class UnauthorizedAdminError extends Error {}
  return {
    UnauthorizedAdminError,
    isAdminSession: async () => session.active,
    requireAdmin: async () => {
      if (!session.active) throw new UnauthorizedAdminError();
      return { id: 'test-admin', role: 'admin' };
    },
  };
});

const BASE = 'http://localhost:3100';
const withId = (id: string) => ({ params: Promise.resolve({ id }) });

function send(path: string, body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'localhost:3100', ...headers },
    body: JSON.stringify(body),
  });
}

/** Contra la base real de desarrollo, como el resto de la suite: ver fixtures.ts. */
describe('API de huecos y espera', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  let startsAt: Date;
  const phones: string[] = [];

  beforeAll(async () => {
    fixture = await createFixture();
    // El fixture cae a más de 40 días y Huecos mira 30: se acerca de a semanas, que
    // conserva el día en que esa profesional atiende.
    let day = businessDateFromIsoDate(fixture.isoDate);
    while (day.getTime() > Date.now() + 27 * 86_400_000) day = businessAddDays(day, -7);
    startsAt = businessDateAtMinutes(day, timeToMinutes(fixture.time));
  });

  afterEach(async () => {
    session.active = true;
    const clients = await db.client.findMany({ where: { phone: { in: phones } } });
    const ids = clients.map((client) => client.id);
    await db.waitlistEntry.deleteMany({ where: { clientId: { in: ids } } });
    await db.appointment.deleteMany({ where: { clientId: { in: ids } } });
    await db.client.deleteMany({ where: { id: { in: ids } } });
    for (const phone of phones.splice(0)) await deleteNotificationsFor(phone);
  });

  afterAll(() => teardownFixture(fixture));

  function newPhone(): string {
    const phone = `+549351${randomInt(1_000_000, 9_999_999)}`;
    phones.push(phone);
    return phone;
  }

  async function createCancelled(minutes = 60) {
    const client = await db.client.create({
      data: { firstName: 'Cancela', lastName: 'Prueba', phone: newPhone() },
    });
    return db.appointment.create({
      data: {
        publicCode: `T${randomInt(10_000_000, 99_999_999)}`,
        clientId: client.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + minutes * 60_000),
        status: 'cancelled_by_client',
        cancelledAt: new Date(),
      },
    });
  }

  async function addPerson(firstName: string): Promise<string> {
    const response = await addRoute(
      send('/api/admin/espera', {
        firstName,
        lastName: 'Prueba',
        phone: newPhone(),
        serviceId: fixture.service.id,
        window: 'any',
      }),
    );
    expect(response.status).toBe(200);
    return createdSchema.parse(await response.json()).id;
  }

  async function gapsOfFixture() {
    const response = await gapsRoute(
      new Request(`${BASE}/api/admin/huecos?servicio=${fixture.service.id}`),
    );
    return gapListSchema.parse(await response.json());
  }

  const assign = (gapId: string, entryId: string) =>
    assignRoute(send(`/api/admin/huecos/${gapId}/asignar`, { entryId }), withId(gapId));

  it('rechaza datos inválidos con el mismo mensaje que muestra el formulario', async () => {
    const invalid = {
      firstName: ' ',
      lastName: 'Ruiz',
      phone: '123',
      serviceId: '',
      window: 'any',
    };
    const inForm = newWaitlistEntrySchema.safeParse(invalid);
    if (inForm.success) throw new Error('El formulario lo tendría que haber rechazado.');

    const response = await addRoute(send('/api/admin/espera', invalid));
    const body = apiErrorSchema.parse(await response.json());

    expect(response.status).toBe(400);
    expect(body.fields).toEqual(fieldErrors(inForm.error));
    expect(Object.keys(body.fields ?? {}).sort()).toEqual(['firstName', 'phone', 'serviceId']);
  });

  it('sin sesión no responde datos', async () => {
    session.active = false;
    const response = await gapsRoute(new Request(`${BASE}/api/admin/huecos`));
    expect(response.status).toBe(401);
  });

  it('rechaza un cambio mandado desde otro sitio', async () => {
    const response = await addRoute(
      send('/api/admin/espera', {}, { origin: 'https://otro-sitio.example' }),
    );
    expect(response.status).toBe(403);
  });

  it('un turno cancelado aparece como hueco, con quién puede venir', async () => {
    const cancelled = await createCancelled();
    const entryId = await addPerson('Ana');

    const { gaps } = await gapsOfFixture();
    expect(gaps.map((gap) => gap.id)).toEqual([cancelled.id]);
    expect(gaps[0].candidates.map((entry) => entry.id)).toEqual([entryId]);
  });

  it('ofrece a quien tiene otro turno después de que termina su servicio', async () => {
    const cancelled = await createCancelled(120);
    const entryId = await addPerson('Ana');
    const { clientId } = await db.waitlistEntry.findUniqueOrThrow({ where: { id: entryId } });
    const slug = `test-otra-${randomInt(10_000_000, 99_999_999)}`;
    const other = await db.professional.create({
      data: { slug, name: slug, active: true, visibleOnLanding: false },
    });
    // El hueco dura dos horas y el servicio de Ana, una. Su otro turno ocupa la segunda.
    const later = await db.appointment.create({
      data: {
        publicCode: `T${randomInt(10_000_000, 99_999_999)}`,
        clientId,
        serviceId: fixture.service.id,
        professionalId: other.id,
        startsAt: new Date(startsAt.getTime() + 60 * 60_000),
        endsAt: new Date(startsAt.getTime() + 120 * 60_000),
        status: 'confirmed',
      },
    });
    try {
      const { gaps } = await gapsOfFixture();
      expect(gaps[0].candidates.map((entry) => entry.id)).toEqual([entryId]);
      expect((await assign(cancelled.id, entryId)).status).toBe(200);
    } finally {
      await db.appointment.delete({ where: { id: later.id } });
      await db.professional.delete({ where: { id: other.id } });
    }
  });

  it('dar el turno crea el nuevo, cierra el hueco y la saca de la espera', async () => {
    const cancelled = await createCancelled();
    const entryId = await addPerson('Ana');

    expect((await assign(cancelled.id, entryId)).status).toBe(200);

    const recovered = await db.appointment.findUniqueOrThrow({
      where: { recoveredFromId: cancelled.id },
      include: { client: true },
    });
    expect(recovered.status).toBe('confirmed');
    expect(recovered.startsAt).toEqual(startsAt);
    expect(recovered.client.firstName).toBe('Ana');
    const entry = await db.waitlistEntry.findUniqueOrThrow({ where: { id: entryId } });
    expect(entry.status).toBe('assigned');
    expect((await gapsOfFixture()).gaps).toEqual([]);
  });

  it('dos pedidos a la vez por el mismo hueco: gana uno solo', async () => {
    const cancelled = await createCancelled();
    const people = [await addPerson('Ana'), await addPerson('Lucía')];

    const responses = await Promise.all(people.map((id) => assign(cancelled.id, id)));

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await db.appointment.count({ where: { recoveredFromId: cancelled.id } })).toBe(1);
    expect(await db.waitlistEntry.count({ where: { id: { in: people }, status: 'waiting' } })).toBe(
      1,
    );
  });

  it('si alguien reservó ese horario mientras tanto, deja de ser un hueco', async () => {
    const cancelled = await createCancelled();
    const entryId = await addPerson('Ana');
    const other = await db.client.create({
      data: { firstName: 'Otra', lastName: 'Prueba', phone: newPhone() },
    });
    await db.appointment.create({
      data: {
        publicCode: `T${randomInt(10_000_000, 99_999_999)}`,
        clientId: other.id,
        serviceId: fixture.service.id,
        professionalId: fixture.professional.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 60 * 60_000),
        status: 'confirmed',
      },
    });

    expect((await gapsOfFixture()).gaps).toEqual([]);
    const response = await assign(cancelled.id, entryId);
    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(await response.json()).error).toBe(
      'Ese horario se acaba de ocupar.',
    );
    const entry = await db.waitlistEntry.findUniqueOrThrow({ where: { id: entryId } });
    expect(entry.status).toBe('waiting');
  });

  it('la misma persona no espera dos veces lo mismo', async () => {
    const person = {
      firstName: 'Ana',
      lastName: 'Prueba',
      phone: newPhone(),
      serviceId: fixture.service.id,
      window: 'any',
    };
    expect((await addRoute(send('/api/admin/espera', person))).status).toBe(200);
    expect((await addRoute(send('/api/admin/espera', person))).status).toBe(409);
  });

  it('busca por nombre y apellido juntos, y quitar la saca de la lista', async () => {
    const entryId = await addPerson('Zunilda');
    const search = async () => {
      const response = await waitlistRoute(
        new Request(`${BASE}/api/admin/espera?buscar=zunil%20prueba`),
      );
      return waitlistSchema.parse(await response.json()).entries.map((entry) => entry.id);
    };
    expect(await search()).toEqual([entryId]);

    await removeRoute(
      new Request(`${BASE}/api/admin/espera/${entryId}`, { method: 'DELETE' }),
      withId(entryId),
    );
    expect(await search()).toEqual([]);
  });

  it('la falla simulada no guarda nada', async () => {
    const cancelled = await createCancelled();
    const entryId = await addPerson('Ana');
    const response = await assignRoute(
      send(`/api/admin/huecos/${cancelled.id}/asignar`, { entryId }, { 'x-simular-fallo': '1' }),
      withId(cancelled.id),
    );
    expect(response.status).toBe(500);
    expect(await db.appointment.count({ where: { recoveredFromId: cancelled.id } })).toBe(0);
  });
});
