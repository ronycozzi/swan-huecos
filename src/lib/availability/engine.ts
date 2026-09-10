import { db } from '@/lib/db';
import { isPlaceholder } from '@/lib/is-placeholder';
import type { Prisma, PrismaClient, Professional, Service } from '@/generated/prisma/client';
import {
  timeToMinutes,
  minutesToTime,
  startOfDay,
  endOfDay,
  rangesOverlap,
} from '@/lib/availability/time';
import { businessIsoDate, businessMinutes, businessWeekday } from '@/lib/business-time';

/**
 * `closed` exists because `busy` was being used for two very different
 * things. slot-visuals.tsx has always defined both — "Ocupado / El horario ya
 * fue reservado" and "No laborable / La profesional no trabaja" — but the
 * engine could only ever emit the first, so every hour inside the salon's
 * opening times that nobody actually works rendered as a red "Ocupado" chip,
 * read out by screen readers as "14:00 — Ocupado". Nobody had booked those
 * hours and nobody ever would. A salon open 09–20 with one professional
 * working 09–14 showed six false "Ocupado" chips every single day.
 */
export type ComputedSlot = { time: string; state: 'available' | 'busy' | 'closed' };
export type DbClient = PrismaClient | Prisma.TransactionClient;

const SLOT_STEP_MINUTES = 60;

/**
 * `AvailabilityException.date` is a `@db.Date`, and the Prisma pg adapter
 * derives the value it sends from the Date's **UTC** components. The admin
 * write path already accounts for that (`new Date(\`${raw}T00:00:00Z\`)` in
 * admin-schedule.ts), but reads here start from a LOCAL midnight, so the two
 * only agreed by accident of geography: at any UTC-positive offset, local
 * midnight falls on the previous UTC day and every exception would be looked
 * up against the wrong date — a holiday silently disappearing and the salon
 * taking bookings on a day it's closed. This re-derives UTC midnight from
 * the local calendar day so both sides key off the same string.
 */
function toUtcDateKey(day: Date): Date {
  return new Date(`${businessIsoDate(day)}T00:00:00Z`);
}

/**
 * Scope boundaries (honest, not hidden):
 * - One explicit business timezone (America/Argentina/Buenos_Aires).
 * - Group services (Pilates) are assumed not to overlap that professional's
 *   individual appointments; capacity is checked independently of the
 *   general overlap logic.
 * - "Cualquier profesional disponible" resolves per-slot to "is at least one
 *   eligible professional free", not to a specific one — the specific one is
 *   picked at booking time (see actions/booking.ts).
 */
export async function computeDaySlots(params: {
  date: Date;
  serviceId: string;
  professionalId: string | null;
  client?: DbClient;
  /**
   * Keep today's already-elapsed hours in the grid. Off for the public
   * flow (booking a slot that has passed makes no sense), on for admin
   * surfaces: `createAppointment` explicitly allows a staff member to log
   * a walk-in that already happened, but the manual form has no free time
   * input — it can only submit a slot the grid offered, so without this
   * the server's permission was unreachable from the UI.
   */
  includeElapsedToday?: boolean;
  /**
   * Minutes the chosen add-ons put on top of the service itself.
   *
   * The booking flow asks for add-ons BEFORE the date, so by the time the
   * grid is computed the real length of the appointment is already known.
   * Ignoring it offered slots that only fit the bare service: the client
   * added two extras, the salon booked 60 minutes for a turno that took 90,
   * and the next client's slot was already occupied when she arrived.
   */
  extraMinutes?: number;
}): Promise<ComputedSlot[]> {
  const {
    date,
    serviceId,
    professionalId,
    client = db,
    includeElapsedToday = false,
    extraMinutes = 0,
  } = params;
  const weekday = businessWeekday(date);
  const day = startOfDay(date);

  const service = await client.service.findUnique({ where: { id: serviceId, active: true } });
  if (!service) return [];

  const businessWindow = await getBusinessDayWindow(client, day, weekday);
  if (!businessWindow) return [];
  const { openStart, openEnd } = businessWindow;

  const eligibleProfessionals = await client.professional.findMany({
    where: {
      active: true,
      services: { some: { serviceId } },
      ...(professionalId ? { id: professionalId } : {}),
    },
  });

  if (eligibleProfessionals.length === 0) return [];

  const contexts = await Promise.all(
    eligibleProfessionals.map((professional) =>
      getProfessionalDayContext(client, professional, day, weekday),
    ),
  );

  // If nobody who offers this service actually works this weekday (no
  // ProfessionalAvailability row, or an exception closed their day), the day
  // has no schedule at all — return no slots rather than generating the full
  // business-hours grid and marking every one "busy". Business hours can say
  // the salon is open Saturday while no professional has Saturday hours, and
  // a grid of "Ocupado" chips tells the visitor someone else booked those
  // times, which is false.
  if (contexts.every((context) => context.workingWindows.length === 0)) return [];

  // Only "today" needs a time-of-day cutoff — every other date is either
  // fully future (no cutoff) or already excluded by `isPastDay` upstream in
  // the UI. Without this, an hour that already passed today still listed as
  // "available" (nothing upstream ever compared a slot's time-of-day
  // against the clock) — bookable in theory (booking.ts's own past-check
  // would reject it) but a confusing thing to ever show as open. Comparing
  // minutes-since-midnight in the business timezone, not the host runtime.
  const now = new Date();
  const isToday = day.getTime() === startOfDay(now).getTime();
  const nowMinutes = businessMinutes(now);

  const slots: ComputedSlot[] = [];

  for (
    let start = openStart;
    start + service.durationMinutes + extraMinutes <= openEnd;
    start += SLOT_STEP_MINUTES
  ) {
    if (!includeElapsedToday && isToday && start <= nowMinutes) continue;
    const end = start + service.durationMinutes + extraMinutes;

    // Three states, not two. "Nobody works then" and "somebody already took
    // it" look identical to the client if both render as Ocupado, and only
    // one of them is true.
    const anyoneWorking = contexts.some((context) =>
      context.workingWindows.some((w) => start >= w.start && end <= w.end),
    );
    if (!anyoneWorking) {
      slots.push({ time: minutesToTime(start), state: 'closed' });
      continue;
    }

    const anyoneFree = contexts.some((context) => isFreeForSlot(context, service, start, end));
    slots.push({ time: minutesToTime(start), state: anyoneFree ? 'available' : 'busy' });
  }

  return slots;
}

/**
 * When the SALON is open on a given date, in minutes since midnight, or null
 * if it is closed that day.
 *
 * Extracted so the booking path can apply it too. It used to live inline in
 * `computeDaySlots`, which meant the public grid respected business hours and
 * `isProfessionalFreeForSlot` — the check that actually authorises a booking,
 * inside the Serializable transaction — did not look at them at all. A client
 * with the widget already open when the owner marked a holiday could press
 * "Continuar", pass `createHold`, pass `createAppointment`, and land on
 * "Reserva confirmada" for a day the salon is shut. No forged request
 * needed: the window is however long the tab stays open.
 *
 * The exception is consulted BEFORE deciding the weekday is closed, so a
 * business-wide "apertura especial" can open a weekday that has no
 * BusinessHours row — reading them the other way round made that feature a
 * silent no-op.
 */
async function getBusinessDayWindow(
  client: DbClient,
  day: Date,
  weekday: number,
): Promise<{ openStart: number; openEnd: number } | null> {
  const [businessHours, businessException] = await Promise.all([
    client.businessHours.findUnique({ where: { weekday } }),
    client.availabilityException.findFirst({
      where: { professionalId: null, date: toUtcDateKey(day) },
    }),
  ]);

  if (businessException?.isClosed) return null;

  const opensAt = businessException?.startsAt ?? businessHours?.opensAt;
  const closesAt = businessException?.endsAt ?? businessHours?.closesAt;
  // Closed: no weekly hours for this weekday AND no exception supplying
  // hours for this specific date.
  if (!opensAt || !closesAt) return null;

  return { openStart: timeToMinutes(opensAt), openEnd: timeToMinutes(closesAt) };
}

type ProfessionalDayContext = {
  professional: Professional;
  workingWindows: Array<{ start: number; end: number }>;
  busyWindows: Array<{ start: number; end: number }>;
  /**
   * Windows occupied by GROUP appointments, each tagged with the
   * "serviceId:startMinutes" that produced it.
   *
   * Kept separate from busyWindows because a class must not block ITSELF —
   * capacity is what limits it. But that exclusion has to be exactly that
   * precise. Skipping the whole list let one professional be booked to teach
   * two DIFFERENT classes at the same hour, and let a class overlap an
   * earlier run of itself once buffers pushed the previous one past the next
   * start. The tag is what makes "ignore only my own window" expressible.
   */
  groupWindows: Array<{ start: number; end: number; key: string }>;
  /** Keyed "serviceId:startMinutes" — see the note where it is built. */
  groupCounts: Map<string, number>;
};

async function getProfessionalDayContext(
  client: DbClient,
  professional: Professional,
  day: Date,
  weekday: number,
): Promise<ProfessionalDayContext> {
  const [weeklyAvailability, exception, appointments, holds] = await Promise.all([
    client.professionalAvailability.findMany({
      where: { professionalId: professional.id, weekday },
    }),
    client.availabilityException.findFirst({
      where: { professionalId: professional.id, date: toUtcDateKey(day) },
    }),
    // Sin `include: { service: true }`: Prisma lo resuelve como un SELECT
    // APARTE, no como un join, así que cada uno de estos dos era un statement
    // más por profesional. Los buffers de los servicios del día se leen una
    // sola vez más abajo, y son un puñado.
    //
    // Y de paso cierra un agujero: con el include, `appointment.service` puede
    // venir null si el Service desapareció entre los dos statements (para
    // AppointmentHold la FK es `onDelete: Cascade`), y el código lo leía sin
    // guard. En el flujo público eso no es un slot ocupado: es un 500 que
    // deja a la clienta con "No pudimos consultar la disponibilidad" y el día
    // entero vacío. No es alcanzable desde el panel —no hay ninguna acción que
    // borre un servicio— pero el fail-closed no cuesta nada.
    client.appointment.findMany({
      where: {
        professionalId: professional.id,
        status: { in: ['pending', 'confirmed'] },
        startsAt: { gte: day, lte: endOfDay(day) },
      },
    }),
    // Active holds occupy the slot the same way a real appointment does —
    // this is what keeps two clients from both reaching checkout for the
    // same slot. Expired holds are excluded here rather than swept by a
    // background job (none exists in this deployment target); stale rows
    // are opportunistically deleted in createHold instead.
    client.appointmentHold.findMany({
      where: {
        professionalId: professional.id,
        expiresAt: { gt: new Date() },
        startsAt: { gte: day, lte: endOfDay(day) },
      },
    }),
  ]);

  /**
   * Los servicios que aparecen en el día, en UNA consulta.
   *
   * Sólo aportan buffers y modo. Con el `include` esto costaba dos statements
   * por profesional; acá es uno por día, y en un día real son dos o tres
   * servicios distintos.
   */
  const serviceIds = [
    ...new Set([...appointments.map((a) => a.serviceId), ...holds.map((h) => h.serviceId)]),
  ];
  const dayServices = serviceIds.length
    ? new Map(
        (
          await client.service.findMany({
            where: { id: { in: serviceIds } },
            select: {
              id: true,
              mode: true,
              bufferBeforeMinutes: true,
              bufferAfterMinutes: true,
            },
          })
        ).map((service) => [service.id, service]),
      )
    : new Map();

  /**
   * Fail-closed cuando el servicio ya no está: buffers en cero, sin cambiar de
   * rama. Para un turno la rama la decide `appointment.serviceMode`, que es una
   * copia congelada en la propia fila; para un hold la decide el modo VIVO del
   * servicio, y si no está lo tratamos como individual — bloquea de más, que es
   * el lado correcto para equivocarse. `AppointmentHold.serviceId` es
   * `onDelete: Cascade`, así que un hold sin servicio es una fila fantasma que
   * ya no debería existir.
   */
  const buffers = (serviceId: string) => ({
    before: dayServices.get(serviceId)?.bufferBeforeMinutes ?? 0,
    after: dayServices.get(serviceId)?.bufferAfterMinutes ?? 0,
  });

  let workingWindows: Array<{ start: number; end: number }>;
  if (exception) {
    workingWindows =
      !exception.isClosed && exception.startsAt && exception.endsAt
        ? [{ start: timeToMinutes(exception.startsAt), end: timeToMinutes(exception.endsAt) }]
        : [];
  } else {
    workingWindows = weeklyAvailability.map((a) => ({
      start: timeToMinutes(a.startsAt),
      end: timeToMinutes(a.endsAt),
    }));
  }

  const busyWindows: Array<{ start: number; end: number }> = [];
  const groupWindows: Array<{ start: number; end: number; key: string }> = [];
  // Keyed by serviceId AND start minute. Keyed by minute alone, one
  // professional teaching two different group services at the same hour had
  // their counts merged: 8 Pilates bookings made a Yoga class at 10:00 read
  // as already 8-deep against ITS own capacity.
  const groupCounts = new Map<string, number>();
  const groupKey = (serviceId: string, startMinutes: number) =>
    serviceId + ':' + String(startMinutes);

  for (const appointment of appointments) {
    const startMinutes = businessMinutes(appointment.startsAt);
    const endMinutes = businessMinutes(appointment.endsAt);
    // The FROZEN serviceMode on the row, not the service's live mode. Reading
    // it live meant that flipping a service individual -> group silently
    // deleted the blocking window of every appointment already booked under
    // it: the row fell into the group branch, pushed no window, and the
    // professional became bookable on top of a real confirmed turno. The
    // partial unique index can't catch that either — it is exact-equality on
    // startsAt, so it sees an identical start time but never an overlap.
    if (appointment.serviceMode === 'group') {
      const key = groupKey(appointment.serviceId, startMinutes);
      groupCounts.set(key, (groupCounts.get(key) ?? 0) + 1);
      groupWindows.push({
        start: startMinutes - buffers(appointment.serviceId).before,
        end: endMinutes + buffers(appointment.serviceId).after,
        key,
      });
      continue;
    }
    busyWindows.push({
      start: startMinutes - buffers(appointment.serviceId).before,
      end: endMinutes + buffers(appointment.serviceId).after,
    });
  }

  for (const hold of holds) {
    const startMinutes = businessMinutes(hold.startsAt);
    const endMinutes = businessMinutes(hold.endsAt);
    // Holds keep using the live mode: AppointmentHold has no frozen column,
    // and its 5-minute TTL makes a mid-hold flip a non-issue.
    if (dayServices.get(hold.serviceId)?.mode === 'group') {
      const key = groupKey(hold.serviceId, startMinutes);
      groupCounts.set(key, (groupCounts.get(key) ?? 0) + 1);
      groupWindows.push({
        start: startMinutes - buffers(hold.serviceId).before,
        end: endMinutes + buffers(hold.serviceId).after,
        key,
      });
      continue;
    }
    busyWindows.push({
      start: startMinutes - buffers(hold.serviceId).before,
      end: endMinutes + buffers(hold.serviceId).after,
    });
  }

  return { professional, workingWindows, busyWindows, groupWindows, groupCounts };
}

function isFreeForSlot(
  context: ProfessionalDayContext,
  service: Service,
  start: number,
  end: number,
): boolean {
  const fitsWorkingWindow = context.workingWindows.some((w) => start >= w.start && end <= w.end);
  if (!fitsWorkingWindow) return false;

  const candidateStart = start - service.bufferBeforeMinutes;
  const candidateEnd = end + service.bufferAfterMinutes;
  const overlaps = (windows: Array<{ start: number; end: number }>) =>
    windows.some((w) => rangesOverlap(candidateStart, candidateEnd, w.start, w.end));

  if (service.mode === 'group') {
    const selfKey = service.id + ':' + String(start);
    // A class is limited by capacity, not by its own window.
    const booked = context.groupCounts.get(selfKey) ?? 0;
    if (booked >= (service.capacity ?? 0)) return false;
    // It still has to clear everything else the professional is doing:
    // individual turnos, AND every other class window except this exact
    // one. Excluding the whole group list instead of just its own entry
    // meant one instructor could be booked to teach two different classes
    // simultaneously, and — once an admin set a buffer — a class could
    // overlap an earlier run of the SAME class that had not finished yet.
    // Neither is caught anywhere downstream: the partial unique index
    // deliberately excludes group rows, and createAppointment re-validates
    // with this very function.
    const others = context.groupWindows.filter((w) => w.key !== selfKey);
    return !overlaps([...context.busyWindows, ...others]);
  }

  // An individual turno must clear BOTH other individual appointments and
  // any class the professional is already running. Omitting groupWindows
  // meant an instructor teaching the 10:00 class could simultaneously be
  // booked for a 10:00 facial.
  return !overlaps([...context.busyWindows, ...context.groupWindows]);
}

/** Re-checks a specific professional's freedom for one slot — used inside the booking transaction. */
export async function isProfessionalFreeForSlot(
  client: DbClient,
  professionalId: string,
  service: Service,
  date: Date,
  time: string,
  options?: {
    /**
     * Skip the "does this professional offer this service" requirement.
     * Only for rescheduling an appointment ONTO ITS OWN professional: that
     * pairing already exists as a booked fact, so re-validating it means an
     * admin who later unlinked the service can no longer move the turno at
     * all — and the failure surfaces as "ese horario ya está ocupado",
     * which names the wrong cause and never resolves by picking another
     * time. New bookings still get the full check.
     */
    skipServiceEligibility?: boolean;
    /** See computeDaySlots — add-ons make the appointment longer. */
    extraMinutes?: number;
  },
): Promise<boolean> {
  // `active` is waived by the same flag, not just the service link. Waiving
  // only half of it meant that deactivating a professional left every turno
  // already assigned to her impossible to reschedule — the transaction
  // cancelled the old row, found nobody, rolled back, and surfaced "ese
  // horario ya está ocupado", which blames the time and never resolves by
  // picking another one. The reschedule dialog deliberately keeps her
  // selectable and labels her "(inactiva)", so the UI and the engine
  // disagreed. Only ever waived when moving a turno onto the professional
  // it ALREADY has; a new assignment still requires active + eligible.
  const professional = await client.professional.findFirst({
    where: {
      id: professionalId,
      ...(options?.skipServiceEligibility
        ? {}
        : { active: true, services: { some: { serviceId: service.id } } }),
    },
  });
  if (!professional) return false;

  const weekday = businessWeekday(date);
  const day = startOfDay(date);

  // The salon's own hours, applied HERE and not only in the public grid.
  // This is the check `createHold` and `createAppointment` rely on, and it
  // never consulted BusinessHours or the business-wide closure — so a
  // holiday declared while a client had the widget open did not stop the
  // booking, it just stopped the grid from showing it.
  const businessWindow = await getBusinessDayWindow(client, day, weekday);
  if (!businessWindow) return false;

  return isResolvedProfessionalFree(client, professional, service, {
    day,
    weekday,
    businessWindow,
    time,
    extraMinutes: options?.extraMinutes ?? 0,
  });
}

/**
 * El corazón de `isProfessionalFreeForSlot`, para quien YA tiene resueltos la
 * profesional y la ventana del negocio.
 *
 * Existe por `resolveAnyProfessional`, que recorre a las candidatas en serie
 * DENTRO de la transacción Serializable de la reserva. Llamando a la función
 * exportada, cada vuelta volvía a leer de la base a una profesional que el
 * `findMany` de arriba ya había traído entera, y recalculaba la ventana del
 * negocio del MISMO día. Medido: 9 statements por vuelta, o sea 37 en el peor
 * caso con cuatro candidatas, todos secuenciales sobre una única conexión.
 *
 * `day` y `weekday` se reciben ya derivados, no se derivan acá: hacerlo dos
 * veces invita a que la segunda use `date.getDay()` o una medianoche local, y
 * eso reabre el desfasaje de zona horaria que documenta el comentario de
 * `toUtcDateKey` — con el servidor en UTC y el negocio en Buenos Aires, la
 * excepción del día se buscaría contra la fecha equivocada y los feriados
 * desaparecerían.
 */
async function isResolvedProfessionalFree(
  client: DbClient,
  professional: Professional,
  service: Service,
  slot: {
    day: Date;
    weekday: number;
    businessWindow: { openStart: number; openEnd: number };
    time: string;
    extraMinutes: number;
  },
): Promise<boolean> {
  const start = timeToMinutes(slot.time);
  const end = start + service.durationMinutes + slot.extraMinutes;
  if (start < slot.businessWindow.openStart || end > slot.businessWindow.openEnd) return false;

  const context = await getProfessionalDayContext(client, professional, slot.day, slot.weekday);
  return isFreeForSlot(context, service, start, end);
}

/** Picks a concrete professional for "cualquier profesional disponible" at booking time. */
export async function resolveAnyProfessional(
  client: DbClient,
  serviceId: string,
  service: Service,
  date: Date,
  time: string,
  /** See computeDaySlots. */
  extraMinutes = 0,
): Promise<string | null> {
  const eligible = await client.professional.findMany({
    where: { active: true, services: { some: { serviceId } } },
    // Deterministic order. Without it Postgres returns whatever the plan
    // happens to produce, so "cualquier profesional disponible" resolved to
    // the same person every single time rather than spreading the work.
    orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
  });

  // Derivadas UNA vez para todas las candidatas: son las mismas dos llamadas
  // que hacía isProfessionalFreeForSlot por vuelta, y la ventana del negocio
  // (dos consultas) es la del mismo día para todas.
  const weekday = businessWeekday(date);
  const day = startOfDay(date);
  const businessWindow = await getBusinessDayWindow(client, day, weekday);
  if (!businessWindow) return null;

  for (const professional of eligible) {
    // An unnamed professional is not published anywhere on the public site
    // (queries/catalog.ts filters her out of both the roster and the
    // bookable services), so she must not be assignable either. She was:
    // this function only checked `active`, and with no ordering she won
    // every single "cualquier profesional disponible" booking — verified,
    // 6 of 6 slots. The client never saw it, but the turno landed in
    // /admin/reservas and in the salon's email under a name in square
    // brackets.
    if (isPlaceholder(professional.name)) continue;
    // El objeto que ya trajo el findMany de arriba, no una relectura por id.
    const free = await isResolvedProfessionalFree(client, professional, service, {
      day,
      weekday,
      businessWindow,
      time,
      extraMinutes,
    });
    if (free) return professional.id;
  }
  return null;
}
