'use client';

import { useRef } from 'react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { ParallaxLayer } from '@/components/motion/parallax-layer';
import { fadeUp } from '@/lib/motion/variants';
import type { Professional } from '@/lib/data/types';
import type { siteContent } from '@/lib/data/site-content';

type ProfesionalesProps = {
  professionals: Professional[];
  content: (typeof siteContent)['profesionales'];
};

/**
 * Editorial roster, not a card grid — the brief explicitly asked to avoid
 * "tres tarjetas". Hairline-separated rows read like a masthead listing
 * instead of a generic team-grid template. Each row now has a real hover
 * gesture (background sweep, index/name shift) instead of sitting static
 * between its own entrance and the next section.
 */
export function Profesionales({ professionals, content }: ProfesionalesProps) {
  const visible = professionals.filter((p) => p.active && p.visibleOnLanding);
  const sectionRef = useRef<HTMLElement>(null);
  if (visible.length === 0) return null;

  const { eyebrow, title, description } = content;

  return (
    <section
      id="profesionales"
      ref={sectionRef}
      className="relative overflow-hidden bg-bg-secondary py-24 sm:py-32"
    >
      <Container>
        <SectionHeading eyebrow={eyebrow} title={title} description={description} />

        <ParallaxLayer sectionRef={sectionRef} speed={24} className="mt-14 border-b border-border sm:mt-16">
          {visible.map((professional, i) => (
            <Reveal key={professional.id} as="div" variants={fadeUp} amount={0.4}>
              <article className="group relative grid grid-cols-1 gap-4 border-t border-border px-4 py-9 sm:grid-cols-12 sm:items-baseline sm:gap-8 sm:px-6">
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 -z-10 w-0 bg-champagne-dark transition-[width] duration-500 ease-[var(--ease-fluid)] group-hover:w-full"
                />
                <span
                  aria-hidden
                  className="font-mono text-xs text-text-secondary/50 transition-[color,transform] duration-300 ease-[var(--ease-fluid)] group-hover:scale-125 group-hover:text-bg-primary sm:col-span-1"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="transition-transform duration-300 ease-[var(--ease-fluid)] group-hover:translate-x-3 sm:col-span-4">
                  <h3 className="font-display text-2xl font-medium leading-tight text-text-primary transition-colors duration-300 group-hover:text-bg-primary sm:text-3xl">
                    {professional.name}
                  </h3>
                  <p className="mt-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-champagne-dark transition-colors duration-300 group-hover:text-champagne-soft">
                    {professional.specialty}
                  </p>
                </div>
                <p className="text-sm leading-relaxed text-text-secondary transition-colors duration-300 group-hover:text-bg-primary/80 sm:col-span-6 sm:col-start-7">
                  {professional.bio}
                </p>
              </article>
            </Reveal>
          ))}
        </ParallaxLayer>
      </Container>
    </section>
  );
}
