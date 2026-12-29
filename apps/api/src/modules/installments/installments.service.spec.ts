import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateInstallmentPlanDto } from './dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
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
    const svc = new InstallmentsService({ installmentPlan: { create } } as never, cache as never, hooks as never, {} as never);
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
    const svc = new InstallmentsService({} as never, cache as never, hooks as never, {} as never);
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
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never, {} as never);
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
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never, {} as never);
    await svc.create('a1', 'u1', {
      name: 'Phone', totalAmount: 600, currencyCode: 'PLN', paymentCount: 3, intervalUnit: 'month', firstDueDate: '2026-12-15', categoryId: localId,
    });
    expect(create.mock.calls[0][0].data.categoryId).toBe('server-cat');
  });
});

describe('InstallmentsService edit and undo', () => {
  const day = parseDateOnly;
  const basePlan = (status = 'active') => ({
    id: 'p1', accountId: 'a1', name: 'Laptop', currencyCode: 'PLN', paymentCount: 3, categoryId: 'c1', status, firstDueDate: day('2027-01-10'),
    payments: [
      { id: 'pay1', seq: 1, status: 'paid', amount: 100, dueDate: day('2027-01-10'), expenseId: 'e1', paidAt: new Date() },
      { id: 'pay2', seq: 2, status: 'paid', amount: 100, dueDate: day('2027-02-10'), expenseId: 'e2', paidAt: new Date() },
      { id: 'pay3', seq: 3, status: 'pending', amount: 100, dueDate: day('2027-03-10'), expenseId: null, paidAt: null },
    ],
  });

  function harness(plan = basePlan(), liveExpense: { id: string } | null = { id: 'e2' }) {
    const tx = {
      installmentPayment: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([
          { seq: 1, amount: 100, dueDate: day('2027-01-10') },
          { seq: 2, amount: 100, dueDate: day('2027-02-10') },
          { seq: 3, amount: 130.5, dueDate: day('2027-04-01') },
        ]),
      },
      installmentPlan: { update: jest.fn(), updateMany: jest.fn() },
    };
    const prisma = {
      installmentPlan: { findFirst: jest.fn().mockResolvedValue(plan) },
      expense: {
        findFirst: jest.fn().mockResolvedValue(liveExpense && { date: day('2027-02-10'), ...liveExpense }),
        findMany: jest.fn().mockResolvedValue([{ id: 'n1', merchant: 'laptop', description: null }]),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    };
    const expenses = { remove: jest.fn().mockResolvedValue({ success: true }) };
    const { cache, hooks } = deps();
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never, expenses as never);
    jest.spyOn(svc, 'findOne').mockResolvedValue({} as never);
    return { svc, tx, prisma, expenses };
  }

  it('undoes the latest paid payment and removes its expense', async () => {
    const { svc, tx, expenses } = harness();
    await svc.undoPayment('a1', 'p1', 'pay2', true);
    expect(expenses.remove).toHaveBeenCalledWith('a1', 'e2');
    expect(tx.installmentPayment.updateMany.mock.calls[0][0].data).toEqual({ status: 'pending', paidAt: null, expenseId: null });
    expect(tx.installmentPlan.updateMany).toHaveBeenCalledWith({ where: { id: 'p1', status: 'completed' }, data: { status: 'active' } });
  });

  it('brings back the bank notification the payment had folded in', async () => {
    const { svc, prisma } = harness();
    await svc.undoPayment('a1', 'p1', 'pay2', true);
    expect(prisma.expense.update).toHaveBeenCalledWith({
      where: { id: 'n1' },
      select: { id: true },
      data: { isDeleted: false, syncVersion: { increment: 1 } },
    });
  });

  it('keeps the expense when asked to', async () => {
    const { svc, expenses } = harness();
    await svc.undoPayment('a1', 'p1', 'pay2', false);
    expect(expenses.remove).not.toHaveBeenCalled();
  });

  it('refuses an earlier paid payment while its expense exists', async () => {
    const { svc, expenses, prisma } = harness(basePlan(), { id: 'e1' });
    await expect(svc.undoPayment('a1', 'p1', 'pay1', true)).rejects.toBeInstanceOf(BadRequestException);
    expect(expenses.remove).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reopens an earlier payment whose expense is already deleted', async () => {
    const { svc, tx, expenses } = harness(basePlan(), null);
    await svc.undoPayment('a1', 'p1', 'pay1', true);
    expect(expenses.remove).not.toHaveBeenCalled();
    expect(tx.installmentPayment.updateMany).toHaveBeenCalled();
  });

  it('refuses a cancelled plan', async () => {
    const { svc } = harness(basePlan('cancelled'));
    await expect(svc.undoPayment('a1', 'p1', 'pay2', true)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('edits an unpaid payment and recomputes the total from the schedule', async () => {
    const { svc, tx } = harness();
    await svc.update('a1', 'p1', { name: ' Phone ', categoryId: null, payments: [{ id: 'pay3', amount: 130.5, dueDate: '2027-04-01' }] });
    expect(tx.installmentPlan.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { name: 'Phone', categoryId: null, totalAmount: 330.5, firstDueDate: day('2027-01-10') },
    });
  });

  it('never edits a paid payment', async () => {
    const { svc, prisma } = harness();
    await expect(
      svc.update('a1', 'p1', { payments: [{ id: 'pay1', amount: 1, dueDate: '2027-01-10' }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses unpaid dates that run backwards', async () => {
    const plan = basePlan();
    plan.payments[1] = { ...plan.payments[1], status: 'pending', expenseId: null as never, paidAt: null as never };
    const { svc } = harness(plan);
    await expect(
      svc.update('a1', 'p1', { payments: [{ id: 'pay3', amount: 100, dueDate: '2027-01-01' }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('tells a deleted and a changed booked expense apart', async () => {
    const prisma = {
      installmentPlan: { findFirst: jest.fn().mockResolvedValue(basePlan()) },
      expense: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'e2', amount: 100, currencyCode: 'PLN', isCleared: true, syncVersion: 0, externalRef: null },
        ]),
      },
    };
    const { cache, hooks } = deps();
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never, {} as never);
    const r = await svc.findOne('a1', 'p1');
    expect(r.payments.map((p) => p.expenseState)).toEqual(['deleted', 'changed', null]);
  });
});

describe('InstallmentsService early payoff', () => {
  const pending = (seq: number) => ({ id: `pay${seq}`, seq, status: 'pending', amount: 100, dueDate: new Date() });
  const basePlan = {
    id: 'p1', accountId: 'a1', name: 'Laptop', currencyCode: 'PLN', paymentCount: 3, categoryId: 'c1', status: 'active',
    payments: [{ ...pending(1), status: 'paid', expenseId: 'old' }, pending(2), pending(3)],
  };

  function harness(opts: { plan?: object; flipCount?: number; expense?: object | null; used?: object | null } = {}) {
    const tx = {
      installmentPayment: {
        updateMany: jest.fn().mockResolvedValue({ count: opts.flipCount ?? 2 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $queryRaw: jest.fn(),
      expense: { create: jest.fn() },
      installmentPlan: { update: jest.fn(), updateMany: jest.fn() },
    };
    const prisma = {
      installmentPlan: { findFirst: jest.fn().mockResolvedValue(opts.plan ?? basePlan) },
      installmentPayment: { findFirst: jest.fn().mockResolvedValue(opts.used ?? null) },
      expense: { findFirst: jest.fn().mockResolvedValue(opts.expense ?? null), findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    };
    const { cache, hooks } = deps();
    const expenses = { remove: jest.fn() };
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never, expenses as never);
    jest.spyOn(svc, 'findOne').mockResolvedValue({} as never);
    return { svc, tx, hooks, expenses, prisma };
  }

  it('books ONE expense for every pending payment and completes the plan', async () => {
    const { svc, tx, hooks } = harness();
    await svc.payOff('a1', 'u1', 'p1', { amount: 195, date: '2026-12-20' });
    expect(tx.expense.create).toHaveBeenCalledTimes(1);
    const expense = tx.expense.create.mock.calls[0][0].data;
    expect(expense).toMatchObject({ amount: 195, merchant: 'Laptop', description: 'Laptop (2-3/3)' });
    const flip = tx.installmentPayment.updateMany.mock.calls[0][0];
    expect(flip.where).toMatchObject({ status: 'pending', id: { in: ['pay2', 'pay3'] } });
    expect(flip.data).toMatchObject({ expenseId: expense.id, payoffAmount: 195, payoffLinked: false });
    expect(tx.installmentPlan.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { status: 'completed' } });
    expect(hooks.onExpenseCreated).toHaveBeenCalledTimes(1);
  });

  it('links an existing expense without booking another, at the expense amount', async () => {
    const { svc, tx, hooks } = harness({ expense: { id: 'srv9', amount: 190, currencyCode: 'PLN' } });
    await svc.payOff('a1', 'u1', 'p1', { amount: 200, expenseId: 'local9' });
    expect(tx.expense.create).not.toHaveBeenCalled();
    expect(hooks.onExpenseCreated).not.toHaveBeenCalled();
    expect(tx.installmentPayment.updateMany.mock.calls[0][0].data).toMatchObject({
      expenseId: 'srv9', payoffAmount: 190, payoffLinked: true,
    });
  });

  it('refuses a linked expense in another currency or already paying an instalment', async () => {
    const other = harness({ expense: { id: 'e', amount: 190, currencyCode: 'EUR' } });
    await expect(other.svc.payOff('a1', 'u1', 'p1', { amount: 1, expenseId: 'e' })).rejects.toBeInstanceOf(BadRequestException);
    const taken = harness({ expense: { id: 'e', amount: 190, currencyCode: 'PLN' }, used: { id: 'pay1' } });
    await expect(taken.svc.payOff('a1', 'u1', 'p1', { amount: 1, expenseId: 'e' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('aborts when another payoff took the expense meanwhile', async () => {
    const { svc, tx } = harness({ expense: { id: 'e', amount: 190, currencyCode: 'PLN' } });
    tx.installmentPayment.findFirst.mockResolvedValue({ id: 'other' });
    await expect(svc.payOff('a1', 'u1', 'p1', { amount: 1, expenseId: 'e' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.installmentPlan.update).not.toHaveBeenCalled();
  });

  it('aborts when a payment was paid meanwhile', async () => {
    const { svc, tx } = harness({ flipCount: 1 });
    await expect(svc.payOff('a1', 'u1', 'p1', { amount: 200 })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.expense.create).not.toHaveBeenCalled();
  });

  const paidOff = (linked: boolean) => ({
    ...basePlan,
    status: 'completed',
    payments: [
      basePlan.payments[0],
      ...[2, 3].map((seq) => ({
        ...pending(seq), status: 'paid', expenseId: 'e1', paidAt: null, payoffId: 'g1', payoffAmount: 195, payoffLinked: linked,
      })),
    ],
  });

  it('undo from any payment of the payoff reopens all of them and removes the booked expense', async () => {
    const { svc, tx, expenses } = harness({ plan: paidOff(false), expense: { id: 'e1' } });
    await svc.undoPayment('a1', 'p1', 'pay2', true);
    expect(expenses.remove).toHaveBeenCalledWith('a1', 'e1');
    const flip = tx.installmentPayment.updateMany.mock.calls[0][0];
    expect(flip.where.id).toEqual({ in: ['pay2', 'pay3'] });
    expect(flip.data).toMatchObject({ status: 'pending', payoffId: null, payoffAmount: null, payoffLinked: false });
  });

  it('never removes a linked expense', async () => {
    const { svc, expenses } = harness({ plan: paidOff(true), expense: { id: 'e1' } });
    await svc.undoPayment('a1', 'p1', 'pay3', true);
    expect(expenses.remove).not.toHaveBeenCalled();
  });
});

describe('InstallmentsService advance-payment plans', () => {
  const make = (prisma: object) => {
    const { cache, hooks } = deps();
    return { cache, hooks, svc: new InstallmentsService(prisma as never, cache as never, hooks as never, {} as never) };
  };

  it('stores a supplier table row by row, in date order, with past rows already paid', async () => {
    const create = jest.fn().mockImplementation(async ({ data }) => ({
      id: 'p1', ...data,
      payments: data.payments.create.map((p: object, i: number) => ({ id: `x${i}`, planId: 'p1', status: 'pending', paidAt: null, expenseId: null, ...p })),
    }));
    const { svc, cache } = make({ installmentPlan: { create } });
    const r = await svc.create('a1', 'u1', {
      name: 'Gas', currencyCode: 'PLN', service: 'gas', propertyLabel: ' Flat ',
      payments: [
        { dueDate: '2027-01-01', amount: 691.1 },
        { dueDate: '2026-11-01', amount: 474.2, paid: true },
      ],
    });
    expect(create.mock.calls[0][0].data).toMatchObject({ paymentCount: 2, totalAmount: 1165.3, service: 'gas', propertyLabel: 'Flat' });
    expect(r.payments.map((p) => [p.seq, p.dueDate, p.status, p.expenseId])).toEqual([
      [1, '2026-11-01', 'paid', null],
      [2, '2027-01-01', 'pending', null],
    ]);
    expect(r.remainingAmount).toBe(691.1);
    expect(cache.delByPrefix).toHaveBeenCalledWith('sts:a1:');
    expect(cache.delByPrefix).toHaveBeenCalledWith('cff:a1:');
  });

  it('refuses a date that does not exist', async () => {
    const { svc } = make({});
    await expect(
      svc.create('a1', 'u1', { name: 'Gas', currencyCode: 'PLN', payments: [{ dueDate: '2027-02-30', amount: 5 }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  function linkHarness(usedElsewhere: { id: string } | null) {
    const plan = {
      id: 'p1', accountId: 'a1', name: 'Gas', currencyCode: 'PLN', paymentCount: 2, categoryId: null, status: 'active',
      payments: [{ id: 'pay1', seq: 1, status: 'pending', amount: 150, dueDate: new Date() }],
    };
    const tx = {
      $queryRaw: jest.fn(),
      installmentPayment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), count: jest.fn().mockResolvedValue(1), findFirst: jest.fn().mockResolvedValue(usedElsewhere) },
      expense: { create: jest.fn() },
    };
    const made = make({
      installmentPlan: { findFirst: jest.fn().mockResolvedValue(plan) },
      installmentPayment: { findFirst: jest.fn().mockResolvedValue(null) },
      expense: { findFirst: jest.fn().mockResolvedValue({ id: 'e9', amount: 150, currencyCode: 'PLN' }) },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    });
    jest.spyOn(made.svc, 'findOne').mockResolvedValue({} as never);
    return { ...made, tx };
  }

  it('links a recorded expense to the payment instead of booking a second one', async () => {
    const { svc, tx, hooks } = linkHarness(null);
    await svc.markPaid('a1', 'u1', 'p1', 'pay1', { expenseId: 'e9' });
    expect(tx.expense.create).not.toHaveBeenCalled();
    expect(hooks.onExpenseCreated).not.toHaveBeenCalled();
    expect(tx.installmentPayment.updateMany.mock.calls[0][0].data).toMatchObject({ status: 'paid', expenseId: 'e9', payoffLinked: true });
  });

  it('refuses an expense that another payment took meanwhile', async () => {
    const { svc } = linkHarness({ id: 'pay7' });
    await expect(svc.markPaid('a1', 'u1', 'p1', 'pay1', { expenseId: 'e9' })).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('CreateInstallmentPlanDto', () => {
  const errors = async (body: object) => (await validate(plainToInstance(CreateInstallmentPlanDto, body), { whitelist: true })).map((e) => e.property);
  const base = { name: 'Gas', currencyCode: 'PLN' };

  it('needs the even split or the rows', async () => {
    expect(await errors({ ...base, payments: [{ dueDate: '2027-01-01', amount: 5 }] })).toEqual([]);
    expect((await errors(base)).sort()).toEqual(['firstDueDate', 'intervalUnit', 'paymentCount', 'totalAmount']);
    expect(await errors({ ...base, payments: [{ dueDate: '1.1.2027', amount: 0 }] })).toEqual(['payments']);
    expect(await errors({ ...base, service: 'casino', payments: [{ dueDate: '2027-01-01', amount: 5 }] })).toEqual(['service']);
  });
});

describe('InstallmentsService recorded expenses', () => {
  const day = (s: string) => new Date(`${s}T00:00:00.000Z`);
  const payment = (id: string, seq: number, status: string, due: string, expenseId: string | null = null) => ({
    id, seq, status, dueDate: day(due), amount: 691, expenseId, paidAt: null,
  });
  const plan = {
    id: 'p1', accountId: 'a1', name: 'Gas supplier', currencyCode: 'PLN', categoryId: 'c1', status: 'active', service: 'gas', paymentCount: 4,
    firstDueDate: day('2026-10-15'),
    payments: [
      payment('paid', 1, 'paid', '2026-10-15'), payment('linked', 2, 'paid', '2026-11-15', 'e0'),
      payment('due', 3, 'pending', '2026-12-15'), payment('later', 4, 'pending', '2027-03-15'),
    ],
  };
  const row = (id: string, date: string, over: object = {}) => ({
    id, date: day(date), amount: 691, currencyCode: 'PLN', merchant: 'Shop', description: null, categoryId: null, category: null, ...over,
  });

  function harness(rows: object[] = []) {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'x' }]),
      installmentPayment: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(1),
      },
      installmentPlan: { update: jest.fn() },
    };
    const prisma = {
      installmentPlan: { findFirst: jest.fn().mockResolvedValue(plan) },
      installmentPayment: { findMany: jest.fn().mockResolvedValue([{ expenseId: 'e0' }]), findFirst: jest.fn().mockResolvedValue(null) },
      expense: {
        findMany: jest.fn().mockResolvedValue(rows),
        findFirst: jest.fn().mockResolvedValue({ id: 'srv', amount: 691, currencyCode: 'PLN', date: day('2026-12-14') }),
      },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    };
    const { cache, hooks } = deps();
    const bills = { moveToExpense: jest.fn() };
    const svc = new InstallmentsService(prisma as never, cache as never, hooks as never, {} as never, bills as never);
    return { svc, prisma, tx, hooks, bills };
  }
  const NOW = day('2026-12-29');

  it('offers expenses for payments that have none and are due by now', async () => {
    const { svc, prisma } = harness([row('oct', '2026-10-14', { categoryId: 'c1' }), row('dec', '2026-12-16')]);
    const r = await svc.findMatches('a1', 'u1', 'p1', NOW);
    expect(r.map((m) => [m.paymentId, m.expense.id, m.likely])).toEqual([['paid', 'oct', true], ['due', 'dec', false]]);
    const { where } = prisma.expense.findMany.mock.calls[0][0];
    expect(where).toMatchObject({
      accountId: 'a1', isPlanned: false, isSplitReceivable: false, id: { notIn: ['e0'] },
    });
    expect(where.AND[0]).toEqual({ OR: [{ isPrivate: false }, { userId: 'u1' }] });
    // The March payment is far ahead, so it does not widen the search.
    expect(where.date.lte < day('2027-01-20')).toBe(true);
  });

  it('links the resolved expense, books nothing and moves the kept bill', async () => {
    const { svc, tx, hooks, bills } = harness();
    await svc.linkExpenses('a1', 'u1', 'p1', [{ paymentId: 'due', expenseId: 'local' }]);
    expect(tx.installmentPayment.updateMany.mock.calls[0][0].data).toEqual({
      status: 'paid', paidAt: day('2026-12-14'), expenseId: 'srv', payoffLinked: true,
    });
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(hooks.onExpenseCreated).not.toHaveBeenCalled();
    expect(bills.moveToExpense).toHaveBeenCalledWith('a1', 'due', 'srv');
    expect(tx.installmentPlan.update).not.toHaveBeenCalled();
  });

  it('refuses a payment of another plan, one already tied and an expense taken meanwhile', async () => {
    await expect(harness().svc.linkExpenses('a1', 'u1', 'p1', [{ paymentId: 'zz', expenseId: 'e' }])).rejects.toBeInstanceOf(NotFoundException);
    const tied = harness();
    tied.tx.installmentPayment.updateMany.mockResolvedValue({ count: 0 });
    await expect(tied.svc.linkExpenses('a1', 'u1', 'p1', [{ paymentId: 'due', expenseId: 'e' }])).rejects.toBeInstanceOf(BadRequestException);
    const taken = harness();
    taken.tx.installmentPayment.findFirst.mockResolvedValue({ id: 'other' });
    await expect(taken.svc.linkExpenses('a1', 'u1', 'p1', [{ paymentId: 'due', expenseId: 'e' }])).rejects.toBeInstanceOf(BadRequestException);
    expect(taken.bills.moveToExpense).not.toHaveBeenCalled();
  });
});
