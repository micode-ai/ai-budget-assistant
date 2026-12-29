import { DebtsService } from './debts.service';

function makeService(overrides: {
  lentDebts?: any[];
  borrowedDebts?: any[];
  lentRepayments?: any[];
  borrowedRepayments?: any[];
  rates?: Record<string, number>;
} = {}) {
  const lentDebts = overrides.lentDebts ?? [];
  const borrowedDebts = overrides.borrowedDebts ?? [];

  const expense: any = {
    findMany: jest.fn().mockImplementation(({ where }: any) => {
      if (where.isDebt) return Promise.resolve(lentDebts);
      if (where.isDebtRepayment) return Promise.resolve(overrides.borrowedRepayments ?? []);
      return Promise.resolve([]);
    }),
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'exp-created', ...data })),
  };
  const income: any = {
    findMany: jest.fn().mockImplementation(({ where }: any) => {
      if (where.isDebt) return Promise.resolve(borrowedDebts);
      if (where.isDebtRepayment) return Promise.resolve(overrides.lentRepayments ?? []);
      return Promise.resolve([]);
    }),
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'inc-created', ...data })),
  };

  const account: any = { findUnique: jest.fn().mockResolvedValue({ currencyCode: 'PLN' }) };
  const prisma: any = { expense, income, account };
  const fx: any = { getRates: jest.fn().mockResolvedValue({ rates: overrides.rates ?? {} }) };
  const service = new DebtsService(prisma, fx);
  return { service, prisma, expense, income, account, fx };
}

describe('DebtsService.getDebtSummary', () => {
  it('marks a lent debt as paid once repayments cover the full amount', async () => {
    const { service } = makeService({
      lentDebts: [
        {
          id: 'd-1',
          amount: 100,
          currencyCode: 'USD',
          debtContactName: 'Bob',
          debtDueDate: null,
          date: new Date('2026-06-01'),
          description: 'Lunch money',
        },
      ],
      lentRepayments: [{ id: 'r-1', relatedDebtExpenseId: 'd-1', amount: 100, date: new Date('2026-06-10'), description: 'paid back' }],
    });

    const summary = await service.getDebtSummary('acc-1');

    expect(summary.lent).toHaveLength(1);
    expect(summary.lent[0]).toEqual(
      expect.objectContaining({ type: 'lent', status: 'paid', remainingAmount: 0, totalRepaid: 100 }),
    );
    expect(summary.totals.totalLent).toBe(100);
    expect(summary.totals.totalLentRemaining).toBe(0);
  });

  it('marks a lent debt overdue when the due date has passed and it is not fully repaid', async () => {
    const { service } = makeService({
      lentDebts: [
        {
          id: 'd-2',
          amount: 200,
          currencyCode: 'USD',
          debtContactName: 'Carol',
          debtDueDate: new Date('2020-01-01'),
          date: new Date('2019-12-01'),
          description: 'Old loan',
        },
      ],
      lentRepayments: [],
    });

    const summary = await service.getDebtSummary('acc-1');

    expect(summary.lent[0]).toEqual(expect.objectContaining({ status: 'overdue', remainingAmount: 200 }));
  });

  it('marks a lent debt active when not due yet and only partially repaid', async () => {
    const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const { service } = makeService({
      lentDebts: [
        {
          id: 'd-3',
          amount: 100,
          currencyCode: 'USD',
          debtContactName: 'Dan',
          debtDueDate: future,
          date: new Date('2026-06-01'),
          description: null,
        },
      ],
      lentRepayments: [{ id: 'r-2', relatedDebtExpenseId: 'd-3', amount: 40, date: new Date('2026-06-15'), description: null }],
    });

    const summary = await service.getDebtSummary('acc-1');

    expect(summary.lent[0]).toEqual(expect.objectContaining({ status: 'active', remainingAmount: 60, totalRepaid: 40 }));
  });

  it('computes borrowed debts symmetrically from incomes+expense repayments', async () => {
    const { service } = makeService({
      borrowedDebts: [
        {
          id: 'b-1',
          amount: 50,
          currencyCode: 'USD',
          debtContactName: 'Eve',
          debtDueDate: null,
          date: new Date('2026-06-01'),
          description: 'Borrowed cash',
        },
      ],
      borrowedRepayments: [{ id: 'r-3', relatedDebtIncomeId: 'b-1', amount: 20, date: new Date('2026-06-05'), description: null }],
    });

    const summary = await service.getDebtSummary('acc-1');

    expect(summary.borrowed).toHaveLength(1);
    expect(summary.borrowed[0]).toEqual(
      expect.objectContaining({ type: 'borrowed', remainingAmount: 30, totalRepaid: 20, status: 'active' }),
    );
    expect(summary.totals.totalBorrowed).toBe(50);
    expect(summary.totals.totalBorrowedRemaining).toBe(30);
  });

  it('falls back to USD when there are no debts of either kind', async () => {
    const { service } = makeService();

    const summary = await service.getDebtSummary('acc-1');

    expect(summary.lent).toEqual([]);
    expect(summary.borrowed).toEqual([]);
    expect(summary.totals).toEqual({
      totalLent: 0,
      totalBorrowed: 0,
      totalLentRemaining: 0,
      totalBorrowedRemaining: 0,
      currencyCode: 'USD',
      fxApproximate: false,
    });
  });
});

describe('DebtsService.recordRepayment', () => {
  it('creates an income repayment linked via relatedDebtExpenseId when the debt is a lent expense', async () => {
    const { service, expense, income } = makeService();
    expense.findFirst.mockResolvedValue({
      id: 'debt-1',
      currencyCode: 'USD',
      debtContactName: 'Bob',
    });

    const result = await service.recordRepayment('acc-1', 'user-1', 'debt-1', 40, '2026-07-01');

    expect(result.type).toBe('lent');
    expect(income.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isDebtRepayment: true,
          relatedDebtExpenseId: 'debt-1',
          amount: 40,
          currencyCode: 'USD',
        }),
      }),
    );
  });

  it('creates an expense repayment linked via relatedDebtIncomeId when the debt is a borrowed income', async () => {
    const { service, expense, income } = makeService();
    expense.findFirst.mockResolvedValue(null);
    income.findFirst.mockResolvedValue({
      id: 'debt-2',
      currencyCode: 'EUR',
      debtContactName: 'Alice',
    });

    const result = await service.recordRepayment('acc-1', 'user-1', 'debt-2', 25);

    expect(result.type).toBe('borrowed');
    expect(expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isDebtRepayment: true,
          relatedDebtIncomeId: 'debt-2',
          amount: 25,
          currencyCode: 'EUR',
        }),
      }),
    );
  });

  it('throws when the debt id matches neither a lent expense nor a borrowed income', async () => {
    const { service } = makeService();

    await expect(service.recordRepayment('acc-1', 'user-1', 'missing-debt', 10)).rejects.toThrow(
      'Debt with id "missing-debt" not found',
    );
  });
});

describe('DebtsService.createDebt', () => {
  it('creates a lent debt as an Expense with isDebt=true', async () => {
    const { service, expense } = makeService();

    const result = await service.createDebt('acc-1', 'user-1', {
      contactName: 'Frank',
      amount: 75,
      currencyCode: 'USD',
      direction: 'lent',
      dueDate: '2026-08-01',
    });

    expect(result.type).toBe('lent');
    expect(expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isDebt: true, debtContactName: 'Frank', amount: 75 }),
      }),
    );
  });

  it('creates a borrowed debt as an Income with isDebt=true', async () => {
    const { service, income } = makeService();

    const result = await service.createDebt('acc-1', 'user-1', {
      contactName: 'Grace',
      amount: 60,
      currencyCode: 'EUR',
      direction: 'borrowed',
    });

    expect(result.type).toBe('borrowed');
    expect(income.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isDebt: true, debtContactName: 'Grace', amount: 60 }),
      }),
    );
  });

  it('truncates an overlong contact name to 100 chars', async () => {
    const { service, expense } = makeService();
    const longName = 'X'.repeat(150);

    await service.createDebt('acc-1', 'user-1', {
      contactName: longName,
      amount: 10,
      currencyCode: 'USD',
      direction: 'lent',
    });

    const data = expense.create.mock.calls[0][0].data;
    expect(data.debtContactName).toHaveLength(100);
  });
});

// Regression for the ABA-374 bug class: the mobile client may address a debt
// (an Expense or Income row) by its local clientId, which differs from the
// server PK until a full sync round-trip backfills it.
describe('DebtsService.recordRepayment — clientId resolution (ABA-374 bug class)', () => {
  it('resolves a lent debt addressed by its local clientId and links the repayment via the resolved server PK', async () => {
    const { service, expense, income } = makeService();
    expense.findFirst.mockResolvedValue({
      id: 'server-debt-1',
      currencyCode: 'USD',
      debtContactName: 'Bob',
    });

    const result = await service.recordRepayment('acc-1', 'user-1', 'local-debt-1', 40);

    const where = expense.findFirst.mock.calls[0][0].where;
    expect(where.OR).toEqual([{ id: 'local-debt-1' }, { clientId: 'local-debt-1' }]);

    expect(result.type).toBe('lent');
    expect(income.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ relatedDebtExpenseId: 'server-debt-1' }),
      }),
    );
  });

  it('resolves a borrowed debt addressed by its local clientId and links the repayment via the resolved server PK', async () => {
    const { service, expense, income } = makeService();
    expense.findFirst.mockResolvedValue(null);
    income.findFirst.mockResolvedValue({
      id: 'server-debt-2',
      currencyCode: 'EUR',
      debtContactName: 'Alice',
    });

    const result = await service.recordRepayment('acc-1', 'user-1', 'local-debt-2', 25);

    const where = income.findFirst.mock.calls[0][0].where;
    expect(where.OR).toEqual([{ id: 'local-debt-2' }, { clientId: 'local-debt-2' }]);

    expect(result.type).toBe('borrowed');
    expect(expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ relatedDebtIncomeId: 'server-debt-2' }),
      }),
    );
  });
});

describe('DebtsService.getDebtSummary repayment lookup', () => {
  const debt = (id: string, amount: number) => ({
    id,
    amount,
    currencyCode: 'USD',
    debtContactName: id,
    debtDueDate: null,
    date: new Date('2026-06-01'),
    description: null,
  });

  it('loads repayments with ONE query per side and attributes them to the right debt', async () => {
    const { service, expense, income } = makeService({
      lentDebts: [debt('l-1', 100), debt('l-2', 50), debt('l-3', 10)],
      lentRepayments: [
        { id: 'r-a', relatedDebtExpenseId: 'l-1', amount: 30, date: new Date('2026-06-02'), description: null },
        { id: 'r-b', relatedDebtExpenseId: 'l-2', amount: 50, date: new Date('2026-06-03'), description: null },
        { id: 'r-c', relatedDebtExpenseId: 'l-1', amount: 20, date: new Date('2026-06-04'), description: null },
      ],
      borrowedDebts: [debt('b-1', 40), debt('b-2', 40)],
      borrowedRepayments: [
        { id: 'r-d', relatedDebtIncomeId: 'b-2', amount: 15, date: new Date('2026-06-05'), description: null },
      ],
    });

    const summary = await service.getDebtSummary('acc-1');

    const lentRepaymentQueries = income.findMany.mock.calls.filter(([a]: any) => a.where.isDebtRepayment);
    const borrowedRepaymentQueries = expense.findMany.mock.calls.filter(([a]: any) => a.where.isDebtRepayment);
    expect(lentRepaymentQueries).toHaveLength(1);
    expect(borrowedRepaymentQueries).toHaveLength(1);
    expect(lentRepaymentQueries[0][0].where.relatedDebtExpenseId).toEqual({ in: ['l-1', 'l-2', 'l-3'] });
    expect(lentRepaymentQueries[0][0].where.accountId).toBe('acc-1');
    expect(borrowedRepaymentQueries[0][0].where.relatedDebtIncomeId).toEqual({ in: ['b-1', 'b-2'] });

    const byId = Object.fromEntries(summary.lent.map((d) => [d.id, d]));
    expect(byId['l-1']).toEqual(expect.objectContaining({ totalRepaid: 50, remainingAmount: 50, status: 'active' }));
    expect(byId['l-1'].repayments.map((r) => r.id)).toEqual(['r-a', 'r-c']);
    expect(byId['l-2']).toEqual(expect.objectContaining({ totalRepaid: 50, remainingAmount: 0, status: 'paid' }));
    expect(byId['l-3']).toEqual(expect.objectContaining({ totalRepaid: 0, remainingAmount: 10, repayments: [] }));
    const bById = Object.fromEntries(summary.borrowed.map((d) => [d.id, d]));
    expect(bById['b-1'].totalRepaid).toBe(0);
    expect(bById['b-2']).toEqual(expect.objectContaining({ totalRepaid: 15, remainingAmount: 25 }));
  });

  it('runs no repayment query at all when there are no debts', async () => {
    const { service, expense, income } = makeService();
    await service.getDebtSummary('acc-1');
    expect(income.findMany.mock.calls.filter(([a]: any) => a.where.isDebtRepayment)).toHaveLength(0);
    expect(expense.findMany.mock.calls.filter(([a]: any) => a.where.isDebtRepayment)).toHaveLength(0);
  });
});

describe('DebtsService.getDebtSummary totals across currencies', () => {
  const debt = (id: string, amount: number, currencyCode: string) => ({
    id, amount, currencyCode, debtContactName: id, debtDueDate: null, date: new Date('2026-06-01'), description: null,
  });

  it('converts every debt to the caller currency', async () => {
    const { service, fx } = makeService({
      lentDebts: [debt('l-1', 100, 'PLN'), debt('l-2', 10, 'EUR')],
      lentRepayments: [{ id: 'r', relatedDebtExpenseId: 'l-2', amount: 5, date: new Date('2026-06-02'), description: null }],
      borrowedDebts: [debt('b-1', 20, 'EUR')],
      rates: { PLN: 1, EUR: 0.25 },
    });
    const { totals, lent } = await service.getDebtSummary('acc-1', 'PLN');
    expect(fx.getRates).toHaveBeenCalledWith('PLN');
    expect(totals).toEqual({
      totalLent: 140, totalLentRemaining: 120, totalBorrowed: 80, totalBorrowedRemaining: 80,
      currencyCode: 'PLN', fxApproximate: false,
    });
    expect(lent[1]).toMatchObject({ originalAmount: 10, currencyCode: 'EUR' });
  });

  it('leaves out a debt with no known rate and flags it', async () => {
    const { service } = makeService({ lentDebts: [debt('l-1', 100, 'PLN'), debt('l-2', 10, 'EUR')], rates: { PLN: 1 } });
    const { totals } = await service.getDebtSummary('acc-1', 'PLN');
    expect(totals).toMatchObject({ totalLent: 100, fxApproximate: true });
  });

  it('without a caller currency uses the shared debt currency, or the account one when they differ', async () => {
    const single = makeService({ lentDebts: [debt('l-1', 10, 'EUR')] });
    expect((await single.service.getDebtSummary('acc-1')).totals).toMatchObject({ totalLent: 10, currencyCode: 'EUR' });
    expect(single.fx.getRates).not.toHaveBeenCalled();

    const mixed = makeService({
      lentDebts: [debt('l-1', 10, 'EUR'), debt('l-2', 5, 'PLN')],
      rates: { PLN: 1, EUR: 0.25 },
    });
    expect((await mixed.service.getDebtSummary('acc-1')).totals).toMatchObject({ totalLent: 45, currencyCode: 'PLN' });
  });
});
