import { notFound } from 'next/navigation';

import { AddOnForm } from '@/components/admin/add-on-form';
import { updateAddOn } from '@/lib/actions/admin-add-ons';
import { getAddOnByIdAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Editar adicional', 'Edit add-on') };
}

export default async function EditarAdicionalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [addOn, services, locale] = await Promise.all([
    getAddOnByIdAdmin(id),
    getAllServicesAdmin(),
    getLocalePreference(),
  ]);
  if (!addOn) notFound();
  const { text: t } = getAdminMessages(locale);
  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Editar adicional', 'Edit add-on')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">{addOn.name}</p>
      <div className="mt-8 max-w-2xl">
        <AddOnForm
          action={updateAddOn.bind(null, id)}
          initial={{
            name: addOn.name,
            description: addOn.description,
            price: Number(addOn.price),
            durationMinutes: addOn.durationMinutes,
            active: addOn.active,
            displayOrder: addOn.displayOrder,
            serviceIds: addOn.services.map((item) => item.serviceId),
            updatedAt: addOn.updatedAt.toISOString(),
          }}
          services={services}
          submitLabel={t('Guardar cambios', 'Save changes')}
        />
      </div>
    </div>
  );
}
