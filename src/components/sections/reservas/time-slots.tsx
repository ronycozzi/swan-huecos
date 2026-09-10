'use client';

import { motion } from 'motion/react';

import { cn } from '@/lib/cn';
import type { ComputedSlot } from '@/lib/availability/engine';
import { SlotStateIcon, slotColors, slotLabels } from '@/components/sections/reservas/slot-visuals';
import { staggerChildren, fadeUp } from '@/lib/motion/variants';
import { SPRING } from '@/lib/motion/tokens';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import type { PublicLocale } from '@/lib/public-i18n';

type TimeSlotsProps = {
  slots: ComputedSlot[];
  selectedTime: string | null;
  onSelect: (time: string) => void;
  locale?: PublicLocale;
};

export function TimeSlots({ slots, selectedTime, onSelect, locale = 'es' }: TimeSlotsProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  if (slots.length === 0) {
    return (
      // Deliberately generic: the engine returns no slots for several
      // distinct reasons (day closed, no professional offers this service,
      // nobody works this weekday, the service doesn't fit the open window,
      // every remaining slot today already passed) and this component can't
      // tell them apart. The previous copy — "La estética no abre este día."
      // — was only true for one of them, and that one is already unreachable
      // because closed weekdays are disabled in the calendar, so in practice
      // it only ever appeared when it was wrong.
      <p className="border border-border bg-surface p-5 text-sm text-text-secondary">
        {locale === 'en'
          ? 'There are no available times on this date. Please try another date.'
          : 'No hay horarios disponibles para este día. Probá con otra fecha.'}
      </p>
    );
  }

  return (
    <motion.div
      variants={prefersReducedMotion ? undefined : staggerChildren(0.02)}
      initial={prefersReducedMotion ? undefined : 'hidden'}
      animate={prefersReducedMotion ? undefined : 'visible'}
      className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 sm:grid-cols-4"
    >
      {slots.map((slot) => {
        const isAvailable = slot.state === 'available';
        // Gated on `isAvailable` too — without this, a `selectedTime` that
        // no longer matches this slot's real state (e.g. carried over from
        // before a professional change, or a slot that filled up between
        // fetches) rendered with the same highlighted "selected" look as a
        // genuinely available, current selection, with no visual signal
        // that it was actually busy/disabled underneath.
        const isSelected = isAvailable && selectedTime === slot.time;
        return (
          <motion.button
            key={slot.time}
            type="button"
            variants={prefersReducedMotion ? undefined : fadeUp}
            disabled={!isAvailable}
            aria-pressed={isSelected}
            aria-label={`${slot.time} — ${slotLabels[slot.state][locale]}`}
            onClick={() => onSelect(slot.time)}
            whileHover={isAvailable && !prefersReducedMotion ? { y: -2 } : undefined}
            whileTap={isAvailable && !prefersReducedMotion ? { scale: 0.97 } : undefined}
            transition={{ type: 'spring', ...SPRING.snappy }}
            className={cn(
              'flex items-center justify-center gap-1.5 border px-3 py-2.5 font-body text-sm transition-colors duration-200',
              isSelected
                ? 'border-champagne-dark bg-champagne-dark text-bg-primary'
                : cn(slotColors[slot.state], !isAvailable && 'cursor-not-allowed opacity-70'),
            )}
          >
            {!isSelected && <SlotStateIcon state={slot.state} />}
            {slot.time}
          </motion.button>
        );
      })}
    </motion.div>
  );
}
