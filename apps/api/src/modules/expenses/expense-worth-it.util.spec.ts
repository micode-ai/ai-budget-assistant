import { buildWorthItSummary, WorthItRow } from './expense-worth-it.util';

const row = (o: Partial<WorthItRow>): WorthItRow => ({
  amount: 10, currencyCode: 'PLN', worthIt: true,
  categoryId: 'c1', categoryName: 'Dining', merchant: 'Cafe', ...o,
});

describe('buildWorthItSummary', () => {
  it('computes regret share per category, highest first', () => {
    const s = buildWorthItSummary([
      row({ amount: 30, worthIt: false }),
      row({ amount: 10 }),
      row({ categoryId: 'c2', categoryName: 'Fun', amount: 50 }),
    ]);
    expect(s.byCategory.map((b) => [b.label, b.regretShare])).toEqual([['Dining', 0.75], ['Fun', 0]]);
    expect(s.byCategory[0]).toMatchObject({ ratedSpend: 40, notWorthSpend: 30, ratedCount: 2 });
  });

  it('keys merchants case-insensitively and skips blank ones', () => {
    const s = buildWorthItSummary([
      row({ merchant: ' Cafe ', worthIt: false }),
      row({ merchant: 'cafe' }),
      row({ merchant: '  ' }),
      row({ merchant: null }),
    ]);
    expect(s.byMerchant).toHaveLength(1);
    expect(s.byMerchant[0]).toMatchObject({ key: 'cafe', ratedCount: 2, regretShare: 0.5 });
  });

  it('never merges currencies', () => {
    const s = buildWorthItSummary([row({ currencyCode: 'PLN' }), row({ currencyCode: 'EUR', worthIt: false })]);
    expect(s.byCategory).toHaveLength(2);
  });

  it('skips uncategorised rows from the category view only', () => {
    const s = buildWorthItSummary([row({ categoryId: null, categoryName: null })]);
    expect(s.byCategory).toEqual([]);
    expect(s.byMerchant).toHaveLength(1);
  });
});
