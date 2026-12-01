"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
const ctx = { lang: 'en', currency: 'USD', locale: 'en-US', fxApproximate: false };
const fixtures = [
    {
        kind: 'spending_period',
        title: 't',
        total: 10,
        changePct: null,
        buckets: [{ label: '1', amount: 10, isToday: true }],
        average: 10,
        bucket: 'day',
        slotCount: 1,
    },
    {
        kind: 'month_vs_month',
        currentLabel: 'a',
        previousLabel: 'b',
        currentCumulative: [1, 2],
        previousCumulative: [1, 2, 3],
        dayOfMonth: 2,
        currentTotal: 2,
        previousToSameDay: 2,
    },
    { kind: 'by_category', title: 't', total: 1, rows: [{ name: 'a', amount: 1, pct: 100 }] },
    {
        kind: 'budgets',
        rows: [{ name: 'a', spent: 1, limit: 2, projected: 2, elapsedFraction: 0.5 }],
    },
    {
        kind: 'safe_to_spend',
        wallet: 1,
        obligations: 0,
        expectedIncome: 0,
        spendable: 1,
        perDay: 1,
        daysLeft: 1,
    },
    {
        kind: 'income_vs_expense',
        months: [{ label: 'Nov', income: 10, expense: 5, net: 5 }],
        net: 5,
    },
    {
        kind: 'top_merchants',
        title: 't',
        total: 1,
        rows: [{ name: 'a', amount: 1, pct: 100 }],
        noMerchantAmount: 0,
    },
    {
        kind: 'spending_calendar',
        title: 'Nov',
        total: 5,
        weekdayLabels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
        topWeekday: 0,
        topWeekdayName: 'Monday',
        topDayAmount: 5,
        weeks: [[{ day: 1, amount: 5 }, { day: 2, amount: null }, null, null, null, null, null]],
    },
    {
        kind: 'category_trends',
        total: 5,
        monthLabel: 'November',
        monthLabels: ['Oct', 'Nov'],
        rows: [{ name: 'a', points: [1, 5], latest: 5, changePct: 400 }],
    },
    {
        kind: 'upcoming_charges',
        total: 5,
        rows: [{ date: '2026-12-01', dateLabel: '1 Dec', name: 'a', amount: 5, source: 'subscription' }],
        moreCount: 0,
    },
    {
        kind: 'member_split',
        title: 'Nov',
        total: 5,
        rows: [{ name: 'a', amount: 5, pct: 100 }],
    },
    {
        kind: 'goals_debts',
        goals: [{ name: 'g', current: 1, target: 2, pct: 50 }],
        debts: null,
    },
];
describe('buildChartSvg', () => {
    it.each(fixtures.map((f) => [f.kind, f]))('dispatches %s', (_k, f) => {
        const svg = (0, index_1.buildChartSvg)(f, ctx);
        expect(svg.startsWith('<svg')).toBe(true);
        expect(svg.endsWith('</svg>')).toBe(true);
    });
});
//# sourceMappingURL=index.spec.js.map