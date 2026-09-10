import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { db } from '@/lib/db';
import {
  getActiveServices,
  getBookableProfessionals,
  getExceptionalClosedDates,
  getExceptionalOpenDates,
  getRosterProfessionals,
} from './catalog';
import { businessAddDays, businessIsoDate, businessStartOfDay } from '@/lib/business-time';

/**
 * Integration tests against the real dev database — see
 * lib/test-support/fixtures.ts for why the data layer isn't mocked.
 */
describe('getActiveServices', () => {
  it('omits an active service that has no active professional', async () => {
    // This is the "Depilacion definitiva" shape found on the live site: a
    // service switched on in /admin but never linked to anyone. The engine
    // returns [] for it on every date forever, so the card was a permanent
    // dead end that read as "fully booked" — the failure mode nobody
    // reports.
    const suffix = randomUUID().slice(0, 8);
    const orphan = await db.service.create({
      data: {
        slug: `test-orphan-${suffix}`,
        name: `Test Orphan ${suffix}`,
        category: 'Test',
        shortDescription: 'Active with nobody able to perform it.',
        fullDescription: 'Active with nobody able to perform it.',
        benefits: [],
        durationMinutes: 60,
        active: true,
      },
    });

    try {
      const services = await getActiveServices();
      expect(services.some((s) => s.id === orphan.id)).toBe(false);
    } finally {
      await db.service.delete({ where: { id: orphan.id } });
    }
  });

  it('omits a service whose only professional was deactivated', async () => {
    const suffix = randomUUID().slice(0, 8);
    const professional = await db.professional.create({
      data: {
        slug: `test-inactive-${suffix}`,
        name: `Test Inactive ${suffix}`,
        active: false,
        visibleOnLanding: false,
      },
    });
    const service = await db.service.create({
      data: {
        slug: `test-staffed-${suffix}`,
        name: `Test Staffed ${suffix}`,
        category: 'Test',
        shortDescription: 'Linked only to a deactivated professional.',
        fullDescription: 'Linked only to a deactivated professional.',
        benefits: [],
        durationMinutes: 60,
        active: true,
      },
    });
    await db.professionalService.create({
      data: { professionalId: professional.id, serviceId: service.id },
    });

    try {
      const services = await getActiveServices();
      expect(services.some((s) => s.id === service.id)).toBe(false);
    } finally {
      await db.professionalService.deleteMany({ where: { serviceId: service.id } });
      await db.service.delete({ where: { id: service.id } });
      await db.professional.delete({ where: { id: professional.id } });
    }
  });

  it('does not open a date the salon has nobody working', async () => {
    // Opening the SALON is only half of an "apertura especial": slots come
    // from a professional's working window, and nobody has weekly
    // availability for a weekday the business never opens. A business-only
    // exception therefore enabled the day in the calendar and the engine
    // answered with zero slots — "No hay horarios disponibles para este día.
    // Probá con otra fecha", on a date the owner had deliberately opened.
    // The same dead end the feature existed to remove, one click later.
    //
    // La fecha se elige en un día de la semana que NADIE trabaja
    // habitualmente. Antes era "hoy + 90" a secas, y funcionaba de casualidad
    // porque el criterio de staffing sólo miraba excepciones: ahora también
    // cuenta el horario semanal (que es lo que mira el motor), así que un
    // martes cualquiera SÍ está cubierto y el test estaría afirmando lo
    // contrario de lo que hace el sistema.
    let target = businessAddDays(businessStartOfDay(new Date()), 90);
    const staffedWeekdays = new Set(
      (
        await db.professionalAvailability.findMany({
          where: { professional: { is: { active: true } } },
          select: { weekday: true },
          distinct: ['weekday'],
        })
      ).map((row) => row.weekday),
    );

    // The integration suite shares the local database with the admin demo.
    // A real exceptional opening can already exist on this future date, which
    // would make this assertion depend on unrelated persisted data. Pick a
    // weekday nobody works *and* a date that has no active professional
    // exception, matching the exact two staffing paths in
    // `getExceptionalOpenDates`.
    const staffedExceptionDates = new Set(
      (
        await db.availabilityException.findMany({
          where: {
            professional: { is: { active: true } },
            isClosed: false,
            startsAt: { not: null },
            endsAt: { not: null },
          },
          select: { date: true },
        })
      ).map((row) => row.date.toISOString().slice(0, 10)),
    );
    while (
      staffedWeekdays.has(new Date(`${businessIsoDate(target)}T12:00:00Z`).getUTCDay()) ||
      staffedExceptionDates.has(businessIsoDate(target))
    ) {
      target = businessAddDays(target, 1);
    }
    const key = businessIsoDate(target);
    const utcMidnight = new Date(`${key}T00:00:00Z`);

    const businessOnly = await db.availabilityException.create({
      data: {
        professionalId: null,
        date: utcMidnight,
        isClosed: false,
        startsAt: '10:00',
        endsAt: '14:00',
        reason: 'Test apertura especial',
      },
    });

    const suffix = randomUUID().slice(0, 8);
    const professional = await db.professional.create({
      data: { slug: `test-open-${suffix}`, name: 'Test Open', active: true, visibleOnLanding: false },
    });

    try {
      expect(await getExceptionalOpenDates()).not.toContain(key);

      const staffed = await db.availabilityException.create({
        data: {
          professionalId: professional.id,
          date: utcMidnight,
          isClosed: false,
          startsAt: '10:00',
          endsAt: '14:00',
          reason: 'Test apertura especial',
        },
      });
      try {
        expect(await getExceptionalOpenDates()).toContain(key);
      } finally {
        await db.availabilityException.delete({ where: { id: staffed.id } });
      }
    } finally {
      await db.availabilityException.delete({ where: { id: businessOnly.id } });
      await db.professional.delete({ where: { id: professional.id } });
    }
  });

  it('keeps the Argentine business date visible near the UTC day boundary', async () => {
    const date = new Date('2040-01-01T00:00:00.000Z');
    const key = '2040-01-01';
    const suffix = randomUUID().slice(0, 8);
    const professional = await db.professional.create({
      data: {
        slug: `test-boundary-${suffix}`,
        name: `Test Boundary ${suffix}`,
        active: true,
        visibleOnLanding: false,
      },
    });
    const business = await db.availabilityException.create({
      data: {
        date,
        isClosed: false,
        startsAt: '21:00',
        endsAt: '23:00',
        reason: 'UTC boundary test',
      },
    });
    const staffed = await db.availabilityException.create({
      data: {
        professionalId: professional.id,
        date,
        isClosed: false,
        startsAt: '21:00',
        endsAt: '23:00',
        reason: 'UTC boundary test',
      },
    });

    try {
      // 02 Jan in UTC, but still 01 Jan at the salon in Buenos Aires.
      expect(await getExceptionalOpenDates(new Date('2040-01-02T01:30:00.000Z'))).toContain(key);
    } finally {
      await db.availabilityException.deleteMany({ where: { id: { in: [business.id, staffed.id] } } });
      await db.professional.delete({ where: { id: professional.id } });
    }
  });

  it('never serializes a service price into the public catalogue', async () => {
    // Prices are shown only by the estimate action after the visitor chooses
    // a service. The landing payload must stay amount-free even when quotes
    // are enabled.
    const suffix = randomUUID().slice(0, 8);
    const professional = await db.professional.create({
      data: {
        slug: `test-priced-pro-${suffix}`,
        name: `Test Priced Pro ${suffix}`,
        active: true,
        visibleOnLanding: false,
      },
    });
    const service = await db.service.create({
      data: {
        slug: `test-priced-${suffix}`,
        name: `Test Priced ${suffix}`,
        category: 'Test',
        shortDescription: 'Has a stored but unpublished price.',
        fullDescription: 'Has a stored but unpublished price.',
        benefits: [],
        durationMinutes: 60,
        active: true,
        price: 15000,
        priceVisible: true,
      },
    });
    await db.professionalService.create({
      data: { professionalId: professional.id, serviceId: service.id },
    });

    try {
      const services = await getActiveServices();
      const found = services.find((s) => s.id === service.id);
      expect(found).toBeDefined();
      expect(found?.price).toBeNull();
      expect(JSON.stringify(found)).not.toContain('15000');
    } finally {
      await db.professionalService.deleteMany({ where: { serviceId: service.id } });
      await db.service.delete({ where: { id: service.id } });
      await db.professional.delete({ where: { id: professional.id } });
    }
  });
});

/**
 * Había forma de ABRIR un día excepcionalmente y ninguna de CERRARLO de cara
 * a la clienta: un feriado cargado en el panel se veía clickeable igual que
 * cualquier otro día y devolvía "No hay horarios disponibles para este día.
 * Probá con otra fecha" — el mismo mensaje que un día lleno.
 */
describe('getExceptionalClosedDates', () => {
  function isoEnDias(dias: number): string {
    return businessIsoDate(businessAddDays(businessStartOfDay(new Date()), dias));
  }

  it('devuelve un feriado futuro con su motivo', async () => {
    const iso = isoEnDias(45);
    const fila = await db.availabilityException.create({
      data: {
        professionalId: null,
        date: new Date(`${iso}T00:00:00Z`),
        isClosed: true,
        reason: 'Feriado de prueba',
      },
    });

    try {
      const cerradas = await getExceptionalClosedDates();
      expect(cerradas).toContainEqual({ date: iso, reason: 'Feriado de prueba' });
    } finally {
      await db.availabilityException.delete({ where: { id: fila.id } });
    }
  });

  it('ignora los cierres que ya pasaron', async () => {
    const iso = isoEnDias(-10);
    const fila = await db.availabilityException.create({
      data: {
        professionalId: null,
        date: new Date(`${iso}T00:00:00Z`),
        isClosed: true,
        reason: 'Feriado viejo',
      },
    });

    try {
      expect((await getExceptionalClosedDates()).map((row) => row.date)).not.toContain(iso);
    } finally {
      await db.availabilityException.delete({ where: { id: fila.id } });
    }
  });

  it('no confunde un horario especial con un cierre', async () => {
    const iso = isoEnDias(46);
    const fila = await db.availabilityException.create({
      data: {
        professionalId: null,
        date: new Date(`${iso}T00:00:00Z`),
        isClosed: false,
        startsAt: '10:00',
        endsAt: '14:00',
        reason: 'Apertura especial de prueba',
      },
    });

    try {
      expect((await getExceptionalClosedDates()).map((row) => row.date)).not.toContain(iso);
    } finally {
      await db.availabilityException.delete({ where: { id: fila.id } });
    }
  });

  it('no toma como cierre del negocio la excepción de una sola profesional', async () => {
    const iso = isoEnDias(47);
    const suffix = randomUUID().slice(0, 8);
    const profesional = await db.professional.create({
      data: {
        slug: `test-cerrado-${suffix}`,
        name: 'Test Cerrado',
        active: true,
        visibleOnLanding: false,
      },
    });
    const fila = await db.availabilityException.create({
      data: {
        professionalId: profesional.id,
        date: new Date(`${iso}T00:00:00Z`),
        isClosed: true,
        reason: 'Vacaciones de una',
      },
    });

    try {
      // Que una profesional no esté no cierra el salón: las demás atienden.
      expect((await getExceptionalClosedDates()).map((row) => row.date)).not.toContain(iso);
    } finally {
      await db.availabilityException.delete({ where: { id: fila.id } });
      await db.professional.delete({ where: { id: profesional.id } });
    }
  });
});

/**
 * El criterio de "hay alguien ese día" tiene que ser el mismo que usa el
 * motor. El motor, cuando la profesional no tiene excepción propia, cae a su
 * horario semanal; esta función sólo miraba excepciones. Con una profesional
 * que ya tenía el domingo cargado, la dueña abría el domingo, lo veía
 * guardado, y el día seguía gris en la web.
 */
describe('getExceptionalOpenDates y el horario semanal', () => {
  it('cuenta como cubierto un día que alguna profesional ya trabaja habitualmente', async () => {
    // Un domingo futuro: el negocio no abre domingos en el seed, así que
    // nadie tiene excepción para esa fecha.
    let fecha = businessAddDays(businessStartOfDay(new Date()), 50);
    while (new Date(`${businessIsoDate(fecha)}T12:00:00Z`).getUTCDay() !== 0) {
      fecha = businessAddDays(fecha, 1);
    }
    const iso = businessIsoDate(fecha);
    const utcMidnight = new Date(`${iso}T00:00:00Z`);
    const suffix = randomUUID().slice(0, 8);

    const profesional = await db.professional.create({
      data: {
        slug: `test-domingo-${suffix}`,
        name: 'Test Domingo',
        active: true,
        visibleOnLanding: false,
      },
    });
    // Su horario habitual incluye el domingo, aunque el negocio cierre.
    const disponibilidad = await db.professionalAvailability.create({
      data: { professionalId: profesional.id, weekday: 0, startsAt: '10:00', endsAt: '14:00' },
    });
    const apertura = await db.availabilityException.create({
      data: {
        professionalId: null,
        date: utcMidnight,
        isClosed: false,
        startsAt: '10:00',
        endsAt: '14:00',
        reason: 'Test apertura de domingo',
      },
    });

    try {
      expect(await getExceptionalOpenDates()).toContain(iso);
    } finally {
      await db.availabilityException.delete({ where: { id: apertura.id } });
      await db.professionalAvailability.delete({ where: { id: disponibilidad.id } });
      await db.professional.delete({ where: { id: profesional.id } });
    }
  });
});

/**
 * Todo lo que un Server Component le pasa como prop a un Client Component
 * viaja serializado dentro del HTML y se lee en "ver código fuente", aunque
 * no se renderice. Medido antes del arreglo: la bio y la ruta de la foto de
 * una profesional marcada como oculta estaban en el HTML de la landing.
 */
describe('qué datos de las profesionales salen a la web pública', () => {
  const marcador = 'BIO-QUE-NO-DEBE-SALIR';

  async function crearOculta() {
    const suffix = randomUUID().slice(0, 8);
    return db.professional.create({
      data: {
        slug: `test-oculta-${suffix}`,
        name: `Test Oculta ${suffix}`,
        specialty: 'Especialidad de prueba',
        bio: marcador,
        image: '/images/profesionales/no-debe-salir.jpg',
        active: true,
        visibleOnLanding: false,
      },
    });
  }

  it('no publica la bio ni la foto de una profesional oculta', async () => {
    const oculta = await crearOculta();
    try {
      const bookable = await getBookableProfessionals();
      const fila = bookable.find((row) => row.id === oculta.id);

      // Sigue siendo elegible: ocultarla del listado no la saca de la agenda.
      expect(fila).toBeDefined();
      // Pero de ella sólo sale lo necesario para elegirla.
      expect(Object.keys(fila!).sort()).toEqual(['active', 'id', 'name', 'specialty']);
      expect(JSON.stringify(bookable)).not.toContain(marcador);
      expect(JSON.stringify(bookable)).not.toContain('no-debe-salir.jpg');
    } finally {
      await db.professional.delete({ where: { id: oculta.id } });
    }
  });

  it('la deja fuera del listado que sí publica foto y bio', async () => {
    const oculta = await crearOculta();
    try {
      const roster = await getRosterProfessionals();
      expect(roster.map((row) => row.id)).not.toContain(oculta.id);
      expect(JSON.stringify(roster)).not.toContain(marcador);
    } finally {
      await db.professional.delete({ where: { id: oculta.id } });
    }
  });

  it('tampoco publica a una profesional cuyo nombre sigue siendo el placeholder', async () => {
    const suffix = randomUUID().slice(0, 8);
    const placeholder = await db.professional.create({
      data: {
        slug: `test-placeholder-${suffix}`,
        name: '[Nombre profesional de prueba]',
        active: true,
        visibleOnLanding: true,
      },
    });
    try {
      expect((await getBookableProfessionals()).map((row) => row.id)).not.toContain(placeholder.id);
      expect((await getRosterProfessionals()).map((row) => row.id)).not.toContain(placeholder.id);
    } finally {
      await db.professional.delete({ where: { id: placeholder.id } });
    }
  });
});
