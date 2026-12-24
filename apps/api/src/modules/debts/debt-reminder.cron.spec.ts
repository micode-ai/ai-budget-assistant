import { DebtReminderCron } from './debt-reminder.cron';
import { parseSnoozeDate, utcDay } from './debt-follow-up.util';

const NOW = new Date('2026-06-15T09:00:00.000Z');

interface Debt {
  id: string;
  dueOffset: number;
  pausedUntil?: Date;
}
interface FollowUp {
  debtId: string;
  muted?: boolean;
  snoozeOffset?: number;
}

function matches(filter: any, id: string, due: Date) {
  if (filter.id && !filter.id.in.includes(id)) return false;
  const f = filter.debtDueDate;
  if (f instanceof Date) return f.getTime() === due.getTime();
  if (f.in) return f.in.some((d: Date) => d.getTime() === due.getTime());
  return due < f.lt;
}

async function run(debts: Debt[], followUps: FollowUp[] = [], repaid = 0) {
  const rows = followUps.map((f) => ({
    id: f.debtId,
    debtId: f.debtId,
    muted: f.muted ?? false,
    snoozedUntil: f.snoozeOffset === undefined ? null : utcDay(NOW, f.snoozeOffset),
  }));
  const prisma = {
    expense: {
      findMany: jest.fn(async ({ where }) =>
        where.isDebt
          ? debts
              .filter((d) => matches(where, d.id, utcDay(NOW, d.dueOffset)))
              .map((d) => ({
                id: d.id,
                userId: 'u1',
                amount: 100,
                currencyCode: 'PLN',
                debtContactName: 'Jan',
                user: { nudgesPausedUntil: d.pausedUntil ?? null },
              }))
          : [],
      ),
    },
    income: {
      findMany: jest.fn(async ({ where }) =>
        where.isDebt ? [] : repaid ? [{ relatedDebtExpenseId: debts[0].id, amount: repaid }] : [],
      ),
    },
    debtFollowUp: {
      findMany: jest.fn(async ({ where }) =>
        where.debtId
          ? rows.filter((r) => where.debtId.in.includes(r.debtId))
          : rows.filter((r) => !r.muted && r.snoozedUntil?.getTime() === where.snoozedUntil.getTime()),
      ),
    },
  };
  const sendToUser = jest.fn().mockResolvedValue(true);
  await new DebtReminderCron(prisma as never, { sendToUser } as never).handleDebtReminders();
  return sendToUser.mock.calls.map((c) => ({ id: c[3].debtId as string, body: c[2]('en') as string }));
}

describe('DebtReminderCron follow-ups', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(NOW));
  afterEach(() => jest.useRealTimers());

  it('reminds 3 days ahead and at 1, 7 and 30 days overdue, and on no other day', async () => {
    const debts = [3, -1, -7, -30, -2, -14, -31, -60].map((o) => ({ id: `d${o}`, dueOffset: o }));
    const sent = await run(debts);
    expect(sent.map((s) => s.id).sort()).toEqual(['d-1', 'd-30', 'd-7', 'd3']);
    expect(sent.find((s) => s.id === 'd-7')?.body).toContain('still unpaid');
  });

  it('says nothing about a muted or settled debt', async () => {
    expect(await run([{ id: 'a', dueOffset: -7 }], [{ debtId: 'a', muted: true }])).toEqual([]);
    expect(await run([{ id: 'a', dueOffset: -7 }], [], 100)).toEqual([]);
  });

  it('stays quiet while snoozed and sends once on the day the snooze ends', async () => {
    const debt = [{ id: 'a', dueOffset: -7 }];
    expect(await run(debt, [{ debtId: 'a', snoozeOffset: 2 }])).toEqual([]);
    expect(await run(debt, [{ debtId: 'a', snoozeOffset: 0 }])).toHaveLength(1);
    expect(await run([{ id: 'a', dueOffset: -45 }], [{ debtId: 'a', snoozeOffset: 0 }])).toHaveLength(1);
    expect(await run(debt, [{ debtId: 'a', snoozeOffset: -1 }])).toHaveLength(1);
  });

  it('away mode drops the repeats but not the first overdue reminder', async () => {
    const pausedUntil = utcDay(NOW, 5);
    const sent = await run([
      { id: 'first', dueOffset: -1, pausedUntil },
      { id: 'repeat', dueOffset: -7, pausedUntil },
    ]);
    expect(sent.map((s) => s.id)).toEqual(['first']);
  });
});

describe('parseSnoozeDate', () => {
  it('accepts a real day after today, within a year', () => {
    expect(parseSnoozeDate('2026-06-16', NOW)).toEqual(utcDay(NOW, 1));
  });

  it.each(['2026-06-15', '2026-06-01', '2027-07-01', '2026-02-30'])('rejects %s', (input) => {
    expect(() => parseSnoozeDate(input, NOW)).toThrow(RangeError);
  });
});
