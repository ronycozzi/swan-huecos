import type { Metadata } from 'next';
import {
  HeroContentForm,
  NosotrosContentForm,
  ProfesionalesContentForm,
  FooterContentForm,
} from '@/components/admin/site-content-forms';
import { getSiteContent } from '@/lib/queries/site-content';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Contenido', 'Content') };
}

export default async function AdminContenidoPage() {
  const [content, locale] = await Promise.all([getSiteContent(), getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);

  return (
    <div className="flex flex-col gap-16">
      <div>
        <h1 className="font-display text-2xl font-medium text-text-primary">
          {t('Contenido', 'Content')}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">
          {t(
            'Copy editable de la landing. Los cambios se ven en la web apenas guardás — no hace falta un despliegue nuevo.',
            'Editable website copy. Changes appear on the website as soon as you save — no new deployment is needed.',
          )}
        </p>
      </div>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Portada (Hero)', 'Hero')}
        </h2>
        <div className="mt-6">
          {/* Keyed on the section's own content — these inputs are
              uncontrolled (`defaultValue`), so without a key tied to the
              actual data, React never re-applies `defaultValue` after a
              revalidate (this admin's own save, or a concurrent one from
              another tab/session) and the form silently keeps showing
              stale values. A stale title from before a concurrent edit
              could then get resubmitted on the next save, quietly
              clobbering the other change. */}
          <HeroContentForm key={JSON.stringify(content.hero)} initial={content.hero} />
        </div>
      </section>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Nosotros', 'About us')}
        </h2>
        <div className="mt-6">
          <NosotrosContentForm key={JSON.stringify(content.nosotros)} initial={content.nosotros} />
        </div>
      </section>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Profesionales', 'Professionals')}
        </h2>
        <div className="mt-6">
          <ProfesionalesContentForm
            key={JSON.stringify(content.profesionales)}
            initial={content.profesionales}
          />
        </div>
      </section>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Pie de página y contacto', 'Footer and contact')}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">
          {t(
            'Estos son los datos reales de contacto que ven las clientas — completalos antes de publicar el sitio.',
            'These are the real contact details clients see — complete them before publishing the site.',
          )}
        </p>
        <div className="mt-6">
          <FooterContentForm key={JSON.stringify(content.footer)} initial={content.footer} />
        </div>
      </section>
    </div>
  );
}
