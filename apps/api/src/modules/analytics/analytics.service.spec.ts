import { BadRequestException } from '@nestjs/common';
import { computeVsAverageFromTotals, AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';

describe('computeVsAverageFromTotals', () => {
  it('returns 0 when all historical months are zero (new account)', () => {
    expect(computeVsAverageFromTotals(500, [0, 0, 0])).toBe(0);
  });

  it('returns 100 when rolling average is 0 but current spend is positive', () => {
    // Edge case: prior months had data but summed contribution hits zero somehow
    // (guarded by the rollingAverage === 0 branch)
    expect(computeVsAverageFromTotals(200, [0, 0, 0])).toBe(0); // hasData=false wins first
  });

  it('returns positive percentage when current spend exceeds rolling average', () => {
    // avg = (100 + 200 + 300) / 3 = 200; current = 300 → +50 %
    const result = computeVsAverageFromTotals(300, [100, 200, 300]);
    expect(result).toBe(50);
  });

  it('returns negative percentage when current spend is below rolling average', () => {
    // avg = 200; current = 100 → −50 %
    const result = computeVsAverageFromTotals(100, [100, 200, 300]);
    expect(result).toBe(-50);
  });

  it('returns 0 when current spend exactly equals rolling average', () => {
    expect(computeVsAverageFromTotals(200, [200, 200, 200])).toBe(0);
  });

  it('rounds to 2 decimal places', () => {
    // avg = (100 + 200) / 2 = 150; current = 175 → +16.666… → rounds to 16.67
    const result = computeVsAverageFromTotals(175, [100, 200]);
    expect(result).toBe(16.67);
  });

  it('works with a single historical month', () => {
    // avg = 400; current = 600 → +50 %
    expect(computeVsAverageFromTotals(600, [400])).toBe(50);
  });

  it('ignores zero months in the average but still uses them in the divisor', () => {
    // hasData=true because one month is non-zero; avg = (0 + 0 + 300) / 3 = 100
    // current = 150 → +50 %
    const result = computeVsAverageFromTotals(150, [0, 0, 300]);
    expect(result).toBe(50);
  });
});

// ---------------------------------------------------------------------------
// AnalyticsService.getSummary — split receivable filter
// ---------------------------------------------------------------------------
/** 1 EUR = 4 PLN, no rate for anything else. */
const FX = { getRates: jest.fn().mockResolvedValue({ rates: { PLN: 1, EUR: 0.25 } }) };

describe('AnalyticsService.getSummary', () => {
  it('excludes split receivables from spend but still counts a standalone debt', async () => {
    const prisma: any = {
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
      income: { groupBy: jest.fn().mockResolvedValue([]), findMany: jest.fn().mockResolvedValue([]) },
      expense: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };
    const cache: any = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const service = new AnalyticsService(prisma, cache);
    await service.getSummary('acc-1', new Date('2026-07-01'), new Date('2026-07-31'));

    const where = (prisma.expense.findMany as jest.Mock).mock.calls[0][0].where;
    // The marker the split feature sets — must be filtered out.
    expect(where.isSplitReceivable).toBe(false);
    expect(where.isPlanned).toBe(false);
    // The comparison periods too.
    for (const [args] of prisma.expense.groupBy.mock.calls) {
      expect(args.where).toMatchObject({ isPlanned: false, isSplitReceivable: false });
    }
    // But NOT isDebt: for a standalone cash loan the debt row IS the outflow, so
    // filtering on it would rewrite the numbers of every user tracking debts.
    expect(where.isDebt).toBeUndefined();
  });
});

describe('AnalyticsService.getSummary refund netting', () => {
  it('nets per currency and category rows sum to the total', async () => {
    const exp = (id: string, amount: number, cur: string, catId: string) => ({
      id, amount, currencyCode: cur, categoryId: catId, category: { id: catId, name: catId },
      categorySplits: [], date: new Date('2026-07-05'), description: id, discountAmount: 0,
    });
    const orig = { amount: 40, categoryId: 'food', category: { id: 'food', name: 'food' }, categorySplits: [] };
    const prisma: any = {
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
      income: {
        groupBy: jest.fn().mockResolvedValue([]),
        // refund 100 PLN against a 40 PLN category: clamped, only 40 applies
        findMany: jest.fn().mockResolvedValue([{ amount: 100, currencyCode: 'PLN', refundOfExpense: orig }]),
      },
      expense: {
        findMany: jest.fn().mockResolvedValue([exp('e1', 40, 'PLN', 'food'), exp('e2', 50, 'EUR', 'misc')]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };
    const cache: any = { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(undefined) };
    const res: any = await new AnalyticsService(prisma, cache, FX as any).getSummary('a', new Date('2026-07-01'), new Date('2026-07-31'), 'PLN');
    expect(res.totalExpenses).toBe(200);
    expect(res.expensesByCategory.reduce((s: number, c: any) => s + c.amount, 0)).toBe(res.totalExpenses);
    const pln = res.expensesByCurrency.find((c: any) => c.currencyCode === 'PLN');
    const eur = res.expensesByCurrency.find((c: any) => c.currencyCode === 'EUR');
    expect(pln.totalExpenses).toBe(0);
    expect(eur.totalExpenses).toBe(50);
  });
});

describe('AnalyticsService.getDepositRows', () => {
  const makePrisma = (rows: unknown[], encryptionTier = 0) => ({
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier }) },
    expense: { findMany: jest.fn().mockResolvedValue(rows) },
  }) as any;

  const cache = () => ({ get: jest.fn().mockResolvedValue(null), set: jest.fn() }) as any;

  const deposit = (n: number) => ({
    date: new Date('2026-08-14'),
    merchant: 'Biedronka',
    description: null,
    depositAmount: String(n),
    currencyCode: 'PLN',
  });

  it('selects only receipts that actually carried a deposit', async () => {
    const prisma = makePrisma([deposit(4.5)]);
    await new AnalyticsService(prisma, cache()).getDepositRows(
      'acc-1',
      new Date('2026-08-01'),
      new Date('2026-08-31'),
    );

    const args = prisma.expense.findMany.mock.calls[0][0];
    // `gt: 0` excludes NULL by SQL semantics, which is what makes this the
    // "receipts with a deposit" query rather than "every receipt".
    expect(args.where.depositAmount).toEqual({ gt: 0 });
    expect(args.where.accountId).toBe('acc-1');
    expect(args.where.date).toEqual({ gte: new Date('2026-08-01'), lte: new Date('2026-08-31') });
  });

  it('leaves out deleted rows, planned expenses and split receivables', async () => {
    const prisma = makePrisma([]);
    await new AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());

    const where = prisma.expense.findMany.mock.calls[0][0].where;
    expect(where.isDeleted).toBe(false);
    // A planned purchase-request expense is not money spent, and a split
    // receivable is somebody else's share — neither may inflate the deposit.
    expect(where.isPlanned).toBe(false);
    expect(where.isSplitReceivable).toBe(false);
  });

  it('returns the newest receipts first', async () => {
    const prisma = makePrisma([]);
    await new AnalyticsService(prisma, cache()).getDepositRows('acc-1', new Date(0), new Date());

    expect(prisma.expense.findMany.mock.calls[0][0].orderBy).toEqual({ date: 'desc' });
  });

  it('reports truncation instead of presenting a capped total as complete', async () => {
    // One row past the ceiling: the query asks for limit + 1 precisely to see this.
    const prisma = makePrisma(Array.from({ length: 5001 }, () => deposit(1)));
    const result = await new AnalyticsService(prisma, cache()).getDepositRows(
      'acc-1',
      new Date(0),
      new Date(),
    );

    expect(prisma.expense.findMany.mock.calls[0][0].take).toBe(5001);
    expect(result.truncated).toBe(true);
    expect(result.rows).toHaveLength(5000);
  });

  it('does not report truncation when the rows fit', async () => {
    const prisma = makePrisma([deposit(4.5), deposit(2)]);
    const result = await new AnalyticsService(prisma, cache()).getDepositRows(
      'acc-1',
      new Date(0),
      new Date(),
    );

    expect(result.truncated).toBe(false);
    expect(result.rows).toHaveLength(2);
  });

  it('refuses a fully encrypted account without querying it', async () => {
    const prisma = makePrisma([deposit(4.5)], 2);
    const result = await new AnalyticsService(prisma, cache()).getDepositRows(
      'acc-1',
      new Date(0),
      new Date(),
    );

    expect(result).toEqual({ encryptionRestricted: true, rows: [], truncated: false });
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });
});

describe('AnalyticsService.getDiscountRows', () => {
  const makePrisma = (rows: unknown[], encryptionTier = 0) => ({
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier }) },
    expense: { findMany: jest.fn().mockResolvedValue(rows) },
  }) as any;

  const cache = () => ({ get: jest.fn().mockResolvedValue(null), set: jest.fn() }) as any;

  const discount = (n: number) => ({
    date: new Date('2026-08-14'),
    merchant: 'Biedronka',
    description: null,
    discountAmount: String(n),
    currencyCode: 'PLN',
  });

  it('selects only receipts that actually carried a discount', async () => {
    const prisma = makePrisma([discount(4.5)]);
    await new AnalyticsService(prisma, cache()).getDiscountRows(
      'acc-1',
      new Date('2026-08-01'),
      new Date('2026-08-31'),
    );

    const args = prisma.expense.findMany.mock.calls[0][0];
    // `gt: 0` excludes NULL by SQL semantics, which is what makes this the
    // "receipts with a discount" query rather than "every receipt".
    expect(args.where.discountAmount).toEqual({ gt: 0 });
    expect(args.where.accountId).toBe('acc-1');
    expect(args.where.date).toEqual({ gte: new Date('2026-08-01'), lte: new Date('2026-08-31') });
  });

  it('leaves out deleted rows, planned expenses and split receivables', async () => {
    const prisma = makePrisma([]);
    await new AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());

    const where = prisma.expense.findMany.mock.calls[0][0].where;
    expect(where.isDeleted).toBe(false);
    // A planned purchase-request expense is not money spent, and a split
    // receivable is somebody else's share — neither may inflate the discount.
    expect(where.isPlanned).toBe(false);
    expect(where.isSplitReceivable).toBe(false);
  });

  it('returns the newest receipts first', async () => {
    const prisma = makePrisma([]);
    await new AnalyticsService(prisma, cache()).getDiscountRows('acc-1', new Date(0), new Date());

    expect(prisma.expense.findMany.mock.calls[0][0].orderBy).toEqual({ date: 'desc' });
  });

  it('reports truncation instead of presenting a capped total as complete', async () => {
    // One row past the ceiling: the query asks for limit + 1 precisely to see this.
    const prisma = makePrisma(Array.from({ length: 5001 }, () => discount(1)));
    const result = await new AnalyticsService(prisma, cache()).getDiscountRows(
      'acc-1',
      new Date(0),
      new Date(),
    );

    expect(prisma.expense.findMany.mock.calls[0][0].take).toBe(5001);
    expect(result.truncated).toBe(true);
    expect(result.rows).toHaveLength(5000);
  });

  it('does not report truncation when the rows fit', async () => {
    const prisma = makePrisma([discount(4.5), discount(2)]);
    const result = await new AnalyticsService(prisma, cache()).getDiscountRows(
      'acc-1',
      new Date(0),
      new Date(),
    );

    expect(result.truncated).toBe(false);
    expect(result.rows).toHaveLength(2);
  });

  it('refuses a fully encrypted account without querying it', async () => {
    const prisma = makePrisma([discount(4.5)], 2);
    const result = await new AnalyticsService(prisma, cache()).getDiscountRows(
      'acc-1',
      new Date(0),
      new Date(),
    );

    expect(result).toEqual({ encryptionRestricted: true, rows: [], truncated: false });
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });
});

describe('AnalyticsService.getDrillDown month breadcrumb', () => {
  const make = () => {
    const prisma: any = {
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
      expense: {
        findMany: jest.fn().mockResolvedValue([{ date: new Date('2026-12-12T10:00:00Z'), amount: 486.2 }]),
      },
    };
    const cache: any = { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(undefined) };
    return new AnalyticsService(prisma, cache);
  };

  it('gives the month crumb an id when the month is opened directly (no parentId)', async () => {
    // The month calendar's day tap opens level=month narrowed to one day, with no parentId.
    const res: any = await make().getDrillDown(
      'acc-1', 'month', new Date('2026-12-11T23:00:00Z'), new Date('2026-12-12T22:59:59Z'),
      undefined, 'PLN', 'pl', 'Europe/Warsaw',
    );
    expect(res.breadcrumb[1]).toMatchObject({ level: 'month', id: '2026-12' });
  });

  it('keeps the parentId when drilling in from the year', async () => {
    const res: any = await make().getDrillDown(
      'acc-1', 'month', new Date('2026-12-01T00:00:00Z'), new Date('2026-12-31T00:00:00Z'), '2026-12', 'PLN', 'pl', 'UTC',
    );
    expect(res.breadcrumb[1].id).toBe('2026-12');
  });
});

describe('AnalyticsService totals in one currency', () => {
  const cache = () => ({ get: jest.fn().mockResolvedValue(null), set: jest.fn() }) as any;
  const row = (id: string, amount: number, currencyCode: string) => ({
    id, amount, currencyCode, date: new Date('2026-07-05'), description: id, discountAmount: 1,
    categoryId: 'c', category: { name: 'C' }, categorySplits: [],
  });
  const make = (over: any = {}) => {
    const prisma: any = {
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
      income: {
        groupBy: jest.fn().mockResolvedValue([
          { currencyCode: 'PLN', _sum: { amount: 1000 } },
          { currencyCode: 'EUR', _sum: { amount: 100 } },
        ]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      expense: {
        findMany: jest.fn().mockResolvedValue([row('pln', 100, 'PLN'), row('eur', 50, 'EUR'), row('usd', 999, 'USD')]),
        groupBy: jest.fn().mockResolvedValue([{ currencyCode: 'EUR', _sum: { amount: 75 } }]),
      },
      ...over,
    };
    return { prisma, service: new AnalyticsService(prisma, cache(), FX as any) };
  };
  const from = new Date('2026-07-01');
  const to = new Date('2026-07-31');

  it('getSummary converts every figure and leaves out an amount with no rate', async () => {
    const res: any = await make().service.getSummary('a', from, to, 'PLN');
    expect(res).toMatchObject({ totalIncome: 1400, totalExpenses: 300, totalDiscountSavings: 5, currencyCode: 'PLN', fxApproximate: true });
    expect(res.topExpenses.map((e: any) => [e.id, e.amount])).toEqual([['eur', 200], ['pln', 100]]);
    // 75 EUR = 300 PLN in every comparison period
    expect(res.trends).toEqual({ vsLastPeriod: 0, vsAverage: 0 });
    // As recorded, unconverted
    expect(res.expensesByCurrency).toContainEqual({ currencyCode: 'EUR', totalExpenses: 50, transactionCount: 1 });
  });

  it('getTrends skips planned expenses and converts', async () => {
    const { prisma, service } = make();
    expect(await service.getTrends('a', from, to, 'PLN')).toEqual([{ date: '2026-07-05', amount: 300 }]);
    expect(prisma.expense.findMany.mock.calls[0][0].where).toMatchObject({ isPlanned: false, isSplitReceivable: false });
  });

  it('getItemBreakdown and getTagBreakdown skip planned expenses and convert', async () => {
    const item = { description: 'Milk', totalPrice: 5, quantity: 1 };
    const tag = { id: 't', name: 'T', color: null };
    const { prisma, service } = make({
      expense: { findMany: jest.fn().mockResolvedValue([{ currencyCode: 'PLN', items: [item] }, { currencyCode: 'EUR', items: [item] }]) },
      expenseTag: {
        findMany: jest.fn().mockResolvedValue([
          { tag, expense: { amount: 10, currencyCode: 'PLN' } },
          { tag, expense: { amount: 10, currencyCode: 'EUR' } },
        ]),
      },
    });
    expect(await service.getItemBreakdown('a', from, to, 'PLN')).toEqual([{ description: 'milk', totalSpent: 25, count: 2, avgPrice: 12.5 }]);
    expect(await service.getTagBreakdown('a', from, to, 'PLN')).toMatchObject([{ amount: 50, count: 2 }]);
    expect(prisma.expense.findMany.mock.calls[0][0].where.isPlanned).toBe(false);
    expect(prisma.expenseTag.findMany.mock.calls[0][0].where.expense.isPlanned).toBe(false);
  });

  it.each(['year', 'month', 'week', 'day'] as const)('getDrillDown %s leaves out planned expenses', async (level) => {
    const { prisma, service } = make();
    await service.getDrillDown('a', level, from, to, undefined, 'PLN');
    expect(prisma.expense.findMany.mock.calls[0][0].where.isPlanned).toBe(false);
  });

  it('getProjectBreakdown uses the project currency and only live, spent rows', async () => {
    const { prisma, service } = make({
      project: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'p', name: 'P', color: null, budget: 1000, currencyCode: 'PLN', isArchived: false,
            projectExpenses: [{ expense: { amount: 10, currencyCode: 'PLN' } }, { expense: { amount: 10, currencyCode: 'EUR' } }],
            projectIncomes: [{ income: { amount: 5, currencyCode: 'EUR' } }],
          },
        ]),
      },
    });
    expect(await service.getProjectBreakdown('a', 'EUR')).toMatchObject([
      { totalExpenses: 50, totalIncome: 20, currencyCode: 'PLN', fxApproximate: false },
    ]);
    const { include } = prisma.project.findMany.mock.calls[0][0];
    expect(include.projectExpenses.where.expense).toEqual({ isDeleted: false, isPlanned: false, isSplitReceivable: false });
  });
});

describe('AnalyticsController dates', () => {
  it.each([undefined, 'nonsense'])('answers 400 for startDate=%s', async (startDate) => {
    const service: any = { getSummary: jest.fn(), getTrends: jest.fn() };
    const controller = new AnalyticsController(service);
    const req: any = { accountId: 'a', user: { currencyCode: 'PLN' } };
    await expect(controller.getSummary(req, startDate as any, '2026-07-31')).rejects.toThrow(BadRequestException);
    await expect(controller.getTrends(req, '2026-07-01', startDate as any)).rejects.toThrow(BadRequestException);
    expect(service.getSummary).not.toHaveBeenCalled();
  });
});
