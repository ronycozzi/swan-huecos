'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';

import { Button, buttonClasses } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import {
  toggleProfessionalActive,
  toggleProfessionalVisible,
} from '@/lib/actions/admin-professionals';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type ProfessionalRowActionsProps = {
  professionalId: string;
  active: boolean;
  visibleOnLanding: boolean;
  /** Turnos pending/confirmed a futuro — desactivar no los toca ni los
   * reasigna, así que hay que avisarlo antes en vez de solo apagar el
   * toggle en silencio (ver seguimiento de la auditoría de Fase 2). */
  futureAppointmentCount: number;
};

export function ProfessionalRowActions({
  professionalId,
  active,
  visibleOnLanding,
  futureAppointmentCount,
}: ProfessionalRowActionsProps) {
  const [isPending, startTransition] = useTransition();
  const [confirmDeactivateOpen, setConfirmDeactivateOpen] = useState(false);
  const showToast = useToast();
  const { text: t } = getAdminMessages(useLocale());

  function runToggleActive() {
    startTransition(async () => {
      try {
        await toggleProfessionalActive(professionalId, !active);
        showToast({
          tone: 'success',
          message: !active
            ? t('Profesional activada.', 'Professional activated.')
            : t('Profesional desactivada.', 'Professional deactivated.'),
        });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos cambiar el estado de la profesional. Probá de nuevo.',
            'We could not change the professional status. Try again.',
          ),
        });
      }
    });
  }

  function toggleActive() {
    if (active && futureAppointmentCount > 0) {
      setConfirmDeactivateOpen(true);
      return;
    }
    runToggleActive();
  }

  function toggleVisible() {
    startTransition(async () => {
      try {
        await toggleProfessionalVisible(professionalId, !visibleOnLanding);
        showToast({
          tone: 'success',
          message: !visibleOnLanding
            ? t(
                'Ahora aparece en el listado de profesionales.',
                'It now appears in the professionals list.',
              )
            : t(
                'Ya no aparece en el listado de profesionales. Sigue disponible para reservar.',
                'It no longer appears in the professionals list. It is still available to book.',
              ),
        });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos cambiar la visibilidad. Probá de nuevo.',
            'We could not change visibility. Try again.',
          ),
        });
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/admin/profesionales/${professionalId}`}
        className={buttonClasses({ size: 'sm' })}
      >
        {t('Editar', 'Edit')}
      </Link>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        tone="champagne"
        disabled={isPending}
        onClick={toggleVisible}
      >
        {visibleOnLanding
          ? t('Ocultar del listado', 'Hide from list')
          : t('Mostrar en listado', 'Show in list')}
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        tone="danger"
        disabled={isPending}
        onClick={toggleActive}
      >
        {active ? t('Desactivar', 'Deactivate') : t('Activar', 'Activate')}
      </Button>

      <ConfirmDialog
        open={confirmDeactivateOpen}
        title={t('¿Desactivar esta profesional?', 'Deactivate this professional?')}
        description={
          futureAppointmentCount === 1
            ? t(
                'Tiene 1 turno activo a futuro. Desactivarla no lo cancela — solo deja de ofrecerla para reservas nuevas.',
                'They have 1 future active appointment. Deactivating them does not cancel it — it only stops offering them for new bookings.',
              )
            : t(
                `Tiene ${futureAppointmentCount} turnos activos a futuro. Desactivarla no los cancela — solo deja de ofrecerla para reservas nuevas.`,
                `They have ${futureAppointmentCount} future active appointments. Deactivating them does not cancel them — it only stops offering them for new bookings.`,
              )
        }
        confirmLabel={t('Sí, desactivar', 'Yes, deactivate')}
        cancelLabel={t('Cancelar', 'Cancel')}
        tone="danger"
        loading={isPending}
        onConfirm={() => {
          runToggleActive();
          setConfirmDeactivateOpen(false);
        }}
        onCancel={() => setConfirmDeactivateOpen(false)}
      />
    </div>
  );
}
