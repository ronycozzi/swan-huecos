/**
 * A booked turn must keep the treatment name the client actually selected.
 * Legacy rows predate snapshots, so they transparently fall back to the live
 * relation rather than pretending to know a historical name.
 */
export function appointmentServiceName(
  appointment: { serviceNameSnapshot?: string | null; service: { name: string } },
): string {
  return appointment.serviceNameSnapshot?.trim() || appointment.service.name;
}
