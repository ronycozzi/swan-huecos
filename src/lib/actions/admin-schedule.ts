'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { WEEKDAY_LABELS } from '@/lib/weekday-labels';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

function refresh() {
  revalidatePath('/admin/horarios');
  revalidatePath('/');
}

export async function updateBusinessHours(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const toDelete: number[] = [];
  const toUpsert: { weekday: number; opensAt: string; closesAt: string }[] = [];

  for (const weekday of WEEKDAYS) {
    const isOpen = formData.get(`open-${weekday}`) === 'on';
    if (!isOpen) {
      toDelete.push(weekday);
      continue;
    }
    const opensAt = String(formData.get(`opensAt-${weekday}`) ?? '');
    const closesAt = String(formData.get(`closesAt-${weekday}`) ?? '');
    if (!opensAt || !closesAt) {
      return `Falta el horario de ${WEEKDAY_LABELS[weekday]}.`;
    }
    if (opensAt >= closesAt) {
      return `El horario de ${WEEKDAY_LABELS[weekday]} es inválido: el cierre debe ser después de la apertura.`;
    }
    toUpsert.push({ weekday, opensAt, closesAt });
  }

  await db.$transaction([
    ...(toDelete.length
      ? [db.businessHours.deleteMany({ where: { weekday: { in: toDelete } } })]
      : []),
    ...toUpsert.map((row) =>
      db.businessHours.upsert({
        where: { weekday: row.weekday },
        update: { opensAt: row.opensAt, closesAt: row.closesAt },
        create: row,
      }),
    ),
  ]);

  await logAudit(user.id, 'business_hours.updated', 'BusinessHours');
  refresh();
  return undefined;
}

export async function updateProfessionalAvailability(
  professionalId: string,
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const rows: { professionalId: string; weekday: number; startsAt: string; endsAt: string }[] = [];

  for (const weekday of WEEKDAYS) {
    const isOpen = formData.get(`open-${weekday}`) === 'on';
    if (!isOpen) continue;
    const startsAt = String(formData.get(`startsAt-${weekday}`) ?? '');
    const endsAt = String(formData.get(`endsAt-${weekday}`) ?? '');
    if (!startsAt || !endsAt) {
      return `Falta el horario de ${WEEKDAY_LABELS[weekday]}.`;
    }
    if (startsAt >= endsAt) {
      return `El horario de ${WEEKDAY_LABELS[weekday]} es inválido: el fin debe ser después del inicio.`;
    }
    rows.push({ professionalId, weekday, startsAt, endsAt });
  }

  await db.$transaction([
    db.professionalAvailability.deleteMany({ where: { professionalId } }),
    db.professionalAvailability.createMany({ data: rows }),
  ]);

  await logAudit(user.id, 'professional_availability.updated', 'Professional', professionalId);
  refresh();
  return undefined;
}

export async function createException(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const dateRaw = String(formData.get('date') ?? '');
  if (!dateRaw) return 'Elegí una fecha.';

  const professionalId = String(formData.get('professionalId') ?? '') || null;
  const isClosed = formData.get('isClosed') === 'on';
  const startsAt = isClosed ? null : String(formData.get('startsAt') ?? '') || null;
  const endsAt = isClosed ? null : String(formData.get('endsAt') ?? '') || null;
  const reason = String(formData.get('reason') ?? '').trim() || null;

  if (!isClosed && (!startsAt || !endsAt)) {
    return 'Si no es un día cerrado, indicá el horario especial (inicio y fin).';
  }
  if (!isClosed && startsAt && endsAt && startsAt >= endsAt) {
    return 'El horario especial es inválido: el fin debe ser después del inicio.';
  }

  const created = await db.availabilityException.create({
    // Explicit UTC (not local midnight): `date` is a @db.Date column — a
    // pure calendar date. Parsing as local time and letting the driver
    // derive the UTC day would shift the stored date on any server whose
    // local offset crosses midnight relative to UTC.
    data: {
      date: new Date(`${dateRaw}T00:00:00Z`),
      professionalId,
      isClosed,
      startsAt,
      endsAt,
      reason,
    },
  });

  await logAudit(user.id, 'availability_exception.created', 'AvailabilityException', created.id, {
    date: dateRaw,
  });
  refresh();
  return undefined;
}

export async function deleteException(id: string) {
  const user = await requireAdmin();
  await db.availabilityException.delete({ where: { id } });
  await logAudit(user.id, 'availability_exception.deleted', 'AvailabilityException', id);
  refresh();
}
