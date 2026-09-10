'use client';

import { useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/cn';
import { BUSINESS_TIME_ZONE } from '@/lib/business-time';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export type NextAppointmentData = {
  startsAt: string;
  endsAt: string;
  serviceName: string;
  professionalName: string;
  clientName: string;
  isOngoing: boolean;
};

function useNow(intervalMs: number) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    // Deferred, not called synchronously in the effect body — avoids the
    // server/client render mismatch of computing `new Date()` at render time
    // while still filling in the countdown right after mount.
    const timeoutId = setTimeout(tick, 0);
    const intervalId = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [intervalMs]);

  return now;
}

function formatCountdown(
  target: Date,
  now: Date,
  text: (spanish: string, english: string) => string,
): string {
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMin <= 0) return text('ahora', 'now');
  if (diffMin < 60) return `${diffMin} ${text('min', 'min')}`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24)
    return mins > 0
      ? `${hours} ${text('h', 'h')} ${mins} ${text('min', 'min')}`
      : `${hours} ${text('h', 'h')}`;
  const days = Math.floor(hours / 24);
  return `${days} ${text('d', 'd')}`;
}

/**
 * The single most time-sensitive fact on the dashboard: what's happening
 * right now, or what's coming up next. Ticks client-side (30s) so "en 12
 * min" keeps counting down without a page reload — everything else on the
 * dashboard is server-rendered on load and doesn't need that.
 */
export function NextAppointmentCard({ appointment }: { appointment: NextAppointmentData | null }) {
  const now = useNow(30_000);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);

  if (!appointment) {
    return (
      <div className="rounded-sm border border-border bg-surface-solid p-6 shadow-[0_12px_30px_-28px_rgba(37,37,35,0.7)]">
        <EmptyState
          title={t(
            'No hay turnos en curso ni próximos',
            'There are no ongoing or upcoming appointments',
          )}
        />
      </div>
    );
  }

  const startsAt = new Date(appointment.startsAt);
  const endsAt = new Date(appointment.endsAt);
  const referenceTarget = appointment.isOngoing ? endsAt : startsAt;
  const countdown = now ? formatCountdown(referenceTarget, now, t) : null;
  const dateLabel = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(startsAt);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-sm border p-6 shadow-[0_16px_34px_-30px_rgba(37,37,35,0.75)] sm:p-7',
        appointment.isOngoing
          ? 'border-state-available/40 bg-state-available-surface'
          : 'border-champagne-dark/30 bg-champagne-soft',
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-14 -top-16 h-44 w-44 rounded-full border border-current opacity-[0.07]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -right-4 -top-8 h-28 w-28 rounded-full border border-current opacity-[0.09]"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Badge tone={appointment.isOngoing ? 'success' : 'neutral'} icon={false}>
          {appointment.isOngoing
            ? t('En curso', 'Ongoing')
            : t('Próximo turno', 'Next appointment')}
        </Badge>
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-text-secondary">
          {dateLabel}
        </p>
      </div>

      <div className="relative mt-6 grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          {/* h2, not h3 — this card renders directly under the dashboard's
              h1 and above two sibling h2 sections, so h3 made the page read
              h1 → h3 → h2, the only skipped level in the app. */}
          <h2 className="font-display text-3xl font-medium leading-tight tracking-[-0.01em] text-text-primary sm:text-[2rem]">
            {appointment.serviceName}
          </h2>
          <p className="mt-1.5 text-sm text-text-secondary">
            {appointment.clientName} — {appointment.professionalName}
          </p>
        </div>

        {countdown ? (
          <div className="border-l-2 border-current/15 pl-4 text-left sm:border-l-0 sm:pl-0 sm:text-right">
            <p className="font-mono text-[2rem] font-medium leading-none tabular-nums text-text-primary sm:text-[2.5rem]">
              {countdown}
            </p>
            <p className="mt-1 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-text-secondary">
              {appointment.isOngoing
                ? t('para terminar', 'until it ends')
                : t('para empezar', 'until it starts')}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
