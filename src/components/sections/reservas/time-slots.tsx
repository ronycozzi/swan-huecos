'use client';

import { motion } from 'motion/react';

import { cn } from '@/lib/cn';
import type { ComputedSlot } from '@/lib/availability/engine';
import { SlotStateIcon, slotColors, slotLabels } from '@/components/sections/reservas/slot-visuals';
import { staggerChildren, fadeUp } from '@/lib/motion/variants';

type TimeSlotsProps = {
  slots: ComputedSlot[];
  selectedTime: string | null;
  onSelect: (time: string) => void;
};

export function TimeSlots({ slots, selectedTime, onSelect }: TimeSlotsProps) {
  if (slots.length === 0) {
    return (
      <p className="border border-border bg-surface p-5 text-sm text-text-secondary">
        La estética no abre este día.
      </p>
    );
  }

  return (
    <motion.div
      variants={staggerChildren(0.02)}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-3 gap-2.5 sm:grid-cols-4"
    >
      {slots.map((slot) => {
        const isAvailable = slot.state === 'available';
        const isSelected = selectedTime === slot.time;
        return (
          <motion.button
            key={slot.time}
            type="button"
            variants={fadeUp}
            disabled={!isAvailable}
            aria-pressed={isSelected}
            aria-label={`${slot.time} — ${slotLabels[slot.state]}`}
            onClick={() => onSelect(slot.time)}
            whileHover={isAvailable ? { y: -2 } : undefined}
            whileTap={isAvailable ? { scale: 0.97 } : undefined}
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
