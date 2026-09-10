import {
  businessDateFromIsoDate,
  businessDateFromParts,
  businessDateParts,
  businessIsoDate,
} from '@/lib/business-time';

/**
 * The public calendar exposes the current calendar month plus the next two.
 * Keep the Server Actions on that same boundary so a crafted request cannot
 * create or probe bookings years beyond anything the UI permits.
 */
export function isWithinPublicBookingWindow(isoDate: string, now = new Date()): boolean {
  const requested = businessDateFromIsoDate(isoDate);
  const today = businessDateFromIsoDate(businessIsoDate(now));
  const { year, month } = businessDateParts(today);
  // Day zero of the month after the third visible month = its final day.
  const afterWindow = businessDateFromParts(year, month + 3, 1);

  return requested >= today && requested < afterWindow;
}
