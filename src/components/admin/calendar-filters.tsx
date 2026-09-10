'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';

import { Select } from '@/components/ui/select';
import { appointmentStatusLabels } from '@/lib/appointment-status';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type CalendarFiltersProps = {
  professionals: { id: string; name: string }[];
  services: { id: string; name: string }[];
  professionalId: string;
  serviceId: string;
  status: string;
};

export function CalendarFilters({
  professionals,
  services,
  professionalId,
  serviceId,
  status,
}: CalendarFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Select
        label={t('Profesional', 'Professional')}
        size="sm"
        value={professionalId}
        onChange={(e) => updateParam('professionalId', e.target.value)}
      >
        <option value="">{t('Todas', 'All')}</option>
        {professionals.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      <Select
        label={t('Servicio', 'Service')}
        size="sm"
        value={serviceId}
        onChange={(e) => updateParam('serviceId', e.target.value)}
      >
        <option value="">{t('Todos', 'All')}</option>
        {services.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Select
        label={t('Estado', 'Status')}
        size="sm"
        value={status}
        onChange={(e) => updateParam('status', e.target.value)}
      >
        <option value="">{t('Todos', 'All')}</option>
        {Object.entries(appointmentStatusLabels(locale)).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
    </div>
  );
}
