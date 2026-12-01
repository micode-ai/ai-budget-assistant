"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_data_service_1 = require("./chart-data.service");
const NOW = new Date('2026-11-15T12:00:00Z');
function make(opts = {}) {
    const expenseFindMany = jest.fn(async (args) => {
        if (args.where.isRecurring)
            return opts.recurring ?? [];
        const { gte, lte } = args.where.date;
        return (opts.expenses ?? []).filter((e) => e.date >= gte && e.date <= lte);
    });
    const prisma = {
        expense: {
            findMany: expenseFindMany,
            findFirst: jest.fn(async () => {
                const ds = (opts.expenses ?? []).map((e) => e.date.getTime());
                return ds.length ? { date: new Date(Math.min(...ds)) } : null;
            }),
        },
        income: {
            findMany: jest.fn(async (args) => {
                const { gte, lte } = args.where.date;
                const src = args.where.refundOfExpenseId ? (opts.refunds ?? []) : (opts.incomes ?? []);
                return src.filter((e) => e.date >= gte && e.date <= lte);
            }),
            findFirst: jest.fn(async () => {
                const ds = (opts.incomes ?? []).map((e) => e.date.getTime());
                return ds.length ? { date: new Date(Math.min(...ds)) } : null;
            }),
        },
        category: { findMany: jest.fn(async () => opts.categories ?? []) },
        userSubscription: { findMany: jest.fn(async () => opts.subscriptions ?? []) },
        account: { findUnique: jest.fn(async () => ({ type: opts.accountType ?? 'personal' })) },
        accountMember: { findMany: jest.fn(async () => opts.members ?? []) },
        savingsGoal: { findMany: jest.fn(async () => opts.goals ?? []) },
    };
    const debts = {
        getDebtSummary: jest.fn(async () => opts.debtSummary ?? { lent: [], borrowed: [] }),
    };
    const budgets = {
        getAccountAnchorDay: jest.fn(async () => null),
        findAll: jest.fn(async () => opts.budgets ?? []),
        getProgress: jest.fn(async (_a, id) => opts.progress?.[id]),
    };
    const sts = { compute: jest.fn(async () => opts.sts) };
    const fx = { getRates: jest.fn(async () => ({ rates: { PLN: 1, EUR: 0.25 } })) };
    return {
        svc: new chart_data_service_1.ChartDataService(prisma, budgets, sts, fx, debts),
        prisma,
        budgets,
        sts,
        expenseFindMany,
    };
}
const base = {
    accountId: 'acc1',
    userId: 'u1',
    currency: 'PLN',
    lang: 'en',
    timezone: 'UTC',
    encryptionTier: 0,
};
const req = (type, period = 'this_month') => ({ type, period });
const exp = (id, date, amount, categoryId = null, currencyCode = 'PLN') => ({
    id,
    amount,
    currencyCode,
    date: new Date(`${date}T00:00:00Z`),
    categoryId,
    categorySplits: [],
});
describe('ChartDataService', () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(NOW);
    });
    afterEach(() => jest.useRealTimers());
    it.each([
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
    ])('encryptionTier 2 refuses %s with encrypted_full', async (type) => {
        const { svc, prisma } = make();
        await expect(svc.load({ ...base, encryptionTier: 2, req: req(type) })).resolves.toEqual({
            refusal: 'encrypted_full',
        });
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
    it('encryptionTier 1 refuses by_category and budgets but draws spending_period', async () => {
        const { svc } = make({ expenses: [exp('e1', '2026-11-05', 40)] });
        await expect(svc.load({ ...base, encryptionTier: 1, req: req('by_category') })).resolves.toEqual({ refusal: 'encrypted_names' });
        await expect(svc.load({ ...base, encryptionTier: 1, req: req('budgets') })).resolves.toEqual({
            refusal: 'encrypted_names',
        });
        const r = await svc.load({ ...base, encryptionTier: 1, req: req('spending_period') });
        expect(r.data.kind).toBe('spending_period');
    });
    it('no rows -> no_data for the period charts', async () => {
        const { svc } = make();
        for (const t of ['spending_period', 'month_vs_month', 'by_category']) {
            await expect(svc.load({ ...base, req: req(t) })).resolves.toEqual({ refusal: 'no_data' });
        }
    });
    it('safe_to_spend with walletBalanceUnset -> balance_unset', async () => {
        const { svc } = make({ sts: { walletBalanceUnset: true, breakdown: {}, daysRemaining: 3 } });
        await expect(svc.load({ ...base, req: req('safe_to_spend') })).resolves.toEqual({
            refusal: 'balance_unset',
        });
    });
    it('safe_to_spend maps the breakdown', async () => {
        const { svc, sts } = make({
            sts: {
                safeToSpendToday: 50,
                projectedAvailable: 1025,
                daysRemaining: 8,
                fxApproximate: true,
                breakdown: {
                    walletBalance: 1000,
                    expectedIncome: 200,
                    upcomingSubscriptions: 100,
                    upcomingRecurring: 50,
                    goalContributions: 25,
                    buffer: 5,
                },
            },
        });
        const r = await svc.load({ ...base, req: req('safe_to_spend') });
        expect(sts.compute).toHaveBeenCalledWith('acc1', 'u1', 'PLN');
        expect(r).toEqual({
            data: {
                kind: 'safe_to_spend',
                wallet: 1000,
                obligations: 175,
                expectedIncome: 200,
                spendable: 1025,
                perDay: 50,
                daysLeft: 8,
            },
            fxApproximate: true,
        });
    });
    it('the expense where filters accountId and excludes deleted, planned and split receivables', async () => {
        const { svc, expenseFindMany } = make({ expenses: [exp('e1', '2026-11-05', 40)] });
        await svc.load({ ...base, req: req('spending_period') });
        const where = expenseFindMany.mock.calls[0][0].where;
        expect(where).toMatchObject({
            accountId: 'acc1',
            isDeleted: false,
            isPlanned: false,
            isSplitReceivable: false,
        });
    });
    it('spending_period compares the same elapsed days of the previous window', async () => {
        const { svc } = make({
            expenses: [
                exp('a', '2026-11-03', 150),
                exp('b', '2026-10-03', 100),
                exp('c', '2026-10-25', 999),
            ],
        });
        const r = await svc.load({ ...base, req: req('spending_period') });
        expect(r.data.total).toBe(150);
        expect(r.data.changePct).toBe(50);
        expect(r.data.average).toBe(10);
        expect(r.data.bucket).toBe('day');
        expect(r.data.buckets.find((b) => b.isToday).label).toBe('15');
        expect(r.fxApproximate).toBe(false);
    });
    it('changePct is null without previous spend; foreign rows with no rate are excluded and flagged', async () => {
        const { svc } = make({
            expenses: [exp('a', '2026-11-03', 150), exp('b', '2026-11-04', 10, null, 'XYZ')],
        });
        const r = await svc.load({ ...base, req: req('spending_period') });
        expect(r.data.changePct).toBeNull();
        expect(r.data.total).toBe(150);
        expect(r.fxApproximate).toBe(true);
    });
    it('converts foreign currency rows (1 PLN = 0.25 EUR)', async () => {
        const { svc } = make({ expenses: [exp('a', '2026-11-03', 10, null, 'EUR')] });
        const r = await svc.load({ ...base, req: req('spending_period') });
        expect(r.data.total).toBe(40);
    });
    it('last_3_months draws week buckets', async () => {
        const { svc } = make({ expenses: [exp('a', '2026-10-03', 150)] });
        const r = await svc.load({ ...base, req: req('spending_period', 'last_3_months') });
        expect(r.data.bucket).toBe('week');
        expect(r.data.total).toBe(150);
    });
    it('by_category rolls children into parents, nets refunds, caps at 6 + Other', async () => {
        const categories = [
            { id: 'P', name: 'Food', parentId: null },
            { id: 'C', name: 'Cafe', parentId: 'P' },
            ...['A', 'B', 'D', 'E', 'F', 'G', 'H'].map((id) => ({
                id,
                name: `Cat${id}`,
                parentId: null,
            })),
        ];
        const expenses = [
            exp('1', '2026-11-02', 100, 'P'),
            exp('2', '2026-11-02', 50, 'C'),
            exp('3', '2026-11-03', 90, 'A'),
            exp('4', '2026-11-03', 80, 'B'),
            exp('5', '2026-11-03', 70, 'D'),
            exp('6', '2026-11-03', 60, 'E'),
            exp('7', '2026-11-03', 50, 'F'),
            exp('8', '2026-11-03', 40, 'G'),
            exp('9', '2026-11-03', 30, 'H'),
            exp('10', '2026-11-04', 20, null),
        ];
        const refunds = [
            {
                amount: 30,
                currencyCode: 'PLN',
                date: new Date('2026-11-05T00:00:00Z'),
                refundOfExpense: { amount: 100, categoryId: 'P', categorySplits: [] },
            },
        ];
        const { svc } = make({ expenses, categories, refunds });
        const r = await svc.load({ ...base, req: req('by_category') });
        expect(r.data.kind).toBe('by_category');
        expect(r.data.rows[0]).toMatchObject({ name: 'Food', amount: 120 });
        expect(r.data.rows).toHaveLength(7);
        expect(r.data.rows[6].name).toBe('Other');
        expect(r.data.total).toBe(150 + 90 + 80 + 70 + 60 + 50 + 40 + 30 + 20 - 30);
        expect(r.data.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
    });
    it('month_vs_month builds cumulative series and previousToSameDay', async () => {
        const { svc } = make({
            expenses: [
                exp('a', '2026-11-02', 10),
                exp('b', '2026-11-04', 20),
                exp('c', '2026-10-02', 5),
                exp('d', '2026-10-20', 100),
            ],
        });
        const r = await svc.load({ ...base, req: req('month_vs_month') });
        expect(r.data.dayOfMonth).toBe(15);
        expect(r.data.currentCumulative).toHaveLength(15);
        expect(r.data.currentCumulative[1]).toBe(10);
        expect(r.data.currentCumulative[14]).toBe(30);
        expect(r.data.currentTotal).toBe(30);
        expect(r.data.previousCumulative).toHaveLength(31);
        expect(r.data.previousToSameDay).toBe(5);
        expect(r.data.currentLabel).toBe('November');
        expect(r.data.previousLabel).toBe('October');
    });
    it('budgets maps getProgress and projection, most-used first, at most 6 rows', async () => {
        const budgets = Array.from({ length: 8 }, (_, i) => ({
            id: `b${i}`,
            name: `B${i}`,
            amount: 100,
            currencyCode: 'PLN',
        }));
        const progress = {};
        budgets.forEach((b, i) => {
            progress[b.id] = {
                spent: i * 10,
                projectedTotal: i * 20,
                periodStart: new Date('2026-11-01T00:00:00Z'),
                periodEnd: new Date('2026-11-30T23:59:59Z'),
            };
        });
        const { svc } = make({ budgets, progress });
        const r = await svc.load({ ...base, req: req('budgets') });
        expect(r.data.rows).toHaveLength(6);
        expect(r.data.rows[0]).toMatchObject({ name: 'B7', spent: 70, limit: 100, projected: 140 });
        expect(r.data.rows[0].elapsedFraction).toBeGreaterThan(0.4);
        expect(r.data.rows[0].elapsedFraction).toBeLessThan(0.6);
    });
    it('budgets with none -> no_data', async () => {
        const { svc } = make();
        await expect(svc.load({ ...base, req: req('budgets') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('draws no future days: running month ends at today, running week ends at today', async () => {
        const { svc } = make({ expenses: [exp('a', '2026-11-03', 150), exp('w', '2026-11-10', 20)] });
        const m = await svc.load({ ...base, req: req('spending_period') });
        expect(m.data.buckets).toHaveLength(15);
        expect(m.data.buckets[14].isToday).toBe(true);
        const wk = await svc.load({ ...base, req: req('spending_period', 'this_week') });
        expect(wk.data.buckets).toHaveLength(7);
        expect(wk.data.buckets[6].isToday).toBe(true);
    });
    it('a running week stops at today (Wednesday)', async () => {
        jest.setSystemTime(new Date('2026-11-11T12:00:00Z'));
        const { svc } = make({ expenses: [exp('a', '2026-11-10', 50)] });
        const wk = await svc.load({ ...base, req: req('spending_period', 'this_week') });
        expect(wk.data.buckets).toHaveLength(3);
        expect(wk.data.buckets[2].isToday).toBe(true);
    });
    it('last_3_months draws no future weeks', async () => {
        const { svc } = make({ expenses: [exp('a', '2026-10-03', 150)] });
        const r = await svc.load({ ...base, req: req('spending_period', 'last_3_months') });
        expect(r.data.buckets).toHaveLength(11);
        expect(r.data.buckets[10].isToday).toBe(true);
    });
    it('budgets skips a budget whose getProgress rejects and still draws the rest', async () => {
        const budgets = [
            { id: 'ok', name: 'Ok', amount: 100, currencyCode: 'PLN' },
            { id: 'bad', name: 'Bad', amount: 100, currencyCode: 'PLN' },
        ];
        const progress = {
            ok: {
                spent: 10,
                projectedTotal: 20,
                periodStart: new Date('2026-11-01T00:00:00Z'),
                periodEnd: new Date('2026-11-30T23:59:59Z'),
            },
        };
        const m = make({ budgets, progress });
        m.budgets.getProgress.mockImplementation(async (_a, id) => {
            if (id === 'bad')
                throw new Error('boom');
            return progress[id];
        });
        const r = await m.svc.load({ ...base, req: req('budgets') });
        expect(r.data.rows.map((x) => x.name)).toEqual(['Ok']);
        m.budgets.getProgress.mockRejectedValue(new Error('boom'));
        await expect(m.svc.load({ ...base, req: req('budgets') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('month_vs_month refuses no_data when every row lacks a rate', async () => {
        const { svc } = make({ expenses: [exp('a', '2026-11-03', 10, null, 'XYZ')] });
        await expect(svc.load({ ...base, req: req('month_vs_month') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('by_category refuses no_data when refunds net the window to zero', async () => {
        const refunds = [
            {
                amount: 100,
                currencyCode: 'PLN',
                date: new Date('2026-11-05T00:00:00Z'),
                refundOfExpense: { amount: 100, categoryId: 'P', categorySplits: [] },
            },
        ];
        const { svc } = make({
            expenses: [exp('1', '2026-11-02', 100, 'P')],
            refunds,
            categories: [{ id: 'P', name: 'Food', parentId: null }],
        });
        await expect(svc.load({ ...base, req: req('by_category') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('safe_to_spend obligations exclude the buffer, so wallet - obligations + income = spendable', async () => {
        const { svc } = make({
            sts: {
                safeToSpendToday: 10,
                projectedAvailable: 1025,
                daysRemaining: 8,
                breakdown: { walletBalance: 1000, expectedIncome: 200, upcomingSubscriptions: 100, upcomingRecurring: 50, goalContributions: 25, buffer: 500 },
            },
        });
        const r = await svc.load({ ...base, req: req('safe_to_spend') });
        expect(r.data.wallet - r.data.obligations + r.data.expectedIncome).toBe(r.data.spendable);
    });
    describe('spending_period slots cover the full window', () => {
        const e = [exp('a', '2026-11-01', 40)];
        it('day 1 of the month: 30 slots, 1 bar', async () => {
            jest.setSystemTime(new Date('2026-11-01T12:00:00Z'));
            const { svc } = make({ expenses: e });
            const r = await svc.load({ ...base, req: req('spending_period') });
            expect(r.data.slotCount).toBe(30);
            expect(r.data.buckets).toHaveLength(1);
            expect(r.data.slotLabels).toHaveLength(30);
            expect(r.data.slotLabels[29]).toBe('30');
        });
        it('Monday: 7 slots, 1 bar', async () => {
            jest.setSystemTime(new Date('2026-11-09T12:00:00Z'));
            const { svc } = make({ expenses: [exp('a', '2026-11-09', 40)] });
            const r = await svc.load({ ...base, req: req('spending_period', 'this_week') });
            expect(r.data.slotCount).toBe(7);
            expect(r.data.buckets).toHaveLength(1);
        });
        it('mid-month: 30 slots, 15 bars', async () => {
            const { svc } = make({ expenses: e });
            const r = await svc.load({ ...base, req: req('spending_period') });
            expect(r.data.slotCount).toBe(30);
            expect(r.data.buckets).toHaveLength(15);
        });
        it('last_3_months: week slots for the whole window', async () => {
            const { svc } = make({ expenses: [exp('a', '2026-10-03', 150)] });
            const r = await svc.load({ ...base, req: req('spending_period', 'last_3_months') });
            expect(r.data.slotCount).toBe(14);
        });
    });
    it('a 400-day custom range is bucketed by month with localised month labels', async () => {
        const { svc } = make({ expenses: [exp('a', '2025-12-20', 100), exp('b', '2026-06-10', 50)] });
        const r = await svc.load({
            ...base,
            lang: 'pl',
            req: { type: 'spending_period', period: 'custom', startDate: '2025-10-01', endDate: '2026-11-04' },
        });
        expect(r.data.bucket).toBe('month');
        expect(r.data.slotCount).toBe(14);
        expect(r.data.buckets).toHaveLength(14);
        expect(r.data.total).toBe(150);
        expect(r.data.buckets[0].label).toMatch(/paź/);
        expect(r.data.buckets[13].isToday).toBe(true);
    });
    it('a custom title carries the year only when the range is not entirely in the current year', async () => {
        const inYear = make({ expenses: [exp('a', '2026-11-03', 10)] });
        const a = await inYear.svc.load({ ...base, req: { type: 'spending_period', period: 'custom', startDate: '2026-11-01', endDate: '2026-11-10' } });
        expect(a.data.title).not.toMatch(/20\d\d/);
        const across = make({ expenses: [exp('a', '2025-12-28', 10)] });
        const b = await across.svc.load({ ...base, req: { type: 'spending_period', period: 'custom', startDate: '2025-12-20', endDate: '2026-01-05' } });
        expect(b.data.title).toContain('2025');
        expect(b.data.title).toContain('2026');
    });
});
const inc = (id, date, amount, currencyCode = 'PLN') => ({
    id,
    amount,
    currencyCode,
    date: new Date(`${date}T00:00:00Z`),
});
const mexp = (id, date, amount, merchant, currencyCode = 'PLN') => ({ ...exp(id, date, amount, null, currencyCode), merchant });
describe('ChartDataService income_vs_expense', () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(NOW);
    });
    afterEach(() => jest.useRealTimers());
    it('works at encryptionTier 1 (no names involved)', async () => {
        const { svc } = make({ incomes: [inc('i1', '2026-11-02', 100)] });
        const r = await svc.load({ ...base, encryptionTier: 1, req: req('income_vs_expense') });
        expect(r.data.kind).toBe('income_vs_expense');
    });
    it('draws six months oldest first with net per month and the 6-month net', async () => {
        const { svc } = make({
            expenses: [
                exp('e0', '2026-06-10', 300),
                exp('e1', '2026-10-10', 500),
                exp('e2', '2026-11-05', 200),
            ],
            incomes: [
                inc('i0', '2026-06-01', 1000),
                inc('i1', '2026-10-01', 400),
                inc('i2', '2026-11-01', 900),
            ],
        });
        const r = await svc.load({ ...base, req: req('income_vs_expense', 'last_month') });
        expect(r.fxApproximate).toBe(false);
        expect(r.data.months).toHaveLength(6);
        expect(r.data.months.map((m) => m.label)).toEqual([
            'Jun',
            'Jul',
            'Aug',
            'Sep',
            'Oct',
            'Nov',
        ]);
        expect(r.data.months[0]).toMatchObject({ income: 1000, expense: 300, net: 700 });
        expect(r.data.months[1]).toMatchObject({ income: 0, expense: 0, net: 0 });
        expect(r.data.months[4]).toMatchObject({ income: 400, expense: 500, net: -100 });
        expect(r.data.months[5]).toMatchObject({ income: 900, expense: 200, net: 700 });
        expect(r.data.net).toBe(1300);
    });
    it('ignores the period (same result for any period)', async () => {
        const { svc } = make({ incomes: [inc('i2', '2026-11-01', 900)] });
        const a = await svc.load({ ...base, req: req('income_vs_expense', 'this_week') });
        const b = await svc.load({ ...base, req: req('income_vs_expense', 'last_3_months') });
        expect(a).toEqual(b);
    });
    it('does not draw months before the first transaction; the current month has elapsed days only', async () => {
        const { svc, expenseFindMany, prisma } = make({
            expenses: [exp('e1', '2026-10-10', 50), exp('e2', '2026-11-05', 20)],
            incomes: [inc('i1', '2026-11-01', 5)],
        });
        const r = await svc.load({ ...base, req: req('income_vs_expense') });
        expect(r.data.months.map((m) => m.label)).toEqual(['Oct', 'Nov']);
        const upper = expenseFindMany.mock.calls[0][0].where.date.lte;
        expect(upper.toISOString().slice(0, 10)).toBe('2026-11-15');
        for (const c of prisma.income.findMany.mock.calls) {
            expect(c[0].where.date.lte.toISOString().slice(0, 10)).toBe('2026-11-15');
        }
        expect(r.data.months[0].expense).toBe(50);
        expect(r.data.months[1]).toMatchObject({ income: 5, expense: 20 });
    });
    it('all six months empty -> no_data', async () => {
        const { svc } = make();
        await expect(svc.load({ ...base, req: req('income_vs_expense') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('income query excludes deleted, split receivables and linked refunds (a refund is never income)', async () => {
        const { svc, prisma } = make({ incomes: [inc('i1', '2026-11-02', 10)] });
        await svc.load({ ...base, req: req('income_vs_expense') });
        const incomeWhere = prisma.income.findMany.mock.calls
            .map((c) => c[0].where)
            .find((w) => !w.refundOfExpenseId);
        expect(incomeWhere).toMatchObject({
            accountId: 'acc1',
            isDeleted: false,
            isSplitReceivable: false,
            AND: [{ OR: [{ refundOfExpenseId: null }, { refundOfExpense: { isDeleted: true } }] }],
        });
        expect(incomeWhere).not.toHaveProperty('isDebt');
    });
    it('a refund larger than the month spend keeps its excess in the net (bar drawn at 0, not below)', async () => {
        const { svc } = make({
            expenses: [exp('e1', '2026-11-02', 10)],
            refunds: [
                { amount: 40, currencyCode: 'PLN', date: new Date('2026-11-04T00:00:00Z'), refundOfExpense: null },
            ],
        });
        const r = await svc.load({ ...base, req: req('income_vs_expense') });
        const nov = r.data.months[r.data.months.length - 1];
        expect(nov).toMatchObject({ income: 0, expense: 0, net: 30 });
        expect(r.data.net).toBe(30);
    });
    it('a linked refund nets the expense in its own month instead of counting as income', async () => {
        const { svc } = make({
            expenses: [exp('e1', '2026-11-02', 100)],
            refunds: [
                {
                    amount: 30,
                    currencyCode: 'PLN',
                    date: new Date('2026-11-04T00:00:00Z'),
                    refundOfExpense: null,
                },
            ],
        });
        const r = await svc.load({ ...base, req: req('income_vs_expense') });
        expect(r.data.months[r.data.months.length - 1]).toMatchObject({ income: 0, expense: 70 });
    });
    it('income in one currency and expense in another with no rate: excluded and flagged, never summed unconverted', async () => {
        const { svc } = make({
            expenses: [exp('e1', '2026-11-02', 500, null, 'GBP'), exp('e2', '2026-11-03', 40)],
            incomes: [inc('i1', '2026-11-01', 1000)],
        });
        const r = await svc.load({ ...base, req: req('income_vs_expense') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.months[r.data.months.length - 1]).toMatchObject({ income: 1000, expense: 40 });
    });
    it('an income with no rate is excluded and flagged; every row dropped -> no_data', async () => {
        const { svc } = make({ incomes: [inc('i1', '2026-11-01', 1000, 'GBP')] });
        await expect(svc.load({ ...base, req: req('income_vs_expense') })).resolves.toEqual({
            refusal: 'no_data',
        });
        const mixed = make({
            incomes: [inc('i1', '2026-11-01', 1000, 'GBP'), inc('i2', '2026-11-02', 50)],
        });
        const r = await mixed.svc.load({ ...base, req: req('income_vs_expense') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.months[r.data.months.length - 1].income).toBe(50);
    });
});
describe('ChartDataService top_merchants', () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(NOW);
    });
    afterEach(() => jest.useRealTimers());
    it('is refused at encryptionTier 1 with encrypted_names', async () => {
        const { svc, expenseFindMany } = make({ expenses: [mexp('e1', '2026-11-05', 40, 'Lidl')] });
        await expect(svc.load({ ...base, encryptionTier: 1, req: req('top_merchants') })).resolves.toEqual({ refusal: 'encrypted_names' });
        expect(expenseFindMany).not.toHaveBeenCalled();
    });
    it('Lidl / LIDL / "lidl " is one row labelled with the most common spelling', async () => {
        const { svc } = make({
            expenses: [
                mexp('e1', '2026-11-02', 10, 'LIDL'),
                mexp('e2', '2026-11-03', 20, 'Lidl'),
                mexp('e3', '2026-11-04', 30, 'Lidl'),
                mexp('e4', '2026-11-05', 5, 'lidl '),
                mexp('e5', '2026-11-06', 15, 'Shell'),
            ],
        });
        const r = await svc.load({ ...base, req: req('top_merchants') });
        expect(r.data.kind).toBe('top_merchants');
        expect(r.data.rows.map((x) => [x.name, x.amount])).toEqual([
            ['Lidl', 65],
            ['Shell', 15],
        ]);
        expect(r.data.total).toBe(80);
        expect(r.data.noMerchantAmount).toBe(0);
    });
    it('keeps no-merchant spend out of the ranking and the headline, reported as noMerchantAmount', async () => {
        const { svc } = make({
            expenses: [
                mexp('e1', '2026-11-02', 40, 'Lidl'),
                mexp('e2', '2026-11-03', 25, null),
                mexp('e3', '2026-11-04', 5, '  '),
            ],
        });
        const r = await svc.load({ ...base, req: req('top_merchants') });
        expect(r.data.total).toBe(40);
        expect(r.data.noMerchantAmount).toBe(30);
        expect(r.data.rows).toHaveLength(1);
    });
    it('all spend without merchants -> no_data (not a chart with only a footnote)', async () => {
        const { svc } = make({
            expenses: [mexp('e1', '2026-11-02', 40, null), mexp('e2', '2026-11-03', 25, '')],
        });
        await expect(svc.load({ ...base, req: req('top_merchants') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('no rows at all -> no_data', async () => {
        const { svc } = make();
        await expect(svc.load({ ...base, req: req('top_merchants') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('caps at 6 + Other (7 rows), percentages sum to 100', async () => {
        const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        const { svc } = make({
            expenses: names.map((n, i) => mexp(`e${i}`, '2026-11-02', 100 - i * 5, n)),
        });
        const r = await svc.load({ ...base, req: req('top_merchants') });
        expect(r.data.rows).toHaveLength(7);
        expect(r.data.rows[6].name).toBe('Other');
        expect(r.data.rows.reduce((s, x) => s + x.pct, 0)).toBe(100);
    });
    it('honours the period (last_month) and the expense exclusions in the where', async () => {
        const { svc, expenseFindMany } = make({
            expenses: [mexp('o', '2026-10-10', 70, 'Biedronka'), mexp('n', '2026-11-10', 30, 'Lidl')],
        });
        const r = await svc.load({ ...base, req: req('top_merchants', 'last_month') });
        expect(r.data.rows.map((x) => x.name)).toEqual(['Biedronka']);
        expect(expenseFindMany.mock.calls[0][0].where).toMatchObject({
            accountId: 'acc1',
            isDeleted: false,
            isPlanned: false,
            isSplitReceivable: false,
        });
        expect(expenseFindMany.mock.calls[0][0].select.merchant).toBe(true);
    });
    it('converts foreign rows; a row with no rate is excluded and flagged', async () => {
        const { svc } = make({
            expenses: [
                mexp('e1', '2026-11-02', 25, 'Lidl', 'EUR'),
                mexp('e2', '2026-11-03', 999, 'Lidl', 'GBP'),
            ],
        });
        const r = await svc.load({ ...base, req: req('top_merchants') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.rows).toEqual([{ name: 'Lidl', amount: 100, pct: 100 }]);
    });
    it('leaves name sanitising to the template (names pass through untouched)', async () => {
        const { svc } = make({ expenses: [mexp('e1', '2026-11-02', 10, '🍕 Pizza')] });
        const r = await svc.load({ ...base, req: req('top_merchants') });
        expect(r.data.rows[0].name).toBe('🍕 Pizza');
    });
});
describe('ChartDataService spending_calendar', () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(NOW);
    });
    afterEach(() => jest.useRealTimers());
    const cells = (r) => r.data.weeks.flat().filter(Boolean);
    it('lays the month out as Monday-first weeks; days outside the month are null', async () => {
        const { svc } = make({ expenses: [exp('e1', '2026-11-01', 10), exp('e2', '2026-11-02', 20)] });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        expect(r.data.kind).toBe('spending_calendar');
        expect(r.data.weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
        expect(r.data.weeks[0][6]).toMatchObject({ day: 1, amount: 10 });
        expect(r.data.weeks[1][0]).toMatchObject({ day: 2, amount: 20 });
        expect(r.data.weeks).toHaveLength(6);
        expect(r.data.total).toBe(30);
        expect(r.data.title).toMatch(/November 2026/);
    });
    it('never gives a future day an amount: days after today are null, not 0', async () => {
        const { svc } = make({ expenses: [exp('e1', '2026-11-03', 10)] });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        const list = cells(r);
        expect(list).toHaveLength(30);
        for (const c of list) {
            if (c.day <= 15)
                expect(typeof c.amount).toBe('number');
            else
                expect(c.amount).toBeNull();
        }
        expect(list.find((c) => c.day === 15).amount).toBe(0);
    });
    it('does not read or count a row dated after today', async () => {
        const { svc, expenseFindMany } = make({
            expenses: [exp('e1', '2026-11-03', 10), exp('e2', '2026-11-20', 500)],
        });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        expect(r.data.total).toBe(10);
        expect(expenseFindMany.mock.calls[0][0].where.date.lte).toEqual(new Date('2026-11-15T00:00:00Z'));
    });
    it('last_month is fully elapsed (no null cells); other periods map to this_month', async () => {
        const { svc } = make({ expenses: [exp('e1', '2026-10-31', 10), exp('e2', '2026-11-03', 5)] });
        const last = await svc.load({ ...base, req: req('spending_calendar', 'last_month') });
        expect(cells(last)).toHaveLength(31);
        expect(cells(last).every((c) => c.amount !== null)).toBe(true);
        expect(last.data.total).toBe(10);
        const three = await svc.load({ ...base, req: req('spending_calendar', 'last_3_months') });
        expect(three.data.total).toBe(5);
        expect(cells(three)).toHaveLength(30);
    });
    it('picks the weekday with the most spend and the single top day', async () => {
        const { svc } = make({
            expenses: [
                exp('e1', '2026-11-07', 40),
                exp('e2', '2026-11-14', 30),
                exp('e3', '2026-11-09', 60),
            ],
        });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        expect(r.data.topWeekday).toBe(5);
        expect(r.data.topWeekdayName).toBe('Saturday');
        expect(r.data.topDayAmount).toBe(60);
        expect(r.data.weekdayLabels).toHaveLength(7);
        expect(r.data.weekdayLabels[0]).toMatch(/^Mon/);
    });
    it('ranks the weekday by average per occurrence, not by sum', async () => {
        const { svc } = make({ expenses: [exp('e1', '2026-11-08', 90), exp('e2', '2026-11-09', 70)] });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        expect(r.data.topWeekday).toBe(0);
        expect(r.data.topWeekdayName).toBe('Monday');
    });
    it('nets refunds per day and a net-negative day is not drawn as spend', async () => {
        const { svc } = make({
            expenses: [exp('e1', '2026-11-02', 100), exp('e2', '2026-11-03', 10)],
            refunds: [
                {
                    amount: 30,
                    currencyCode: 'PLN',
                    date: new Date('2026-11-02T00:00:00Z'),
                    refundOfExpense: null,
                },
                {
                    amount: 25,
                    currencyCode: 'PLN',
                    date: new Date('2026-11-03T00:00:00Z'),
                    refundOfExpense: null,
                },
            ],
        });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        const byDay = new Map(cells(r).map((c) => [c.day, c.amount]));
        expect(byDay.get(2)).toBe(70);
        expect(byDay.get(3)).toBe(0);
        expect(r.data.total).toBe(55);
    });
    it('no spend in the month -> no_data (also when the only rows lack an exchange rate)', async () => {
        await expect(make().svc.load({ ...base, req: req('spending_calendar') })).resolves.toEqual({
            refusal: 'no_data',
        });
        const { svc } = make({ expenses: [exp('e1', '2026-11-02', 50, null, 'GBP')] });
        await expect(svc.load({ ...base, req: req('spending_calendar') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('flags fxApproximate and converts a known currency', async () => {
        const { svc } = make({
            expenses: [exp('e1', '2026-11-02', 10, null, 'EUR'), exp('e2', '2026-11-03', 5, null, 'GBP')],
        });
        const r = await svc.load({ ...base, req: req('spending_calendar') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.total).toBe(40);
    });
    it('works at encryptionTier 1 (no names are drawn), is refused at tier 2', async () => {
        const { svc } = make({ expenses: [exp('e1', '2026-11-02', 10)] });
        const ok = await svc.load({ ...base, encryptionTier: 1, req: req('spending_calendar') });
        expect(ok.data.kind).toBe('spending_calendar');
        await expect(svc.load({ ...base, encryptionTier: 2, req: req('spending_calendar') })).resolves.toEqual({ refusal: 'encrypted_full' });
    });
});
describe('ChartDataService category_trends', () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(NOW);
    });
    afterEach(() => jest.useRealTimers());
    const cats = [
        { id: 'food', name: 'Food', parentId: null },
        { id: 'shop', name: 'Groceries', parentId: 'food' },
        { id: 'car', name: 'Car', parentId: null },
        { id: 'fun', name: 'Fun', parentId: null },
    ];
    it('is refused at encryptionTier 1 with encrypted_names, before any query', async () => {
        const { svc, expenseFindMany } = make({
            expenses: [exp('e1', '2026-11-05', 40, 'food')],
            categories: cats,
        });
        await expect(svc.load({ ...base, encryptionTier: 1, req: req('category_trends') })).resolves.toEqual({ refusal: 'encrypted_names' });
        expect(expenseFindMany).not.toHaveBeenCalled();
    });
    it('draws 6 points per category, latest amount and change vs the earlier average', async () => {
        const { svc } = make({
            categories: cats,
            expenses: [
                exp('a1', '2026-06-10', 50, 'car'),
                exp('a2', '2026-07-10', 100, 'food'),
                exp('a3', '2026-08-10', 100, 'food'),
                exp('a4', '2026-09-10', 100, 'food'),
                exp('a5', '2026-10-10', 100, 'food'),
                exp('a6', '2026-11-10', 118, 'shop'),
                exp('a7', '2026-11-11', 20, 'car'),
            ],
        });
        const r = await svc.load({ ...base, req: req('category_trends') });
        expect(r.data.kind).toBe('category_trends');
        expect(r.data.monthLabels).toEqual(['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']);
        const food = r.data.rows.find((x) => x.name === 'Food');
        expect(food.points).toEqual([0, 100, 100, 100, 100, 118]);
        expect(food.latest).toBe(118);
        expect(food.changePct).toBe(48);
        const car = r.data.rows.find((x) => x.name === 'Car');
        expect(car.points).toEqual([50, 0, 0, 0, 0, 20]);
        expect(car.changePct).toBe(100);
        expect(r.data.rows[0].name).toBe('Food');
        expect(r.data.total).toBe(138);
    });
    it('a steady spender mid-month reads ~0%: the running month is compared with the earlier months same elapsed days', async () => {
        const e = [];
        for (const m of ['06', '07', '08', '09', '10', '11']) {
            e.push(exp(`a${m}`, `2026-${m}-05`, 50, 'food'));
            if (m !== '11')
                e.push(exp(`b${m}`, `2026-${m}-25`, 50, 'food'));
        }
        const { svc } = make({ categories: cats, expenses: e });
        const r = await svc.load({ ...base, req: req('category_trends') });
        const food = r.data.rows[0];
        expect(food.points).toEqual([100, 100, 100, 100, 100, 50]);
        expect(food.latest).toBe(50);
        expect(food.changePct).toBe(0);
    });
    it('keeps at most 6 categories', async () => {
        const many = Array.from({ length: 8 }, (_, i) => ({
            id: `c${i}`,
            name: `Cat ${i}`,
            parentId: null,
        }));
        const { svc } = make({
            categories: many,
            expenses: [
                ...many.map((c, i) => exp(`o${i}`, '2026-10-05', 10 + i, c.id)),
                ...many.map((c, i) => exp(`n${i}`, '2026-11-05', 10 + i, c.id)),
            ],
        });
        const r = await svc.load({ ...base, req: req('category_trends') });
        expect(r.data.rows).toHaveLength(6);
        expect(r.data.rows[0].name).toBe('Cat 7');
    });
    it('only one month of history -> no_data', async () => {
        const { svc } = make({ categories: cats, expenses: [exp('e1', '2026-11-05', 40, 'food')] });
        await expect(svc.load({ ...base, req: req('category_trends') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('a category with no earlier spend has a null change, not a division by zero', async () => {
        const { svc } = make({
            categories: cats,
            expenses: [exp('e1', '2026-10-05', 40, 'food'), exp('e2', '2026-11-05', 30, 'fun')],
        });
        const r = await svc.load({ ...base, req: req('category_trends') });
        expect(r.data.rows.find((x) => x.name === 'Fun').changePct).toBeNull();
        expect(r.data.rows.find((x) => x.name === 'Food').changePct).toBe(-100);
    });
    it('ignores the period, nets refunds, and flags an unconvertible currency', async () => {
        const { svc } = make({
            categories: cats,
            expenses: [
                exp('e1', '2026-10-05', 40, 'food'),
                exp('e2', '2026-11-05', 100, 'food'),
                exp('e3', '2026-11-06', 900, 'food', 'GBP'),
            ],
            refunds: [
                {
                    amount: 10,
                    currencyCode: 'PLN',
                    date: new Date('2026-11-07T00:00:00Z'),
                    refundOfExpense: {
                        id: 'e2',
                        amount: 100,
                        currencyCode: 'PLN',
                        categoryId: 'food',
                        categorySplits: [],
                    },
                },
            ],
        });
        const r = await svc.load({ ...base, req: req('category_trends', 'last_3_months') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.rows[0].latest).toBe(90);
    });
    it('does not read anything dated after today', async () => {
        const { svc, expenseFindMany } = make({
            categories: cats,
            expenses: [
                exp('e1', '2026-10-05', 40, 'food'),
                exp('e2', '2026-11-05', 30, 'food'),
                exp('e3', '2026-11-25', 999, 'food'),
            ],
        });
        const r = await svc.load({ ...base, req: req('category_trends') });
        expect(r.data.rows[0].latest).toBe(30);
        expect(expenseFindMany.mock.calls[0][0].where.date.lte).toEqual(new Date('2026-11-15T00:00:00Z'));
    });
});
describe('upcoming_charges', () => {
    beforeEach(() => jest.useFakeTimers().setSystemTime(NOW));
    afterEach(() => jest.useRealTimers());
    const sub = (o = {}) => ({
        name: 'Netflix',
        amount: 50,
        currencyCode: 'PLN',
        billingCycle: 'monthly',
        nextRenewalDate: new Date('2026-11-20T00:00:00Z'),
        ...o,
    });
    it('lists a weekly subscription once per renewal with the right dates, total over all of them', async () => {
        const { svc } = make({
            subscriptions: [
                sub({
                    name: 'Gym',
                    amount: 10,
                    billingCycle: 'weekly',
                    nextRenewalDate: new Date('2026-11-17T00:00:00Z'),
                }),
            ],
        });
        const r = await svc.load({ ...base, req: req('upcoming_charges') });
        expect(r.data.kind).toBe('upcoming_charges');
        expect(r.data.rows.map((x) => x.date)).toEqual([
            '2026-11-17',
            '2026-11-24',
            '2026-12-01',
            '2026-12-08',
        ]);
        expect(r.data.total).toBe(40);
        expect(r.data.rows.every((x) => x.name === 'Gym' && x.source === 'subscription')).toBe(true);
    });
    it('adds recurring series from the latest instance (name = description), sorted by date', async () => {
        const { svc } = make({
            subscriptions: [sub()],
            recurring: [
                {
                    recurringId: 'r1',
                    recurringPeriod: 'monthly',
                    date: new Date('2026-11-01T00:00:00Z'),
                    amount: 2000,
                    currencyCode: 'PLN',
                    description: 'Rent',
                },
                {
                    recurringId: 'r1',
                    recurringPeriod: 'monthly',
                    date: new Date('2026-10-01T00:00:00Z'),
                    amount: 1900,
                    currencyCode: 'PLN',
                    description: 'Rent',
                },
            ],
        });
        const r = await svc.load({ ...base, req: req('upcoming_charges') });
        expect(r.data.rows.map((x) => [x.date, x.name, x.source])).toEqual([
            ['2026-11-20', 'Netflix', 'subscription'],
            ['2026-12-01', 'Rent', 'recurring'],
        ]);
        expect(r.data.total).toBe(2050);
    });
    it('shows at most 7 rows and counts the rest in moreCount; the total covers all of them', async () => {
        const weekly = (name) => sub({
            name,
            amount: 1,
            billingCycle: 'weekly',
            nextRenewalDate: new Date('2026-11-16T00:00:00Z'),
        });
        const { svc } = make({ subscriptions: [weekly('A'), weekly('B')] });
        const r = await svc.load({ ...base, req: req('upcoming_charges') });
        expect(r.data.rows).toHaveLength(7);
        expect(r.data.moreCount).toBe(3);
        expect(r.data.total).toBe(10);
    });
    it('the window is 30 days, not 31: a charge on day 31 is left out, day 30 is in', async () => {
        const { svc } = make({
            subscriptions: [
                sub({ name: 'In', nextRenewalDate: new Date('2026-12-14T00:00:00Z') }),
                sub({ name: 'Out', nextRenewalDate: new Date('2026-12-15T00:00:00Z') }),
            ],
        });
        const r = await svc.load({ ...base, req: req('upcoming_charges') });
        expect(r.data.rows.map((x) => x.name)).toEqual(['In']);
    });
    it('converts foreign currency, flags and drops an unknown rate, ignores the period', async () => {
        const { svc } = make({
            subscriptions: [
                sub({ amount: 10, currencyCode: 'EUR' }),
                sub({ name: 'X', currencyCode: 'XYZ' }),
            ],
        });
        const r = await svc.load({ ...base, req: req('upcoming_charges', 'last_3_months') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.rows).toHaveLength(1);
        expect(r.data.total).toBe(40);
    });
    it('nothing upcoming -> no_data', async () => {
        const { svc } = make();
        await expect(svc.load({ ...base, req: req('upcoming_charges') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('refuses encrypted_names at tier 1 (recurring descriptions are tier-1 encrypted)', async () => {
        const { svc } = make({ subscriptions: [sub()] });
        await expect(svc.load({ ...base, encryptionTier: 1, req: req('upcoming_charges') })).resolves.toEqual({ refusal: 'encrypted_names' });
    });
});
describe('member_split', () => {
    beforeEach(() => jest.useFakeTimers().setSystemTime(NOW));
    afterEach(() => jest.useRealTimers());
    const members = [
        { userId: 'a', user: { name: 'Michał' } },
        { userId: 'b', user: { name: 'Anna' } },
    ];
    const e = (id, date, amount, userId) => ({
        ...exp(id, date, amount),
        userId,
    });
    it('a personal account gets not_shared (no one-bar chart), before any expense read', async () => {
        const { svc, prisma } = make({
            accountType: 'personal',
            members: [members[0]],
            expenses: [e('e1', '2026-11-05', 10, 'a')],
        });
        await expect(svc.load({ ...base, req: req('member_split') })).resolves.toEqual({
            refusal: 'not_shared',
        });
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
    it('a shared account with a single member also gets not_shared', async () => {
        const { svc } = make({ accountType: 'shared', members: [members[0]] });
        await expect(svc.load({ ...base, req: req('member_split') })).resolves.toEqual({
            refusal: 'not_shared',
        });
    });
    it.each(['shared', 'business', 'trip'])('%s account with 2 members draws per-member spend', async (accountType) => {
        const { svc } = make({
            accountType,
            members,
            expenses: [
                e('e1', '2026-11-05', 60, 'a'),
                e('e2', '2026-11-06', 30, 'b'),
                e('e3', '2026-11-07', 10, 'b'),
            ],
        });
        const r = await svc.load({ ...base, req: req('member_split') });
        expect(r.data.kind).toBe('member_split');
        expect(r.data.total).toBe(100);
        expect(r.data.rows).toEqual([
            { name: 'Michał', amount: 60, pct: 60 },
            { name: 'Anna', amount: 40, pct: 40 },
        ]);
    });
    it('a payer who left the account is drawn under the former-member label', async () => {
        const { svc } = make({
            accountType: 'shared',
            members,
            expenses: [e('e1', '2026-11-05', 60, 'a'), e('e2', '2026-11-06', 30, 'gone')],
        });
        const r = await svc.load({ ...base, req: req('member_split') });
        expect(r.data.rows.map((x) => x.name)).toEqual(['Michał', 'Former member']);
    });
    it('no spend in the period -> no_data', async () => {
        const { svc } = make({ accountType: 'shared', members });
        await expect(svc.load({ ...base, req: req('member_split') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('on a trip the payer is paidByUserId, not the member who logged the expense (refunds too)', async () => {
        const { svc } = make({
            accountType: 'trip',
            members,
            expenses: [
                { ...e('e1', '2026-11-05', 80, 'a'), paidByUserId: 'b' },
                { ...e('e2', '2026-11-06', 20, 'a'), paidByUserId: null },
            ],
            refunds: [
                {
                    amount: 30,
                    currencyCode: 'PLN',
                    date: new Date('2026-11-07T00:00:00Z'),
                    refundOfExpense: {
                        id: 'e1',
                        amount: 80,
                        currencyCode: 'PLN',
                        categoryId: null,
                        userId: 'a',
                        paidByUserId: 'b',
                        categorySplits: [],
                    },
                },
            ],
        });
        const r = await svc.load({ ...base, req: req('member_split') });
        expect(r.data.rows).toEqual([
            { name: 'Anna', amount: 50, pct: 71 },
            { name: 'Michał', amount: 20, pct: 29 },
        ]);
    });
    it('merges departed and payer-less rows into ONE former-member bar; a blank active name is not "Former member"', async () => {
        const { svc } = make({
            accountType: 'shared',
            members: [members[0], { userId: 'b', user: { name: '  ' } }],
            expenses: [
                e('e1', '2026-11-05', 50, 'a'),
                e('e2', '2026-11-06', 10, 'gone'),
                e('e3', '2026-11-07', 15, null),
            ],
        });
        const r = await svc.load({ ...base, req: req('member_split') });
        expect(r.data.rows.map((x) => [x.name, x.amount])).toEqual([
            ['Michał', 50],
            ['Former member', 25],
        ]);
        const blank = make({
            accountType: 'shared',
            members: [members[0], { userId: 'b', user: { name: '  ' } }],
            expenses: [e('e1', '2026-11-05', 5, 'a'), e('e2', '2026-11-06', 9, 'b')],
        });
        const r2 = await blank.svc.load({ ...base, req: req('member_split') });
        expect(r2.data.rows[0].name).toBe('Unnamed');
    });
    it('the headline total is the netted sum of all members, not just the drawn rows', async () => {
        const many = Array.from({ length: 9 }, (_, k) => ({ userId: `u${k}`, user: { name: `M${k}` } }));
        const { svc } = make({
            accountType: 'shared',
            members: many,
            expenses: many.map((m, k) => e(`x${k}`, '2026-11-05', 100 - k, m.userId)),
        });
        const r = await svc.load({ ...base, req: req('member_split') });
        expect(r.data.total).toBe(864);
        expect(r.data.rows.reduce((s, x) => s + x.amount, 0)).toBe(864);
    });
    it('draws at tier 1 (member names are not encrypted)', async () => {
        const { svc } = make({
            accountType: 'shared',
            members,
            expenses: [e('e1', '2026-11-05', 60, 'a')],
        });
        const r = await svc.load({ ...base, encryptionTier: 1, req: req('member_split') });
        expect(r.data.kind).toBe('member_split');
    });
});
describe('goals_debts', () => {
    beforeEach(() => jest.useFakeTimers().setSystemTime(NOW));
    afterEach(() => jest.useRealTimers());
    const goal = (name, current, target, o = {}) => ({
        name,
        currentAmount: current,
        targetAmount: target,
        currencyCode: 'PLN',
        deadline: new Date('2027-06-01T00:00:00Z'),
        ...o,
    });
    const debt = (type, contactName, original, remaining, currencyCode = 'PLN') => ({
        type,
        contactName,
        originalAmount: original,
        remainingAmount: remaining,
        currencyCode,
        status: remaining <= 0 ? 'paid' : 'active',
    });
    it('draws goals with the percent capped at 100 (a goal at 120%)', async () => {
        const { svc } = make({ goals: [goal('Wakacje', 1200, 1000), goal('Auto', 500, 2000)] });
        const r = await svc.load({ ...base, req: req('goals_debts') });
        expect(r.data.kind).toBe('goals_debts');
        expect(r.data.debts).toBeNull();
        const pcts = Object.fromEntries(r.data.goals.map((g) => [g.name, g.pct]));
        expect(pcts).toEqual({ Wakacje: 100, Auto: 25 });
    });
    it('caps goals at 4', async () => {
        const { svc } = make({ goals: Array.from({ length: 7 }, (_, i) => goal(`G${i}`, 1, 10)) });
        const r = await svc.load({ ...base, req: req('goals_debts') });
        expect(r.data.goals).toHaveLength(4);
    });
    it('lists only open debts (a repaid one is neither listed nor counted), top 3, totals by direction', async () => {
        const { svc } = make({
            debtSummary: {
                lent: [
                    debt('lent', 'Kuba', 1000, 700),
                    debt('lent', 'Paid', 500, 0),
                    debt('lent', 'Ewa', 200, 200),
                ],
                borrowed: [debt('borrowed', 'Ola', 400, 400), debt('borrowed', 'Tom', 90, 90)],
            },
        });
        const r = await svc.load({ ...base, req: req('goals_debts') });
        expect(r.data.goals).toEqual([]);
        expect(r.data.debts.lentRemaining).toBe(900);
        expect(r.data.debts.borrowedRemaining).toBe(490);
        expect(r.data.debts.top).toEqual([
            { name: 'Kuba', remaining: 700, direction: 'lent' },
            { name: 'Ola', remaining: 400, direction: 'borrowed' },
            { name: 'Ewa', remaining: 200, direction: 'lent' },
        ]);
        expect(JSON.stringify(r.data)).not.toContain('Paid');
    });
    it('only fully repaid debts and no goals -> no_data', async () => {
        const { svc } = make({ debtSummary: { lent: [debt('lent', 'Paid', 500, 0)], borrowed: [] } });
        await expect(svc.load({ ...base, req: req('goals_debts') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('neither goals nor debts -> no_data', async () => {
        const { svc } = make();
        await expect(svc.load({ ...base, req: req('goals_debts') })).resolves.toEqual({
            refusal: 'no_data',
        });
    });
    it('converts to the user currency and flags a dropped rate', async () => {
        const { svc } = make({
            goals: [goal('EUR goal', 100, 200, { currencyCode: 'EUR' })],
            debtSummary: { lent: [debt('lent', 'Z', 10, 10, 'XYZ')], borrowed: [] },
        });
        const r = await svc.load({ ...base, req: req('goals_debts') });
        expect(r.fxApproximate).toBe(true);
        expect(r.data.goals[0].current).toBe(400);
        expect(r.data.goals[0].target).toBe(800);
        expect(r.data.debts).toBeNull();
    });
    it('refuses encrypted_names at tier 1 (debt contact names are tier-1 encrypted)', async () => {
        const { svc } = make({ goals: [goal('G', 1, 2)] });
        await expect(svc.load({ ...base, encryptionTier: 1, req: req('goals_debts') })).resolves.toEqual({ refusal: 'encrypted_names' });
    });
});
//# sourceMappingURL=chart-data.service.spec.js.map