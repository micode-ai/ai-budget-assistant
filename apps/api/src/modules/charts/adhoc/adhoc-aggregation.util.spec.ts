import { aggregateAdhoc, type AdhocAggregateInput } from './adhoc-aggregation.util';
import type { AdhocLoaded, AdhocUnit } from './adhoc-chart.types';
import type { ChartRefundRow } from '../chart-aggregation.util';

const d = (k: string) => new Date(`${k}T00:00:00.000Z`);

const unit = (over: Partial<AdhocUnit> & { amount: number }): AdhocUnit => ({
  expenseId: over.expenseId ?? `e-${Math.random()}`,
  date: over.date ?? d('2026-11-10'),
  categoryId: over.categoryId ?? null,
  merchant: over.merchant ?? null,
  parts: over.parts ?? [{ categoryId: over.categoryId ?? null, amount: over.amount }],
  amount: over.amount,
});

const loaded = (units: AdhocUnit[], over: Partial<AdhocLoaded> = {}): AdhocLoaded => ({
  measure: 'expense',
  units,
  refunds: [],
  fxApproximate: false,
  truncated: false,
  truncatedLimit: null,
  earliest: null,
  matchedCount: null,
  ...over,
});

// Category tree: home (top) > remont, garden; food (top).
const PARENT: Record<string, string | null> = {
  home: null,
  remont: 'home',
  garden: 'home',
  food: null,
};
const NAMES: Record<string, string> = {
  home: 'Дом',
  remont: 'Ремонт',
  garden: 'Сад',
  food: 'Еда',
};

const input = (l: AdhocLoaded, over: Partial<AdhocAggregateInput> = {}): AdhocAggregateInput => ({
  loaded: l,
  groupBy: 'category',
  slots: [],
  monthSlots: [
    { start: '2026-10-01', label: 'Oct' },
    { start: '2026-11-01', label: 'Nov' },
    { start: '2026-12-01', label: 'Dec' },
  ],
  today: '2026-11-20',
  parentOf: (id) => PARENT[id] ?? null,
  categoryName: (id) => (id ? (NAMES[id] ?? id) : 'Unnamed'),
  otherLabel: 'Other',
  ...over,
});

describe('aggregateAdhoc', () => {
  it('category subject: an 800 expense with 300 split into Ремонт contributes 300', () => {
    // The loader keeps only the subject's parts (300 of 800).
    const l = loaded([
      unit({
        amount: 300,
        categoryId: 'home',
        merchant: 'Castorama',
        parts: [{ categoryId: 'remont', amount: 300 }],
      }),
      unit({
        amount: 100,
        categoryId: 'garden',
        merchant: 'OBI',
        parts: [{ categoryId: 'garden', amount: 100 }],
      }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.total).toBe(400);
    expect(r.rows.find((x) => x.label === 'Ремонт')?.amount).toBe(300);
  });

  it('subcategory groups by leaf, category rolls children into the parent', () => {
    const l = loaded([
      unit({ amount: 300, parts: [{ categoryId: 'remont', amount: 300 }], merchant: 'A' }),
      unit({ amount: 100, parts: [{ categoryId: 'garden', amount: 100 }], merchant: 'B' }),
      unit({ amount: 50, parts: [{ categoryId: 'food', amount: 50 }], merchant: 'C' }),
    ]);
    const sub = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(sub.appliedGroupBy).toBe('subcategory');
    expect(sub.rows.map((x) => [x.label, x.amount])).toEqual([
      ['Ремонт', 300],
      ['Сад', 100],
      ['Еда', 50],
    ]);
    const cat = aggregateAdhoc(input(l, { groupBy: 'category' }));
    expect(cat.rows.map((x) => [x.label, x.amount])).toEqual([
      ['Дом', 400],
      ['Еда', 50],
    ]);
  });

  it('merchant grouping uses the matched share (300, not 800)', () => {
    const l = loaded([
      unit({ amount: 300, merchant: 'Castorama', parts: [{ categoryId: 'remont', amount: 300 }] }),
      unit({ amount: 200, merchant: 'OBI', parts: [{ categoryId: 'remont', amount: 200 }] }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'merchant' }));
    expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
      ['Castorama', 300],
      ['OBI', 200],
    ]);
    expect(r.total).toBe(500);
  });

  it('text subject: a matched 49.90 line of a 150 receipt counts 49.90 under the expense category', () => {
    const l = loaded(
      [
        unit({
          expenseId: 'r1',
          amount: 49.9,
          categoryId: 'food',
          parts: [{ categoryId: 'food', amount: 49.9 }],
          merchant: 'Biedronka',
        }),
        unit({
          expenseId: 'r2',
          amount: 20,
          categoryId: 'home',
          parts: [{ categoryId: 'home', amount: 20 }],
          merchant: 'Żabka',
        }),
      ],
      { matchedCount: 2 }
    );
    const r = aggregateAdhoc(input(l, { groupBy: 'category' }));
    expect(r.rows.find((x) => x.label === 'Еда')?.amount).toBe(49.9);
    expect(r.total).toBe(69.9);
  });

  it('week: one row per elapsed week slot, chronological, future slots absent', () => {
    const slots = [
      { start: '2026-10-26', label: '1 Nov' },
      { start: '2026-11-02', label: '2 Nov' },
      { start: '2026-11-09', label: '9 Nov' },
      { start: '2026-11-16', label: '16 Nov' },
      { start: '2026-11-23', label: '23 Nov' },
      { start: '2026-11-30', label: '30 Nov' },
    ];
    const l = loaded([
      unit({ amount: 10, date: d('2026-11-01') }),
      unit({ amount: 20, date: d('2026-11-11') }),
      unit({ amount: 5, date: d('2026-11-13') }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'week', slots, today: '2026-11-20' }));
    expect(r.appliedGroupBy).toBe('week');
    expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
      ['1 Nov', 10],
      ['2 Nov', 0],
      ['9 Nov', 25],
      ['16 Nov', 0],
    ]);
    expect(r.total).toBe(35);
  });

  it('day: one row per elapsed day, refunds netted on their own day', () => {
    const slots = ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21'].map((k) => ({
      start: k,
      label: k.slice(8),
    }));
    const refund: ChartRefundRow = {
      amount: 4,
      currencyCode: 'PLN',
      date: d('2026-11-20'),
      refundOfExpense: {
        id: 'x',
        amount: 10,
        currencyCode: 'PLN',
        date: d('2026-11-18'),
        categoryId: 'food',
      },
    };
    const l = loaded(
      [unit({ amount: 10, date: d('2026-11-18') }), unit({ amount: 7, date: d('2026-11-20') })],
      { refunds: [refund] }
    );
    const r = aggregateAdhoc(input(l, { groupBy: 'day', slots, today: '2026-11-20' }));
    expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
      ['18', 10],
      ['19', 0],
      ['20', 3],
    ]);
    expect(r.total).toBe(13);
  });

  it('8 categories -> 6 + Other', () => {
    const ids = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
    const l = loaded(ids.map((id, i) => unit({ amount: 100 - i * 5, categoryId: id })));
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.rows).toHaveLength(7);
    expect(r.rows[6]).toMatchObject({ label: 'Other', amount: 65 + 70 });
    expect(r.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
  });

  it('a 1.5% slice folds into Other', () => {
    const l = loaded([
      unit({ amount: 60, categoryId: 'c1' }),
      unit({ amount: 38.5, categoryId: 'c2' }),
      unit({ amount: 1.5, categoryId: 'c3' }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.rows.map((x) => x.label)).toEqual(['c1', 'c2', 'Other']);
    expect(r.rows[2].amount).toBe(1.5);
    expect(r.total).toBe(100);
  });

  it('all refunded -> rows [] and total 0', () => {
    const refund: ChartRefundRow = {
      amount: 50,
      currencyCode: 'PLN',
      date: d('2026-11-12'),
      refundOfExpense: {
        id: 'e1',
        amount: 50,
        currencyCode: 'PLN',
        date: d('2026-11-10'),
        categoryId: 'food',
      },
    };
    const l = loaded([unit({ expenseId: 'e1', amount: 50, categoryId: 'food' })], {
      refunds: [refund],
    });
    expect(aggregateAdhoc(input(l, { groupBy: 'category' }))).toEqual({
      rows: [],
      total: 0,
      appliedGroupBy: 'category',
      noMerchantAmount: 0,
    });
    const slots = [{ start: '2026-11-01', label: 'Nov' }];
    expect(aggregateAdhoc(input(l, { groupBy: 'month', slots })).rows).toEqual([]);
  });

  it('one slice + subcategory -> regrouped by merchant', () => {
    const l = loaded([
      unit({ amount: 300, categoryId: 'remont', merchant: 'Castorama' }),
      unit({ amount: 100, categoryId: 'remont', merchant: 'OBI' }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.appliedGroupBy).toBe('merchant');
    expect(r.rows.map((x) => x.label)).toEqual(['Castorama', 'OBI']);
  });

  it('one slice for income -> month', () => {
    const l = loaded(
      [
        unit({ amount: 1000, categoryId: 'salary', date: d('2026-10-10') }),
        unit({ amount: 1200, categoryId: 'salary', date: d('2026-11-10') }),
      ],
      { measure: 'income' }
    );
    const r = aggregateAdhoc(input(l, { groupBy: 'category' }));
    expect(r.appliedGroupBy).toBe('month');
    expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
      ['Oct', 1000],
      ['Nov', 1200],
    ]);
    expect(r.total).toBe(2200);
  });

  it('pct sums to 100', () => {
    const l = loaded([
      unit({ amount: 33.33, categoryId: 'c1' }),
      unit({ amount: 33.33, categoryId: 'c2' }),
      unit({ amount: 33.34, categoryId: 'c3' }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
  });

  it('one slice: no regroup when merchantless spend would shrink the total', () => {
    const l = loaded([
      unit({ amount: 900, categoryId: 'remont', merchant: null }),
      unit({ amount: 60, categoryId: 'remont', merchant: 'OBI' }),
      unit({ amount: 40, categoryId: 'remont', merchant: 'Castorama' }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.appliedGroupBy).toBe('subcategory');
    expect(r.rows).toEqual([{ label: 'Ремонт', amount: 1000, pct: 100 }]);
    expect(r.total).toBe(1000);
  });

  it('one slice: no regroup when a refund nets the category (merchant pie would be gross)', () => {
    const refund: ChartRefundRow = {
      amount: 300,
      currencyCode: 'PLN',
      date: d('2026-11-12'),
      refundOfExpense: {
        id: 'e1',
        amount: 600,
        currencyCode: 'PLN',
        date: d('2026-11-10'),
        categoryId: 'remont',
      },
    };
    const l = loaded(
      [
        unit({ expenseId: 'e1', amount: 600, categoryId: 'remont', merchant: 'OBI' }),
        unit({ amount: 400, categoryId: 'remont', merchant: 'Castorama' }),
      ],
      { refunds: [refund] }
    );
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.appliedGroupBy).toBe('subcategory');
    expect(r.total).toBe(700);
  });

  it('one slice: no regroup when the merchant pie is itself one slice', () => {
    const l = loaded([
      unit({ amount: 300, categoryId: 'remont', merchant: 'OBI' }),
      unit({ amount: 100, categoryId: 'remont', merchant: 'obi ' }),
    ]);
    expect(aggregateAdhoc(input(l, { groupBy: 'subcategory' })).appliedGroupBy).toBe('subcategory');
  });

  it('merchant grouping reports the merchantless spend it leaves out', () => {
    const l = loaded([
      unit({ amount: 300, merchant: 'OBI' }),
      unit({ amount: 200, merchant: 'Castorama' }),
      unit({ amount: 75, merchant: null }),
    ]);
    const r = aggregateAdhoc(input(l, { groupBy: 'merchant' }));
    expect(r.total).toBe(500);
    expect(r.noMerchantAmount).toBe(75);
    expect(aggregateAdhoc(input(l, { groupBy: 'category' })).noMerchantAmount).toBe(0);
  });

  it('never a lone "Other": the top slice is kept even under 2%', () => {
    const l = loaded(
      Array.from({ length: 60 }, (_, i) => unit({ amount: 10, categoryId: `c${i}` }))
    );
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toMatchObject({ label: 'c0', amount: 10 });
    expect(r.rows[1]).toMatchObject({ label: 'Other', amount: 590 });
    expect(r.total).toBe(600);
  });
});
