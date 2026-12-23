import {
  getDashboardMetrics,
  getUnattendedStaffNotifications,
} from '@/lib/queries/admin-dashboard';
import Link from 'next/link';
import { countOpenGaps } from '@/lib/gaps/queries';
import { transportStatus } from '@/lib/notifications';
import { UnattendedBookings, type UnattendedBooking } from '@/components/admin/unattended-bookings';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import {
  NextAppointmentCard,
  type NextAppointmentData,
} from '@/components/admin/next-appointment-card';
import { appointmentStatusLabel, APPOINTMENT_STATUS_TONE } from '@/lib/appointment-status';
import { BUSINESS_TIME_ZONE } from '@/lib/business-time';
import { ClientName } from '@/components/admin/appointment-details';
import { isErasedClient } from '@/lib/client-erasure';
import { appointmentServiceName } from '@/lib/appointment-snapshot';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Panel', 'Dashboard') };
}

/** Reads a string field out of a Notification payload without trusting its shape. */
function payloadString(payload: unknown, key: string): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export default async function AdminDashboardPage() {
  const [{ current, today, upcoming, newToday, cancelledToday, weekCount }, unattended, locale, openGaps] =
    await Promise.all([
      getDashboardMetrics(),
      getUnattendedStaffNotifications(),
      getLocalePreference(),
      countOpenGaps(),
    ]);
  const { text: t, dateLocale } = getAdminMessages(locale);
  const timeFormatter = new Intl.DateTimeFormat(dateLocale, {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const bookingDateFormatter = new Intl.DateTimeFormat(dateLocale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });

  const transport = transportStatus();

  const unattendedBookings: UnattendedBooking[] = unattended.rows.map((row) => {
    const isoDate = payloadString(row.payload, 'isoDate');
    const time = payloadString(row.payload, 'time');
    const day = isoDate
      ? bookingDateFormatter.format(new Date(`${isoDate.slice(0, 10)}T12:00:00Z`))
      : null;
    return {
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      failed: row.status === 'failed',
      clientName: payloadString(row.payload, 'clientName'),
      clientPhone: payloadString(row.payload, 'clientPhone'),
      serviceName: payloadString(row.payload, 'serviceName'),
      when: day ? (time ? `${day} ${time}` : day) : null,
    };
  });

  const nextRaw = current ?? upcoming[0] ?? null;
  const nextAppointment: NextAppointmentData | null = nextRaw
    ? {
        startsAt: nextRaw.startsAt.toISOString(),
        endsAt: nextRaw.endsAt.toISOString(),
        serviceName: appointmentServiceName(nextRaw),
        professionalName: nextRaw.professional.name,
        // Si sus datos fueron borrados a pedido, `firstName` ya ES el
        // marcador; concatenar el apellido vacío sólo agregaría un espacio.
        clientName: isErasedClient(nextRaw.client.phone)
          ? nextRaw.client.firstName
          : `${nextRaw.client.firstName} ${nextRaw.client.lastName}`,
        isOngoing: nextRaw.id === current?.id,
      }
    : null;

  const stats = [
    {
      label: t('Turnos hoy', 'Appointments today'),
      value: today.length,
      accent: 'border-t-champagne-dark',
    },
    {
      label: t('Reservas nuevas hoy', 'New bookings today'),
      value: newToday,
      accent: 'border-t-wine',
    },
    {
      label: t('Cancelaciones hoy', 'Cancellations today'),
      value: cancelledToday,
      accent: 'border-t-danger',
    },
    {
      label: t('Turnos próximos 7 días', 'Appointments in the next 7 days'),
      value: weekCount,
      accent: 'border-t-success',
    },
  ];

  return (
    <div>
      <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.2em] text-wine">
            {t('Centro de operaciones', 'Operations center')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-[-0.015em] text-text-primary sm:text-4xl">
            {t('Dashboard', 'Dashboard')}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            {t(
              'Lo importante del día, los próximos turnos y cualquier reserva que necesite atención.',
              'Today’s priorities, upcoming appointments, and any booking that needs attention.',
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/calendario"
            className="inline-flex min-h-10 items-center justify-center rounded-sm border border-border-strong bg-surface-solid px-4 text-sm font-medium text-text-primary transition-colors hover:bg-champagne-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
          >
            {t('Ver calendario', 'View calendar')}
          </Link>
          <Link
            href="/admin/calendario/nuevo"
            className="inline-flex min-h-10 items-center justify-center rounded-sm bg-champagne-dark px-4 text-sm font-medium text-bg-primary transition-colors hover:bg-champagne-dark-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
          >
            {t('Nuevo turno', 'New appointment')}
          </Link>
        </div>
      </header>

      {/* Above the fold, above the next appointment: this is the one thing
          on the page that can still be acted on and is otherwise invisible. */}
      {unattendedBookings.length > 0 ? (
        <div className="mt-6">
          <UnattendedBookings
            bookings={unattendedBookings}
            total={unattended.total}
            transportConfigured={transport.configured}
          />
        </div>
      ) : null}

      <div className="mt-6">
        <NextAppointmentCard appointment={nextAppointment} />
      </div>

      {openGaps > 0 ? (
        <Link
          href="/admin/huecos"
          className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-sm border border-border bg-surface-solid px-5 py-4 text-sm text-text-primary transition-colors hover:bg-champagne-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
        >
          <span>
            {openGaps === 1
              ? t(
                  'Se canceló 1 turno y el lugar sigue libre.',
                  '1 appointment was cancelled and its slot is still open.',
                )
              : t(
                  `Se cancelaron ${openGaps} turnos y los lugares siguen libres.`,
                  `${openGaps} appointments were cancelled and their slots are still open.`,
                )}
          </span>
          <span className="font-medium text-champagne-dark">
            {t('Ver quién puede venir', 'See who can come')} →
          </span>
        </Link>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`group relative overflow-hidden rounded-sm border border-border border-t-2 ${stat.accent} bg-surface-solid p-4 shadow-[0_12px_30px_-28px_rgba(37,37,35,0.7)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-elevated)] sm:p-5`}
          >
            <span
              aria-hidden="true"
              className="absolute right-4 top-3 font-mono text-[0.55rem] tracking-[0.16em] text-text-secondary"
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <p className="font-mono text-3xl font-medium tabular-nums text-text-primary sm:text-4xl">
              {stat.value}
            </p>
            <p className="mt-2 max-w-[16ch] font-mono text-[0.625rem] uppercase leading-relaxed tracking-[0.12em] text-text-secondary">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section>
          <h2 className="flex items-center gap-3 font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
            <span aria-hidden className="h-px w-7 bg-champagne-dark/60" />{' '}
            {t('Turnos de hoy', 'Appointments today')}
          </h2>
          <div className="mt-3 overflow-hidden rounded-sm border border-border bg-surface-solid">
            {today.length === 0 ? (
              <EmptyState title={t('No hay turnos para hoy', 'There are no appointments today')} />
            ) : (
              <ul className="divide-y divide-border">
                {today.map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex items-center justify-between gap-4 p-4 text-sm transition-colors duration-150 hover:bg-champagne-soft/60"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-text-primary">
                        <span className="font-mono tabular-nums text-champagne-dark">
                          {timeFormatter.format(appointment.startsAt)}
                        </span>{' '}
                        · {appointmentServiceName(appointment)}
                      </p>
                      <p className="mt-0.5 truncate text-text-secondary">
                        <ClientName client={appointment.client} /> — {appointment.professional.name}
                      </p>
                    </div>
                    <Badge tone={APPOINTMENT_STATUS_TONE[appointment.status] ?? 'neutral'}>
                      {appointmentStatusLabel(appointment.status, locale)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section>
          <h2 className="flex items-center gap-3 font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
            <span aria-hidden className="h-px w-7 bg-wine/60" />{' '}
            {t('Próximos turnos', 'Upcoming appointments')}
          </h2>
          <div className="mt-3 overflow-hidden rounded-sm border border-border bg-surface-solid">
            {upcoming.length === 0 ? (
              <EmptyState
                title={t('No hay turnos próximos', 'There are no upcoming appointments')}
              />
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex items-center justify-between gap-4 p-4 text-sm transition-colors duration-150 hover:bg-champagne-soft/60"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-text-primary">
                        <span className="font-mono tabular-nums text-champagne-dark">
                          {timeFormatter.format(appointment.startsAt)}
                        </span>{' '}
                        · {appointmentServiceName(appointment)}
                      </p>
                      <p className="mt-0.5 truncate text-text-secondary">
                        <ClientName client={appointment.client} /> — {appointment.professional.name}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
