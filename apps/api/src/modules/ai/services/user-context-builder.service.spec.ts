import { UserContextBuilder } from './user-context-builder.service';
import { financialMonth, shiftFinancialMonth } from '../../../common/utils/financial-month';

function makeBuilder(monthAnchorDay: number | null) {
  const prisma: any = {
    account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay }) },
    expense: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) },
    income: { findFirst: jest.fn().mockResolvedValue(null) },
    budget: { findMany: jest.fn().mockResolvedValue([]) },
    tag: { findMany: jest.fn().mockResolvedValue([]) },
    project: { findMany: jest.fn().mockResolvedValue([]) },
    savingsGoal: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const cache: any = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
  const categories: any = { findAll: jest.fn().mockResolvedValue([]) };
  const debts: any = { getDebtSummary: jest.fn().mockResolvedValue({ lent: [], borrowed: [] }) };
  return { builder: new UserContextBuilder(prisma, cache, categories, debts), prisma };
}

describe('UserContextBuilder — this month (ABA-792)', () => {
  it('counts the calendar month for an account without an anchor day', async () => {
    const { builder, prisma } = makeBuilder(null);
    const ctx = await builder.build('u1', 'a1');
    const gte = prisma.expense.findMany.mock.calls[0][0].where.date.gte as Date;
    expect(gte).toEqual(financialMonth(new Date(), null).start);
    expect(gte.getDate()).toBe(1);
    expect(ctx.monthStart).toBeUndefined();
  });

  it("counts the account's financial month and says when it began", async () => {
    const { builder, prisma } = makeBuilder(10);
    const ctx = await builder.build('u1', 'a1');
    const start = financialMonth(new Date(), 10).start;
    expect(prisma.expense.findMany.mock.calls[0][0].where.date.gte).toEqual(start);
    expect(ctx.monthStart).toBe(
      `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`,
    );
  });

  it('gives the previous financial month for "last month" when anchored (ABA-795)', async () => {
    const { builder } = makeBuilder(10);
    const ctx = await builder.build('u1', 'a1');
    const prev = financialMonth(shiftFinancialMonth(financialMonth(new Date(), 10).start, -1, 10), 10);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(ctx.previousMonthStart).toBe(iso(prev.start));
    expect(ctx.previousMonthEnd).toBe(iso(prev.end));
    expect(Number(ctx.previousMonthStart!.slice(8))).toBe(10);
  });

  it('gives no previous-month dates for a calendar account', async () => {
    const { builder } = makeBuilder(null);
    const ctx = await builder.build('u1', 'a1');
    expect(ctx.previousMonthStart).toBeUndefined();
  });
});

describe('UserContextBuilder — month totals cover the whole month', () => {
  it('sums every spend row of the month, not just the 50 most recent', async () => {
    const { builder, prisma } = makeBuilder(null);
    const monthRows = Array.from({ length: 120 }, (_, i) => ({
      amount: 10,
      categoryId: i % 2 ? 'c-food' : 'c-fun',
      category: { name: i % 2 ? 'Food' : 'Fun' },
      categorySplits: [],
    }));
    // A receipt split across two categories: the splits decide, the row's own category is ignored.
    monthRows.push({
      amount: 100,
      categoryId: 'c-food',
      category: { name: 'Food' },
      categorySplits: [
        { amount: 70, categoryId: 'c-home', category: { name: 'Home' } },
        { amount: 30, categoryId: 'c-food', category: { name: 'Food' } },
      ],
    } as any);
    prisma.expense.findMany.mockImplementation(({ take }: any) =>
      Promise.resolve(take === 50 ? monthRows.slice(0, 50) : monthRows),
    );

    const ctx = await builder.build('u1', 'a1');

    expect(ctx.totalSpentThisMonth).toBe(1300);
    expect(ctx.topCategories).toEqual([
      { name: 'Home', amount: 70 },
      { name: 'Food', amount: 630 },
      { name: 'Fun', amount: 600 },
    ].sort((a, b) => b.amount - a.amount));
  });

  it('leaves planned expenses and split-receivable debt rows out of the month total', async () => {
    const { builder, prisma } = makeBuilder(null);
    await builder.build('u1', 'a1');
    const wheres = prisma.expense.findMany.mock.calls.map(([a]: any) => a.where);
    const totals = wheres.find((w: any) => w.isPlanned === false);
    expect(totals).toEqual(expect.objectContaining({ accountId: 'a1', isDeleted: false, isSplitReceivable: false }));
  });
});
