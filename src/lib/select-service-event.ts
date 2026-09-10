/**
 * Hand-off from a service card's "Reservar este servicio" to the booking
 * widget further down the same page.
 *
 * The button used to be a bare `href="#reservas"`, so it scrolled the client
 * to a step 1 with nothing selected — they had to find and pick, from a grid
 * of six, the exact service whose card they had just been reading. That is
 * two wasted taps on the one action the whole page exists for.
 *
 * A window event rather than a query param or lifted state: both sections
 * are client components on one page, so this needs no routing, no server
 * round-trip, and no Suspense boundary around `useSearchParams`. The anchor
 * href stays exactly as it was, which keeps the scroll, the keyboard
 * behaviour and the no-JS fallback intact — this only adds preselection on
 * top.
 */
export const SELECT_SERVICE_EVENT = 'swan:select-service';

export function requestServiceSelection(serviceId: string): void {
  window.dispatchEvent(new CustomEvent(SELECT_SERVICE_EVENT, { detail: serviceId }));
}
