import {
  businessDateAtMinutes,
  businessEndOfDay,
  businessStartOfDay,
} from '@/lib/business-time';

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
  return businessStartOfDay(date);
}

export function endOfDay(date: Date): Date {
  return businessEndOfDay(date);
}

export function dateAtMinutes(date: Date, minutes: number): Date {
  return businessDateAtMinutes(date, minutes);
}

export function minutesBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 60000);
}

export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isPastDay(date: Date, today: Date): boolean {
  return date < today;
}
