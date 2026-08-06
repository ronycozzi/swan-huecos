'use client';

import { useState } from 'react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { ServiceCard } from '@/components/sections/services/service-card';
import type { Service, Professional } from '@/lib/data/types';

type ServicesSectionProps = {
  services: Service[];
  professionals: Professional[];
};

export function ServicesSection({ services, professionals }: ServicesSectionProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section id="servicios" className="bg-bg-secondary py-28 sm:py-36">
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-32">
              <SectionHeading
                eyebrow="Servicios"
                title="Cada tratamiento, a tu ritmo."
                description="Explorá cada servicio sin salir de esta página: duración orientativa, beneficios y con quién reservarlo."
              />
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  professionals={professionals}
                  isOpen={openId === service.id}
                  onToggle={() =>
                    setOpenId((current) => (current === service.id ? null : service.id))
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
