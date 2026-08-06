import { db } from '@/lib/db';
import type { Prisma, PrismaClient, Professional, Service } from '@/generated/prisma/client';
import {
  timeToMinutes,
  minutesToTime,
  startOfDay,
  endOfDay,
  rangesOverlap,
} from '@/lib/availability/time';

export type ComputedSlot = { time: string; state: 'available' | 'busy' };
export type DbClient = PrismaClient | Prisma.TransactionClient;

const SLOT_STEP_MINUTES = 60;

/**
 * Scope boundaries (honest, not hidden):
 * - No timezone handling — server-local time only.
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
}): Promise<ComputedSlot[]> {
  const { date, serviceId, professionalId, client = db } = params;
  const weekday = date.getDay();
  const day = startOfDay(date);

  const service = await client.service.findUnique({ where: { id: serviceId, active: true } });
  if (!service) return [];

  const businessHours = await client.businessHours.findUnique({ where: { weekday } });
  if (!businessHours) return [];

  const businessException = await client.availabilityException.findFirst({
    where: { professionalId: null, date: day },
  });
  if (businessException?.isClosed) return [];

  const openStart = timeToMinutes(businessException?.startsAt ?? businessHours.opensAt);
  const openEnd = timeToMinutes(businessException?.endsAt ?? businessHours.closesAt);

  const eligibleProfessionals = professionalId
    ? await client.professional.findMany({ where: { id: professionalId, active: true } })
    : await client.professional.findMany({
        where: { active: true, services: { some: { serviceId } } },
      });

  if (eligibleProfessionals.length === 0) return [];

  const contexts = await Promise.all(
    eligibleProfessionals.map((professional) =>
      getProfessionalDayContext(client, professional, day, weekday),
    ),
  );

  const slots: ComputedSlot[] = [];

  for (
    let start = openStart;
    start + service.durationMinutes <= openEnd;
    start += SLOT_STEP_MINUTES
  ) {
    const end = start + service.durationMinutes;
    const anyoneFree = contexts.some((context) => isFreeForSlot(context, service, start, end));
    slots.push({ time: minutesToTime(start), state: anyoneFree ? 'available' : 'busy' });
  }

  return slots;
}

type ProfessionalDayContext = {
  professional: Professional;
  workingWindows: Array<{ start: number; end: number }>;
  busyWindows: Array<{ start: number; end: number }>;
  groupCounts: Map<number, number>;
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
      where: { professionalId: professional.id, date: day },
    }),
    client.appointment.findMany({
      where: {
        professionalId: professional.id,
        status: { in: ['pending', 'confirmed'] },
        startsAt: { gte: day, lt: endOfDay(day) },
      },
      include: { service: true },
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
        startsAt: { gte: day, lt: endOfDay(day) },
      },
      include: { service: true },
    }),
  ]);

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
  const groupCounts = new Map<number, number>();

  for (const appointment of appointments) {
    const startMinutes = appointment.startsAt.getHours() * 60 + appointment.startsAt.getMinutes();
    if (appointment.service.mode === 'group') {
      groupCounts.set(startMinutes, (groupCounts.get(startMinutes) ?? 0) + 1);
      continue;
    }
    const endMinutes = appointment.endsAt.getHours() * 60 + appointment.endsAt.getMinutes();
    busyWindows.push({
      start: startMinutes - appointment.service.bufferBeforeMinutes,
      end: endMinutes + appointment.service.bufferAfterMinutes,
    });
  }

  for (const hold of holds) {
    const startMinutes = hold.startsAt.getHours() * 60 + hold.startsAt.getMinutes();
    if (hold.service.mode === 'group') {
      groupCounts.set(startMinutes, (groupCounts.get(startMinutes) ?? 0) + 1);
      continue;
    }
    const endMinutes = hold.endsAt.getHours() * 60 + hold.endsAt.getMinutes();
    busyWindows.push({
      start: startMinutes - hold.service.bufferBeforeMinutes,
      end: endMinutes + hold.service.bufferAfterMinutes,
    });
  }

  return { professional, workingWindows, busyWindows, groupCounts };
}

function isFreeForSlot(
  context: ProfessionalDayContext,
  service: Service,
  start: number,
  end: number,
): boolean {
  const fitsWorkingWindow = context.workingWindows.some((w) => start >= w.start && end <= w.end);
  if (!fitsWorkingWindow) return false;

  if (service.mode === 'group') {
    const booked = context.groupCounts.get(start) ?? 0;
    return booked < (service.capacity ?? 0);
  }

  const candidateStart = start - service.bufferBeforeMinutes;
  const candidateEnd = end + service.bufferAfterMinutes;
  const overlapsExisting = context.busyWindows.some((w) =>
    rangesOverlap(candidateStart, candidateEnd, w.start, w.end),
  );
  return !overlapsExisting;
}

/** Re-checks a specific professional's freedom for one slot — used inside the booking transaction. */
export async function isProfessionalFreeForSlot(
  client: DbClient,
  professionalId: string,
  service: Service,
  date: Date,
  time: string,
): Promise<boolean> {
  const professional = await client.professional.findUnique({ where: { id: professionalId } });
  if (!professional || !professional.active) return false;

  const weekday = date.getDay();
  const day = startOfDay(date);
  const start = timeToMinutes(time);
  const end = start + service.durationMinutes;

  const context = await getProfessionalDayContext(client, professional, day, weekday);
  return isFreeForSlot(context, service, start, end);
}

/** Picks a concrete professional for "cualquier profesional disponible" at booking time. */
export async function resolveAnyProfessional(
  client: DbClient,
  serviceId: string,
  service: Service,
  date: Date,
  time: string,
): Promise<string | null> {
  const eligible = await client.professional.findMany({
    where: { active: true, services: { some: { serviceId } } },
  });

  for (const professional of eligible) {
    const free = await isProfessionalFreeForSlot(client, professional.id, service, date, time);
    if (free) return professional.id;
  }
  return null;
}
