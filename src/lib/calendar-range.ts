import { startOfDay, endOfDay } from '@/lib/availability/time';

export type CalendarView = 'month' | 'week' | 'day';

export function parseCalendarView(raw: string | undefined): CalendarView {
  return raw === 'week' || raw === 'day' ? raw : 'month';
}

export function parseCalendarDate(raw: string | undefined): Date {
  if (raw) {
    const parsed = new Date(`${raw}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return startOfDay(new Date());
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Monday-start week containing `date`. */
export function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diff);
  return startOfDay(monday);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function getRangeForView(view: CalendarView, date: Date): { start: Date; end: Date } {
  if (view === 'day') {
    return { start: startOfDay(date), end: endOfDay(date) };
  }
  if (view === 'week') {
    const start = startOfWeek(date);
    return { start, end: endOfDay(addDays(start, 6)) };
  }
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = endOfDay(new Date(date.getFullYear(), date.getMonth() + 1, 0));
  return { start, end };
}

/** Step size for prev/next navigation, in days (month uses calendar-month stepping instead). */
export function shiftDate(view: CalendarView, date: Date, direction: 1 | -1): Date {
  if (view === 'day') return addDays(date, direction);
  if (view === 'week') return addDays(date, direction * 7);
  return new Date(date.getFullYear(), date.getMonth() + direction, 1);
}
