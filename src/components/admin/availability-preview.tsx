'use client';

import { useEffect, useState, useTransition } from 'react';

import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { TimeSlots } from '@/components/sections/reservas/time-slots';
import { getAvailableSlots } from '@/lib/actions/booking';
import type { ComputedSlot } from '@/lib/availability/engine';
import { toIsoDate } from '@/lib/calendar-range';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type AvailabilityPreviewProps = {
  services: { id: string; name: string; professionalIds: string[] }[];
  professionals: { id: string; name: string }[];
};

export function AvailabilityPreview({ services, professionals }: AvailabilityPreviewProps) {
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [professionalId, setProfessionalId] = useState('');
  const [date, setDate] = useState(() => toIsoDate(new Date()));
  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [loading, startTransition] = useTransition();

  // Same narrowing the public flow applies. Listing every active
  // professional let an admin preview a combination the engine can never
  // satisfy, and the empty result read as a broken schedule.
  const eligibleProfessionals = professionals.filter((p) =>
    services.find((s) => s.id === serviceId)?.professionalIds.includes(p.id),
  );

  useEffect(() => {
    if (!serviceId || !date) return;
    let cancelled = false;
    startTransition(async () => {
      try {
        const result = await getAvailableSlots(
          serviceId,
          professionalId || null,
          date,
          // asClient: this widget must mirror the public grid exactly, so it
          // opts out of the admin allowance for today's elapsed hours.
          true,
        );
        if (!cancelled) setSlots(result);
      } catch {
        if (!cancelled) setSlots([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serviceId, professionalId, date]);

  if (services.length === 0) {
    return (
      <div className="border border-border bg-surface-solid">
        <EmptyState
          title={t(
            'Creá un servicio activo para poder previsualizar',
            'Create an active service to preview availability',
          )}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Select
          label={t('Servicio', 'Service')}
          value={serviceId}
          onChange={(e) => {
            const nextServiceId = e.target.value;
            setServiceId(nextServiceId);
            const nextEligible =
              services.find((s) => s.id === nextServiceId)?.professionalIds ?? [];
            if (professionalId && !nextEligible.includes(professionalId)) setProfessionalId('');
          }}
        >
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </Select>
        <Select
          label={t('Profesional', 'Professional')}
          value={professionalId}
          onChange={(e) => setProfessionalId(e.target.value)}
        >
          <option value="">
            {t('Cualquier profesional disponible', 'Any available professional')}
          </option>
          {eligibleProfessionals.map((professional) => (
            <option key={professional.id} value={professional.id}>
              {professional.name}
            </option>
          ))}
        </Select>
        <Input
          label={t('Fecha', 'Date')}
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            // Clearing the date used to leave the previous day's slots on
            // screen, still reading as a live answer for the empty date.
            // Cleared here rather than in the effect (React forbids a bare
            // setState in an effect body).
            if (!e.target.value) setSlots([]);
          }}
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-4 gap-2.5">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : (
        <TimeSlots slots={slots} selectedTime={null} onSelect={() => {}} locale={locale} />
      )}
    </div>
  );
}
