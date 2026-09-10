import { EmptyState } from '@/components/ui/empty-state';
import { AppointmentRowActions } from '@/components/admin/appointment-row-actions';
import { AppointmentRescheduleTrigger } from '@/components/admin/appointment-reschedule-dialog';
import { AgendaRow, formatBusinessTime } from '@/components/admin/appointment-agenda';
import {
  AppointmentAddOns,
  AppointmentNotes,
  ClientName,
  ClientPhone,
} from '@/components/admin/appointment-details';
import { ClientWhatsAppButton } from '@/components/admin/client-whatsapp-button';
import type { getCalendarAppointments } from '@/lib/queries/admin-calendar';
import { businessIsoDate, businessMinutes } from '@/lib/business-time';
import { minutesToTime } from '@/lib/availability/time';
import { appointmentServiceName } from '@/lib/appointment-snapshot';
import type { Locale } from '@/lib/i18n/locale-client';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type Appointment = Awaited<ReturnType<typeof getCalendarAppointments>>[number];

type CalendarDayViewProps = {
  appointments: Appointment[];
  professionals: { id: string; name: string; active: boolean; serviceIds: string[] }[];
  locale: Locale;
};

/**
 * Un turno cancelado desde el panel sigue necesitando que alguien se lo diga
 * a la clienta: no hay envío automático. Antes, al cancelar, la fila salía de
 * activa y se llevaba puesto el único botón que servía para avisarle.
 */
function isCancelled(status: string): boolean {
  return status === 'cancelled_by_staff' || status === 'cancelled_by_client';
}

/**
 * El día, con el mismo riel de horas que Reservas.
 *
 * Antes eran dos maquetas emitidas a la vez —una lista de tarjetas para el
 * teléfono y una tabla de siete columnas para escritorio— con jerarquías
 * distintas entre sí y distintas de Reservas. Tres formas de leer el mismo
 * dato en el mismo panel. Ahora es una sola, compartida con Reservas: la hora
 * como columna vertebral, el tratamiento en la serif, la clienta debajo.
 */
export function CalendarDayView({ appointments, professionals, locale }: CalendarDayViewProps) {
  const { text: t } = getAdminMessages(locale);
  if (appointments.length === 0) {
    return (
      <div className="border border-border bg-surface-solid">
        <EmptyState
          title={t('No hay turnos este día', 'There are no appointments on this day')}
          description={t(
            "Usá 'Nuevo turno' para cargar una reserva manual.",
            "Use 'New appointment' to add a manual booking.",
          )}
        />
      </div>
    );
  }

  // Una sola lectura del reloj para toda la lista: si cada fila leyera la
  // suya, dos turnos consecutivos podrían caer a distinto lado del corte.
  const ahora = new Date();

  return (
    <ul className="divide-y divide-border border border-border bg-surface-solid">
      {appointments.map((appointment) => {
        const isActive = appointment.status === 'pending' || appointment.status === 'confirmed';
        const serviceName = appointmentServiceName(appointment);
        const contact = {
          phone: appointment.client.phone,
          clientFirstName: appointment.client.firstName,
          serviceName,
          dateTimeLabel: `${formatBusinessTime(appointment.startsAt, locale)} – ${formatBusinessTime(appointment.endsAt, locale)}`,
        };

        return (
          <AgendaRow
            key={appointment.id}
            startsAt={appointment.startsAt}
            endsAt={appointment.endsAt}
            serviceName={serviceName}
            status={appointment.status}
            professionalName={appointment.professional.name}
            clientSlot={<ClientName client={appointment.client} />}
            locale={locale}
          >
            <AppointmentAddOns addOns={appointment.addOns} />
            <ClientPhone phone={appointment.client.phone} />
            <AppointmentNotes notes={appointment.notes} locale={locale} />

            {isActive || isCancelled(appointment.status) ? (
              <div className="-ml-2 mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                {isActive ? (
                  <>
                    <AppointmentRowActions
                      appointmentId={appointment.id}
                      status={appointment.status as 'pending' | 'confirmed'}
                      hasStarted={appointment.startsAt <= ahora}
                      contact={contact}
                    />
                    <AppointmentRescheduleTrigger
                      appointmentId={appointment.id}
                      currentProfessionalId={appointment.professionalId}
                      serviceId={appointment.serviceId}
                      professionals={professionals}
                      currentLabel={contact.dateTimeLabel}
                      currentIsoDate={businessIsoDate(appointment.startsAt)}
                      currentTime={minutesToTime(businessMinutes(appointment.startsAt))}
                    />
                  </>
                ) : (
                  <ClientWhatsAppButton intent="cancelled" contact={contact} />
                )}
              </div>
            ) : null}
          </AgendaRow>
        );
      })}
    </ul>
  );
}
