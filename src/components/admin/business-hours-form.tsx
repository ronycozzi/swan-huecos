'use client';

import { useActionState, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { updateBusinessHours } from '@/lib/actions/admin-schedule';
import { useSaveToast } from '@/lib/hooks/use-save-toast';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { businessHoursFingerprint } from '@/lib/schedule-fingerprint';
import {
  ConfirmAffectedNotice,
  isConfirmationRequest,
} from '@/components/admin/confirm-affected-notice';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';
import { weekdayLabel } from '@/lib/weekday-labels';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

type BusinessHoursRow = { weekday: number; opensAt: string; closesAt: string };

export function BusinessHoursForm({ initial }: { initial: BusinessHoursRow[] }) {
  const [error, formAction, isPending] = useActionState(updateBusinessHours, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  // Un pedido de confirmación NO es un guardado: sin esto, el toast verde
  // salía igual y contradecía al cartel que estaba pidiendo confirmar.
  useSaveToast(isPending, error);
  const byWeekday = new Map(initial.map((row) => [row.weekday, row]));
  const [openDays, setOpenDays] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(WEEKDAYS.map((weekday) => [weekday, byWeekday.has(weekday)])),
  );

  return (
    <form action={formAction} onReset={preventFormResetOnAction} className="flex flex-col gap-4">
      {isConfirmationRequest(error) ? (
        <ConfirmAffectedNotice message={error!} disabled={isPending} />
      ) : error ? (
        <ErrorState
          title={t('No pudimos guardar el horario', 'We could not save the hours')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}

      {/* Estado con el que se renderizó esta pantalla. El servidor lo compara
        con el de la base antes de reemplazar la grilla entera, así una
        pestaña vieja no pisa en silencio lo que se cambió en otra. */}
      <input type="hidden" name="baseline" value={businessHoursFingerprint(initial)} />

      <div className="flex flex-col divide-y divide-border border border-border">
        {WEEKDAYS.map((weekday) => {
          const row = byWeekday.get(weekday);
          const isOpen = openDays[weekday];
          return (
            <div key={weekday} className="flex flex-wrap items-center gap-5 p-4">
              <div className="w-36 shrink-0">
                <Checkbox
                  label={weekdayLabel(weekday, locale)}
                  name={`open-${weekday}`}
                  defaultChecked={isOpen}
                  onChange={(e) =>
                    setOpenDays((current) => ({ ...current, [weekday]: e.target.checked }))
                  }
                />
              </div>
              {isOpen ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    label={t('Abre', 'Opens')}
                    type="time"
                    name={`opensAt-${weekday}`}
                    defaultValue={row?.opensAt ?? '09:00'}
                  />
                  <Input
                    label={t('Cierra', 'Closes')}
                    type="time"
                    name={`closesAt-${weekday}`}
                    defaultValue={row?.closesAt ?? '20:00'}
                  />
                </div>
              ) : (
                <span className="text-sm text-text-secondary">{t('Cerrado', 'Closed')}</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending
            ? t('Guardando…', 'Saving…')
            : t('Guardar horario general', 'Save general hours')}
        </Button>
      </div>
    </form>
  );
}
