import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { Reveal } from '@/components/ui/reveal';
import { fadeUp, staggerChildren } from '@/lib/motion/variants';

type SectionHeadingProps = {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
  /** Per-section tonal note — wine reserved for one section at a time so it
   * reads as a deliberate shift, not a random color swap. */
  accent?: 'champagne' | 'wine';
};

/**
 * Recurring signature pattern: tracked eyebrow with a short drawn rule,
 * then a large serif title. Reused by every section for a coherent rhythm.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
  accent = 'champagne',
}: SectionHeadingProps) {
  const accentColor = accent === 'wine' ? 'text-wine' : 'text-champagne-dark';
  const accentRule = accent === 'wine' ? 'bg-wine/60' : 'bg-champagne-dark/60';

  return (
    <Reveal
      variants={staggerChildren(0.1)}
      className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}
    >
      <Reveal
        as="p"
        variants={fadeUp}
        className={cn(
          'flex items-center gap-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.24em]',
          accentColor,
          align === 'center' && 'justify-center',
        )}
      >
        <span aria-hidden className={cn('h-px w-8', accentRule)} />
        {eyebrow}
      </Reveal>
      <Reveal
        as="h2"
        variants={fadeUp}
        className="mt-4 text-balance font-display text-[clamp(2.25rem,4.6vw,4.25rem)] font-medium leading-[1.05] text-text-primary"
      >
        {title}
      </Reveal>
      {description ? (
        <Reveal
          as="p"
          variants={fadeUp}
          className="mt-5 text-balance text-base leading-relaxed text-text-secondary"
        >
          {description}
        </Reveal>
      ) : null}
    </Reveal>
  );
}
