import type { ExpenseCategorySplit } from '@budget/shared-types';
import { buildParentOf } from '../buildParentOf';
import { groupExpensesByCategory } from '../categoryGrouping';
import { rollUpCategoryTotals } from '../categoryRollup';
import { localDayKey } from '../localDayKey';
import { groupMerchants } from '../merchantGrouping';

// Shared literal fixture: keep identical to apps/api chart-aggregation.util.spec.ts
// (no cross-import: ABA-751).
const CATEGORIES = [
  { id: 'P', name: 'Parent', parentId: null },
  { id: 'C', name: 'Child', parentId: 'P' },
  { id: 'Q', name: 'Other cat', parentId: null },
];
type Part = { categoryId: string | null; amount: number };
const toSplit = (expenseId: string, p: { categoryId: string; amount: number }, total: number): ExpenseCategorySplit => ({
  id: `${expenseId}-${p.categoryId}`,
  expenseId,
  categoryId: p.categoryId,
  amount: p.amount,
  percentage: (p.amount / total) * 100,
  createdAt: new Date('2026-11-02T00:00:00.000Z'),
  updatedAt: new Date('2026-11-02T00:00:00.000Z'),
  isDeleted: false,
  syncVersion: 0,
});
const FIXTURE: { id: string; amount: number; categoryId: string | null; splits: Part[] }[] = [
  {
    id: 'e1',
    amount: 100,
    categoryId: 'Q',
    splits: [
      { categoryId: 'C', amount: 60 },
      { categoryId: 'Q', amount: 40 },
    ],
  },
  { id: 'e2', amount: 50, categoryId: 'P', splits: [] },
  { id: 'e3', amount: 30, categoryId: null, splits: [] },
];
const EXPECTED: [string | null, number][] = [
  ['P', 110],
  ['Q', 40],
  [null, 30],
];

describe('chart aggregation parity with the Analytics screen', () => {
  it('rolls the shared fixture into the same parent totals', () => {
    const current = groupExpensesByCategory(
      FIXTURE.map((e) => ({
        categoryId: e.categoryId,
        amount: e.amount,
        currencyCode: 'USD',
        splits: e.splits.map((p) => toSplit(e.id, { categoryId: p.categoryId as string, amount: p.amount }, e.amount)),
      })),
      (a) => a,
    );
    const nodes = rollUpCategoryTotals(current, [], buildParentOf(CATEGORIES));
    expect(nodes.map((n) => [n.categoryId, n.amount])).toEqual(EXPECTED);
  });

  it('daily grouping by localDayKey gives the literal daily totals', () => {
    const DAYS = [
      { date: new Date('2026-11-02T00:00:00.000Z'), amount: 50 },
      { date: new Date('2026-11-02T00:00:00.000Z'), amount: 30 },
      { date: new Date('2026-11-04T00:00:00.000Z'), amount: 20 },
    ];
    const byDay = new Map<string, number>();
    for (const e of DAYS) byDay.set(localDayKey(e.date), (byDay.get(localDayKey(e.date)) ?? 0) + e.amount);
    expect([...byDay.entries()]).toEqual([
      ['2026-11-02', 80],
      ['2026-11-04', 20],
    ]);
  });

  it('localDayKey reads a UTC-midnight date as its UTC day', () => {
    const date = new Date('2026-11-02T00:00:00.000Z');
    expect(localDayKey(date)).toBe('2026-11-02');
    expect(date.toISOString().slice(0, 10)).toBe('2026-11-02');
  });

  it('groups merchants like the chart (trim + lowercase key, most common spelling, largest first)', () => {
    // Literal fixture: keep identical to apps/api chart-aggregation.util.spec.ts (groupMerchantTotals).
    const ROWS = [
      { amount: 10, merchant: 'LIDL' },
      { amount: 20, merchant: 'Lidl' },
      { amount: 5, merchant: 'lidl ' },
      { amount: 1, merchant: ' Lidl' },
      { amount: 7, merchant: 'Zabka' },
      { amount: 3, merchant: 'ŻABKA' },
      { amount: 99, merchant: null },
    ];
    const groups = groupMerchants(
      ROWS.map((r) => ({ ...r, currencyCode: 'USD' })),
      (r) => r.amount,
    );
    expect(groups.map((g) => [g.merchant, g.amount])).toEqual([
      ['Lidl', 36],
      ['Zabka', 7],
      ['ŻABKA', 3],
    ]);
  });
});
