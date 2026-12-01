"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_aggregation_util_1 = require("./chart-aggregation.util");
const PARENTS = { C: 'P' };
const parentOf = (id) => PARENTS[id] ?? null;
const d = (s) => new Date(`${s}T00:00:00.000Z`);
const row = (o) => ({
    currencyCode: 'USD',
    date: d('2026-11-02'),
    categoryId: null,
    categorySplits: [],
    ...o,
});
const FIXTURE = [
    row({
        id: 'e1',
        amount: 100,
        categoryId: 'Q',
        categorySplits: [
            { categoryId: 'C', amount: 60 },
            { categoryId: 'Q', amount: 40 },
        ],
    }),
    row({ id: 'e2', amount: 50, categoryId: 'P' }),
    row({ id: 'e3', amount: 30, categoryId: null }),
];
const EXPECTED = [
    ['P', 110],
    ['Q', 40],
    [null, 30],
];
describe('chart-aggregation', () => {
    it('split expense attributes by splits', () => {
        const t = (0, chart_aggregation_util_1.totalsByParentCategory)([FIXTURE[0]], [], () => null);
        expect([...t.entries()].sort()).toEqual([
            ['C', 60],
            ['Q', 40],
        ]);
    });
    it('subcategory rolls into its parent (parity fixture)', () => {
        const t = (0, chart_aggregation_util_1.totalsByParentCategory)(FIXTURE, [], parentOf);
        expect([...t.entries()].sort((a, b) => b[1] - a[1])).toEqual(EXPECTED);
    });
    it("refund nets in the refund's day and category", () => {
        const refund = {
            amount: 20,
            currencyCode: 'USD',
            date: d('2026-11-03'),
            refundOfExpense: FIXTURE[1],
        };
        expect((0, chart_aggregation_util_1.totalsByParentCategory)(FIXTURE, [refund], parentOf).get('P')).toBe(90);
        const days = (0, chart_aggregation_util_1.bucketByDay)([FIXTURE[1]], [refund], '2026-11-02', '2026-11-03');
        expect(days.get('2026-11-02')).toBe(50);
        expect(days.get('2026-11-03')).toBe(-20);
        const later = (0, chart_aggregation_util_1.bucketByDay)([FIXTURE[1], row({ id: 'z', amount: 70, date: d('2026-11-03') })], [refund], '2026-11-02', '2026-11-03');
        expect(later.get('2026-11-03')).toBe(50);
    });
    it('unknown-rate row is excluded and flags fxApproximate', () => {
        const eur = row({
            id: 'x',
            amount: 10,
            currencyCode: 'EUR',
            categorySplits: [{ categoryId: 'Q', amount: 10 }],
        });
        const res = (0, chart_aggregation_util_1.convertRows)([FIXTURE[1], eur], 'USD', { PLN: 4 });
        expect(res.fxApproximate).toBe(true);
        expect(res.rows.map((r) => r.id)).toEqual(['e2']);
    });
    it('converts amounts and splits with a known rate, no flag', () => {
        const pln = row({
            id: 'p',
            amount: 40,
            currencyCode: 'PLN',
            categorySplits: [{ categoryId: 'Q', amount: 40 }],
        });
        const res = (0, chart_aggregation_util_1.convertRows)([pln], 'USD', { PLN: 4 });
        expect(res.fxApproximate).toBe(false);
        expect(res.rows[0].amount).toBe(10);
        expect(res.rows[0].currencyCode).toBe('USD');
        expect(res.rows[0].categorySplits?.[0].amount).toBe(10);
    });
    it('bucketByDay fills empty days with 0', () => {
        const days = (0, chart_aggregation_util_1.bucketByDay)([FIXTURE[1]], [], '2026-11-01', '2026-11-04');
        expect([...days.entries()]).toEqual([
            ['2026-11-01', 0],
            ['2026-11-02', 50],
            ['2026-11-03', 0],
            ['2026-11-04', 0],
        ]);
    });
    it('dayKeyOf is the UTC date', () => {
        expect((0, chart_aggregation_util_1.dayKeyOf)(d('2026-11-02'))).toBe('2026-11-02');
    });
    it('topWithOther keeps 6 + Other summing to the total, pct integers summing to 100', () => {
        const totals = new Map([
            ['a', 100],
            ['b', 90],
            ['c', 80],
            ['d', 70],
            ['e', 60],
            ['f', 50],
            ['g', 25],
            ['h', 10],
        ]);
        const out = (0, chart_aggregation_util_1.topWithOther)(totals, (id) => String(id), 'Other');
        expect(out).toHaveLength(7);
        expect(out[6]).toMatchObject({ name: 'Other', amount: 35 });
        expect(out.reduce((s, x) => s + x.amount, 0)).toBe(485);
        expect(out.every((x) => Number.isInteger(x.pct))).toBe(true);
        expect(out.reduce((s, x) => s + x.pct, 0)).toBe(100);
    });
    it('topWithOther has no Other at or under max', () => {
        const out = (0, chart_aggregation_util_1.topWithOther)(new Map([
            ['a', 1],
            ['b', 1],
            ['c', 1],
        ]), (id) => String(id), 'Other');
        expect(out.map((x) => x.name)).toEqual(['a', 'b', 'c']);
        expect(out.reduce((s, x) => s + x.pct, 0)).toBe(100);
    });
    it('a refund exceeding its day is not clamped per bucket', () => {
        const refund = {
            amount: 80,
            currencyCode: 'USD',
            date: d('2026-11-03'),
            refundOfExpense: FIXTURE[1],
        };
        const days = (0, chart_aggregation_util_1.bucketByDay)([FIXTURE[1]], [refund], '2026-11-02', '2026-11-03');
        expect(days.get('2026-11-03')).toBe(-80);
    });
    it('keeps negative category entries; topWithOther rows reconcile with the netted total', () => {
        const refund = {
            amount: 70,
            currencyCode: 'USD',
            date: d('2026-11-03'),
            refundOfExpense: FIXTURE[2],
        };
        const t = (0, chart_aggregation_util_1.totalsByParentCategory)(FIXTURE, [refund], parentOf);
        expect(t.get(null)).toBe(-40);
        const rows = (0, chart_aggregation_util_1.topWithOther)(t, (id) => String(id), 'Other');
        expect(rows.map((r) => r.name)).toEqual(['P', 'Q']);
        const excludedNegatives = [...t.values()].filter((v) => v <= 0).reduce((a, b) => a + b, 0);
        const net = [...t.values()].reduce((a, b) => a + b, 0);
        expect(rows.reduce((s, r) => s + r.amount, 0) + excludedNegatives).toBe(net);
        expect(Math.max(0, net)).toBe(110);
    });
    it('a refund in another currency than its original only uses proportions', () => {
        const original = row({
            id: 'o',
            amount: 100,
            currencyCode: 'PLN',
            categorySplits: [
                { categoryId: 'Q', amount: 75 },
                { categoryId: 'P', amount: 25 },
            ],
        });
        const refund = {
            amount: 8,
            currencyCode: 'USD',
            date: d('2026-11-03'),
            refundOfExpense: original,
        };
        const t = (0, chart_aggregation_util_1.totalsByParentCategory)([], [refund], parentOf);
        expect(t.get('Q')).toBe(-6);
        expect(t.get('P')).toBe(-2);
    });
    it('resolves parents defensively (self-parent, 3-level chain)', () => {
        const map = { S: 'S', B: 'A', C: 'B' };
        const rows = [
            row({ id: '1', amount: 10, categoryId: 'S' }),
            row({ id: '2', amount: 20, categoryId: 'C' }),
            row({ id: '3', amount: 5, categoryId: 'B' }),
        ];
        const t = (0, chart_aggregation_util_1.totalsByParentCategory)(rows, [], (id) => map[id] ?? null);
        expect(t.get('S')).toBe(10);
        expect(t.get('C')).toBe(20);
        expect(t.get('A')).toBe(5);
    });
    it('daily totals match the mobile parity literal (no refunds)', () => {
        const rows = [
            row({ id: 'a', amount: 50, date: d('2026-11-02') }),
            row({ id: 'b', amount: 30, date: d('2026-11-02') }),
            row({ id: 'c', amount: 20, date: d('2026-11-04') }),
        ];
        expect([...(0, chart_aggregation_util_1.bucketByDay)(rows, [], '2026-11-02', '2026-11-04').entries()]).toEqual([
            ['2026-11-02', 80],
            ['2026-11-03', 0],
            ['2026-11-04', 20],
        ]);
    });
});
describe('monthlyIncomeExpense', () => {
    const wins = [
        { from: '2026-10-01', to: '2026-10-31' },
        { from: '2026-11-01', to: '2026-11-30' },
    ];
    it('sums income and expense per window and nets refunds from expenses in the refund month', () => {
        const out = (0, chart_aggregation_util_1.monthlyIncomeExpense)([row({ id: 'a', amount: 100, date: d('2026-10-05') }), row({ id: 'b', amount: 50, date: d('2026-11-02') })], [{ amount: 30, currencyCode: 'USD', date: d('2026-11-03'), refundOfExpense: null }], [
            { amount: 1000, date: d('2026-10-01') },
            { amount: 400, date: d('2026-11-30') },
        ], wins);
        expect(out).toEqual([
            { income: 1000, expense: 100 },
            { income: 400, expense: 20 },
        ]);
    });
    it('does not clamp a refund larger than the month spend (negative expense) and ignores rows outside every window', () => {
        const out = (0, chart_aggregation_util_1.monthlyIncomeExpense)([row({ id: 'a', amount: 10, date: d('2026-11-02') }), row({ id: 'z', amount: 99, date: d('2026-09-30') })], [{ amount: 40, currencyCode: 'USD', date: d('2026-11-03'), refundOfExpense: null }], [{ amount: 5, date: d('2026-12-01') }], wins);
        expect(out).toEqual([
            { income: 0, expense: 0 },
            { income: 0, expense: -30 },
        ]);
    });
});
describe('groupMerchantTotals', () => {
    it('groups by trim+lowercase, labels with the most common spelling, first seen wins a tie', () => {
        const g = (0, chart_aggregation_util_1.groupMerchantTotals)([
            { amount: 10, merchant: 'LIDL' },
            { amount: 20, merchant: 'Lidl' },
            { amount: 5, merchant: 'lidl ' },
            { amount: 1, merchant: ' Lidl' },
            { amount: 7, merchant: 'Zabka' },
            { amount: 3, merchant: 'ŻABKA' },
            { amount: 99, merchant: null },
        ]);
        expect(g.groups).toEqual([
            { key: 'lidl', merchant: 'Lidl', amount: 36 },
            { key: 'zabka', merchant: 'Zabka', amount: 7 },
            { key: 'żabka', merchant: 'ŻABKA', amount: 3 },
        ]);
        expect(g.noMerchantAmount).toBe(99);
    });
    it('rows with no or blank merchant go to noMerchantAmount', () => {
        const g = (0, chart_aggregation_util_1.groupMerchantTotals)([
            { amount: 10, merchant: null },
            { amount: 2.5, merchant: '   ' },
            { amount: 4 },
            { amount: 6, merchant: 'Shell' },
        ]);
        expect(g.groups).toEqual([{ key: 'shell', merchant: 'Shell', amount: 6 }]);
        expect(g.noMerchantAmount).toBe(16.5);
    });
});
describe('totalsByMember', () => {
    const r = (id, amount, userId, cur = 'USD') => ({
        id,
        amount,
        currencyCode: cur,
        date: d('2026-11-02'),
        categoryId: null,
        userId,
    });
    it('sums spend per payer and nets a refund against the ORIGINAL expense payer', () => {
        const refund = {
            amount: 20,
            currencyCode: 'USD',
            date: d('2026-11-03'),
            refundOfExpense: r('e1', 100, 'a'),
        };
        const m = (0, chart_aggregation_util_1.totalsByMember)([r('e1', 100, 'a'), r('e2', 50, 'b'), r('e3', 25, 'a')], [refund]);
        expect(m.get('a')).toBe(105);
        expect(m.get('b')).toBe(50);
    });
    it('keeps rows without a payer under the null key', () => {
        expect((0, chart_aggregation_util_1.totalsByMember)([r('e1', 10, null)], []).get(null)).toBe(10);
    });
});
//# sourceMappingURL=chart-aggregation.util.spec.js.map