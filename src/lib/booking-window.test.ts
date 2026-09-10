import { describe, expect, it } from 'vitest';

import { isWithinPublicBookingWindow } from './booking-window';

describe('isWithinPublicBookingWindow', () => {
  const now = new Date('2026-08-11T15:00:00-03:00');

  it('matches the three calendar months exposed by the public calendar', () => {
    expect(isWithinPublicBookingWindow('2026-08-11', now)).toBe(true);
    expect(isWithinPublicBookingWindow('2026-10-31', now)).toBe(true);
    expect(isWithinPublicBookingWindow('2026-11-01', now)).toBe(false);
  });

  it('rejects days before today even when they are in the current month', () => {
    expect(isWithinPublicBookingWindow('2026-08-10', now)).toBe(false);
  });
});
