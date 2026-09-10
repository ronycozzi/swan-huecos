import type { SemanticTone } from '@/components/ui/status-indicator';
import type { Locale } from '@/lib/i18n/locale-client';

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  cancelled_by_client: 'Cancelado (clienta)',
  cancelled_by_staff: 'Cancelado (staff)',
  completed: 'Completado',
  no_show: 'No-show',
  expired: 'Expirado',
};

const APPOINTMENT_STATUS_LABELS_EN: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  cancelled_by_client: 'Cancelled (client)',
  cancelled_by_staff: 'Cancelled (staff)',
  completed: 'Completed',
  no_show: 'No-show',
  expired: 'Expired',
};

/** Keep the Spanish constant for legacy call sites; use this helper in UI
 * that follows the selected interface language. */
export function appointmentStatusLabel(status: string, locale: Locale = 'es'): string {
  return (locale === 'en' ? APPOINTMENT_STATUS_LABELS_EN : APPOINTMENT_STATUS_LABELS)[status] ?? status;
}

export function appointmentStatusLabels(locale: Locale = 'es'): Record<string, string> {
  return locale === 'en' ? APPOINTMENT_STATUS_LABELS_EN : APPOINTMENT_STATUS_LABELS;
}

export const APPOINTMENT_STATUS_TONE: Record<string, SemanticTone> = {
  pending: 'warning',
  confirmed: 'success',
  completed: 'success',
  no_show: 'danger',
  cancelled_by_client: 'neutral',
  cancelled_by_staff: 'neutral',
  expired: 'neutral',
};

export const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'confirmed'] as const;

/**
 * Cómo se reconoce una cancelación que en realidad fue una reprogramación.
 *
 * `rescheduleAppointmentAtomic` cancela el turno viejo y crea uno nuevo. El
 * motivo queda escrito en `cancellationReason`, y ese texto es el único
 * indicio de que no fue una cancelación de verdad — así que el prefijo tiene
 * que estar en un solo lugar y no repetido entre quien lo escribe y quien lo
 * lee.
 */
export const RESCHEDULE_REASON_PREFIX = 'Reprogramado a ';
