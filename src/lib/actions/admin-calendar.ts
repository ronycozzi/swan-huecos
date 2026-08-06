'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { createAppointment } from '@/lib/actions/booking';

function refresh() {
  revalidatePath('/admin/calendario');
  revalidatePath('/admin/reservas');
  revalidatePath('/admin');
}

export async function createManualAppointment(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const serviceId = String(formData.get('serviceId') ?? '');
  const professionalIdRaw = String(formData.get('professionalId') ?? '');
  const isoDate = String(formData.get('date') ?? '');
  const time = String(formData.get('time') ?? '');
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const notes = String(formData.get('notes') ?? '').trim();

  if (!serviceId) return 'Elegí un servicio.';
  if (!isoDate || !time) return 'Elegí fecha y hora.';
  if (!firstName || !lastName || !phone) return 'Nombre, apellido y teléfono son obligatorios.';

  const result = await createAppointment({
    serviceId,
    professionalId: professionalIdRaw || null,
    isoDate: `${isoDate}T00:00:00`,
    time,
    firstName,
    lastName,
    phone,
    email: email || undefined,
    notes: notes || undefined,
    source: 'admin',
  });

  if (!result.ok) {
    return result.reason === 'conflict'
      ? 'Ese horario ya está ocupado. Elegí otro.'
      : 'No se pudo crear el turno. Revisá los datos.';
  }

  await logAudit(user.id, 'appointment.created_manual', 'Appointment', undefined, {
    publicCode: result.publicCode,
    serviceId,
  });
  refresh();
  redirect(`/admin/calendario?view=day&date=${isoDate}`);
}

export async function rescheduleAppointment(
  appointmentId: string,
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const existing = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { client: true },
  });
  if (!existing) return 'No encontramos ese turno.';

  const isoDate = String(formData.get('date') ?? '');
  const time = String(formData.get('time') ?? '');
  const professionalIdRaw = String(formData.get('professionalId') ?? '');
  if (!isoDate || !time) return 'Elegí fecha y hora.';

  const result = await createAppointment({
    serviceId: existing.serviceId,
    professionalId: professionalIdRaw || null,
    isoDate: `${isoDate}T00:00:00`,
    time,
    firstName: existing.client.firstName,
    lastName: existing.client.lastName,
    phone: existing.client.phone,
    email: existing.client.email ?? undefined,
    notes: existing.notes ?? undefined,
    source: 'admin',
  });

  if (!result.ok) {
    return result.reason === 'conflict'
      ? 'Ese horario ya está ocupado. Elegí otro.'
      : 'No se pudo reprogramar el turno.';
  }

  // El nuevo turno ya está creado y confirmado en este punto — si el proceso
  // fallara antes de esta segunda escritura, quedarían dos turnos activos en
  // vez de uno reprogramado. Riesgo aceptado y documentado, no oculto: no es
  // una transacción atómica única porque createAppointment ya abre su propia
  // transacción Serializable y anidar una segunda contra el turno viejo
  // agregaría complejidad desproporcionada para este caso de uso interno.
  await db.appointment.update({
    where: { id: appointmentId },
    data: {
      status: 'cancelled_by_staff',
      cancelledAt: new Date(),
      cancellationReason: `Reprogramado a ${isoDate} ${time} (nuevo código ${result.publicCode})`,
    },
  });

  await logAudit(user.id, 'appointment.rescheduled', 'Appointment', appointmentId, {
    newPublicCode: result.publicCode,
    newDate: isoDate,
    newTime: time,
  });
  refresh();
  redirect(`/admin/calendario?view=day&date=${isoDate}`);
}
