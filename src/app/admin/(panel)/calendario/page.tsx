import type { Metadata } from 'next';
import { Button } from '@/components/ui/button';
import { CalendarViewTabs } from '@/components/admin/calendar-view-tabs';
import { CalendarNav } from '@/components/admin/calendar-nav';
import { CalendarFilters } from '@/components/admin/calendar-filters';
import { CalendarMonthView } from '@/components/admin/calendar-month-view';
import { CalendarWeekView } from '@/components/admin/calendar-week-view';
import { CalendarDayView } from '@/components/admin/calendar-day-view';
import { getCalendarAppointments } from '@/lib/queries/admin-calendar';
import { getAllProfessionalsAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import {
  parseCalendarView,
  parseCalendarDate,
  getRangeForView,
  toIsoDate,
  lastSearchParam,
  addDays,
} from '@/lib/calendar-range';
import { BUSINESS_TIME_ZONE, businessDateParts } from '@/lib/business-time';
import type { AppointmentStatus } from '@/generated/prisma/client';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Calendario', 'Calendar') };
}

type CalendarioPageProps = {
  // Next supplies `string | string[]` — a repeated param (?professionalId=a
  // &professionalId=b) arrives as an array. Declaring it as `string` didn't
  // make it one: the array flowed straight into Prisma's `where` and threw
  // a validation error, blanking the page into the admin error boundary.
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const VALID_STATUSES = new Set([
  'pending',
  'confirmed',
  'cancelled_by_client',
  'cancelled_by_staff',
  'completed',
  'no_show',
  'expired',
]);

export default async function AdminCalendarioPage({ searchParams }: CalendarioPageProps) {
  const [params, locale] = await Promise.all([searchParams, getLocalePreference()]);
  const { text: t, dateLocale } = getAdminMessages(locale);
  const view = parseCalendarView(lastSearchParam(params.view));
  const date = parseCalendarDate(lastSearchParam(params.date));
  const isoDate = toIsoDate(date);
  const todayIso = toIsoDate(new Date());

  const professionalId = lastSearchParam(params.professionalId) ?? '';
  const serviceId = lastSearchParam(params.serviceId) ?? '';
  const rawStatus = lastSearchParam(params.status);
  const status = rawStatus && VALID_STATUSES.has(rawStatus) ? rawStatus : '';

  const { start, end } = getRangeForView(view, date);

  const [appointments, professionals, services] = await Promise.all([
    getCalendarAppointments(start, end, {
      professionalId: professionalId || undefined,
      serviceId: serviceId || undefined,
      status: (status || undefined) as AppointmentStatus | undefined,
    }),
    getAllProfessionalsAdmin(),
    getAllServicesAdmin(),
  ]);

  // `timeZone` explícito en cada formateo: sin él, Node usa la zona del
  // proceso (UTC en Vercel) y el encabezado podía anunciar un día o un mes
  // distinto del que la grilla estaba mostrando.
  const zone = { timeZone: BUSINESS_TIME_ZONE } as const;
  const monthLabel = date.toLocaleDateString(dateLocale, {
    ...zone,
    month: 'long',
    year: 'numeric',
  });
  const dayLabel = date.toLocaleDateString(dateLocale, {
    ...zone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const weekEnd = addDays(start, 6);
  const weekLabel = `${businessDateParts(start).day} ${start.toLocaleDateString(dateLocale, { ...zone, month: 'short' })} – ${businessDateParts(weekEnd).day} ${weekEnd.toLocaleDateString(dateLocale, { ...zone, month: 'short' })}`;

  const navLabel =
    view === 'day'
      ? dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1)
      : view === 'week'
        ? weekLabel
        : monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

  const filterQuery = new URLSearchParams();
  if (professionalId) filterQuery.set('professionalId', professionalId);
  if (serviceId) filterQuery.set('serviceId', serviceId);
  if (status) filterQuery.set('status', status);

  // "Nuevo turno" carries over the professional/service currently being
  // viewed — without this it always opened a blank form regardless of what
  // the admin had filtered to (found in the "otra pasada" bug hunt).
  const nuevoTurnoQuery = new URLSearchParams({ date: isoDate });
  if (professionalId) nuevoTurnoQuery.set('professionalId', professionalId);
  if (serviceId) nuevoTurnoQuery.set('serviceId', serviceId);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-medium text-text-primary">
          {t('Calendario', 'Calendar')}
        </h1>
        <Button href={`/admin/calendario/nuevo?${nuevoTurnoQuery.toString()}`} variant="primary">
          {t('Nuevo turno', 'New appointment')}
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <CalendarViewTabs view={view} />
        <CalendarNav view={view} isoDate={isoDate} label={navLabel} />
      </div>

      <div className="mt-4">
        <CalendarFilters
          professionals={professionals.map((p) => ({ id: p.id, name: p.name }))}
          services={services.map((s) => ({ id: s.id, name: s.name }))}
          professionalId={professionalId}
          serviceId={serviceId}
          status={status}
        />
      </div>

      <div className="mt-6">
        {view === 'month' ? (
          <CalendarMonthView
            monthDate={date}
            appointments={appointments}
            todayIso={todayIso}
            queryString={filterQuery.toString()}
            locale={locale}
          />
        ) : view === 'week' ? (
          <CalendarWeekView
            weekStart={start}
            appointments={appointments}
            todayIso={todayIso}
            queryString={filterQuery.toString()}
            locale={locale}
          />
        ) : (
          <CalendarDayView
            appointments={appointments}
            professionals={professionals.map((p) => ({
              id: p.id,
              name: p.name,
              active: p.active,
              serviceIds: p.services.map((s) => s.serviceId),
            }))}
            locale={locale}
          />
        )}
      </div>
    </div>
  );
}
