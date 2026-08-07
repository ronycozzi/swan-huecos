'use client';

import { useRef } from 'react';

import { Container } from '@/components/ui/container';
import { Reveal } from '@/components/ui/reveal';
import { ParallaxLayer } from '@/components/motion/parallax-layer';
import { staggerChildren, fadeUp, scaleBlurIn } from '@/lib/motion/variants';
import { siteContent } from '@/lib/data/site-content';

const year = new Date().getFullYear();

export function Footer({ footer }: { footer: (typeof siteContent)['footer'] }) {
  const { brand, nav } = siteContent;
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <footer ref={sectionRef} className="relative overflow-hidden border-t border-border bg-bg-secondary">
      <ParallaxLayer
        sectionRef={sectionRef}
        speed={40}
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 select-none"
      >
        <div
          className="mx-auto h-64 max-w-[1440px]"
          style={{
            background:
              'radial-gradient(38% 60% at 15% 0%, rgba(138,115,88,0.12) 0%, rgba(138,115,88,0) 70%)',
          }}
        />
      </ParallaxLayer>

      {/* Closing bookend — echoes the Hero's opening wordmark at the other end of the page. */}
      <Container className="pb-6 pt-16 sm:pt-20">
        <Reveal
          as="p"
          variants={scaleBlurIn}
          className="font-display text-[clamp(2.75rem,9vw,7rem)] font-medium leading-[0.95] tracking-[-0.01em] text-text-primary"
        >
          {brand.name}
        </Reveal>
      </Container>

      <Reveal
        as="div"
        variants={staggerChildren(0.1)}
        amount={0.15}
        className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-12 px-[clamp(1.25rem,5vw,5rem)] pb-16 pt-6 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Reveal as="div" variants={fadeUp}>
          <p className="mt-3 max-w-[26ch] text-sm leading-relaxed text-text-secondary">
            {footer.address}
          </p>
        </Reveal>

        <Reveal as="div" variants={fadeUp}>
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
            Navegación
          </p>
          <ul className="mt-4 flex flex-col gap-2.5">
            {nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="text-sm text-text-secondary transition-colors hover:text-text-primary"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal as="div" variants={fadeUp}>
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
            Contacto
          </p>
          <ul className="mt-4 flex flex-col gap-2.5 text-sm italic text-text-secondary">
            <li>{footer.whatsapp}</li>
            <li>{footer.instagram}</li>
          </ul>
        </Reveal>

        <Reveal as="div" variants={fadeUp}>
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
            Horarios
          </p>
          <p className="mt-4 text-sm italic text-text-secondary">{footer.hours}</p>
        </Reveal>
      </Reveal>

      <div className="border-t border-border">
        <Container className="flex flex-col gap-2 py-6 text-xs text-text-secondary sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {brand.name}
          </p>
          <p className="italic">{footer.legalNote}</p>
        </Container>
      </div>
    </footer>
  );
}
