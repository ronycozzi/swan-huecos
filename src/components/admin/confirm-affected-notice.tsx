'use client';

import { Button } from '@/components/ui/button';
import { NEEDS_CONFIRMATION_PREFIX } from '@/lib/schedule-impact';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

/**
 * El aviso de "esto deja turnos ya reservados afuera", con su salida.
 *
 * No es un error: el guardado es válido y puede ser exactamente lo que la
 * dueña quiere. Lo que faltaba era decírselo ANTES, con el número, en vez de
 * mostrarle un cartel verde de "Cambios guardados" mientras tres clientas
 * seguían agendadas para un día que acababa de cerrar.
 *
 * Por eso se renderiza distinto de un `ErrorState` —tono de advertencia, no
 * de falla— y trae el botón que reenvía el mismo formulario con el campo de
 * confirmación puesto.
 */
export function isConfirmationRequest(message: string | undefined): boolean {
  return Boolean(message?.startsWith(NEEDS_CONFIRMATION_PREFIX));
}

export function ConfirmAffectedNotice({
  message,
  disabled,
}: {
  message: string;
  disabled?: boolean;
}) {
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  return (
    <div className="border border-warning/40 bg-warning-surface px-4 py-3.5">
      <p className="font-body text-sm font-semibold text-warning">
        {t('Ojo antes de guardar', 'Review before saving')}
      </p>
      <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-text-primary">
        {localizeAdminActionError(message.slice(NEEDS_CONFIRMATION_PREFIX.length), locale)}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {/* Un campo con `value` fijo dentro del mismo formulario: al enviarlo
            desde acá, la acción recibe la confirmación y no vuelve a
            preguntar. No es un checkbox que se pueda dejar tildado por
            accidente para la próxima vez. */}
        <Button
          type="submit"
          name="confirmAffected"
          value="on"
          variant="secondary"
          size="sm"
          tone="warning"
          disabled={disabled}
        >
          {t('Guardar igual', 'Save anyway')}
        </Button>
        <a
          href="/admin/calendario"
          className="font-body text-sm text-champagne-dark underline-offset-4 hover:underline"
        >
          {t('Ver el calendario', 'View calendar')}
        </a>
      </div>
    </div>
  );
}
