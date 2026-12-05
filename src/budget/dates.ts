// A month is stored as text like "2026-12". Text in this format sorts in the
// same order as time, so "2026-12" < "2027-01" works for comparing months.
// Everything uses the phone's own local date.

export type MonthKey = string;

export function monthKey(date: Date): MonthKey {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}`;
}

export function daysInMonth(date: Date): number {
  // Day 0 of next month is the last day of this month.
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

/** Days left in the month, counting today. On the 1st of a 30-day month: 30. On the last day: 1. */
export function daysLeftInMonth(date: Date): number {
  return daysInMonth(date) - date.getDate() + 1;
}

/** "2026-12" -> "December 2026" */
export function monthName(key: MonthKey): string {
  const [year, month] = key.split('-').map(Number);
  const names = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${names[month - 1]} ${year}`;
}

/** A day as text, like "2026-12-05", using the phone's local date. */
export function dayKey(date: Date): string {
  return `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Turns "2026-12-05" back into a date (noon, so time zones can't shift the day). */
export function dayToDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** Whole days from one "YYYY-MM-DD" to another (can be negative). */
export function daysBetween(from: string, to: string): number {
  return Math.round((dayToDate(to).getTime() - dayToDate(from).getTime()) / 86_400_000);
}

/** "2026-12-05" -> "Dec 5" */
export function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[m - 1]} ${d}`;
}
