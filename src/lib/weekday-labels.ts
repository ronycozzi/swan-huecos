import type { Locale } from '@/lib/i18n/locale-client';

/** 0=domingo … 6=sábado, matching Prisma's weekday convention (JS Date#getDay()). */
export const WEEKDAY_LABELS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const WEEKDAY_LABELS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** Locale-aware weekday label for UI. Keep `WEEKDAY_LABELS` as Spanish so
 * server-side validation remains backwards-compatible and deterministic. */
export function weekdayLabel(weekday: number, locale: Locale = 'es'): string {
  const labels = locale === 'en' ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS;
  return labels[weekday] ?? '';
}

export function weekdayLabels(locale: Locale = 'es'): readonly string[] {
  return locale === 'en' ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS;
}
