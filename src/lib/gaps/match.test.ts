import { describe, expect, it } from 'vitest';

import { fitsGap } from '@/lib/gaps/match';

const place = { start: 14 * 60, end: 16 * 60, serviceIds: new Set(['unas', 'pestanas']) };
const wish = { serviceId: 'unas', durationMinutes: 90, window: 'any' as const };

describe('quién entra en un hueco', () => {
  it('sirve otro servicio de la misma profesional si es más corto', () => {
    expect(fitsGap(place, wish)).toBe(true);
  });

  it('no sirve lo que ella no hace', () => {
    expect(fitsGap(place, { ...wish, serviceId: 'pilates' })).toBe(false);
  });

  it('entra justo, pero no un minuto más', () => {
    expect(fitsGap(place, { ...wish, durationMinutes: 120 })).toBe(true);
    expect(fitsGap(place, { ...wish, durationMinutes: 121 })).toBe(false);
  });

  it('las 13:00 ya son tarde', () => {
    const atOne = { ...place, start: 13 * 60 };
    const beforeOne = { ...place, start: 13 * 60 - 1 };
    expect(fitsGap(atOne, { ...wish, window: 'afternoon' })).toBe(true);
    expect(fitsGap(atOne, { ...wish, window: 'morning' })).toBe(false);
    expect(fitsGap(beforeOne, { ...wish, window: 'morning' })).toBe(true);
  });
});
