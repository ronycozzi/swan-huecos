'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { TimeSlots } from '@/components/sections/reservas/time-slots';
import { createManualAppointment } from '@/lib/actions/admin-calendar';
import { getAvailableSlots } from '@/lib/actions/booking';
import type { ComputedSlot } from '@/lib/availability/engine';
import { preventFormResetOnAction } from '@/lib/forms/keep-values-on-error';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type ManualAppointmentFormProps = {
  services: { id: string; name: string; professionalIds: string[] }[];
  professionals: { id: string; name: string }[];
  initialDate: string;
  /** Pre-fill from the calendar's current filters — validated as real,
   * active ids by the page before reaching here. */
  initialServiceId?: string;
  initialProfessionalId?: string;
};

export function ManualAppointmentForm({
  services,
  professionals,
  initialDate,
  initialServiceId,
  initialProfessionalId,
}: ManualAppointmentFormProps) {
  const [error, formAction, isPending] = useActionState(createManualAppointment, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);

  const [serviceId, setServiceId] = useState(initialServiceId ?? services[0]?.id ?? '');
  const [professionalId, setProfessionalId] = useState(() => {
    if (!initialProfessionalId) return '';
    const service = services.find((s) => s.id === (initialServiceId ?? services[0]?.id));
    return service?.professionalIds.includes(initialProfessionalId) ? initialProfessionalId : '';
  });
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [loadingSlots, startSlotsTransition] = useTransition();

  const selectedService = services.find((s) => s.id === serviceId);
  // Only professionals who actually perform the selected service — mirrors
  // the public booking flow's own filtering. Without this, the dropdown let
  // an admin assign someone who doesn't offer the service at all; the
  // engine now rejects that server-side too, but a filtered list avoids the
  // confusing "horario ocupado" conflict message that rejection produces.
  const eligibleProfessionals = selectedService
    ? professionals.filter((p) => selectedService.professionalIds.includes(p.id))
    : professionals;

  function handleServiceChange(newServiceId: string) {
    setServiceId(newServiceId);
    const newService = services.find((s) => s.id === newServiceId);
    if (professionalId && !newService?.professionalIds.includes(professionalId)) {
      setProfessionalId('');
    }
  }

  useEffect(() => {
    if (!serviceId || !date) return;
    let cancelled = false;
    startSlotsTransition(async () => {
      setTime(null);
      try {
        const result = await getAvailableSlots(serviceId, professionalId || null, date);
        if (!cancelled) setSlots(result);
      } catch {
        // getAvailableSlots throws on rate-limit (and can reject on a
        // network blip). Unhandled, React rethrows it during render and the
        // whole page is replaced by the admin error boundary — the same
        // hazard the public flow already guards against.
        if (!cancelled) setSlots([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serviceId, professionalId, date]);

  return (
    <form action={formAction} onReset={preventFormResetOnAction} className="flex flex-col gap-6">
      {error ? (
        <ErrorState
          title={t('No pudimos crear el turno', 'We could not create the appointment')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label={t('Servicio', 'Service')}
          name="serviceId"
          value={serviceId}
          onChange={(e) => handleServiceChange(e.target.value)}
        >
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </Select>
        <Select
          label={t('Profesional', 'Professional')}
          name="professionalId"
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
      </div>

      <Input
        label={t('Fecha', 'Date')}
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        required
      />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time ?? ''} />

      <div>
        <p className="mb-2 font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
          {t('Horario', 'Time')}
        </p>
        {loadingSlots ? (
          <div className="grid grid-cols-4 gap-2.5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11" />
            ))}
          </div>
        ) : (
          <TimeSlots slots={slots} selectedTime={time} onSelect={setTime} locale={locale} />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label={t('Nombre', 'First name')} name="firstName" required maxLength={80} />
        <Input label={t('Apellido', 'Last name')} name="lastName" required maxLength={80} />
        <Input label={t('Teléfono', 'Phone')} name="phone" type="tel" required maxLength={25} />
        <Input
          label={t('Email (opcional)', 'Email (optional)')}
          name="email"
          type="email"
          maxLength={254}
        />
      </div>
      <Textarea
        label={t('Observaciones (opcional)', 'Notes (optional)')}
        name="notes"
        rows={2}
        maxLength={1000}
      />

      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/calendario" variant="secondary">
          {t('Cancelar', 'Cancel')}
        </Button>
        <Button variant="primary" disabled={isPending || !time}>
          {isPending ? t('Creando…', 'Creating…') : t('Crear turno', 'Create appointment')}
        </Button>
      </div>
    </form>
  );
}
