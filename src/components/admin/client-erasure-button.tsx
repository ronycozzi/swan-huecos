'use client';

import { useState, useTransition } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { eraseClientData } from '@/lib/actions/admin-clients';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

/**
 * El botón que ejercita el derecho al borrado que promete /privacidad.
 *
 * La escena real: llega un mensaje al WhatsApp del salón que dice "borrame
 * mis datos". La dueña busca a la persona en Reservas —por nombre, teléfono o
 * código, que para eso está el buscador— y desde ahí lo resuelve.
 *
 * En la fila va al pie, en el peso visual más bajo de todos, al lado del
 * código de reserva: no es un botón de acción, es un enlace administrativo.
 * Antes era un `Button variant="ghost"`, que en este sistema es un llamado a
 * la acción con flecha que además ignora la escala de tamaños — o sea, lo más
 * ruidoso de la fila era la única acción irreversible que casi nunca se usa.
 *
 * Actúa sobre la PERSONA, no sobre la fila: borra sus datos en todos sus
 * turnos, no sólo en el que se está mirando. El diálogo lo dice con el número
 * exacto, porque una acción irreversible que actúa sobre más de lo que se ve
 * en pantalla es la peor clase de sorpresa.
 */
export function ClientErasureButton({
  clientId,
  clientName,
  appointmentCount,
}: {
  clientId: string;
  clientName: string;
  /** Cuántos turnos tiene esta persona en total, no en esta pantalla. */
  appointmentCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();
  const { text: t } = getAdminMessages(useLocale());

  const turnos =
    appointmentCount === 1
      ? t('su turno', 'their appointment')
      : t(`sus ${appointmentCount} turnos`, `their ${appointmentCount} appointments`);

  return (
    <>
      <button
        type="button"
        disabled={isPending}
        onClick={() => setOpen(true)}
        className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-text-secondary/60 underline decoration-dotted underline-offset-4 transition-colors hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? t('Borrando…', 'Erasing…') : t('Borrar sus datos', 'Erase their data')}
      </button>

      <ConfirmDialog
        open={open}
        title={t(`¿Borrar los datos de ${clientName}?`, `Erase ${clientName}'s data?`)}
        description={t(
          `Se borran su nombre, teléfono, email y las observaciones que haya escrito, en ${turnos}. Los turnos quedan en la agenda sin nombre, para tus registros. No se puede deshacer, y si vuelve a reservar va a entrar como una clienta nueva.`,
          `This erases their name, phone, email, and any notes they wrote in ${turnos}. The appointments stay in the agenda without a name for your records. This cannot be undone, and if they book again they will be treated as a new client.`,
        )}
        confirmLabel={t('Sí, borrar sus datos', 'Yes, erase their data')}
        cancelLabel={t('Cancelar', 'Cancel')}
        tone="danger"
        loading={isPending}
        onConfirm={() => {
          setOpen(false);
          startTransition(async () => {
            try {
              const result = await eraseClientData(clientId);
              if (result.ok) {
                showToast({
                  tone: 'success',
                  message: t(
                    'Datos borrados. Los turnos quedan sin nombre en la agenda.',
                    'Data erased. The appointments remain unnamed in the agenda.',
                  ),
                });
                return;
              }
              showToast({
                tone: result.reason === 'already_erased' ? 'warning' : 'danger',
                message:
                  result.reason === 'already_erased'
                    ? t(
                        'Los datos de esta persona ya estaban borrados.',
                        'This person’s data was already erased.',
                      )
                    : t(
                        'No pudimos borrar los datos. Recargá la página y probá de nuevo.',
                        'We could not erase the data. Refresh the page and try again.',
                      ),
              });
            } catch {
              showToast({
                tone: 'danger',
                message: t(
                  'No pudimos borrar los datos. Revisá tu conexión y probá de nuevo.',
                  'We could not erase the data. Check your connection and try again.',
                ),
              });
            }
          });
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
