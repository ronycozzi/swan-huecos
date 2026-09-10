import 'server-only';

import { db } from '@/lib/db';
import { ACTIVE_APPOINTMENT_STATUSES } from '@/lib/appointment-status';
import {
  businessEndOfDay,
  businessMinutes,
  businessStartOfDay,
  businessWeekday,
} from '@/lib/business-time';
import { timeToMinutes } from '@/lib/availability/time';

/**
 * Cuántos turnos ya reservados deja afuera un cambio de horario.
 *
 * No cancelan nada — cancelar por su cuenta sería peor. Lo que hacen es
 * contar, para que la pantalla pueda decirlo antes de guardar. Los textos
 * están en `lib/schedule-impact.ts`, que es puro justamente porque lo importa
 * un componente cliente.
 *
 * `server-only` para que un import desde el navegador falle en el momento de
 * escribirlo y no en el `next build`, que fue como se descubrió.
 */

/** Turnos activos que caen en una fecha, opcionalmente acotado a una profesional. */
export async function countAppointmentsOnDate(
  isoDate: string,
  professionalId: string | null,
): Promise<number> {
  const anchor = new Date(`${isoDate}T12:00:00Z`);
  return db.appointment.count({
    where: {
      status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
      startsAt: { gte: businessStartOfDay(anchor), lte: businessEndOfDay(anchor) },
      ...(professionalId ? { professionalId } : {}),
    },
  });
}

/**
 * Turnos futuros que quedarían fuera del horario general nuevo.
 *
 * Cuenta los que caen en un día que pasa a estar cerrado, y los que empiezan
 * antes de la apertura o terminan después del cierre nuevos.
 */
export async function countAppointmentsOutsideHours(
  hours: { weekday: number; opensAt: string; closesAt: string }[],
): Promise<number> {
  const byWeekday = new Map(hours.map((row) => [row.weekday, row]));

  const future = await db.appointment.findMany({
    where: {
      status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
      startsAt: { gte: new Date() },
    },
    select: { startsAt: true, endsAt: true },
  });

  return future.filter((appointment) => {
    // El weekday en la zona del negocio, no en la del proceso.
    const row = byWeekday.get(businessWeekday(appointment.startsAt));
    if (!row) return true; // ese día pasa a estar cerrado

    const start = businessMinutes(appointment.startsAt);
    const end = businessMinutes(appointment.endsAt);
    return start < timeToMinutes(row.opensAt) || end > timeToMinutes(row.closesAt);
  }).length;
}
