import { DigestService } from './digest.service';

type Row = Record<string, any>;

const NOW = new Date('2026-12-05T12:00:00.000Z');
const day = (d: string) => new Date(`${d}T00:00:00.000Z`);

function inRange(row: Row, where: Row) {
  const t = row.date.getTime();
  return t >= where.date.gte.getTime() && t < where.date.lt.getTime();
}

function makePrisma(opts: { expenses?: Row[]; incomes?: Row[]; cached?: Row | null; accountCurrency?: string }) {
  const expenses = opts.expenses ?? [];
  const incomes = opts.incomes ?? [];
  return {
    account: {
      findUnique: jest.fn(async () => ({ encryptionTier: 0, currencyCode: opts.accountCurrency ?? 'PLN' })),
    },
    monthlyDigestCache: {
      findUnique: jest.fn(async () => opts.cached ?? null),
      upsert: jest.fn(async () => undefined),
    },
    expense: {
      findMany: jest.fn(async ({ where }: Row) => expenses.filter((r) => inRange(r, where) && !r.isPlanned)),
    },
    income: { findMany: jest.fn(async ({ where }: Row) => incomes.filter((r) => inRange(r, where))) },
    category: {
      findMany: jest.fn(async () => [
        { id: 'food', name: 'Food' },
        { id: 'fun', name: 'Fun' },
      ]),
    },
  };
}

// 1 EUR = 4 PLN; no USD rate here. Convention: `1 base = rates[X] X`.
const RATES: Record<string, Record<string, number>> = { PLN: { PLN: 1, EUR: 0.25 }, EUR: { EUR: 1, PLN: 4 } };
const rateProvider = () => ({ getRates: jest.fn(async (base: string) => ({ rates: RATES[base] })) });

describe('DigestService.getDigest (ABA-930)', () => {
  beforeAll(() => jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }));
  afterAll(() => jest.useRealTimers());

  it('does not serve the open month from a cache written days ago, even if its expiry is a week out', async () => {
    const stale = {
      createdAt: new Date('2026-12-01T09:00:00.000Z'),
      expiresAt: new Date('2026-12-08T09:00:00.000Z'),
      data: { cacheVersion: 2, currencyCode: 'PLN', totalIncome: 0, totalExpenses: 0 },
    };
    const prisma = makePrisma({
      cached: stale,
      expenses: [{ amount: 7842, currencyCode: 'PLN', categoryId: 'food', date: day('2026-12-03') }],
    });
    const svc = new DigestService(prisma as any, rateProvider() as any);
    const { digest } = await svc.getDigest('a1', '2026-12', 'PLN');
    expect(digest.totalExpenses).toBe(7842);
    // The fresh result is cached for at most 10 minutes.
    const { create } = (prisma.monthlyDigestCache.upsert.mock.calls[0] as any)[0];
    expect(create.expiresAt.getTime() - NOW.getTime()).toBeLessThanOrEqual(10 * 60 * 1000);
  });

  it('serves a closed month from a fresh cache in the same currency', async () => {
    const cached = {
      createdAt: new Date('2026-12-02T09:00:00.000Z'),
      expiresAt: new Date('2026-12-09T09:00:00.000Z'),
      data: { cacheVersion: 2, currencyCode: 'PLN', totalIncome: 1, totalExpenses: 2 },
    };
    const prisma = makePrisma({ cached });
    const svc = new DigestService(prisma as any, rateProvider() as any);
    const { digest } = await svc.getDigest('a1', '2026-10', 'PLN');
    expect(digest.totalExpenses).toBe(2);
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });

  it('a currency change misses the cache', async () => {
    const cached = {
      createdAt: new Date('2026-12-02T09:00:00.000Z'),
      expiresAt: new Date('2026-12-09T09:00:00.000Z'),
      data: { cacheVersion: 2, currencyCode: 'PLN', totalIncome: 1, totalExpenses: 2 },
    };
    const prisma = makePrisma({
      cached,
      expenses: [{ amount: 40, currencyCode: 'PLN', categoryId: 'food', date: day('2026-10-10') }],
    });
    const svc = new DigestService(prisma as any, rateProvider() as any);
    const { digest } = await svc.getDigest('a1', '2026-10', 'EUR');
    expect(digest.currencyCode).toBe('EUR');
    expect(digest.totalExpenses).toBe(10);
  });

  it('a pre-ABA-930 cache row (no version) is a miss', async () => {
    const cached = {
      createdAt: new Date('2026-12-02T09:00:00.000Z'),
      expiresAt: new Date('2026-12-09T09:00:00.000Z'),
      data: { currencyCode: 'PLN', totalIncome: 0, totalExpenses: 0 },
    };
    const prisma = makePrisma({
      cached,
      expenses: [{ amount: 40, currencyCode: 'PLN', categoryId: 'food', date: day('2026-10-10') }],
    });
    const { digest } = await new DigestService(prisma as any, rateProvider() as any).getDigest('a1', '2026-10', 'PLN');
    expect(digest.totalExpenses).toBe(40);
  });

  it('converts every currency into the caller currency — totals, top categories and the previous month', async () => {
    const prisma = makePrisma({
      expenses: [
        { amount: 100, currencyCode: 'PLN', categoryId: 'food', date: day('2026-11-02') },
        { amount: 50, currencyCode: 'EUR', categoryId: 'fun', date: day('2026-11-30') }, // 200 PLN, last day
        { amount: 25, currencyCode: 'EUR', categoryId: 'food', date: day('2026-10-15') }, // prev: 100 PLN
      ],
      incomes: [
        { amount: 250, currencyCode: 'EUR', date: day('2026-11-10') }, // 1000 PLN
        { amount: 500, currencyCode: 'PLN', date: day('2026-10-10') },
      ],
    });
    const provider = rateProvider();
    const { digest } = await new DigestService(prisma as any, provider as any).getDigest('a1', '2026-11', 'PLN');
    expect(provider.getRates).toHaveBeenCalledWith('PLN');
    expect(digest.currencyCode).toBe('PLN');
    expect(digest.totalExpenses).toBe(300);
    expect(digest.totalIncome).toBe(1000);
    expect(digest.fxApproximate).toBe(false);
    expect(digest.topCategories[0]).toMatchObject({ categoryId: 'fun', name: 'Fun', amount: 200 });
    expect(digest.topCategories[1]).toMatchObject({ categoryId: 'food', amount: 100 });
    expect(digest.expenseChange).toBe(200); // 100 -> 300
    expect(digest.incomeChange).toBe(100); // 500 -> 1000
  });

  it('excludes an amount with an unknown rate and flags fxApproximate', async () => {
    const prisma = makePrisma({
      expenses: [
        { amount: 100, currencyCode: 'PLN', categoryId: 'food', date: day('2026-11-02') },
        { amount: 999, currencyCode: 'USD', categoryId: 'fun', date: day('2026-11-03') },
      ],
    });
    const { digest } = await new DigestService(prisma as any, rateProvider() as any).getDigest('a1', '2026-11', 'PLN');
    expect(digest.totalExpenses).toBe(100);
    expect(digest.fxApproximate).toBe(true);
    expect(digest.topCategories.map((c) => c.categoryId)).toEqual(['food']);
    // An approximate result is cached only briefly, so it heals once the rate is known.
    const { create } = (prisma.monthlyDigestCache.upsert.mock.calls[0] as any)[0];
    expect(create.expiresAt.getTime() - NOW.getTime()).toBeLessThanOrEqual(10 * 60 * 1000);
  });

  it('uses UTC date bounds with an exclusive first-of-next-month end, and excludes planned expenses', async () => {
    const prisma = makePrisma({});
    await new DigestService(prisma as any, rateProvider() as any).getDigest('a1', '2026-11', 'PLN');
    const where = (prisma.expense.findMany.mock.calls[0] as any)[0].where;
    expect(where.date.gte.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(where.date.lt.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(where.date.lte).toBeUndefined();
    expect(where.isPlanned).toBe(false);
    expect(where.isSplitReceivable).toBe(false);
    expect(where.isDebt).toBeUndefined();
  });

  it('closed, exact results are cached for a week', async () => {
    const prisma = makePrisma({
      expenses: [{ amount: 10, currencyCode: 'PLN', categoryId: 'food', date: day('2026-10-02') }],
    });
    await new DigestService(prisma as any, rateProvider() as any).getDigest('a1', '2026-10', 'PLN');
    const { create } = (prisma.monthlyDigestCache.upsert.mock.calls[0] as any)[0];
    expect(create.expiresAt.getTime() - NOW.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
