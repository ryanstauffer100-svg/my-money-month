// Money is always stored as a whole number of CENTS (an integer).
// $4.99 is stored as 499. Integers add and subtract exactly, while decimals
// like 0.1 + 0.2 give 0.30000000000000004 in JavaScript.

export type Cents = number;

/** Largest amount the app accepts in one box: $1,000,000.00 */
export const MAX_CENTS: Cents = 100_000_000;

export function isCents(value: unknown): value is Cents {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_CENTS;
}

/**
 * Turns what the user typed ("12", "12.5", "$1,234.56") into cents.
 * Works on the text itself, never on a decimal number, so there is no rounding.
 * Returns null if it isn't a valid dollar amount.
 */
export function parseDollars(text: string): Cents | null {
  const cleaned = text.replace(/[\s$,]/g, '');
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, dollars, centsPart = ''] = match;
  if (dollars === '' && centsPart === '') return null; // "" or "."
  const cents = Number(dollars || '0') * 100 + Number(centsPart.padEnd(2, '0'));
  return isCents(cents) ? cents : null;
}

/** 123456 -> "$1,234.56", -500 -> "−$5.00" */
export function formatCents(cents: Cents): string {
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rest = (abs % 100).toString().padStart(2, '0');
  return `${sign}$${dollars}.${rest}`;
}

/** Cents back to text for an edit box: 1250 -> "12.50", 0 -> "" */
export function centsToInput(cents: Cents): string {
  return cents === 0 ? '' : (cents / 100).toFixed(2);
}

export function sumCents(values: Cents[]): Cents {
  return values.reduce((total, v) => total + v, 0);
}
