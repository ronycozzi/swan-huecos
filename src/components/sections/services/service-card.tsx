'use client';

import Image from 'next/image';
import { motion } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tag } from '@/components/ui/tag';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { formatDuration } from '@/lib/format';
import type { BookableProfessional, Service } from '@/lib/data/types';
import { EASE_FLUID } from '@/lib/motion/variants';
import { requestServiceSelection } from '@/lib/select-service-event';
import { cn } from '@/lib/cn';
import type { PublicLocale } from '@/lib/public-i18n';

type ServiceCardProps = {
  service: Service;
  isOpen: boolean;
  onToggle: () => void;
  locale: PublicLocale;
};

/**
 * "Destacado" had full admin plumbing — a checkbox in the service form, a
 * Destacar/Quitar destacado row action, a badge in the list, an audit-log
 * entry — and no landing component read the column. The owner could mark a
 * service, see it confirmed in the panel, and nothing happened anywhere a
 * client would look.
 *
 * A marker, not a reordering: the owner already controls sequence through
 * `displayOrder`, and having "Destacar" silently jump a card to the front
 * would fight the ordering they set by hand. Wine, because it is the card's
 * only free accent now that prices aren't published — the palette rule is
 * one wine detail per component (globals.css).
 */
function FeaturedMark({ onImage = false, locale }: { onImage?: boolean; locale: PublicLocale }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border px-2.5 py-1 font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em]',
        onImage
          ? 'border-white/30 bg-wine/85 text-white backdrop-blur-sm'
          : 'border-wine/30 bg-wine-soft text-wine',
      )}
    >
      <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-current" />
      {locale === 'en' ? 'Featured' : 'Destacado'}
    </span>
  );
}

export function ServiceCard({ service, isOpen, onToggle, locale }: ServiceCardProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const panelId = `service-panel-${service.id}`;
  const buttonId = `service-trigger-${service.id}`;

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
          <>
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <Image
                src={service.image}
                alt={service.name}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover transition-transform duration-500 ease-[var(--ease-fluid)] group-hover:scale-[1.04]"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-[rgba(37,37,35,0.78)] via-[rgba(37,37,35,0.05)] to-transparent"
              />
              <span className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center border border-white/30 bg-[rgba(37,37,35,0.66)] px-2.5 py-1 font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
                  {service.category}
                </span>
                {service.featured ? <FeaturedMark onImage locale={locale} /> : null}
              </span>
              <h3 className="absolute inset-x-4 bottom-4 line-clamp-3 font-display text-xl font-medium leading-tight text-white sm:text-2xl">
                {service.name}
              </h3>
            </div>
            {/* Always visible, not hover-only — the old version hid this
                behind a `md:group-hover:opacity-100` overlay, which meant
                touch devices (most of this site's traffic) never saw it at
                all (Phase 2 mobile design audit). */}
            <p className="w-full px-7 pb-0 pt-4 text-sm leading-relaxed text-text-secondary">
              {service.shortDescription}
            </p>
          </>
        ) : (
          <div className="flex w-full flex-col p-7 pb-0">
            <span className="flex flex-wrap items-center gap-2">
              <Tag>{service.category}</Tag>
              {service.featured ? <FeaturedMark locale={locale} /> : null}
            </span>
            <h3 className="mt-5 font-display text-xl font-medium leading-tight text-text-primary sm:text-2xl">
              {service.name}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              {service.shortDescription}
            </p>
          </div>
        )}

        <span className="flex w-full items-center justify-between px-7 py-5">
          <span className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-champagne-dark">
            {isOpen
              ? locale === 'en'
                ? 'Close'
                : 'Cerrar'
              : locale === 'en'
                ? 'Explore service'
                : 'Explorar servicio'}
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

    </Card>
  );
}

type ServiceDetailPanelProps = {
  service: Service;
  professionals: BookableProfessional[];
  onClose: () => void;
  locale: PublicLocale;
};

/** One selected service is explained below the grid, never inside one cell. */
export function ServiceDetailPanel({
  service,
  professionals,
  onClose,
  locale,
}: ServiceDetailPanelProps) {
  const panelId = `service-panel-${service.id}`;
  const buttonId = `service-trigger-${service.id}`;
  const assignedProfessionals = service.professionalIds.length
    ? professionals.filter((professional) => service.professionalIds.includes(professional.id))
    : null;

  return (
    <section
      id={panelId}
      role="region"
      aria-labelledby={buttonId}
      className="border border-champagne-dark/40 bg-surface-solid p-6 shadow-[var(--shadow-subtle)] sm:p-8"
    >
      <div className="flex items-start justify-between gap-5 border-b border-border pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{service.category}</Tag>
            {service.featured ? <FeaturedMark locale={locale} /> : null}
          </div>
          <h3 className="mt-4 font-display text-2xl font-medium leading-tight text-text-primary sm:text-3xl">
            {service.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center border border-border text-xl leading-none text-text-secondary transition-colors hover:border-champagne-dark hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
          aria-label={
            locale === 'en' ? `Close details for ${service.name}` : `Cerrar detalles de ${service.name}`
          }
        >
          ×
        </button>
      </div>

      <div className="grid gap-8 pt-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(15rem,0.7fr)] lg:gap-12">
        <div>
          <p className="text-sm leading-relaxed text-text-secondary">{service.fullDescription}</p>
          {service.benefits.length > 0 ? (
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {service.benefits.map((benefit, index) => (
                <li key={`${benefit}-${index}`} className="flex items-center gap-3 text-sm text-text-primary">
                  <span aria-hidden className="h-px w-4 shrink-0 bg-champagne-dark" />
                  {benefit}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <dl className="grid gap-5 text-sm">
            <div>
              <dt className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
                {locale === 'en' ? 'Estimated duration' : 'Duración orientativa'}
              </dt>
              <dd className="mt-1 text-text-primary">{formatDuration(service.durationMinutes, locale)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
                {service.mode === 'group'
                  ? locale === 'en'
                    ? 'Format'
                    : 'Modalidad'
                  : locale === 'en'
                    ? 'Professional'
                    : 'Profesional'}
              </dt>
              <dd className="mt-1 text-text-primary">
                {service.mode === 'group'
                  ? locale === 'en'
                    ? `Group class · ${service.capacity ?? '—'} places per class`
                    : `Clase grupal · ${service.capacity ?? '—'} lugares por clase`
                  : assignedProfessionals?.map((professional) => professional.name).join(', ') || '—'}
              </dd>
            </div>
          </dl>

          <Button
            href="#reservas"
            variant="primary"
            className="mt-7 w-full"
            onClick={() => requestServiceSelection(service.id)}
          >
            {locale === 'en' ? 'Book this service' : 'Reservar este servicio'}
          </Button>
        </div>
      </div>
    </section>
  );
}
