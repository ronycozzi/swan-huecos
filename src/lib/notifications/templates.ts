import type { Prisma } from '@/generated/prisma/client';

export type NotificationTemplate =
  | 'appointment_confirmed'
  | 'appointment_pending'
  | 'appointment_cancelled_by_client'
  | 'appointment_cancelled_by_staff'
  | 'staff_new_booking';

/**
 * Renders a stored Notification row into something sendable.
 *
 * Reads defensively from `payload` (a Json column written by several call
 * sites over time, and readable back as anything) — a row missing a field
 * degrades to a message with less detail, never to a thrown dispatcher.
 * The booking is already committed by the time any of this runs; a
 * malformed payload must not be able to stop the next row from being sent.
 */
type Payload = Prisma.JsonValue | null;

function read(payload: Payload, key: string): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** Array of strings from a Json payload, defensively. */
function readList(payload: Payload, key: string): string[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  const value = (payload as Record<string, unknown>)[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
}

function readNumber(payload: Payload, key: string): number {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 0;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function whenLine(payload: Payload): string | null {
  const isoDate = read(payload, 'isoDate');
  const time = read(payload, 'time');
  if (!isoDate) return null;
  // Only the date half is meaningful. Slicing keeps old queued rows that
  // included a T00:00:00 suffix backwards-compatible.
  const day = isoDate.slice(0, 10).split('-').reverse().join('/');
  return time ? `${day} a las ${time}` : day;
}

export type RenderedMessage = { subject: string; text: string };

export function renderNotification(
  template: string,
  payload: Payload,
  brandName: string,
): RenderedMessage {
  const code = read(payload, 'publicCode');
  const when = whenLine(payload);
  const serviceName = read(payload, 'serviceName');
  const professionalName = read(payload, 'professionalName');
  const clientName = read(payload, 'clientName');
  const clientPhone = read(payload, 'clientPhone');
  const addOns = readList(payload, 'addOns');
  const extraMinutes = readNumber(payload, 'extraMinutes');

  const details = [
    serviceName ? `Servicio: ${serviceName}` : null,
    // Named, not just counted. The salon has to know what to prepare, and
    // the extra minutes explain why the turno is longer than the service's
    // usual length.
    addOns.length > 0 ? `Adicionales: ${addOns.join(', ')}` : null,
    extraMinutes > 0 ? `Suma ${extraMinutes} min al turno` : null,
    when ? `Fecha: ${when}` : null,
    professionalName ? `Profesional: ${professionalName}` : null,
    clientName ? `Clienta/e: ${clientName}` : null,
    clientPhone ? `Teléfono: ${clientPhone}` : null,
    code ? `Código: ${code}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  switch (template) {
    case 'staff_new_booking':
      return {
        subject: `Nueva reserva${when ? ` — ${when}` : ''}`,
        text: `Entró una reserva nueva por la web.\n\n${details}\n\nMirala en el panel: /admin/reservas`,
      };

    case 'appointment_confirmed':
      return {
        subject: `Tu turno en ${brandName} está confirmado`,
        text: `¡Hola! Tu turno quedó confirmado.\n\n${details}\n\nSi necesitás cambiarlo o cancelarlo, respondé este mensaje con tu código.`,
      };

    case 'appointment_pending':
      return {
        subject: `Recibimos tu solicitud de turno en ${brandName}`,
        text: `¡Hola! Recibimos tu solicitud.\n\n${details}\n\nTodavía no está confirmada: te vamos a contactar para confirmar el horario.`,
      };

    case 'appointment_cancelled_by_client':
      return {
        subject: `Turno cancelado — ${brandName}`,
        text: `Tu turno fue cancelado.\n\n${details}`,
      };

    case 'appointment_cancelled_by_staff':
      return {
        subject: `Tuvimos que cancelar tu turno — ${brandName}`,
        text: `Lamentamos avisarte que tuvimos que cancelar este turno.\n\n${details}\n\nEscribinos y buscamos otro horario.`,
      };

    default:
      // An unknown template is a bug, not a reason to lose the row: it still
      // gets delivered with whatever detail the payload carried.
      return {
        subject: `Aviso de ${brandName}`,
        text: details || 'Sin detalle.',
      };
  }
}
