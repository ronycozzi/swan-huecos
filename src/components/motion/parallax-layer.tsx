'use client';

import { type CSSProperties, type ReactNode, type RefObject } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';

type ParallaxLayerProps = {
  children?: ReactNode;
  /** The section this layer's scroll range is measured against. */
  sectionRef: RefObject<HTMLElement | null>;
  /** Total px of vertical travel from the section entering to leaving view. */
  speed?: number;
  className?: string;
  /** Static styles (e.g. a background gradient) merged with the scroll-driven `y`. */
  style?: CSSProperties;
};

/**
 * Moves its content vertically at a different rate than normal document
 * flow while `sectionRef` crosses the viewport — the classic depth cue
 * ("background and foreground move at different speeds") that was missing
 * from every section except the Hero. Reused across Nosotros, Profesionales,
 * Reservas and the Footer rather than each section rolling its own
 * `useScroll`/`useTransform` pair.
 */
export function ParallaxLayer({ children, sectionRef, speed = 60, className, style }: ParallaxLayerProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-speed, speed]);

  return (
    <motion.div
      aria-hidden
      className={className}
      style={prefersReducedMotion ? style : { ...style, y }}
    >
      {children}
    </motion.div>
  );
}
