'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { logNotification } from '@/lib/notifications';

function refresh() {
  revalidatePath('/admin');
  revalidatePath('/admin/reservas');
}

export async function confirmAppointment(appointmentId: string) {
  const user = await requireAdmin();
  await db.appointment.update({ where: { id: appointmentId }, data: { status: 'confirmed' } });
  await logAudit(user.id, 'appointment.confirmed', 'Appointment', appointmentId);
  refresh();
}

export async function markCompleted(appointmentId: string) {
  const user = await requireAdmin();
  await db.appointment.update({ where: { id: appointmentId }, data: { status: 'completed' } });
  await logAudit(user.id, 'appointment.completed', 'Appointment', appointmentId);
  refresh();
}

export async function markNoShow(appointmentId: string) {
  const user = await requireAdmin();
  await db.appointment.update({ where: { id: appointmentId }, data: { status: 'no_show' } });
  await logAudit(user.id, 'appointment.no_show', 'Appointment', appointmentId);
  refresh();
}

export async function cancelAppointment(appointmentId: string) {
  const user = await requireAdmin();
  const appointment = await db.appointment.update({
    where: { id: appointmentId },
    data: {
      status: 'cancelled_by_staff',
      cancelledAt: new Date(),
      cancellationReason: 'Cancelado desde el panel administrativo',
    },
    include: { client: true },
  });
  await logAudit(user.id, 'appointment.cancelled_by_staff', 'Appointment', appointmentId);
  await logNotification({
    to: appointment.client.phone,
    template: 'appointment_cancelled_by_staff',
    payload: { publicCode: appointment.publicCode },
  });
  refresh();
}
