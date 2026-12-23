import type { WaitlistWindow } from '@/lib/gaps/schema';

/** La mañana termina a las 13:00: un turno de las 13 ya es de tarde. */
export const AFTERNOON_STARTS_AT = 13 * 60;

type Place = { start: number; end: number; serviceIds: ReadonlySet<string> };
type Wish = { serviceId: string; durationMinutes: number; window: WaitlistWindow };

/**
 * Si alguien que espera puede ocupar ese lugar.
 *
 * No hace falta que quiera el MISMO servicio que se canceló: alcanza con que
 * esa profesional lo haga y con que entre en el tiempo que quedó libre. Un
 * hueco de dos horas de pestañas también sirve para hora y media de uñas.
 */
export function fitsGap(place: Place, wish: Wish): boolean {
  if (!place.serviceIds.has(wish.serviceId)) return false;
  if (wish.durationMinutes > place.end - place.start) return false;
  if (wish.window === 'morning') return place.start < AFTERNOON_STARTS_AT;
  if (wish.window === 'afternoon') return place.start >= AFTERNOON_STARTS_AT;
  return true;
}
