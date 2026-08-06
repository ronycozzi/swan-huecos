'use client';

import { useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/sections/reservas/calendar';
import { TimeSlots } from '@/components/sections/reservas/time-slots';
import {
  SlotStateIcon,
  slotColors,
  slotDescriptions,
  slotLabels,
} from '@/components/sections/reservas/slot-visuals';
import type { Service, Professional } from '@/lib/data/types';
import type { ComputedSlot } from '@/lib/availability/engine';
import { getAvailableSlots, createAppointment } from '@/lib/actions/booking';
import { formatDuration } from '@/lib/format';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';

type ReservasSectionProps = {
  services: Service[];
  professionals: Professional[];
};

type FormValues = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  notes: string;
  consent: boolean;
};

const EMPTY_FORM: FormValues = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  notes: '',
  consent: false,
};

const STEP_LABELS = ['Servicio', 'Profesional', 'Fecha y hora', 'Tus datos', 'Confirmación'];

const dateFormatter = new Intl.DateTimeFormat('es', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function formatDateLabel(date: Date): string {
  const raw = dateFormatter.format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/**
 * "T00:00:00" (no offset) parses as LOCAL midnight on both client and
 * server, unlike a bare "YYYY-MM-DD" string which JS parses as UTC — that
 * mismatch would silently shift the selected day by one depending on the
 * server's timezone. Both sides are assumed to share a timezone (see the
 * engine's documented scope boundary).
 */
function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T00:00:00`;
}

export function ReservasSection({ services, professionals }: ReservasSectionProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [professionalId, setProfessionalId] = useState<string | null | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [publicCode, setPublicCode] = useState<string | null>(null);
  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [loadingSlots, startSlotsTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  );

  const eligibleProfessionals = useMemo(() => {
    if (!selectedService || !selectedService.professionalIds.length) return [];
    const ids = selectedService.professionalIds;
    return professionals.filter((p) => ids.includes(p.id) && p.active);
  }, [selectedService, professionals]);

  useEffect(() => {
    if (!selectedService || !selectedDate || professionalId === undefined) return;
    let cancelled = false;
    startSlotsTransition(async () => {
      const result = await getAvailableSlots(
        selectedService.id,
        professionalId,
        toLocalIsoDate(selectedDate),
      );
      if (!cancelled) setSlots(result);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedService, selectedDate, professionalId]);

  const canContinue = [
    Boolean(selectedService),
    professionalId !== undefined,
    Boolean(selectedDate && selectedTime),
    Boolean(form.firstName && form.lastName && form.phone && form.consent),
    true,
  ][step];

  function goTo(index: number) {
    setConflictMessage(null);
    setStep(Math.max(0, Math.min(STEP_LABELS.length - 1, index)));
  }

  async function handleConfirm() {
    if (!selectedService || !selectedDate || !selectedTime || professionalId === undefined) return;
    setSubmitting(true);
    setConflictMessage(null);

    const result = await createAppointment({
      serviceId: selectedService.id,
      professionalId,
      isoDate: toLocalIsoDate(selectedDate),
      time: selectedTime,
      firstName: form.firstName,
      lastName: form.lastName,
      phone: form.phone,
      email: form.email || undefined,
      notes: form.notes || undefined,
    });

    setSubmitting(false);

    if (!result.ok) {
      setConflictMessage(
        result.reason === 'conflict'
          ? 'Ese horario se acaba de ocupar. Elegí otro — actualizamos la disponibilidad.'
          : 'No pudimos procesar la reserva. Revisá los datos e intentá de nuevo.',
      );
      if (result.reason === 'conflict' && selectedService && selectedDate) {
        setSelectedTime(null);
        startSlotsTransition(async () => {
          const fresh = await getAvailableSlots(
            selectedService.id,
            professionalId,
            toLocalIsoDate(selectedDate),
          );
          setSlots(fresh);
        });
        goTo(2);
      }
      return;
    }

    setPublicCode(result.publicCode);
    setStep(STEP_LABELS.length);
  }

  function resetFlow() {
    setStep(0);
    setServiceId(null);
    setProfessionalId(undefined);
    setSelectedDate(null);
    setSelectedTime(null);
    setForm(EMPTY_FORM);
    setPublicCode(null);
    setConflictMessage(null);
  }

  const isSuccess = step === STEP_LABELS.length;

  return (
    <section id="reservas" className="py-24 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow="Reservas"
          title="Reservá tu turno."
          description="Elegí servicio, profesional, fecha y horario. La disponibilidad que ves acá es real — se calcula contra los turnos ya confirmados en el sistema."
        />

        <div className="mt-12 border border-border bg-surface">
          {!isSuccess && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-border p-6 sm:p-8">
              {STEP_LABELS.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  disabled={index > step}
                  onClick={() => goTo(index)}
                  className={cn(
                    'font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] transition-colors duration-300',
                    index === step
                      ? 'text-champagne-dark'
                      : index < step
                        ? 'text-text-primary hover:text-champagne-dark'
                        : 'cursor-default text-text-secondary/50',
                  )}
                >
                  {index + 1}. {label}
                </button>
              ))}
            </div>
          )}

          <div className="p-6 sm:p-8">
            <AnimatePresence mode="wait">
              {isSuccess ? (
                <motion.div
                  key="success"
                  initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE_FLUID }}
                  className="flex flex-col items-center gap-4 py-6 text-center"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-state-available/40 bg-state-available-surface text-state-available">
                    <SlotStateIcon state="available" className="h-6 w-6" />
                  </span>
                  <h3 className="font-display text-2xl font-medium text-text-primary">
                    Reserva confirmada
                  </h3>
                  <p className="max-w-md text-sm leading-relaxed text-text-secondary">
                    {selectedService?.name} con{' '}
                    {professionalId
                      ? professionals.find((p) => p.id === professionalId)?.name
                      : 'la profesional asignada'}
                    {selectedDate && selectedTime
                      ? ` — ${formatDateLabel(selectedDate)} a las ${selectedTime}`
                      : ''}
                    .
                  </p>
                  <p className="font-body text-xs uppercase tracking-[0.14em] text-text-secondary">
                    Código de reserva: <span className="text-champagne-dark">{publicCode}</span>
                  </p>
                  <p className="max-w-md text-xs leading-relaxed text-text-secondary">
                    Guardá este código. El contacto directo por WhatsApp se habilita en cuanto
                    Swan confirme su número.
                  </p>
                  <Button variant="secondary" onClick={resetFlow} className="mt-2">
                    Hacer otra reserva
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  key={step}
                  initial={prefersReducedMotion ? undefined : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                  transition={{ duration: 0.4, ease: EASE_FLUID }}
                >
                  {step === 0 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {services.map((service) => (
                        <button
                          key={service.id}
                          type="button"
                          onClick={() => {
                            setServiceId(service.id);
                            setProfessionalId(undefined);
                          }}
                          className={cn(
                            'flex flex-col items-start border p-4 text-left transition-colors duration-200 hover:border-champagne-dark',
                            serviceId === service.id
                              ? 'border-champagne-dark bg-champagne-soft'
                              : 'border-border',
                          )}
                        >
                          <span className="font-display text-lg font-medium text-text-primary">
                            {service.name}
                          </span>
                          <span className="mt-1 text-xs text-text-secondary">
                            {formatDuration(service.durationMinutes)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {step === 1 && selectedService && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {eligibleProfessionals.map((professional) => (
                        <button
                          key={professional.id}
                          type="button"
                          onClick={() => setProfessionalId(professional.id)}
                          className={cn(
                            'flex flex-col items-start border p-4 text-left transition-colors duration-200 hover:border-champagne-dark',
                            professionalId === professional.id
                              ? 'border-champagne-dark bg-champagne-soft'
                              : 'border-border',
                          )}
                        >
                          <span className="font-display text-lg font-medium text-text-primary">
                            {professional.name}
                          </span>
                          <span className="mt-1 text-xs text-text-secondary">
                            {professional.specialty}
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setProfessionalId(null)}
                        className={cn(
                          'flex flex-col items-start border p-4 text-left transition-colors duration-200 hover:border-champagne-dark',
                          professionalId === null
                            ? 'border-champagne-dark bg-champagne-soft'
                            : 'border-border',
                        )}
                      >
                        <span className="font-display text-lg font-medium text-text-primary">
                          Cualquier profesional disponible
                        </span>
                        <span className="mt-1 text-xs text-text-secondary">
                          Te asignamos la primera disponible
                        </span>
                      </button>
                    </div>
                  )}

                  {step === 2 && selectedService && professionalId !== undefined && (
                    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                      <Calendar
                        selectedDate={selectedDate}
                        onSelect={(date) => {
                          setSelectedDate(date);
                          setSelectedTime(null);
                        }}
                      />
                      <div className="border border-border bg-surface-solid">
                        {selectedDate ? (
                          <>
                            <div className="bg-champagne-dark/90 px-5 py-4">
                              <p className="font-display text-lg font-medium text-bg-primary">
                                {formatDateLabel(selectedDate)}
                              </p>
                            </div>
                            <div className="p-5">
                              {loadingSlots ? (
                                <p className="text-sm text-text-secondary">
                                  Consultando disponibilidad…
                                </p>
                              ) : (
                                <>
                                  <TimeSlots
                                    slots={slots}
                                    selectedTime={selectedTime}
                                    onSelect={setSelectedTime}
                                  />
                                  <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5">
                                    {(['available', 'busy'] as const).map((state) => (
                                      <span
                                        key={state}
                                        title={slotDescriptions[state]}
                                        className={cn(
                                          'flex items-center gap-1.5 text-xs',
                                          slotColors[state].split(' ')[0],
                                        )}
                                      >
                                        <SlotStateIcon state={state} />
                                        {slotLabels[state]}
                                      </span>
                                    ))}
                                  </div>
                                </>
                              )}
                            </div>
                          </>
                        ) : (
                          <p className="p-5 text-sm text-text-secondary">
                            Elegí una fecha para ver los horarios disponibles.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <form
                      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                      onSubmit={(e) => e.preventDefault()}
                    >
                      <Field label="Nombre" required>
                        <input
                          required
                          value={form.firstName}
                          onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Apellido" required>
                        <input
                          required
                          value={form.lastName}
                          onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Teléfono" required>
                        <input
                          required
                          type="tel"
                          value={form.phone}
                          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Email (opcional)">
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Observaciones (opcional)" className="sm:col-span-2">
                        <textarea
                          value={form.notes}
                          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                          rows={3}
                          className={inputClass}
                        />
                      </Field>
                      <label className="flex items-start gap-3 sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={form.consent}
                          onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))}
                          className="mt-1 h-4 w-4 accent-[var(--accent-champagne)]"
                        />
                        <span className="text-sm text-text-secondary">
                          Acepto que mis datos se usen para gestionar esta reserva, según la
                          política de privacidad.
                        </span>
                      </label>
                    </form>
                  )}

                  {step === 4 && selectedService && (
                    <div>
                      {conflictMessage ? (
                        <p className="mb-5 border border-state-busy/30 bg-state-busy-surface px-4 py-3 text-sm text-state-busy">
                          {conflictMessage}
                        </p>
                      ) : null}
                      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                        <SummaryItem label="Servicio" value={selectedService.name} />
                        <SummaryItem
                          label="Profesional"
                          value={
                            professionalId
                              ? (professionals.find((p) => p.id === professionalId)?.name ?? '—')
                              : 'Cualquier profesional disponible'
                          }
                        />
                        <SummaryItem
                          label="Fecha"
                          value={selectedDate ? formatDateLabel(selectedDate) : '—'}
                        />
                        <SummaryItem label="Hora" value={selectedTime ?? '—'} />
                        <SummaryItem label="Nombre" value={`${form.firstName} ${form.lastName}`} />
                        <SummaryItem label="Teléfono" value={form.phone} />
                      </dl>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {!isSuccess && (
            <div className="flex items-center justify-between border-t border-border p-6 sm:p-8">
              <button
                type="button"
                onClick={() => goTo(step - 1)}
                disabled={step === 0}
                className="font-body text-sm text-text-secondary transition-colors hover:text-text-primary disabled:pointer-events-none disabled:opacity-0"
              >
                ← Atrás
              </button>
              {step === STEP_LABELS.length - 1 ? (
                <Button variant="primary" onClick={handleConfirm} disabled={!canContinue || submitting}>
                  {submitting ? 'Confirmando…' : 'Confirmar reserva'}
                </Button>
              ) : (
                <Button variant="primary" onClick={() => goTo(step + 1)} disabled={!canContinue}>
                  Continuar
                </Button>
              )}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

const inputClass =
  'w-full border border-border bg-transparent px-3.5 py-2.5 font-body text-sm text-text-primary outline-none transition-colors duration-200 focus:border-champagne-dark';

function Field({
  label,
  required,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-text-secondary">
        {label}
        {required && <span className="text-champagne-dark"> *</span>}
      </span>
      {children}
    </label>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
        {label}
      </dt>
      <dd className="mt-1 text-text-primary">{value}</dd>
    </div>
  );
}
