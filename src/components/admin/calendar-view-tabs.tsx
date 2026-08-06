'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';

import { Tabs } from '@/components/ui/tabs';
import type { CalendarView } from '@/lib/calendar-range';

const VIEW_ITEMS = [
  { value: 'month', label: 'Mes' },
  { value: 'week', label: 'Semana' },
  { value: 'day', label: 'Día' },
];

export function CalendarViewTabs({ view }: { view: CalendarView }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(nextView: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', nextView);
    router.push(`${pathname}?${params.toString()}`);
  }

  return <Tabs items={VIEW_ITEMS} value={view} onChange={handleChange} />;
}
