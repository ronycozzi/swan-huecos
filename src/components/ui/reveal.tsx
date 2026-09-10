'use client';

import { motion, type Variants } from 'motion/react';
import type { ReactNode } from 'react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { fadeUp } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';

const tags = {
  div: motion.div,
  p: motion.p,
  h2: motion.h2,
} as const;

type RevealTag = keyof typeof tags;

type RevealProps = {
  children: ReactNode;
  as?: RevealTag;
  variants?: Variants;
  delay?: number;
  className?: string;
  /** Fraction of the element that must be visible before it reveals. */
  amount?: number;
};

/**
 * Scroll-triggered reveal used across every section so motion reads as one
 * consistent language instead of ad-hoc per-component animation.
 */
export function Reveal({
  children,
  as = 'div',
  variants = fadeUp,
  delay = 0,
  className,
  amount = 0.3,
}: RevealProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const MotionTag = tags[as];

  if (prefersReducedMotion) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <MotionTag
      // `reveal`: la marca que usa globals.css para que, SIN JavaScript, esto
      // no quede invisible para siempre. `whileInView` necesita el observer,
      // y sin él el estado "hidden" que Motion escribe como style inline en el
      // primer render no se levanta nunca. Ver @media (scripting: none).
      className={cn('reveal', className)}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount }}
      variants={variants}
      transition={{ delay }}
    >
      {children}
    </MotionTag>
  );
}
