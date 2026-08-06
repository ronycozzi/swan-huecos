'use client';

import { useActionState, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/error-state';
import { rescheduleAppointment } from '@/lib/actions/admin-calendar';

type AppointmentRescheduleTriggerProps = {
  appointmentId: string;
  currentProfessionalId: string;
  professionals: { id: string; name: string }[];
};

export function AppointmentRescheduleTrigger({
  appointmentId,
  currentProfessionalId,
  professionals,
}: AppointmentRescheduleTriggerProps) {
  const [open, setOpen] = useState(false);
  const action = rescheduleAppointment.bind(null, appointmentId);
  const [error, formAction, isPending] = useActionState(action, undefined);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="border border-border-strong px-2.5 py-1 text-xs text-text-primary transition-colors hover:border-champagne-dark"
      >
        Reprogramar
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Reprogramar turno"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button variant="primary" form="reschedule-form" disabled={isPending}>
              {isPending ? 'Guardando…' : 'Confirmar nueva fecha'}
            </Button>
          </>
        }
      >
        <form id="reschedule-form" action={formAction} className="flex flex-col gap-4">
          {error ? <ErrorState title="No pudimos reprogramar" description={error} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nueva fecha" name="date" type="date" required />
            <Input label="Nueva hora" name="time" type="time" required />
          </div>
          <Select label="Profesional" name="professionalId" defaultValue={currentProfessionalId}>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <p className="text-xs text-text-secondary">
            El turno actual se cancela y se crea uno nuevo si el horario está libre.
          </p>
        </form>
      </Modal>
    </>
  );
}
