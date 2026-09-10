'use client';

import { useActionState, useId, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/error-state';
import { rescheduleAppointment } from '@/lib/actions/admin-calendar';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type AppointmentRescheduleTriggerProps = {
  appointmentId: string;
  currentProfessionalId: string;
  serviceId: string;
  professionals: { id: string; name: string; active: boolean; serviceIds: string[] }[];
  /**
   * Cuándo es el turno HOY, ya formateado en la zona del negocio.
   *
   * El modal abría con "Nueva fecha" y "Nueva hora" vacíos y sin ninguna
   * referencia de cuándo era el turno que se está moviendo: si la dueña venía
   * scrolleando, el dato ya no estaba en pantalla. Tipeaba una hora a ojo,
   * recibía "Ese horario ya está ocupado", probaba otra, y otra.
   */
  currentLabel: string;
  /** La fecha actual como YYYY-MM-DD, para arrancar el campo ahí y no en blanco. */
  currentIsoDate: string;
  /** La hora actual como HH:MM. */
  currentTime: string;
};

export function AppointmentRescheduleTrigger({
  appointmentId,
  currentProfessionalId,
  serviceId,
  professionals,
  currentLabel,
  currentIsoDate,
  currentTime,
}: AppointmentRescheduleTriggerProps) {
  const [open, setOpen] = useState(false);
  const action = rescheduleAppointment.bind(null, appointmentId);
  const [error, formAction, isPending] = useActionState(action, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  // Modal/Drawer stay permanently mounted now (see modal.tsx) — with the
  // mobile card list and desktop table both rendering their own instance of
  // this trigger for every appointment, a static "reschedule-form" id meant
  // every one of them shared the same id. `<Button form="reschedule-form">`
  // resolves via the first matching id in DOCUMENT order, not the one
  // inside the same modal — so submitting looked like it did nothing
  // (wrong, usually empty, form actually submitted) with no visible error
  // in the modal the admin was actually looking at.
  const formId = useId();

  // Only active professionals who actually perform this appointment's
  // service are real reassignment targets — picking one who doesn't offer
  // the service used to be possible and would fail server-side with a
  // misleading "horario ocupado" message that has nothing to do with the
  // real reason (see Phase 2 follow-up audit + the "otra pasada" bug hunt
  // that found the engine itself never checked this either). The
  // currently-assigned professional stays in the list even if they've
  // since been deactivated, so `defaultValue` below always matches a real
  // option instead of silently falling back to whichever option is first.
  const selectableProfessionals = professionals.filter(
    (p) => (p.active && p.serviceIds.includes(serviceId)) || p.id === currentProfessionalId,
  );

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {t('Reprogramar', 'Reschedule')}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('Reprogramar turno', 'Reschedule appointment')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('Cancelar', 'Cancel')}
            </Button>
            <Button variant="primary" form={formId} disabled={isPending}>
              {isPending
                ? t('Guardando…', 'Saving…')
                : t('Confirmar nueva fecha', 'Confirm new date')}
            </Button>
          </>
        }
      >
        {/* The conflict error is the EXPECTED outcome here, not an edge
            case — reprogramar is exactly the operation that collides with
            an existing turno. Without this guard React 19's blanket
            post-submit reset wiped the date and time on "Ese horario ya
            está ocupado" (neither field has a defaultValue) and reverted
            the professional, so the operator had to re-enter everything to
            try the next slot, over and over. Success redirects, so nothing
            depends on the automatic reset. */}
        <form
          id={formId}
          action={formAction}
          onReset={preventFormResetOnAction}
          className="flex flex-col gap-4"
        >
          {error ? (
            <ErrorState
              title={t('No pudimos reprogramar', 'We could not reschedule')}
              description={localizeAdminActionError(error, locale)}
            />
          ) : null}
          <p className="border border-border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-secondary">
            {t('Turno actual:', 'Current appointment:')}{' '}
            <span className="font-mono tabular-nums text-text-primary">{currentLabel}</span>
          </p>
          {/* Arrancan en el valor actual, no en blanco: mover un turno media
              hora era volver a tipear la fecha entera. */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('Nueva fecha', 'New date')}
              name="date"
              type="date"
              defaultValue={currentIsoDate}
              required
            />
            <Input
              label={t('Nueva hora', 'New time')}
              name="time"
              type="time"
              defaultValue={currentTime}
              required
            />
          </div>
          <Select
            label={t('Profesional', 'Professional')}
            name="professionalId"
            defaultValue={currentProfessionalId}
          >
            {selectableProfessionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.active ? p.name : `${p.name} (${t('inactiva', 'inactive')})`}
              </option>
            ))}
          </Select>
          <p className="text-xs text-text-secondary">
            {t(
              'El turno actual se cancela y se crea uno nuevo si el horario está libre.',
              'The current appointment is cancelled and a new one is created if the time is available.',
            )}
          </p>
        </form>
      </Modal>
    </>
  );
}
