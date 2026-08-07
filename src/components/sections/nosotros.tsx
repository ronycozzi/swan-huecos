'use client';

import { useRef } from 'react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { ParallaxLayer } from '@/components/motion/parallax-layer';
import { staggerChildren, fadeUp, scaleBlurIn } from '@/lib/motion/variants';
import type { siteContent } from '@/lib/data/site-content';

export function Nosotros({ content }: { content: (typeof siteContent)['nosotros'] }) {
  const { eyebrow, title, paragraphs } = content;
  const [lede, ...rest] = paragraphs;
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section id="nosotros" ref={sectionRef} className="relative overflow-hidden py-24 sm:py-32">
      <ParallaxLayer
        sectionRef={sectionRef}
        speed={110}
        className="pointer-events-none absolute -right-6 top-0 -z-10 select-none sm:right-[6%]"
      >
        <span className="font-display text-[clamp(10rem,22vw,20rem)] italic leading-none text-champagne-dark/[0.07]">
          “
        </span>
      </ParallaxLayer>

      <Container>
        <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow={eyebrow} title={title} />
          </div>

          <Reveal
            as="div"
            variants={staggerChildren(0.15)}
            className="flex flex-col gap-7 lg:col-span-6 lg:col-start-7 lg:pt-2"
          >
            {lede ? (
              <Reveal
                as="p"
                variants={scaleBlurIn}
                className="text-balance font-display text-[clamp(1.375rem,2.4vw,1.75rem)] font-medium italic leading-[1.35] text-text-primary"
              >
                {lede}
              </Reveal>
            ) : null}
            {rest.map((paragraph) => (
              <Reveal
                key={paragraph}
                as="p"
                variants={fadeUp}
                className="text-balance text-base leading-relaxed text-text-secondary"
              >
                {paragraph}
              </Reveal>
            ))}
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
