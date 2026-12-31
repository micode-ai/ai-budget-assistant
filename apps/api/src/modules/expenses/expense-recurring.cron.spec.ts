import { ExpenseRecurringCron, currentOccurrence } from './expense-recurring.cron';

// A fixed mid-month day: `monthsAgo` counts from today, and on a 31st "a month ago" does not exist,
// so these cases failed (and blocked every deploy) on such days.
beforeAll(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 12), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval'] });
});
afterAll(() => {
  jest.useRealTimers();
});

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
  it('is the last day of a shorter month, then the series day again', () => {
    const jan31 = new Date(2027, 0, 31);
    expect(currentOccurrence(jan31, 'monthly', new Date(2027, 1, 28))).toEqual(new Date(2027, 1, 28));
    expect(currentOccurrence(jan31, 'monthly', new Date(2027, 2, 31))).toEqual(new Date(2027, 2, 31));
    // Paid on 28 February, and the series stands on the 31st.
    expect(currentOccurrence(new Date(2027, 1, 28), 'monthly', new Date(2027, 2, 30), 31)).toBeNull();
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

describe('ExpenseRecurringCron with an end date (ABA-1068)', () => {
  const withTotals = (template: any, dedup = true, hidden = 0) => {
    const ctx = setup({ template, dedup });
    ctx.prisma.expense.groupBy = jest.fn().mockResolvedValue([{ currencyCode: 'PLN', _sum: { amount: 1680 }, _count: { _all: 12 } }]);
    ctx.prisma.expense.count = jest.fn().mockResolvedValue(hidden);
    return ctx;
  };

  it('leaves the total out when amounts are encrypted', async () => {
    const { cron, sendToUser } = withTotals({ recurringEndsOn: day(-1), encryptedPayload: 'x', amount: 0 }, true, 12);
    await cron.handleRecurringExpenses();
    expect(sendToUser.mock.calls[0][2]('en')).toBe('Recorded in this series: 12.');
  });

  it('reminds for a due date on the last day of the series', async () => {
    const { cron, sendToUser } = withTotals({ recurringEndsOn: day(0) });
    await cron.handleRecurringExpenses();
    expect(sendToUser).toHaveBeenCalledTimes(1);
    expect(sendToUser.mock.calls[0][3]).toMatchObject({ kind: 'recurring_due' });
  });

  it('sends the closing total, not a reminder, once the end has passed', async () => {
    const { cron, sendToUser, setIfAbsent } = withTotals({ recurringEndsOn: day(-1) });
    await cron.handleRecurringExpenses();
    expect(sendToUser).toHaveBeenCalledTimes(1);
    expect(sendToUser.mock.calls[0][3]).toEqual({ kind: 'recurring_finished', expenseId: 't1' });
    expect(sendToUser.mock.calls[0][2]('en')).toBe('Recorded in this series: 1680.00 PLN (12).');
    expect(setIfAbsent.mock.calls[0][0]).toMatch(/^recurring-finished:r1:/);
  });

  it('says nothing about a series that ended long ago', async () => {
    const { cron, sendToUser } = withTotals({ recurringEndsOn: day(-20), date: monthsAgo(2) });
    await cron.handleRecurringExpenses();
    expect(sendToUser).not.toHaveBeenCalled();
  });
});
