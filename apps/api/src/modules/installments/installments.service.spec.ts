import { BadRequestException } from '@nestjs/common';
import { InstallmentsService } from './installments.service';
import { buildSchedule, formatDateOnly, nthDueDate, parseDateOnly } from './installment-schedule.util';

describe('installment schedule', () => {
  it('splits in cents and the last payment takes the remainder', () => {
    const s = buildSchedule(100, 3, 'month', 1, parseDateOnly('2026-12-10'));
    expect(s.map((p) => p.amount)).toEqual([33.33, 33.33, 33.34]);
    expect(s.reduce((a, p) => a + Math.round(p.amount * 100), 0)).toBe(10000);
    expect(s.map((p) => formatDateOnly(p.dueDate))).toEqual(['2026-12-10', '2027-01-10', '2027-02-10']);
  });

  it('clamps month ends without drifting', () => {
    const first = parseDateOnly('2027-01-31');
    expect(formatDateOnly(nthDueDate(first, 'month', 1, 1))).toBe('2027-02-28');
    expect(formatDateOnly(nthDueDate(first, 'month', 1, 2))).toBe('2027-03-31');
  });

  it('steps weeks', () => {
    expect(formatDateOnly(nthDueDate(parseDateOnly('2026-12-01'), 'week', 2, 1))).toBe('2026-12-15');
  });
});

function deps() {
  const cache = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined), del: jest.fn().mockResolvedValue(undefined) };
  const hooks = { onExpenseCreated: jest.fn().mockResolvedValue(undefined) };
  return { cache, hooks };
}

describe('InstallmentsService', () => {
  it('creates a plan with scoped account id and the full schedule', async () => {
    const create = jest.fn().mockImplementation(async ({ data }) => ({
      id: 'p1',
      ...data,
      payments: data.payments.create.map((p: object, i: number) => ({ id: `x${i}`, planId: 'p1', status: 'pending', paidAt: null, expenseId: null, ...p })),
    }));
    const { cache, hooks } = deps();
    const svc = new InstallmentsService({ installmentPlan: { create } } as never, cache as never, hooks as never);
    const r = await svc.create('a1', 'u1', {
      name: 'Laptop',
      totalAmount: 3000,
      currencyCode: 'pln',
      paymentCount: 10,
      intervalUnit: 'month',
      firstDueDate: '2026-12-15',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({ accountId: 'a1', userId: 'u1', currencyCode: 'PLN' });
    expect(r.payments).toHaveLength(10);
    expect(r.remainingAmount).toBe(3000);
    expect(r.nextDueDate).toBe('2026-12-15');
  });

  it('rejects a total too small to split', async () => {
    const { cache, hooks } = deps();
    const svc = new InstallmentsService({} as never, cache as never, hooks as never);
    await expect(
      svc.create('a1', 'u1', { name: 'x', totalAmount: 0.02, currencyCode: 'PLN', paymentCount: 5, intervalUnit: 'month', firstDueDate: '2026-12-15' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  function paidHarness(flipCount: number, pendingLeft: number) {
    const plan = {
      id: 'p1', accountId: 'a1', name: 'Laptop', currencyCode: 'PLN', paymentCount: 2, categoryId: 'c1', status: 'active',
      payments: [{ id: 'pay1', seq: 1, status: 'pending', amount: 150, dueDate: new Date() }],
    };
    const tx = {
      installmentPayment: { updateMany: jest.fn().mockResolvedValue({ count: flipCount }), count: jest.fn().mockResolvedValue(pendingLeft) },
      expense: { create: jest.fn() },
      installmentPlan: { update: jest.fn() },
    };
    const prisma = {
      installmentPlan: { findFirst: jest.fn().mockResolvedValue(plan) },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    };
    const { cache, hooks } = deps();
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never);
    jest.spyOn(svc, 'findOne').mockResolvedValue({} as never);
    return { svc, tx, cache, hooks };
  }

  it('books one expense and completes the plan on the last payment', async () => {
    const { svc, tx, cache, hooks } = paidHarness(1, 0);
    await svc.markPaid('a1', 'u1', 'p1', 'pay1', { date: '2026-12-15' });
    // The client's own calendar day is the expense date, never the server's UTC day.
    expect(formatDateOnly(tx.expense.create.mock.calls[0][0].data.date)).toBe('2026-12-15');
    // Same post-create path as ExpensesService.create: caches busted, created hooks run.
    const expenseId = tx.expense.create.mock.calls[0][0].data.id;
    expect(hooks.onExpenseCreated).toHaveBeenCalledWith(
      'a1', 'u1', { id: expenseId, amount: 150, currencyCode: 'PLN', source: 'manual' }, [],
    );
    expect(cache.del).toHaveBeenCalledWith('uc:a1');
    expect(tx.expense.create.mock.calls[0][0].data).toMatchObject({
      accountId: 'a1', userId: 'u1', amount: 150, categoryId: 'c1', merchant: 'Laptop', source: 'manual',
    });
    expect(tx.expense.create.mock.calls[0][0].data.isDebt).toBeUndefined();
    expect(tx.installmentPlan.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { status: 'completed' } });
  });

  it('books nothing when the payment was already flipped (double tap)', async () => {
    const { svc, tx, hooks } = paidHarness(0, 1);
    await expect(svc.markPaid('a1', 'u1', 'p1', 'pay1', {})).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.expense.create).not.toHaveBeenCalled();
    expect(hooks.onExpenseCreated).not.toHaveBeenCalled();
  });

  it('stores the server PK when the app sends its local category id', async () => {
    const localId = '11111111-1111-4111-8111-111111111111';
    const create = jest.fn().mockImplementation(async ({ data }) => ({
      id: 'p1', ...data,
      payments: data.payments.create.map((p: object, i: number) => ({ id: `x${i}`, planId: 'p1', status: 'pending', paidAt: null, expenseId: null, ...p })),
    }));
    const prisma = {
      installmentPlan: { create },
      category: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockImplementation(async ({ where }) => (where.clientId === localId ? { id: 'server-cat' } : null)),
      },
    };
    const { cache, hooks } = deps();
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never);
    await svc.create('a1', 'u1', {
      name: 'Phone', totalAmount: 600, currencyCode: 'PLN', paymentCount: 3, intervalUnit: 'month', firstDueDate: '2026-12-15', categoryId: localId,
    });
    expect(create.mock.calls[0][0].data.categoryId).toBe('server-cat');
  });
});
