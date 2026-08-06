'use client';

import { useActionState } from 'react';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import {
  updateHeroContent,
  updateNosotrosContent,
  updateProfesionalesContent,
  updateFooterContent,
} from '@/lib/actions/site-content';
import type { siteContent } from '@/lib/data/site-content';

type Content = typeof siteContent;

export function HeroContentForm({ initial }: { initial: Content['hero'] }) {
  const [error, formAction, isPending] = useActionState(updateHeroContent, undefined);
  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-4">
      {error ? <ErrorState title="No pudimos guardar" description={error} /> : null}
      <Input label="Título" name="title" defaultValue={initial.title} required />
      <Textarea label="Subtítulo" name="subtitle" rows={2} defaultValue={initial.subtitle} required />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Botón principal" name="ctaPrimary" defaultValue={initial.ctaPrimary} required />
        <Input label="Botón secundario" name="ctaSecondary" defaultValue={initial.ctaSecondary} required />
      </div>
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}

export function NosotrosContentForm({ initial }: { initial: Content['nosotros'] }) {
  const [error, formAction, isPending] = useActionState(updateNosotrosContent, undefined);
  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-4">
      {error ? <ErrorState title="No pudimos guardar" description={error} /> : null}
      <Input label="Eyebrow" name="eyebrow" defaultValue={initial.eyebrow} required />
      <Input label="Título" name="title" defaultValue={initial.title} required />
      <Textarea
        label="Párrafos (uno por línea)"
        name="paragraphs"
        rows={5}
        defaultValue={initial.paragraphs.join('\n')}
        required
      />
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}

export function ProfesionalesContentForm({ initial }: { initial: Content['profesionales'] }) {
  const [error, formAction, isPending] = useActionState(updateProfesionalesContent, undefined);
  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-4">
      {error ? <ErrorState title="No pudimos guardar" description={error} /> : null}
      <Input label="Eyebrow" name="eyebrow" defaultValue={initial.eyebrow} required />
      <Input label="Título" name="title" defaultValue={initial.title} required />
      <Textarea label="Descripción" name="description" rows={2} defaultValue={initial.description} required />
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}

export function FooterContentForm({ initial }: { initial: Content['footer'] }) {
  const [error, formAction, isPending] = useActionState(updateFooterContent, undefined);
  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-4">
      {error ? <ErrorState title="No pudimos guardar" description={error} /> : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="WhatsApp" name="whatsapp" defaultValue={initial.whatsapp} required />
        <Input label="Instagram" name="instagram" defaultValue={initial.instagram} required />
      </div>
      <Input label="Dirección" name="address" defaultValue={initial.address} required />
      <Input label="Horarios de atención" name="hours" defaultValue={initial.hours} required />
      <Textarea label="Nota legal (pie de página)" name="legalNote" rows={2} defaultValue={initial.legalNote} required />
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}
