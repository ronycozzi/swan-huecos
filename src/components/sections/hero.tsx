'use client';

import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { siteContent } from '@/lib/data/site-content';
import { EASE_FLUID } from '@/lib/motion/variants';

const title = siteContent.hero.title;
const titleWords = title.split(' ');

const wordVariants = {
  hidden: { opacity: 0, y: '110%' },
  visible: (i: number) => ({
    opacity: 1,
    y: '0%',
    transition: { duration: 0.9, ease: EASE_FLUID, delay: 0.15 + i * 0.05 },
  }),
};

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const fieldY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const fieldOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative flex min-h-[100svh] items-center overflow-hidden pt-20"
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={prefersReducedMotion ? undefined : { y: fieldY, opacity: fieldOpacity }}
      >
        <OrganicField />
      </motion.div>

      <motion.div style={prefersReducedMotion ? undefined : { y: contentY }} className="relative w-full">
        <Container>
          <div className="grid grid-cols-1 gap-16 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="flex items-center gap-3 font-body text-[0.75rem] font-semibold uppercase tracking-[0.24em] text-champagne-dark">
                <span aria-hidden className="h-px w-8 bg-champagne-dark/60" />
                Swan Estética
              </p>

              <h1 className="mt-6 overflow-hidden">
                {titleWords.map((word, i) => (
                  <span key={word + i} className="inline-block overflow-hidden pb-1 align-top">
                    <motion.span
                      custom={i}
                      variants={prefersReducedMotion ? undefined : wordVariants}
                      initial={prefersReducedMotion ? undefined : 'hidden'}
                      animate={prefersReducedMotion ? undefined : 'visible'}
                      className="inline-block font-display text-[clamp(2.5rem,6.4vw,5.25rem)] font-medium leading-[1.05] text-text-primary"
                    >
                      {word}
                      {i < titleWords.length - 1 ? ' ' : ''}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.p
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 16 }}
                animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE_FLUID, delay: 0.6 }}
                className="mt-7 max-w-md text-balance text-base leading-relaxed text-text-secondary"
              >
                {siteContent.hero.subtitle}
              </motion.p>

              <motion.div
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 16 }}
                animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE_FLUID, delay: 0.75 }}
                className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4"
              >
                <Button href="#reservas" variant="primary">
                  {siteContent.hero.ctaPrimary}
                </Button>
                <Button href="#servicios" variant="ghost">
                  {siteContent.hero.ctaSecondary}
                </Button>
              </motion.div>
            </div>
          </div>
        </Container>
      </motion.div>

      <motion.div
        initial={prefersReducedMotion ? undefined : { opacity: 0 }}
        animate={prefersReducedMotion ? undefined : { opacity: 1 }}
        transition={{ duration: 1, delay: 1.3 }}
        className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-2 text-text-secondary"
      >
        <span className="font-body text-[0.6875rem] font-medium uppercase tracking-[0.2em]">
          Scroll
        </span>
        <span aria-hidden className="h-9 w-px bg-border-strong">
          <motion.span
            className="block h-3 w-px bg-champagne-dark"
            animate={prefersReducedMotion ? undefined : { y: [0, 24, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </span>
      </motion.div>
    </section>
  );
}

/** Layered flowing-line field — the abstract, non-literal "swan on water" motif. */
function OrganicField() {
  return (
    <svg
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <path
        d="M-100 620C160 560 260 760 560 700C860 640 940 420 1240 460C1460 490 1560 380 1720 340"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.35}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M-100 780C220 860 340 660 660 700C980 740 1040 900 1360 840C1500 815 1600 860 1740 900"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.22}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M-100 400C260 320 420 480 740 400C1060 320 1160 200 1460 260C1580 285 1680 240 1780 200"
        stroke="var(--border-strong)"
        strokeOpacity={0.5}
        strokeWidth={1}
        fill="none"
      />
      <path
        d="M700 -50C820 220 640 380 780 620C900 820 760 940 820 1080"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.18}
        strokeWidth={1.5}
        fill="none"
      />
    </svg>
  );
}
