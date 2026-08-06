'use client';

import { useState } from 'react';
import { motion } from 'motion/react';

import { cn } from '@/lib/cn';
import { isPastDay } from '@/lib/availability/time';

type CalendarProps = {
  selectedDate: Date | null;
  onSelect: (date: Date) => void;
  /** Weekdays (0=domingo…6=sábado) with no BusinessHours row — real, not guessed. */
  closedWeekdays: number[];
};

const WEEKDAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

export function Calendar({ selectedDate, onSelect, closedWeekdays }: CalendarProps) {
  const today = startOfDay(new Date());
  const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<Date | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];

  const minMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const maxMonth = new Date(today.getFullYear(), today.getMonth() + 2, 1);
  const canGoPrev = viewDate > minMonth;
  const canGoNext = viewDate < maxMonth;

  const rawMonthLabel = viewDate.toLocaleDateString('es', { month: 'long', year: 'numeric' });
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);

  return (
    <div className="border border-border bg-surface-solid">
      <div className="flex items-center justify-between bg-champagne-dark px-5 py-4">
        <button
          type="button"
          aria-label="Mes anterior"
          disabled={!canGoPrev}
          onClick={() => setViewDate(new Date(year, month - 1, 1))}
          className="flex h-7 w-7 items-center justify-center text-bg-primary/70 transition-colors duration-200 hover:text-bg-primary disabled:pointer-events-none disabled:opacity-30"
        >
          ‹
        </button>
        <p className="font-display text-lg font-medium tracking-[0.01em] text-bg-primary">
          {monthLabel}
        </p>
        <button
          type="button"
          aria-label="Mes siguiente"
          disabled={!canGoNext}
          onClick={() => setViewDate(new Date(year, month + 1, 1))}
          className="flex h-7 w-7 items-center justify-center text-bg-primary/70 transition-colors duration-200 hover:text-bg-primary disabled:pointer-events-none disabled:opacity-30"
        >
          ›
        </button>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAY_LABELS.map((label) => (
            <span
              key={label}
              className="flex h-8 items-center justify-center font-body text-[0.6875rem] font-semibold uppercase text-text-secondary"
            >
              {label}
            </span>
          ))}

          {cells.map((date, i) => {
            if (!date) return <span key={`empty-${i}`} />;

            const disabled = isPastDay(date, today) || closedWeekdays.includes(date.getDay());
            const isSelected = selectedDate ? isSameDay(date, selectedDate) : false;
            const isToday = isSameDay(date, today);

            return (
              <button
                key={date.toISOString()}
                type="button"
                disabled={disabled}
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                onClick={() => onSelect(date)}
                className={cn(
                  'relative flex h-10 items-center justify-center font-body text-sm transition-colors duration-200',
                  'disabled:pointer-events-none disabled:text-text-secondary/30',
                  !disabled && !isSelected && 'text-text-primary hover:bg-champagne-soft',
                  isSelected && 'text-bg-primary',
                )}
              >
                {isSelected ? (
                  <motion.span
                    layoutId="calendar-selected-day"
                    className="absolute inset-0 bg-champagne-dark"
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  />
                ) : null}
                <span className="relative z-10">{date.getDate()}</span>
                {isToday && !isSelected ? (
                  <span
                    aria-hidden
                    className="absolute bottom-1.5 h-1 w-1 rounded-full bg-champagne-dark"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
