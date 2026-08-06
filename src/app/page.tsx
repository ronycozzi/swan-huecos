import { Header } from '@/components/sections/header';
import { Hero } from '@/components/sections/hero';
import { ServicesSection } from '@/components/sections/services/services-section';
import { Nosotros } from '@/components/sections/nosotros';
import { Profesionales } from '@/components/sections/profesionales';
import { ReservasSection } from '@/components/sections/reservas/reservas-section';
import { Footer } from '@/components/sections/footer';
import { SectionDivider } from '@/components/ui/section-divider';
import { getActiveServices, getProfessionals } from '@/lib/queries/catalog';

// Servicios/profesionales se editan desde /admin (fase futura) — no se puede
// cachear esta página como estática o los cambios no se verían sin rebuild.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const [services, professionals] = await Promise.all([
    getActiveServices(),
    getProfessionals(),
  ]);

  return (
    <>
      <Header />
      <main>
        <Hero />
        <SectionDivider />
        <ServicesSection services={services} professionals={professionals} />
        <SectionDivider flip />
        <Nosotros />
        <SectionDivider />
        <Profesionales professionals={professionals} />
        <SectionDivider flip />
        <ReservasSection services={services} professionals={professionals} />
      </main>
      <SectionDivider />
      <Footer />
    </>
  );
}
