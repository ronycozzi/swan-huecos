'use client';

import { useState } from 'react';
import { motion } from 'motion/react';

import { cn } from '@/lib/cn';
import { isPastDay } from '@/lib/availability/time';
import { businessIsoDate } from '@/lib/business-time';
import { civilDateFromIsoDate, toCivilIsoDate } from '@/lib/civil-date';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import type { PublicLocale } from '@/lib/public-i18n';

type CalendarProps = {
  selectedDate: Date | null;
  onSelect: (date: Date) => void;
  /** Weekdays (0=domingo…6=sábado) with no BusinessHours row — real, not guessed. */
  closedWeekdays: number[];
  /**
   * "YYYY-MM-DD" dates a business-wide exception opens specially. They win
   * over `closedWeekdays`, which is a weekly rule and can't know about one
   * particular Sunday the salon decided to open.
   */
  openDates?: string[];
  /**
   * Fechas puntuales que el salón cerró (feriados, vacaciones), con su motivo
   * si lo cargaron. Se deshabilitan y lo dicen: un día cerrado que se ve
   * clickeable manda a la visitante a un mensaje de "no hay horarios" que se
   * lee como "está lleno".
   */
  closedDates?: { date: string; reason: string | null }[];
  locale: PublicLocale;
};

// Monday-first: `Intl.Locale('es-AR').getWeekInfo().firstDay` is 1, and the
// admin calendar already renders Monday-first. The public calendar was the
// only Sunday-first grid in the app.
const WEEKDAY_LABELS = {
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
} as const;

/** getDay() is Sunday-0; shift so Monday is column 0. */
function mondayFirstIndex(weekday: number): number {
  return (weekday + 6) % 7;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

export function Calendar({
  selectedDate,
  onSelect,
  closedWeekdays,
  openDates = [],
  closedDates = [],
  locale,
}: CalendarProps) {
  const closedByDate = new Map(closedDates.map((entry) => [entry.date, entry.reason]));
  const prefersReducedMotion = usePrefersReducedMotion();
  const today = startOfDay(civilDateFromIsoDate(businessIsoDate(new Date())));
  const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstWeekday = mondayFirstIndex(new Date(year, month, 1).getDay());
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<Date | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];

  const minMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const maxMonth = new Date(today.getFullYear(), today.getMonth() + 2, 1);
  const canGoPrev = viewDate > minMonth;
  const canGoNext = viewDate < maxMonth;

  const rawMonthLabel = viewDate.toLocaleDateString(locale === 'en' ? 'en-US' : 'es', {
    month: 'long',
    year: 'numeric',
  });
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);

  return (
    <div className="border border-border bg-surface-solid">
      <div className="flex items-center justify-between bg-champagne-dark px-5 py-4">
        <button
          type="button"
          aria-label={locale === 'en' ? 'Previous month' : 'Mes anterior'}
          disabled={!canGoPrev}
          onClick={() => setViewDate(new Date(year, month - 1, 1))}
          className="flex h-11 w-11 items-center justify-center text-bg-primary/70 transition-colors duration-200 hover:text-bg-primary disabled:pointer-events-none disabled:opacity-30"
        >
          ‹
        </button>
        <p className="font-display text-lg font-medium tracking-[0.01em] text-bg-primary">
          {monthLabel}
        </p>
        <button
          type="button"
          aria-label={locale === 'en' ? 'Next month' : 'Mes siguiente'}
          disabled={!canGoNext}
          onClick={() => setViewDate(new Date(year, month + 1, 1))}
          className="flex h-11 w-11 items-center justify-center text-bg-primary/70 transition-colors duration-200 hover:text-bg-primary disabled:pointer-events-none disabled:opacity-30"
        >
          ›
        </button>
      </div>

      <div className="p-3 sm:p-5">
        {/* Tighter padding/gap on mobile — at p-5/gap-1.5 the 7 columns
            resolved to ~30-36px wide cells inside this widget's own p-6
            container, well under the 44px touch target used everywhere
            else (header hamburger, calendar nav buttons) despite the cells
            themselves being h-11. This claws back enough width to get
            closer to that floor without reflowing the grid on desktop. */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {WEEKDAY_LABELS[locale].map((label) => (
            <span
              key={label}
              className="flex h-8 items-center justify-center font-body text-[0.6875rem] font-semibold uppercase text-text-secondary"
            >
              {label}
            </span>
          ))}

          {cells.map((date, i) => {
            if (!date) return <span key={`empty-${i}`} />;

            const isoDate = toCivilIsoDate(date);
            const exceptionallyOpen = openDates.includes(isoDate);
            const closedException = closedByDate.has(isoDate);
            const disabled =
              isPastDay(date, today) ||
              closedException ||
              (closedWeekdays.includes(date.getDay()) && !exceptionallyOpen);
            const isSelected = selectedDate ? isSameDay(date, selectedDate) : false;
            const isToday = isSameDay(date, today);

            return (
              <button
                key={date.toISOString()}
                type="button"
                disabled={disabled}
                // Without this the accessible name is a bare "15" — a
                // screen-reader user tabbing the grid hears "14, 15, 17…"
                // with no weekday, no month, and no clue why 16 was skipped
                // (closed days are `disabled`, so they leave the tab order
                // silently).
                aria-label={
                  (() => {
                    const label = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    }).format(date);
                    return closedException
                      ? `${label} — ${locale === 'en' ? 'closed' : 'cerrado'}${closedByDate.get(isoDate) ? `: ${closedByDate.get(isoDate)}` : ''}`
                      : label;
                  })()
                }
                title={
                  closedException
                    ? `${locale === 'en' ? 'Closed' : 'Cerrado'}${closedByDate.get(isoDate) ? `: ${closedByDate.get(isoDate)}` : ''}`
                    : undefined
                }
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                onClick={() => onSelect(date)}
                className={cn(
                  'relative flex h-11 items-center justify-center font-body text-sm transition-colors duration-200',
                  'disabled:pointer-events-none disabled:text-text-secondary/30',
                  !disabled && !isSelected && 'text-text-primary hover:bg-champagne-soft',
                  isSelected && 'text-bg-primary',
                )}
              >
                {isSelected ? (
                  <motion.span
                    layoutId="calendar-selected-day"
                    className="absolute inset-0 bg-champagne-dark"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                ) : null}
                <span className="relative z-10">{date.getDate()}</span>
                {isToday && !isSelected ? (
                  <span aria-hidden className="absolute bottom-1.5 h-1 w-1 rounded-full bg-wine" />
                ) : null}
                {/* Un cierre puntual se ve distinto de un día que el salón
                    nunca abre: si no, un feriado gris en medio de la semana
                    se lee como un error de la web. */}
                {closedException ? (
                  <span
                    aria-hidden
                    className="absolute inset-x-2.5 top-1/2 h-px -translate-y-1/2 bg-text-secondary/35"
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
