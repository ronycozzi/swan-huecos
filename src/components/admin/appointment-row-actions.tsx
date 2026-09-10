'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import {
  confirmAppointment,
  markCompleted,
  markNoShow,
  cancelAppointment,
  type AdminAppointmentActionResult,
} from '@/lib/actions/admin-appointments';
import {
  ClientWhatsAppButton,
  type ClientContact,
} from '@/components/admin/client-whatsapp-button';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type AppointmentRowActionsProps = {
  appointmentId: string;
  /** Only 'pending' unlocks "Confirmar" — everything else already offers complete/no-show/cancel. */
  status: 'pending' | 'confirmed';
  /**
   * Si la hora de inicio del turno ya pasó.
   *
   * "Completado" y "No-show" describen algo que ya ocurrió: no se puede haber
   * completado el turno de mañana, y nadie faltó todavía a un turno que no
   * empezó. Aparecían igual en cada fila futura — dos botones inertes de los
   * seis que se apilaban en tres renglones en el teléfono, y el peor par
   * posible para tocar sin querer: los dos liberan el horario, ninguno se
   * deshace desde el panel, y la clienta llega a un turno que ya no existe.
   * Sobre un turno futuro lo correcto es "Cancelar", que sí le deja a la
   * dueña el botón para avisarle.
   */
  hasStarted: boolean;
  /** When present, renders a "WhatsApp" link that opens a prefilled wa.me chat with the client. */
  contact?: ClientContact;
};

export function AppointmentRowActions({
  appointmentId,
  status,
  hasStarted,
  contact,
}: AppointmentRowActionsProps) {
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  /**
   * "Completado" and "No-show" are as irreversible as "Cancelar" and were
   * the only two without a confirmation, sitting in the same wrapped row of
   * small buttons — one mis-tap apart on a phone. Nothing in the codebase
   * writes an appointment back to pending/confirmed: confirmAppointment
   * matches only 'pending', rescheduling refuses a non-active turno, and the
   * availability engine counts only active statuses, so the slot is released
   * the instant either is pressed and another client can take it. Tapping
   * "No-show" on tomorrow's 15:00 by accident loses the turno, and the
   * client arrives to nothing.
   */
  const [pendingOutcome, setPendingOutcome] = useState<'completed' | 'no_show' | null>(null);
  /**
   * El último desenlace elegido, que sobrevive al cierre.
   *
   * El Modal se desvanece en 250ms y el título salía de `pendingOutcome`, que
   * se pone en null al confirmar o cancelar: durante ese cuarto de segundo el
   * diálogo cambiaba de "¿Marcar como no-show?" a "¿Marcar el turno como
   * completado?" y el botón pasaba de rojo a neutro. La dueña ve, al
   * cancelar, un diálogo que dice otra cosa.
   */
  const [lastOutcome, setLastOutcome] = useState<'completed' | 'no_show'>('completed');
  if (pendingOutcome && pendingOutcome !== lastOutcome) setLastOutcome(pendingOutcome);
  const outcome = pendingOutcome ?? lastOutcome;
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();
  const { text: t } = getAdminMessages(useLocale());

  function runAction(
    action: (id: string) => Promise<AdminAppointmentActionResult>,
    successMessage: string,
  ) {
    startTransition(async () => {
      try {
        const result = await action(appointmentId);
        if (result.ok) {
          showToast({ tone: 'success', message: successMessage });
          return;
        }
        showToast({
          tone: 'danger',
          message:
            result.reason === 'not_started'
              ? t(
                  'Este turno todavía no empezó. Si no se va a hacer, usá “Cancelar”: el horario queda libre y te dejamos el botón para avisarle.',
                  'This appointment has not started yet. If it will not happen, use “Cancel”: the time becomes available and we will show a button to notify the client.',
                )
              : t(
                  'Este turno ya no está pendiente/confirmado — probablemente otra persona ya lo actualizó.',
                  'This appointment is no longer pending/confirmed — someone else probably updated it.',
                ),
        });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos actualizar el turno. Revisá tu conexión y probá de nuevo.',
            'We could not update the appointment. Check your connection and try again.',
          ),
        });
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {contact ? <ClientWhatsAppButton contact={contact} /> : null}
      {status === 'pending' ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          tone="champagne"
          disabled={isPending}
          onClick={() =>
            runAction(
              confirmAppointment,
              t(
                'Turno confirmado. Avisale vos a la clienta.',
                'Appointment confirmed. Remember to notify the client.',
              ),
            )
          }
        >
          {t('Confirmar', 'Confirm')}
        </Button>
      ) : null}
      {hasStarted ? (
        <>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            tone="success"
            disabled={isPending}
            onClick={() => setPendingOutcome('completed')}
          >
            {t('Completado', 'Completed')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            tone="warning"
            disabled={isPending}
            onClick={() => setPendingOutcome('no_show')}
          >
            {t('No-show', 'No-show')}
          </Button>
        </>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        tone="danger"
        disabled={isPending}
        onClick={() => setConfirmCancelOpen(true)}
      >
        {t('Cancelar', 'Cancel')}
      </Button>

      <ConfirmDialog
        open={pendingOutcome !== null}
        title={
          outcome === 'no_show'
            ? t('¿Marcar como no-show?', 'Mark as no-show?')
            : t('¿Marcar el turno como completado?', 'Mark appointment as completed?')
        }
        description={
          outcome === 'no_show'
            ? t(
                'Queda registrado que la clienta no asistió, el horario vuelve a estar disponible, y no se puede volver atrás desde el panel.',
                'This records that the client did not attend, makes the time available again, and cannot be undone from the panel.',
              )
            : t(
                'El turno sale de la agenda activa y el horario vuelve a estar disponible. No se puede volver atrás desde el panel.',
                'The appointment leaves the active agenda and the time becomes available again. This cannot be undone from the panel.',
              )
        }
        confirmLabel={
          outcome === 'no_show'
            ? t('Sí, no asistió', 'Yes, did not attend')
            : t('Sí, completado', 'Yes, completed')
        }
        cancelLabel={t('Cancelar', 'Cancel')}
        tone={outcome === 'no_show' ? 'danger' : 'default'}
        loading={isPending}
        onConfirm={() => {
          if (pendingOutcome === 'no_show') {
            runAction(
              markNoShow,
              t('Turno marcado como no-show.', 'Appointment marked as no-show.'),
            );
          } else {
            runAction(
              markCompleted,
              t('Turno marcado como completado.', 'Appointment marked as completed.'),
            );
          }
          setPendingOutcome(null);
        }}
        onCancel={() => setPendingOutcome(null)}
      />

      <ConfirmDialog
        open={confirmCancelOpen}
        title={t('¿Cancelar esta reserva?', 'Cancel this booking?')}
        // Decirlo, y no dejar que se sobreentienda: no hay envío automático a
        // la clienta (ver client-whatsapp-button.tsx). El texto anterior —"la
        // clienta va a quedar con el turno cancelado"— se leía como que el
        // sistema se encargaba, y la clienta llegaba igual al día siguiente.
        description={t(
          'El horario vuelve a estar disponible y no se puede deshacer. Ojo: no le avisamos automáticamente a la clienta — después de cancelar te dejamos el botón para escribirle por WhatsApp.',
          'The time becomes available again and this cannot be undone. Note: we do not notify the client automatically — after cancelling, we show a WhatsApp button so you can message them.',
        )}
        confirmLabel={t('Sí, cancelar', 'Yes, cancel')}
        cancelLabel={t('Cancelar', 'Cancel')}
        tone="danger"
        loading={isPending}
        onConfirm={() => {
          runAction(
            cancelAppointment,
            t(
              'Turno cancelado. Acordate de avisarle a la clienta.',
              'Appointment cancelled. Remember to notify the client.',
            ),
          );
          setConfirmCancelOpen(false);
        }}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </div>
  );
}
