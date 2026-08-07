import { Header } from '@/components/sections/header';
import { Hero } from '@/components/sections/hero';
import { ServicesSection } from '@/components/sections/services/services-section';
import { Nosotros } from '@/components/sections/nosotros';
import { Profesionales } from '@/components/sections/profesionales';
import { ReservasSection } from '@/components/sections/reservas/reservas-section';
import { Footer } from '@/components/sections/footer';
import { SectionDivider } from '@/components/ui/section-divider';
import { StructuredData } from '@/components/structured-data';
import {
  getActiveServices,
  getProfessionals,
  getClosedWeekdays,
  getOpenBusinessHours,
} from '@/lib/queries/catalog';
import { getSiteContent } from '@/lib/queries/site-content';

// Servicios/profesionales/contenido se editan desde /admin — no se puede
// cachear esta página como estática o los cambios no se verían sin rebuild.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const [services, professionals, closedWeekdays, content, businessHours] = await Promise.all([
    getActiveServices(),
    getProfessionals(),
    getClosedWeekdays(),
    getSiteContent(),
    getOpenBusinessHours(),
  ]);

  return (
    <>
      <StructuredData footer={content.footer} businessHours={businessHours} />
      <Header ctaPrimary={content.hero.ctaPrimary} />
      <main>
        <Hero content={content.hero} />
        {/* No SectionDivider here — ServicesSection mounts its own scroll-linked
            AnimatedLine for this seam (see docs/motion/MOTION-AUDIT.md). */}
        <ServicesSection services={services} professionals={professionals} />
        <SectionDivider flip />
        <Nosotros content={content.nosotros} />
        <SectionDivider />
        <Profesionales professionals={professionals} content={content.profesionales} />
        {/* No SectionDivider here — ReservasSection mounts its own scroll-linked
            AnimatedLine for this seam, mirroring the Hero→Servicios treatment. */}
        <ReservasSection
          services={services}
          professionals={professionals}
          closedWeekdays={closedWeekdays}
        />
      </main>
      <SectionDivider />
      <Footer footer={content.footer} />
    </>
  );
}
