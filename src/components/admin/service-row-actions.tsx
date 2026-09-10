'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';

import { Button, buttonClasses } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { toggleServiceActive, toggleServiceFeatured } from '@/lib/actions/admin-services';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type ServiceRowActionsProps = {
  serviceId: string;
  active: boolean;
  featured: boolean;
  /** Turnos pending/confirmed a futuro para este servicio — ver la misma
   * salvaguarda en professional-row-actions.tsx. */
  futureAppointmentCount: number;
};

export function ServiceRowActions({
  serviceId,
  active,
  featured,
  futureAppointmentCount,
}: ServiceRowActionsProps) {
  const [isPending, startTransition] = useTransition();
  const [confirmDeactivateOpen, setConfirmDeactivateOpen] = useState(false);
  const showToast = useToast();
  const { text: t } = getAdminMessages(useLocale());

  function runToggleActive() {
    startTransition(async () => {
      try {
        await toggleServiceActive(serviceId, !active);
        showToast({
          tone: 'success',
          message: !active
            ? t('Servicio activado.', 'Service activated.')
            : t('Servicio desactivado.', 'Service deactivated.'),
        });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos cambiar el estado del servicio. Probá de nuevo.',
            'We could not change the service status. Try again.',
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

  function toggleFeatured() {
    startTransition(async () => {
      try {
        await toggleServiceFeatured(serviceId, !featured);
        showToast({
          tone: 'success',
          message: !featured
            ? t('Servicio destacado.', 'Service featured.')
            : t('Servicio ya no está destacado.', 'Service is no longer featured.'),
        });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos cambiar el destacado. Probá de nuevo.',
            'We could not change the featured state. Try again.',
          ),
        });
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link href={`/admin/servicios/${serviceId}`} className={buttonClasses({ size: 'sm' })}>
        {t('Editar', 'Edit')}
      </Link>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        tone="champagne"
        disabled={isPending}
        onClick={toggleFeatured}
      >
        {featured ? t('Quitar destacado', 'Remove featured') : t('Destacar', 'Feature')}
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
        title={t('¿Desactivar este servicio?', 'Deactivate this service?')}
        description={
          futureAppointmentCount === 1
            ? t(
                'Tiene 1 turno activo a futuro. Desactivarlo no lo cancela — solo deja de ofrecerlo para reservas nuevas.',
                'It has 1 future active appointment. Deactivating it does not cancel it — it only stops offering it for new bookings.',
              )
            : t(
                `Tiene ${futureAppointmentCount} turnos activos a futuro. Desactivarlo no los cancela — solo deja de ofrecerlo para reservas nuevas.`,
                `It has ${futureAppointmentCount} future active appointments. Deactivating it does not cancel them — it only stops offering it for new bookings.`,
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
