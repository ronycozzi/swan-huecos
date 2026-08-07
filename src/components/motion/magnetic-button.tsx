'use client';

import { type ReactNode, type PointerEvent } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { SPRING } from '@/lib/motion/tokens';

/**
 * Wraps a single interactive child (a primary CTA) so it pulls gently
 * toward the cursor within its own bounds — a subtle, tasteful "alive"
 * cue on hover, not a cursor replacement. Scoped to marketing CTAs, not
 * the shared `Button` component itself: adding pointer-tracking to every
 * button in the app (including admin tables with dozens of row actions)
 * would add cost with no payoff there.
 */
export function MagneticButton({ children }: { children: ReactNode }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, SPRING.snappy);
  const springY = useSpring(y, SPRING.snappy);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - rect.left - rect.width / 2) * 0.35);
    y.set((event.clientY - rect.top - rect.height / 2) * 0.35);
  }

  function handlePointerLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={prefersReducedMotion ? undefined : { x: springX, y: springY }}
      className="inline-flex"
    >
      {children}
    </motion.div>
  );
}
