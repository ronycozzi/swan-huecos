'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorState } from '@/components/ui/error-state';
import { ImageUploadField } from '@/components/admin/image-upload-field';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

export type ServiceFormValues = {
  name: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  benefits: string[];
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  price: number | null;
  priceVisible: boolean;
  mode: 'individual' | 'group';
  capacity: number | null;
  confirmationMode: 'automatic' | 'manual';
  active: boolean;
  featured: boolean;
  image: string | null;
  displayOrder: number;
  professionalIds: string[];
};

export const EMPTY_SERVICE_FORM: ServiceFormValues = {
  name: '',
  category: '',
  shortDescription: '',
  fullDescription: '',
  benefits: [],
  durationMinutes: 60,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 0,
  price: null,
  priceVisible: false,
  mode: 'individual',
  capacity: null,
  confirmationMode: 'automatic',
  active: true,
  featured: false,
  image: null,
  displayOrder: 0,
  professionalIds: [],
};

type ServiceFormProps = {
  action: (prevState: string | undefined, formData: FormData) => Promise<string | undefined>;
  initial: ServiceFormValues;
  professionals: { id: string; name: string; specialty: string | null }[];
  submitLabel: string;
  /** Only set from the "nuevo" page — overrides `initial.displayOrder`
   * (always 0 on `EMPTY_SERVICE_FORM`) with the real next-in-line value.
   * Passed as a separate plain number instead of spreading/overriding
   * `EMPTY_SERVICE_FORM` on the server: that constant is exported from this
   * `'use client'` module, and spreading a client-module export inside a
   * Server Component reads through its RSC reference rather than the real
   * object, silently dropping every other field (reproduced: `initial.
   * professionalIds` came through as `undefined`, crashing this component). */
  suggestedDisplayOrder?: number;
  /** Edit pages only: the record's `updatedAt` (ISO) at render time. The
   * update action compares it against the row's current value and rejects
   * the save si otra sesión guardó en el medio — sin esto, el formulario
   * viejo pisaba todos los campos con su snapshot (last-write-wins) e
   * incluso re-derivaba el slug desde un nombre obsoleto. */
  baselineUpdatedAt?: string;
};

export function ServiceForm({
  action,
  initial,
  professionals,
  submitLabel,
  suggestedDisplayOrder,
  baselineUpdatedAt,
}: ServiceFormProps) {
  const [error, formAction, isPending] = useActionState(action, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  const [mode, setMode] = useState(initial.mode);
  // Checkboxes stay uncontrolled (defaultChecked) — this count only mirrors
  // them to drive the "unbookable" warning below. A service saved with no
  // professionals checked passes validation but the availability engine
  // then returns zero slots for it on every date, forever, with nothing
  // else in the admin ever surfacing why.
  const [professionalCount, setProfessionalCount] = useState(initial.professionalIds.length);
  const [imageUploading, setImageUploading] = useState(false);

  return (
    <form action={formAction} onReset={preventFormResetOnAction} className="flex flex-col gap-8">
      {error ? (
        <ErrorState
          title={t('No pudimos guardar el servicio', 'We could not save the service')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}
      {baselineUpdatedAt ? (
        <input type="hidden" name="baselineUpdatedAt" value={baselineUpdatedAt} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label={t('Nombre', 'Name')}
          name="name"
          required
          maxLength={120}
          defaultValue={initial.name}
        />
        <Input
          label={t('Categoría', 'Category')}
          name="category"
          required
          maxLength={80}
          defaultValue={initial.category}
        />
      </div>

      <Textarea
        label={t('Descripción corta', 'Short description')}
        name="shortDescription"
        required
        maxLength={400}
        rows={2}
        hint={t(
          'Se muestra en la tarjeta cerrada del servicio en la landing.',
          'This appears on the collapsed service card on the landing page.',
        )}
        defaultValue={initial.shortDescription}
      />

      <Textarea
        label={t('Descripción completa', 'Full description')}
        name="fullDescription"
        required
        maxLength={4000}
        rows={4}
        hint={t(
          'Se muestra al expandir la tarjeta del servicio.',
          'This appears when the service card is expanded.',
        )}
        defaultValue={initial.fullDescription}
      />

      <Textarea
        label={t('Beneficios', 'Benefits')}
        name="benefits"
        rows={4}
        maxLength={9000}
        hint={t('Uno por línea.', 'One per line.')}
        defaultValue={initial.benefits.join('\n')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label={t('Duración (minutos)', 'Duration (minutes)')}
          name="durationMinutes"
          type="number"
          min={1}
          max={1440}
          required
          defaultValue={initial.durationMinutes}
        />
        <Input
          label={t('Buffer antes (minutos)', 'Buffer before (minutes)')}
          name="bufferBeforeMinutes"
          type="number"
          min={0}
          max={1440}
          defaultValue={initial.bufferBeforeMinutes}
        />
        <Input
          label={t('Buffer después (minutos)', 'Buffer after (minutes)')}
          name="bufferAfterMinutes"
          type="number"
          min={0}
          max={1440}
          defaultValue={initial.bufferAfterMinutes}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label={t('Modalidad', 'Mode')}
          name="mode"
          value={mode}
          onChange={(e) => setMode(e.target.value === 'group' ? 'group' : 'individual')}
        >
          <option value="individual">Individual</option>
          <option value="group">{t('Grupal', 'Group')}</option>
        </Select>
        {mode === 'group' ? (
          <Input
            label={t('Cupo', 'Capacity')}
            name="capacity"
            type="number"
            min={1}
            max={1000}
            required
            defaultValue={initial.capacity ?? ''}
          />
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label={t('Precio (opcional)', 'Price (optional)')}
          name="price"
          type="number"
          min={0}
          max={99999999.99}
          step="0.01"
          defaultValue={initial.price ?? ''}
          hint={t(
            'Dejalo vacío si todavía no querés fijar un precio.',
            'Leave it blank if you do not want to set a price yet.',
          )}
        />
        <Select
          label={t('Confirmación', 'Confirmation')}
          name="confirmationMode"
          defaultValue={initial.confirmationMode}
        >
          <option value="automatic">
            {t('Automática (se confirma al reservar)', 'Automatic (confirmed when booked)')}
          </option>
          <option value="manual">
            {t(
              'Manual (queda pendiente hasta que el staff confirme)',
              'Manual (pending until staff confirms)',
            )}
          </option>
        </Select>
      </div>

      <ImageUploadField
        folder="servicios"
        name="image"
        initialValue={initial.image}
        onUploadingChange={setImageUploading}
      />

      <Input
        label={t('Orden de visualización', 'Display order')}
        name="displayOrder"
        type="number"
        min={-100000}
        max={100000}
        defaultValue={suggestedDisplayOrder ?? initial.displayOrder}
        hint={t(
          'Menor número aparece primero en la landing.',
          'Lower numbers appear first on the landing page.',
        )}
      />

      <div className="flex flex-wrap gap-6">
        <Checkbox
          label={t('Mostrar precio en el presupuesto', 'Show price in the quote')}
          name="priceVisible"
          defaultChecked={initial.priceVisible}
        />
        <Checkbox
          label={t('Destacado', 'Featured')}
          name="featured"
          defaultChecked={initial.featured}
        />
        <Checkbox label={t('Activo', 'Active')} name="active" defaultChecked={initial.active} />
      </div>

      {professionals.length === 0 ? (
        // Without this branch the whole fieldset — warning included — was
        // hidden exactly when it matters most: on a fresh install with no
        // professionals loaded yet, the owner created their first service
        // and got no hint that it would be unbookable on every date.
        <p className="border border-warning/30 bg-warning-surface p-4 text-xs text-warning">
          {t(
            'Todavía no hay profesionales cargadas. Este servicio se va a guardar, pero no va a aparecer disponible para reservar en ningún horario hasta que crees una profesional y la habilites para este servicio.',
            'There are no professionals yet. This service will be saved, but it will not be available to book at any time until you create a professional and enable them for this service.',
          )}
        </p>
      ) : (
        <fieldset>
          <legend className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
            {t('Profesionales habilitadas', 'Enabled professionals')}
          </legend>
          {professionalCount === 0 ? (
            <p className="mt-2 text-xs text-warning">
              {t(
                'Sin ninguna profesional habilitada este servicio no va a aparecer disponible para reservar en ningún horario.',
                'Without an enabled professional, this service will not be available to book at any time.',
              )}
            </p>
          ) : null}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {professionals.map((professional) => (
              <Checkbox
                key={professional.id}
                name="professionalIds"
                value={professional.id}
                label={
                  professional.specialty
                    ? `${professional.name} — ${professional.specialty}`
                    : professional.name
                }
                defaultChecked={initial.professionalIds.includes(professional.id)}
                onChange={(e) => setProfessionalCount((c) => c + (e.target.checked ? 1 : -1))}
              />
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/servicios" variant="secondary">
          {t('Cancelar', 'Cancel')}
        </Button>
        <Button variant="primary" disabled={isPending || imageUploading}>
          {isPending
            ? t('Guardando…', 'Saving…')
            : imageUploading
              ? t('Subiendo imagen…', 'Uploading image…')
              : submitLabel}
        </Button>
      </div>
    </form>
  );
}
