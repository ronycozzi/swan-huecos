'use client';

import { useActionState, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { updateProfessionalAvailability } from '@/lib/actions/admin-schedule';
import { useSaveToast } from '@/lib/hooks/use-save-toast';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { availabilityFingerprint } from '@/lib/schedule-fingerprint';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';
import { weekdayLabel } from '@/lib/weekday-labels';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

type AvailabilityRow = { weekday: number; startsAt: string; endsAt: string };

type ProfessionalAvailabilityFormProps = {
  professionalId: string;
  initial: AvailabilityRow[];
};

export function ProfessionalAvailabilityForm({
  professionalId,
  initial,
}: ProfessionalAvailabilityFormProps) {
  const action = updateProfessionalAvailability.bind(null, professionalId);
  const [error, formAction, isPending] = useActionState(action, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  useSaveToast(isPending, error);
  const byWeekday = new Map(initial.map((row) => [row.weekday, row]));
  const [openDays, setOpenDays] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(WEEKDAYS.map((weekday) => [weekday, byWeekday.has(weekday)])),
  );

  return (
    <form action={formAction} onReset={preventFormResetOnAction} className="flex flex-col gap-4">
      {error ? (
        <ErrorState
          title={t('No pudimos guardar la disponibilidad', 'We could not save availability')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}

      {/* Ver el comentario del formulario de horario general: sin esto, dos
        pestañas abiertas sobre la misma profesional se pisan en silencio. */}
      <input type="hidden" name="baseline" value={availabilityFingerprint(initial)} />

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
                    label={t('Desde', 'From')}
                    type="time"
                    name={`startsAt-${weekday}`}
                    defaultValue={row?.startsAt ?? '09:00'}
                  />
                  <Input
                    label={t('Hasta', 'To')}
                    type="time"
                    name={`endsAt-${weekday}`}
                    defaultValue={row?.endsAt ?? '20:00'}
                  />
                </div>
              ) : (
                <span className="text-sm text-text-secondary">
                  {t('No trabaja', 'Not working')}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending
            ? t('Guardando…', 'Saving…')
            : t('Guardar disponibilidad', 'Save availability')}
        </Button>
      </div>
    </form>
  );
}
