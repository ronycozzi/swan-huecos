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
} from '@/lib/calendar-range';
import type { AppointmentStatus } from '@/generated/prisma/client';

export const dynamic = 'force-dynamic';

type CalendarioPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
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
  const params = await searchParams;
  const view = parseCalendarView(params.view);
  const date = parseCalendarDate(params.date);
  const isoDate = toIsoDate(date);
  const todayIso = toIsoDate(new Date());

  const professionalId = params.professionalId ?? '';
  const serviceId = params.serviceId ?? '';
  const status = params.status && VALID_STATUSES.has(params.status) ? params.status : '';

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

  const monthLabel = date.toLocaleDateString('es', { month: 'long', year: 'numeric' });
  const dayLabel = date.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const weekEnd = new Date(start);
  weekEnd.setDate(start.getDate() + 6);
  const weekLabel = `${start.getDate()} ${start.toLocaleDateString('es', { month: 'short' })} – ${weekEnd.getDate()} ${weekEnd.toLocaleDateString('es', { month: 'short' })}`;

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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-medium text-text-primary">Calendario</h1>
        <Button href={`/admin/calendario/nuevo?date=${isoDate}`} variant="primary">
          Nuevo turno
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
            monthDate={new Date(date.getFullYear(), date.getMonth(), 1)}
            appointments={appointments}
            todayIso={todayIso}
            queryString={filterQuery.toString()}
          />
        ) : view === 'week' ? (
          <CalendarWeekView
            weekStart={start}
            appointments={appointments}
            todayIso={todayIso}
            queryString={filterQuery.toString()}
          />
        ) : (
          <CalendarDayView
            appointments={appointments}
            professionals={professionals.map((p) => ({ id: p.id, name: p.name }))}
          />
        )}
      </div>
    </div>
  );
}
