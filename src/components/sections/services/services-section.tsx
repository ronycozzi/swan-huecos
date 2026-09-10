'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { ServiceCard, ServiceDetailPanel } from '@/components/sections/services/service-card';
import { AnimatedLine } from '@/components/motion/animated-line';
import { staggerChildren, depthUp } from '@/lib/motion/variants';
import { STAGGER } from '@/lib/motion/tokens';
import type { Service, BookableProfessional } from '@/lib/data/types';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import type { PublicLocale } from '@/lib/public-i18n';

type ServicesSectionProps = {
  services: Service[];
  professionals: BookableProfessional[];
  locale: PublicLocale;
};

export function ServicesSection({ services, professionals, locale }: ServicesSectionProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const selectedService = services.find((service) => service.id === openId) ?? null;

  function closeDetail(serviceId: string) {
    setOpenId(null);

    // The close control disappears with the panel. Return keyboard focus to
    // the card that opened it instead of leaving it on a removed element.
    window.requestAnimationFrame(() => {
      document.getElementById(`service-trigger-${serviceId}`)?.focus();
    });
  }

  return (
    <section
      id="servicios"
      ref={sectionRef}
      className="relative z-0 bg-bg-secondary py-24 sm:py-32"
    >
      <AnimatedLine sectionRef={sectionRef} />
      <Container>
        <SectionHeading
          eyebrow={locale === 'en' ? 'Services' : 'Servicios'}
          title={locale === 'en' ? 'Choose how you want to care for yourself.' : 'Elegí cómo querés cuidarte.'}
          description={
            locale === 'en'
              ? 'Explore each option, its estimated duration and the available professional before booking.'
              : 'Conocé cada propuesta, su duración orientativa y la profesional disponible antes de reservar.'
          }
        />

        {/* An empty catalog used to render as a heading followed by nothing
            — the promise "Explorá cada servicio sin salir de esta página"
            over a void. Reachable whenever every service is deactivated, or
            has no professional able to perform it. */}
        {services.length === 0 ? (
          <Reveal
            as="p"
            variants={depthUp}
            className="mt-14 max-w-[46ch] border-l-2 border-champagne-dark pl-6 font-display text-xl leading-relaxed text-text-secondary"
          >
            {locale === 'en'
              ? 'We are updating the service menu. Please come back shortly, or message us to arrange your appointment.'
              : 'Estamos actualizando la carta de servicios. Volvé en un rato, o escribinos y coordinamos tu turno por mensaje.'}
          </Reveal>
        ) : (
          <>
            <Reveal
              as="div"
              variants={staggerChildren(STAGGER.normal, 0.05)}
              // The grid is six cards tall on mobile. The default 30%
              // threshold required almost a full viewport of that tall
              // wrapper to intersect, so opening /#servicios showed the
              // heading followed by an apparently empty section. A small
              // threshold reveals the first card as soon as it enters.
              amount={0.05}
              className="mt-14 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {services.map((service) => (
                <motion.div key={service.id} variants={depthUp}>
                  <ServiceCard
                    service={service}
                    isOpen={openId === service.id}
                    locale={locale}
                    onToggle={() =>
                      setOpenId((current) => (current === service.id ? null : service.id))
                    }
                  />
                </motion.div>
              ))}
            </Reveal>

            {/* A card used to expand inside its CSS-grid cell. On desktop it
                stretched that entire row, leaving two conspicuous voids below
                untouched neighbours. The selected service now opens in one
                dedicated panel below the catalogue: same information, a far
                calmer grid and no layout jump across unrelated cards. */}
            <AnimatePresence initial={false} mode="wait">
              {selectedService ? (
                <motion.div
                  key={selectedService.id}
                  initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.28 }}
                  className="mt-6"
                >
                  <ServiceDetailPanel
                    service={selectedService}
                    professionals={professionals}
                    onClose={() => closeDetail(selectedService.id)}
                    locale={locale}
                  />
                </motion.div>
              ) : null}
            </AnimatePresence>
          </>
        )}
      </Container>
    </section>
  );
}
