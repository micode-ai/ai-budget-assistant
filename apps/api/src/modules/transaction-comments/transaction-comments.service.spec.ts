import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TransactionCommentsService } from './transaction-comments.service';

function build(account: Record<string, unknown> | null = { type: 'shared', encryptionEnabled: false, encryptionTier: 0 }) {
  const prisma: any = {
    account: { findUnique: jest.fn().mockResolvedValue(account) },
    expense: {
      findFirst: jest.fn().mockResolvedValue({ id: 'e1', userId: 'creator' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    income: { findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    transactionComment: {
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({ ...data, id: 'c1', createdAt: new Date(), author: { name: 'Ann' } }),
      ),
      findFirst: jest.fn(),
      delete: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue([{ entityId: 'e1', _count: { _all: 2 } }]),
    },
  };
  const notifications: any = { sendToUser: jest.fn().mockResolvedValue(true) };
  return { svc: new TransactionCommentsService(prisma, notifications), prisma, notifications };
}

describe('TransactionCommentsService', () => {
  const dto = { entityType: 'expense' as const, entityId: 'e1', body: ' what is this? ' };

  it('creates a trimmed comment against the server PK and pushes the creator', async () => {
    const { svc, prisma, notifications } = build();
    const res = await svc.create('a1', 'me', dto);
    expect(prisma.transactionComment.create.mock.calls[0][0].data).toMatchObject({
      accountId: 'a1', entityId: 'e1', authorUserId: 'me', body: 'what is this?',
    });
    expect(res.authorName).toBe('Ann');
    expect(notifications.sendToUser).toHaveBeenCalledWith('creator', expect.any(Function), expect.any(Function), expect.anything(), 'shared_expense');
  });

  it('does not push when commenting on your own transaction', async () => {
    const { svc, notifications } = build();
    await svc.create('a1', 'creator', dto);
    expect(notifications.sendToUser).not.toHaveBeenCalled();
  });

  it('rejects personal and encrypted accounts', async () => {
    await expect(build({ type: 'personal', encryptionEnabled: false, encryptionTier: 0 }).svc.create('a1', 'me', dto)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(build({ type: 'shared', encryptionEnabled: true, encryptionTier: 1 }).svc.create('a1', 'me', dto)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('404s when the transaction is not in the account', async () => {
    const { svc, prisma } = build();
    prisma.expense.findFirst.mockResolvedValue(null);
    await expect(svc.create('a1', 'me', dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lets only the author delete', async () => {
    const { svc, prisma } = build();
    prisma.transactionComment.findFirst.mockResolvedValue({ id: 'c1', authorUserId: 'other' });
    await expect(svc.remove('a1', 'me', 'c1')).rejects.toBeInstanceOf(ForbiddenException);
    prisma.transactionComment.findFirst.mockResolvedValue({ id: 'c1', authorUserId: 'me' });
    await expect(svc.remove('a1', 'me', 'c1')).resolves.toEqual({ deleted: true });
  });

  it('counts returns {} on a personal account', async () => {
    const { svc } = build({ type: 'personal', encryptionEnabled: false, encryptionTier: 0 });
    await expect(svc.counts('a1', 'expense', ['e1'])).resolves.toEqual({});
  });

  it('counts resolves clientIds to server PKs and answers by the incoming id', async () => {
    const { svc, prisma } = build();
    prisma.expense.findMany.mockResolvedValue([
      { id: 'e1', clientId: 'local-1' },
      { id: 'e2', clientId: null },
    ]);
    prisma.transactionComment.groupBy.mockResolvedValue([
      { entityId: 'e1', _count: { _all: 2 } },
      { entityId: 'e2', _count: { _all: 1 } },
    ]);
    await expect(svc.counts('a1', 'expense', ['local-1', 'e2', 'unknown'])).resolves.toEqual({
      'local-1': 2,
      e2: 1,
    });
    expect(prisma.expense.findMany.mock.calls[0][0].where).toEqual({
      accountId: 'a1',
      OR: [{ id: { in: ['local-1', 'e2', 'unknown'] } }, { clientId: { in: ['local-1', 'e2', 'unknown'] } }],
    });
    expect(prisma.transactionComment.groupBy.mock.calls[0][0].where.entityId).toEqual({ in: ['e1', 'e2'] });
  });

  it('counts reads incomes for entityType income', async () => {
    const { svc, prisma } = build();
    prisma.income.findMany.mockResolvedValue([{ id: 'i1', clientId: 'c-i1' }]);
    prisma.transactionComment.groupBy.mockResolvedValue([{ entityId: 'i1', _count: { _all: 3 } }]);
    await expect(svc.counts('a1', 'income', ['c-i1'])).resolves.toEqual({ 'c-i1': 3 });
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });

  it('puts the accountId on the comment push', async () => {
    const { svc, notifications } = build();
    await svc.create('a1', 'me', dto);
    expect(notifications.sendToUser.mock.calls[0][3]).toEqual({
      transactionCommentEntityType: 'expense',
      transactionCommentEntityId: 'e1',
      accountId: 'a1',
    });
  });
});
