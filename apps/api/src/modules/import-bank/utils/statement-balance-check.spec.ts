import { computeBalanceChecks } from './statement-balance-check';

const row = (kind: 'expense' | 'income', amount: number, currencyCode = 'EUR') => ({ kind, amount, currencyCode });
const ctx = { parseErrors: 0, duplicateCount: 0 };

describe('computeBalanceChecks', () => {
  it('matches when rows tie out', () => {
    const r = computeBalanceChecks([row('income', 100), row('expense', 40)], [{ currencyCode: 'EUR', opening: 10, closing: 70 }], ctx);
    expect(r[0]).toMatchObject({ status: 'match', importedNet: 60, expectedNet: 60, difference: 0 });
  });
  it('reports the difference and causes on mismatch', () => {
    const r = computeBalanceChecks([row('expense', 40)], [{ currencyCode: 'EUR', opening: 100, closing: 18 }], { parseErrors: 1, duplicateCount: 2 });
    expect(r[0]).toMatchObject({ status: 'mismatch', difference: -42, causes: ['parse_errors', 'duplicates_present'] });
  });
  it('is silent without balances or rows in the currency', () => {
    expect(computeBalanceChecks([row('income', 1)], undefined, ctx)).toEqual([]);
    expect(computeBalanceChecks([row('income', 1, 'USD')], [{ currencyCode: 'EUR', opening: 0, closing: 1 }], ctx)).toEqual([]);
  });
  it('checks each currency separately', () => {
    const r = computeBalanceChecks(
      [row('income', 5), row('expense', 3, 'USD')],
      [{ currencyCode: 'EUR', opening: 0, closing: 5 }, { currencyCode: 'USD', opening: 10, closing: 8 }],
      ctx,
    );
    expect(r.map((x) => x.status)).toEqual(['match', 'mismatch']);
  });
});
