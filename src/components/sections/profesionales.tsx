'use client';

import { useRef } from 'react';
import Image from 'next/image';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { ParallaxLayer } from '@/components/motion/parallax-layer';
import { AnimatedLine } from '@/components/motion/animated-line';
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
 * instead of a generic team-grid template. Hover is a quiet reading-rail
 * cue (a thin rule growing in, an underline, a slight shift) rather than a
 * block color invert — a solid sweep read as too heavy for this editorial
 * language (tried first, explicitly rejected).
 */
export function Profesionales({ professionals, content }: ProfesionalesProps) {
  const visible = professionals.filter((p) => p.active && p.visibleOnLanding);
  const sectionRef = useRef<HTMLElement>(null);
  // Portraits are all-or-nothing for the roster, not per row. `image` was a
  // dead field until now — the admin form uploads, validates and cleans up
  // the file, the column stores it, and nothing ever rendered it. Reserving
  // the slot for everyone (photo or monogram) the moment ONE professional
  // has a photo keeps the rows aligned; leaving it out entirely while
  // nobody has one keeps today's layout untouched.
  const showPortraits = visible.some((p) => p.image);
  if (visible.length === 0) return null;

  const { eyebrow, title, description } = content;

  return (
    <section
      id="profesionales"
      ref={sectionRef}
      className="relative bg-bg-secondary py-24 sm:py-32"
    >
      <AnimatedLine sectionRef={sectionRef} toBackground="var(--bg-secondary)" />
      <div className="relative overflow-hidden">
        <Container>
          <SectionHeading eyebrow={eyebrow} title={title} description={description} accent="wine" />

          <ParallaxLayer
            sectionRef={sectionRef}
            speed={24}
            className="mt-14 border-b border-border sm:mt-16"
          >
            {visible.map((professional, i) => (
              <Reveal key={professional.id} as="div" variants={fadeUp} amount={0.4}>
                <article className="group relative grid grid-cols-1 gap-4 border-t border-border py-9 pl-4 pr-4 sm:grid-cols-12 sm:items-baseline sm:gap-8 sm:pr-6">
                  {/* Reading-rail accent — a thin rule that grows in on hover, not a color block. */}
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-0 bg-champagne-dark transition-[width] duration-300 ease-[var(--ease-fluid)] group-hover:w-[3px]"
                  />
                  <span
                    aria-hidden
                    className="font-mono text-xs text-text-secondary transition-colors duration-300 ease-[var(--ease-fluid)] group-hover:text-champagne-dark sm:col-span-1"
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-start gap-5 transition-transform duration-300 ease-[var(--ease-fluid)] group-hover:translate-x-2 sm:col-span-4">
                    {showPortraits ? (
                      <div className="relative h-20 w-15 shrink-0 overflow-hidden border border-border bg-champagne/10 sm:h-24 sm:w-[4.5rem]">
                        {professional.image ? (
                          <Image
                            src={professional.image}
                            /* Empty on purpose: the name is already the <h3>
                               right next to it, so alt text would make a
                               screen reader say it twice. */
                            alt=""
                            fill
                            sizes="72px"
                            /* Desaturated at rest, colour on hover — the same
                               "the row wakes up" gesture the rail, the number
                               and the name already share.
                               Gated on `hover: hover`: on a touch screen no
                               hover ever fires, so the unconditional version
                               left every face permanently grey — for most of
                               this site's visitors, the photos simply never
                               got their colour. */
                            className="object-cover transition-[filter] duration-500 ease-[var(--ease-fluid)] [@media(hover:hover)]:grayscale [@media(hover:hover)]:group-hover:grayscale-0"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="flex h-full w-full items-center justify-center font-display text-2xl font-medium text-champagne-dark"
                          >
                            {professional.name.trim().charAt(0)}
                          </span>
                        )}
                      </div>
                    ) : null}
                    <div>
                      <h3 className="relative inline-block font-display text-2xl font-medium leading-tight text-text-primary transition-colors duration-300 group-hover:text-champagne-dark sm:text-3xl">
                        {professional.name}
                        <span
                          aria-hidden
                          className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-champagne-dark transition-transform duration-300 ease-[var(--ease-fluid)] group-hover:scale-x-100"
                        />
                      </h3>
                      <p className="mt-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-wine">
                        {professional.specialty}
                      </p>
                    </div>
                  </div>
                  {/* Only when there is something to read. An empty bio used
                      to render a hollow <p> spanning half the row. */}
                  {professional.bio.trim() ? (
                    <p className="text-sm leading-relaxed text-text-secondary sm:col-span-6 sm:col-start-7">
                      {professional.bio}
                    </p>
                  ) : null}
                </article>
              </Reveal>
            ))}
          </ParallaxLayer>
        </Container>
      </div>
    </section>
  );
}
