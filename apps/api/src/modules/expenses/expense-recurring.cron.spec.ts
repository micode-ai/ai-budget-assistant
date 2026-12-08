import { ExpenseRecurringCron, currentOccurrence } from './expense-recurring.cron';

const day = (offset: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
};
const monthsAgo = (n: number, extraDays = 0) => {
  const d = day(-extraDays);
  d.setMonth(d.getMonth() - n);
  return d;
};

function setup(opts: { template?: any; candidates?: any[]; dedup?: boolean } = {}) {
  const template = {
    id: 't1', recurringId: 'r1', recurringPeriod: 'monthly', date: monthsAgo(1), userId: 'u1', accountId: 'acc-1',
    amount: 140, currencyCode: 'PLN', description: 'Electricity', merchant: null, encryptedPayload: null,
    ...opts.template,
  };
  const findMany = jest.fn(async ({ where }: any) => (where.isRecurring ? [template] : opts.candidates ?? []));
  const prisma: any = { expense: { findMany, create: jest.fn() } };
  const sendToUser = jest.fn().mockResolvedValue(true);
  const setIfAbsent = jest.fn().mockResolvedValue(opts.dedup ?? true);
  const cron = new ExpenseRecurringCron(prisma, { sendToUser } as any, { setIfAbsent } as any);
  return { cron, prisma, sendToUser, setIfAbsent };
}

describe('currentOccurrence', () => {
  it('is null while the next due date is ahead', () => {
    expect(currentOccurrence(day(-5), 'monthly', day(0))).toBeNull();
  });
  it('steps forward past months nobody recorded through the app', () => {
    expect(currentOccurrence(monthsAgo(3), 'monthly', day(0))?.getTime()).toBe(day(0).getTime());
  });
});

describe('ExpenseRecurringCron (ABA-945: remind, never auto-log)', () => {
  it('reminds once on the due day and creates no expense', async () => {
    const { cron, prisma, sendToUser, setIfAbsent } = setup();
    await cron.handleRecurringExpenses();
    expect(prisma.expense.create).not.toHaveBeenCalled();
    expect(sendToUser).toHaveBeenCalledTimes(1);
    expect(sendToUser.mock.calls[0][3]).toMatchObject({ kind: 'recurring_due', expenseRecurringId: 'r1', recurringPeriod: 'monthly' });
    expect(sendToUser.mock.calls[0][4]).toBe('recurring_expense');
    expect(setIfAbsent.mock.calls[0][0]).toMatch(/^recurring-due:r1:\d{4}-\d{2}-\d{2}$/);
  });

  it('stays silent when the occurrence was already reminded (or Redis is down)', async () => {
    const { cron, sendToUser } = setup({ dedup: false });
    await cron.handleRecurringExpenses();
    expect(sendToUser).not.toHaveBeenCalled();
  });

  it('stays silent when a bank push with the same name settled it, at any amount', async () => {
    const { cron, sendToUser } = setup({ candidates: [{ recurringId: null, description: null, merchant: 'ELECTRICITY S.A.' }] });
    await cron.handleRecurringExpenses();
    expect(sendToUser).not.toHaveBeenCalled();
  });

  it('stays silent when an instance of the series was recorded', async () => {
    const { cron, sendToUser } = setup({ candidates: [{ recurringId: 'r1', description: 'whatever', merchant: null }] });
    await cron.handleRecurringExpenses();
    expect(sendToUser).not.toHaveBeenCalled();
  });

  it('does not chase an occurrence older than the grace window', async () => {
    const { cron, sendToUser } = setup({ template: { date: monthsAgo(1, 10) } });
    await cron.handleRecurringExpenses();
    expect(sendToUser).not.toHaveBeenCalled();
  });

  it('never puts an E2EE row into the push text', async () => {
    const { cron, sendToUser } = setup({ template: { encryptedPayload: 'x', description: 'CIPHERTEXT' } });
    await cron.handleRecurringExpenses();
    expect(sendToUser).toHaveBeenCalledTimes(1);
    expect(sendToUser.mock.calls[0][1]('en')).not.toContain('CIPHERTEXT');
  });
});
