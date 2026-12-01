"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const budgets_service_1 = require("./budgets.service");
const fixedNow = new Date('2026-04-30T12:00:00.000Z');
const baseBudget = {
    startDate: new Date('2026-03-01T00:00:00.000Z'),
    endDate: null,
};
describe('computeBudgetPeriod', () => {
    it('monthly budget rolls to current calendar month, not since startDate', () => {
        const { periodStart, periodEnd } = (0, budgets_service_1.computeBudgetPeriod)({ ...baseBudget, period: 'monthly' }, fixedNow);
        expect(periodStart.getFullYear()).toBe(2026);
        expect(periodStart.getMonth()).toBe(3);
        expect(periodStart.getDate()).toBe(1);
        expect(periodEnd.getMonth()).toBe(3);
        expect(periodEnd.getDate()).toBe(30);
    });
    it('weekly budget uses Mon–Sun of the current week', () => {
        const { periodStart, periodEnd } = (0, budgets_service_1.computeBudgetPeriod)({ ...baseBudget, period: 'weekly' }, fixedNow);
        expect(periodStart.getDay()).toBe(1);
        expect(periodEnd.getDay()).toBe(0);
        expect(periodEnd.getTime() - periodStart.getTime()).toBeLessThan(7 * 24 * 60 * 60 * 1000);
    });
    it('daily budget covers the current day only', () => {
        const { periodStart, periodEnd } = (0, budgets_service_1.computeBudgetPeriod)({ ...baseBudget, period: 'daily' }, fixedNow);
        expect(periodStart.getDate()).toBe(periodEnd.getDate());
        expect(periodStart.getHours()).toBe(0);
        expect(periodEnd.getHours()).toBe(23);
    });
    it('yearly budget covers Jan 1 – Dec 31 of the current year', () => {
        const { periodStart, periodEnd } = (0, budgets_service_1.computeBudgetPeriod)({ ...baseBudget, period: 'yearly' }, fixedNow);
        expect(periodStart.getMonth()).toBe(0);
        expect(periodStart.getDate()).toBe(1);
        expect(periodEnd.getMonth()).toBe(11);
        expect(periodEnd.getDate()).toBe(31);
    });
    it('custom budget keeps its fixed [startDate, endDate] window', () => {
        const start = new Date('2026-01-15T00:00:00.000Z');
        const end = new Date('2026-06-15T00:00:00.000Z');
        const { periodStart, periodEnd } = (0, budgets_service_1.computeBudgetPeriod)({ period: 'custom', startDate: start, endDate: end }, fixedNow);
        expect(periodStart).toBe(start);
        expect(periodEnd).toBe(end);
    });
    it('custom budget without endDate falls back to now', () => {
        const start = new Date('2026-01-15T00:00:00.000Z');
        const { periodStart, periodEnd } = (0, budgets_service_1.computeBudgetPeriod)({ period: 'custom', startDate: start, endDate: null }, fixedNow);
        expect(periodStart).toBe(start);
        expect(periodEnd).toBe(fixedNow);
    });
    it('unknown period falls back to monthly', () => {
        const { periodStart } = (0, budgets_service_1.computeBudgetPeriod)({ ...baseBudget, period: 'quarterly' }, fixedNow);
        expect(periodStart.getDate()).toBe(1);
        expect(periodStart.getMonth()).toBe(3);
    });
});
describe('BudgetsService.create — offline-first idempotency (ABA-316)', () => {
    const existingBudget = { id: 'b-1', clientId: 'local-1', name: 'Groceries', categoryAllocations: [] };
    const dto = {
        localId: 'local-1', name: 'Groceries', amount: 500,
        currencyCode: 'PLN', period: 'monthly', startDate: '2026-07-01',
    };
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    it('returns the existing budget on a resent create (pre-check hit) without inserting', async () => {
        const create = jest.fn();
        const prisma = {
            budget: { findUnique: jest.fn().mockResolvedValue(existingBudget), create },
            $transaction: jest.fn(),
        };
        const res = await makeService(prisma).create('acc-1', 'u1', dto);
        expect(res).toBe(existingBudget);
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(create).not.toHaveBeenCalled();
        expect(prisma.budget.findUnique).toHaveBeenCalledWith({
            where: { accountId_clientId: { accountId: 'acc-1', clientId: 'local-1' } },
            include: expect.anything(),
        });
    });
    it('recovers from a concurrent P2002 by re-fetching the committed budget', async () => {
        const prisma = {
            budget: {
                findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(existingBudget),
            },
            $transaction: jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' })),
        };
        const res = await makeService(prisma).create('acc-1', 'u1', dto);
        expect(res).toBe(existingBudget);
        expect(prisma.budget.findUnique).toHaveBeenCalledTimes(2);
    });
    it('creates a new budget when none exists (happy path)', async () => {
        const withAllocations = { id: 'b-new', name: 'Groceries', categoryAllocations: [] };
        const tx = {
            budget: {
                create: jest.fn().mockResolvedValue({ id: 'b-new' }),
                findUnique: jest.fn().mockResolvedValue(withAllocations),
            },
            budgetCategory: { createMany: jest.fn() },
        };
        const prisma = {
            budget: { findUnique: jest.fn().mockResolvedValue(null) },
            $transaction: jest.fn(async (cb) => cb(tx)),
        };
        const res = await makeService(prisma).create('acc-1', 'u1', dto);
        expect(res).toBe(withAllocations);
        expect(tx.budget.create).toHaveBeenCalledTimes(1);
    });
    it('stamps createdByOAuthClientId on the created budget only when given', async () => {
        const mk = () => {
            const tx = {
                budget: { create: jest.fn().mockResolvedValue({ id: 'b-new' }), findUnique: jest.fn().mockResolvedValue({ id: 'b-new' }) },
                budgetCategory: { createMany: jest.fn() },
            };
            const prisma = {
                budget: { findUnique: jest.fn().mockResolvedValue(null) },
                $transaction: jest.fn(async (cb) => cb(tx)),
            };
            return { tx, prisma };
        };
        const a = mk();
        await makeService(a.prisma).create('acc-1', 'u1', dto, { createdByOAuthClientId: 'c1' });
        expect(a.tx.budget.create.mock.calls[0][0].data.createdByOAuthClientId).toBe('c1');
        const b = mk();
        await makeService(b.prisma).create('acc-1', 'u1', dto);
        expect(b.tx.budget.create.mock.calls[0][0].data).not.toHaveProperty('createdByOAuthClientId');
    });
    it('rethrows non-P2002 errors', async () => {
        const boom = Object.assign(new Error('db down'), { code: 'P1001' });
        const prisma = {
            budget: { findUnique: jest.fn().mockResolvedValue(null) },
            $transaction: jest.fn().mockRejectedValue(boom),
        };
        await expect(makeService(prisma).create('acc-1', 'u1', dto)).rejects.toBe(boom);
    });
});
describe('BudgetsService.update — Sentry 2026-09-16 regressions', () => {
    const existingBudget = {
        id: 'b-1',
        accountId: 'acc-1',
        isDeleted: false,
        categoryAllocations: [],
    };
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    function makePrisma(existing, tx) {
        return {
            budget: { findFirst: jest.fn().mockResolvedValue(existing) },
            $transaction: jest.fn(async (cb) => cb(tx)),
        };
    }
    it('converts the ISO-string startDate into a Date before prisma.budget.update', async () => {
        const tx = {
            budget: {
                update: jest.fn().mockResolvedValue({ id: 'b-1' }),
                findUnique: jest.fn().mockResolvedValue({ id: 'b-1', categoryAllocations: [] }),
            },
            budgetCategory: {
                deleteMany: jest.fn(),
                createMany: jest.fn(),
            },
        };
        const prisma = makePrisma(existingBudget, tx);
        await makeService(prisma).update('acc-1', 'b-1', {
            name: 'Miesięczne wyjścia do restauracji',
            amount: 400,
            currencyCode: 'PLN',
            period: 'monthly',
            startDate: '2026-09-01',
        });
        const updateArg = tx.budget.update.mock.calls[0][0];
        expect(updateArg.data.startDate).toEqual(new Date('2026-09-01'));
    });
    it('dedupes category allocations that resolve to the same category id (P2002)', async () => {
        const tx = {
            budget: {
                update: jest.fn().mockResolvedValue({ id: 'b-1' }),
                findUnique: jest.fn().mockResolvedValue({ id: 'b-1', categoryAllocations: [] }),
            },
            budgetCategory: {
                deleteMany: jest.fn(),
                createMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
        };
        const prisma = {
            budget: { findFirst: jest.fn().mockResolvedValue(existingBudget) },
            category: {
                findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
            },
            $transaction: jest.fn(async (cb) => cb(tx)),
        };
        await makeService(prisma).update('acc-1', 'b-1', {
            categories: [
                { categoryId: 'cat-1', amount: 100 },
                { categoryId: 'cat-1', amount: 300 },
            ],
        });
        expect(tx.budgetCategory.createMany).toHaveBeenCalledTimes(1);
        expect(tx.budgetCategory.createMany).toHaveBeenCalledWith({
            data: [{ budgetId: 'b-1', categoryId: 'cat-1', amount: 300 }],
        });
    });
});
describe('getHistory month stepping', () => {
    function makeHistoryService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    afterEach(() => {
        jest.useRealTimers();
    });
    it('returns distinct consecutive months when run on the 31st', async () => {
        jest.useFakeTimers().setSystemTime(new Date(2026, 2, 31, 10, 0, 0));
        const budget = {
            id: 'b1',
            period: 'monthly',
            amount: 100,
            currencyCode: 'USD',
            startDate: new Date(2026, 0, 1),
            endDate: null,
            categoryAllocations: [],
        };
        const prisma = {
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }) },
        };
        const service = makeHistoryService(prisma);
        jest.spyOn(service, 'findOne').mockResolvedValue(budget);
        const history = await service.getHistory('acc1', 'b1', 3);
        const starts = history.map((h) => new Date(h.periodStart).getMonth());
        expect(starts).toEqual([0, 1, 2]);
        expect(new Set(starts).size).toBe(3);
    });
    it('returns contiguous, non-overlapping periods when anchored to day 31, walking back across short months and a year boundary', async () => {
        const now = new Date(2026, 2, 31, 10, 0, 0);
        const budget = {
            id: 'b1',
            period: 'monthly',
            amount: 100,
            currencyCode: 'USD',
            startDate: new Date(2025, 0, 1),
            endDate: null,
            categoryAllocations: [],
        };
        const prisma = {
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }) },
        };
        const service = makeHistoryService(prisma);
        jest.spyOn(service, 'findOne').mockResolvedValue(budget);
        const history = await service.getHistory('acc1', 'b1', 6, 31, now);
        expect(history).toHaveLength(6);
        const expected = [
            { start: new Date(2025, 9, 31, 0, 0, 0, 0), end: new Date(2025, 10, 29, 23, 59, 59, 999) },
            { start: new Date(2025, 10, 30, 0, 0, 0, 0), end: new Date(2025, 11, 30, 23, 59, 59, 999) },
            { start: new Date(2025, 11, 31, 0, 0, 0, 0), end: new Date(2026, 0, 30, 23, 59, 59, 999) },
            { start: new Date(2026, 0, 31, 0, 0, 0, 0), end: new Date(2026, 1, 27, 23, 59, 59, 999) },
            { start: new Date(2026, 1, 28, 0, 0, 0, 0), end: new Date(2026, 2, 30, 23, 59, 59, 999) },
            { start: new Date(2026, 2, 31, 0, 0, 0, 0), end: new Date(2026, 3, 29, 23, 59, 59, 999) },
        ];
        history.forEach((period, i) => {
            expect(new Date(period.periodStart).getTime()).toBe(expected[i].start.getTime());
            expect(new Date(period.periodEnd).getTime()).toBe(expected[i].end.getTime());
        });
        for (let i = 1; i < history.length; i++) {
            const prevEnd = new Date(history[i - 1].periodEnd).getTime();
            const curStart = new Date(history[i].periodStart).getTime();
            expect(curStart - prevEnd).toBe(1);
        }
        const dayKeys = history.map((p) => new Date(p.periodStart).toDateString());
        expect(new Set(dayKeys).size).toBe(dayKeys.length);
        const endDayKeys = history.map((p) => new Date(p.periodEnd).toDateString());
        expect(new Set(endDayKeys).size).toBe(endDayKeys.length);
    });
});
describe('BudgetsService.findOne — clientId resolution (ABA-374 bug class)', () => {
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    it('resolves a budget addressed by its local clientId, not just the server PK', async () => {
        const budget = { id: 'server-budget-1', clientId: 'local-budget-1', categoryAllocations: [] };
        const prisma = {
            budget: { findFirst: jest.fn().mockResolvedValue(budget) },
        };
        const result = await makeService(prisma).findOne('acc-1', 'local-budget-1');
        expect(result).toBe(budget);
        const where = prisma.budget.findFirst.mock.calls[0][0].where;
        expect(where.OR).toEqual([{ id: 'local-budget-1' }, { clientId: 'local-budget-1' }]);
    });
    it('throws NotFoundException when neither id nor clientId matches', async () => {
        const prisma = {
            budget: { findFirst: jest.fn().mockResolvedValue(null) },
        };
        await expect(makeService(prisma).findOne('acc-1', 'missing')).rejects.toThrow('Budget not found');
    });
});
describe('BudgetsService.getProgress — the projection does not re-spend a lump', () => {
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    function prismaWithSeptember(spent, dailyTotals) {
        return {
            budget: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'b1',
                    amount: 8000,
                    currencyCode: 'PLN',
                    period: 'monthly',
                    startDate: new Date('2026-09-01T00:00:00Z'),
                    endDate: null,
                    categoryAllocations: [],
                    isActive: true,
                    isDeleted: false,
                }),
            },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: spent } }),
                groupBy: jest.fn().mockResolvedValue(dailyTotals.map((amount, i) => ({
                    date: new Date(Date.UTC(2026, 8, i + 1)),
                    _sum: { amount },
                }))),
            },
        };
    }
    it('excludes the largest day from the rate while still counting its money', async () => {
        const dailyTotals = [119.47, 125.09, 893.87, 222.58, 4350, 96.6, 131.12];
        const spent = dailyTotals.reduce((a, b) => a + b, 0);
        const progress = await makeService(prismaWithSeptember(spent, dailyTotals)).getProgress('acc-1', 'b1');
        expect(progress.projectedTotal).toBeLessThan((spent / 9) * 30);
        expect(progress.projectedTotal).toBeGreaterThanOrEqual(spent);
        expect(progress.dailyBurnRate).toBeLessThan(spent / 9);
    });
    it('asks the database for per-day totals, not just a sum', async () => {
        const prisma = prismaWithSeptember(1000, [500, 500]);
        await makeService(prisma).getProgress('acc-1', 'b1');
        expect(prisma.expense.groupBy).toHaveBeenCalled();
        expect(prisma.expense.groupBy.mock.calls[0][0].by).toEqual(['date']);
    });
    it('falls back to the money already spent when it refuses to project', async () => {
        const prisma = prismaWithSeptember(4350, [4350]);
        const service = makeService(prisma);
        const now = new Date('2026-09-02T12:00:00Z');
        const progress = await service.getProgress('acc-1', 'b1', null, now);
        expect(progress.projectedTotal).toBe(4350);
        expect(progress.dailyBurnRate).toBe(0);
        expect(progress.estimatedExhaustionDate).toBeUndefined();
    });
});
describe('BudgetsService.getProgress — category budgets count splits', () => {
    const GROCERIES = 'cat-groceries';
    const HOUSEHOLD = 'cat-household';
    const DEPOSIT = 'cat-deposit';
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    const splitReceiptRow = {
        amount: 240,
        date: new Date('2026-09-08T00:00:00Z'),
        categoryId: GROCERIES,
        categorySplits: [
            { categoryId: GROCERIES, amount: 180 },
            { categoryId: HOUSEHOLD, amount: 35 },
            { categoryId: DEPOSIT, amount: 25 },
        ],
    };
    function prismaFor(allocations, rows) {
        return {
            budget: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'b1',
                    amount: 1000,
                    currencyCode: 'PLN',
                    period: 'monthly',
                    startDate: new Date('2026-09-01T00:00:00Z'),
                    endDate: null,
                    categoryAllocations: allocations.map((a) => ({ ...a, category: { name: a.categoryId } })),
                    isActive: true,
                    isDeleted: false,
                }),
            },
            category: { findMany: jest.fn().mockResolvedValue([]) },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                findMany: jest.fn().mockResolvedValue(rows),
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
                groupBy: jest.fn().mockResolvedValue([]),
            },
        };
    }
    it('gives a split-only category its share instead of zero', async () => {
        const prisma = prismaFor([{ categoryId: HOUSEHOLD, amount: 1000 }], [splitReceiptRow]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        expect(progress.spent).toBe(35);
    });
    it('stops the receipt’s own category absorbing the whole receipt', async () => {
        const prisma = prismaFor([{ categoryId: GROCERIES, amount: 1000 }], [splitReceiptRow]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        expect(progress.spent).toBe(180);
    });
    it('still gives an unsplit expense its whole amount', async () => {
        const plain = { amount: 90, date: new Date('2026-09-03T00:00:00Z'), categoryId: GROCERIES, categorySplits: [] };
        const prisma = prismaFor([{ categoryId: GROCERIES, amount: 1000 }], [plain]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        expect(progress.spent).toBe(90);
    });
    it('breaks the total down per allocation, and the rows sum to it', async () => {
        const prisma = prismaFor([
            { categoryId: GROCERIES, amount: 500 },
            { categoryId: HOUSEHOLD, amount: 500 },
        ], [splitReceiptRow]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        const byId = new Map(progress.categoryBreakdown.map((c) => [c.categoryId, c.spent]));
        expect(byId.get(GROCERIES)).toBe(180);
        expect(byId.get(HOUSEHOLD)).toBe(35);
        expect(progress.spent).toBe(215);
        expect([...byId.values()].reduce((a, b) => a + b, 0)).toBe(progress.spent);
    });
    it('asks for expenses whose own category OR a split matches', async () => {
        const prisma = prismaFor([{ categoryId: HOUSEHOLD, amount: 1000 }], [splitReceiptRow]);
        await makeService(prisma).getProgress('acc-1', 'b1');
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.categoryId).toBeUndefined();
        expect(where.OR).toEqual([
            { categoryId: { in: [HOUSEHOLD] } },
            { categorySplits: { some: { isDeleted: false, categoryId: { in: [HOUSEHOLD] } } } },
        ]);
    });
    it('excludes split receivables and planned expenses, like the cron and the phone already do', async () => {
        const prisma = prismaFor([{ categoryId: GROCERIES, amount: 1000 }], []);
        await makeService(prisma).getProgress('acc-1', 'b1');
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.isSplitReceivable).toBe(false);
        expect(where.isPlanned).toBe(false);
    });
    it('keeps the cheap aggregate for a budget with no category allocations', async () => {
        const prisma = prismaFor([], []);
        prisma.expense.aggregate.mockResolvedValue({ _sum: { amount: 240 } });
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        expect(progress.spent).toBe(240);
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
        expect(prisma.expense.aggregate).toHaveBeenCalled();
    });
    it('feeds the projection attributed money, one total per day', async () => {
        const now = new Date('2026-09-10T12:00:00Z');
        const rows = [
            splitReceiptRow,
            { ...splitReceiptRow, date: new Date('2026-09-09T00:00:00Z') },
        ];
        const prisma = prismaFor([{ categoryId: HOUSEHOLD, amount: 1000 }], rows);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1', null, now);
        expect(progress.spent).toBe(70);
        expect(progress.dailyBurnRate).toBeCloseTo(3.888888888888889, 6);
    });
});
describe('BudgetsService.getHistory — periods count splits too', () => {
    const HOUSEHOLD = 'cat-household';
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    it('reports a split-only category’s share in each period', async () => {
        const prisma = {
            category: { findMany: jest.fn().mockResolvedValue([]) },
            budget: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'b1',
                    amount: 1000,
                    currencyCode: 'PLN',
                    period: 'monthly',
                    startDate: new Date('2026-01-01T00:00:00Z'),
                    endDate: null,
                    categoryAllocations: [{ categoryId: HOUSEHOLD, amount: 1000, category: { name: 'Household' } }],
                    isActive: true,
                    isDeleted: false,
                }),
            },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                findMany: jest.fn().mockResolvedValue([
                    {
                        amount: 240,
                        date: new Date('2026-09-08T00:00:00Z'),
                        categoryId: 'cat-groceries',
                        categorySplits: [
                            { categoryId: 'cat-groceries', amount: 205 },
                            { categoryId: HOUSEHOLD, amount: 35 },
                        ],
                    },
                ]),
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
            },
        };
        const history = await makeService(prisma).getHistory('acc-1', 'b1', 2);
        expect(history).toHaveLength(2);
        expect(history.every((p) => p.actual === 35)).toBe(true);
        expect(prisma.expense.aggregate).not.toHaveBeenCalled();
    });
    it('keeps the aggregate for a budget with no allocations', async () => {
        const prisma = {
            budget: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'b1',
                    amount: 1000,
                    currencyCode: 'PLN',
                    period: 'monthly',
                    startDate: new Date('2026-01-01T00:00:00Z'),
                    endDate: null,
                    categoryAllocations: [],
                    isActive: true,
                    isDeleted: false,
                }),
            },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                findMany: jest.fn().mockResolvedValue([]),
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 120 } }),
            },
        };
        const history = await makeService(prisma).getHistory('acc-1', 'b1', 1);
        expect(history[0].actual).toBe(120);
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
});
describe('BudgetsService — parent allocation rolls up subcategories', () => {
    const P = 'cat-parent';
    const C = 'cat-child';
    const tree = [
        { id: P, parentId: null, isDeleted: false, name: 'Food', color: '#111' },
        { id: C, parentId: P, isDeleted: false, name: 'Cafe', color: '#222' },
    ];
    const row = (categoryId, amount, date = '2026-09-05T00:00:00Z') => ({
        amount,
        date: new Date(date),
        categoryId,
        categorySplits: [],
    });
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    function prismaFor(allocIds, rows) {
        return {
            budget: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'b1',
                    amount: 1000,
                    currencyCode: 'PLN',
                    period: 'monthly',
                    startDate: new Date('2026-01-01T00:00:00Z'),
                    endDate: null,
                    categoryAllocations: allocIds.map((id) => ({
                        categoryId: id,
                        amount: 500,
                        category: { name: id },
                    })),
                    isActive: true,
                    isDeleted: false,
                }),
            },
            category: { findMany: jest.fn().mockResolvedValue(tree) },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                findMany: jest.fn().mockResolvedValue(rows),
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
                groupBy: jest.fn().mockResolvedValue([]),
            },
        };
    }
    it('counts a child expense in the parent line and lists the child', async () => {
        const prisma = prismaFor([P], [row(P, 40), row(C, 25)]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        const line = progress.categoryBreakdown[0];
        expect(line.spent).toBe(65);
        expect(line.ownSpent).toBe(40);
        expect(line.subcategories).toEqual([
            { categoryId: C, categoryName: 'Cafe', categoryColor: '#222', spent: 25 },
        ]);
    });
    it('fetches child-only expenses (filter gets the expanded ids)', async () => {
        const prisma = prismaFor([P], [row(C, 25)]);
        await makeService(prisma).getProgress('acc-1', 'b1');
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.OR[0]).toEqual({ categoryId: { in: [P, C] } });
    });
    it('counts an unallocated child of an allocated parent in the total once', async () => {
        const prisma = prismaFor([P], [row(C, 25)]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        expect(progress.spent).toBe(25);
    });
    it('counts the child once overall when parent and child are both allocated, both lines show it', async () => {
        const prisma = prismaFor([P, C], [row(P, 40), row(C, 25)]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        const byId = new Map(progress.categoryBreakdown.map((l) => [l.categoryId, l.spent]));
        expect(progress.spent).toBe(65);
        expect(byId.get(P)).toBe(65);
        expect(byId.get(C)).toBe(25);
    });
    it('a receipt split into a parent part and a child part counts both in the parent line, once overall', async () => {
        const receipt = {
            amount: 100,
            date: new Date('2026-09-05T00:00:00Z'),
            categoryId: P,
            categorySplits: [
                { categoryId: P, amount: 60 },
                { categoryId: C, amount: 40 },
            ],
        };
        const prisma = prismaFor([P], [receipt]);
        const progress = await makeService(prisma).getProgress('acc-1', 'b1');
        const line = progress.categoryBreakdown[0];
        expect(progress.spent).toBe(100);
        expect(line.spent).toBe(100);
        expect(line.ownSpent).toBe(60);
        expect(line.subcategories).toEqual([
            { categoryId: C, categoryName: 'Cafe', categoryColor: '#222', spent: 40 },
        ]);
    });
    it('getHistory actual for a past period includes the child money', async () => {
        const prisma = prismaFor([P], [row(C, 25)]);
        const history = await makeService(prisma).getHistory('acc-1', 'b1', 2);
        expect(history).toHaveLength(2);
        expect(history.every((h) => h.actual === 25)).toBe(true);
        expect(prisma.expense.findMany.mock.calls[0][0].where.OR[0]).toEqual({
            categoryId: { in: [P, C] },
        });
    });
});
describe('BudgetsService.createWithStatus / getProgress period bounds (public API)', () => {
    function makeService(prisma) {
        const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        return new budgets_service_1.BudgetsService(prisma, gamification, cache);
    }
    it('a repeated localId returns the existing budget with isNew false and writes nothing', async () => {
        const existing = { id: 'b1', clientId: 'local-1', categoryAllocations: [] };
        const prisma = {
            budget: { findUnique: jest.fn().mockResolvedValue(existing) },
            $transaction: jest.fn(),
        };
        const out = await makeService(prisma).createWithStatus('acc-1', 'u-1', { localId: 'local-1' });
        expect(out).toEqual({ budget: existing, isNew: false });
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });
    it('a racing duplicate (P2002) re-fetches the row and reports isNew false', async () => {
        const existing = { id: 'b1', clientId: 'local-1', categoryAllocations: [] };
        const prisma = {
            budget: {
                findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(existing),
            },
            $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
        };
        const out = await makeService(prisma).createWithStatus('acc-1', 'u-1', { localId: 'local-1' });
        expect(out).toEqual({ budget: existing, isNew: false });
    });
    it('a fresh create reports isNew true, and create() still returns just the budget', async () => {
        const created = { id: 'b2', categoryAllocations: [] };
        const tx = {
            budget: {
                create: jest.fn().mockResolvedValue({ id: 'b2' }),
                findUnique: jest.fn().mockResolvedValue(created),
            },
            budgetCategory: { createMany: jest.fn() },
        };
        const prisma = {
            budget: { findUnique: jest.fn().mockResolvedValue(null) },
            $transaction: jest.fn(async (fn) => fn(tx)),
        };
        const dto = { localId: 'l', name: 'n', amount: 1, currencyCode: 'PLN', period: 'monthly', startDate: '2026-11-01' };
        const svc = makeService(prisma);
        expect(await svc.createWithStatus('acc-1', 'u-1', dto)).toEqual({ budget: created, isNew: true });
        expect(await svc.create('acc-1', 'u-1', dto)).toBe(created);
    });
    it('getProgress also returns the period it measured', async () => {
        const prisma = {
            budget: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'b1', amount: 100, currencyCode: 'PLN', period: 'monthly',
                    startDate: new Date('2026-09-01T00:00:00Z'), endDate: null, categoryAllocations: [],
                }),
            },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
                groupBy: jest.fn().mockResolvedValue([]),
            },
        };
        const p = await makeService(prisma).getProgress('acc-1', 'b1', null, new Date('2026-09-10T12:00:00Z'));
        expect(p.periodStart).toBeInstanceOf(Date);
        expect(p.periodEnd).toBeInstanceOf(Date);
        expect(p.periodEnd.getTime()).toBeGreaterThan(p.periodStart.getTime());
    });
});
//# sourceMappingURL=budgets.service.spec.js.map