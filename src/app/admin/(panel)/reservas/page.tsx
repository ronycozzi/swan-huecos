import { db } from '@/lib/db';
import {
  markCompleted,
  markNoShow,
  cancelAppointment,
} from '@/lib/actions/admin-appointments';

export const dynamic = 'force-dynamic';

const dateTimeFormatter = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  cancelled_by_client: 'Cancelado (clienta)',
  cancelled_by_staff: 'Cancelado (staff)',
  completed: 'Completado',
  no_show: 'No-show',
  expired: 'Expirado',
};

export default async function AdminReservasPage() {
  const appointments = await db.appointment.findMany({
    include: { service: true, professional: true, client: true },
    orderBy: { startsAt: 'desc' },
    take: 100,
  });

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Reservas</h1>
      <p className="mt-1 text-sm text-text-secondary">Últimas 100 reservas, más recientes primero.</p>

      <div className="mt-6 overflow-x-auto border border-border bg-surface-solid">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-[0.06em] text-text-secondary">
              <th className="p-4 font-medium">Fecha</th>
              <th className="p-4 font-medium">Servicio</th>
              <th className="p-4 font-medium">Profesional</th>
              <th className="p-4 font-medium">Clienta</th>
              <th className="p-4 font-medium">Estado</th>
              <th className="p-4 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {appointments.map((appointment) => {
              const isActive = appointment.status === 'pending' || appointment.status === 'confirmed';
              return (
                <tr key={appointment.id}>
                  <td className="p-4 text-text-primary">
                    {dateTimeFormatter.format(appointment.startsAt)}
                  </td>
                  <td className="p-4 text-text-primary">{appointment.service.name}</td>
                  <td className="p-4 text-text-secondary">{appointment.professional.name}</td>
                  <td className="p-4 text-text-secondary">
                    {appointment.client.firstName} {appointment.client.lastName}
                    <br />
                    <span className="text-xs">{appointment.client.phone}</span>
                  </td>
                  <td className="p-4 text-text-secondary">
                    {STATUS_LABELS[appointment.status] ?? appointment.status}
                  </td>
                  <td className="p-4">
                    {isActive ? (
                      <div className="flex flex-wrap gap-2">
                        <form action={markCompleted.bind(null, appointment.id)}>
                          <button
                            type="submit"
                            className="border border-state-available/40 px-2.5 py-1 text-xs text-state-available transition-colors hover:bg-state-available-surface"
                          >
                            Completado
                          </button>
                        </form>
                        <form action={markNoShow.bind(null, appointment.id)}>
                          <button
                            type="submit"
                            className="border border-state-pending/40 px-2.5 py-1 text-xs text-state-pending transition-colors hover:bg-state-pending-surface"
                          >
                            No-show
                          </button>
                        </form>
                        <form action={cancelAppointment.bind(null, appointment.id)}>
                          <button
                            type="submit"
                            className="border border-state-busy/40 px-2.5 py-1 text-xs text-state-busy transition-colors hover:bg-state-busy-surface"
                          >
                            Cancelar
                          </button>
                        </form>
                      </div>
                    ) : (
                      <span className="text-xs text-text-secondary">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {appointments.length === 0 ? (
          <p className="p-6 text-sm text-text-secondary">Todavía no hay reservas.</p>
        ) : null}
      </div>
    </div>
  );
}
