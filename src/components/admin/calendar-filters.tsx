'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';

import { Select } from '@/components/ui/select';
import { APPOINTMENT_STATUS_LABELS } from '@/lib/appointment-status';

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

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Select
        label="Profesional"
        size="sm"
        value={professionalId}
        onChange={(e) => updateParam('professionalId', e.target.value)}
      >
        <option value="">Todas</option>
        {professionals.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      <Select
        label="Servicio"
        size="sm"
        value={serviceId}
        onChange={(e) => updateParam('serviceId', e.target.value)}
      >
        <option value="">Todos</option>
        {services.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Select
        label="Estado"
        size="sm"
        value={status}
        onChange={(e) => updateParam('status', e.target.value)}
      >
        <option value="">Todos</option>
        {Object.entries(APPOINTMENT_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
    </div>
  );
}
