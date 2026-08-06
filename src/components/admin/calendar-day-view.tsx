import { Table, TableHead, TableHeadCell, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { AppointmentRowActions } from '@/components/admin/appointment-row-actions';
import { AppointmentRescheduleTrigger } from '@/components/admin/appointment-reschedule-dialog';
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_STATUS_TONE } from '@/lib/appointment-status';
import type { getCalendarAppointments } from '@/lib/queries/admin-calendar';

type Appointment = Awaited<ReturnType<typeof getCalendarAppointments>>[number];

const timeFormatter = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });

type CalendarDayViewProps = {
  appointments: Appointment[];
  professionals: { id: string; name: string }[];
};

export function CalendarDayView({ appointments, professionals }: CalendarDayViewProps) {
  if (appointments.length === 0) {
    return (
      <div className="border border-border bg-surface-solid">
        <EmptyState
          title="No hay turnos este día"
          description="Usá 'Nuevo turno' para cargar una reserva manual."
        />
      </div>
    );
  }

  return (
    <Table>
      <TableHead>
        <TableHeadCell>Hora</TableHeadCell>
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
              <TableCell>{timeFormatter.format(appointment.startsAt)}</TableCell>
              <TableCell>{appointment.service.name}</TableCell>
              <TableCell className="text-text-secondary">{appointment.professional.name}</TableCell>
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
                  <div className="flex flex-wrap items-start gap-2">
                    <AppointmentRowActions
                      appointmentId={appointment.id}
                      status={appointment.status as 'pending' | 'confirmed'}
                      contact={{
                        phone: appointment.client.phone,
                        clientFirstName: appointment.client.firstName,
                        serviceName: appointment.service.name,
                        dateTimeLabel: timeFormatter.format(appointment.startsAt),
                      }}
                    />
                    <AppointmentRescheduleTrigger
                      appointmentId={appointment.id}
                      currentProfessionalId={appointment.professionalId}
                      professionals={professionals}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-text-secondary">—</span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
