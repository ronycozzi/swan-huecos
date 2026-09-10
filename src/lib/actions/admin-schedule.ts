'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { WEEKDAY_LABELS } from '@/lib/weekday-labels';
import { isValidTime } from '@/lib/validation/contact';
import { timeToMinutes } from '@/lib/availability/time';
import { isValidIsoDate } from '@/lib/calendar-range';
import { isValidEntityId } from '@/lib/validation/entity-id';
import {
  availabilityFingerprint,
  businessHoursFingerprint,
  StaleScheduleError,
  STALE_SCHEDULE_MESSAGE,
} from '@/lib/schedule-fingerprint';
import { retryOnSerializationFailure } from '@/lib/db-errors';
import { closedDayWarning, outsideHoursWarning } from '@/lib/schedule-impact';
import { revalidatePublicLanding } from '@/lib/revalidate-public';
import {
  countAppointmentsOnDate,
  countAppointmentsOutsideHours,
} from '@/lib/queries/schedule-impact';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const MAX_EXCEPTION_REASON_LENGTH = 500;

function refresh() {
  revalidatePath('/admin/horarios');
  revalidatePublicLanding();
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
    // `<input type="time">` always zero-pads, but this is a Server Action —
    // directly callable with a crafted POST — so a non-padded value like
    // "2:00" must be rejected before it reaches the string comparison
    // below: raw string comparison of non-zero-padded times disagrees with
    // actual chronological order (e.g. "22:00" &lt; "2:00" as strings),
    // which could wrongly reject a valid range or, worse, wrongly accept an
    // overnight-crossing one the engine has no representation for — it
    // would then silently produce zero bookable slots for that day.
    if (!isValidTime(opensAt) || !isValidTime(closesAt)) {
      return `El horario de ${WEEKDAY_LABELS[weekday]} tiene un formato inválido.`;
    }
    if (timeToMinutes(opensAt) >= timeToMinutes(closesAt)) {
      return `El horario de ${WEEKDAY_LABELS[weekday]} es inválido: el cierre debe ser después de la apertura.`;
    }
    toUpsert.push({ weekday, opensAt, closesAt });
  }

  // La huella de lo que la página mostraba al renderizarse. Sin campo no se
  // puede verificar nada, y una pestaña sin campo es justamente una abierta
  // desde antes de este cambio: la más vieja de todas.
  const baseline = String(formData.get('baseline') ?? '');
  if (!baseline) return STALE_SCHEDULE_MESSAGE;

  // Chequeo barato de obsolescencia ANTES del aviso de turnos afectados.
  // El definitivo sigue estando adentro de la transacción; éste sólo ordena
  // los mensajes: pedirle a la dueña que confirme que va a dejar tres turnos
  // afuera, y recién después decirle que además su formulario estaba viejo,
  // es la peor secuencia posible.
  if (businessHoursFingerprint(await db.businessHours.findMany({ orderBy: { weekday: 'asc' } })) !==
    baseline
  ) {
    return STALE_SCHEDULE_MESSAGE;
  }

  if (formData.get('confirmAffected') !== 'on') {
    const affected = await countAppointmentsOutsideHours(toUpsert);
    if (affected > 0) return outsideHoursWarning(affected);
  }

  try {
    await retryOnSerializationFailure(() =>
      db.$transaction(
        async (tx) => {
          const current = await tx.businessHours.findMany({ orderBy: { weekday: 'asc' } });
          // Adentro de la transacción, no antes: leer y después escribir en
          // dos viajes deja la ventana justo en el medio.
          if (businessHoursFingerprint(current) !== baseline) throw new StaleScheduleError();

          if (toDelete.length) {
            await tx.businessHours.deleteMany({ where: { weekday: { in: toDelete } } });
          }
          for (const row of toUpsert) {
            await tx.businessHours.upsert({
              where: { weekday: row.weekday },
              update: { opensAt: row.opensAt, closesAt: row.closesAt },
              create: row,
            });
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  } catch (error) {
    if (error instanceof StaleScheduleError) return error.message;
    throw error;
  }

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

  // El id llega como argumento de Server Action, o sea desde el cliente y sin
  // pasar por TypeScript en runtime. Sin este chequeo, un POST fabricado con
  // `{"not":""}` en lugar de un string se cuela como FILTRO de Prisma: medido
  // contra la base de desarrollo, pasaba el chequeo de existencia (contaba 4
  // profesionales) y convertía el `deleteMany` acotado en un borrado de las
  // 18 filas de disponibilidad de TODO el salón, que después commitea porque
  // el `createMany` con lista vacía no falla.
  if (!isValidEntityId(professionalId)) {
    return 'La profesional no es válida. Recargá la página e intentá de nuevo.';
  }

  const professionalExists = await db.professional.count({ where: { id: professionalId } });
  if (professionalExists === 0) {
    return 'La profesional ya no existe. Recargá la página e intentá de nuevo.';
  }

  const rows: { professionalId: string; weekday: number; startsAt: string; endsAt: string }[] = [];

  for (const weekday of WEEKDAYS) {
    const isOpen = formData.get(`open-${weekday}`) === 'on';
    if (!isOpen) continue;
    const startsAt = String(formData.get(`startsAt-${weekday}`) ?? '');
    const endsAt = String(formData.get(`endsAt-${weekday}`) ?? '');
    if (!startsAt || !endsAt) {
      return `Falta el horario de ${WEEKDAY_LABELS[weekday]}.`;
    }
    if (!isValidTime(startsAt) || !isValidTime(endsAt)) {
      return `El horario de ${WEEKDAY_LABELS[weekday]} tiene un formato inválido.`;
    }
    if (timeToMinutes(startsAt) >= timeToMinutes(endsAt)) {
      return `El horario de ${WEEKDAY_LABELS[weekday]} es inválido: el fin debe ser después del inicio.`;
    }
    rows.push({ professionalId, weekday, startsAt, endsAt });
  }

  const baseline = String(formData.get('baseline') ?? '');
  if (!baseline) return STALE_SCHEDULE_MESSAGE;

  try {
    await retryOnSerializationFailure(() =>
      db.$transaction(
        async (tx) => {
          const current = await tx.professionalAvailability.findMany({
            where: { professionalId },
            orderBy: { weekday: 'asc' },
          });
          if (availabilityFingerprint(current) !== baseline) throw new StaleScheduleError();

          await tx.professionalAvailability.deleteMany({ where: { professionalId } });
          await tx.professionalAvailability.createMany({ data: rows });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  } catch (error) {
    if (error instanceof StaleScheduleError) return error.message;
    throw error;
  }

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
  if (dateRaw && !isValidIsoDate(dateRaw)) return 'La fecha no es válida.';
  if (!dateRaw) return 'Elegí una fecha.';

  const professionalId = String(formData.get('professionalId') ?? '') || null;
  const isClosed = formData.get('isClosed') === 'on';
  const startsAt = isClosed ? null : String(formData.get('startsAt') ?? '') || null;
  const endsAt = isClosed ? null : String(formData.get('endsAt') ?? '') || null;
  const reason = String(formData.get('reason') ?? '').trim() || null;

  if (reason && reason.length > MAX_EXCEPTION_REASON_LENGTH) {
    return `El motivo no puede superar los ${MAX_EXCEPTION_REASON_LENGTH} caracteres.`;
  }

  if (!isClosed && (!startsAt || !endsAt)) {
    return 'Si no es un día cerrado, indicá el horario especial (inicio y fin).';
  }
  if (!isClosed && startsAt && endsAt) {
    if (!isValidTime(startsAt) || !isValidTime(endsAt)) {
      return 'El horario especial tiene un formato inválido.';
    }
    if (timeToMinutes(startsAt) >= timeToMinutes(endsAt)) {
      return 'El horario especial es inválido: el fin debe ser después del inicio.';
    }
  }

  // Contar antes de escribir, y sólo para el caso que hace daño: cerrar.
  // Un horario especial más corto también puede dejar turnos afuera, pero el
  // caso concreto —y el que llegó a pasar— es el feriado.
  if (isClosed && formData.get('confirmAffected') !== 'on') {
    const affected = await countAppointmentsOnDate(dateRaw, professionalId);
    if (affected > 0) return closedDayWarning(affected, dateRaw);
  }

  // Explicit UTC (not local midnight): `date` is a @db.Date column — a
  // pure calendar date. Parsing as local time and letting the driver
  // derive the UTC day would shift the stored date on any server whose
  // local offset crosses midnight relative to UTC.
  const date = new Date(`${dateRaw}T00:00:00Z`);

  const duplicateMessage = professionalId
    ? 'Ya existe una excepción para esta profesional en esta fecha. Editala o borrala antes de agregar otra.'
    : 'Ya existe una excepción para todo el negocio en esta fecha. Editala o borrala antes de agregar otra.';

  // Friendly fast path — the real guarantee is the pair of partial unique
  // indexes (see the migration): this findFirst alone had a check-then-insert
  // race where two concurrent submissions could both pass and insert
  // contradictory rows for the same date/scope.
  const duplicate = await db.availabilityException.findFirst({
    where: { professionalId, date },
  });
  if (duplicate) return duplicateMessage;

  let created;
  try {
    created = await db.availabilityException.create({
      data: {
        date,
        professionalId,
        isClosed,
        startsAt,
        endsAt,
        reason,
      },
    });
  } catch (error) {
    // The concurrent submission that lost the race lands here via the
    // partial unique index instead of silently inserting a duplicate.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return duplicateMessage;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'La profesional seleccionada ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }

  await logAudit(user.id, 'availability_exception.created', 'AvailabilityException', created.id, {
    date: dateRaw,
  });
  refresh();
  return undefined;
}

export async function deleteException(id: string) {
  const user = await requireAdmin();
  if (!isValidEntityId(id)) return;
  // deleteMany, not delete: `delete` throws P2025 when the row is already
  // gone, so a double-click or a second admin tab turned an otherwise
  // harmless no-op into the admin error page. Deleting something that's
  // already deleted is the outcome the user wanted either way.
  const { count } = await db.availabilityException.deleteMany({ where: { id } });
  if (count === 0) {
    // Still refresh: count === 0 means another session already deleted it,
    // so THIS caller is the one holding a stale list. Returning early
    // skipped revalidation, and the client treats "didn't throw" as
    // success — the admin got a green "Excepción eliminada." next to the
    // row that was still on screen, repeatably.
    refresh();
    return;
  }
  await logAudit(user.id, 'availability_exception.deleted', 'AvailabilityException', id);
  refresh();
}
