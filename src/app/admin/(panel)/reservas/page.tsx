import { db } from '@/lib/db';
import { Badge } from '@/components/ui/badge';
import { Table, TableHead, TableHeadCell, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { AppointmentRowActions } from '@/components/admin/appointment-row-actions';
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_STATUS_TONE } from '@/lib/appointment-status';

export const dynamic = 'force-dynamic';

const dateTimeFormatter = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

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

      <div className="mt-6">
        {appointments.length === 0 ? (
          <div className="border border-border bg-surface-solid">
            <EmptyState
              title="Todavía no hay reservas"
              description="Cuando una clienta reserve desde la landing, va a aparecer acá."
            />
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableHeadCell>Fecha</TableHeadCell>
              <TableHeadCell>Servicio</TableHeadCell>
              <TableHeadCell>Profesional</TableHeadCell>
              <TableHeadCell>Clienta</TableHeadCell>
              <TableHeadCell>Estado</TableHeadCell>
              <TableHeadCell>Acciones</TableHeadCell>
            </TableHead>
            <TableBody>
              {appointments.map((appointment) => {
                const isActive = appointment.status === 'pending' || appointment.status === 'confirmed';
                return (
                  <TableRow key={appointment.id}>
                    <TableCell>{dateTimeFormatter.format(appointment.startsAt)}</TableCell>
                    <TableCell>{appointment.service.name}</TableCell>
                    <TableCell className="text-text-secondary">
                      {appointment.professional.name}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {appointment.client.firstName} {appointment.client.lastName}
                      <br />
                      <span className="text-xs">{appointment.client.phone}</span>
                    </TableCell>
                    <TableCell>
                      <Badge tone={APPOINTMENT_STATUS_TONE[appointment.status] ?? 'neutral'}>
                        {APPOINTMENT_STATUS_LABELS[appointment.status] ?? appointment.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {isActive ? (
                        <AppointmentRowActions
                          appointmentId={appointment.id}
                          status={appointment.status as 'pending' | 'confirmed'}
                          contact={{
                            phone: appointment.client.phone,
                            clientFirstName: appointment.client.firstName,
                            serviceName: appointment.service.name,
                            dateTimeLabel: dateTimeFormatter.format(appointment.startsAt),
                          }}
                        />
                      ) : (
                        <span className="text-xs text-text-secondary">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
