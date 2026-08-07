'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tag } from '@/components/ui/tag';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { formatDuration } from '@/lib/format';
import type { Professional, Service } from '@/lib/data/types';
import { EASE_FLUID } from '@/lib/motion/variants';
import { DURATION, SPRING } from '@/lib/motion/tokens';
import { cn } from '@/lib/cn';

type ServiceCardProps = {
  service: Service;
  professionals: Professional[];
  isOpen: boolean;
  onToggle: () => void;
};

export function ServiceCard({ service, professionals, isOpen, onToggle }: ServiceCardProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const panelId = `service-panel-${service.id}`;
  const buttonId = `service-trigger-${service.id}`;

  const assignedProfessionals = service.professionalIds.length
    ? professionals.filter((p) => service.professionalIds.includes(p.id))
    : null;

  return (
    <Card
      as="article"
      hoverLift={!isOpen}
      className={cn('group flex flex-col overflow-hidden', isOpen && 'border-champagne-dark/50')}
    >
      <button
        id={buttonId}
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full shrink-0 flex-col items-start text-left"
      >
        {service.image ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden">
            <Image
              src={service.image}
              alt=""
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 ease-[var(--ease-fluid)] group-hover:scale-[1.04]"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-[rgba(37,37,35,0.78)] via-[rgba(37,37,35,0.05)] to-transparent"
            />
            <span className="absolute left-4 top-4 inline-flex items-center border border-white/30 bg-[rgba(37,37,35,0.35)] px-2.5 py-1 font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
              {service.category}
            </span>
            <h3 className="absolute inset-x-4 bottom-4 font-display text-xl font-medium leading-tight text-white sm:text-2xl">
              {service.name}
            </h3>
            <div
              aria-hidden
              className="absolute inset-0 flex items-end bg-[rgba(37,37,35,0.74)] p-4 opacity-0 transition-opacity duration-300 ease-[var(--ease-fluid)] md:group-hover:opacity-100"
            >
              <p className="text-sm leading-relaxed text-white/90">{service.shortDescription}</p>
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-col p-7 pb-0">
            <Tag>{service.category}</Tag>
            <h3 className="mt-5 font-display text-2xl font-medium leading-tight text-text-primary">
              {service.name}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              {service.shortDescription}
            </p>
          </div>
        )}

        <span className="flex w-full items-center justify-between px-7 py-5">
          <span className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-champagne-dark">
            {isOpen ? 'Cerrar' : 'Explorar servicio'}
          </span>
          <span aria-hidden className="relative h-4 w-4 shrink-0 text-champagne-dark">
            <span className="absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-current" />
            <motion.span
              className="absolute left-1/2 top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-current"
              animate={{ rotate: isOpen ? 90 : 0, opacity: isOpen ? 0 : 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: EASE_FLUID }}
            />
          </span>
        </span>
      </button>

      <motion.div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        inert={!isOpen}
        layout
        transition={
          prefersReducedMotion ? { duration: 0 } : { type: 'spring', ...SPRING.layout }
        }
        className="shrink-0 overflow-hidden px-7"
      >
        <AnimatePresence initial={false}>
          {isOpen ? (
            <motion.div
              key="content"
              initial={prefersReducedMotion ? undefined : { opacity: 0 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : DURATION.rapid }}
            >
              <div className="border-t border-border pb-7 pt-6">
                <p className="text-sm leading-relaxed text-text-secondary">
                  {service.fullDescription}
                </p>

                <ul className="mt-5 space-y-2">
                  {service.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-center gap-3 text-sm text-text-primary">
                      <span aria-hidden className="h-px w-4 shrink-0 bg-champagne-dark" />
                      {benefit}
                    </li>
                  ))}
                </ul>

                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-5 text-sm">
                  <div>
                    <dt className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
                      Duración orientativa
                    </dt>
                    <dd className="mt-1 text-text-primary">
                      {formatDuration(service.durationMinutes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
                      {service.mode === 'group' ? 'Modalidad' : 'Profesional'}
                    </dt>
                    <dd className="mt-1 text-text-primary">
                      {service.mode === 'group'
                        ? `Clase grupal · cupo ${service.capacity ?? '—'}`
                        : assignedProfessionals?.map((p) => p.name).join(', ') ||
                          'Cualquier profesional disponible'}
                    </dd>
                  </div>
                </dl>

                {service.priceVisible && service.price ? (
                  <p className="mt-4 text-sm text-text-primary">
                    Desde <span className="font-mono">${service.price}</span>
                  </p>
                ) : null}

                <Button href="#reservas" variant="primary" className="mt-7 w-full sm:w-auto">
                  Reservar este servicio
                </Button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </Card>
  );
}
