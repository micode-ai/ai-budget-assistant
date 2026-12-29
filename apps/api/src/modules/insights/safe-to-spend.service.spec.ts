import { financialMonth } from '../../common/utils/financial-month';
import { SafeToSpendService, safeToSpendCacheKey } from './safe-to-spend.service';

// ---------------------------------------------------------------------------
// Lightweight stubs — no NestJS TestingModule needed for a pure-logic service.
// ---------------------------------------------------------------------------

function makeService(overrides: {
  walletBalances?: Array<{ currencyCode: string; currentBalance: number }>;
  incomes?: Array<{ amount: number; currencyCode: string; description: string; date: Date }>;
  subscriptions?: Array<{ amount: number; currencyCode: string; billingCycle: string; nextRenewalDate: Date; isActive: boolean }>;
  recurringExpenses?: Array<{ recurringId: string; recurringPeriod: string; date: Date; amount: number; currencyCode: string }>;
  goals?: Array<{ id: string; name: string; targetAmount: number; currentAmount: number; currencyCode: string; deadline: Date; status: string }>;
  rates?: Record<string, number> | null;
  installments?: Array<{ amount: number; dueDate: Date; plan: { name: string; currencyCode: string; categoryId: string | null } }>;
  monthAnchorDay?: number | null;
}): SafeToSpendService {
  const {
    walletBalances = [],
    incomes = [],
    subscriptions = [],
    recurringExpenses = [],
    goals = [],
    rates = null,
    installments = [],
    monthAnchorDay = null,
  } = overrides;

  const prisma: any = {
    account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay }) },
    income: { findMany: jest.fn().mockResolvedValue(incomes) },
    userSubscription: { findMany: jest.fn().mockResolvedValue(subscriptions) },
    expense: {
      findMany: jest.fn().mockResolvedValue(
        recurringExpenses.map((e) => ({
          recurringId: e.recurringId,
          recurringPeriod: e.recurringPeriod,
          date: e.date,
          amount: String(e.amount),
          currencyCode: e.currencyCode,
        })),
      ),
    },
    savingsGoal: { findMany: jest.fn().mockResolvedValue(goals) },
    installmentPayment: { findMany: jest.fn().mockResolvedValue(installments) },
  };

  const walletService: any = {
    getSummary: jest.fn().mockResolvedValue({ balances: walletBalances }),
    isBalanceUnset: jest.fn().mockResolvedValue(false),
  };

  const exchangeRateService: any = {
    getRates: jest.fn().mockImplementation(async () => {
      if (rates === null) throw new Error('No rates');
      return { rates };
    }),
  };

  const cacheService: any = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };

  return new SafeToSpendService(prisma, walletService, exchangeRateService, cacheService);
}

// ---------------------------------------------------------------------------
// computeSafeToSpend helper (pure formula)
// ---------------------------------------------------------------------------
describe('computeSafeToSpend (shared-utils formula)', () => {
  // Import the pure function
  // eslint-disable-next-line @typescript-eslint/no-require-imports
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
    expect(result.safeToSpendToday).toBe(100); // 1000 / 10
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
    expect(result.safeToSpendToday).toBe(0); // max(0, ...)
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
    // projectedAvailable = 1100 - 100 = 1000; safeToSpendToday = (1000 - 200) / 10 = 80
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
    expect(result.safeToSpendToday).toBe(500); // daysRemaining clamped to 1
  });
});

// ---------------------------------------------------------------------------
// SafeToSpendService.compute integration-style tests (no I/O, mocked)
// ---------------------------------------------------------------------------
describe('SafeToSpendService.compute', () => {
  it('subtracts unpaid plan payments and shows them in the breakdown', async () => {
    const service = makeService({
      walletBalances: [{ currencyCode: 'PLN', currentBalance: 1000 }],
      installments: [{ amount: 474, dueDate: new Date(), plan: { name: 'Gas', currencyCode: 'PLN', categoryId: null } }],
    });
    const r = await service.compute('acc', 'user', 'PLN');
    expect(r.breakdown.upcomingInstallments).toBe(474);
    expect(r.projectedAvailable).toBe(526);
  });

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
    const anchor = (today.getDate() % 28) + 1; // never today's day, so the month end is not today
    const end = financialMonth(today, anchor).end;
    const service = makeService({ walletBalances: [{ currencyCode: 'PLN', currentBalance: 1000 }], monthAnchorDay: anchor });
    const result = await service.compute('acc-1', 'user-1', 'PLN');
    expect(result.horizonDate).toBe(
      `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`,
    );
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
    expect(result.horizonDate).toBe(
      `${endOfMonth.getFullYear()}-${String(endOfMonth.getMonth() + 1).padStart(2, '0')}-${String(endOfMonth.getDate()).padStart(2, '0')}`,
    );
    expect(result.safeToSpendToday).toBeGreaterThan(0);
  });

  it('multi-currency: wallet with two currencies when rates are available', async () => {
    const service = makeService({
      walletBalances: [
        { currencyCode: 'PLN', currentBalance: 1000 },
        { currencyCode: 'USD', currentBalance: 100 },
      ],
      rates: { PLN: 4.0, USD: 1.0, EUR: 0.9 }, // 1 USD = 4 PLN => 100 USD = 25 USD in USD, but base is USD
      // Actually: base=USD, rates[PLN]=4.0 means 1 USD = 4 PLN => 1 PLN = 1/4 USD = 0.25 USD
    });
    const result = await service.compute('acc-1', 'user-1', 'USD');
    // USD wallet: 100 USD stays as 100 USD
    // PLN wallet: 1000 PLN * (1/4) = 250 USD
    expect(result.breakdown.walletBalance).toBeCloseTo(350, 0);
    expect(result.fxApproximate).toBe(true);
  });

  it('negative projectedAvailable clamps safeToSpendToday to 0', async () => {
    // Wallet has 100 USD, subscriptions cost 500 USD this month
    // Pin the clock mid-month so "+3 days" never crosses into the next financial month.
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval'] });
    jest.setSystemTime(new Date('2026-06-10T10:00:00Z'));
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 3); // subscription due in 3 days, within month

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
    } finally {
      jest.useRealTimers();
    }
  });

  it('safeToSpendCacheKey returns correct key format', () => {
    expect(safeToSpendCacheKey('acc-123', 'EUR')).toBe('sts:acc-123:EUR');
  });
});

// ---------------------------------------------------------------------------
// SafeToSpendService — split receivable filter
// ---------------------------------------------------------------------------
describe('SafeToSpendService — split receivable filter', () => {
  it('excludes split receivables from spend but still counts a standalone debt', async () => {
    // Built inline (not via makeService) because makeService doesn't expose
    // the prisma mock needed to assert on the call's `where` clause.
    const prisma: any = {
      account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay: null }) },
      income: { findMany: jest.fn().mockResolvedValue([]) },
      userSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      expense: { findMany: jest.fn().mockResolvedValue([]) },
      savingsGoal: { findMany: jest.fn().mockResolvedValue([]) },
      installmentPayment: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const walletService: any = {
      getSummary: jest.fn().mockResolvedValue({ balances: [] }),
      isBalanceUnset: jest.fn().mockResolvedValue(false),
    };
    const exchangeRateService: any = {
      getRates: jest.fn().mockRejectedValue(new Error('no rates')),
    };
    const cacheService: any = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const service = new SafeToSpendService(prisma, walletService, exchangeRateService, cacheService);
    await service.compute('acc-1', 'user-1', 'USD');

    const where = (prisma.expense.findMany as jest.Mock).mock.calls[0][0].where;
    // The marker the split feature sets — must be filtered out.
    expect(where.isSplitReceivable).toBe(false);
    // But NOT isDebt: for a standalone cash loan the debt row IS the outflow, so
    // filtering on it would rewrite the numbers of every user tracking debts.
    expect(where.isDebt).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// SafeToSpendService.checkAffordability tests
// ---------------------------------------------------------------------------
describe('SafeToSpendService.checkAffordability', () => {
  it('returns within_safe when amount <= safeToSpendToday', async () => {
    const service = makeService({
      walletBalances: [{ currencyCode: 'USD', currentBalance: 2000 }],
      rates: null,
    });
    // With 2000 USD and ~20 days left, safeToSpendToday ~ 100 USD/day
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

  const sts = (over: { projected: number; income?: number; goals?: number; safe?: number }) => ({
    baseCurrency: 'USD',
    safeToSpendToday: over.safe ?? 10,
    projectedAvailable: over.projected,
    daysRemaining: 10,
    horizonDate: '2026-07-10',
    incomeInferred: !!over.income,
    fxApproximate: false,
    breakdown: { expectedIncome: over.income ?? 0, goalContributions: over.goals ?? 0 },
  });
  const goal = {
    id: 'g1',
    name: 'Vacation',
    status: 'active',
    targetAmount: 1000,
    currentAmount: 0,
    currencyCode: 'USD',
    deadline: new Date(Date.now() + 100 * 86_400_000), // 10 USD a day
  };

  it('counts the expected income once', async () => {
    const service = makeService({});
    // 100 now, 1000 on payday.
    jest.spyOn(service, 'compute').mockResolvedValue(sts({ projected: 1100, income: 1000 }) as any);
    const verdict = (amount: number) => service.checkAffordability('acc-1', 'user-1', 'USD', amount, 'USD');
    await expect(verdict(90)).resolves.toMatchObject({ affordable: true, reasonCode: 'within_available_tight' });
    await expect(verdict(500)).resolves.toMatchObject({
      affordable: false,
      reasonCode: 'wait_until_income',
      suggestedDate: '2026-07-10',
    });
    await expect(verdict(1500)).resolves.toMatchObject({ affordable: false, reasonCode: 'over_available' });
  });

  it('names a goal only when the purchase takes money set aside for goals', async () => {
    const service = makeService({ goals: [goal] });
    jest.spyOn(service, 'compute').mockResolvedValue(sts({ projected: 200, goals: 100 }) as any);
    const verdict = (amount: number) => service.checkAffordability('acc-1', 'user-1', 'USD', amount, 'USD');
    await expect(verdict(5)).resolves.toMatchObject({ reasonCode: 'within_safe', goalImpact: undefined });
    await expect(verdict(150)).resolves.toMatchObject({ reasonCode: 'within_available_tight', goalImpact: undefined });
    await expect(verdict(245)).resolves.toMatchObject({
      affordable: true,
      reasonCode: 'delays_goal',
      goalImpact: { goalName: 'Vacation', slipDays: 5 },
    });
    await expect(verdict(301)).resolves.toMatchObject({ affordable: false, reasonCode: 'over_available' });
  });

  it('does not issue a yes/no verdict on a foreign amount with no exchange rate', async () => {
    const service = makeService({
      walletBalances: [{ currencyCode: 'USD', currentBalance: 2000 }],
      rates: { USD: 1 }, // no rate for JPY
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
