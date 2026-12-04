import { daysInMonth, daysLeftInMonth, monthKey, monthName } from '../dates';

// Note: new Date(2026, 11, 4) means December 4, 2026 (months count from 0).

describe('dates', () => {
  it('makes a month key', () => {
    expect(monthKey(new Date(2026, 11, 4))).toBe('2026-12');
    expect(monthKey(new Date(2027, 0, 1))).toBe('2027-01');
  });

  it('month keys sort in time order', () => {
    expect('2026-12' < '2027-01').toBe(true);
    expect('2026-09' < '2026-10').toBe(true);
  });

  it('knows month lengths, including leap years', () => {
    expect(daysInMonth(new Date(2026, 1, 10))).toBe(28);
    expect(daysInMonth(new Date(2028, 1, 10))).toBe(29);
    expect(daysInMonth(new Date(2026, 11, 1))).toBe(31);
  });

  it('counts days left including today', () => {
    expect(daysLeftInMonth(new Date(2026, 11, 1))).toBe(31);
    expect(daysLeftInMonth(new Date(2026, 11, 4))).toBe(28);
    expect(daysLeftInMonth(new Date(2026, 11, 31))).toBe(1);
  });

  it('names months', () => {
    expect(monthName('2026-12')).toBe('December 2026');
    expect(monthName('2027-01')).toBe('January 2027');
  });
});
