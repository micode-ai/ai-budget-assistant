"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const financial_month_1 = require("../../common/utils/financial-month");
const safe_to_spend_service_1 = require("./safe-to-spend.service");
function buildToday(year, month, day) {
    return new Date(year, month - 1, day, 12, 0, 0, 0);
}
function makeService(overrides) {
    const { walletBalances = [], incomes = [], subscriptions = [], recurringExpenses = [], goals = [], rates = null, monthAnchorDay = null, } = overrides;
    const prisma = {
        account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay }) },
        income: { findMany: jest.fn().mockResolvedValue(incomes) },
        userSubscription: { findMany: jest.fn().mockResolvedValue(subscriptions) },
        expense: {
            findMany: jest.fn().mockResolvedValue(recurringExpenses.map((e) => ({
                recurringId: e.recurringId,
                recurringPeriod: e.recurringPeriod,
                date: e.date,
                amount: String(e.amount),
                currencyCode: e.currencyCode,
            }))),
        },
        savingsGoal: { findMany: jest.fn().mockResolvedValue(goals) },
    };
    const walletService = {
        getSummary: jest.fn().mockResolvedValue({ balances: walletBalances }),
        isBalanceUnset: jest.fn().mockResolvedValue(false),
    };
    const exchangeRateService = {
        getRates: jest.fn().mockImplementation(async () => {
            if (rates === null)
                throw new Error('No rates');
            return { rates };
        }),
    };
    const cacheService = {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue(undefined),
    };
    return new safe_to_spend_service_1.SafeToSpendService(prisma, walletService, exchangeRateService, cacheService);
}
describe('computeSafeToSpend (shared-utils formula)', () => {
    const { computeSafeToSpend } = require('@budget/shared-utils');
    it('returns correct projections with no obligations', () => {
        const result = computeSafeToSpend({
            walletBalance: 1000,
            expectedIncome: 0,
            upcomingSubscriptions: 0,
            upcomingRecurring: 0,
            goalContributions: 0,
            buffer: 0,
            daysRemaining: 10,
        });
        expect(result.projectedObligations).toBe(0);
        expect(result.projectedAvailable).toBe(1000);
        expect(result.safeToSpendToday).toBe(100);
    });
    it('clamps safeToSpendToday to 0 when projectedAvailable is negative', () => {
        const result = computeSafeToSpend({
            walletBalance: 100,
            expectedIncome: 0,
            upcomingSubscriptions: 500,
            upcomingRecurring: 0,
            goalContributions: 0,
            buffer: 0,
            daysRemaining: 5,
        });
        expect(result.projectedAvailable).toBe(-400);
        expect(result.safeToSpendToday).toBe(0);
    });
    it('applies buffer correctly', () => {
        const result = computeSafeToSpend({
            walletBalance: 1100,
            expectedIncome: 0,
            upcomingSubscriptions: 100,
            upcomingRecurring: 0,
            goalContributions: 0,
            buffer: 200,
            daysRemaining: 10,
        });
        expect(result.projectedAvailable).toBe(1000);
        expect(result.safeToSpendToday).toBe(80);
    });
    it('uses max(1, daysRemaining) to avoid division by zero', () => {
        const result = computeSafeToSpend({
            walletBalance: 500,
            expectedIncome: 0,
            upcomingSubscriptions: 0,
            upcomingRecurring: 0,
            goalContributions: 0,
            buffer: 0,
            daysRemaining: 0,
        });
        expect(result.safeToSpendToday).toBe(500);
    });
});
describe('SafeToSpendService.compute', () => {
    it('returns safeToSpendToday=0 when there is no income and wallet is empty', async () => {
        const service = makeService({ walletBalances: [], rates: null });
        const result = await service.compute('acc-1', 'user-1', 'PLN');
        expect(result.safeToSpendToday).toBe(0);
        expect(result.baseCurrency).toBe('PLN');
        expect(result.incomeInferred).toBe(false);
        expect(result.breakdown.walletBalance).toBe(0);
    });
    it("ends the horizon with the account's financial month when it has an anchor day (ABA-789)", async () => {
        const today = new Date();
        const anchor = (today.getDate() % 28) + 1;
        const end = (0, financial_month_1.financialMonth)(today, anchor).end;
        const service = makeService({ walletBalances: [{ currencyCode: 'PLN', currentBalance: 1000 }], monthAnchorDay: anchor });
        const result = await service.compute('acc-1', 'user-1', 'PLN');
        expect(result.horizonDate).toBe(`${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`);
    });
    it('no-income case: horizon = end of month, incomeInferred = false', async () => {
        const today = new Date();
        const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        const service = makeService({
            walletBalances: [{ currencyCode: 'PLN', currentBalance: 1000 }],
            rates: null,
        });
        const result = await service.compute('acc-1', 'user-1', 'PLN');
        expect(result.incomeInferred).toBe(false);
        expect(result.breakdown.expectedIncome).toBe(0);
        expect(result.horizonDate).toBe(`${endOfMonth.getFullYear()}-${String(endOfMonth.getMonth() + 1).padStart(2, '0')}-${String(endOfMonth.getDate()).padStart(2, '0')}`);
        expect(result.safeToSpendToday).toBeGreaterThan(0);
    });
    it('multi-currency: wallet with two currencies when rates are available', async () => {
        const service = makeService({
            walletBalances: [
                { currencyCode: 'PLN', currentBalance: 1000 },
                { currencyCode: 'USD', currentBalance: 100 },
            ],
            rates: { PLN: 4.0, USD: 1.0, EUR: 0.9 },
        });
        const result = await service.compute('acc-1', 'user-1', 'USD');
        expect(result.breakdown.walletBalance).toBeCloseTo(350, 0);
        expect(result.fxApproximate).toBe(true);
    });
    it('negative projectedAvailable clamps safeToSpendToday to 0', async () => {
        jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval'] });
        jest.setSystemTime(new Date('2026-06-10T10:00:00Z'));
        const today = new Date();
        const nextWeek = new Date(today);
        nextWeek.setDate(nextWeek.getDate() + 3);
        const service = makeService({
            walletBalances: [{ currencyCode: 'USD', currentBalance: 100 }],
            subscriptions: [
                {
                    amount: 500,
                    currencyCode: 'USD',
                    billingCycle: 'monthly',
                    nextRenewalDate: nextWeek,
                    isActive: true,
                },
            ],
            rates: null,
        });
        try {
            const result = await service.compute('acc-1', 'user-1', 'USD');
            expect(result.safeToSpendToday).toBe(0);
            expect(result.projectedAvailable).toBeLessThan(0);
        }
        finally {
            jest.useRealTimers();
        }
    });
    it('safeToSpendCacheKey returns correct key format', () => {
        expect((0, safe_to_spend_service_1.safeToSpendCacheKey)('acc-123', 'EUR')).toBe('sts:acc-123:EUR');
    });
});
describe('SafeToSpendService — split receivable filter', () => {
    it('excludes split receivables from spend but still counts a standalone debt', async () => {
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay: null }) },
            income: { findMany: jest.fn().mockResolvedValue([]) },
            userSubscription: { findMany: jest.fn().mockResolvedValue([]) },
            expense: { findMany: jest.fn().mockResolvedValue([]) },
            savingsGoal: { findMany: jest.fn().mockResolvedValue([]) },
        };
        const walletService = {
            getSummary: jest.fn().mockResolvedValue({ balances: [] }),
            isBalanceUnset: jest.fn().mockResolvedValue(false),
        };
        const exchangeRateService = {
            getRates: jest.fn().mockRejectedValue(new Error('no rates')),
        };
        const cacheService = {
            get: jest.fn().mockResolvedValue(null),
            set: jest.fn().mockResolvedValue(undefined),
        };
        const service = new safe_to_spend_service_1.SafeToSpendService(prisma, walletService, exchangeRateService, cacheService);
        await service.compute('acc-1', 'user-1', 'USD');
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.isSplitReceivable).toBe(false);
        expect(where.isDebt).toBeUndefined();
    });
});
describe('SafeToSpendService.checkAffordability', () => {
    it('returns within_safe when amount <= safeToSpendToday', async () => {
        const service = makeService({
            walletBalances: [{ currencyCode: 'USD', currentBalance: 2000 }],
            rates: null,
        });
        const verdict = await service.checkAffordability('acc-1', 'user-1', 'USD', 10, 'USD');
        expect(verdict.affordable).toBe(true);
        expect(verdict.reasonCode).toBe('within_safe');
        expect(verdict.amountInBase).toBe(10);
        expect(verdict.baseCurrency).toBe('USD');
    });
    it('returns over_available when amount > projectedAvailable', async () => {
        const service = makeService({
            walletBalances: [{ currencyCode: 'USD', currentBalance: 50 }],
            rates: null,
        });
        const verdict = await service.checkAffordability('acc-1', 'user-1', 'USD', 999, 'USD');
        expect(verdict.affordable).toBe(false);
        expect(verdict.reasonCode).toBe('over_available');
    });
    it('does not issue a yes/no verdict on a foreign amount with no exchange rate', async () => {
        const service = makeService({
            walletBalances: [{ currencyCode: 'USD', currentBalance: 2000 }],
            rates: { USD: 1 },
        });
        const verdict = await service.checkAffordability('acc-1', 'user-1', 'USD', 5, 'JPY');
        expect(verdict.reasonCode).toBe('currency_unconvertible');
        expect(verdict.affordable).toBe(false);
        expect(verdict.amountInBase).toBe(0);
    });
    it('does not issue a verdict when rates are unavailable entirely', async () => {
        const service = makeService({
            walletBalances: [{ currencyCode: 'USD', currentBalance: 2000 }],
            rates: null,
        });
        const verdict = await service.checkAffordability('acc-1', 'user-1', 'USD', 5, 'EUR');
        expect(verdict.reasonCode).toBe('currency_unconvertible');
    });
});
//# sourceMappingURL=safe-to-spend.service.spec.js.map