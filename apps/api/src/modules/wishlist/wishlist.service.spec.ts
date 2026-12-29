import { ConflictException, NotFoundException } from '@nestjs/common';
import { WishlistService } from './wishlist.service';

const row = (over: Record<string, unknown> = {}) => ({
  id: 'w1', accountId: 'a1', userId: 'u1', name: 'Headphones', price: 249, currency: 'PLN',
  url: null, waitHours: 168, remindAt: new Date('2026-12-10T00:00:00Z'), status: 'WAITING',
  notifiedAt: null, decidedAt: null, createdAt: new Date('2026-12-03T00:00:00Z'),
  updatedAt: new Date('2026-12-03T00:00:00Z'), ...over,
});

function build() {
  const prisma = {
    wishlistItem: {
      create: jest.fn(async ({ data }) => row(data)),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    user: { findUnique: jest.fn(async () => ({ currencyCode: 'PLN' })) },
  };
  const notifications = { sendToUser: jest.fn(async (..._a: unknown[]) => true) };
  const sts = { checkAffordability: jest.fn(async () => ({ affordable: true })) };
  const svc = new WishlistService(prisma as never, notifications as never, sts as never);
  return { svc, prisma, notifications, sts };
}

describe('WishlistService', () => {
  it('create sets remindAt from waitHours and upper-cases currency', async () => {
    const { svc, prisma } = build();
    const before = Date.now();
    await svc.create('a1', 'u1', { name: ' Shoes ', price: 10, currency: 'pln', waitHours: 24 });
    const data = prisma.wishlistItem.create.mock.calls[0][0].data;
    expect(data.name).toBe('Shoes');
    expect(data.currency).toBe('PLN');
    expect(data.remindAt.getTime()).toBeGreaterThanOrEqual(before + 24 * 3_600_000);
  });

  it('findAll scopes by account AND user and sums saved-by-waiting per currency', async () => {
    const { svc, prisma, sts } = build();
    prisma.wishlistItem.findMany
      .mockResolvedValueOnce([row()])
      .mockResolvedValueOnce([{ price: 10.1, currency: 'PLN' }, { price: 0.2, currency: 'PLN' }, { price: 5, currency: 'EUR' }]);
    const res = await svc.findAll('a1', 'u1');
    expect(prisma.wishlistItem.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'a1', userId: 'u1' });
    expect(sts.checkAffordability).toHaveBeenCalledWith('a1', 'u1', 'PLN', 249, 'PLN');
    expect(res.savedByWaiting).toEqual({ PLN: 10.3, EUR: 5 });
    expect(res.droppedCount).toBe(3);
    expect(res.items[0].affordability).toEqual({ affordable: true });
  });

  it('findAll keeps the item when the verdict throws', async () => {
    const { svc, prisma, sts } = build();
    prisma.wishlistItem.findMany.mockResolvedValueOnce([row()]).mockResolvedValueOnce([]);
    sts.checkAffordability.mockRejectedValueOnce(new Error('boom'));
    const res = await svc.findAll('a1', 'u1');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].affordability).toBeNull();
  });

  it('drop 404s for another user\'s item and 409s when already decided', async () => {
    const { svc, prisma } = build();
    prisma.wishlistItem.findFirst.mockResolvedValueOnce(null);
    await expect(svc.drop('w1', 'a1', 'other')).rejects.toBeInstanceOf(NotFoundException);
    prisma.wishlistItem.findFirst.mockResolvedValueOnce(row());
    prisma.wishlistItem.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(svc.drop('w1', 'a1', 'u1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('processDue pages past a full batch by id, without cursor/skip over rows it already flipped', async () => {
    const { svc, prisma } = build();
    const first = Array.from({ length: 100 }, (_, i) => row({ id: `w${String(i).padStart(3, '0')}` }));
    prisma.wishlistItem.findMany.mockResolvedValueOnce(first).mockResolvedValueOnce([row({ id: 'w100' })]);
    prisma.wishlistItem.updateMany.mockResolvedValue({ count: 1 });
    expect(await svc.processDue(new Date())).toBe(101);
    const second = prisma.wishlistItem.findMany.mock.calls[1][0];
    expect(second.where.id).toEqual({ gt: 'w099' });
    expect(second.skip).toBeUndefined();
  });

  it('processDue notifies only items it claimed', async () => {
    const { svc, prisma, notifications } = build();
    prisma.wishlistItem.findMany.mockResolvedValueOnce([row({ id: 'w1' }), row({ id: 'w2' })]);
    prisma.wishlistItem.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const n = await svc.processDue(new Date());
    expect(n).toBe(1);
    expect(notifications.sendToUser).toHaveBeenCalledTimes(1);
    expect(notifications.sendToUser.mock.calls[0][0]).toBe('u1');
    // The list is per account: the push carries the item's account so the tap can switch to it.
    expect(notifications.sendToUser.mock.calls[0][3]).toEqual({
      type: 'wishlist_ready',
      wishlistItemId: 'w1',
      accountId: 'a1',
    });
  });
});
