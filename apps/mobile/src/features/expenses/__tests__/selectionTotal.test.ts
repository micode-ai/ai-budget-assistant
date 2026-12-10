import type { Expense } from '@budget/shared-types';
import { summariseSelection, formatSelectionTotal } from '../selectionTotal';

const row = (id: string, amount: number, currencyCode = 'PLN', extra: Partial<Expense> = {}) =>
  ({ id, amount, currencyCode, ...extra }) as Expense;

describe('summariseSelection', () => {
  const rates = { PLN: 1, EUR: 0.25 };

  it('sums only selected rows in the base currency', () => {
    const r = summariseSelection([row('a', 10), row('b', 5.5), row('c', 99)], new Set(['a', 'b']), 'PLN', rates);
    expect(r).toEqual({ count: 2, spent: 15.5, approximate: false });
  });

  it('converts other currencies and flags approximate', () => {
    const r = summariseSelection([row('a', 10), row('b', 5, 'EUR')], new Set(['a', 'b']), 'PLN', rates);
    expect(r.spent).toBeCloseTo(30);
    expect(r.approximate).toBe(true);
  });

  it('never sums an unknown-rate row raw', () => {
    const r = summariseSelection([row('a', 10), row('b', 500, 'XYZ')], new Set(['a', 'b']), 'PLN', rates);
    expect(r).toEqual({ count: 2, spent: 10, approximate: true });
  });

  it('excludes split receivables but keeps debt rows', () => {
    const r = summariseSelection(
      [row('a', 50, 'PLN', { isSplitReceivable: true }), row('b', 20, 'PLN', { isDebt: true })],
      new Set(['a', 'b']),
      'PLN',
      rates,
    );
    expect(r).toEqual({ count: 2, spent: 20, approximate: false });
  });

  it('formats with a leading approx sign only when approximate', () => {
    const exact = formatSelectionTotal({ count: 1, spent: 10, approximate: false }, 'PLN');
    const approx = formatSelectionTotal({ count: 1, spent: 10, approximate: true }, 'PLN');
    expect(exact.label).toBe(exact.copyText);
    expect(approx.label).toBe(`≈ ${approx.copyText}`);
    expect(approx.copyText).toBe(exact.copyText);
  });
});
