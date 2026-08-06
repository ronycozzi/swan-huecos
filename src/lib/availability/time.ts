/**
 * Times are stored as "HH:mm" strings and compared as minutes-since-midnight
 * in server-local time. No timezone handling yet — acceptable for a
 * single-location business, flagged here as a scope boundary rather than
 * silently assumed.
 */

export function timeToMinutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function endOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

export function dateAtMinutes(date: Date, minutes: number): Date {
  const copy = startOfDay(date);
  copy.setMinutes(minutes);
  return copy;
}

export function minutesBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 60000);
}

export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isClosedDay(date: Date): boolean {
  return date.getDay() === 0;
}

export function isPastDay(date: Date, today: Date): boolean {
  return date < today;
}
