'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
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
import type { Service, BookableProfessional } from '@/lib/data/types';
import type { ComputedSlot } from '@/lib/availability/engine';
import { getAvailableSlots, createAppointment } from '@/lib/actions/booking';
import { createHold, getBookingEstimate, releaseHold, type BookingEstimate } from '@/lib/actions/hold';
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  isValidPhone,
  isValidEmail,
} from '@/lib/validation/contact';
import { formatDuration, formatPrice } from '@/lib/format';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';
import { toCivilIsoDate } from '@/lib/civil-date';
import { SELECT_SERVICE_EVENT } from '@/lib/select-service-event';
import { buildWhatsAppLink, isContactablePhone } from '@/lib/whatsapp';
import { sumAddOnMinutes } from '@/lib/availability/add-on-duration';
import { localizeQuoteEstimate, publicPath, type PublicLocale } from '@/lib/public-i18n';

type ReservasSectionProps = {
  services: Service[];
  professionals: BookableProfessional[];
  closedWeekdays: number[];
  /** Dates a business-wide exception opens specially — see the Calendar prop. */
  openDates?: string[];
  /** Feriados y cierres puntuales, para que el calendario los deshabilite. */
  closedDates?: { date: string; reason: string | null }[];
  /**
   * The salon's WhatsApp number, or null while it's still a placeholder.
   * The success screen used to state, unconditionally, that WhatsApp would
   * be enabled "en cuanto Swan confirme su número" — so every client who
   * ever booked was told the business hadn't supplied its own phone number,
   * including after it had.
   */
  whatsapp?: string | null;
  locale: PublicLocale;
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

const subscribeToHydration = () => () => {};
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

function stepLabels(locale: PublicLocale): string[] {
  return locale === 'en'
    ? ['Service', 'Quote', 'Professional', 'Date and time', 'Your details', 'Confirmation']
    : ['Servicio', 'Presupuesto', 'Profesional', 'Fecha y hora', 'Tus datos', 'Confirmación'];
}

// Estos adicionales están puestos para mostrar el recorrido comercial antes
// de que Swan tenga dueña y catálogo definitivo. Cuando se entregue, se
// reemplazan por los adicionales y valores reales del negocio.

function formatDateLabel(date: Date, locale: PublicLocale): string {
  const raw = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/** Sends a calendar date; the server applies Swan's business timezone. */
function toLocalIsoDate(date: Date): string {
  return toCivilIsoDate(date);
}

/**
 * Every non-conflict rejection used to render as "Ese horario se acaba de
 * ocupar", which blamed another customer for things that were never about
 * the slot — a service the salon deactivated mid-session, an hour that
 * simply passed while the client filled in the form. The client then picked
 * another slot, got the same sentence, and eventually every date in the
 * calendar too, with no way to understand what had happened.
 */
function bookingErrorMessage(reason: string, locale: PublicLocale): string {
  if (locale === 'en') {
    switch (reason) {
      case 'rate_limited':
        return 'You made too many attempts in a row. Please wait a minute and try again.';
      case 'service_unavailable':
        return 'This service is no longer available to book online. Choose another one, or message us and we can help.';
      case 'past_slot':
        return 'That time passed while you were completing your booking. Please choose a later one.';
      case 'already_booked':
        return 'You already have an appointment for this service at that time. You do not need to book it again.';
      case 'conflict':
        return 'That time has just been taken. Choose another one—we updated the availability.';
      default:
        return 'We could not process the booking. Check your details and try again.';
    }
  }
  switch (reason) {
    case 'rate_limited':
      return 'Hiciste demasiados intentos seguidos. Esperá un minuto y volvé a intentar.';
    case 'service_unavailable':
      return 'Ese servicio dejó de estar disponible para reservar online. Elegí otro, o escribinos y lo vemos.';
    case 'past_slot':
      return 'Ese horario ya pasó mientras completabas la reserva. Elegí uno más adelante.';
    case 'already_booked':
      // Desde la web esto ya no llega: `createAppointment` devuelve el turno
      // existente con su código y la clienta ve la pantalla de éxito (ver el
      // comentario de `duplicate` en booking.ts). Queda por si un día el
      // panel comparte este texto — y sin mandar a "revisá tu WhatsApp", que
      // apuntaba a un canal que no existe.
      return 'Ya tenés una reserva para este servicio en ese horario. No hace falta reservar de nuevo.';
    case 'conflict':
      return 'Ese horario se acaba de ocupar. Elegí otro — actualizamos la disponibilidad.';
    default:
      return 'No pudimos procesar la reserva. Revisá los datos e intentá de nuevo.';
  }
}

export function ReservasSection({
  services,
  professionals,
  closedWeekdays,
  openDates,
  closedDates,
  whatsapp,
  locale,
}: ReservasSectionProps) {
  const steps = stepLabels(locale);
  // A server-rendered button can be painted a moment before React attaches
  // its event handlers. Keeping selection controls disabled for that brief
  // window prevents a fast tap from looking accepted while doing nothing.
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const prefersReducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const stepPanelRef = useRef<HTMLDivElement>(null);
  const previousStepRef = useRef(0);
  const prefersReducedMotionRef = useRef(prefersReducedMotion);
  const estimateRequestRef = useRef(0);
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [professionalId, setProfessionalId] = useState<string | null | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [publicCode, setPublicCode] = useState<string | null>(null);
  // The server decides this from the service's confirmationMode. Without
  // it the success screen hardcoded "Reserva confirmada" + a green check
  // for EVERY booking — so a client whose turno was actually 'pending'
  // (manual-confirmation service) was told it was confirmed and had no
  // reason to expect a callback.
  const [bookingStatus, setBookingStatus] = useState<'pending' | 'confirmed'>('confirmed');
  const [slots, setSlots] = useState<ComputedSlot[]>([]);
  const [loadingSlots, startSlotsTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [holdId, setHoldId] = useState<string | null>(null);
  const [bookingEstimate, setBookingEstimate] = useState<BookingEstimate | null>(null);
  const [serviceEstimate, setServiceEstimate] = useState<BookingEstimate | null>(null);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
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

  const selectedAddOns = useMemo(
    () => (bookingEstimate ?? serviceEstimate)?.addOns.filter((addOn) => selectedAddOnIds.includes(addOn.id)) ?? [],
    [bookingEstimate, serviceEstimate, selectedAddOnIds],
  );

  /**
   * Minutes the chosen add-ons add to the appointment.
   *
   * Fed into every availability lookup below, because the estimate step runs
   * BEFORE the date step: by the time the grid is drawn, the real length of
   * the turno is already known. Without it the client was offered the last
   * slot of the day for an appointment that could not fit into it.
   */
  const extraMinutes = useMemo(
    () => sumAddOnMinutes(selectedAddOns),
    [selectedAddOns],
  );

  const loadServiceEstimate = useCallback((id: string) => {
    const requestId = estimateRequestRef.current + 1;
    estimateRequestRef.current = requestId;
    setLoadingEstimate(true);
    setEstimateError(null);
    getBookingEstimate(id)
      .then((estimate) => {
        if (estimateRequestRef.current !== requestId) return;
        setServiceEstimate(localizeQuoteEstimate(estimate, locale));
        if (!estimate) {
          setEstimateError(
            locale === 'en'
              ? 'We could not load the quote for this service. Choose it again or try again in a few seconds.'
              : 'No pudimos cargar el presupuesto de este servicio. Volvé a elegirlo o reintentá en unos segundos.',
          );
        }
      })
      .catch(() => {
        if (estimateRequestRef.current !== requestId) return;
        setServiceEstimate(null);
        setEstimateError(
          locale === 'en'
            ? 'We could not load the quote for this service. Choose it again or try again in a few seconds.'
            : 'No pudimos cargar el presupuesto de este servicio. Volvé a elegirlo o reintentá en unos segundos.',
        );
      })
      .finally(() => {
        if (estimateRequestRef.current === requestId) setLoadingEstimate(false);
      });
  }, [locale, setEstimateError, setLoadingEstimate, setServiceEstimate]);

  useEffect(() => {
    prefersReducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  // Every slot refetch below is wrapped in try/catch, because a rejection
  // inside a `startTransition` callback doesn't reject locally — React
  // rethrows it during render, so it escapes to the nearest error boundary
  // and replaces the ENTIRE landing page with the error screen. A failed
  // availability lookup must degrade to "no slots + a message", never take
  // down the page. Note the two calls further down sit lexically inside
  // `try` blocks that do NOT cover them: the transition callback runs after
  // the surrounding `try` has already exited.
  useEffect(() => {
    if (!selectedService || !selectedDate || professionalId === undefined) return;
    let cancelled = false;
    startSlotsTransition(async () => {
      try {
        const result = await getAvailableSlots(
          selectedService.id,
          professionalId,
          toLocalIsoDate(selectedDate),
          // `asClient: true`, always — this IS the client. Left to default,
          // getAvailableSlots derives the elapsed-hours allowance from the
          // session, so an owner logged into /admin who then opened the
          // public site saw this morning's hours offered as bookable and
          // got a false "se acaba de ocupar" on clicking one. Pre-launch,
          // the logged-in owner is the likeliest person to test this flow.
          true,
          extraMinutes,
        );
        if (!cancelled) {
          setSlots(result);
          setSlotsError(null);
        }
      } catch {
        if (!cancelled) {
          setSlots([]);
          setSlotsError(
            locale === 'en'
              ? 'We could not check availability. Please wait a few seconds and try again.'
              : 'No pudimos consultar la disponibilidad. Esperá unos segundos y probá de nuevo.',
          );
        }
      }
    });
    return () => {
      cancelled = true;
    };
    // `extraMinutes` belongs here: changing an add-on changes how long the
    // appointment is, and therefore which slots can hold it. Left out, the
    // grid kept showing times computed for the bare service and the client
    // could pick one the booking no longer fits into.
  }, [selectedService, selectedDate, professionalId, extraMinutes, locale]);

  // Moves focus to the new step's panel only after a real `step` change —
  // without this, advancing/going back left focus sitting on the now-stale
  // "Continuar"/"Atrás" button (a separate, never-remounted element outside
  // this content block), with no visual or screen-reader cue that the step
  // actually changed. `previousStepRef` distinguishes a real transition from
  // Strict Mode effect replay and media-query hydration updates.
  //
  // The delay is deliberate, not a stray artifact: the panel below uses
  // `AnimatePresence mode="wait"`, which keeps the OLD `key={step}` panel
  // mounted for the full length of its exit transition and only mounts the
  // NEW one afterward — `stepPanelRef` doesn't attach to the new panel
  // until that happens. Focusing synchronously on `step` changing (via a
  // plain effect with no delay) grabbed the ref while it still pointed at
  // the outgoing panel, moving focus nowhere useful. Matches the exit
  // transition's own duration (0.4s) with a small margin.
  useEffect(() => {
    // Strict Mode replays mount effects in development, and the media query
    // can change immediately after hydration. Neither is a real step change,
    // so neither may move focus (and scroll) from the hero into this widget.
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;

    const delayMs = prefersReducedMotionRef.current ? 0 : 450;
    const timer = setTimeout(() => stepPanelRef.current?.focus(), delayMs);
    return () => clearTimeout(timer);
  }, [step]);

  // "Reservar este servicio" on a service card. The anchor still does the
  // scrolling; this only arrives the client at step 2 with their service
  // already chosen instead of at step 1 with an empty grid.
  useEffect(() => {
    function onSelectService(event: Event) {
      const id = (event as CustomEvent<string>).detail;
      // Ignore an id this widget doesn't actually offer — the two component
      // trees read the same `services` array today, but a stale card left
      // over from a soft navigation must not put the flow into a state
      // where `selectedService` is null and step 2 has nothing to show.
      if (!services.some((s) => s.id === id)) return;
      if (
        holdId &&
        selectedService &&
        selectedDate &&
        selectedTime &&
        professionalId !== undefined
      ) {
        releaseHold({
          holdId,
          serviceId: selectedService.id,
          professionalId,
          isoDate: toLocalIsoDate(selectedDate),
          time: selectedTime,
        }).catch(() => {});
        setHoldId(null);
      }
      setPublicCode(null);
      setServiceId(id);
      setProfessionalId(undefined);
      setSelectedDate(null);
      setSelectedTime(null);
      setSlots([]);
      setConflictMessage(null);
      setSlotsError(null);
      setBookingEstimate(null);
      setServiceEstimate(null);
      setEstimateError(null);
      setSelectedAddOnIds([]);
      void loadServiceEstimate(id);
      // The quote is deliberately a real step no matter how the visitor
      // entered the flow. Otherwise card selection and in-widget selection
      // followed different journeys, and a service without add-ons could
      // skip the price just before choosing a professional.
      setStep(1);
    }
    window.addEventListener(SELECT_SERVICE_EVENT, onSelectService);
    return () => window.removeEventListener(SELECT_SERVICE_EVENT, onSelectService);
  }, [
    services,
    holdId,
    selectedService,
    selectedDate,
    selectedTime,
    professionalId,
    loadServiceEstimate,
  ]);

  // Beyond mere truthiness: a time carried over from before a service/
  // professional change (cleared above, but double-checked here in case a
  // future code path forgets to) must still exist in the freshly-fetched
  // slots AND be marked available — otherwise the "Continuar" button could
  // enable on a slot that's actually busy for the current selection.
  const selectedTimeIsAvailable = selectedTime
    ? slots.some((slot) => slot.time === selectedTime && slot.state === 'available')
    : false;

  // The details form's native constraints (`required`, `pattern`,
  // `type="email"`) never ran: the submit button lives in the sticky bar
  // OUTSIDE the <form>, and the form's own onSubmit is preventDefault'd, so
  // the browser never validates. A phone of "----" passed the old
  // truthiness check, advanced to the summary, and only failed at
  // createAppointment with a generic "revisá los datos" that named no
  // field. These reuse the exact predicates the server validates with, so
  // the two can't drift.
  const fieldErrors = {
    firstName:
      form.firstName.trim().length > MAX_NAME_LENGTH
        ? locale === 'en'
          ? `Maximum ${MAX_NAME_LENGTH} characters.`
          : `Máximo ${MAX_NAME_LENGTH} caracteres.`
        : undefined,
    lastName:
      form.lastName.trim().length > MAX_NAME_LENGTH
        ? locale === 'en'
          ? `Maximum ${MAX_NAME_LENGTH} characters.`
          : `Máximo ${MAX_NAME_LENGTH} caracteres.`
        : undefined,
    phone:
      form.phone.trim() && (!isValidPhone(form.phone) || !isContactablePhone(form.phone))
        ? locale === 'en'
          ? 'Enter a complete phone number, including area or country code.'
          : 'Ingresá un teléfono completo, con código de área o código de país.'
        : undefined,
    email:
      form.email.trim() &&
      (form.email.trim().length > MAX_EMAIL_LENGTH || !isValidEmail(form.email))
        ? locale === 'en'
          ? 'Enter a valid email address, or leave this field blank.'
          : 'Ingresá un email válido, o dejá el campo vacío.'
        : undefined,
    notes:
      form.notes.trim().length > MAX_NOTES_LENGTH
        ? locale === 'en'
          ? `Maximum ${MAX_NOTES_LENGTH} characters.`
          : `Máximo ${MAX_NOTES_LENGTH} caracteres.`
        : undefined,
  };
  const hasFieldErrors =
    Object.values(fieldErrors).some(Boolean) ||
    !isValidPhone(form.phone) ||
    !isContactablePhone(form.phone);

  const canContinue = [
    // The quote is a required, stable part of this flow. Do not advance on
    // an unknown response: a failed lookup must be visible and retryable,
    // never silently turn into a booking without the promised estimate.
    Boolean(selectedService && serviceEstimate) && !loadingEstimate,
    true,
    professionalId !== undefined,
    Boolean(selectedDate) && selectedTimeIsAvailable,
    // Trimmed, matching the server. Untrimmed, "   " passed this gate,
    // advanced to the summary, and only failed at createAppointment — which
    // by then had already released the hold, so the client lost their slot
    // to a message that named no field.
    Boolean(form.firstName.trim() && form.lastName.trim() && form.consent) && !hasFieldErrors,
    true,
  ][step];

  /** Every service passes through the quote before professional selection. */
  function stepAfter(current: number, direction: 1 | -1): number {
    return current + direction;
  }

  function goTo(index: number, options?: { preserveConflictMessage?: boolean }) {
    if (!options?.preserveConflictMessage) setConflictMessage(null);
    // Cleared on navigation: it was only ever unset inside a successful
    // refetch, and changing service nulls `selectedDate`, which stops the
    // effect from firing at all — so a stale "no pudimos cargar" banner
    // stayed pinned above a pane already showing "Elegí una fecha…".
    setSlotsError(null);
    const clamped = Math.max(0, Math.min(steps.length - 1, index));
    // Stepping back past "Fecha y hora" abandons the held slot — it's no
    // longer this client's reservation-in-progress once they leave it.
    if (clamped < 4 && holdId) {
      if (selectedService && selectedDate && selectedTime && professionalId !== undefined) {
        releaseHold({
          holdId,
          serviceId: selectedService.id,
          professionalId,
          isoDate: toLocalIsoDate(selectedDate),
          time: selectedTime,
        }).catch(() => {});
      }
      setHoldId(null);
      setBookingEstimate(null);
    }
    setStep(clamped);
  }

  async function handleContinueToDetails() {
    if (!selectedService || !selectedDate || !selectedTime || professionalId === undefined) return;
    setHoldingSlot(true);
    setConflictMessage(null);

    try {
      const result = await createHold({
        serviceId: selectedService.id,
        professionalId,
        isoDate: toLocalIsoDate(selectedDate),
        time: selectedTime,
        // The hold has to cover the whole appointment, add-ons included.
        // Holding only the base service left the extra minutes unreserved,
        // so another visitor could take the time this booking was about to
        // occupy while the client was still filling in her details.
        addOnIds: selectedAddOnIds,
      });

      if (!result.ok) {
        setConflictMessage(
          // The hold path can't produce 'conflict' vs 'invalid' ambiguity
          // any more, but it CAN return 'invalid' for a malformed time —
          // which is not the client's doing either, so it keeps the generic
          // copy rather than naming a field they never typed into.
          result.reason === 'invalid'
            ? locale === 'en'
              ? 'We could not hold that time. Choose another one and try again.'
              : 'No pudimos retener ese horario. Elegí otro y probá de nuevo.'
            : bookingErrorMessage(result.reason, locale),
        );
        setSelectedTime(null);
        startSlotsTransition(async () => {
          try {
            const fresh = await getAvailableSlots(
              selectedService.id,
              professionalId,
              toLocalIsoDate(selectedDate),
              true,
              extraMinutes,
            );
            setSlots(fresh);
            setSlotsError(null);
          } catch {
            setSlots([]);
            setSlotsError(
              locale === 'en'
                ? 'We could not check availability. Please wait a few seconds and try again.'
                : 'No pudimos consultar la disponibilidad. Esperá unos segundos y probá de nuevo.',
            );
          }
        });
        return;
      }

      setHoldId(result.holdId);
      setBookingEstimate(localizeQuoteEstimate(result.estimate, locale));
      setStep(4);
    } catch {
      // Network/server failure reaching the action itself (not a conflict
      // response) — without this, a rejected promise here would leave
      // holdingSlot stuck true forever with no feedback (see Phase 2 audit).
      setConflictMessage(
        locale === 'en'
          ? 'We could not connect to the server. Check your connection and try again.'
          : 'No pudimos conectar con el servidor. Revisá tu conexión e intentá de nuevo.',
      );
    } finally {
      setHoldingSlot(false);
    }
  }

  async function handleConfirm() {
    if (!selectedService || !selectedDate || !selectedTime || professionalId === undefined) return;
    setSubmitting(true);
    setConflictMessage(null);

    try {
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
        consent: form.consent,
        addOnIds: selectedAddOnIds,
        holdId: holdId ?? undefined,
      });

      setHoldId(null);

      if (!result.ok) {
        setConflictMessage(bookingErrorMessage(result.reason, locale));
        // 'past_slot' rebounds to the grid too: like a conflict, the fix is
        // to pick a different time, and the client is currently looking at
        // a summary screen with no time picker on it.
        const backToGrid = result.reason === 'conflict' || result.reason === 'past_slot';
        if (backToGrid && selectedService && selectedDate) {
          setSelectedTime(null);
          startSlotsTransition(async () => {
            try {
              const fresh = await getAvailableSlots(
                selectedService.id,
                professionalId,
                toLocalIsoDate(selectedDate),
                true,
                extraMinutes,
              );
              setSlots(fresh);
              setSlotsError(null);
            } catch {
              setSlots([]);
              setSlotsError(
                locale === 'en'
                  ? 'We could not check availability. Please wait a few seconds and try again.'
                  : 'No pudimos consultar la disponibilidad. Esperá unos segundos y probá de nuevo.',
              );
            }
          });
          goTo(3, { preserveConflictMessage: true });
        }
        return;
      }

      setPublicCode(result.publicCode);
      setBookingStatus(result.status);
      // Keep analytics out of the reservation widget's hydration bundle.
      // Loading it eagerly made the first interactive click wait on an
      // unrelated third-party chunk on slower clients. The reservation is
      // already committed, so tracking is deliberately best-effort.
      //
      // `duplicate` no se cuenta: es el mismo turno que ya se contó en el
      // intento anterior, y contarlo otra vez inflaría las conversiones
      // justo con las reservas de las clientas que peor conexión tuvieron.
      if (!result.duplicate) {
        void import('@/lib/analytics/events')
          .then(({ trackBookingCompleted }) =>
            trackBookingCompleted({
              serviceId: selectedService.id,
              bookingStatus: result.status,
              professionalMode: professionalId ? 'chosen' : 'any',
            }),
          )
          .catch(() => {});
      }
      setStep(steps.length);
    } catch {
      // Network/server failure reaching the action itself — the transaction
      // may or may not have committed server-side, but the user needs a way
      // out of "Confirmando…" regardless (see Phase 2 audit). They can retry;
      // a genuine double-submit is still caught by the unique-slot index.
      setConflictMessage(
        locale === 'en'
          ? 'We could not confirm the booking because of a connection problem. Try again: if the appointment was already saved, we will show you the same one with its code, without duplicating it.'
          : 'No pudimos confirmar la reserva por un problema de conexión. Volvé a intentar: si el turno ya se había guardado, te mostramos ese mismo con su código, sin duplicarlo.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetFlow() {
    if (
      holdId &&
      selectedService &&
      selectedDate &&
      selectedTime &&
      professionalId !== undefined
    ) {
      releaseHold({
        holdId,
        serviceId: selectedService.id,
        professionalId,
        isoDate: toLocalIsoDate(selectedDate),
        time: selectedTime,
      }).catch(() => {});
    }
    setStep(0);
    setServiceId(null);
    setProfessionalId(undefined);
    setSelectedDate(null);
    setSelectedTime(null);
    setForm(EMPTY_FORM);
    setPublicCode(null);
    setBookingStatus('confirmed');
    setConflictMessage(null);
    setSlotsError(null);
    setHoldId(null);
    setBookingEstimate(null);
    setServiceEstimate(null);
    setSelectedAddOnIds([]);
  }

  const isSuccess = step === steps.length;

  return (
    <section id="reservas" ref={sectionRef} className="relative z-0 py-24 sm:py-32">
      {/* AnimatedLine bleeds upward past this section's own top edge into the
          seam with Profesionales — it must stay outside the overflow-hidden
          wrapper below, or that upward bleed gets clipped at the boundary. */}
      <AnimatedLine sectionRef={sectionRef} flip toBackground="var(--bg-primary)" />
      {/* The clip is scoped to the decorative blob alone. It used to wrap
          this whole subtree, and `overflow-hidden` makes an element a
          scrollport — which silently broke the `sticky bottom-0` action bar
          further down, because a sticky box offsets against its nearest
          scrollport ancestor, not the viewport. That ancestor is
          auto-height and never scrolls, so the bar computed a zero offset
          and behaved as plain `relative`: the "Continuar" button that was
          supposed to stay reachable sat at the natural bottom of a ~700px
          card instead. Clipping only the blob keeps the bleed contained
          without creating a scrollport around the content. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <ParallaxLayer
          sectionRef={sectionRef}
          speed={70}
          className="pointer-events-none absolute -left-24 -top-24 -z-10 h-[32rem] w-[32rem] select-none rounded-full"
          style={{
            background:
              'radial-gradient(50% 50% at 50% 50%, rgba(138,115,88,0.14) 0%, rgba(138,115,88,0) 70%)',
          }}
        />
      </div>
      <div className="relative">
        <Container>
          <SectionHeading
            eyebrow={locale === 'en' ? 'Bookings' : 'Reservas'}
            title={locale === 'en' ? 'Book your appointment.' : 'Reservá tu turno.'}
            description={
              locale === 'en'
                ? 'Choose a service, professional, date and time. The availability you see here is real—it is calculated against appointments already confirmed in the system.'
                : 'Elegí servicio, profesional, fecha y horario. La disponibilidad que ves acá es real — se calcula contra los turnos ya confirmados en el sistema.'
            }
          />

          {/* bg-surface-solid, not the translucent bg-surface — the sticky
            Continuar bar below needs a guaranteed-opaque background so it
            doesn't show a color seam against whatever sits behind the
            widget while scrolled; using the same solid token throughout
            keeps the whole card visually consistent instead of just the
            bar. */}
          <div className="mt-12 border border-border bg-surface-solid">
            {!isSuccess && (
              <div className="border-b border-border p-6 sm:p-8">
                <p
                  id="reservas-step-heading"
                  className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-champagne-dark"
                >
                  {locale === 'en' ? 'Step' : 'Paso'} {step + 1} {locale === 'en' ? 'of' : 'de'} {steps.length} — {steps[step]}
                </p>
                {/* Same "thin line marks state" motif as the header's scroll
                  progress bar and the Profesionales reading-rail — a
                  compact, always-legible replacement for wrapping all 5
                  step names as text (which ate a lot of vertical space on
                  mobile with no real wayfinding benefit over this).
                  `role="group"` (not `progressbar`, which models a passive
                  value display and can make AT skip interactive
                  descendants) with `aria-labelledby` pointing at the "Paso
                  X de Y" text above. Each button gets a full 44px-tall hit
                  area via padding — only the inner span stays visually thin
                  — matching the touch-target size already standardized on
                  the header hamburger and calendar nav buttons. */}
                <div
                  role="group"
                  aria-labelledby="reservas-step-heading"
                  className="mt-3 flex gap-1.5"
                >
                  {steps.map((label, index) => (
                    <button
                      key={label}
                      type="button"
                      disabled={index > step}
                      onClick={() => goTo(index)}
                      aria-label={label}
                      aria-current={index === step ? 'step' : undefined}
                      className="flex h-11 flex-1 items-center disabled:cursor-default"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-[3px] w-full rounded-full transition-colors duration-300',
                          index <= step ? 'bg-champagne-dark' : 'bg-border',
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="p-6 sm:p-8">
              <AnimatePresence mode="wait">
                {isSuccess ? (
                  <motion.div
                    key="success"
                    // Focus target + live region. On success the sticky bar
                    // holding the button the user just pressed is unmounted,
                    // so focus fell to <body> and nothing was announced — a
                    // screen-reader user heard silence and never learned their
                    // reservation code, the only artifact they get. The focus
                    // effect keys off `step`, which changes here too, so
                    // attaching the same ref is all that's needed.
                    ref={stepPanelRef}
                    tabIndex={-1}
                    role="status"
                    aria-live="polite"
                    initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE_FLUID }}
                    className="flex flex-col items-center gap-4 py-6 text-center"
                  >
                    <span
                      className={cn(
                        'flex h-14 w-14 items-center justify-center rounded-full border',
                        bookingStatus === 'confirmed' ? slotColors.available : slotColors.pending,
                      )}
                    >
                      <SlotStateIcon
                        state={bookingStatus === 'confirmed' ? 'available' : 'pending'}
                        className="h-6 w-6"
                      />
                    </span>
                    <h3 className="font-display text-2xl font-medium text-text-primary">
                      {bookingStatus === 'confirmed'
                        ? locale === 'en'
                          ? 'Booking confirmed'
                          : 'Reserva confirmada'
                        : locale === 'en'
                          ? 'Request received'
                          : 'Solicitud recibida'}
                    </h3>
                    <p className="max-w-md text-sm leading-relaxed text-text-secondary">
                      {selectedService?.name} con{' '}
                      {professionalId
                        ? professionals.find((p) => p.id === professionalId)?.name
                        : locale === 'en'
                          ? 'the assigned professional'
                          : 'la profesional asignada'}
                      {selectedDate && selectedTime
                        ? locale === 'en'
                          ? ` — ${formatDateLabel(selectedDate, locale)} at ${selectedTime}`
                          : ` — ${formatDateLabel(selectedDate, locale)} a las ${selectedTime}`
                        : ''}
                      .
                    </p>
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-text-secondary">
                      {locale === 'en' ? 'Booking code:' : 'Código de reserva:'}{' '}
                      <span className="text-champagne-dark">{publicCode}</span>
                    </p>
                    <p className="max-w-md text-xs leading-relaxed text-text-secondary">
                      {bookingStatus === 'confirmed'
                        ? locale === 'en'
                          ? 'Save this code: it identifies your appointment if you need to change or cancel it.'
                          : 'Guardá este código: es el que te identifica si necesitás cambiar o cancelar el turno.'
                        : locale === 'en'
                          ? 'Save this code. This service needs confirmation: we will contact you to confirm the time, so please do not consider it booked yet.'
                          : 'Guardá este código. Este servicio requiere confirmación: te vamos a contactar para confirmar el horario, así que todavía no lo tomes como reservado.'}
                    </p>
                    {/* The code was a dead end — the client was handed six
                      characters and no way to use them. With a number
                      loaded this becomes a real channel, prefilled so they
                      don't have to retype it; without one, nothing is
                      claimed at all (it used to announce, to every client,
                      that the salon had not confirmed its own number). */}
                    {whatsapp ? (
                      <Button
                        href={buildWhatsAppLink(
                          whatsapp,
                          locale === 'en'
                            ? `Hello! I booked an appointment online. My code is ${publicCode}.`
                            : `¡Hola! Reservé un turno por la web. Mi código es ${publicCode}.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="secondary"
                        className="mt-2"
                      >
                        {locale === 'en' ? 'Message us on WhatsApp' : 'Escribinos por WhatsApp'}
                      </Button>
                    ) : null}
                    <Button
                      variant="secondary"
                      onClick={resetFlow}
                      className={whatsapp ? '' : 'mt-2'}
                    >
                      {locale === 'en' ? 'Make another booking' : 'Hacer otra reserva'}
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div
                    key={step}
                    ref={stepPanelRef}
                    tabIndex={-1}
                    role="group"
                    aria-label={steps[step]}
                    initial={prefersReducedMotion ? undefined : { opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                    transition={{ duration: 0.4, ease: EASE_FLUID }}
                  >
                    {/* Without this the client faced an empty box with a
                      "Continuar" that could never enable, and no hint that
                      the emptiness was the point. */}
                    {step === 0 && services.length === 0 && (
                      <p className="border border-border bg-bg-secondary px-5 py-6 text-sm leading-relaxed text-text-secondary">
                        {locale === 'en'
                          ? 'There are no services available to book online right now. We are updating the schedule—message us to arrange your appointment.'
                          : 'Por ahora no hay servicios disponibles para reservar online. Estamos actualizando la agenda — escribinos y coordinamos tu turno por mensaje.'}
                      </p>
                    )}
                    {step === 0 && services.length > 0 && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {services.map((service) => (
                          <SelectionCard
                            key={service.id}
                            disabled={!hydrated}
                            selected={serviceId === service.id}
                            onClick={() => {
                              setServiceId(service.id);
                              setProfessionalId(undefined);
                              // A date/time picked for a previous service can be
                              // invalid for this one (different duration/working
                              // windows) — without this, going back to change
                              // the service left a stale selection that looked
                              // "chosen" on the time-slot grid without ever
                              // being re-validated against it.
                              setSelectedDate(null);
                              setSelectedTime(null);
                              setEstimateError(null);
                              setServiceEstimate(null);
                              setSelectedAddOnIds([]);
                              void loadServiceEstimate(service.id);
                            }}
                            title={service.name}
                            subtitle={formatDuration(service.durationMinutes, locale)}
                          />
                        ))}
                      </div>
                    )}

                    {step === 1 && selectedService && (
                      <>
                        {estimateError ? (
                          <ErrorState
                            title={locale === 'en' ? 'We could not prepare the quote' : 'No pudimos preparar el presupuesto'}
                            description={estimateError}
                            action={
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => void loadServiceEstimate(selectedService.id)}
                              >
                                {locale === 'en' ? 'Try again' : 'Reintentar'}
                              </Button>
                            }
                          />
                        ) : null}
                        <BookingEstimate
                          estimate={serviceEstimate}
                          loading={loadingEstimate}
                          addOns={serviceEstimate?.addOns}
                          selectedAddOnIds={selectedAddOnIds}
                          onToggleAddOn={(id) =>
                            setSelectedAddOnIds((current) =>
                              current.includes(id)
                                ? current.filter((selectedId) => selectedId !== id)
                                : [...current, id],
                            )
                          }
                          locale={locale}
                        />
                      </>
                    )}

                    {step === 2 && selectedService && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {eligibleProfessionals.map((professional) => (
                          <SelectionCard
                            key={professional.id}
                            disabled={!hydrated}
                            selected={professionalId === professional.id}
                            onClick={() => {
                              setProfessionalId(professional.id);
                              // Same reasoning as the service change above — a
                              // time valid for one professional may not be for
                              // another; force re-picking rather than silently
                              // carrying over a possibly-busy slot.
                              setSelectedTime(null);
                            }}
                            title={professional.name}
                            subtitle={professional.specialty}
                          />
                        ))}
                        <SelectionCard
                          disabled={!hydrated}
                          selected={professionalId === null}
                          onClick={() => {
                            setProfessionalId(null);
                            setSelectedTime(null);
                          }}
                          title={locale === 'en' ? 'Any available professional' : 'Cualquier profesional disponible'}
                          subtitle={locale === 'en' ? 'We will assign the first available one' : 'Te asignamos la primera disponible'}
                        />
                      </div>
                    )}

                    {step === 3 && selectedService && professionalId !== undefined && (
                      <div>
                        {conflictMessage ? (
                          <ErrorState
                            title={locale === 'en' ? 'We could not reserve that time' : 'No pudimos reservar ese horario'}
                            description={conflictMessage}
                            className="mb-6"
                          />
                        ) : null}
                        {slotsError ? (
                          <ErrorState
                            title={locale === 'en' ? 'We could not load the available times' : 'No pudimos cargar los horarios'}
                            description={slotsError}
                            className="mb-6"
                          />
                        ) : null}
                        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                          <Calendar
                            selectedDate={selectedDate}
                            closedWeekdays={closedWeekdays}
                            openDates={openDates}
                            closedDates={closedDates}
                            onSelect={(date) => {
                              setSelectedDate(date);
                              setSelectedTime(null);
                            }}
                            locale={locale}
                          />
                          <div className="border border-border bg-surface-solid">
                            {selectedDate ? (
                              <>
                                <div className="bg-champagne-dark/90 px-5 py-4">
                                  <p className="font-display text-lg font-medium text-bg-primary">
                                    {formatDateLabel(selectedDate, locale)}
                                  </p>
                                </div>
                                <div className="p-5">
                                  {loadingSlots ? (
                                    <div
                                      className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 sm:grid-cols-4"
                                      aria-label={locale === 'en' ? 'Checking availability' : 'Consultando disponibilidad'}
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
                                        locale={locale}
                                      />
                                      {/* Only the states actually present in
                                        this grid. The list was hardcoded to
                                        available/busy, so the engine's new
                                        'closed' chips had no entry at all —
                                        a grey chip with no explanation. And
                                        listing states that aren't on screen
                                        is its own small lie. */}
                                      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5">
                                        {(['available', 'busy', 'closed'] as const)
                                          .filter((state) =>
                                            slots.some((slot) => slot.state === state),
                                          )
                                          .map((state) => (
                                            <span
                                              key={state}
                                              title={slotDescriptions[state][locale]}
                                              className={cn(
                                                'flex items-center gap-1.5 text-xs',
                                                slotColors[state].split(' ')[0],
                                              )}
                                            >
                                              <SlotStateIcon state={state} />
                                              {slotLabels[state][locale]}
                                            </span>
                                          ))}
                                      </div>
                                    </>
                                  )}
                                </div>
                              </>
                            ) : (
                              <p className="p-5 text-sm text-text-secondary">
                                {locale === 'en'
                                  ? 'Choose a date to see the available times.'
                                  : 'Elegí una fecha para ver los horarios disponibles.'}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {step === 4 && (
                      <form
                        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                        onSubmit={(e) => e.preventDefault()}
                      >
                        <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-champagne-dark sm:col-span-2">
                          {locale === 'en'
                            ? 'We hold this time for 5 minutes while you complete your details.'
                            : 'Reservamos este horario por 5 minutos mientras completás tus datos.'}
                        </p>
                        <Input
                          label={locale === 'en' ? 'First name' : 'Nombre'}
                          required
                          maxLength={MAX_NAME_LENGTH}
                          error={fieldErrors.firstName}
                          value={form.firstName}
                          onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                        />
                        <Input
                          label={locale === 'en' ? 'Last name' : 'Apellido'}
                          required
                          maxLength={MAX_NAME_LENGTH}
                          error={fieldErrors.lastName}
                          value={form.lastName}
                          onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                        />
                        <Input
                          label={locale === 'en' ? 'Phone' : 'Teléfono'}
                          required
                          type="tel"
                          maxLength={25}
                          pattern="(?=.*\d)[0-9+()\-\s]{6,25}"
                          title={
                            locale === 'en'
                              ? 'At least one number, 6 to 25 characters (digits, +, (), - and spaces).'
                              : 'Al menos un número, 6 a 25 caracteres (dígitos, +, (), - y espacios).'
                          }
                          error={fieldErrors.phone}
                          value={form.phone}
                          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        />
                        <Input
                          label={locale === 'en' ? 'Email (optional)' : 'Email (opcional)'}
                          type="email"
                          maxLength={MAX_EMAIL_LENGTH}
                          error={fieldErrors.email}
                          value={form.email}
                          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        />
                        <Textarea
                          label={locale === 'en' ? 'Notes (optional)' : 'Observaciones (opcional)'}
                          className="sm:col-span-2"
                          maxLength={MAX_NOTES_LENGTH}
                          error={fieldErrors.notes}
                          value={form.notes}
                          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                        />
                        <Checkbox
                          label={
                            <>
                              {locale === 'en'
                                ? 'I agree that my details may be used to manage this booking, according to the '
                                : 'Acepto que mis datos se usen para gestionar esta reserva, según la '}
                              <a
                                href={publicPath(locale, '/privacidad')}
                                target="_blank"
                                rel="noopener noreferrer"
                                // Without stopPropagation the click bubbles to
                                // the <label> and toggles the checkbox, so
                                // opening the policy would silently withdraw
                                // the consent the visitor just gave.
                                onClick={(event) => event.stopPropagation()}
                                className="text-champagne-dark underline underline-offset-2 transition-colors hover:text-text-primary"
                              >
                                {locale === 'en' ? 'privacy policy' : 'política de privacidad'}
                              </a>
                              .
                            </>
                          }
                          className="sm:col-span-2"
                          checked={form.consent}
                          onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))}
                        />
                      </form>
                    )}

                    {step === 5 && selectedService && (
                      <div>
                        {conflictMessage ? (
                          <ErrorState
                            title={locale === 'en' ? 'We could not confirm the booking' : 'No pudimos confirmar la reserva'}
                            description={conflictMessage}
                            className="mb-5"
                          />
                        ) : null}
                        {bookingEstimate ? (
                          <BookingEstimate
                            estimate={bookingEstimate}
                            addOns={selectedAddOns}
                            selectedAddOnIds={selectedAddOnIds}
                            onToggleAddOn={(id) =>
                              setSelectedAddOnIds((current) =>
                                current.filter((selectedId) => selectedId !== id),
                              )
                            }
                            summary
                            locale={locale}
                          />
                        ) : null}
                        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                          <SummaryItem label={locale === 'en' ? 'Service' : 'Servicio'} value={selectedService.name} />
                          <SummaryItem
                            label={locale === 'en' ? 'Professional' : 'Profesional'}
                            value={
                              professionalId
                                ? (professionals.find((p) => p.id === professionalId)?.name ?? '—')
                                : locale === 'en'
                                  ? 'Any available professional'
                                  : 'Cualquier profesional disponible'
                            }
                          />
                          <SummaryItem
                            label={locale === 'en' ? 'Date' : 'Fecha'}
                            value={selectedDate ? formatDateLabel(selectedDate, locale) : '—'}
                          />
                          <SummaryItem label={locale === 'en' ? 'Time' : 'Hora'} value={selectedTime ?? '—'} />
                          <SummaryItem
                            label={locale === 'en' ? 'Name' : 'Nombre'}
                            value={`${form.firstName} ${form.lastName}`}
                          />
                          <SummaryItem label={locale === 'en' ? 'Phone' : 'Teléfono'} value={form.phone} />
                        </dl>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {!isSuccess && (
              // Sticks to the viewport bottom while this card is taller than
              // the screen (the calendar/time-slot step especially) so the
              // primary action never requires a scroll to reach — previously
              // this sat at the natural end of the content, which on a phone
              // could mean scrolling through the whole day grid first.
              <div className="sticky bottom-0 z-10 flex items-center justify-between border-t border-border bg-surface-solid p-6 sm:p-8">
                <button
                  type="button"
                  onClick={() => goTo(stepAfter(step, -1))}
                  disabled={step === 0}
                  className="-ml-2 flex min-h-11 items-center px-2 font-body text-sm text-text-secondary transition-colors hover:text-text-primary disabled:pointer-events-none disabled:opacity-0"
                >
                  ← {locale === 'en' ? 'Back' : 'Atrás'}
                </button>
                {step === steps.length - 1 ? (
                  <Button
                    variant="primary"
                    onClick={handleConfirm}
                    disabled={!canContinue || submitting}
                  >
                    {submitting
                      ? locale === 'en'
                        ? 'Confirming…'
                        : 'Confirmando…'
                      : locale === 'en'
                        ? 'Confirm booking'
                        : 'Confirmar reserva'}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={step === 3 ? handleContinueToDetails : () => goTo(stepAfter(step, 1))}
                    disabled={!canContinue || holdingSlot}
                  >
                    {holdingSlot
                      ? locale === 'en'
                        ? 'Checking…'
                        : 'Verificando…'
                      : locale === 'en'
                        ? 'Continue'
                        : 'Continuar'}
                  </Button>
                )}
              </div>
            )}
          </div>
        </Container>
      </div>
    </section>
  );
}

function SelectionCard({
  disabled = false,
  selected,
  onClick,
  title,
  subtitle,
}: {
  disabled?: boolean;
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex flex-col items-start border p-4 text-left transition-colors duration-200 hover:border-champagne-dark disabled:cursor-wait',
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

/**
 * A booking should never make someone wait until after they submit personal
 * details to understand its cost. The public catalog intentionally omits a
 * price when the salon marked it private, so this component only works with
 * the already-sanitized client-side Service shape and cannot reveal a hidden
 * amount through the booking flow.
 */
function BookingEstimate({
  estimate,
  loading = false,
  addOns = [],
  selectedAddOnIds = [],
  onToggleAddOn,
  summary = false,
  locale,
}: {
  estimate: BookingEstimate | null;
  loading?: boolean;
  addOns?: readonly {
    id: string;
    name: string;
    description: string | null;
    price: number;
    durationMinutes: number;
  }[];
  selectedAddOnIds?: string[];
  onToggleAddOn?: (id: string) => void;
  summary?: boolean;
  locale: PublicLocale;
}) {
  const price = estimate?.price ?? null;
  const hasPrice = price != null;
  const chosen = addOns.filter((addOn) => selectedAddOnIds.includes(addOn.id));
  const selectedAddOnTotal = chosen.reduce((total, addOn) => total + addOn.price, 0);
  const total = hasPrice ? price + selectedAddOnTotal : null;
  // The duration the client will actually be in the salon, add-ons included.
  // Showing only the base duration understated a turno the client had just
  // made longer, and it is the number she plans her afternoon around.
  const extraMinutes = sumAddOnMinutes(chosen);
  const totalMinutes = (estimate?.durationMinutes ?? 0) + extraMinutes;

  return (
    <aside
      aria-labelledby="booking-estimate-title"
      className="mb-7 border border-champagne-dark/30 bg-champagne-soft px-5 py-5 sm:px-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-champagne-dark/20 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
            {locale === 'en' ? 'Before confirming' : 'Antes de confirmar'}
          </p>
          <h4 id="booking-estimate-title" className="mt-2 font-display text-xl font-medium text-text-primary">
            {locale === 'en' ? 'Your quote' : 'Tu presupuesto'}
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">
            {loading
              ? locale === 'en'
                ? 'We are updating the service details.'
                : 'Estamos actualizando el detalle del servicio.'
              : hasPrice
                ? locale === 'en'
                  ? 'Estimated details for the selected service appointment.'
                  : 'Detalle estimado para un turno del servicio seleccionado.'
                : locale === 'en'
                  ? 'We will confirm the price with you before the appointment.'
                  : 'Confirmamos el valor con vos antes del turno.'}
          </p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4">
        <EstimateItem label={locale === 'en' ? 'Service' : 'Servicio'} value={estimate?.serviceName ?? '—'} />
        {/* "Cantidad: 1 turno" used to sit here. It was always the same
            three words and told nobody anything. The duration, once add-ons
            can change it, is the number the client actually needs. */}
        <EstimateItem
          label={
            extraMinutes > 0
              ? locale === 'en'
                ? 'Duration with add-ons'
                : 'Duración con adicionales'
              : locale === 'en'
                ? 'Duration'
                : 'Duración'
          }
          value={estimate ? formatDuration(totalMinutes, locale) : '—'}
        />
      </dl>
      {/* The total used to be below every optional add-on. On a phone that
          placed the one figure a client needs before continuing beneath a
          scrollable list and the sticky action bar. Keep it immediately
          after the selected service, then update it as extras are toggled. */}
      <div className="mt-5 flex items-end justify-between gap-4 border-t border-champagne-dark/20 pt-4">
        <div>
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
            {hasPrice
              ? locale === 'en'
                ? 'Estimated total'
                : 'Total estimado'
              : locale === 'en'
                ? 'Appointment price'
                : 'Valor del turno'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            {hasPrice
              ? locale === 'en'
                ? 'Any add-ons you choose are added to this amount.'
                : 'Los adicionales que elijas se suman a este importe.'
              : locale === 'en'
                ? 'We will confirm it with you by message.'
                : 'Te lo confirmamos por mensaje.'}
          </p>
        </div>
        <p className="shrink-0 font-body text-2xl font-semibold tracking-[-0.025em] tabular-nums text-text-primary sm:text-3xl">
          {total != null ? formatPrice(total, locale) : locale === 'en' ? 'To be confirmed' : 'A confirmar'}
        </p>
      </div>
      {onToggleAddOn && !summary && addOns.length > 0 ? (
        <fieldset className="mt-5 border-t border-champagne-dark/20 pt-5">
          <legend className="font-display text-lg font-medium text-text-primary">
            {locale === 'en' ? 'Personalise your appointment' : 'Personalizá tu turno'}
          </legend>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">
            {locale === 'en'
              ? 'Add an extra if you need one. Extras that make the appointment longer change the available times in the next step.'
              : 'Sumá un adicional si lo necesitás. Los que alargan el turno cambian los horarios disponibles en el paso siguiente.'}
          </p>
          <div className="mt-4 grid gap-2">
            {addOns.map((addOn) => {
              const checked = selectedAddOnIds.includes(addOn.id);
              return (
                <label
                  key={addOn.id}
                  className="flex cursor-pointer items-center justify-between gap-4 border border-champagne-dark/20 bg-surface-solid px-4 py-3 text-sm transition-colors hover:border-champagne-dark/50"
                >
                  <span className="flex items-start gap-3 text-text-primary">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleAddOn(addOn.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-champagne-dark"
                    />
                    <span>
                      {addOn.name}
                      {/* The description was queried, carried across the
                          wire, and never rendered — the client ticked a
                          name and a price with no idea what it included. */}
                      {addOn.description ? (
                        <span className="mt-0.5 block text-xs leading-relaxed text-text-secondary">
                          {addOn.description}
                        </span>
                      ) : null}
                      {addOn.durationMinutes > 0 ? (
                        <span className="mt-0.5 block font-mono text-[0.6875rem] text-text-secondary">
                          {locale === 'en'
                            ? `+${addOn.durationMinutes} min appointment time`
                            : `+${addOn.durationMinutes} min de turno`}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="shrink-0 font-body font-semibold tabular-nums text-text-primary">
                    + {formatPrice(addOn.price, locale)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      {summary && addOns.length > 0 ? (
        <div className="mt-5 border-t border-champagne-dark/20 pt-5">
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
            {locale === 'en' ? 'Selected add-ons' : 'Adicionales elegidos'}
          </p>
          <ul className="mt-3 grid gap-2">
            {addOns.map((addOn) => (
              <li
                key={addOn.id}
                className="flex items-center justify-between gap-4 border border-champagne-dark/20 bg-surface-solid px-4 py-3 text-sm"
              >
                <span className="text-text-primary">{addOn.name}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="font-body font-semibold tabular-nums text-text-primary">
                    + {formatPrice(addOn.price, locale)}
                  </span>
                  {onToggleAddOn ? (
                    <button
                      type="button"
                      onClick={() => onToggleAddOn(addOn.id)}
                      aria-label={locale === 'en' ? `Remove ${addOn.name}` : `Quitar ${addOn.name}`}
                      className="flex h-8 w-8 items-center justify-center border border-border text-lg leading-none text-text-secondary transition-colors hover:border-champagne-dark hover:text-text-primary"
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}

function EstimateItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] text-text-secondary">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-text-primary">{value}</dd>
    </div>
  );
}
