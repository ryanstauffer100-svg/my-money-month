import { centsToInput, formatCents, parseDollars, sumCents } from '../money';

describe('parseDollars', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12.50', 1250],
    ['0.99', 99],
    ['.5', 50],
    ['$1,234.56', 123456],
    [' 7 ', 700],
    ['12.', 1200],
    ['0', 0],
    ['1000000', 100_000_000],
  ])('reads %p as %p cents', (text, cents) => {
    expect(parseDollars(text)).toBe(cents);
  });

  it.each(['', '.', 'abc', '-5', '1.234', '1.2.3', '12a', '1000000.01', '1e3'])('rejects %p', (text) => {
    expect(parseDollars(text)).toBeNull();
  });

  it('has no decimal rounding errors (0.1 + 0.2 problem)', () => {
    const total = sumCents([parseDollars('0.10')!, parseDollars('0.20')!]);
    expect(total).toBe(30);
    expect(formatCents(total)).toBe('$0.30');
  });
});

describe('formatCents', () => {
  it.each([
    [0, '$0.00'],
    [5, '$0.05'],
    [1250, '$12.50'],
    [123456789, '$1,234,567.89'],
    [-500, '−$5.00'],
  ])('shows %p as %p', (cents, text) => {
    expect(formatCents(cents)).toBe(text);
  });
});

describe('centsToInput', () => {
  it('gives text for an edit box', () => {
    expect(centsToInput(1250)).toBe('12.50');
    expect(centsToInput(0)).toBe('');
  });
});
