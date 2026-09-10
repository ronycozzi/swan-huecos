'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { deleteException } from '@/lib/actions/admin-schedule';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export function ExceptionRowDelete({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();
  const { text: t } = getAdminMessages(useLocale());

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        tone="danger"
        onClick={() => setOpen(true)}
      >
        {t('Eliminar', 'Delete')}
      </Button>

      <ConfirmDialog
        open={open}
        title={t('¿Eliminar esta excepción?', 'Delete this exception?')}
        description={t(
          'La fecha vuelve a regirse por el horario habitual.',
          'The date will follow the usual hours again.',
        )}
        confirmLabel={t('Sí, eliminar', 'Yes, delete')}
        cancelLabel={t('Cancelar', 'Cancel')}
        tone="danger"
        loading={isPending}
        onConfirm={() => {
          startTransition(async () => {
            try {
              await deleteException(id);
              showToast({
                tone: 'success',
                message: t('Excepción eliminada.', 'Exception deleted.'),
              });
            } catch {
              // Without this the rejection escapes the transition and React
              // rethrows it into the admin error boundary, blanking the page.
              // The realistic trigger is another session (or a second tab)
              // having already deleted this row.
              showToast({
                tone: 'danger',
                message: t(
                  'No pudimos eliminar la excepción. Puede que ya no exista — recargá la página.',
                  'We could not delete the exception. It may no longer exist — refresh the page.',
                ),
              });
            }
          });
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
