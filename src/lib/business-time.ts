import { formatInTimeZone, fromZonedTime, toZonedTime } from 'date-fns-tz';

/** Swan currently operates from one physical location in Buenos Aires. */
export const BUSINESS_TIME_ZONE = 'America/Argentina/Buenos_Aires';

export function businessDateFromIsoDate(isoDate: string): Date {
  return fromZonedTime(`${isoDate}T00:00:00`, BUSINESS_TIME_ZONE);
}

export function businessIsoDate(date: Date): string {
  return formatInTimeZone(date, BUSINESS_TIME_ZONE, 'yyyy-MM-dd');
}

export function businessStartOfDay(date: Date): Date {
  return fromZonedTime(`${businessIsoDate(date)}T00:00:00`, BUSINESS_TIME_ZONE);
}

export function businessEndOfDay(date: Date): Date {
  return fromZonedTime(`${businessIsoDate(date)}T23:59:59.999`, BUSINESS_TIME_ZONE);
}

export function businessDateAtMinutes(date: Date, minutes: number): Date {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const time = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
  return fromZonedTime(`${businessIsoDate(date)}T${time}`, BUSINESS_TIME_ZONE);
}

export function businessWeekday(date: Date): number {
  return toZonedTime(date, BUSINESS_TIME_ZONE).getDay();
}

export function businessMinutes(date: Date): number {
  const zoned = toZonedTime(date, BUSINESS_TIME_ZONE);
  return zoned.getHours() * 60 + zoned.getMinutes();
}

export function businessAddDays(date: Date, days: number): Date {
  const civil = new Date(`${businessIsoDate(date)}T12:00:00Z`);
  civil.setUTCDate(civil.getUTCDate() + days);
  return businessDateFromIsoDate(civil.toISOString().slice(0, 10));
}

export function businessDateParts(date: Date): { year: number; month: number; day: number } {
  const [year, month, day] = businessIsoDate(date).split('-').map(Number);
  return { year, month, day };
}

export function businessDateFromParts(year: number, month: number, day: number): Date {
  const civil = new Date(Date.UTC(year, month - 1, day, 12));
  return businessDateFromIsoDate(civil.toISOString().slice(0, 10));
}
