import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function getAllBusinessHours() {
  await requireAdmin();
  return db.businessHours.findMany({ orderBy: { weekday: 'asc' } });
}

export async function getProfessionalAvailabilityFor(professionalId: string) {
  await requireAdmin();
  return db.professionalAvailability.findMany({
    where: { professionalId },
    orderBy: { weekday: 'asc' },
  });
}

/**
 * Días de la semana en los que alguna profesional activa trabaja según su
 * horario habitual.
 *
 * Lo usa el aviso de "apertura sin nadie" del panel de excepciones, con el
 * mismo criterio que `getExceptionalOpenDates` en el lado público: si las dos
 * pantallas no coinciden, una le dice a la dueña que falta cargar horario
 * para un día que sí lo tiene.
 */
export async function getStaffedWeekdays(): Promise<number[]> {
  await requireAdmin();
  const rows = await db.professionalAvailability.findMany({
    where: { professional: { is: { active: true } } },
    select: { weekday: true },
    distinct: ['weekday'],
  });
  return rows.map((row) => row.weekday);
}

export async function getAvailabilityExceptions() {
  await requireAdmin();
  return db.availabilityException.findMany({
    include: { professional: true },
    orderBy: { date: 'asc' },
  });
}
