import { BillsChecklistService } from './bills-checklist.service';

describe('BillsChecklistService plan payments', () => {
  const at = (s: string) => new Date(`${s}T12:00:00`);
  const payment = { id: 'pay', planId: 'p1', dueDate: at('2026-12-01'), amount: 690, status: 'paid', expenseId: null, plan: { name: 'Gas', currencyCode: 'PLN', categoryId: null } };
  const expense = { id: 'e1', amount: 691, currencyCode: 'PLN', date: at('2026-12-29'), description: null, merchant: 'Supplier', categoryId: null, recurringId: null as string | null, isRecurring: false, isDebt: false, isPrivate: false };

  const run = (payments: object[], expenses: object[], taken: object[] = [], recurring: object[] = [], covered: object[] = []) => {
    const none = { findMany: jest.fn().mockResolvedValue([]) };
    const prisma = {
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0, monthAnchorDay: null }) },
      userSubscription: none,
      income: none,
      expense: { findMany: jest.fn().mockResolvedValueOnce(recurring).mockResolvedValueOnce(expenses).mockResolvedValue(covered) },
      installmentPayment: { findMany: jest.fn().mockResolvedValueOnce(payments).mockResolvedValue(taken) },
    };
    const svc = new BillsChecklistService(prisma as never, { getRates: jest.fn().mockResolvedValue({}) } as never);
    return svc.getChecklist('a1', 'PLN', at('2026-12-29'));
  };

  it('offers the recorded expense of a payment that has none', async () => {
    const { items } = await run([payment], [expense]);
    expect(items[0]).toMatchObject({
      status: 'paid',
      link: { planId: 'p1', paymentId: 'pay', expenseId: 'e1', title: 'Supplier', date: '2026-12-29', amount: 691, currencyCode: 'PLN', repeats: false },
    });
  });

  const series = { ...expense, id: 'e1', recurringId: 'r1', isRecurring: true, recurringPeriod: 'monthly', recurringEndsOn: null, encryptedPayload: null };

  it('one payment under a plan and a repeating expense is one row', async () => {
    const { items } = await run([payment], [series], [], [series]);
    expect(items.map((i) => i.source)).toEqual(['installment']);
    expect(items[0].link).toMatchObject({ expenseId: 'e1', repeats: true });
  });

  it('a series with a payment tied to an active plan is not listed again', async () => {
    const old = { ...series, id: 'e0', date: at('2026-11-20') };
    const tie = (status: string) => [{ expenseId: 'e0', plan: { service: 'gas', status } }];
    expect((await run([], [], tie('active'), [old], [{ recurringId: 'r1' }])).items).toEqual([]);
    expect((await run([], [], tie('cancelled'), [old])).items).toHaveLength(1);
  });

  it('a match never ticks an unpaid payment', async () => {
    const { items } = await run([{ ...payment, status: 'pending' }], [expense]);
    expect(items[0].status).toBe('overdue');
    expect(items[0].link).toBeDefined();
  });

  it('offers nothing for a tied payment, a taken expense or a private one', async () => {
    expect((await run([{ ...payment, expenseId: 'e1' }], [expense])).items[0].link).toBeUndefined();
    expect((await run([payment], [expense], [{ expenseId: 'e1', plan: { service: 'gas', status: 'active' } }])).items[0].link).toBeUndefined();
    expect((await run([payment], [{ ...expense, isPrivate: true }])).items[0].link).toBeUndefined();
  });
});
