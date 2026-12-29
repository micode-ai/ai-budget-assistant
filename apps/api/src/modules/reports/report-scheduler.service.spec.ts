import { ReportSchedulerService } from './report-scheduler.service';

const account = (over: Record<string, unknown> = {}) => ({
  id: 'a1', name: 'Main', currencyCode: 'EUR', encryptionTier: 0, monthAnchorDay: null, ...over,
});
const user = (id: string, over: Record<string, unknown> = {}) => ({
  id, email: `${id}@x.com`, name: id, weeklyEmailEnabled: true,
  subscription: { tier: 'business' },
  accountMembers: [{ account: account() }],
  ...over,
});

function build() {
  const prisma: any = {
    user: { findMany: jest.fn(), findUnique: jest.fn() },
    expense: { groupBy: jest.fn().mockResolvedValue([{ currencyCode: 'USD', categoryId: 'c1', _sum: { amount: 100 } }]) },
    income: { groupBy: jest.fn().mockResolvedValue([{ currencyCode: 'EUR', _sum: { amount: 400 } }]) },
    category: { findMany: jest.fn().mockResolvedValue([{ id: 'c1', name: 'Food' }]) },
    generatedReport: { deleteMany: jest.fn() },
  };
  const mail: any = { sendWeeklyReport: jest.fn().mockResolvedValue(undefined), sendMonthlyDigest: jest.fn().mockResolvedValue(undefined) };
  const fx: any = { getRates: jest.fn().mockResolvedValue({ rates: { USD: 2 } }) };
  return { prisma, mail, fx, svc: new ReportSchedulerService(prisma, mail, fx) };
}

describe('ReportSchedulerService', () => {
  describe('processWeeklyEmails', () => {
    it('pages users by id and skips non-business tiers', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findMany.mockResolvedValue([user('u1'), user('u2', { subscription: { tier: 'pro' } })]);
      await svc.processWeeklyEmails();
      const args = prisma.user.findMany.mock.calls[0][0];
      expect(args.orderBy).toEqual({ id: 'asc' });
      expect(args.where.weeklyEmailEnabled).toBe(true);
      expect(mail.sendWeeklyReport).toHaveBeenCalledTimes(1);
      expect(mail.sendWeeklyReport.mock.calls[0][0].to).toBe('u1@x.com');
    });

    it('requests the next page with an id cursor when a page is full', async () => {
      const { prisma, svc } = build();
      const full = Array.from({ length: 500 }, (_, i) => user(`u${String(i).padStart(4, '0')}`, { accountMembers: [] }));
      prisma.user.findMany.mockResolvedValueOnce(full).mockResolvedValueOnce([]);
      await svc.processWeeklyEmails();
      expect(prisma.user.findMany).toHaveBeenCalledTimes(2);
      expect(prisma.user.findMany.mock.calls[1][0].where.id).toEqual({ gt: 'u0499' });
    });

    it('does nothing for a user with no accounts', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findMany.mockResolvedValue([user('u1', { accountMembers: [] })]);
      await svc.processWeeklyEmails();
      expect(mail.sendWeeklyReport).not.toHaveBeenCalled();
    });

    it('leaves other currencies out and warns when FX fails', async () => {
      const { prisma, mail, fx, svc } = build();
      fx.getRates.mockRejectedValue(new Error('down'));
      const warn = jest.spyOn((svc as any).logger, 'warn').mockImplementation(() => undefined);
      prisma.user.findMany.mockResolvedValue([user('u1')]);
      await svc.processWeeklyEmails();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('No exchange rates for EUR'));
      expect(mail.sendWeeklyReport.mock.calls[0][0].totalExpenses).toBe(0);
      expect(mail.sendWeeklyReport.mock.calls[0][0]).toMatchObject({ totalIncome: 400, topCategories: [] });
    });

    it('converts using rates when available', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findMany.mockResolvedValue([user('u1')]);
      await svc.processWeeklyEmails();
      expect(mail.sendWeeklyReport.mock.calls[0][0]).toMatchObject({ totalExpenses: 50, totalIncome: 400 });
      for (const [args] of prisma.expense.groupBy.mock.calls) expect(args.where.isPlanned).toBe(false);
      for (const [args] of prisma.income.groupBy.mock.calls) expect(args.where).not.toHaveProperty('isPlanned');
    });

    it('keeps going when one account throws', async () => {
      const { prisma, mail, svc } = build();
      jest.spyOn((svc as any).logger, 'error').mockImplementation(() => undefined);
      prisma.user.findMany.mockResolvedValue([
        user('u1', { accountMembers: [{ account: account({ id: 'bad' }) }, { account: account({ id: 'ok' }) }] }),
        user('u2'),
      ]);
      mail.sendWeeklyReport.mockRejectedValueOnce(new Error('smtp'));
      await svc.processWeeklyEmails();
      expect(mail.sendWeeklyReport).toHaveBeenCalledTimes(3);
    });

    it('skips fully encrypted accounts', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findMany.mockResolvedValue([user('u1', { accountMembers: [{ account: account({ encryptionTier: 2 }) }] })]);
      await svc.processWeeklyEmails();
      expect(mail.sendWeeklyReport).not.toHaveBeenCalled();
    });
  });

  describe('processWeeklyEmailsForUser', () => {
    it('ignores an opted-out user', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findUnique.mockResolvedValue(user('u1', { weeklyEmailEnabled: false }));
      await svc.processWeeklyEmailsForUser('u1');
      expect(mail.sendWeeklyReport).not.toHaveBeenCalled();
    });
  });

  describe('processMonthlyDigests', () => {
    const first = new Date('2026-12-01T09:00:00Z');

    it('queries only opted-in users and sends to pro+ on the 1st', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findMany.mockResolvedValue([
        user('u1', { subscription: { tier: 'pro' } }),
        user('u2', { subscription: null }),
      ]);
      await svc.processMonthlyDigests(first);
      expect(prisma.user.findMany.mock.calls[0][0].where.monthlyDigestEnabled).toBe(true);
      expect(mail.sendMonthlyDigest).toHaveBeenCalledTimes(1);
      expect(mail.sendMonthlyDigest.mock.calls[0][0]).toMatchObject({ to: 'u1@x.com', currencyCode: 'EUR' });
    });

    it('sends nothing mid-month for a calendar-month account', async () => {
      const { prisma, mail, svc } = build();
      prisma.user.findMany.mockResolvedValue([user('u1')]);
      await svc.processMonthlyDigests(new Date('2026-12-15T09:00:00Z'));
      expect(mail.sendMonthlyDigest).not.toHaveBeenCalled();
    });

    it('survives one failing account and still mails the rest', async () => {
      const { prisma, mail, svc } = build();
      jest.spyOn((svc as any).logger, 'error').mockImplementation(() => undefined);
      prisma.user.findMany.mockResolvedValue([user('u1'), user('u2')]);
      mail.sendMonthlyDigest.mockRejectedValueOnce(new Error('smtp'));
      await svc.processMonthlyDigests(first);
      expect(mail.sendMonthlyDigest).toHaveBeenCalledTimes(2);
    });
  });
});
