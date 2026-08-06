import {
  HeroContentForm,
  NosotrosContentForm,
  ProfesionalesContentForm,
  FooterContentForm,
} from '@/components/admin/site-content-forms';
import { getSiteContent } from '@/lib/queries/site-content';

export const dynamic = 'force-dynamic';

export default async function AdminContenidoPage() {
  const content = await getSiteContent();

  return (
    <div className="flex flex-col gap-16">
      <div>
        <h1 className="font-display text-2xl font-medium text-text-primary">Contenido</h1>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">
          Copy editable de la landing. Los cambios se ven en la web apenas guardás — no hace falta un
          despliegue nuevo.
        </p>
      </div>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">Portada (Hero)</h2>
        <div className="mt-6">
          <HeroContentForm initial={content.hero} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">Nosotros</h2>
        <div className="mt-6">
          <NosotrosContentForm initial={content.nosotros} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">Profesionales</h2>
        <div className="mt-6">
          <ProfesionalesContentForm initial={content.profesionales} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">Pie de página y contacto</h2>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">
          Estos son los datos reales de contacto que ven las clientas — completalos antes de publicar
          el sitio.
        </p>
        <div className="mt-6">
          <FooterContentForm initial={content.footer} />
        </div>
      </section>
    </div>
  );
}
