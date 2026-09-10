import { describe, it, expect } from 'vitest';
import {
  timeToMinutes,
  minutesToTime,
  startOfDay,
  endOfDay,
  dateAtMinutes,
  minutesBetween,
  rangesOverlap,
  isPastDay,
} from './time';
import { businessDateFromIsoDate, businessIsoDate, businessMinutes } from '@/lib/business-time';

describe('timeToMinutes / minutesToTime', () => {
  it('round-trips HH:mm through minutes', () => {
    expect(timeToMinutes('00:00')).toBe(0);
    expect(timeToMinutes('09:30')).toBe(570);
    expect(timeToMinutes('23:59')).toBe(1439);
    expect(minutesToTime(0)).toBe('00:00');
    expect(minutesToTime(570)).toBe('09:30');
    expect(minutesToTime(1439)).toBe('23:59');
  });
});

describe('startOfDay / endOfDay', () => {
  it('zeroes out and maxes out the time-of-day components', () => {
    const date = new Date(2026, 5, 15, 14, 32, 10, 500);
    const start = startOfDay(date);
    const end = endOfDay(date);
    expect(businessMinutes(start)).toBe(0);
    expect(businessMinutes(end)).toBe(23 * 60 + 59);
    expect(businessIsoDate(start)).toBe('2026-06-15');
    expect(businessIsoDate(end)).toBe('2026-06-15');
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60_000 - 1);
  });
});

describe('dateAtMinutes', () => {
  it('builds a date at the given day and minute offset', () => {
    const day = businessDateFromIsoDate('2026-06-15');
    const result = dateAtMinutes(day, 570);
    expect(businessMinutes(result)).toBe(570);
    expect(businessIsoDate(result)).toBe('2026-06-15');
  });
});

describe('minutesBetween', () => {
  it('computes whole-minute differences', () => {
    const from = new Date(2026, 0, 1, 9, 0);
    const to = new Date(2026, 0, 1, 10, 15);
    expect(minutesBetween(from, to)).toBe(75);
  });
});

describe('rangesOverlap', () => {
  it('detects overlap, adjacency, and disjoint ranges', () => {
    expect(rangesOverlap(0, 60, 30, 90)).toBe(true);
    expect(rangesOverlap(0, 60, 60, 90)).toBe(false); // touching edges don't overlap
    expect(rangesOverlap(0, 30, 60, 90)).toBe(false);
    expect(rangesOverlap(10, 20, 5, 25)).toBe(true); // fully contained
  });
});

describe('isPastDay', () => {
  it('compares calendar days, not exact instants', () => {
    const today = new Date(2026, 5, 15, 8, 0);
    expect(isPastDay(new Date(2026, 5, 14, 23, 59), today)).toBe(true);
    expect(isPastDay(new Date(2026, 5, 16, 0, 0), today)).toBe(false);
  });
});
