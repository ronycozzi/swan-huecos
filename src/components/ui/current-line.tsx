'use client';

import { motion } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { drawLine } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';

type CurrentLineProps = {
  className?: string;
  flip?: boolean;
  /** Continuous, near-imperceptible sway after the initial draw-in — the page keeps living, not just reveal-once. */
  idle?: boolean;
};

/**
 * The recurring brand motif: a single flowing stroke evoking water/current
 * rather than a literal swan. Used as a section divider and behind the Hero
 * title, always drawn with the same line-draw motion language, then left
 * gently adrift so movement continues after entering the viewport.
 */
export function CurrentLine({ className, flip = false, idle = true }: CurrentLineProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const shouldSway = idle && !prefersReducedMotion;

  return (
    <motion.svg
      viewBox="0 0 1200 120"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn('w-full', flip && 'scale-x-[-1]', className)}
      animate={shouldSway ? { x: [0, 14, 0, -14, 0], y: [0, -3, 0, 3, 0] } : undefined}
      transition={shouldSway ? { duration: 16, repeat: Infinity, ease: 'easeInOut' } : undefined}
    >
      <motion.path
        d="M0 88C140 88 168 26 308 26C448 26 462 96 610 96C758 96 782 12 936 12C1060 12 1096 64 1200 64"
        stroke="var(--accent-champagne)"
        strokeWidth={1.5}
        strokeLinecap="round"
        initial={prefersReducedMotion ? undefined : 'hidden'}
        whileInView={prefersReducedMotion ? undefined : 'visible'}
        viewport={{ once: true, amount: 0.6 }}
        variants={drawLine}
      />
    </motion.svg>
  );
}
