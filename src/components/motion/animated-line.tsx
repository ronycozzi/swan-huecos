'use client';

import { useId } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { cn } from '@/lib/cn';

type AnimatedLineProps = {
  sectionRef: React.RefObject<HTMLElement | null>;
  /** Mirrors the path and gradient direction — variety between seams. */
  flip?: boolean;
  /** The color this seam fades INTO (the entering section's own background). */
  toBackground?: string;
};

/**
 * The narrative line marking every section seam on the page — one motion
 * language, not one-off dividers. Mounted as the first child of the
 * *entering* section: that section paints its own background before its
 * children, so this can sit at `-z-10` (visible above that background,
 * behind normal content) and bleed upward past the section's own top edge
 * into the seam — no changes to the previous section's `overflow-hidden`
 * (which only clips that section's own children) needed.
 *
 * `-z-10` only buys "behind normal content" INSIDE this section's stacking
 * context. The upward bleed lands in the *previous* section, and when the
 * entering section is itself a stacking context (`relative z-0`, which
 * Servicios and Reservas need) that whole context — this band included —
 * paints after everything in the previous section, content and all. The
 * crossfade below reaches ~55% opacity by the bottom of the Hero, and
 * compositing it over content collapses contrast: the Hero CTA painted
 * #9b9489 instead of #5c5145 (its label 6.2:1 → 2.1:1), the ghost CTA
 * next to it 10.8:1 → 2.7:1, the last FAQ question 9.7:1 → 4.2:1 — all
 * measured off screenshots, all below the 4.5:1 of WCAG AA. So the
 * previous section owes this band one thing — its content must sit
 * above it, via
 * `relative z-10` on the content wrapper, never on the section itself,
 * which would hide the seam behind that section's background. See
 * hero.tsx and reservation-faq.tsx.
 *
 * Drawn via `pathLength` (same idiom as `drawLine` in lib/motion/variants.ts)
 * scrubbed against the scroll distance of the seam itself, not a
 * `whileInView` once-trigger — this is what makes it progress with scroll
 * instead of just decorating a moment. Pairs the line with a background
 * crossfade (transparent → the entering section's color, across the full
 * band) so the previous section's own texture and lines keep showing
 * through near the top of the seam instead of getting pasted over by a
 * flat rectangle — only the bottom of the band commits to the entering
 * section's solid color.
 */
export function AnimatedLine({
  sectionRef,
  flip = false,
  toBackground = 'var(--bg-secondary)',
}: AnimatedLineProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 0.95', 'start 0.1'],
  });
  const pathLength = useTransform(scrollYProgress, [0, 1], [0, 1]);
  // Unique per mount — this component is mounted 5 times on the same page
  // (once per section seam), and `flip` only has two states, so a
  // hardcoded id collided across sections (invalid duplicate SVG ids,
  // `url(#...)` resolving to the wrong section's gradient).
  const uid = useId();
  const gradId = `swan-line-desktop-${uid}`;
  const gradIdMobile = `swan-line-mobile-${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-[clamp(220px,28vw,340px)] -z-10 h-[clamp(340px,44vw,560px)] overflow-hidden"
    >
      {/* Background crossfade — smooths the hard color cut between sections. */}
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(to bottom, transparent 0%, ${toBackground} 100%)` }}
      />
      <svg
        viewBox="0 0 1440 560"
        preserveAspectRatio="none"
        className={cn('hidden h-full w-full sm:block', flip && 'scale-x-[-1]')}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0%" stopColor="var(--accent-champagne)" stopOpacity="0.95" />
            <stop offset="35%" stopColor="var(--accent-wine)" stopOpacity="0.8" />
            <stop offset="65%" stopColor="var(--accent-dark)" stopOpacity="0.75" />
            <stop offset="100%" stopColor="var(--accent-champagne)" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <motion.path
          d="M-40 220C180 300 320 140 560 210C800 280 880 100 1120 190C1300 260 1380 160 1480 220"
          stroke="var(--accent-wine)"
          strokeOpacity={0.2}
          strokeWidth={5}
          strokeLinecap="round"
          fill="none"
          style={{ pathLength: prefersReducedMotion ? 1 : pathLength }}
        />
        <motion.path
          d="M-40 40C220 120 340 20 560 90C780 160 860 40 1080 130C1260 200 1360 120 1480 180"
          stroke={`url(#${gradId})`}
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
          style={{ pathLength: prefersReducedMotion ? 1 : pathLength }}
        />
      </svg>
      <svg
        viewBox="0 0 480 560"
        preserveAspectRatio="none"
        className={cn('block h-full w-full sm:hidden', flip && 'scale-x-[-1]')}
      >
        <defs>
          <linearGradient id={gradIdMobile} x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0%" stopColor="var(--accent-champagne)" stopOpacity="0.95" />
            <stop offset="45%" stopColor="var(--accent-wine)" stopOpacity="0.8" />
            <stop offset="100%" stopColor="var(--accent-champagne)" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <motion.path
          d="M-20 60C140 100 200 40 260 100C330 168 380 90 500 140"
          stroke={`url(#${gradIdMobile})`}
          strokeWidth={2.25}
          strokeLinecap="round"
          fill="none"
          style={{ pathLength: prefersReducedMotion ? 1 : pathLength }}
        />
      </svg>
    </div>
  );
}
