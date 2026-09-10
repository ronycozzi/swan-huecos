import { db } from '@/lib/db';
import { isPlaceholder } from '@/lib/is-placeholder';
import { businessIsoDate } from '@/lib/business-time';
import type { Service, Professional, BookableProfessional } from '@/lib/data/types';

/**
 * Server-only reads backing the public landing + booking flow. Shapes match
 * lib/data/types.ts on purpose — that mock layer was the interim shape
 * contract while the DB didn't exist yet; components typed against it keep
 * working unchanged now that the data is real.
 */
export async function getActiveServices(): Promise<Service[]> {
  const rows = await db.service.findMany({
    where: { active: true },
    orderBy: { displayOrder: 'asc' },
    // Only ACTIVE professionals. Without the filter, professionalIds kept
    // ids of deactivated staff, and a service whose whole team was
    // deactivated produced a non-empty id list that matched nothing in the
    // (already active-filtered) professionals array — so service-card fell
    // through its `|| 'Cualquier profesional disponible'` and advertised
    // open availability for a service with no staff at all.
    include: {
      professionals: {
        where: { professional: { active: true } },
        select: { professionalId: true, professional: { select: { name: true } } },
      },
    },
  });

  return rows
    // A service with no active professional linked to it is not "fully
    // booked", it is UNBOOKABLE — engine.ts bails with `[]` for every date
    // forever (`if (eligibleProfessionals.length === 0) return []`), so the
    // visitor is told "probá con otra fecha", advice that can never work,
    // on every date they try. That is the worst possible failure shape: it
    // looks like demand, so nobody ever reports it. Publishing the card is
    // strictly worse than omitting it, and the owner is told exactly why in
    // /admin/servicios rather than left to wonder where it went.
    //
    // "Active professional" here means the same thing getProfessionals means
    // by it, placeholder name included: someone still called "[Nombre
    // profesional …]" is not published, so a service only she performs is
    // not bookable either. Counting her would leave the card on the landing
    // with nobody selectable behind it.
    .filter((row) => row.professionals.some((link) => !isPlaceholder(link.professional.name)))
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      shortDescription: row.shortDescription,
      fullDescription: row.fullDescription,
      benefits: row.benefits,
      durationMinutes: row.durationMinutes,
      mode: row.mode,
      capacity: row.capacity,
      // Swan's commercial flow shows an amount only inside the quote, after
      // the visitor has selected a service. The public catalog is sent to
      // every landing visitor in the RSC payload, so it must never serialize
      // a service amount just because a card happens not to render it.
      // `priceVisible` now means "show it in the quote", not on the cards.
      price: null,
      priceVisible: row.priceVisible,
      image: row.image,
      professionalIds: row.professionals
        .filter((link) => !isPlaceholder(link.professional.name))
        .map((link) => link.professionalId),
      active: row.active,
      featured: row.featured,
      displayOrder: row.displayOrder,
    }));
}

/** Weekdays (0=domingo … 6=sábado) with no BusinessHours row — genuinely closed, not a guess. */
export async function getClosedWeekdays(): Promise<number[]> {
  const rows = await db.businessHours.findMany({ select: { weekday: true } });
  const open = new Set(rows.map((r) => r.weekday));
  return [0, 1, 2, 3, 4, 5, 6].filter((weekday) => !open.has(weekday));
}

/**
 * Specific dates a business-wide exception opens with explicit hours, as
 * "YYYY-MM-DD". The public calendar disables entire weekdays from
 * `getClosedWeekdays()`, so without this a special opening on a normally
 * closed day stayed unclickable no matter what the engine computed for it —
 * the owner could configure a holiday Sunday and no client could reach it.
 */
export async function getExceptionalOpenDates(now = new Date()): Promise<string[]> {
  // `@db.Date` is compared as UTC midnight, but "today" belongs to the
  // salon's calendar. At 00:30 UTC it is still the previous day in Buenos
  // Aires; deriving the boundary from the host's UTC date hid that evening's
  // special opening during its final three hours on Vercel.
  const fromDate = new Date(`${businessIsoDate(now)}T00:00:00Z`);

  const openWithHours = {
    isClosed: false,
    startsAt: { not: null },
    endsAt: { not: null },
    date: { gte: fromDate },
  } as const;

  const [businessRows, professionalRows, weeklyWeekdays] = await Promise.all([
    db.availabilityException.findMany({
      where: { professionalId: null, ...openWithHours },
      select: { date: true },
    }),
    // Opening the SALON is only half of it: slots come from a professional's
    // working window, and nobody has weekly availability for a weekday the
    // business never opens. A business-only exception therefore produced a
    // day the calendar enabled and the engine answered with zero slots —
    // "No hay horarios disponibles para este día. Probá con otra fecha", on
    // a date the owner had deliberately opened. That is the same dead end
    // this whole feature was meant to remove, moved one click later.
    //
    // So a date only counts as open when somebody is actually there. The
    // owner still has to add the professional's own exception; until they
    // do, the day stays disabled instead of lying about being bookable, and
    // /admin/horarios says so (see exceptions-panel).
    db.availabilityException.findMany({
      where: {
        professional: { is: { active: true } },
        ...openWithHours,
      },
      select: { date: true },
    }),
    // Días de la semana en los que ALGUNA profesional activa trabaja según su
    // horario habitual.
    //
    // Esto faltaba, y hacía que el criterio de "hay alguien ese día" no
    // coincidiera con el del motor. El formulario de disponibilidad por
    // profesional muestra los siete días y no cruza contra el horario del
    // negocio, así que una profesional puede tener el domingo cargado aunque
    // el salón cierre los domingos. Con esa configuración, para un domingo
    // con apertura especial el motor SÍ genera turnos (cae al horario semanal
    // cuando no hay excepción propia) pero esta función no contaba el día
    // como cubierto: la dueña cargaba la apertura, la veía guardada, y el día
    // seguía gris en la web. Encima el panel le mostraba "ninguna profesional
    // tiene horario cargado", que en ese caso era falso.
    db.professionalAvailability.findMany({
      where: { professional: { is: { active: true } } },
      select: { weekday: true },
      distinct: ['weekday'],
    }),
  ]);

  // UTC getters, not local: `date` is a @db.Date read back as UTC midnight,
  // and local getters would shift it a day at any negative offset — which
  // is exactly Argentina's.
  const toKey = (value: Date) => {
    const month = String(value.getUTCMonth() + 1).padStart(2, '0');
    const day = String(value.getUTCDate()).padStart(2, '0');
    return `${value.getUTCFullYear()}-${month}-${day}`;
  };

  const staffedByException = new Set(professionalRows.map((row) => toKey(row.date)));
  const staffedWeekdays = new Set(weeklyWeekdays.map((row) => row.weekday));

  return [...new Set(businessRows.map((row) => toKey(row.date)))].filter((date) => {
    if (staffedByException.has(date)) return true;
    // El weekday se deriva del propio string ISO en UTC, sin pasar por la
    // zona del proceso: `new Date('2026-08-16T12:00:00Z').getUTCDay()`.
    return staffedWeekdays.has(new Date(`${date}T12:00:00Z`).getUTCDay());
  });
}

/**
 * Fechas que una excepción de negocio cierra por completo, de hoy en
 * adelante, como "YYYY-MM-DD" y con el motivo si lo cargaron.
 *
 * La contraparte de `getExceptionalOpenDates`, que no existía: había forma de
 * ABRIR un día excepcionalmente y ninguna de CERRARLO de cara a la clienta.
 * Un feriado cargado en el panel se seguía viendo clickeable igual que
 * cualquier otro día, y al tocarlo devolvía "No hay horarios disponibles para
 * este día. Probá con otra fecha" — el mismo mensaje que un día lleno. La
 * visitante probaba el 24 y el 26 pensando que había mucha demanda, sin
 * ninguna señal de que la estética estaba cerrada. Es el mismo callejón que
 * ya se había cerrado para el caso "abierto", en el sentido inverso.
 */
export async function getExceptionalClosedDates(
  now = new Date(),
): Promise<{ date: string; reason: string | null }[]> {
  const fromDate = new Date(`${businessIsoDate(now)}T00:00:00Z`);

  const rows = await db.availabilityException.findMany({
    where: { professionalId: null, isClosed: true, date: { gte: fromDate } },
    select: { date: true, reason: true },
    orderBy: { date: 'asc' },
  });

  // Getters UTC: `date` es una columna `@db.Date` que vuelve como medianoche
  // UTC, y los locales la corren un día en cualquier offset negativo — o sea,
  // en el nuestro.
  return rows.map((row) => {
    const month = String(row.date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(row.date.getUTCDate()).padStart(2, '0');
    return { date: `${row.date.getUTCFullYear()}-${month}-${day}`, reason: row.reason };
  });
}

export type OpenBusinessHours = { weekday: number; opensAt: string; closesAt: string };

/** Public business hours (open days only) — used for the LocalBusiness structured data. */
export async function getOpenBusinessHours(): Promise<OpenBusinessHours[]> {
  return db.businessHours.findMany({
    select: { weekday: true, opensAt: true, closesAt: true },
    orderBy: { weekday: 'asc' },
  });
}

/**
 * Las profesionales que se pueden ELEGIR al reservar, con lo mínimo para
 * elegirlas.
 *
 * Separada de `getProfessionals` a propósito, y con su propio `select`: todo
 * lo que un Server Component le pasa a un Client Component se serializa
 * entero dentro del HTML. Pasarle el array completo a la grilla de servicios
 * y al widget de reservas publicaba `bio`, `slug`, `image` y `displayOrder`
 * de TODAS las activas, incluidas las que la dueña marcó como ocultas —
 * medido: la bio y la ruta de la foto de una profesional oculta estaban en
 * "ver código fuente". Que el recorte lo haga la QUERY y no el render es lo
 * que hace que no vuelva: filtrar al renderizar esconde la fila y manda los
 * datos igual.
 *
 * "Ocultar del listado" no la saca de la agenda: sigue trabajando y sigue
 * siendo reservable. Lo que hace es sacarla de la sección donde se la
 * presenta, que es la que devuelve `getRosterProfessionals`.
 */
export async function getBookableProfessionals(): Promise<BookableProfessional[]> {
  const rows = await db.professional.findMany({
    where: { active: true },
    orderBy: { displayOrder: 'asc' },
    select: { id: true, name: true, specialty: true, active: true },
  });

  return rows
    .filter((row) => !isPlaceholder(row.name))
    .map((row) => ({ ...row, specialty: row.specialty ?? '' }));
}

/** Las que se publican en la sección Profesionales, con foto y bio. */
export async function getRosterProfessionals(): Promise<Professional[]> {
  return (await getProfessionals()).filter((row) => row.visibleOnLanding);
}

export async function getProfessionals(): Promise<Professional[]> {
  const rows = await db.professional.findMany({
    where: { active: true },
    orderBy: { displayOrder: 'asc' },
  });

  return rows
    // A professional whose name is still the seeded placeholder is not
    // published. The landing was listing a team member called
    // "[Nombre profesional depilación]" — brackets included — in position
    // four, right under three real names. The site's whole convention is to
    // render nothing rather than publish a half-filled field, and a person's
    // name is the last place to break it.
    .filter((row) => !isPlaceholder(row.name))
    .map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    specialty: row.specialty ?? '',
    bio: row.bio ?? '',
    // Was never selected, so the landing had no way to show a face. The
    // admin form validates the upload, stores the file and cleans up the
    // replaced one — the owner could upload a photo, see it saved, and it
    // would never appear anywhere on the public site.
    image: row.image,
    active: row.active,
    visibleOnLanding: row.visibleOnLanding,
    displayOrder: row.displayOrder,
  }));
}
