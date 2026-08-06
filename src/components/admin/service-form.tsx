'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorState } from '@/components/ui/error-state';
import { ImageUploadField } from '@/components/admin/image-upload-field';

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
};

export function ServiceForm({ action, initial, professionals, submitLabel }: ServiceFormProps) {
  const [error, formAction, isPending] = useActionState(action, undefined);
  const [mode, setMode] = useState(initial.mode);

  return (
    <form action={formAction} className="flex flex-col gap-8">
      {error ? <ErrorState title="No pudimos guardar el servicio" description={error} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Nombre" name="name" required defaultValue={initial.name} />
        <Input label="Categoría" name="category" required defaultValue={initial.category} />
      </div>

      <Textarea
        label="Descripción corta"
        name="shortDescription"
        required
        rows={2}
        hint="Se muestra en la tarjeta cerrada del servicio en la landing."
        defaultValue={initial.shortDescription}
      />

      <Textarea
        label="Descripción completa"
        name="fullDescription"
        required
        rows={4}
        hint="Se muestra al expandir la tarjeta del servicio."
        defaultValue={initial.fullDescription}
      />

      <Textarea
        label="Beneficios"
        name="benefits"
        rows={4}
        hint="Uno por línea."
        defaultValue={initial.benefits.join('\n')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label="Duración (minutos)"
          name="durationMinutes"
          type="number"
          min={1}
          required
          defaultValue={initial.durationMinutes}
        />
        <Input
          label="Buffer antes (minutos)"
          name="bufferBeforeMinutes"
          type="number"
          min={0}
          defaultValue={initial.bufferBeforeMinutes}
        />
        <Input
          label="Buffer después (minutos)"
          name="bufferAfterMinutes"
          type="number"
          min={0}
          defaultValue={initial.bufferAfterMinutes}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Modalidad"
          name="mode"
          value={mode}
          onChange={(e) => setMode(e.target.value === 'group' ? 'group' : 'individual')}
        >
          <option value="individual">Individual</option>
          <option value="group">Grupal</option>
        </Select>
        {mode === 'group' ? (
          <Input
            label="Cupo"
            name="capacity"
            type="number"
            min={1}
            required
            defaultValue={initial.capacity ?? ''}
          />
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Precio (opcional)"
          name="price"
          type="number"
          min={0}
          step="0.01"
          defaultValue={initial.price ?? ''}
          hint="Dejalo vacío si todavía no querés fijar un precio."
        />
        <Select label="Confirmación" name="confirmationMode" defaultValue={initial.confirmationMode}>
          <option value="automatic">Automática (se confirma al reservar)</option>
          <option value="manual">Manual (queda pendiente hasta que el staff confirme)</option>
        </Select>
      </div>

      <ImageUploadField folder="servicios" name="image" initialValue={initial.image} />

      <Input
        label="Orden de visualización"
        name="displayOrder"
        type="number"
        defaultValue={initial.displayOrder}
        hint="Menor número aparece primero en la landing."
      />

      <div className="flex flex-wrap gap-6">
        <Checkbox label="Precio visible en la landing" name="priceVisible" defaultChecked={initial.priceVisible} />
        <Checkbox label="Destacado" name="featured" defaultChecked={initial.featured} />
        <Checkbox label="Activo" name="active" defaultChecked={initial.active} />
      </div>

      {professionals.length > 0 ? (
        <fieldset>
          <legend className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
            Profesionales habilitadas
          </legend>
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
              />
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/servicios" variant="secondary">
          Cancelar
        </Button>
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
