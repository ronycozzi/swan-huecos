'use client';

import { useRef, useState } from 'react';
import { LayoutGroup, motion } from 'motion/react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { ServiceCard } from '@/components/sections/services/service-card';
import { AnimatedLine } from '@/components/motion/animated-line';
import { staggerChildren, depthUp } from '@/lib/motion/variants';
import { STAGGER } from '@/lib/motion/tokens';
import type { Service, Professional } from '@/lib/data/types';

type ServicesSectionProps = {
  services: Service[];
  professionals: Professional[];
};

export function ServicesSection({ services, professionals }: ServicesSectionProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section
      id="servicios"
      ref={sectionRef}
      className="relative z-0 bg-bg-secondary py-28 sm:py-36"
    >
      <AnimatedLine sectionRef={sectionRef} />
      <Container>
        <SectionHeading
          eyebrow="Servicios"
          title="Cada tratamiento, a tu ritmo."
          description="Explorá cada servicio sin salir de esta página: duración orientativa, beneficios y con quién reservarlo."
        />

        <LayoutGroup>
          <Reveal
            as="div"
            variants={staggerChildren(STAGGER.normal, 0.05)}
            className="mt-14 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {services.map((service) => (
              <motion.div key={service.id} layout variants={depthUp}>
                <ServiceCard
                  service={service}
                  professionals={professionals}
                  isOpen={openId === service.id}
                  onToggle={() =>
                    setOpenId((current) => (current === service.id ? null : service.id))
                  }
                />
              </motion.div>
            ))}
          </Reveal>
        </LayoutGroup>
      </Container>
    </section>
  );
}
