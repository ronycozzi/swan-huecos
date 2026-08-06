import Link from 'next/link';

import { cn } from '@/lib/cn';
import { toIsoDate } from '@/lib/calendar-range';
import { AppointmentChip } from '@/components/admin/calendar-chip';
import type { getCalendarAppointments } from '@/lib/queries/admin-calendar';

type Appointment = Awaited<ReturnType<typeof getCalendarAppointments>>[number];

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MAX_VISIBLE_PER_DAY = 3;

const timeFormatter = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });

type CalendarMonthViewProps = {
  monthDate: Date;
  appointments: Appointment[];
  todayIso: string;
  queryString: string;
};

export function CalendarMonthView({
  monthDate,
  appointments,
  todayIso,
  queryString,
}: CalendarMonthViewProps) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstWeekdayMondayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<Date | null> = [
    ...Array.from({ length: firstWeekdayMondayIndex }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];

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
    <div className="border border-border bg-surface-solid">
      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="p-2 text-center font-body text-[0.6875rem] font-semibold uppercase text-text-secondary"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((date, i) => {
          if (!date) {
            return <div key={`empty-${i}`} className="min-h-28 border-b border-r border-border" />;
          }
          const iso = toIsoDate(date);
          const dayAppointments = byDay.get(iso) ?? [];
          const isToday = iso === todayIso;

          return (
            <div key={iso} className="flex min-h-28 flex-col gap-1 border-b border-r border-border p-1.5">
              <Link
                href={dayHref(iso)}
                className={cn(
                  'self-start font-body text-xs transition-colors hover:text-champagne-dark',
                  isToday ? 'font-semibold text-champagne-dark' : 'text-text-secondary',
                )}
              >
                {date.getDate()}
              </Link>
              <div className="flex flex-col gap-1">
                {dayAppointments.slice(0, MAX_VISIBLE_PER_DAY).map((appointment) => (
                  <AppointmentChip
                    key={appointment.id}
                    time={timeFormatter.format(appointment.startsAt)}
                    title={appointment.service.name}
                    status={appointment.status}
                    href={dayHref(iso)}
                  />
                ))}
                {dayAppointments.length > MAX_VISIBLE_PER_DAY ? (
                  <Link
                    href={dayHref(iso)}
                    className="font-body text-[0.6875rem] text-text-secondary hover:text-champagne-dark"
                  >
                    +{dayAppointments.length - MAX_VISIBLE_PER_DAY} más
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
