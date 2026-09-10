import { ProfessionalForm, EMPTY_PROFESSIONAL_FORM } from '@/components/admin/professional-form';
import { createProfessional } from '@/lib/actions/admin-professionals';
import { getAllServicesAdmin, getAllProfessionalsAdmin } from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Nueva profesional', 'New professional') };
}

export default async function NuevaProfesionalPage() {
  const [services, professionals, locale] = await Promise.all([
    getAllServicesAdmin(),
    getAllProfessionalsAdmin(),
    getLocalePreference(),
  ]);
  const { text: t } = getAdminMessages(locale);
  // Every new professional otherwise defaults to displayOrder 0, silently
  // colliding with whoever else already sits at 0 — appending after the
  // current highest keeps a predictable roster order without the admin
  // having to notice and fix it by hand.
  const nextDisplayOrder = professionals.length
    ? Math.max(...professionals.map((p) => p.displayOrder)) + 1
    : 0;

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Nueva profesional', 'New professional')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        {t(
          'Se agrega directamente al equipo activo salvo que la dejes desmarcada como inactiva.',
          'It is added to the active team unless you leave it unchecked as inactive.',
        )}
      </p>

      <div className="mt-8 max-w-2xl">
        <ProfessionalForm
          action={createProfessional}
          initial={EMPTY_PROFESSIONAL_FORM}
          suggestedDisplayOrder={nextDisplayOrder}
          services={services.map((s) => ({ id: s.id, name: s.name }))}
          submitLabel={t('Crear profesional', 'Create professional')}
        />
      </div>
    </div>
  );
}
