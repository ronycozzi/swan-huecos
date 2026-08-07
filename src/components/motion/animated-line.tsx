'use client';

import { motion, useScroll, useTransform } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';

/**
 * The one real narrative line — replaces the "draw once then idle" feel of
 * `CurrentLine` for this specific seam. Mounted as the first child of
 * `ServicesSection`: the section paints its own background before its
 * children, so this can sit at `-z-10` (visible above that background,
 * behind normal content) and bleed upward past the section's own top edge
 * into the seam where Hero ends — no changes to Hero's markup or its
 * `overflow-hidden` (which only clips Hero's own children) are needed.
 *
 * Drawn via `pathLength` (same idiom as `drawLine` in lib/motion/variants.ts)
 * scrubbed against the scroll distance of the Hero→Services seam itself,
 * not a `whileInView` once-trigger — this is what makes it progress with
 * scroll instead of just decorating a moment.
 */
export function AnimatedLine({ sectionRef }: { sectionRef: React.RefObject<HTMLElement | null> }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 0.9', 'start 0.15'],
  });
  const pathLength = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-[clamp(140px,18vw,220px)] -z-10 h-[clamp(220px,30vw,380px)] overflow-hidden"
    >
      <svg
        viewBox="0 0 1440 560"
        preserveAspectRatio="none"
        className="hidden h-full w-full sm:block"
      >
        <motion.path
          d="M-40 40C220 120 340 20 560 90C780 160 860 40 1080 130C1260 200 1360 120 1480 180"
          stroke="var(--accent-champagne)"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
          style={{ pathLength: prefersReducedMotion ? 1 : pathLength }}
        />
      </svg>
      <svg
        viewBox="0 0 480 560"
        preserveAspectRatio="none"
        className="block h-full w-full sm:hidden"
      >
        <motion.path
          d="M-20 60C140 100 200 40 260 100C330 168 380 90 500 140"
          stroke="var(--accent-champagne)"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
          style={{ pathLength: prefersReducedMotion ? 1 : pathLength }}
        />
      </svg>
    </div>
  );
}
