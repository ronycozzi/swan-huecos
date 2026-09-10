import { db } from '@/lib/db';
import type { AppointmentStatus } from '@/generated/prisma/client';
import { requireAdmin } from '@/lib/auth/require-admin';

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
  await requireAdmin();
  return db.appointment.findMany({
    where: {
      startsAt: { gte: start, lte: end },
      ...(filters.professionalId ? { professionalId: filters.professionalId } : {}),
      ...(filters.serviceId ? { serviceId: filters.serviceId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    // `addOns` incluido: sin ellos, Calendario > Día mostraba "14:00 ·
    // Manicura" para un turno que con dos adicionales dura noventa minutos,
    // y la dueña planificaba sobre la duración del servicio pelado. Reservas
    // ya los traía; ésta, que es la pantalla con la que se corre la jornada,
    // no.
    include: {
      service: true,
      professional: true,
      client: true,
      addOns: { orderBy: { createdAt: 'asc' } },
    },
    orderBy: { startsAt: 'asc' },
  });
}
