'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';

import { Tabs } from '@/components/ui/tabs';
import type { CalendarView } from '@/lib/calendar-range';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export function CalendarViewTabs({ view }: { view: CalendarView }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { text: t } = getAdminMessages(useLocale());
  const viewItems = [
    { value: 'month', label: t('Mes', 'Month') },
    { value: 'week', label: t('Semana', 'Week') },
    { value: 'day', label: t('Día', 'Day') },
  ];

  function handleChange(nextView: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', nextView);
    router.push(`${pathname}?${params.toString()}`);
  }

  return <Tabs items={viewItems} value={view} onChange={handleChange} />;
}
