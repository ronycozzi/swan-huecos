import { ServiceForm, EMPTY_SERVICE_FORM } from '@/components/admin/service-form';
import { createService } from '@/lib/actions/admin-services';
import { getAllProfessionalsAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Nuevo servicio', 'New service') };
}

export default async function NuevoServicioPage() {
  const [professionals, services, locale] = await Promise.all([
    getAllProfessionalsAdmin(),
    getAllServicesAdmin(),
    getLocalePreference(),
  ]);
  const { text: t } = getAdminMessages(locale);
  // Every new service otherwise defaults to displayOrder 0, silently
  // colliding with whatever else already sits at 0 — appending after the
  // current highest keeps a predictable landing-page order without the
  // admin having to notice and fix it by hand.
  const nextDisplayOrder = services.length
    ? Math.max(...services.map((s) => s.displayOrder)) + 1
    : 0;

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Nuevo servicio', 'New service')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        {t(
          'Se agrega directamente al catálogo activo salvo que lo dejes desmarcado como inactivo.',
          'It is added directly to the active catalog unless you leave it unchecked as inactive.',
        )}
      </p>

      <div className="mt-8 max-w-2xl">
        <ServiceForm
          action={createService}
          initial={EMPTY_SERVICE_FORM}
          suggestedDisplayOrder={nextDisplayOrder}
          professionals={professionals}
          submitLabel={t('Crear servicio', 'Create service')}
        />
      </div>
    </div>
  );
}
