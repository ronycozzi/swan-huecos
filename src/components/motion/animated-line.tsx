'use client';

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
 * The real narrative line — replaces the "draw once then idle" feel of
 * `CurrentLine` for a section seam. Mounted as the first child of the
 * *entering* section: that section paints its own background before its
 * children, so this can sit at `-z-10` (visible above that background,
 * behind normal content) and bleed upward past the section's own top edge
 * into the seam — no changes to the previous section's markup or its
 * `overflow-hidden` (which only clips that section's own children) needed.
 *
 * Drawn via `pathLength` (same idiom as `drawLine` in lib/motion/variants.ts)
 * scrubbed against the scroll distance of the seam itself, not a
 * `whileInView` once-trigger — this is what makes it progress with scroll
 * instead of just decorating a moment. Pairs the line with a background
 * crossfade (transparent → the entering section's color) so the two
 * sections' backgrounds blend across the seam instead of cutting hard at
 * the section boundary.
 */
export function AnimatedLine({ sectionRef, flip = false, toBackground = 'var(--bg-secondary)' }: AnimatedLineProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 0.95', 'start 0.1'],
  });
  const pathLength = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const gradId = flip ? 'swan-line-desktop-b' : 'swan-line-desktop-a';
  const gradIdMobile = flip ? 'swan-line-mobile-b' : 'swan-line-mobile-a';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-[clamp(160px,20vw,260px)] -z-10 h-[clamp(260px,34vw,420px)] overflow-hidden"
    >
      {/* Background crossfade — smooths the hard color cut between sections. */}
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(to bottom, transparent 0%, ${toBackground} 88%)` }}
      />
      <svg
        viewBox="0 0 1440 560"
        preserveAspectRatio="none"
        className={cn('hidden h-full w-full sm:block', flip && 'scale-x-[-1]')}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0%" stopColor="var(--accent-champagne)" stopOpacity="0.95" />
            <stop offset="50%" stopColor="var(--accent-dark)" stopOpacity="0.75" />
            <stop offset="100%" stopColor="var(--accent-champagne)" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <motion.path
          d="M-40 220C180 300 320 140 560 210C800 280 880 100 1120 190C1300 260 1380 160 1480 220"
          stroke="var(--accent-champagne)"
          strokeOpacity={0.22}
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
            <stop offset="60%" stopColor="var(--accent-dark)" stopOpacity="0.75" />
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
