import { db } from '@/lib/db';
import { startOfDay, endOfDay } from '@/lib/availability/time';
import { unattendedStaffWhere } from '@/lib/notifications';
import { requireAdmin } from '@/lib/auth/require-admin';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  RESCHEDULE_REASON_PREFIX,
} from '@/lib/appointment-status';


export async function getDashboardMetrics() {
  await requireAdmin();
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  // Exactly 7×24h from the current moment — using `todayStart` as the lower
  // bound and `endOfDay` on the upper bound made this an 8-calendar-day
  // window that also counted appointments already finished earlier today,
  // both inflating a stat labeled "próximos 7 días" (next 7 days).
  const weekEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const appointmentInclude = { service: true, professional: true, client: true } as const;

  const [current, today, upcoming, newToday, cancelledToday, weekCount] = await Promise.all([
    // El turno en curso ahora mismo (si lo hay) — más relevante que "el próximo"
    // cuando alguien ya está siendo atendido en este momento.
    db.appointment.findFirst({
      where: {
        startsAt: { lte: now },
        endsAt: { gt: now },
        status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
      },
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
    }),
    db.appointment.findMany({
      where: { startsAt: { gte: todayStart, lte: todayEnd }, status: { in: [...ACTIVE_APPOINTMENT_STATUSES] } },
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
    }),
    db.appointment.findMany({
      where: { startsAt: { gt: now }, status: { in: [...ACTIVE_APPOINTMENT_STATUSES] } },
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
      take: 5,
    }),
    db.appointment.count({ where: { createdAt: { gte: todayStart, lte: todayEnd } } }),
    db.appointment.count({
      where: {
        status: { in: ['cancelled_by_client', 'cancelled_by_staff'] },
        cancelledAt: { gte: todayStart, lte: todayEnd },
        // Reprogramar crea un turno nuevo y cancela el viejo con
        // `cancellationReason: 'Reprogramado a ...'`. Contarlo como
        // cancelación hacía que mover tres turnos de horario una mañana le
        // mostrara a la dueña "3 Cancelaciones hoy" en rojo — y el motivo
        // real no se ve en ninguna pantalla, así que la pregunta "¿quién
        // canceló?" no tenía respuesta.
        NOT: { cancellationReason: { startsWith: RESCHEDULE_REASON_PREFIX } },
      },
    }),
    db.appointment.count({
      where: { startsAt: { gte: now, lte: weekEnd }, status: { in: [...ACTIVE_APPOINTMENT_STATUSES] } },
    }),
  ]);

  return { current, today, upcoming, newToday, cancelledToday, weekCount };
}

export type DashboardMetrics = Awaited<ReturnType<typeof getDashboardMetrics>>;

/** Cuántas filas sin atender muestra el Dashboard de un tirón. */
export const UNATTENDED_DASHBOARD_LIMIT = 8;

/**
 * Bookings the salon has not been told about.
 *
 * This is the counterpart to the "Reservas nuevas hoy" stat, which resets
 * at midnight and therefore quietly forgets a turno booked at 23:50. These
 * rows persist until either a transport delivers them or somebody
 * acknowledges them in the panel, so a booking cannot fall through the
 * gap between two calendar days.
 *
 * `failed` is included with `pending` on purpose: a notification the
 * provider rejected is precisely the one a person has to handle by hand.
 */
export async function getUnattendedStaffNotifications(limit = UNATTENDED_DASHBOARD_LIMIT) {
  await requireAdmin();
  // El tope es chico a propósito: a 375px cada fila envuelve, y veinte de
  // ellas dejaban este bloque de 2816px — 347% del viewport — empujando
  // "Turnos de hoy" tres pantallas y media hacia abajo. El bloque existe
  // para que no se pierda una reserva, no para tapar la agenda del día; lo
  // que queda afuera se cuenta en `total` y se enlaza a /admin/reservas.
  const where = unattendedStaffWhere();

  const [rows, total] = await Promise.all([
    db.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit }),
    db.notification.count({ where }),
  ]);

  return { rows, total };
}

/** Count only — for the nav badge, which every admin page renders. */
export async function countUnattendedStaffNotifications(): Promise<number> {
  await requireAdmin();
  try {
    return await db.notification.count({ where: unattendedStaffWhere() });
  } catch {
    // The badge is an affordance, not information the layout depends on —
    // a DB hiccup here must not take down every admin page with it.
    return 0;
  }
}
