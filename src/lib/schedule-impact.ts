/**
 * Mensajes de "esto deja turnos ya reservados afuera".
 *
 * Cerrar un día o achicar el horario NO toca los turnos existentes: cada uno
 * tiene su propio `startsAt` y sobrevive intacto. El motor deja de ofrecer
 * horarios NUEVOS, y nada más. Así que la dueña cargaba "lunes feriado" desde
 * el celular, veía el cartel verde de "Cambios guardados", y el lunes a las
 * diez golpeaban la puerta tres clientas con turno confirmado que nadie había
 * cancelado ni avisado.
 *
 * Este archivo es DELIBERADAMENTE puro: lo importa un componente `'use
 * client'` (para reconocer el mensaje y ofrecer "guardar igual"), y cuando
 * las funciones que cuentan turnos vivían acá, ese import arrastraba Prisma
 * al bundle del navegador y el build fallaba con "Can't resolve 'dns'". Las
 * consultas viven en `lib/queries/schedule-impact.ts`.
 */

/** Marcador que las acciones anteponen al mensaje para que el formulario ofrezca "guardar igual". */
export const NEEDS_CONFIRMATION_PREFIX = 'CONFIRMAR: ';

function plural(count: number): string {
  return count === 1 ? '1 turno' : `${count} turnos`;
}

export function closedDayWarning(count: number, isoDate: string): string {
  return `${NEEDS_CONFIRMATION_PREFIX}Ese día ya tiene ${plural(count)} reservado. Cerrarlo no los cancela: van a seguir agendados y las clientas los van a dar por válidos. Mirá el ${isoDate} en el Calendario y avisales antes, o guardá igual si ya lo resolviste.`;
}

export function outsideHoursWarning(count: number): string {
  return `${NEEDS_CONFIRMATION_PREFIX}Hay ${plural(count)} ya reservado que queda fuera del horario nuevo. No se cancelan solos: van a seguir agendados en un horario en el que la web dice que están cerrados. Revisalos en el Calendario, o guardá igual si ya lo resolviste.`;
}
