'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { createAppointment, rescheduleAppointmentAtomic } from '@/lib/actions/booking';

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
    isoDate,
    time,
    firstName,
    lastName,
    phone,
    email: email || undefined,
    notes: notes || undefined,
    // A manual entry is not proof that the client accepted the public web
    // privacy policy. `createAppointment` deliberately keeps consentAt
    // untouched for this authenticated source.
    consent: false,
    source: 'admin',
  });

  if (!result.ok) {
    return result.reason === 'conflict'
      ? 'Ese horario ya está ocupado. Elegí otro.'
      : 'No se pudo crear el turno. Revisá los datos.';
  }

  await logAudit(user.id, 'appointment.created_manual', 'Appointment', result.id, {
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

  const isoDate = String(formData.get('date') ?? '');
  const time = String(formData.get('time') ?? '');
  const professionalIdRaw = String(formData.get('professionalId') ?? '');
  if (!isoDate || !time) return 'Elegí fecha y hora.';

  const result = await rescheduleAppointmentAtomic({
    appointmentId,
    professionalId: professionalIdRaw || null,
    isoDate,
    time,
  });

  if (!result.ok) {
    if (result.reason === 'not_found') return 'No encontramos ese turno.';
    if (result.reason === 'not_active') {
      return 'Este turno ya no está activo (fue cancelado o completado) y no se puede reprogramar.';
    }
    return result.reason === 'conflict'
      ? 'Ese horario ya está ocupado. Elegí otro.'
      : 'No se pudo reprogramar el turno.';
  }

  await logAudit(user.id, 'appointment.rescheduled', 'Appointment', appointmentId, {
    newPublicCode: result.publicCode,
    newDate: isoDate,
    newTime: time,
  });
  refresh();
  redirect(`/admin/calendario?view=day&date=${isoDate}`);
}
