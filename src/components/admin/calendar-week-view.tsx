import Link from 'next/link';

import { cn } from '@/lib/cn';
import { addDays, toIsoDate } from '@/lib/calendar-range';
import { AppointmentChip } from '@/components/admin/calendar-chip';
import type { getCalendarAppointments } from '@/lib/queries/admin-calendar';

type Appointment = Awaited<ReturnType<typeof getCalendarAppointments>>[number];

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const timeFormatter = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });

type CalendarWeekViewProps = {
  weekStart: Date;
  appointments: Appointment[];
  todayIso: string;
  queryString: string;
};

export function CalendarWeekView({
  weekStart,
  appointments,
  todayIso,
  queryString,
}: CalendarWeekViewProps) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const byDay = new Map<string, Appointment[]>();
  for (const appointment of appointments) {
    const key = toIsoDate(appointment.startsAt);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key)?.push(appointment);
  }

  function dayHref(iso: string) {
    const params = new URLSearchParams(queryString);
    params.set('view', 'day');
    params.set('date', iso);
    return `?${params.toString()}`;
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-7">
      {days.map((date, i) => {
        const iso = toIsoDate(date);
        const dayAppointments = byDay.get(iso) ?? [];
        const isToday = iso === todayIso;

        return (
          <div key={iso} className="flex min-h-40 flex-col gap-2 border border-border bg-surface-solid p-2.5">
            <Link
              href={dayHref(iso)}
              className={cn(
                'font-body text-xs font-semibold uppercase tracking-[0.06em] transition-colors hover:text-champagne-dark',
                isToday ? 'text-champagne-dark' : 'text-text-secondary',
              )}
            >
              {WEEKDAY_LABELS[i]} {date.getDate()}
            </Link>
            <div className="flex flex-col gap-1">
              {dayAppointments.length === 0 ? (
                <p className="font-body text-[0.6875rem] text-text-secondary/60">Sin turnos</p>
              ) : (
                dayAppointments.map((appointment) => (
                  <AppointmentChip
                    key={appointment.id}
                    time={timeFormatter.format(appointment.startsAt)}
                    title={appointment.service.name}
                    status={appointment.status}
                    href={dayHref(iso)}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
