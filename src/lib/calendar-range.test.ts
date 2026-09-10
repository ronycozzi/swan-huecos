import { describe, it, expect } from 'vitest';
import {
  parseCalendarView,
  parseCalendarDate,
  toIsoDate,
  addDays,
  shiftDate,
  getRangeForView,
  isValidIsoDate,
  lastSearchParam,
} from './calendar-range';
import { businessMinutes, businessWeekday } from '@/lib/business-time';

/**
 * Pure date math behind the admin calendar. An off-by-one in any of these
 * silently puts appointments in the wrong column or drops them from the
 * grid entirely — and none of it was covered before.
 */
describe('parseCalendarView', () => {
  it('accepts the three real views and falls back to month', () => {
    expect(parseCalendarView('week')).toBe('week');
    expect(parseCalendarView('day')).toBe('day');
    expect(parseCalendarView('month')).toBe('month');
    expect(parseCalendarView(undefined)).toBe('month');
    expect(parseCalendarView('nope')).toBe('month');
  });
});

describe('lastSearchParam', () => {
  it('uses the last repeated value and preserves ordinary values', () => {
    expect(lastSearchParam(['old', 'new'])).toBe('new');
    expect(lastSearchParam('one')).toBe('one');
    expect(lastSearchParam([])).toBeUndefined();
  });
});

describe('isValidIsoDate', () => {
  it.each(['2026-08-09', '2024-02-29', '2000-01-01'])('accepts %s', (value) => {
    expect(isValidIsoDate(value)).toBe(true);
  });

  it.each(['2026-02-30', '2025-02-29', '2026-13-01', '2026-8-9', 'abc', '', undefined])(
    'rejects %s',
    (value) => {
      expect(isValidIsoDate(value)).toBe(false);
    },
  );
});

describe('parseCalendarDate', () => {
  it('parses a well-formed date as local midnight', () => {
    const d = parseCalendarDate('2026-08-09');
    expect(toIsoDate(d)).toBe('2026-08-09');
    expect(businessMinutes(d)).toBe(0);
  });

  it('rejects an overflowing date instead of silently shifting the month', () => {
    // Regression: `new Date('2026-02-30T00:00:00')` is NOT NaN — JS
    // normalizes it to March 2, so the calendar rendered a different month
    // than the URL claimed. Must fall back to today.
    const todayIso = toIsoDate(new Date());
    expect(toIsoDate(parseCalendarDate('2026-02-30'))).toBe(todayIso);
    expect(toIsoDate(parseCalendarDate('2026-13-01'))).toBe(todayIso);
    expect(toIsoDate(parseCalendarDate('abc'))).toBe(todayIso);
    expect(toIsoDate(parseCalendarDate(undefined))).toBe(todayIso);
    // Non-padded input round-trips differently, so it's rejected too.
    expect(toIsoDate(parseCalendarDate('2026-8-9'))).toBe(todayIso);
  });
});

describe('week ranges start on Monday', () => {
  it.each([
    ['2026-08-09', '2026-08-03'], // Sunday -> previous Monday
    ['2026-08-03', '2026-08-03'], // Monday -> itself
    ['2026-08-08', '2026-08-03'], // Saturday
    ['2027-01-01', '2026-12-28'], // crosses the year boundary
  ])('week containing %s starts %s', (input, expected) => {
    expect(toIsoDate(getRangeForView('week', parseCalendarDate(input)).start)).toBe(expected);
  });

  it('always lands on a Monday, for every day of a month', () => {
    for (let i = 0; i < 30; i += 1) {
      const d = addDays(parseCalendarDate('2026-08-01'), i);
      expect(businessWeekday(getRangeForView('week', d).start)).toBe(1);
    }
  });
});

describe('shiftDate', () => {
  it('does not overflow when stepping months from a 31st', () => {
    // `new Date(y, m + 1, 1)` avoids the classic Jan 31 -> Mar 3 bug.
    expect(toIsoDate(shiftDate('month', parseCalendarDate('2026-01-31'), 1))).toBe('2026-02-01');
    expect(toIsoDate(shiftDate('month', parseCalendarDate('2026-01-31'), -1))).toBe('2025-12-01');
  });

  it('crosses year boundaries in both directions', () => {
    expect(toIsoDate(shiftDate('month', parseCalendarDate('2026-12-15'), 1))).toBe('2027-01-01');
    expect(toIsoDate(shiftDate('day', parseCalendarDate('2026-12-31'), 1))).toBe('2027-01-01');
    expect(toIsoDate(shiftDate('day', parseCalendarDate('2027-01-01'), -1))).toBe('2026-12-31');
    expect(toIsoDate(shiftDate('week', parseCalendarDate('2026-12-28'), 1))).toBe('2027-01-04');
  });
});

describe('getRangeForView', () => {
  it('covers exactly the days each view renders', () => {
    const sunday = parseCalendarDate('2026-08-09');

    const week = getRangeForView('week', sunday);
    expect(toIsoDate(week.start)).toBe('2026-08-03');
    expect(toIsoDate(week.end)).toBe('2026-08-09');

    const day = getRangeForView('day', sunday);
    expect(toIsoDate(day.start)).toBe('2026-08-09');
    expect(toIsoDate(day.end)).toBe('2026-08-09');

    const month = getRangeForView('month', sunday);
    expect(toIsoDate(month.start)).toBe('2026-08-01');
    expect(toIsoDate(month.end)).toBe('2026-08-31');
  });

  it('ends the range at the last instant of the day, not its start', () => {
    // An appointment at 20:00 on the final day must fall inside the window.
    const { end } = getRangeForView('day', parseCalendarDate('2026-08-09'));
    expect(businessMinutes(end)).toBe(23 * 60 + 59);
  });
});
