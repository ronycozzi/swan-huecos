import Link from 'next/link';

import { cn } from '@/lib/cn';
import { buildMonthGrid, toIsoDate } from '@/lib/calendar-range';
import { AppointmentChip } from '@/components/admin/calendar-chip';
import type { getCalendarAppointments } from '@/lib/queries/admin-calendar';
import { BUSINESS_TIME_ZONE } from '@/lib/business-time';
import { appointmentServiceName } from '@/lib/appointment-snapshot';
import type { Locale } from '@/lib/i18n/locale-client';
import { getAdminMessages, adminWeekdayLabels } from '@/lib/i18n/admin-messages';

type Appointment = Awaited<ReturnType<typeof getCalendarAppointments>>[number];

// Los chips pasaron de ~19px a ~26px de alto (ver calendar-chip.tsx: el texto
// de 11px en una caja de color no se leía). Con dos por celda el mes entra sin
// que las filas se estiren, y el resto se cuenta en el "+N más" — que es un
// enlace al día, no una pérdida de información.
const MAX_VISIBLE_PER_DAY = 2;

type CalendarMonthViewProps = {
  monthDate: Date;
  appointments: Appointment[];
  todayIso: string;
  queryString: string;
  locale: Locale;
};

export function CalendarMonthView({
  monthDate,
  appointments,
  todayIso,
  queryString,
  locale,
}: CalendarMonthViewProps) {
  const { text: t } = getAdminMessages(locale);
  const weekdayLabels = adminWeekdayLabels(locale);
  const timeFormatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: BUSINESS_TIME_ZONE,
  });
  const cells = buildMonthGrid(monthDate);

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
    <div className="overflow-x-auto border border-border bg-surface-solid">
      <div className="grid min-w-[640px] grid-cols-7 border-b border-border">
        {weekdayLabels.map((label) => (
          <div
            key={label}
            className="p-2 text-center font-body text-[0.6875rem] font-semibold uppercase text-text-secondary"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid min-w-[640px] grid-cols-7">
        {cells.map((cell, i) => {
          if (!cell) {
            return <div key={`empty-${i}`} className="min-h-36 border-b border-r border-border" />;
          }
          const iso = cell.iso;
          const dayAppointments = byDay.get(iso) ?? [];
          const isToday = iso === todayIso;
          const isPast = iso < todayIso;

          return (
            <div
              key={iso}
              className={cn(
                'flex min-h-36 flex-col gap-1.5 border-b border-r border-border p-1.5',
                isPast && 'bg-bg-secondary/40',
              )}
            >
              <Link
                href={dayHref(iso)}
                className={cn(
                  // Con padding y en mono tabular: era un `text-xs` pelado de
                  // ~12x8px, por debajo del mínimo táctil de WCAG 2.5.8, y es
                  // una de las dos únicas formas de entrar al día desde el mes.
                  'inline-flex min-h-6 min-w-6 items-center justify-center self-start rounded-full font-mono text-[0.8125rem] tabular-nums transition-colors',
                  isToday
                    ? 'bg-wine font-semibold text-bg-primary'
                    : isPast
                      ? 'text-text-secondary/50 hover:bg-champagne-soft'
                      : 'text-text-primary hover:bg-champagne-soft',
                )}
              >
                {cell.day}
              </Link>
              <div className={cn('flex flex-col gap-1', isPast && 'opacity-60')}>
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
                    className="px-1.5 py-0.5 font-mono text-[0.6875rem] font-medium text-champagne-dark underline-offset-2 hover:underline"
                  >
                    +{dayAppointments.length - MAX_VISIBLE_PER_DAY} {t('más', 'more')}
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
