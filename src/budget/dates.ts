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
