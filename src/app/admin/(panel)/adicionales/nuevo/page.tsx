import { AddOnForm, EMPTY_ADD_ON_FORM } from '@/components/admin/add-on-form';
import { createAddOn } from '@/lib/actions/admin-add-ons';
import { getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Nuevo adicional', 'New add-on') };
}

export default async function NuevoAdicionalPage() {
  const [services, locale] = await Promise.all([getAllServicesAdmin(), getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);
  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Nuevo adicional', 'New add-on')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        {t(
          'Se mostrará únicamente al elegir los servicios que asignes.',
          'It will only be shown when its assigned services are selected.',
        )}
      </p>
      <div className="mt-8 max-w-2xl">
        <AddOnForm
          action={createAddOn}
          initial={EMPTY_ADD_ON_FORM}
          services={services}
          submitLabel={t('Crear adicional', 'Create add-on')}
        />
      </div>
    </div>
  );
}
