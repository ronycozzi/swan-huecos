import { getDashboardMetrics } from '@/lib/queries/admin-dashboard';

export const dynamic = 'force-dynamic';

const timeFormatter = new Intl.DateTimeFormat('es', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export default async function AdminDashboardPage() {
  const { today, upcoming, newToday, cancelledToday, weekCount } = await getDashboardMetrics();

  const stats = [
    { label: 'Turnos hoy', value: today.length },
    { label: 'Reservas nuevas hoy', value: newToday },
    { label: 'Cancelaciones hoy', value: cancelledToday },
    { label: 'Turnos próximos 7 días', value: weekCount },
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Dashboard</h1>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="border border-border bg-surface-solid p-5">
            <p className="text-3xl font-medium text-text-primary">{stat.value}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.08em] text-text-secondary">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section>
          <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
            Turnos de hoy
          </h2>
          <div className="mt-3 border border-border bg-surface-solid">
            {today.length === 0 ? (
              <p className="p-5 text-sm text-text-secondary">No hay turnos para hoy.</p>
            ) : (
              <ul className="divide-y divide-border">
                {today.map((appointment) => (
                  <li key={appointment.id} className="flex items-center justify-between p-4 text-sm">
                    <div>
                      <p className="font-medium text-text-primary">
                        {timeFormatter.format(appointment.startsAt)} · {appointment.service.name}
                      </p>
                      <p className="text-text-secondary">
                        {appointment.client.firstName} {appointment.client.lastName} —{' '}
                        {appointment.professional.name}
                      </p>
                    </div>
                    <span className="text-xs uppercase tracking-[0.06em] text-text-secondary">
                      {appointment.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section>
          <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
            Próximos turnos
          </h2>
          <div className="mt-3 border border-border bg-surface-solid">
            {upcoming.length === 0 ? (
              <p className="p-5 text-sm text-text-secondary">No hay turnos próximos.</p>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((appointment) => (
                  <li key={appointment.id} className="flex items-center justify-between p-4 text-sm">
                    <div>
                      <p className="font-medium text-text-primary">
                        {timeFormatter.format(appointment.startsAt)} · {appointment.service.name}
                      </p>
                      <p className="text-text-secondary">
                        {appointment.client.firstName} {appointment.client.lastName} —{' '}
                        {appointment.professional.name}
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
