import { ANALYTICS_CONSENT_STORAGE_KEY, gaMeasurementId } from '@/lib/analytics/config';

export function trackBookingCompleted(params: {
  serviceId: string;
  bookingStatus: 'pending' | 'confirmed';
  professionalMode: 'chosen' | 'any';
}) {
  if (!gaMeasurementId || typeof window === 'undefined') return;

  try {
    if (window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY) !== 'granted') return;
  } catch {
    return;
  }

  // `generate_lead` is GA4's recommended event for a completed form. Keep
  // the payload deliberately non-identifying: never add contact fields,
  // free-text notes, the reservation code, date or exact appointment time.
  window.gtag?.('event', 'generate_lead', {
    service_id: params.serviceId,
    booking_status: params.bookingStatus,
    professional_mode: params.professionalMode,
  });
}
