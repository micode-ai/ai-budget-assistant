"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const analytics_service_1 = require("./analytics.service");
describe('computeVsAverageFromTotals', () => {
    it('returns 0 when all historical months are zero (new account)', () => {
        expect((0, analytics_service_1.computeVsAverageFromTotals)(500, [0, 0, 0])).toBe(0);
    });
    it('returns 100 when rolling average is 0 but current spend is positive', () => {
        expect((0, analytics_service_1.computeVsAverageFromTotals)(200, [0, 0, 0])).toBe(0);
    });
    it('returns positive percentage when current spend exceeds rolling average', () => {
        const result = (0, analytics_service_1.computeVsAverageFromTotals)(300, [100, 200, 300]);
        expect(result).toBe(50);
    });
    it('returns negative percentage when current spend is below rolling average', () => {
        const result = (0, analytics_service_1.computeVsAverageFromTotals)(100, [100, 200, 300]);
        expect(result).toBe(-50);
    });
    it('returns 0 when current spend exactly equals rolling average', () => {
        expect((0, analytics_service_1.computeVsAverageFromTotals)(200, [200, 200, 200])).toBe(0);
    });
    it('rounds to 2 decimal places', () => {
        const result = (0, analytics_service_1.computeVsAverageFromTotals)(175, [100, 200]);
        expect(result).toBe(16.67);
    });
    it('works with a single historical month', () => {
        expect((0, analytics_service_1.computeVsAverageFromTotals)(600, [400])).toBe(50);
    });
    it('ignores zero months in the average but still uses them in the divisor', () => {
        const result = (0, analytics_service_1.computeVsAverageFromTotals)(150, [0, 0, 300]);
        expect(result).toBe(50);
    });
});
describe('AnalyticsService.getSummary', () => {
    it('excludes split receivables from spend but still counts a standalone debt', async () => {
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
            income: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }), findMany: jest.fn().mockResolvedValue([]) },
            expense: {
                findMany: jest.fn().mockResolvedValue([]),
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
            },
        };
        const cache = {
            get: jest.fn().mockResolvedValue(null),
            set: jest.fn().mockResolvedValue(undefined),
        };
        const service = new analytics_service_1.AnalyticsService(prisma, cache);
        await service.getSummary('acc-1', new Date('2026-07-01'), new Date('2026-07-31'));
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.isSplitReceivable).toBe(false);
        expect(where.isDebt).toBeUndefined();
    });
});
describe('AnalyticsService.getSummary refund netting', () => {
    it('nets per currency and category rows sum to the total', async () => {
        const exp = (id, amount, cur, catId) => ({
            id, amount, currencyCode: cur, categoryId: catId, category: { id: catId, name: catId },
            categorySplits: [], date: new Date('2026-07-05'), description: id, discountAmount: 0,
        });
        const orig = { amount: 40, categoryId: 'food', category: { id: 'food', name: 'food' }, categorySplits: [] };
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
            income: {
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
                findMany: jest.fn().mockResolvedValue([{ amount: 100, currencyCode: 'PLN', refundOfExpense: orig }]),
            },
            expense: {
                findMany: jest.fn().mockResolvedValue([exp('e1', 40, 'PLN', 'food'), exp('e2', 50, 'EUR', 'misc')]),
                aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
            },
        };
        const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(undefined) };
        const res = await new analytics_service_1.AnalyticsService(prisma, cache).getSummary('a', new Date('2026-07-01'), new Date('2026-07-31'));
        expect(res.totalExpenses).toBe(50);
        expect(res.expensesByCategory.reduce((s, c) => s + c.amount, 0)).toBe(res.totalExpenses);
        const pln = res.expensesByCurrency.find((c) => c.currencyCode === 'PLN');
        const eur = res.expensesByCurrency.find((c) => c.currencyCode === 'EUR');
        expect(pln.totalExpenses).toBe(0);
        expect(eur.totalExpenses).toBe(50);
    });
});
describe('AnalyticsService.getDepositRows', () => {
    const makePrisma = (rows, encryptionTier = 0) => ({
        account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier }) },
        expense: { findMany: jest.fn().mockResolvedValue(rows) },
    });
    const cache = () => ({ get: jest.fn().mockResolvedValue(null), set: jest.fn() });
    const deposit = (n) => ({
        date: new Date('2026-08-14'),
        merchant: 'Biedronka',
        description: null,
        depositAmount: String(n),
        currencyCode: 'PLN',
    });
    it('selects only receipts that actually carried a deposit', async () => {
        const prisma = makePrisma([deposit(4.5)]);
        await new analytics_service_1.AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date('2026-08-01'), new Date('2026-08-31'));
        const args = prisma.expense.findMany.mock.calls[0][0];
        expect(args.where.depositAmount).toEqual({ gt: 0 });
        expect(args.where.accountId).toBe('acc-1');
        expect(args.where.date).toEqual({ gte: new Date('2026-08-01'), lte: new Date('2026-08-31') });
    });
    it('leaves out deleted rows, planned expenses and split receivables', async () => {
        const prisma = makePrisma([]);
        await new analytics_service_1.AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.isDeleted).toBe(false);
        expect(where.isPlanned).toBe(false);
        expect(where.isSplitReceivable).toBe(false);
    });
    it('returns the newest receipts first', async () => {
        const prisma = makePrisma([]);
        await new analytics_service_1.AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());
        expect(prisma.expense.findMany.mock.calls[0][0].orderBy).toEqual({ date: 'desc' });
    });
    it('reports truncation instead of presenting a capped total as complete', async () => {
        const prisma = makePrisma(Array.from({ length: 5001 }, () => deposit(1)));
        const result = await new analytics_service_1.AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());
        expect(prisma.expense.findMany.mock.calls[0][0].take).toBe(5001);
        expect(result.truncated).toBe(true);
        expect(result.rows).toHaveLength(5000);
    });
    it('does not report truncation when the rows fit', async () => {
        const prisma = makePrisma([deposit(4.5), deposit(2)]);
        const result = await new analytics_service_1.AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());
        expect(result.truncated).toBe(false);
        expect(result.rows).toHaveLength(2);
    });
    it('refuses a fully encrypted account without querying it', async () => {
        const prisma = makePrisma([deposit(4.5)], 2);
        const result = await new analytics_service_1.AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());
        expect(result).toEqual({ encryptionRestricted: true, rows: [], truncated: false });
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
});
describe('AnalyticsService.getDiscountRows', () => {
    const makePrisma = (rows, encryptionTier = 0) => ({
        account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier }) },
        expense: { findMany: jest.fn().mockResolvedValue(rows) },
    });
    const cache = () => ({ get: jest.fn().mockResolvedValue(null), set: jest.fn() });
    const discount = (n) => ({
        date: new Date('2026-08-14'),
        merchant: 'Biedronka',
        description: null,
        discountAmount: String(n),
        currencyCode: 'PLN',
    });
    it('selects only receipts that actually carried a discount', async () => {
        const prisma = makePrisma([discount(4.5)]);
        await new analytics_service_1.AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date('2026-08-01'), new Date('2026-08-31'));
        const args = prisma.expense.findMany.mock.calls[0][0];
        expect(args.where.discountAmount).toEqual({ gt: 0 });
        expect(args.where.accountId).toBe('acc-1');
        expect(args.where.date).toEqual({ gte: new Date('2026-08-01'), lte: new Date('2026-08-31') });
    });
    it('leaves out deleted rows, planned expenses and split receivables', async () => {
        const prisma = makePrisma([]);
        await new analytics_service_1.AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.isDeleted).toBe(false);
        expect(where.isPlanned).toBe(false);
        expect(where.isSplitReceivable).toBe(false);
    });
    it('returns the newest receipts first', async () => {
        const prisma = makePrisma([]);
        await new analytics_service_1.AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());
        expect(prisma.expense.findMany.mock.calls[0][0].orderBy).toEqual({ date: 'desc' });
    });
    it('reports truncation instead of presenting a capped total as complete', async () => {
        const prisma = makePrisma(Array.from({ length: 5001 }, () => discount(1)));
        const result = await new analytics_service_1.AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());
        expect(prisma.expense.findMany.mock.calls[0][0].take).toBe(5001);
        expect(result.truncated).toBe(true);
        expect(result.rows).toHaveLength(5000);
    });
    it('does not report truncation when the rows fit', async () => {
        const prisma = makePrisma([discount(4.5), discount(2)]);
        const result = await new analytics_service_1.AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());
        expect(result.truncated).toBe(false);
        expect(result.rows).toHaveLength(2);
    });
    it('refuses a fully encrypted account without querying it', async () => {
        const prisma = makePrisma([discount(4.5)], 2);
        const result = await new analytics_service_1.AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());
        expect(result).toEqual({ encryptionRestricted: true, rows: [], truncated: false });
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=analytics.service.spec.js.map