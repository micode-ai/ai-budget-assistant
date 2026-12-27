import { AccountOwnershipService } from './account-ownership.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const prisma: any = {
  account: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn(), updateMany: jest.fn() },
  accountMember: { findFirst: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
  accountEncryptionKey: { findUnique: jest.fn() },
  expenseGroupMember: { updateMany: jest.fn() },
  user: { findUnique: jest.fn(), findMany: jest.fn() },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  $transaction: jest.fn((fn: (tx: any) => any) => fn(prisma)),
};
const accounts = { validateAccess: jest.fn() };
const subscriptions = { getOrCreateSubscription: jest.fn() };
const notifications = { sendToUser: jest.fn() };
const feed = { recordEvent: jest.fn() };

const NOW = new Date('2027-01-10T12:00:00Z');
const account = (over: Record<string, unknown> = {}) => ({
  id: 'acc',
  name: 'Home',
  type: 'shared',
  currencyCode: 'PLN',
  ownerId: 'old',
  deletedAt: null,
  archivedAt: null,
  encryptionEnabled: false,
  pendingOwnerId: 'new',
  pendingOwnerRequestedAt: new Date('2027-01-09T12:00:00Z'),
  ...over,
});

describe('AccountOwnershipService', () => {
  const service = new AccountOwnershipService(
    prisma,
    accounts as never,
    subscriptions as never,
    notifications as never,
    feed as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    accounts.validateAccess.mockResolvedValue({ role: 'owner' });
    subscriptions.getOrCreateSubscription.mockResolvedValue({ tier: 'free' });
    notifications.sendToUser.mockResolvedValue(true);
    feed.recordEvent.mockResolvedValue(undefined);
    prisma.account.findUnique.mockResolvedValue(account());
    prisma.account.findFirst.mockResolvedValue(null);
    prisma.account.count.mockResolvedValue(0);
    prisma.account.updateMany.mockResolvedValue({ count: 1 });
    prisma.accountMember.findFirst.mockResolvedValue({ userId: 'new', user: { isActive: true } });
    prisma.accountMember.findUnique.mockResolvedValue({ userId: 'new' });
    prisma.accountMember.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.findUnique.mockResolvedValue({ name: 'Ann' });
  });

  describe('offer', () => {
    it('stores the offer and pushes the recipient, without moving anything', async () => {
      await service.offer('acc', 'old', 'm2', NOW);

      expect(accounts.validateAccess).toHaveBeenCalledWith('acc', 'old', 'owner');
      expect(prisma.account.updateMany).toHaveBeenCalledWith({
        where: { id: 'acc', ownerId: 'old', members: { some: { userId: 'new' } } },
        data: { pendingOwnerId: 'new', pendingOwnerRequestedAt: NOW },
      });
      expect(prisma.accountMember.updateMany).not.toHaveBeenCalled();
      expect(notifications.sendToUser.mock.calls[0][0]).toBe('new');
    });

    it.each([
      ['a personal account', { type: 'personal' }],
      ['a deleted account', { deletedAt: NOW }],
      ['an archived account', { archivedAt: NOW }],
    ])('refuses %s', async (_label, over) => {
      prisma.account.findUnique.mockResolvedValue(account(over));
      await expect(service.offer('acc', 'old', 'm2', NOW)).rejects.toMatchObject({
        response: { code: 'TRANSFER_NOT_ALLOWED' },
      });
    });

    it('refuses the owner as recipient and a member of another account', async () => {
      prisma.accountMember.findFirst.mockResolvedValue({ userId: 'old', user: { isActive: true } });
      await expect(service.offer('acc', 'old', 'm1', NOW)).rejects.toMatchObject({
        response: { code: 'TRANSFER_NOT_ALLOWED' },
      });
      prisma.accountMember.findFirst.mockResolvedValue(null);
      await expect(service.offer('acc', 'old', 'other', NOW)).rejects.toThrow('Member not found');
      expect(prisma.accountMember.findFirst).toHaveBeenLastCalledWith(
        expect.objectContaining({ where: { id: 'other', accountId: 'acc' } }),
      );
    });

    it('refuses an encrypted account when the recipient has no key', async () => {
      prisma.account.findUnique.mockResolvedValue(account({ encryptionEnabled: true }));
      prisma.accountEncryptionKey.findUnique.mockResolvedValue(null);
      await expect(service.offer('acc', 'old', 'm2', NOW)).rejects.toMatchObject({
        response: { code: 'TRANSFER_NEEDS_KEY' },
      });
    });
  });

  describe('accept', () => {
    it('moves ownership, demotes the old owner and records the feed event', async () => {
      await service.accept('acc', 'new', NOW);

      expect(prisma.account.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'acc',
          ownerId: 'old',
          pendingOwnerId: 'new',
          deletedAt: null,
          archivedAt: null,
        },
        data: { ownerId: 'new', pendingOwnerId: null, pendingOwnerRequestedAt: null },
      });
      expect(prisma.accountMember.updateMany).toHaveBeenNthCalledWith(1, {
        where: { accountId: 'acc', role: 'owner' },
        data: { role: 'editor' },
      });
      expect(prisma.accountMember.updateMany).toHaveBeenNthCalledWith(2, {
        where: { accountId: 'acc', userId: 'new' },
        data: { role: 'owner' },
      });
      expect(prisma.expenseGroupMember.updateMany).toHaveBeenCalledWith({
        where: { userId: 'old', budgetAccountId: 'acc' },
        data: { budgetMirrorFrom: null },
      });
      expect(feed.recordEvent).toHaveBeenCalledWith('acc', 'old', 'OWNERSHIP_TRANSFERRED', 'acc', {
        amount: 0,
        currency: 'PLN',
        title: 'Ann',
      });
      expect(notifications.sendToUser.mock.calls.map((c) => c[0]).sort()).toEqual(['new', 'old']);
    });

    it.each([
      ['someone else', account({ pendingOwnerId: 'third' })],
      ['an expired offer', account({ pendingOwnerRequestedAt: new Date('2026-12-26T11:00:00Z') })],
    ])('refuses %s', async (_label, row) => {
      prisma.account.findUnique.mockResolvedValue(row);
      await expect(service.accept('acc', 'new', NOW)).rejects.toMatchObject({ response: { code: 'TRANSFER_GONE' } });
      expect(prisma.accountMember.updateMany).not.toHaveBeenCalled();
    });

    it('does not touch roles when a cancel won the race', async () => {
      prisma.account.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.accept('acc', 'new', NOW)).rejects.toMatchObject({ response: { code: 'TRANSFER_GONE' } });
      expect(prisma.accountMember.updateMany).not.toHaveBeenCalled();
    });

    it("refuses when the recipient's plan has no room", async () => {
      prisma.account.count.mockResolvedValue(3);
      await expect(service.accept('acc', 'new', NOW)).rejects.toMatchObject({
        response: { code: 'TRANSFER_ACCOUNT_LIMIT' },
      });
    });

    it('refuses a second business account', async () => {
      prisma.account.findUnique.mockResolvedValue(account({ type: 'business' }));
      prisma.account.findFirst.mockResolvedValue({ id: 'mine' });
      await expect(service.accept('acc', 'new', NOW)).rejects.toMatchObject({
        response: { code: 'TRANSFER_TYPE_TAKEN' },
      });
    });
  });

  describe('withdraw', () => {
    it('lets the owner cancel without a push', async () => {
      await service.withdraw('acc', 'old');
      expect(prisma.account.updateMany).toHaveBeenCalledWith({
        where: { id: 'acc', pendingOwnerId: 'new' },
        data: { pendingOwnerId: null, pendingOwnerRequestedAt: null },
      });
      expect(notifications.sendToUser).not.toHaveBeenCalled();
    });

    it('lets the recipient decline and tells the owner', async () => {
      await service.withdraw('acc', 'new');
      expect(notifications.sendToUser.mock.calls[0][0]).toBe('old');
    });

    it('does not report success once the offer has been accepted', async () => {
      prisma.account.findUnique.mockResolvedValue(account({ ownerId: 'new', pendingOwnerId: null }));
      await expect(service.withdraw('acc', 'old')).rejects.toMatchObject({ response: { code: 'TRANSFER_GONE' } });
    });

    it('refuses a third member', async () => {
      await expect(service.withdraw('acc', 'third')).rejects.toThrow('Insufficient permissions');
      expect(prisma.account.updateMany).not.toHaveBeenCalled();
    });
  });

  it('lists only live offers that involve the caller', async () => {
    prisma.account.findMany.mockResolvedValue([{ ...account(), owner: { name: 'Olek' } }]);
    prisma.user.findMany.mockResolvedValue([{ id: 'new', name: 'Ann' }]);

    const rows = await service.listForUser('new', NOW);

    expect(prisma.account.findMany.mock.calls[0][0].where).toMatchObject({
      deletedAt: null,
      archivedAt: null,
      pendingOwnerRequestedAt: { gt: new Date('2026-12-27T12:00:00Z') },
      members: { some: { userId: 'new' } },
    });
    expect(rows).toEqual([
      {
        accountId: 'acc',
        accountName: 'Home',
        fromUserId: 'old',
        fromUserName: 'Olek',
        toUserId: 'new',
        toUserName: 'Ann',
        expiresAt: '2027-01-23T12:00:00.000Z',
      },
    ]);
  });
});
