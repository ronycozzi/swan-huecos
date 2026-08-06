'use client';

import { useEffect, useState, useTransition } from 'react';

import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { TimeSlots } from '@/components/sections/reservas/time-slots';
import { getAvailableSlots } from '@/lib/actions/booking';
import type { ComputedSlot } from '@/lib/availability/engine';
import { toIsoDate } from '@/lib/calendar-range';

type AvailabilityPreviewProps = {
  services: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
};

export function AvailabilityPreview({ services, professionals }: AvailabilityPreviewProps) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [professionalId, setProfessionalId] = useState('');
  const [date, setDate] = useState(() => toIsoDate(new Date()));
  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [loading, startTransition] = useTransition();

  useEffect(() => {
    if (!serviceId || !date) return;
    startTransition(async () => {
      const result = await getAvailableSlots(serviceId, professionalId || null, `${date}T00:00:00`);
      setSlots(result);
    });
  }, [serviceId, professionalId, date]);

  if (services.length === 0) {
    return <p className="text-sm text-text-secondary">Creá un servicio activo para poder previsualizar.</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Select label="Servicio" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </Select>
        <Select
          label="Profesional"
          value={professionalId}
          onChange={(e) => setProfessionalId(e.target.value)}
        >
          <option value="">Cualquiera</option>
          {professionals.map((professional) => (
            <option key={professional.id} value={professional.id}>
              {professional.name}
            </option>
          ))}
        </Select>
        <Input label="Fecha" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      {loading ? (
        <div className="grid grid-cols-4 gap-2.5">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : (
        <TimeSlots slots={slots} selectedTime={null} onSelect={() => {}} />
      )}
    </div>
  );
}
