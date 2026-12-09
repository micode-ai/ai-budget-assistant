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
  ...(over.lines !== undefined ? { lines: over.lines } : {}),
  ...(over.payerId !== undefined ? { payerId: over.payerId } : {}),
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

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// Current members only: a departed payer ('gone') and an unknown one (null) map to "Former member".
const MEMBERS: Record<string, string> = { anna: 'Anna', piotr: 'Piotr' };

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
  from: '2026-11-01',
  to: '2026-11-30',
  weekdayLabels: WEEKDAYS,
  memberName: (id) => (id !== null ? MEMBERS[id] : undefined),
  formerMemberLabel: 'Former member',
  unnamedLabel: 'Unnamed',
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

  it('other: lists the folded rows, largest first, with their amounts', () => {
    const ids = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
    const l = loaded(ids.map((id, i) => unit({ amount: 100 - i * 5, categoryId: id })));
    const r = aggregateAdhoc(input(l, { groupBy: 'subcategory' }));
    expect(r.other).toEqual({
      label: 'Other',
      rows: [
        { label: 'c7', amount: 70 },
        { label: 'c8', amount: 65 },
      ],
      moreCount: 0,
      moreAmount: 0,
    });
  });

  it('other: absent when nothing was folded', () => {
    const l = loaded([unit({ amount: 60, categoryId: 'c1' }), unit({ amount: 40, categoryId: 'c2' })]);
    expect(aggregateAdhoc(input(l, { groupBy: 'subcategory' })).other).toBeUndefined();
  });

  it('other: item grouping caps the listed rows at 30 and sums the rest', () => {
    // 6 big lines, then 40 small ones of 1 each (all under 2% of the total).
    const lines = [
      ...Array.from({ length: 6 }, (_, i) => ({ label: `big${i}`, amount: 1000 })),
      ...Array.from({ length: 40 }, (_, i) => ({ label: `small${i}`, amount: 1 })),
    ];
    const l = loaded([unit({ amount: 6040, lines })]);
    const r = aggregateAdhoc(input(l, { groupBy: 'item' }));
    expect(r.rows[r.rows.length - 1]).toMatchObject({ label: 'Other', amount: 40 });
    expect(r.other?.rows).toHaveLength(30);
    expect(r.other?.moreCount).toBe(10);
    expect(r.other?.moreAmount).toBe(10);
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
      refundsNotNetted: false,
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

  describe('item', () => {
    it('merges spellings on trim().toLowerCase(), labelled by the most frequent spelling', () => {
      const l = loaded([
        unit({ amount: 30, lines: [{ label: 'farba biała ', amount: 30 }] }),
        unit({ amount: 50, lines: [{ label: 'Farba biała', amount: 50 }] }),
        unit({
          amount: 60,
          lines: [
            { label: 'Farba biała', amount: 40 },
            { label: 'Wałek', amount: 20 },
          ],
        }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'item' }));
      expect(r.appliedGroupBy).toBe('item');
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Farba biała', 120],
        ['Wałek', 20],
      ]);
      expect(r.total).toBe(140);
    });

    it('a spelling tie keeps the first seen', () => {
      const l = loaded([
        unit({ amount: 10, lines: [{ label: 'mleko', amount: 10 }] }),
        unit({ amount: 10, lines: [{ label: 'Mleko', amount: 10 }] }),
        unit({ amount: 5, lines: [{ label: 'Chleb', amount: 5 }] }),
      ]);
      expect(aggregateAdhoc(input(l, { groupBy: 'item' })).rows[0].label).toBe('mleko');
    });

    it('a null or blank label is the localized unnamed row', () => {
      const l = loaded([
        unit({ amount: 10, lines: [{ label: null, amount: 10 }] }),
        unit({ amount: 5, lines: [{ label: '  ', amount: 5 }] }),
        unit({ amount: 8, lines: [{ label: 'Chleb', amount: 8 }] }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'item', unnamedLabel: 'Bez nazwy' }));
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Bez nazwy', 15],
        ['Chleb', 8],
      ]);
    });

    it('9 items -> 6 + Other', () => {
      const l = loaded(
        Array.from({ length: 9 }, (_, i) =>
          unit({ amount: 100 - i * 5, lines: [{ label: `item${i}`, amount: 100 - i * 5 }] })
        )
      );
      const r = aggregateAdhoc(input(l, { groupBy: 'item' }));
      expect(r.rows).toHaveLength(7);
      expect(r.rows[6]).toEqual({ label: 'Other', amount: 70 + 65 + 60, pct: expect.any(Number) });
      expect(r.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
    });

    it('a split receipt contributes its in-subject 300, line sums rounded to cents', () => {
      // Lines already scaled by the loader (800 receipt, 300 in the subject): 225 + 75.
      const l = loaded([
        unit({
          amount: 300,
          lines: [
            { label: 'Farba', amount: 112.5 },
            { label: 'Farba', amount: 112.500000001 },
            { label: 'Wałek', amount: 75 },
          ],
        }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'item' }));
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Farba', 225],
        ['Wałek', 75],
      ]);
      expect(r.total).toBe(300);
    });

    it('refunds are not netted and the result says so; no one-slice regroup', () => {
      const refund: ChartRefundRow = {
        amount: 50,
        currencyCode: 'PLN',
        date: d('2026-11-12'),
        refundOfExpense: null,
      };
      const l = loaded(
        [
          unit({ amount: 300, merchant: 'OBI', lines: [{ label: 'Farba', amount: 300 }] }),
          unit({ amount: 100, merchant: 'Castorama', lines: [{ label: 'farba', amount: 100 }] }),
        ],
        { refunds: [refund] }
      );
      const r = aggregateAdhoc(input(l, { groupBy: 'item' }));
      expect(r.appliedGroupBy).toBe('item');
      expect(r.rows).toEqual([{ label: 'Farba', amount: 400, pct: 100 }]);
      expect(r.total).toBe(400);
      expect(r.refundsNotNetted).toBe(true);
      expect(aggregateAdhoc(input(loaded(l.units), { groupBy: 'item' })).refundsNotNetted).toBe(
        false
      );
    });

    it('other groupings never report refundsNotNetted', () => {
      const l = loaded([unit({ amount: 10, categoryId: 'food', merchant: 'A' })], {
        refunds: [{ amount: 1, currencyCode: 'PLN', date: d('2026-11-12'), refundOfExpense: null }],
      });
      for (const groupBy of ['category', 'merchant', 'day', 'weekday'] as const) {
        expect(aggregateAdhoc(input(l, { groupBy, slots: [] })).refundsNotNetted).toBe(false);
      }
    });

    it('a unit without lines counts its whole amount as one unnamed line', () => {
      const l = loaded([
        unit({ amount: 40 }),
        unit({ amount: 60, lines: [{ label: 'Chleb', amount: 60 }] }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'item' }));
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Chleb', 60],
        ['Unnamed', 40],
      ]);
      expect(r.total).toBe(100);
    });

    it('income + item -> category', () => {
      const l = loaded(
        [
          unit({ amount: 1000, categoryId: 'salary', date: d('2026-11-10') }),
          unit({ amount: 200, categoryId: 'food', date: d('2026-11-10') }),
        ],
        { measure: 'income' }
      );
      expect(aggregateAdhoc(input(l, { groupBy: 'item' })).appliedGroupBy).toBe('category');
    });
  });

  describe('weekday', () => {
    // 2026-12-01 is a Tuesday; on 2026-12-03 (Thursday) this_month has elapsed Tue, Wed, Thu only.
    const dec = { from: '2026-12-01', to: '2026-12-31', today: '2026-12-03' };

    it('seven rows Mon->Sun: elapsed weekdays carry their spend, the rest are future', () => {
      const l = loaded([
        unit({ amount: 40, date: d('2026-12-01') }),
        unit({ amount: 60, date: d('2026-12-03') }),
        unit({ amount: 25, date: d('2026-12-03') }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'weekday', ...dec }));
      expect(r.appliedGroupBy).toBe('weekday');
      expect(r.rows.map((x) => [x.label, x.amount, x.future])).toEqual([
        ['Mon', 0, true],
        ['Tue', 40, false],
        ['Wed', 0, false], // elapsed, nothing spent: a real 0
        ['Thu', 85, false],
        ['Fri', 0, true],
        ['Sat', 0, true],
        ['Sun', 0, true],
      ]);
      expect(r.total).toBe(125);
      expect(r.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
      expect(r.rows[2].pct).toBe(0);
    });

    it('future-dated spend is never read', () => {
      const l = loaded([
        unit({ amount: 40, date: d('2026-12-01') }),
        unit({ amount: 999, date: d('2026-12-05') }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'weekday', ...dec }));
      expect(r.rows[5]).toMatchObject({ label: 'Sat', amount: 0, future: true });
      expect(r.total).toBe(40);
    });

    it('sums every elapsed occurrence and nets refunds on their own weekday', () => {
      const refund: ChartRefundRow = {
        amount: 30,
        currencyCode: 'PLN',
        date: d('2026-11-09'), // Monday
        refundOfExpense: null,
      };
      const l = loaded(
        [
          unit({ amount: 100, date: d('2026-11-02') }), // Monday
          unit({ amount: 50, date: d('2026-11-09') }), // Monday
          unit({ amount: 20, date: d('2026-11-04') }), // Wednesday
        ],
        { refunds: [refund] }
      );
      const r = aggregateAdhoc(input(l, { groupBy: 'weekday' }));
      expect(r.rows).toHaveLength(7);
      expect(r.rows[0]).toMatchObject({ label: 'Mon', amount: 120, future: false });
      expect(r.rows[2]).toMatchObject({ label: 'Wed', amount: 20, future: false });
      expect(r.rows.every((x) => x.future === false)).toBe(true);
      expect(r.total).toBe(140);
    });

    it('a past window: only its own weekdays are elapsed, later spend is not read', () => {
      // 2026-11-01 is a Sunday: Sun, Mon, Tue elapsed; 2026-11-04 (Wed) is outside the window.
      const l = loaded([
        unit({ amount: 10, date: d('2026-11-01') }),
        unit({ amount: 20, date: d('2026-11-03') }),
        unit({ amount: 500, date: d('2026-11-04') }),
      ]);
      const r = aggregateAdhoc(
        input(l, { groupBy: 'weekday', from: '2026-11-01', to: '2026-11-03', today: '2026-11-20' })
      );
      expect(r.rows.map((x) => [x.label, x.amount, x.future])).toEqual([
        ['Mon', 0, false],
        ['Tue', 20, false],
        ['Wed', 0, true],
        ['Thu', 0, true],
        ['Fri', 0, true],
        ['Sat', 0, true],
        ['Sun', 10, false],
      ]);
      expect(r.total).toBe(30);
    });

    it('a weekday netted below zero keeps its negative amount; pct over the positive total', () => {
      const l = loaded([unit({ amount: 100, date: d('2026-11-02') })], {
        refunds: [
          { amount: 30, currencyCode: 'PLN', date: d('2026-11-03'), refundOfExpense: null },
        ],
      });
      const r = aggregateAdhoc(input(l, { groupBy: 'weekday' }));
      expect(r.rows[1]).toMatchObject({ label: 'Tue', amount: -30, pct: 0 });
      expect(r.rows[0].pct).toBe(100);
      expect(r.total).toBe(70);
    });

    it('a net total at or below 0 -> rows []', () => {
      const l = loaded([unit({ amount: 10, date: d('2026-11-02') })], {
        refunds: [
          { amount: 10, currencyCode: 'PLN', date: d('2026-11-03'), refundOfExpense: null },
        ],
      });
      const r = aggregateAdhoc(input(l, { groupBy: 'weekday' }));
      expect(r.rows).toEqual([]);
      expect(r.total).toBe(0);
    });
  });

  describe('member', () => {
    const original = (userId: string | null) => ({
      id: 'orig',
      amount: 100,
      currencyCode: 'PLN',
      date: d('2026-11-05'),
      categoryId: null,
      userId,
    });

    it('ranks payers; a refund nets against the original payer', () => {
      const l = loaded(
        [
          unit({ amount: 300, payerId: 'anna' }),
          unit({ amount: 200, payerId: 'piotr' }),
          unit({ amount: 100, payerId: 'anna' }),
        ],
        {
          refunds: [
            {
              amount: 150,
              currencyCode: 'PLN',
              date: d('2026-11-12'),
              refundOfExpense: original('anna'),
            },
          ],
        }
      );
      const r = aggregateAdhoc(input(l, { groupBy: 'member' }));
      expect(r.appliedGroupBy).toBe('member');
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Anna', 250],
        ['Piotr', 200],
      ]);
      expect(r.total).toBe(450);
      expect(r.refundsNotNetted).toBe(false);
    });

    it('departed and unknown payers share one "Former member" row', () => {
      const l = loaded([
        unit({ amount: 300, payerId: 'anna' }),
        unit({ amount: 80, payerId: 'gone' }),
        unit({ amount: 40, payerId: 'left-too' }),
        unit({ amount: 30, payerId: null }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'member' }));
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Anna', 300],
        ['Former member', 150],
      ]);
    });

    it('a current member literally named like the former label stays a separate row', () => {
      const l = loaded([
        unit({ amount: 300, payerId: 'anna' }),
        unit({ amount: 200, payerId: 'gone' }),
      ]);
      const r = aggregateAdhoc(
        input(l, {
          groupBy: 'member',
          memberName: (id) => (id === 'anna' ? 'Former member' : undefined),
        })
      );
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Former member', 300],
        ['Former member', 200],
      ]);
    });

    it('refunds with no original and with a departed payer net into the Former row', () => {
      const l = loaded(
        [unit({ amount: 300, payerId: 'anna' }), unit({ amount: 200, payerId: 'gone' })],
        {
          refunds: [
            { amount: 30, currencyCode: 'PLN', date: d('2026-11-12'), refundOfExpense: null },
            {
              amount: 50,
              currencyCode: 'PLN',
              date: d('2026-11-13'),
              refundOfExpense: original('gone'),
            },
          ],
        }
      );
      const r = aggregateAdhoc(input(l, { groupBy: 'member' }));
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Anna', 300],
        ['Former member', 120],
      ]);
      expect(r.total).toBe(420);
    });

    it('two members: one under 2% keeps its own row (no small-share fold)', () => {
      const l = loaded([
        unit({ amount: 985, payerId: 'anna' }),
        unit({ amount: 15, payerId: 'piotr' }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'member' }));
      expect(r.rows.map((x) => [x.label, x.amount])).toEqual([
        ['Anna', 985],
        ['Piotr', 15],
      ]);
      expect(r.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
    });

    it('eight payers -> 6 + Other', () => {
      const ids = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'];
      const l = loaded(ids.map((id, i) => unit({ amount: 100 - i * 10, payerId: id })));
      const r = aggregateAdhoc(
        input(l, { groupBy: 'member', memberName: (id) => id ?? undefined })
      );
      expect(r.rows).toHaveLength(7);
      expect(r.rows[6]).toMatchObject({ label: 'Other', amount: 30 + 40 });
      expect(r.total).toBe(100 + 90 + 80 + 70 + 60 + 50 + 40 + 30);
    });

    it('one payer stays one row (no regroup)', () => {
      const l = loaded([
        unit({ amount: 300, payerId: 'anna', merchant: 'OBI', categoryId: 'food' }),
        unit({ amount: 100, payerId: 'anna', merchant: 'Castorama', categoryId: 'food' }),
      ]);
      const r = aggregateAdhoc(input(l, { groupBy: 'member' }));
      expect(r.appliedGroupBy).toBe('member');
      expect(r.rows).toEqual([{ label: 'Anna', amount: 400, pct: 100 }]);
    });
  });
});
