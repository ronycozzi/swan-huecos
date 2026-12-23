import type { AdminMessages } from '@/lib/i18n/admin-messages';
import { BUSINESS_TIME_ZONE } from '@/lib/business-time';
import type { WaitlistWindow } from '@/lib/gaps/schema';

/** 90 → "1 h 30", 50 → "50 min". La misma forma que usa la portada. */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

export function formatClock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function windowLabel(window: WaitlistWindow, { text: t }: AdminMessages): string {
  if (window === 'morning') return t('a la mañana', 'mornings');
  if (window === 'afternoon') return t('a la tarde', 'afternoons');
  return t('cualquier horario', 'any time');
}

export function waitingSinceLabel(iso: string, now: Date, { plural, text: t }: AdminMessages) {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return t('desde hoy', 'since today');
  return plural(days, 'hace 1 día', `hace ${days} días`, 'for 1 day', `for ${days} days`);
}

export function formatWhen(iso: string, dateLocale: AdminMessages['dateLocale']): string {
  return new Intl.DateTimeFormat(dateLocale, {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}
