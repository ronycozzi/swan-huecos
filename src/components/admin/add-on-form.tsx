'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

export type AddOnFormValues = {
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  active: boolean;
  displayOrder: number;
  serviceIds: string[];
  /** ISO del updatedAt de la fila que se está editando; ausente al crear. */
  updatedAt?: string;
};

export const EMPTY_ADD_ON_FORM: AddOnFormValues = {
  name: '',
  description: null,
  price: 0,
  durationMinutes: 0,
  active: true,
  displayOrder: 0,
  serviceIds: [],
};

type ServiceOption = { id: string; name: string; active: boolean };

export function AddOnForm({
  action,
  initial,
  services,
  submitLabel,
}: {
  action: (state: string | undefined, formData: FormData) => Promise<string | undefined>;
  initial: AddOnFormValues;
  services: ServiceOption[];
  submitLabel: string;
}) {
  const [error, formAction, pending] = useActionState(action, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  return (
    <form action={formAction} onReset={preventFormResetOnAction} className="flex flex-col gap-6">
      {/* Sello de la versión que se está editando. Sin él, guardar desde
        una pestaña vieja pisaba en silencio lo que se hubiera cambiado en
        otra — incluida la lista de servicios asignados. */}
      {initial.updatedAt ? (
        <input type="hidden" name="baselineUpdatedAt" value={initial.updatedAt} />
      ) : null}
      {error ? (
        <ErrorState
          title={t('No pudimos guardar el adicional', 'We could not save the add-on')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={t('Nombre', 'Name')}
          name="name"
          required
          maxLength={120}
          defaultValue={initial.name}
        />
        <Input
          label={t('Precio', 'Price')}
          name="price"
          type="number"
          min={0}
          max={99999999.99}
          step="0.01"
          required
          defaultValue={initial.price}
        />
        <Input
          label={t('Minutos que suma al turno', 'Minutes added to the appointment')}
          name="durationMinutes"
          type="number"
          min={0}
          max={480}
          step={1}
          required
          defaultValue={initial.durationMinutes}
          hint={t(
            'Cuánto alarga el turno cuando la clienta lo agrega. 0 si no cambia la duración.',
            'How much the appointment is extended when a client selects it. Use 0 when duration does not change.',
          )}
        />
      </div>
      <Textarea
        label={t('Descripción breve (opcional)', 'Short description (optional)')}
        name="description"
        maxLength={300}
        rows={3}
        defaultValue={initial.description ?? ''}
      />
      <Input
        label={t('Orden de visualización', 'Display order')}
        name="displayOrder"
        type="number"
        min={-100000}
        max={100000}
        defaultValue={initial.displayOrder}
        hint={t('Menor número aparece primero.', 'Lower numbers appear first.')}
      />
      <Checkbox label={t('Activo', 'Active')} name="active" defaultChecked={initial.active} />
      <fieldset className="border-t border-border pt-5">
        <legend className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
          {t('Disponible para estos servicios', 'Available for these services')}
        </legend>
        <p className="mt-2 text-sm text-text-secondary">
          {t(
            'Solo aparece en el presupuesto de los servicios seleccionados.',
            'It only appears in the quote for the selected services.',
          )}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {services.map((service) => (
            <Checkbox
              key={service.id}
              name="serviceIds"
              value={service.id}
              label={service.name}
              defaultChecked={initial.serviceIds.includes(service.id)}
              disabled={!service.active}
            />
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/adicionales" variant="secondary">
          {t('Cancelar', 'Cancel')}
        </Button>
        <Button variant="primary" disabled={pending}>
          {pending ? t('Guardando…', 'Saving…') : submitLabel}
        </Button>
      </div>
    </form>
  );
}
