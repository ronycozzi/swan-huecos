/**
 * Cuántos minutos le suman los adicionales a un turno.
 *
 * La regla es una sola — sumar `durationMinutes` — pero venía escrita tres
 * veces, sobre tres formas distintas del mismo dato: los adicionales del
 * catálogo filtrados por lo que tildó la clienta (presupuesto), los ya
 * resueltos dentro de la transacción de reserva, y el snapshot congelado en
 * `AppointmentAddOn` al reprogramar. Que se desincronicen no da un error:
 * da un turno agendado más corto de lo que dura, la profesional figurando
 * libre mientras sigue atendiendo, y el horario siguiente ya vendido.
 *
 * Vive acá y no en `hold.ts` porque los dos archivos que la necesitan son
 * `'use server'`, y un archivo `'use server'` sólo puede exportar funciones
 * async: exportarla desde ahí compila con `tsc` y recién revienta en
 * `next build`.
 */

/**
 * Techo de minutos que los adicionales pueden agregar. Igual al máximo que
 * admite un adicional en el panel (`admin-add-ons.ts`): una jornada entera,
 * muy por encima de cualquier caso real.
 */
export const MAX_ADD_ON_MINUTES = 480;

/** Suma la duración de una lista ya filtrada. Tolera huecos: un id que no resolvió suma 0. */
export function sumAddOnMinutes(
  addOns: readonly ({ durationMinutes: number } | null | undefined)[],
): number {
  return addOns.reduce((total, addOn) => total + (addOn?.durationMinutes ?? 0), 0);
}

/** Suma sólo los adicionales cuyo id está entre los elegidos. */
export function selectedAddOnMinutes(
  addOns: readonly { id: string; durationMinutes: number }[],
  selectedIds: readonly string[],
): number {
  return sumAddOnMinutes(addOns.filter((addOn) => selectedIds.includes(addOn.id)));
}

/**
 * Acota un valor que llegó del navegador. Sólo puede ALARGAR el turno: un
 * número raro no tiene que poder vaciar la grilla ni, peor, acortar la
 * ventana que se reserva.
 */
export function clampExtraMinutes(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Math.round(value), MAX_ADD_ON_MINUTES);
}
