import { notFound } from 'next/navigation';

import { ServiceForm, type ServiceFormValues } from '@/components/admin/service-form';
import { updateService } from '@/lib/actions/admin-services';
import { getServiceByIdAdmin, getAllProfessionalsAdmin } from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Editar servicio', 'Edit service') };
}

type EditServicioPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditServicioPage({ params }: EditServicioPageProps) {
  const { id } = await params;
  const [service, professionals, locale] = await Promise.all([
    getServiceByIdAdmin(id),
    getAllProfessionalsAdmin(),
    getLocalePreference(),
  ]);

  if (!service) notFound();
  const { text: t } = getAdminMessages(locale);

  const initial: ServiceFormValues = {
    name: service.name,
    category: service.category,
    shortDescription: service.shortDescription,
    fullDescription: service.fullDescription,
    benefits: service.benefits,
    durationMinutes: service.durationMinutes,
    bufferBeforeMinutes: service.bufferBeforeMinutes,
    bufferAfterMinutes: service.bufferAfterMinutes,
    // `!= null`, not truthiness — same hazard queries/catalog.ts documents:
    // a Decimal(0) is truthy as an object today, so this happens to work,
    // but a legitimately free service would silently lose its price the
    // moment the driver starts mapping Decimals to plain numbers.
    price: service.price != null ? Number(service.price) : null,
    priceVisible: service.priceVisible,
    mode: service.mode,
    capacity: service.capacity,
    confirmationMode: service.confirmationMode,
    active: service.active,
    featured: service.featured,
    image: service.image,
    displayOrder: service.displayOrder,
    professionalIds: service.professionals.map((p) => p.professionalId),
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Editar servicio', 'Edit service')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">{service.name}</p>

      <div className="mt-8 max-w-2xl">
        <ServiceForm
          action={updateService.bind(null, id)}
          initial={initial}
          professionals={professionals}
          submitLabel={t('Guardar cambios', 'Save changes')}
          baselineUpdatedAt={service.updatedAt.toISOString()}
        />
      </div>
    </div>
  );
}
