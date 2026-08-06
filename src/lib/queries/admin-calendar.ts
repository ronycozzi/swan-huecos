import { db } from '@/lib/db';
import type { AppointmentStatus } from '@/generated/prisma/client';

export type CalendarFilters = {
  professionalId?: string;
  serviceId?: string;
  status?: AppointmentStatus;
};

export async function getCalendarAppointments(
  start: Date,
  end: Date,
  filters: CalendarFilters = {},
) {
  return db.appointment.findMany({
    where: {
      startsAt: { gte: start, lte: end },
      ...(filters.professionalId ? { professionalId: filters.professionalId } : {}),
      ...(filters.serviceId ? { serviceId: filters.serviceId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    include: { service: true, professional: true, client: true },
    orderBy: { startsAt: 'asc' },
  });
}

export async function getAppointmentWithRelations(id: string) {
  return db.appointment.findUnique({
    where: { id },
    include: { service: true, professional: true, client: true },
  });
}
