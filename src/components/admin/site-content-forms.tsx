'use client';

import { useActionState } from 'react';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { useSaveToast } from '@/lib/hooks/use-save-toast';
import {
  updateHeroContent,
  updateNosotrosContent,
  updateProfesionalesContent,
  updateFooterContent,
} from '@/lib/actions/site-content';
import type { siteContent } from '@/lib/data/site-content';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type Content = typeof siteContent;

export function HeroContentForm({ initial }: { initial: Content['hero'] }) {
  const [error, formAction, isPending] = useActionState(updateHeroContent, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  useSaveToast(isPending, error);
  return (
    <form
      action={formAction}
      onReset={preventFormResetOnAction}
      className="flex max-w-2xl flex-col gap-4"
    >
      {error ? (
        <ErrorState
          title={t('No pudimos guardar', 'We could not save')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}
      <Input label={t('Título', 'Title')} name="title" defaultValue={initial.title} required />
      <Textarea
        label={t('Subtítulo', 'Subtitle')}
        name="subtitle"
        rows={2}
        defaultValue={initial.subtitle}
        required
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label={t('Botón principal', 'Primary button')}
          name="ctaPrimary"
          defaultValue={initial.ctaPrimary}
          required
        />
        <Input
          label={t('Botón secundario', 'Secondary button')}
          name="ctaSecondary"
          defaultValue={initial.ctaSecondary}
          required
        />
      </div>
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? t('Guardando…', 'Saving…') : t('Guardar', 'Save')}
        </Button>
      </div>
    </form>
  );
}

export function NosotrosContentForm({ initial }: { initial: Content['nosotros'] }) {
  const [error, formAction, isPending] = useActionState(updateNosotrosContent, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  useSaveToast(isPending, error);
  return (
    <form
      action={formAction}
      onReset={preventFormResetOnAction}
      className="flex max-w-2xl flex-col gap-4"
    >
      {error ? (
        <ErrorState
          title={t('No pudimos guardar', 'We could not save')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}
      <Input label="Eyebrow" name="eyebrow" defaultValue={initial.eyebrow} required />
      <Input label={t('Título', 'Title')} name="title" defaultValue={initial.title} required />
      <Textarea
        label={t('Párrafos (uno por línea)', 'Paragraphs (one per line)')}
        name="paragraphs"
        rows={5}
        defaultValue={initial.paragraphs.join('\n')}
        required
      />
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? t('Guardando…', 'Saving…') : t('Guardar', 'Save')}
        </Button>
      </div>
    </form>
  );
}

export function ProfesionalesContentForm({ initial }: { initial: Content['profesionales'] }) {
  const [error, formAction, isPending] = useActionState(updateProfesionalesContent, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  useSaveToast(isPending, error);
  return (
    <form
      action={formAction}
      onReset={preventFormResetOnAction}
      className="flex max-w-2xl flex-col gap-4"
    >
      {error ? (
        <ErrorState
          title={t('No pudimos guardar', 'We could not save')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}
      <Input label="Eyebrow" name="eyebrow" defaultValue={initial.eyebrow} required />
      <Input label={t('Título', 'Title')} name="title" defaultValue={initial.title} required />
      <Textarea
        label={t('Descripción', 'Description')}
        name="description"
        rows={2}
        defaultValue={initial.description}
        required
      />
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? t('Guardando…', 'Saving…') : t('Guardar', 'Save')}
        </Button>
      </div>
    </form>
  );
}

export function FooterContentForm({ initial }: { initial: Content['footer'] }) {
  const [error, formAction, isPending] = useActionState(updateFooterContent, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  useSaveToast(isPending, error);
  return (
    <form
      action={formAction}
      onReset={preventFormResetOnAction}
      className="flex max-w-2xl flex-col gap-4"
    >
      {error ? (
        <ErrorState
          title={t('No pudimos guardar', 'We could not save')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="WhatsApp" name="whatsapp" defaultValue={initial.whatsapp} required />
        <Input
          label={t('Instagram (opcional)', 'Instagram (optional)')}
          name="instagram"
          defaultValue={initial.instagram}
          hint={t('Si no tenés, dejá el campo vacío.', 'Leave this blank if you do not have one.')}
        />
      </div>
      <Input
        label={t('Dirección', 'Address')}
        name="address"
        defaultValue={initial.address}
        required
      />
      <Input
        label={t('Horarios de atención', 'Opening hours')}
        name="hours"
        defaultValue={initial.hours}
        required
      />
      <Textarea
        label={t('Nota legal (opcional)', 'Legal note (optional)')}
        name="legalNote"
        rows={2}
        defaultValue={initial.legalNote}
      />
      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? t('Guardando…', 'Saving…') : t('Guardar', 'Save')}
        </Button>
      </div>
    </form>
  );
}
