/**
 * @vitest-environment node
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import { buildMonthGrid, toIsoDate, parseCalendarDate } from './calendar-range';

/**
 * Toda la cuadrícula del mes, verificada con el proceso en UTC — que es
 * como corre en Vercel, no como corre la máquina de acá.
 *
 * El bug que cierra esto: las celdas se construían con `new Date(year,
 * month, dia)` (medianoche del SERVIDOR) y se etiquetaban con la zona del
 * NEGOCIO. En Argentina las dos coinciden y el calendario se veía bien; en
 * UTC medianoche es las 21:00 del día anterior en Buenos Aires, así que
 * cada celda agrupaba los turnos del día previo y para el último día del
 * mes no quedaba ninguna celda: esos turnos desaparecían de la vista.
 *
 * Node lee `process.env.TZ` en cada operación de fecha, así que alcanza
 * con moverlo alrededor del bloque.
 */
const originalTz = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'UTC';
});

afterAll(() => {
  process.env.TZ = originalTz;
});

describe('buildMonthGrid con el proceso en UTC', () => {
  it('etiqueta cada celda con su propio día, no con el anterior', () => {
    const cells = buildMonthGrid(parseCalendarDate('2026-08-15'));
    const days = cells.filter((cell) => cell !== null);

    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ day: 1, iso: '2026-08-01' });
    expect(days[30]).toEqual({ day: 31, iso: '2026-08-31' });
    for (const cell of days) {
      expect(cell.iso).toBe(`2026-08-${String(cell.day).padStart(2, '0')}`);
    }
  });

  it('no deja fuera al último día del mes', () => {
    const isos = new Set(
      buildMonthGrid(parseCalendarDate('2026-08-15'))
        .filter((cell) => cell !== null)
        .map((cell) => cell.iso),
    );

    expect(isos.has('2026-08-31')).toBe(true);
    // Y tampoco se cuela el último día del mes anterior, que es dónde caían
    // los turnos del 1 cuando el corrimiento estaba activo.
    expect(isos.has('2026-07-31')).toBe(false);
  });

  it('agrupa un turno del último día en la celda del último día', () => {
    // 31/08/2026 a las 10:00 de Buenos Aires = 13:00 UTC.
    const appointmentStart = new Date('2026-08-31T13:00:00Z');
    const key = toIsoDate(appointmentStart);
    const cells = buildMonthGrid(parseCalendarDate('2026-08-15'));

    const match = cells.filter((cell) => cell !== null).filter((cell) => cell.iso === key);
    expect(match).toHaveLength(1);
    expect(match[0].day).toBe(31);
  });

  it('arranca en lunes y cierra en semanas enteras', () => {
    for (const iso of ['2026-01-15', '2026-02-15', '2026-08-15', '2026-11-15', '2028-02-15']) {
      const cells = buildMonthGrid(parseCalendarDate(iso));
      expect(cells.length % 7).toBe(0);

      const firstDayIndex = cells.findIndex((cell) => cell !== null);
      // Lunes-primero: el índice del día 1 dentro de su semana es su weekday.
      const weekdayMondayFirst =
        (new Date(`${iso.slice(0, 8)}01T12:00:00Z`).getUTCDay() + 6) % 7;
      expect(firstDayIndex).toBe(weekdayMondayFirst);

      // Ningún hueco en el medio: los nulos están sólo en las dos puntas.
      const lastDayIndex = cells.length - 1 - [...cells].reverse().findIndex((c) => c !== null);
      expect(cells.slice(firstDayIndex, lastDayIndex + 1).every((c) => c !== null)).toBe(true);
    }
  });

  it('cuenta bien febrero bisiesto', () => {
    const days = buildMonthGrid(parseCalendarDate('2028-02-10')).filter((cell) => cell !== null);
    expect(days).toHaveLength(29);
    expect(days[28]).toEqual({ day: 29, iso: '2028-02-29' });
  });
});
