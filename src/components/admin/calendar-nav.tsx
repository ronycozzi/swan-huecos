'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { parseCalendarDate, shiftDate, toIsoDate, type CalendarView } from '@/lib/calendar-range';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type CalendarNavProps = {
  view: CalendarView;
  isoDate: string;
  label: string;
};

export function CalendarNav({ view, isoDate, label }: CalendarNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { text: t } = getAdminMessages(useLocale());

  function goTo(nextIsoDate: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('date', nextIsoDate);
    router.push(`${pathname}?${params.toString()}`);
  }

  const current = parseCalendarDate(isoDate);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={t('Anterior', 'Previous')}
          onClick={() => goTo(toIsoDate(shiftDate(view, current, -1)))}
          className="flex h-11 w-11 items-center justify-center border border-border-strong text-text-primary transition-colors hover:border-champagne-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
        >
          ‹
        </button>
        <button
          type="button"
          aria-label={t('Siguiente', 'Next')}
          onClick={() => goTo(toIsoDate(shiftDate(view, current, 1)))}
          className="flex h-11 w-11 items-center justify-center border border-border-strong text-text-primary transition-colors hover:border-champagne-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
        >
          ›
        </button>
      </div>
      <p className="font-display text-lg font-medium text-text-primary">{label}</p>
      <Button variant="secondary" onClick={() => goTo(toIsoDate(new Date()))}>
        {t('Hoy', 'Today')}
      </Button>
    </div>
  );
}
