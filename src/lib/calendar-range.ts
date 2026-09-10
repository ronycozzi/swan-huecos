import { startOfDay, endOfDay } from '@/lib/availability/time';
import {
  businessAddDays,
  businessDateFromIsoDate,
  businessDateFromParts,
  businessDateParts,
  businessIsoDate,
  businessWeekday,
} from '@/lib/business-time';

export type CalendarView = 'month' | 'week' | 'day';

/** Repeated query params are arrays in App Router; mirror URLSearchParams.set by using the last. */
export function lastSearchParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[value.length - 1] : value;
}

export function parseCalendarView(raw: string | undefined): CalendarView {
  return raw === 'week' || raw === 'day' ? raw : 'month';
}

export function isValidIsoDate(raw: string | undefined): raw is string {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const [year, month, day] = raw.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function parseCalendarDate(raw: string | undefined): Date {
  if (isValidIsoDate(raw)) {
    const parsed = businessDateFromIsoDate(raw);
    // The NaN check alone only rejects unparseable strings — JS silently
    // NORMALIZES an overflowing but well-formed date, so "2026-02-30"
    // becomes March 2 and the calendar rendered a different month than the
    // URL (and any bookmark) claimed. Round-tripping through toIsoDate
    // catches exactly that: a normalized date no longer matches its input.
    if (toIsoDate(parsed) === raw) return parsed;
  }
  return startOfDay(new Date());
}

export function toIsoDate(date: Date): string {
  return businessIsoDate(date);
}

/** Monday-start week containing `date`. */
function startOfWeek(date: Date): Date {
  const day = businessWeekday(date);
  const diff = day === 0 ? -6 : 1 - day;
  // businessAddDays y no `monday.setDate(date.getDate() + diff)`: setDate
  // corre el instante en la zona del PROCESO, que en Vercel es UTC y no la
  // del negocio. Coincidían por casualidad porque la medianoche porteña
  // cae a las 03:00 UTC del mismo día civil; en cualquier despliegue al
  // oeste de UTC la semana arrancaba un día antes.
  return startOfDay(businessAddDays(date, diff));
}

export function addDays(date: Date, days: number): Date {
  return businessAddDays(date, days);
}

export function getRangeForView(view: CalendarView, date: Date): { start: Date; end: Date } {
  if (view === 'day') {
    return { start: startOfDay(date), end: endOfDay(date) };
  }
  if (view === 'week') {
    const start = startOfWeek(date);
    return { start, end: endOfDay(addDays(start, 6)) };
  }
  const { year, month } = businessDateParts(date);
  const start = businessDateFromParts(year, month, 1);
  const nextMonth = businessDateFromParts(year, month + 1, 1);
  const end = endOfDay(addDays(nextMonth, -1));
  return { start, end };
}

/** Step size for prev/next navigation, in days (month uses calendar-month stepping instead). */
export function shiftDate(view: CalendarView, date: Date, direction: 1 | -1): Date {
  if (view === 'day') return addDays(date, direction);
  if (view === 'week') return addDays(date, direction * 7);
  const { year, month } = businessDateParts(date);
  return businessDateFromParts(year, month + direction, 1);
}

export type MonthCell = { iso: string; day: number } | null;

/**
 * Cuadrícula del mes que arranca en lunes, resuelta ENTERA en la zona del
 * negocio.
 *
 * La vista del mes armaba sus celdas con `new Date(year, month, dia)`, que
 * es medianoche en la zona del SERVIDOR, y después las etiquetaba con
 * `toIsoDate` (zona del negocio). En una máquina argentina las dos
 * coinciden y todo se ve bien; en Vercel el proceso corre en UTC, así que
 * medianoche UTC es las 21:00 del día anterior en Buenos Aires y cada
 * celda quedaba agrupando los turnos del día previo. Medido con TZ=UTC:
 * la celda "1" juntaba los turnos del 31 de julio, y para el 31 de agosto
 * directamente no existía celda — los turnos del último día del mes
 * desaparecían del calendario.
 *
 * Devolver ya el ISO calculado, en vez de un Date que cada consumidor
 * vuelve a interpretar, es lo que cierra el agujero: no queda ningún
 * getter local en el camino.
 */
export function buildMonthGrid(date: Date): MonthCell[] {
  const { year, month } = businessDateParts(date);
  const leading = (businessWeekday(businessDateFromParts(year, month, 1)) + 6) % 7;
  // Día 0 del mes siguiente = último día de este. Aritmética civil pura en
  // UTC: no depende de la zona del proceso.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: MonthCell[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      day: i + 1,
      iso: businessIsoDate(businessDateFromParts(year, month, i + 1)),
    })),
  ];

  // Blancos al final para que la grilla siempre cierre en semanas enteras.
  // Sin esto, 20 de 24 meses terminaban con una fila de 1 a 6 celdas con
  // borde y espacio abierto a la derecha.
  const trailing = (7 - (cells.length % 7)) % 7;
  return [...cells, ...Array.from({ length: trailing }, () => null)];
}
