import { db } from '@/lib/db';
import { startOfDay, endOfDay } from '@/lib/availability/time';

const ACTIVE_STATUSES = ['pending', 'confirmed'] as const;

export async function getDashboardMetrics() {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekEnd = endOfDay(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000));

  const appointmentInclude = { service: true, professional: true, client: true } as const;

  const [today, upcoming, newToday, cancelledToday, weekCount] = await Promise.all([
    db.appointment.findMany({
      where: { startsAt: { gte: todayStart, lte: todayEnd }, status: { in: [...ACTIVE_STATUSES] } },
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
    }),
    db.appointment.findMany({
      where: { startsAt: { gt: now }, status: { in: [...ACTIVE_STATUSES] } },
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
      take: 5,
    }),
    db.appointment.count({ where: { createdAt: { gte: todayStart, lte: todayEnd } } }),
    db.appointment.count({
      where: {
        status: { in: ['cancelled_by_client', 'cancelled_by_staff'] },
        cancelledAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    db.appointment.count({
      where: { startsAt: { gte: todayStart, lte: weekEnd }, status: { in: [...ACTIVE_STATUSES] } },
    }),
  ]);

  return { today, upcoming, newToday, cancelledToday, weekCount };
}

export type DashboardMetrics = Awaited<ReturnType<typeof getDashboardMetrics>>;
