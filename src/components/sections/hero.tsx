'use client';

import { Fragment, useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import type { siteContent } from '@/lib/data/site-content';
import { EASE_FLUID, EASE_SOFT } from '@/lib/motion/variants';
import { DURATION, SCALE } from '@/lib/motion/tokens';

const wordVariants = {
  hidden: { opacity: 0, y: '110%' },
  visible: (i: number) => ({
    opacity: 1,
    y: '0%',
    transition: { duration: 1, ease: EASE_FLUID, delay: 0.2 + i * 0.055 },
  }),
};

export function Hero({ content }: { content: (typeof siteContent)['hero'] }) {
  const titleWords = content.title.split(' ');
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const fieldY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const fieldOpacity = useTransform(scrollYProgress, [0, 1], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative flex min-h-[100svh] items-center overflow-hidden pt-20"
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        initial={prefersReducedMotion ? undefined : { opacity: 0 }}
        animate={prefersReducedMotion ? undefined : { opacity: 1 }}
        transition={{ duration: DURATION.editorial, ease: EASE_SOFT }}
      >
        <motion.div
          className="absolute inset-0"
          style={prefersReducedMotion ? undefined : { y: fieldY, opacity: fieldOpacity }}
        >
          <OrganicField idle={!prefersReducedMotion} />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(52% 46% at 22% 42%, rgba(232,231,227,0.55) 0%, rgba(232,231,227,0) 68%)',
            }}
          />
          {/* Second, independent light-shift layer — subtle, ambient, hidden on
              mobile so small screens carry one fewer animated layer. */}
          <motion.div
            aria-hidden
            className="absolute inset-0 hidden sm:block"
            style={{
              background:
                'radial-gradient(46% 40% at 76% 28%, rgba(138,115,88,0.16) 0%, rgba(138,115,88,0) 70%)',
            }}
            animate={prefersReducedMotion ? undefined : { opacity: [0.4, 0.85, 0.4] }}
            transition={
              prefersReducedMotion
                ? undefined
                : { duration: DURATION.ambient, repeat: Infinity, ease: 'easeInOut' }
            }
          />
        </motion.div>
      </motion.div>

      <motion.div style={prefersReducedMotion ? undefined : { y: contentY }} className="relative w-full">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-9 xl:col-span-8">
              <p className="flex items-center gap-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.32em] text-champagne-dark">
                <span aria-hidden className="h-px w-10 bg-champagne-dark/60" />
                Swan Estética
              </p>

              <h1 className="mt-7 overflow-hidden">
                {titleWords.map((word, i) => (
                  <Fragment key={word + i}>
                    <span className="inline-block overflow-hidden pb-2 align-top">
                      <motion.span
                        custom={i}
                        variants={prefersReducedMotion ? undefined : wordVariants}
                        initial={prefersReducedMotion ? undefined : 'hidden'}
                        animate={prefersReducedMotion ? undefined : 'visible'}
                        className="inline-block font-display text-[clamp(2.75rem,6.4vw,6rem)] font-medium leading-[1] tracking-[-0.01em] text-text-primary"
                      >
                        {word}
                      </motion.span>
                    </span>
                    {/* Real space as a sibling, outside the clipped box — keeps
                        the accessible text "word word" instead of "wordword".
                        Sized to match the word glyphs so the gap reads correctly
                        at this display scale instead of the inherited body size. */}
                    {i < titleWords.length - 1 ? (
                      <span className="inline-block font-display text-[clamp(2.75rem,6.4vw,6rem)]">
                        {' '}
                      </span>
                    ) : null}
                  </Fragment>
                ))}
              </h1>

              <div className="mt-9 grid grid-cols-1 gap-8 sm:grid-cols-12 sm:items-end">
                <motion.p
                  initial={prefersReducedMotion ? undefined : { opacity: 0, y: 16 }}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE_FLUID, delay: 0.7 }}
                  className="text-balance text-base leading-relaxed text-text-secondary sm:col-span-7"
                >
                  {content.subtitle}
                </motion.p>

                <motion.div
                  initial={prefersReducedMotion ? undefined : { opacity: 0, y: 16 }}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE_FLUID, delay: 0.82 }}
                  className="flex flex-wrap items-center gap-x-8 gap-y-4 sm:col-span-5 sm:justify-end"
                >
                  <Button href="#reservas" variant="primary">
                    {content.ctaPrimary}
                  </Button>
                  <Button href="#servicios" variant="ghost">
                    {content.ctaSecondary}
                  </Button>
                </motion.div>
              </div>
            </div>
          </div>
        </Container>
      </motion.div>

      <motion.div
        initial={prefersReducedMotion ? undefined : { opacity: 0 }}
        animate={prefersReducedMotion ? undefined : { opacity: 1 }}
        transition={{ duration: 1, delay: 1.5 }}
        className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-2 text-text-secondary"
      >
        <span className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.28em]">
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
function OrganicField({ idle }: { idle: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
      animate={
        idle
          ? { x: [0, 10, 0, -10, 0], y: [0, -6, 0, 6, 0], scale: [SCALE.breatheMin, SCALE.breatheMax, SCALE.breatheMin] }
          : undefined
      }
      transition={idle ? { duration: 22, repeat: Infinity, ease: 'easeInOut' } : undefined}
    >
      <path
        d="M-100 620C160 560 260 760 560 700C860 640 940 420 1240 460C1460 490 1560 380 1720 340"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.4}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M-100 780C220 860 340 660 660 700C980 740 1040 900 1360 840C1500 815 1600 860 1740 900"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.24}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M-100 400C260 320 420 480 740 400C1060 320 1160 200 1460 260C1580 285 1680 240 1780 200"
        stroke="var(--border-strong)"
        strokeOpacity={0.55}
        strokeWidth={1}
        fill="none"
      />
      <path
        d="M700 -50C820 220 640 380 780 620C900 820 760 940 820 1080"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.2}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M1180 -60C1260 140 1120 260 1220 460C1310 640 1500 660 1560 840"
        stroke="var(--accent-dark)"
        strokeOpacity={0.14}
        strokeWidth={1}
        fill="none"
      />
    </motion.svg>
  );
}
