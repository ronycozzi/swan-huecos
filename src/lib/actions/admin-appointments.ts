'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { logNotification } from '@/lib/notifications';
import { toIsoDate } from '@/lib/calendar-range';
import { minutesToTime } from '@/lib/availability/time';
import { businessMinutes } from '@/lib/business-time';
import { isValidEntityId } from '@/lib/validation/entity-id';
import { ACTIVE_APPOINTMENT_STATUSES } from '@/lib/appointment-status';

export type AdminAppointmentActionResult =
  | { ok: true }
  | { ok: false; reason: 'not_active' | 'not_started' };

// Every action below only ever applies to a row rendered while the
// appointment was 'pending'/'confirmed' (AppointmentRowActions' `status`
// prop, see appointment-row-actions.tsx) — but that snapshot can go stale if
// a second admin session (a realistic scenario for a salon front desk) acts
// on the same appointment first. The guarded `updateMany` below is the same
// atomic check-and-set pattern `rescheduleAppointmentAtomic` uses
// (booking.ts): its WHERE clause is what actually prevents a stale click
// from clobbering a status another session already moved to something else.

function refresh() {
  revalidatePath('/admin');
  revalidatePath('/admin/calendario');
  revalidatePath('/admin/reservas');
}

export async function confirmAppointment(appointmentId: string): Promise<AdminAppointmentActionResult> {
  const user = await requireAdmin();
  if (!isValidEntityId(appointmentId)) return { ok: false, reason: 'not_active' };
  // 'pending' only — NOT the full ACTIVE_APPOINTMENT_STATUSES. Including 'confirmed'
  // meant a second confirm (two admin tabs, or a repeated POST) matched
  // again and fired a duplicate "tu turno fue confirmado" at the client.
  // The cancel path is safe from this only because cancelled_by_staff is
  // outside ACTIVE_APPOINTMENT_STATUSES; confirm needed its own narrower filter.
  const updated = await db.appointment.updateMany({
    where: { id: appointmentId, status: 'pending' },
    data: { status: 'confirmed' },
  });
  if (updated.count === 0) return { ok: false, reason: 'not_active' };

  const appointment = await db.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    include: { client: true, service: true },
  });
  await logAudit(user.id, 'appointment.confirmed', 'Appointment', appointmentId);
  // Mirrors the notification sent by the public/automatic flow for the same
  // pending -> confirmed transition (booking.ts) — without this, a client
  // booked on a manual-confirmation service never hears back when staff
  // confirms their turno from the admin panel.
  await logNotification({
    to: appointment.client.phone,
    template: 'appointment_confirmed',
    payload: {
      publicCode: appointment.publicCode,
      serviceId: appointment.serviceId,
      serviceName: appointment.serviceNameSnapshot ?? appointment.service.name,
      isoDate: toIsoDate(appointment.startsAt),
      time: minutesToTime(businessMinutes(appointment.startsAt)),
      clientName: `${appointment.client.firstName} ${appointment.client.lastName}`,
    },
  });
  refresh();
  return { ok: true };
}

/**
 * Los dos desenlaces que sólo pueden describir algo que ya pasó.
 *
 * Además del guard de estado, el de TIEMPO: no se puede haber completado el
 * turno de mañana, y nadie faltó todavía a un turno que no empezó. Los dos
 * mueven la reserva a un estado terminal, liberan el horario para que otra
 * clienta lo tome, y no hay camino de vuelta desde el panel — así que sobre
 * un turno futuro son pura pérdida. El panel ya no dibuja esos botones antes
 * de la hora de inicio (appointment-row-actions.tsx), pero una Server Action
 * es una entrada HTTP: el que decide es el servidor, no la pantalla.
 *
 * El límite es `startsAt`, no `endsAt`: el turno de las 15:00 se puede dar
 * por completado a las 15:30 sin esperar a que termine.
 */
async function settleOutcome(
  appointmentId: string,
  status: 'completed' | 'no_show',
  auditAction: 'appointment.completed' | 'appointment.no_show',
): Promise<AdminAppointmentActionResult> {
  const user = await requireAdmin();
  if (!isValidEntityId(appointmentId)) return { ok: false, reason: 'not_active' };
  const now = new Date();
  const updated = await db.appointment.updateMany({
    where: {
      id: appointmentId,
      status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
      startsAt: { lte: now },
    },
    data: { status },
  });
  if (updated.count === 0) {
    // Una consulta más, sólo en el camino de error, para poder decir cuál de
    // los dos guards rebotó: "ya no está pendiente" y "todavía no empezó" son
    // dos problemas distintos y se arreglan de formas distintas.
    const stillAhead = await db.appointment.findFirst({
      where: {
        id: appointmentId,
        status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
        startsAt: { gt: now },
      },
      select: { id: true },
    });
    return { ok: false, reason: stillAhead ? 'not_started' : 'not_active' };
  }

  await logAudit(user.id, auditAction, 'Appointment', appointmentId);
  refresh();
  return { ok: true };
}

export async function markCompleted(appointmentId: string): Promise<AdminAppointmentActionResult> {
  return settleOutcome(appointmentId, 'completed', 'appointment.completed');
}

export async function markNoShow(appointmentId: string): Promise<AdminAppointmentActionResult> {
  return settleOutcome(appointmentId, 'no_show', 'appointment.no_show');
}

export async function cancelAppointment(appointmentId: string): Promise<AdminAppointmentActionResult> {
  const user = await requireAdmin();
  if (!isValidEntityId(appointmentId)) return { ok: false, reason: 'not_active' };
  const updated = await db.appointment.updateMany({
    where: { id: appointmentId, status: { in: [...ACTIVE_APPOINTMENT_STATUSES] } },
    data: {
      status: 'cancelled_by_staff',
      cancelledAt: new Date(),
      cancellationReason: 'Cancelado desde el panel administrativo',
    },
  });
  if (updated.count === 0) return { ok: false, reason: 'not_active' };

  const appointment = await db.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    include: { client: true, service: true },
  });
  await logAudit(user.id, 'appointment.cancelled_by_staff', 'Appointment', appointmentId);
  await logNotification({
    to: appointment.client.phone,
    template: 'appointment_cancelled_by_staff',
    payload: {
      publicCode: appointment.publicCode,
      serviceId: appointment.serviceId,
      serviceName: appointment.serviceNameSnapshot ?? appointment.service.name,
      isoDate: toIsoDate(appointment.startsAt),
      time: minutesToTime(businessMinutes(appointment.startsAt)),
      clientName: `${appointment.client.firstName} ${appointment.client.lastName}`,
    },
  });
  refresh();
  return { ok: true };
}
