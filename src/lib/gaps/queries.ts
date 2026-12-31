import 'server-only';

import type { Prisma } from '@/generated/prisma/client';
import { isProfessionalFreeForSlot, type DbClient } from '@/lib/availability/engine';
import { minutesToTime, timeToMinutes } from '@/lib/availability/time';
import { ACTIVE_APPOINTMENT_STATUSES } from '@/lib/appointment-status';
import {
  businessAddDays,
  businessDateFromIsoDate,
  businessDateFromParts,
  businessDateParts,
  businessEndOfDay,
  businessIsoDate,
  businessMinutes,
  businessStartOfDay,
} from '@/lib/business-time';
import { db } from '@/lib/db';
import { fitsGap } from '@/lib/gaps/match';
import type { GapFilters, GapList, WaitlistEntryView, WaitlistFilters } from '@/lib/gaps/schema';

const GAPS_PER_PAGE = 6;
const ENTRIES_PER_PAGE = 8;
/** Hasta dónde se mira. Más lejos, un turno cancelado se vuelve a vender solo. */
const HORIZON_DAYS = 30;

const gapInclude = {
  service: true,
  professional: { include: { services: { select: { serviceId: true } } } },
} satisfies Prisma.AppointmentInclude;

export type CancelledAppointment = Prisma.AppointmentGetPayload<{ include: typeof gapInclude }>;

/** Lo que hace que un turno cancelado sea, además, un lugar para ofrecer. */
export function openGapWhere(now: Date): Prisma.AppointmentWhereInput {
  return {
    status: { in: ['cancelled_by_client', 'cancelled_by_staff'] },
    startsAt: { gt: now, lte: businessEndOfDay(businessAddDays(now, HORIZON_DAYS)) },
    // Una clase tiene varios cupos: que se baje una persona no deja un hueco.
    serviceMode: 'individual',
    recoveredBy: null,
    professional: { active: true },
  };
}

export function findCancelled(client: DbClient, where: Prisma.AppointmentWhereInput) {
  return client.appointment.findMany({
    where,
    include: gapInclude,
    orderBy: [{ startsAt: 'asc' }, { cancelledAt: 'desc' }],
  });
}

/**
 * Si ese lugar sigue libre, según el mismo motor que autoriza las reservas.
 *
 * Que un turno se haya cancelado no alcanza: alguien pudo reservar ese horario
 * desde la web un minuto después, o el salón pudo cerrar ese día.
 */
export function isStillFree(client: DbClient, cancelled: CancelledAppointment): Promise<boolean> {
  const minutes = (cancelled.endsAt.getTime() - cancelled.startsAt.getTime()) / 60_000;
  return isProfessionalFreeForSlot(
    client,
    cancelled.professionalId,
    { ...cancelled.service, durationMinutes: minutes },
    businessStartOfDay(cancelled.startsAt),
    minutesToTime(businessMinutes(cancelled.startsAt)),
    { skipServiceEligibility: true },
  );
}

const entryInclude = { client: true, service: true } satisfies Prisma.WaitlistEntryInclude;
type EntryRow = Prisma.WaitlistEntryGetPayload<{ include: typeof entryInclude }>;

const waitingWhere = {
  status: 'waiting',
  service: { active: true, mode: 'individual' },
} satisfies Prisma.WaitlistEntryWhereInput;

function toEntryView(row: EntryRow): WaitlistEntryView {
  return {
    id: row.id,
    firstName: row.client.firstName,
    lastName: row.client.lastName,
    phone: row.client.phone,
    serviceName: row.service.name,
    durationMinutes: row.service.durationMinutes,
    window: row.window,
    waitingSince: row.createdAt.toISOString(),
  };
}

function toMinuteRange(range: { startsAt: Date; endsAt: Date }) {
  const start = businessMinutes(range.startsAt);
  return { start, end: start + (range.endsAt.getTime() - range.startsAt.getTime()) / 60_000 };
}

async function findOpenGaps(now: Date): Promise<CancelledAppointment[]> {
  const cancelled = await findCancelled(db, openGapWhere(now));

  // Un mismo horario puede haberse cancelado más de una vez. Es un solo lugar:
  // queda la cancelación más reciente, que es la primera por el orden de arriba.
  const bySlot = new Map<string, CancelledAppointment>();
  for (const row of cancelled) {
    const key = `${row.professionalId}:${row.startsAt.getTime()}`;
    if (!bySlot.has(key)) bySlot.set(key, row);
  }

  const slots = [...bySlot.values()];
  const free = await Promise.all(slots.map((slot) => isStillFree(db, slot)));
  return slots.filter((_, index) => free[index]);
}

export async function countOpenGaps(now = new Date()): Promise<number> {
  return (await findOpenGaps(now)).length;
}

export async function listGaps(filters: GapFilters, now = new Date()): Promise<GapList> {
  const { year, month } = businessDateParts(now);
  const [open, waiting, hours, recoveredThisMonth] = await Promise.all([
    findOpenGaps(now),
    db.waitlistEntry.findMany({
      where: waitingWhere,
      include: entryInclude,
      orderBy: { createdAt: 'asc' },
    }),
    db.businessHours.findMany(),
    db.appointment.count({
      where: {
        recoveredFromId: { not: null },
        status: { in: ['pending', 'confirmed', 'completed'] },
        createdAt: { gte: businessDateFromParts(year, month, 1) },
      },
    }),
  ]);

  const filtered = open.filter(
    (gap) =>
      (!filters.servicio || gap.serviceId === filters.servicio) &&
      (!filters.profesional || gap.professionalId === filters.profesional) &&
      (!filters.dia || businessIsoDate(gap.startsAt) === filters.dia),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / GAPS_PER_PAGE));
  const page = Math.min(filters.pagina, pages);
  const visible = filtered.slice((page - 1) * GAPS_PER_PAGE, page * GAPS_PER_PAGE);

  const days = [...new Set(visible.map((gap) => businessIsoDate(gap.startsAt)))].map(
    businessDateFromIsoDate,
  );
  const sameDay = visible.length
    ? await db.appointment.findMany({
        where: {
          status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
          OR: days.map((day) => ({ startsAt: { gte: day, lte: businessEndOfDay(day) } })),
        },
        select: { clientId: true, professionalId: true, startsAt: true, endsAt: true },
        orderBy: { startsAt: 'asc' },
      })
    : [];

  const opens = hours.map((row) => timeToMinutes(row.opensAt));
  const closes = hours.map((row) => timeToMinutes(row.closesAt));

  return {
    page,
    pages,
    total: filtered.length,
    day: {
      start: opens.length ? Math.min(...opens) : 9 * 60,
      end: closes.length ? Math.max(...closes) : 20 * 60,
    },
    summary: {
      open: open.length,
      openMinutes: open.reduce(
        (sum, gap) => sum + (gap.endsAt.getTime() - gap.startsAt.getTime()) / 60_000,
        0,
      ),
      recoveredThisMonth,
      waiting: waiting.length,
    },
    gaps: visible.map((gap) => {
      const range = toMinuteRange(gap);
      const isoDate = businessIsoDate(gap.startsAt);
      const place = {
        ...range,
        serviceIds: new Set(gap.professional.services.map((link) => link.serviceId)),
      };
      return {
        id: gap.id,
        isoDate,
        startsAt: gap.startsAt.toISOString(),
        ...range,
        serviceName: gap.serviceNameSnapshot ?? gap.service.name,
        professionalName: gap.professional.name,
        booked: sameDay
          .filter(
            (row) =>
              row.professionalId === gap.professionalId &&
              businessIsoDate(row.startsAt) === isoDate,
          )
          .map(toMinuteRange),
        candidates: waiting
          .filter((entry) => {
            const { durationMinutes } = entry.service;
            if (!fitsGap(place, { serviceId: entry.serviceId, durationMinutes, window: entry.window }))
              return false;
            // Quien ya tiene otro turno a esa hora no puede venir a éste. Cuenta
            // lo que dura SU servicio, no el hueco entero: es lo que revisa
            // assignGap, y si no coinciden se esconde a alguien que sí puede.
            const endsAt = new Date(gap.startsAt.getTime() + durationMinutes * 60_000);
            return !sameDay.some(
              (row) =>
                row.clientId === entry.clientId &&
                row.startsAt < endsAt &&
                row.endsAt > gap.startsAt,
            );
          })
          .map(toEntryView),
      };
    }),
  };
}

export async function listWaitlist({ buscar, pagina }: WaitlistFilters) {
  // Cada palabra tiene que aparecer en el nombre o en el apellido, así
  // "ana ruiz" encuentra a Ana Ruiz aunque estén en columnas distintas.
  const words = buscar.split(/\s+/).filter(Boolean);
  const where: Prisma.WaitlistEntryWhereInput = {
    ...waitingWhere,
    AND: words.map((word) => ({
      OR: [
        { client: { firstName: { contains: word, mode: 'insensitive' } } },
        { client: { lastName: { contains: word, mode: 'insensitive' } } },
      ],
    })),
  };
  const total = await db.waitlistEntry.count({ where });
  const pages = Math.max(1, Math.ceil(total / ENTRIES_PER_PAGE));
  const page = Math.min(pagina, pages);
  const rows = await db.waitlistEntry.findMany({
    where,
    include: entryInclude,
    orderBy: { createdAt: 'asc' },
    skip: (page - 1) * ENTRIES_PER_PAGE,
    take: ENTRIES_PER_PAGE,
  });
  return { entries: rows.map(toEntryView), page, pages, total };
}
