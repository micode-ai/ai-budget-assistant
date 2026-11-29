import { ChartDataService } from './chart-data.service';
import type { ChartRequest } from './chart-types';

const NOW = new Date('2026-11-15T12:00:00Z');

function make(
  opts: {
    expenses?: any[];
    refunds?: any[];
    incomes?: any[];
    categories?: any[];
    sts?: any;
    budgets?: any[];
    progress?: any;
  } = {}
) {
  const expenseFindMany = jest.fn(async (args: any) => {
    const { gte, lte } = args.where.date;
    return (opts.expenses ?? []).filter((e) => e.date >= gte && e.date <= lte);
  });
  const prisma: any = {
    expense: {
      findMany: expenseFindMany,
      findFirst: jest.fn(async () => {
        const ds = (opts.expenses ?? []).map((e) => e.date.getTime());
        return ds.length ? { date: new Date(Math.min(...ds)) } : null;
      }),
    },
    income: {
      findMany: jest.fn(async (args: any) => {
        const { gte, lte } = args.where.date;
        // Refund queries carry `refundOfExpenseId`; plain income queries do not.
        const src = args.where.refundOfExpenseId ? (opts.refunds ?? []) : (opts.incomes ?? []);
        return src.filter((e) => e.date >= gte && e.date <= lte);
      }),
      findFirst: jest.fn(async () => {
        const ds = (opts.incomes ?? []).map((e) => e.date.getTime());
        return ds.length ? { date: new Date(Math.min(...ds)) } : null;
      }),
    },
    category: { findMany: jest.fn(async () => opts.categories ?? []) },
  };
  const budgets: any = {
    getAccountAnchorDay: jest.fn(async () => null),
    findAll: jest.fn(async () => opts.budgets ?? []),
    getProgress: jest.fn(async (_a: string, id: string) => opts.progress?.[id]),
  };
  const sts: any = { compute: jest.fn(async () => opts.sts) };
  const fx: any = { getRates: jest.fn(async () => ({ rates: { PLN: 1, EUR: 0.25 } })) };
  return {
    svc: new ChartDataService(prisma, budgets, sts, fx),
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
const req = (
  type: ChartRequest['type'],
  period: ChartRequest['period'] = 'this_month'
): ChartRequest => ({ type, period });
const exp = (
  id: string,
  date: string,
  amount: number,
  categoryId: string | null = null,
  currencyCode = 'PLN'
) => ({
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
  ] as const)('encryptionTier 2 refuses %s with encrypted_full', async (type) => {
    const { svc, prisma } = make();
    await expect(svc.load({ ...base, encryptionTier: 2, req: req(type) })).resolves.toEqual({
      refusal: 'encrypted_full',
    });
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });

  it('encryptionTier 1 refuses by_category and budgets but draws spending_period', async () => {
    const { svc } = make({ expenses: [exp('e1', '2026-11-05', 40)] });
    await expect(
      svc.load({ ...base, encryptionTier: 1, req: req('by_category') })
    ).resolves.toEqual({ refusal: 'encrypted_names' });
    await expect(svc.load({ ...base, encryptionTier: 1, req: req('budgets') })).resolves.toEqual({
      refusal: 'encrypted_names',
    });
    const r: any = await svc.load({ ...base, encryptionTier: 1, req: req('spending_period') });
    expect(r.data.kind).toBe('spending_period');
  });

  it('no rows -> no_data for the period charts', async () => {
    const { svc } = make();
    for (const t of ['spending_period', 'month_vs_month', 'by_category'] as const) {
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
    // today 15 Nov -> elapsed 1..15; previous window Oct 1..15
    const { svc } = make({
      expenses: [
        exp('a', '2026-11-03', 150),
        exp('b', '2026-10-03', 100),
        exp('c', '2026-10-25', 999),
      ],
    });
    const r: any = await svc.load({ ...base, req: req('spending_period') });
    expect(r.data.total).toBe(150);
    expect(r.data.changePct).toBe(50);
    expect(r.data.average).toBe(10);
    expect(r.data.bucket).toBe('day');
    expect(r.data.buckets.find((b: any) => b.isToday).label).toBe('15');
    expect(r.fxApproximate).toBe(false);
  });

  it('changePct is null without previous spend; foreign rows with no rate are excluded and flagged', async () => {
    const { svc } = make({
      expenses: [exp('a', '2026-11-03', 150), exp('b', '2026-11-04', 10, null, 'XYZ')],
    });
    const r: any = await svc.load({ ...base, req: req('spending_period') });
    expect(r.data.changePct).toBeNull();
    expect(r.data.total).toBe(150);
    expect(r.fxApproximate).toBe(true);
  });

  it('converts foreign currency rows (1 PLN = 0.25 EUR)', async () => {
    const { svc } = make({ expenses: [exp('a', '2026-11-03', 10, null, 'EUR')] });
    const r: any = await svc.load({ ...base, req: req('spending_period') });
    expect(r.data.total).toBe(40);
  });

  it('last_3_months draws week buckets', async () => {
    const { svc } = make({ expenses: [exp('a', '2026-10-03', 150)] });
    const r: any = await svc.load({ ...base, req: req('spending_period', 'last_3_months') });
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
    const r: any = await svc.load({ ...base, req: req('by_category') });
    expect(r.data.kind).toBe('by_category');
    expect(r.data.rows[0]).toMatchObject({ name: 'Food', amount: 120 });
    expect(r.data.rows).toHaveLength(7);
    expect(r.data.rows[6].name).toBe('Other');
    expect(r.data.total).toBe(150 + 90 + 80 + 70 + 60 + 50 + 40 + 30 + 20 - 30);
    expect(r.data.rows.reduce((s: number, x: any) => s + x.pct, 0)).toBe(100);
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
    const r: any = await svc.load({ ...base, req: req('month_vs_month') });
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
    const progress: any = {};
    budgets.forEach((b, i) => {
      progress[b.id] = {
        spent: i * 10,
        projectedTotal: i * 20,
        periodStart: new Date('2026-11-01T00:00:00Z'),
        periodEnd: new Date('2026-11-30T23:59:59Z'),
      };
    });
    const { svc } = make({ budgets, progress });
    const r: any = await svc.load({ ...base, req: req('budgets') });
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
    const m: any = await svc.load({ ...base, req: req('spending_period') });
    expect(m.data.buckets).toHaveLength(15);
    expect(m.data.buckets[14].isToday).toBe(true);
    const wk: any = await svc.load({ ...base, req: req('spending_period', 'this_week') });
    // 2026-11-15 is a Sunday: the whole Mon-Sun week has happened
    expect(wk.data.buckets).toHaveLength(7);
    expect(wk.data.buckets[6].isToday).toBe(true);
  });

  it('a running week stops at today (Wednesday)', async () => {
    jest.setSystemTime(new Date('2026-11-11T12:00:00Z'));
    const { svc } = make({ expenses: [exp('a', '2026-11-10', 50)] });
    const wk: any = await svc.load({ ...base, req: req('spending_period', 'this_week') });
    expect(wk.data.buckets).toHaveLength(3);
    expect(wk.data.buckets[2].isToday).toBe(true);
  });

  it('last_3_months draws no future weeks', async () => {
    const { svc } = make({ expenses: [exp('a', '2026-10-03', 150)] });
    const r: any = await svc.load({ ...base, req: req('spending_period', 'last_3_months') });
    // Sep 1 (Tue) .. Nov 15 (Sun): weeks starting Aug 31 .. Nov 9 = 11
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
    (m.budgets.getProgress as jest.Mock).mockImplementation(async (_a: string, id: string) => {
      if (id === 'bad') throw new Error('boom');
      return (progress as any)[id];
    });
    const r: any = await m.svc.load({ ...base, req: req('budgets') });
    expect(r.data.rows.map((x: any) => x.name)).toEqual(['Ok']);
    (m.budgets.getProgress as jest.Mock).mockRejectedValue(new Error('boom'));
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
    const r: any = await svc.load({ ...base, req: req('safe_to_spend') });
    expect(r.data.wallet - r.data.obligations + r.data.expectedIncome).toBe(r.data.spendable);
  });

  describe('spending_period slots cover the full window', () => {
    const e = [exp('a', '2026-11-01', 40)];
    it('day 1 of the month: 30 slots, 1 bar', async () => {
      jest.setSystemTime(new Date('2026-11-01T12:00:00Z'));
      const { svc } = make({ expenses: e });
      const r: any = await svc.load({ ...base, req: req('spending_period') });
      expect(r.data.slotCount).toBe(30);
      expect(r.data.buckets).toHaveLength(1);
      expect(r.data.slotLabels).toHaveLength(30);
      expect(r.data.slotLabels[29]).toBe('30');
    });
    it('Monday: 7 slots, 1 bar', async () => {
      jest.setSystemTime(new Date('2026-11-09T12:00:00Z'));
      const { svc } = make({ expenses: [exp('a', '2026-11-09', 40)] });
      const r: any = await svc.load({ ...base, req: req('spending_period', 'this_week') });
      expect(r.data.slotCount).toBe(7);
      expect(r.data.buckets).toHaveLength(1);
    });
    it('mid-month: 30 slots, 15 bars', async () => {
      const { svc } = make({ expenses: e });
      const r: any = await svc.load({ ...base, req: req('spending_period') });
      expect(r.data.slotCount).toBe(30);
      expect(r.data.buckets).toHaveLength(15);
    });
    it('last_3_months: week slots for the whole window', async () => {
      const { svc } = make({ expenses: [exp('a', '2026-10-03', 150)] });
      const r: any = await svc.load({ ...base, req: req('spending_period', 'last_3_months') });
      expect(r.data.slotCount).toBe(14);
    });
  });

  it('a 400-day custom range is bucketed by month with localised month labels', async () => {
    const { svc } = make({ expenses: [exp('a', '2025-12-20', 100), exp('b', '2026-06-10', 50)] });
    const r: any = await svc.load({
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
    const a: any = await inYear.svc.load({ ...base, req: { type: 'spending_period', period: 'custom', startDate: '2026-11-01', endDate: '2026-11-10' } });
    expect(a.data.title).not.toMatch(/20\d\d/);
    const across = make({ expenses: [exp('a', '2025-12-28', 10)] });
    const b: any = await across.svc.load({ ...base, req: { type: 'spending_period', period: 'custom', startDate: '2025-12-20', endDate: '2026-01-05' } });
    expect(b.data.title).toContain('2025');
    expect(b.data.title).toContain('2026');
  });
});

const inc = (id: string, date: string, amount: number, currencyCode = 'PLN') => ({
  id,
  amount,
  currencyCode,
  date: new Date(`${date}T00:00:00Z`),
});
const mexp = (
  id: string,
  date: string,
  amount: number,
  merchant: string | null,
  currencyCode = 'PLN'
) => ({ ...exp(id, date, amount, null, currencyCode), merchant });

describe('ChartDataService income_vs_expense', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });
  afterEach(() => jest.useRealTimers());

  it('works at encryptionTier 1 (no names involved)', async () => {
    const { svc } = make({ incomes: [inc('i1', '2026-11-02', 100)] });
    const r: any = await svc.load({ ...base, encryptionTier: 1, req: req('income_vs_expense') });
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
    const r: any = await svc.load({ ...base, req: req('income_vs_expense', 'last_month') });
    expect(r.fxApproximate).toBe(false);
    expect(r.data.months).toHaveLength(6);
    expect(r.data.months.map((m: any) => m.label)).toEqual([
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
    ]);
    expect(r.data.months[0]).toMatchObject({ income: 1000, expense: 300, net: 700 });
    // In the past and inside the history: drawn as zero.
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
    const r: any = await svc.load({ ...base, req: req('income_vs_expense') });
    expect(r.data.months.map((m: any) => m.label)).toEqual(['Oct', 'Nov']);
    // The upper bound of every range query is today, so future-dated rows are never read.
    const upper = expenseFindMany.mock.calls[0][0].where.date.lte as Date;
    expect(upper.toISOString().slice(0, 10)).toBe('2026-11-15');
    for (const c of prisma.income.findMany.mock.calls) {
      expect((c[0].where.date.lte as Date).toISOString().slice(0, 10)).toBe('2026-11-15');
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
      .map((c: any) => c[0].where)
      .find((w: any) => !w.refundOfExpenseId);
    expect(incomeWhere).toMatchObject({
      accountId: 'acc1',
      isDeleted: false,
      isSplitReceivable: false,
      AND: [{ OR: [{ refundOfExpenseId: null }, { refundOfExpense: { isDeleted: true } }] }],
    });
    // Debt incomes count as income, like the app's cash flow: never filter on isDebt.
    expect(incomeWhere).not.toHaveProperty('isDebt');
  });

  it('a refund larger than the month spend keeps its excess in the net (bar drawn at 0, not below)', async () => {
    const { svc } = make({
      expenses: [exp('e1', '2026-11-02', 10)],
      refunds: [
        { amount: 40, currencyCode: 'PLN', date: new Date('2026-11-04T00:00:00Z'), refundOfExpense: null },
      ],
    });
    const r: any = await svc.load({ ...base, req: req('income_vs_expense') });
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
    const r: any = await svc.load({ ...base, req: req('income_vs_expense') });
    expect(r.data.months[r.data.months.length - 1]).toMatchObject({ income: 0, expense: 70 });
  });

  it('income in one currency and expense in another with no rate: excluded and flagged, never summed unconverted', async () => {
    const { svc } = make({
      expenses: [exp('e1', '2026-11-02', 500, null, 'GBP'), exp('e2', '2026-11-03', 40)],
      incomes: [inc('i1', '2026-11-01', 1000)],
    });
    const r: any = await svc.load({ ...base, req: req('income_vs_expense') });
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
    const r: any = await mixed.svc.load({ ...base, req: req('income_vs_expense') });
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
    await expect(
      svc.load({ ...base, encryptionTier: 1, req: req('top_merchants') })
    ).resolves.toEqual({ refusal: 'encrypted_names' });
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
    const r: any = await svc.load({ ...base, req: req('top_merchants') });
    expect(r.data.kind).toBe('top_merchants');
    expect(r.data.rows.map((x: any) => [x.name, x.amount])).toEqual([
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
    const r: any = await svc.load({ ...base, req: req('top_merchants') });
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
    const r: any = await svc.load({ ...base, req: req('top_merchants') });
    expect(r.data.rows).toHaveLength(7);
    expect(r.data.rows[6].name).toBe('Other');
    expect(r.data.rows.reduce((s: number, x: any) => s + x.pct, 0)).toBe(100);
  });

  it('honours the period (last_month) and the expense exclusions in the where', async () => {
    const { svc, expenseFindMany } = make({
      expenses: [mexp('o', '2026-10-10', 70, 'Biedronka'), mexp('n', '2026-11-10', 30, 'Lidl')],
    });
    const r: any = await svc.load({ ...base, req: req('top_merchants', 'last_month') });
    expect(r.data.rows.map((x: any) => x.name)).toEqual(['Biedronka']);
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
    const r: any = await svc.load({ ...base, req: req('top_merchants') });
    expect(r.fxApproximate).toBe(true);
    expect(r.data.rows).toEqual([{ name: 'Lidl', amount: 100, pct: 100 }]);
  });

  it('leaves name sanitising to the template (names pass through untouched)', async () => {
    const { svc } = make({ expenses: [mexp('e1', '2026-11-02', 10, '🍕 Pizza')] });
    const r: any = await svc.load({ ...base, req: req('top_merchants') });
    expect(r.data.rows[0].name).toBe('🍕 Pizza');
  });
});
