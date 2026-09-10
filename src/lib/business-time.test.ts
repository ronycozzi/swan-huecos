import { describe, expect, it } from 'vitest';

import {
  businessDateAtMinutes,
  businessDateFromIsoDate,
  businessEndOfDay,
  businessIsoDate,
  businessMinutes,
  businessStartOfDay,
  businessWeekday,
} from './business-time';

describe('Buenos Aires business time', () => {
  it('maps a calendar day and wall-clock time to the correct UTC instants', () => {
    const day = businessDateFromIsoDate('2026-08-12');
    expect(day.toISOString()).toBe('2026-08-12T03:00:00.000Z');
    expect(businessDateAtMinutes(day, 9 * 60).toISOString()).toBe('2026-08-12T12:00:00.000Z');
  });

  it('round-trips dates and reads weekday/minutes independently of server timezone', () => {
    const instant = new Date('2026-08-12T15:30:00.000Z');
    expect(businessIsoDate(instant)).toBe('2026-08-12');
    expect(businessWeekday(instant)).toBe(3);
    expect(businessMinutes(instant)).toBe(12 * 60 + 30);
  });

  it('builds the exact UTC range for one business day', () => {
    const instant = new Date('2026-08-12T15:30:00.000Z');
    expect(businessStartOfDay(instant).toISOString()).toBe('2026-08-12T03:00:00.000Z');
    expect(businessEndOfDay(instant).toISOString()).toBe('2026-08-13T02:59:59.999Z');
  });
});
