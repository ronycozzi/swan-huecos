import { Header } from '@/components/sections/header';
import { Hero } from '@/components/sections/hero';
import { ServicesSection } from '@/components/sections/services/services-section';
import { Nosotros } from '@/components/sections/nosotros';
import { Profesionales } from '@/components/sections/profesionales';
import { ReservationFaq } from '@/components/sections/reservation-faq';
import { ReservasSection } from '@/components/sections/reservas/reservas-section';
import { Footer } from '@/components/sections/footer';
import { StructuredData } from '@/components/structured-data';
import { PublicAnalytics } from '@/components/analytics/analytics-consent';
import {
  getActiveServices,
  getBookableProfessionals,
  getRosterProfessionals,
  getClosedWeekdays,
  getExceptionalOpenDates,
  getExceptionalClosedDates,
  getOpenBusinessHours,
} from '@/lib/queries/catalog';
import { getSiteContent, publicFooter } from '@/lib/queries/site-content';
import { isPlaceholder } from '@/lib/is-placeholder';
import {
  localizeProfessionals,
  localizePublicContent,
  localizeServices,
  type PublicLocale,
} from '@/lib/public-i18n';

type PublicHomeProps = {
  locale: PublicLocale;
};

/** Shared server-rendered landing tree for the Spanish canonical URL and `/en`. */
export async function PublicHome({ locale }: PublicHomeProps) {
  const [
    rawServices,
    rawRosterProfessionals,
    closedWeekdays,
    rawContent,
    businessHours,
    openDates,
    closedDates,
    rawBookableProfessionals,
  ] = await Promise.all([
    getActiveServices(),
    getRosterProfessionals(),
    getClosedWeekdays(),
    getSiteContent(),
    getOpenBusinessHours(),
    getExceptionalOpenDates(),
    getExceptionalClosedDates(),
    getBookableProfessionals(),
  ]);

  const content = localizePublicContent(rawContent, locale);
  const services = localizeServices(rawServices, locale);
  const rosterProfessionals = localizeProfessionals(rawRosterProfessionals, locale);
  const bookableProfessionals = localizeProfessionals(rawBookableProfessionals, locale);
  // Sanitize this before it crosses into a Client Component. See the query
  // helper for why unfinished `[Completar: …]` values must never reach the RSC
  // payload as data even when they do not render.
  const footer = publicFooter(content.footer);

  return (
    <>
      <StructuredData
        footer={footer}
        businessHours={businessHours}
        services={services}
        locale={locale}
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border focus:border-champagne-dark focus:bg-bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-text-primary"
      >
        {locale === 'en' ? 'Skip to content' : 'Saltar al contenido'}
      </a>
      <Header ctaPrimary={content.hero.ctaPrimary} locale={locale} />
      <main id="main-content">
        <Hero content={content.hero} services={services} locale={locale} />
        <ServicesSection
          services={services}
          professionals={bookableProfessionals}
          locale={locale}
        />
        <Nosotros content={content.nosotros} />
        <Profesionales professionals={rosterProfessionals} content={content.profesionales} />
        <ReservationFaq
          showsPrices={services.some((service) => service.priceVisible)}
          locale={locale}
        />
        <ReservasSection
          services={services}
          professionals={bookableProfessionals}
          closedWeekdays={closedWeekdays}
          openDates={openDates}
          closedDates={closedDates}
          whatsapp={isPlaceholder(footer.whatsapp) ? null : footer.whatsapp}
          locale={locale}
        />
      </main>
      <Footer footer={footer} locale={locale} />
      <PublicAnalytics locale={locale} />
    </>
  );
}
