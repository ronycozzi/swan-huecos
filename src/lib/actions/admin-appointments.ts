'use server';

import { revalidatePath } from 'next/cache';

import { auth } from '@/auth';
import { db } from '@/lib/db';

/**
 * Middleware already blocks unauthenticated page loads, but Server Actions
 * are independently invokable — an admin-only mutation must check the
 * session itself, not rely solely on the page never rendering the button.
 */
async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('No autorizado');
  return session.user;
}

async function audit(userId: string, action: string, appointmentId: string) {
  await db.auditLog.create({
    data: { userId, action, entity: 'Appointment', entityId: appointmentId },
  });
}

function refresh() {
  revalidatePath('/admin');
  revalidatePath('/admin/reservas');
}

export async function markCompleted(appointmentId: string) {
  const user = await requireAdmin();
  await db.appointment.update({ where: { id: appointmentId }, data: { status: 'completed' } });
  await audit(user.id, 'appointment.completed', appointmentId);
  refresh();
}

export async function markNoShow(appointmentId: string) {
  const user = await requireAdmin();
  await db.appointment.update({ where: { id: appointmentId }, data: { status: 'no_show' } });
  await audit(user.id, 'appointment.no_show', appointmentId);
  refresh();
}

export async function cancelAppointment(appointmentId: string) {
  const user = await requireAdmin();
  await db.appointment.update({
    where: { id: appointmentId },
    data: {
      status: 'cancelled_by_staff',
      cancelledAt: new Date(),
      cancellationReason: 'Cancelado desde el panel administrativo',
    },
  });
  await audit(user.id, 'appointment.cancelled_by_staff', appointmentId);
  refresh();
}
