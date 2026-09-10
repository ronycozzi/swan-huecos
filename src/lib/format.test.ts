import { describe, expect, it } from 'vitest';

import { formatDuration, formatPrice } from './format';

describe('localized display formatting', () => {
  it('keeps Argentine price formatting in Spanish and makes the currency unambiguous in English', () => {
    expect(formatPrice(45_000, 'es')).toMatch(/45\.000/);
    expect(formatPrice(45_000, 'en')).toMatch(/ARS\s*45,000/);
  });

  it('uses compact duration labels in the selected language', () => {
    expect(formatDuration(80, 'es')).toBe('1 h 20 min');
    expect(formatDuration(80, 'en')).toBe('1 hr 20 min');
  });
});
