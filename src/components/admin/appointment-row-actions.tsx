'use client';

import { useState, useTransition } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import {
  confirmAppointment,
  markCompleted,
  markNoShow,
  cancelAppointment,
} from '@/lib/actions/admin-appointments';
import { buildWhatsAppLink } from '@/lib/whatsapp';

type AppointmentRowActionsProps = {
  appointmentId: string;
  /** Only 'pending' unlocks "Confirmar" — everything else already offers complete/no-show/cancel. */
  status: 'pending' | 'confirmed';
  /** When present, renders a "WhatsApp" link that opens a prefilled wa.me chat with the client. */
  contact?: {
    phone: string;
    clientFirstName: string;
    serviceName: string;
    dateTimeLabel: string;
  };
};

export function AppointmentRowActions({ appointmentId, status, contact }: AppointmentRowActionsProps) {
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();

  function runAction(action: (id: string) => Promise<void>, successMessage: string) {
    startTransition(async () => {
      await action(appointmentId);
      showToast({ tone: 'success', message: successMessage });
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {contact ? (
        <a
          href={buildWhatsAppLink(
            contact.phone,
            `Hola ${contact.clientFirstName}! Te escribimos de Swan Estética por tu turno de ${contact.serviceName} el ${contact.dateTimeLabel}.`,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="border border-border px-2.5 py-1 text-xs text-text-secondary transition-colors hover:border-champagne-dark hover:text-champagne-dark"
        >
          WhatsApp
        </a>
      ) : null}
      {status === 'pending' ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => runAction(confirmAppointment, 'Reserva confirmada.')}
          className="border border-champagne-dark/40 px-2.5 py-1 text-xs text-champagne-dark transition-colors hover:bg-champagne-soft disabled:pointer-events-none disabled:opacity-50"
        >
          Confirmar
        </button>
      ) : null}
      <button
        type="button"
        disabled={isPending}
        onClick={() => runAction(markCompleted, 'Turno marcado como completado.')}
        className="border border-success/40 px-2.5 py-1 text-xs text-success transition-colors hover:bg-success-surface disabled:pointer-events-none disabled:opacity-50"
      >
        Completado
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => runAction(markNoShow, 'Turno marcado como no-show.')}
        className="border border-warning/40 px-2.5 py-1 text-xs text-warning transition-colors hover:bg-warning-surface disabled:pointer-events-none disabled:opacity-50"
      >
        No-show
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => setConfirmCancelOpen(true)}
        className="border border-danger/40 px-2.5 py-1 text-xs text-danger transition-colors hover:bg-danger-surface disabled:pointer-events-none disabled:opacity-50"
      >
        Cancelar
      </button>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="¿Cancelar esta reserva?"
        description="La clienta va a quedar con el turno cancelado y el horario vuelve a estar disponible. Esta acción no se puede deshacer."
        confirmLabel="Sí, cancelar"
        tone="danger"
        loading={isPending}
        onConfirm={() => {
          runAction(cancelAppointment, 'Reserva cancelada.');
          setConfirmCancelOpen(false);
        }}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </div>
  );
}
