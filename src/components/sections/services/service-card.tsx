'use client';

import { motion } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tag } from '@/components/ui/tag';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { useAutoHeight } from '@/lib/hooks/use-auto-height';
import { formatDuration } from '@/lib/format';
import type { Professional, Service } from '@/lib/data/types';
import { EASE_FLUID } from '@/lib/motion/variants';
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
  const { ref: contentRef, height, onTransitionEnd } = useAutoHeight(isOpen);

  const assignedProfessionals = service.professionalIds.length
    ? professionals.filter((p) => service.professionalIds.includes(p.id))
    : null;

  return (
    <Card
      as="article"
      hoverLift={!isOpen}
      className={cn('flex flex-col p-7', isOpen && 'border-champagne-dark/50')}
    >
      <button
        id={buttonId}
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full shrink-0 flex-col items-start text-left"
      >
        <div className="flex w-full items-start justify-between gap-4">
          <Tag>{service.category}</Tag>
          <span
            aria-hidden
            className="relative mt-1 h-4 w-4 shrink-0 text-champagne-dark"
          >
            <span className="absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-current" />
            <motion.span
              className="absolute left-1/2 top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-current"
              animate={{ rotate: isOpen ? 90 : 0, opacity: isOpen ? 0 : 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: EASE_FLUID }}
            />
          </span>
        </div>

        <h3 className="mt-5 font-display text-2xl font-medium leading-tight text-text-primary">
          {service.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          {service.shortDescription}
        </p>

        <span className="mt-5 font-body text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-champagne-dark">
          {isOpen ? 'Cerrar' : 'Explorar servicio'}
        </span>
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        inert={!isOpen}
        onTransitionEnd={onTransitionEnd}
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
        className={cn(
          'shrink-0 overflow-hidden',
          !prefersReducedMotion && 'transition-[height] duration-500 ease-[var(--ease-fluid)]',
        )}
      >
        <div ref={contentRef}>
          <div className="mt-6 border-t border-border pt-6">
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
                <dt className="font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
                  Duración orientativa
                </dt>
                <dd className="mt-1 text-text-primary">
                  {formatDuration(service.durationMinutes)}
                </dd>
              </div>
              <div>
                <dt className="font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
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
              <p className="mt-4 text-sm text-text-primary">Desde ${service.price}</p>
            ) : null}

            <Button href="#reservas" variant="primary" className="mt-7 w-full sm:w-auto">
              Reservar este servicio
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
