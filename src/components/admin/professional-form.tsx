'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorState } from '@/components/ui/error-state';
import { ImageUploadField } from '@/components/admin/image-upload-field';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

export type ProfessionalFormValues = {
  name: string;
  specialty: string | null;
  bio: string | null;
  image: string | null;
  active: boolean;
  visibleOnLanding: boolean;
  displayOrder: number;
  serviceIds: string[];
};

export const EMPTY_PROFESSIONAL_FORM: ProfessionalFormValues = {
  name: '',
  specialty: null,
  bio: null,
  image: null,
  active: true,
  visibleOnLanding: true,
  displayOrder: 0,
  serviceIds: [],
};

type ProfessionalFormProps = {
  action: (prevState: string | undefined, formData: FormData) => Promise<string | undefined>;
  initial: ProfessionalFormValues;
  services: { id: string; name: string }[];
  submitLabel: string;
  /** Only set from the "nueva" page — see the matching comment in
   * service-form.tsx for why this is a separate plain-number prop instead
   * of spreading/overriding `EMPTY_PROFESSIONAL_FORM` on the server. */
  suggestedDisplayOrder?: number;
  /** Edit pages only — see the matching comment in service-form.tsx. */
  baselineUpdatedAt?: string;
};

export function ProfessionalForm({
  action,
  initial,
  services,
  submitLabel,
  suggestedDisplayOrder,
  baselineUpdatedAt,
}: ProfessionalFormProps) {
  const [error, formAction, isPending] = useActionState(action, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  // Mirrors the uncontrolled checkboxes below to drive the "never
  // selectable" warning — a professional saved with no services checked can
  // never appear as eligible anywhere (public booking or admin manual
  // creation), silently, with nothing else surfacing why.
  const [serviceCount, setServiceCount] = useState(initial.serviceIds.length);
  const [imageUploading, setImageUploading] = useState(false);

  return (
    <form action={formAction} onReset={preventFormResetOnAction} className="flex flex-col gap-8">
      {error ? (
        <ErrorState
          title={t('No pudimos guardar la profesional', 'We could not save the professional')}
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
          label={t('Especialidad', 'Specialty')}
          name="specialty"
          maxLength={160}
          defaultValue={initial.specialty ?? ''}
        />
      </div>

      <Textarea
        label={t('Bio', 'Bio')}
        name="bio"
        rows={3}
        maxLength={3000}
        hint={t(
          'Se muestra en la tarjeta de la sección Profesionales de la landing.',
          'This appears on the professional card in the landing page section.',
        )}
        defaultValue={initial.bio ?? ''}
      />

      <ImageUploadField
        folder="profesionales"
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
        hint={t('Menor número aparece primero.', 'Lower numbers appear first.')}
      />

      <div className="flex flex-wrap gap-6">
        <Checkbox
          label={t('Visible en la landing', 'Visible on landing page')}
          name="visibleOnLanding"
          defaultChecked={initial.visibleOnLanding}
        />
        <Checkbox label={t('Activa', 'Active')} name="active" defaultChecked={initial.active} />
      </div>

      {services.length > 0 ? (
        <fieldset>
          <legend className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
            {t('Servicios que puede realizar', 'Services they can provide')}
          </legend>
          {serviceCount === 0 ? (
            <p className="mt-2 text-xs text-warning">
              {t(
                'Sin ningún servicio marcado, esta profesional nunca va a aparecer como opción al reservar ni al cargar un turno manual.',
                'Without any selected services, this professional will never appear as an option when booking or creating a manual appointment.',
              )}
            </p>
          ) : null}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {services.map((service) => (
              <Checkbox
                key={service.id}
                name="serviceIds"
                value={service.id}
                label={service.name}
                defaultChecked={initial.serviceIds.includes(service.id)}
                onChange={(e) => setServiceCount((c) => c + (e.target.checked ? 1 : -1))}
              />
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/profesionales" variant="secondary">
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
