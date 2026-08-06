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

type ManualAppointmentFormProps = {
  services: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
  initialDate: string;
};

export function ManualAppointmentForm({
  services,
  professionals,
  initialDate,
}: ManualAppointmentFormProps) {
  const [error, formAction, isPending] = useActionState(createManualAppointment, undefined);

  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [professionalId, setProfessionalId] = useState('');
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [loadingSlots, startSlotsTransition] = useTransition();

  useEffect(() => {
    if (!serviceId || !date) return;
    startSlotsTransition(async () => {
      setTime(null);
      const result = await getAvailableSlots(serviceId, professionalId || null, `${date}T00:00:00`);
      setSlots(result);
    });
  }, [serviceId, professionalId, date]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {error ? <ErrorState title="No pudimos crear el turno" description={error} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Servicio"
          name="serviceId"
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
        >
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </Select>
        <Select
          label="Profesional"
          name="professionalId"
          value={professionalId}
          onChange={(e) => setProfessionalId(e.target.value)}
        >
          <option value="">Cualquier profesional disponible</option>
          {professionals.map((professional) => (
            <option key={professional.id} value={professional.id}>
              {professional.name}
            </option>
          ))}
        </Select>
      </div>

      <Input
        label="Fecha"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        required
      />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time ?? ''} />

      <div>
        <p className="mb-2 font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
          Horario
        </p>
        {loadingSlots ? (
          <div className="grid grid-cols-4 gap-2.5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11" />
            ))}
          </div>
        ) : (
          <TimeSlots slots={slots} selectedTime={time} onSelect={setTime} />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Nombre" name="firstName" required />
        <Input label="Apellido" name="lastName" required />
        <Input label="Teléfono" name="phone" type="tel" required />
        <Input label="Email (opcional)" name="email" type="email" />
      </div>
      <Textarea label="Observaciones (opcional)" name="notes" rows={2} />

      <div className="flex justify-end gap-3 border-t border-border pt-6">
        <Button href="/admin/calendario" variant="secondary">
          Cancelar
        </Button>
        <Button variant="primary" disabled={isPending || !time}>
          {isPending ? 'Creando…' : 'Crear turno'}
        </Button>
      </div>
    </form>
  );
}
