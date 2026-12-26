import { historyDedupKey, NotificationHistoryService } from './notification-history.service';
import type { PrismaService } from '../../database/prisma.service';

describe('NotificationHistoryService', () => {
  let prisma: any;
  let service: NotificationHistoryService;

  beforeEach(() => {
    prisma = {
      userNotification: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      budget: { findUnique: jest.fn().mockResolvedValue({ accountId: 'acc-1' }) },
      accountMember: { findMany: jest.fn().mockResolvedValue([]) },
      expenseGroupMember: { findMany: jest.fn().mockResolvedValue([]) },
      expense: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new NotificationHistoryService(prisma as PrismaService);
  });

  const entry = { title: 't', body: 'b' };

  it.each(['tracking_gap_reminder', 'activation_nudge', 'spending_anomaly', 'account_invitation'])(
    'does not record %s',
    async (type) => {
      await service.record('u1', { ...entry, type });
      expect(prisma.userNotification.create).not.toHaveBeenCalled();
    },
  );

  it('scopes an entry to the account of the thing it is about', async () => {
    await service.record('u1', { ...entry, type: 'budget_alert', data: { budgetId: 'b1', alertId: 'a1', thresholdPercentage: 80 } });
    expect(prisma.userNotification.create.mock.calls[0][0].data).toMatchObject({
      accountId: 'acc-1',
      dedupKey: 'budget:a1:80',
      data: { budgetId: 'b1', type: 'budget_alert' },
    });
  });

  it('leaves a notice about losing an account unscoped', async () => {
    await service.record('u1', { ...entry, type: 'account_deleted', data: { accountId: 'acc-1' } });
    expect(prisma.userNotification.create.mock.calls[0][0].data.accountId).toBeNull();
  });

  it('never throws', async () => {
    prisma.userNotification.create.mockRejectedValue(new Error('db down'));
    await expect(service.record('u1', { ...entry, type: null })).resolves.toBeUndefined();
  });

  it('keys only the alerts whose senders retry', () => {
    expect(historyDedupKey('budget_alert', { capId: 'c', period: '2026-12', thresholdPercentage: 100, cap: '50.00' })).toBe('cap:c:2026-12:100:50.00');
    expect(historyDedupKey('rate_watch_hit', { watchId: 'w', targetRate: 4 })).toBe('rate:w:4');
    expect(historyDedupKey('shared_expense', { accountId: 'a' })).toBeNull();
  });

  it('hides entries of accounts and groups the reader left and of others’ private expenses', async () => {
    prisma.userNotification.findMany
      .mockResolvedValueOnce([
        { accountId: 'mine', groupId: null, expenseId: 'e1' },
        { accountId: 'left', groupId: 'g1', expenseId: null },
      ])
      .mockResolvedValueOnce([]);
    prisma.accountMember.findMany.mockResolvedValue([{ accountId: 'mine' }]);
    prisma.expense.findMany.mockResolvedValue([{ id: 'e1' }]);

    await service.list('u1');

    const where = prisma.userNotification.findMany.mock.calls[1][0].where;
    expect(where.userId).toBe('u1');
    expect(where.AND).toEqual([
      { OR: [{ accountId: null }, { accountId: { in: ['mine'] } }] },
      { OR: [{ groupId: null }, { groupId: { in: [] } }] },
      { OR: [{ expenseId: null }, { expenseId: { notIn: ['e1'] } }] },
    ]);
    expect(prisma.userNotification.count.mock.calls[0][0].where).toMatchObject({ readAt: null, userId: 'u1' });
  });

  it('marks only the caller’s own entry read', async () => {
    await service.markRead('u1', 'n1');
    expect(prisma.userNotification.updateMany.mock.calls[0][0].where).toEqual({ id: 'n1', userId: 'u1', readAt: null });
  });
});
