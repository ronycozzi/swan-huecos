import Link from 'next/link';

import { cn } from '@/lib/cn';
import { addDays, toIsoDate } from '@/lib/calendar-range';
import { AppointmentChip } from '@/components/admin/calendar-chip';
import type { getCalendarAppointments } from '@/lib/queries/admin-calendar';
import { BUSINESS_TIME_ZONE, businessDateParts } from '@/lib/business-time';
import { appointmentServiceName } from '@/lib/appointment-snapshot';
import type { Locale } from '@/lib/i18n/locale-client';
import { adminWeekdayLabels, getAdminMessages } from '@/lib/i18n/admin-messages';

type Appointment = Awaited<ReturnType<typeof getCalendarAppointments>>[number];

// The month view already caps per-day chips; the week view rendered every
// one. CSS grid stretches all seven columns to the tallest, so one busy day
// with 15 turnos produced a ~700px row with six mostly-empty columns beside
// it. Higher than the month's cap of 3 because week cells are much taller.
// Bajado de 6 a 4 por el mismo motivo que en la vista de mes: los chips
// crecieron para poder leerse.
const MAX_VISIBLE_PER_DAY = 4;
type CalendarWeekViewProps = {
  weekStart: Date;
  appointments: Appointment[];
  todayIso: string;
  queryString: string;
  locale: Locale;
};

export function CalendarWeekView({
  weekStart,
  appointments,
  todayIso,
  queryString,
  locale,
}: CalendarWeekViewProps) {
  const { text: t } = getAdminMessages(locale);
  const weekdayLabels = adminWeekdayLabels(locale);
  const timeFormatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: BUSINESS_TIME_ZONE,
  });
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
        const isPast = iso < todayIso;

        return (
          <div
            key={iso}
            className={cn(
              'flex min-h-40 flex-col gap-2 border border-border bg-surface-solid p-2.5',
              isPast && 'bg-bg-secondary/40',
            )}
          >
            <Link
              href={dayHref(iso)}
              className={cn(
                'font-body text-xs font-semibold uppercase tracking-[0.06em] transition-colors hover:text-champagne-dark',
                isToday
                  ? 'text-champagne-dark'
                  : isPast
                    ? 'text-text-secondary/50'
                    : 'text-text-secondary',
              )}
            >
              {weekdayLabels[i]} {businessDateParts(date).day}
            </Link>
            <div className={cn('flex flex-col gap-1', isPast && 'opacity-60')}>
              {dayAppointments.length === 0 ? (
                <p className="font-body text-[0.6875rem] text-text-secondary/60">
                  {t('Sin turnos', 'No appointments')}
                </p>
              ) : (
                <>
                  {dayAppointments.slice(0, MAX_VISIBLE_PER_DAY).map((appointment) => (
                    <AppointmentChip
                      key={appointment.id}
                      time={timeFormatter.format(appointment.startsAt)}
                      title={appointmentServiceName(appointment)}
                      status={appointment.status}
                      href={dayHref(iso)}
                      locale={locale}
                    />
                  ))}
                  {dayAppointments.length > MAX_VISIBLE_PER_DAY ? (
                    <Link
                      href={dayHref(iso)}
                      className="font-body text-[0.6875rem] text-champagne-dark transition-colors hover:text-text-primary"
                    >
                      +{dayAppointments.length - MAX_VISIBLE_PER_DAY} {t('más', 'more')}
                    </Link>
                  ) : null}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
