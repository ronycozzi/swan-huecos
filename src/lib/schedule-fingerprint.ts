/**
 * Huella del estado de una grilla horaria, para detectar sobreescrituras
 * ciegas entre pestañas.
 *
 * Las dos formas de /admin/horarios mandan la grilla ENTERA y el servidor
 * la aplica como reemplazo total (borrar todo y volver a crear). Eso hace
 * que gane siempre la última que guarda: si la dueña deja la pestaña
 * abierta el lunes, alguien cambia el horario el martes y el miércoles ella
 * toca "Guardar", el formulario reenvía los valores del lunes y el cambio
 * del martes desaparece — y la pantalla dice "Cambios guardados", que es
 * exactamente lo que pasó, sólo que guardó lo viejo.
 *
 * La huella viaja en un campo oculto con el estado que la página tenía al
 * renderizarse; la acción la recalcula dentro de la transacción y aborta si
 * no coincide. No es un control de seguridad (el admin podría falsificar el
 * campo): es una comprobación de "esto que estás viendo sigue siendo lo que
 * hay" contra ediciones ajenas.
 */

export type ScheduleSlotRow = { weekday: number; from: string; to: string };

/** Sentinela para "no hay ninguna fila": un string vacío se confunde con "no vino el campo". */
const EMPTY_SCHEDULE = 'vacio';

export const STALE_SCHEDULE_MESSAGE =
  'Los horarios cambiaron desde que abriste esta página (otra pestaña o alguien más los editó). Recargá para ver los actuales y volvé a aplicar tu cambio.';

/** Se lanza dentro de la transacción para que el reemplazo total no llegue a commitear. */
export class StaleScheduleError extends Error {
  constructor() {
    super(STALE_SCHEDULE_MESSAGE);
    this.name = 'StaleScheduleError';
  }
}

export function scheduleFingerprint(rows: ScheduleSlotRow[]): string {
  if (rows.length === 0) return EMPTY_SCHEDULE;
  // Ordenar por el string ya armado: los días son 0-6 de un dígito, así que
  // el orden lexicográfico coincide con el numérico y la huella no depende
  // del orden en que la base devolvió las filas.
  return rows
    .map((row) => `${row.weekday}:${row.from}-${row.to}`)
    .sort()
    .join('|');
}

export function businessHoursFingerprint(
  rows: { weekday: number; opensAt: string; closesAt: string }[],
): string {
  return scheduleFingerprint(
    rows.map((row) => ({ weekday: row.weekday, from: row.opensAt, to: row.closesAt })),
  );
}

export function availabilityFingerprint(
  rows: { weekday: number; startsAt: string; endsAt: string }[],
): string {
  return scheduleFingerprint(
    rows.map((row) => ({ weekday: row.weekday, from: row.startsAt, to: row.endsAt })),
  );
}
