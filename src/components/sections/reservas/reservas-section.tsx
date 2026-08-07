'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { ParallaxLayer } from '@/components/motion/parallax-layer';
import { AnimatedLine } from '@/components/motion/animated-line';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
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
import { createHold, releaseHold } from '@/lib/actions/hold';
import { formatDuration } from '@/lib/format';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';

type ReservasSectionProps = {
  services: Service[];
  professionals: Professional[];
  closedWeekdays: number[];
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

export function ReservasSection({ services, professionals, closedWeekdays }: ReservasSectionProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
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
  const [holdId, setHoldId] = useState<string | null>(null);
  const [holdingSlot, setHoldingSlot] = useState(false);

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
    const clamped = Math.max(0, Math.min(STEP_LABELS.length - 1, index));
    // Stepping back past "Fecha y hora" abandons the held slot — it's no
    // longer this client's reservation-in-progress once they leave it.
    if (clamped < 3 && holdId) {
      releaseHold(holdId).catch(() => {});
      setHoldId(null);
    }
    setStep(clamped);
  }

  async function handleContinueToDetails() {
    if (!selectedService || !selectedDate || !selectedTime || professionalId === undefined) return;
    setHoldingSlot(true);
    setConflictMessage(null);

    const result = await createHold({
      serviceId: selectedService.id,
      professionalId,
      isoDate: toLocalIsoDate(selectedDate),
      time: selectedTime,
    });

    setHoldingSlot(false);

    if (!result.ok) {
      setConflictMessage(
        result.reason === 'rate_limited'
          ? 'Hiciste demasiados intentos seguidos. Esperá un minuto y volvé a intentar.'
          : 'Ese horario se acaba de ocupar. Elegí otro — actualizamos la disponibilidad.',
      );
      setSelectedTime(null);
      startSlotsTransition(async () => {
        const fresh = await getAvailableSlots(
          selectedService.id,
          professionalId,
          toLocalIsoDate(selectedDate),
        );
        setSlots(fresh);
      });
      return;
    }

    setHoldId(result.holdId);
    setStep(3);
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
      holdId: holdId ?? undefined,
    });

    setSubmitting(false);
    setHoldId(null);

    if (!result.ok) {
      setConflictMessage(
        result.reason === 'conflict'
          ? 'Ese horario se acaba de ocupar. Elegí otro — actualizamos la disponibilidad.'
          : result.reason === 'rate_limited'
            ? 'Hiciste demasiados intentos seguidos. Esperá un minuto y volvé a intentar.'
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
    if (holdId) releaseHold(holdId).catch(() => {});
    setStep(0);
    setServiceId(null);
    setProfessionalId(undefined);
    setSelectedDate(null);
    setSelectedTime(null);
    setForm(EMPTY_FORM);
    setPublicCode(null);
    setConflictMessage(null);
    setHoldId(null);
  }

  const isSuccess = step === STEP_LABELS.length;

  return (
    <section id="reservas" ref={sectionRef} className="relative z-0 overflow-hidden py-24 sm:py-32">
      <AnimatedLine sectionRef={sectionRef} flip toBackground="var(--bg-primary)" />
      <ParallaxLayer
        sectionRef={sectionRef}
        speed={70}
        className="pointer-events-none absolute -left-24 -top-24 -z-10 h-[32rem] w-[32rem] select-none rounded-full"
        style={{
          background: 'radial-gradient(50% 50% at 50% 50%, rgba(138,115,88,0.14) 0%, rgba(138,115,88,0) 70%)',
        }}
      />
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
                    'font-mono text-[0.6875rem] font-medium uppercase tracking-[0.14em] transition-colors duration-300',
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
                  <span
                    className={cn(
                      'flex h-14 w-14 items-center justify-center rounded-full border',
                      slotColors.available,
                    )}
                  >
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
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-text-secondary">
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
                        <SelectionCard
                          key={service.id}
                          selected={serviceId === service.id}
                          onClick={() => {
                            setServiceId(service.id);
                            setProfessionalId(undefined);
                          }}
                          title={service.name}
                          subtitle={formatDuration(service.durationMinutes)}
                        />
                      ))}
                    </div>
                  )}

                  {step === 1 && selectedService && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {eligibleProfessionals.map((professional) => (
                        <SelectionCard
                          key={professional.id}
                          selected={professionalId === professional.id}
                          onClick={() => setProfessionalId(professional.id)}
                          title={professional.name}
                          subtitle={professional.specialty}
                        />
                      ))}
                      <SelectionCard
                        selected={professionalId === null}
                        onClick={() => setProfessionalId(null)}
                        title="Cualquier profesional disponible"
                        subtitle="Te asignamos la primera disponible"
                      />
                    </div>
                  )}

                  {step === 2 && selectedService && professionalId !== undefined && (
                    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                      <Calendar
                        selectedDate={selectedDate}
                        closedWeekdays={closedWeekdays}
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
                                <div
                                  className="grid grid-cols-3 gap-2.5 sm:grid-cols-4"
                                  aria-label="Consultando disponibilidad"
                                  role="status"
                                >
                                  {Array.from({ length: 8 }, (_, i) => (
                                    <Skeleton key={i} className="h-11" />
                                  ))}
                                </div>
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
                      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-champagne-dark sm:col-span-2">
                        Reservamos este horario por 5 minutos mientras completás tus datos.
                      </p>
                      <Input
                        label="Nombre"
                        required
                        value={form.firstName}
                        onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                      />
                      <Input
                        label="Apellido"
                        required
                        value={form.lastName}
                        onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                      />
                      <Input
                        label="Teléfono"
                        required
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      />
                      <Input
                        label="Email (opcional)"
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      />
                      <Textarea
                        label="Observaciones (opcional)"
                        className="sm:col-span-2"
                        value={form.notes}
                        onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                      />
                      <Checkbox
                        label="Acepto que mis datos se usen para gestionar esta reserva, según la política de privacidad."
                        className="sm:col-span-2"
                        checked={form.consent}
                        onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))}
                      />
                    </form>
                  )}

                  {step === 4 && selectedService && (
                    <div>
                      {conflictMessage ? (
                        <ErrorState
                          title="No pudimos confirmar la reserva"
                          description={conflictMessage}
                          className="mb-5"
                        />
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
                <Button
                  variant="primary"
                  onClick={step === 2 ? handleContinueToDetails : () => goTo(step + 1)}
                  disabled={!canContinue || holdingSlot}
                >
                  {holdingSlot ? 'Verificando…' : 'Continuar'}
                </Button>
              )}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}


function SelectionCard({
  selected,
  onClick,
  title,
  subtitle,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-start border p-4 text-left transition-colors duration-200 hover:border-champagne-dark',
        selected ? 'border-champagne-dark bg-champagne-soft' : 'border-border',
      )}
    >
      <span className="font-display text-lg font-medium text-text-primary">{title}</span>
      <span className="mt-1 text-xs text-text-secondary">{subtitle}</span>
    </button>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
        {label}
      </dt>
      <dd className="mt-1 text-text-primary">{value}</dd>
    </div>
  );
}
