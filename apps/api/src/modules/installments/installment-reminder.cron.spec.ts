import { InstallmentReminderCron } from './installment-reminder.cron';

const NOW = new Date('2026-12-29T09:00:00.000Z');

async function run(service: string | null) {
  const sent: { due: string; title: string; body: string }[] = [];
  let due = '';
  const prisma = {
    installmentPayment: {
      // One pending payment on every asked day; a purchase plan is skipped where only services are asked for.
      findMany: jest.fn(async ({ where }: any) => {
        due = where.dueDate.toISOString().slice(0, 10);
        expect(where.status).toBe('pending');
        if (where.plan.service && !service) return [];
        return [{ id: `x${due}`, amount: 691, plan: { id: 'p1', userId: 'u1', name: 'Gas', currencyCode: 'PLN', service } }];
      }),
    },
  };
  const notifications = {
    sendToUser: jest.fn(async (_u: string, title: (l: string) => string, body: (l: string) => string, _d: object, type: string) => {
      expect(type).toBe('debt_reminder');
      sent.push({ due, title: title('en'), body: body('en') });
    }),
  };
  await new InstallmentReminderCron(prisma as never, notifications as never).handleReminders(NOW);
  return sent;
}

describe('InstallmentReminderCron', () => {
  it('reminds about a service payment before, on the day and twice after', async () => {
    const sent = await run('gas');
    expect(sent.map((s) => [s.due, s.title])).toEqual([
      ['2027-01-01', 'Payment in 3 days: Gas'],
      ['2026-12-29', 'Payment due today: Gas'],
      ['2026-12-28', 'Payment overdue: Gas'],
      ['2026-12-22', 'Payment overdue: Gas'],
    ]);
    expect(sent[0].body).toBe('PLN 691.00. Once it is paid, mark it in the app.');
  });

  it('keeps the two reminders of a purchase plan', async () => {
    expect((await run(null)).map((s) => s.due)).toEqual(['2027-01-01', '2026-12-28']);
  });
});
