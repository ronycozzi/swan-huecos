'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorState } from '@/components/ui/error-state';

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
};

export function ProfessionalForm({ action, initial, services, submitLabel }: ProfessionalFormProps) {
  const [error, formAction, isPending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-8">
      {error ? (
        <ErrorState title="No pudimos guardar la profesional" description={error} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Nombre" name="name" required defaultValue={initial.name} />
        <Input label="Especialidad" name="specialty" defaultValue={initial.specialty ?? ''} />
      </div>

      <Textarea
        label="Bio"
        name="bio"
        rows={3}
        hint="Se muestra en la tarjeta de la sección Profesionales de la landing."
        defaultValue={initial.bio ?? ''}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Imagen (URL, opcional)" name="image" type="url" defaultValue={initial.image ?? ''} />
        <Input
          label="Orden de visualización"
          name="displayOrder"
          type="number"
          defaultValue={initial.displayOrder}
          hint="Menor número aparece primero."
        />
      </div>

      <div className="flex flex-wrap gap-6">
        <Checkbox label="Visible en la landing" name="visibleOnLanding" defaultChecked={initial.visibleOnLanding} />
        <Checkbox label="Activa" name="active" defaultChecked={initial.active} />
      </div>

      {services.length > 0 ? (
        <fieldset>
          <legend className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
            Servicios que puede realizar
          </legend>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {services.map((service) => (
              <Checkbox
                key={service.id}
                name="serviceIds"
                value={service.id}
                label={service.name}
                defaultChecked={initial.serviceIds.includes(service.id)}
              />
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/profesionales" variant="secondary">
          Cancelar
        </Button>
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
