import { CHART_LOADERS } from './index';
import type { ChartType } from '../chart-types';

const ALL_TYPES: ChartType[] = [
  'spending_period',
  'month_vs_month',
  'by_category',
  'budgets',
  'safe_to_spend',
  'income_vs_expense',
  'top_merchants',
  'spending_calendar',
  'category_trends',
  'upcoming_charges',
  'member_split',
  'goals_debts',
];

describe('chart loader registry', () => {
  it('registers exactly one loader per chart type', () => {
    expect(CHART_LOADERS.map((l) => l.type).sort()).toEqual([...ALL_TYPES].sort());
  });

  it('every loader declares namesEncrypted explicitly as a boolean', () => {
    for (const l of CHART_LOADERS) expect(typeof l.namesEncrypted).toBe('boolean');
  });

  it('flags exactly the name-bearing charts as tier-1 ciphertext', () => {
    const flagged = CHART_LOADERS.filter((l) => l.namesEncrypted)
      .map((l) => l.type)
      .sort();
    expect(flagged).toEqual(
      [
        'by_category',
        'budgets',
        'top_merchants',
        'category_trends',
        'upcoming_charges',
        'goals_debts',
      ].sort()
    );
  });
});
