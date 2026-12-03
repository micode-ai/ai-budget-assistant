jest.mock('@/services/api', () => ({
  api: {
    getWishlist: jest.fn(),
    createWishlistItem: jest.fn(),
    buyWishlistItem: jest.fn(),
    dropWishlistItem: jest.fn(),
    deleteWishlistItem: jest.fn(),
  },
}));
const accountState = { currentAccountId: 'a1' as string | null };
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => accountState },
}));

import type { WishlistItem } from '@budget/shared-types';
import { api } from '@/services/api';
import { useWishlistStore } from '../wishlistStore';

const mockApi = api as unknown as Record<string, jest.Mock>;

const item = (id: string, over: Partial<WishlistItem> = {}): WishlistItem => ({
  id,
  accountId: 'a1',
  name: id,
  price: 50,
  currency: 'PLN',
  waitHours: 24,
  remindAt: '2026-12-04T12:00:00.000Z',
  status: 'WAITING',
  createdAt: '2026-12-03T12:00:00.000Z',
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  accountState.currentAccountId = 'a1';
  useWishlistStore.getState().reset();
});

describe('wishlistStore', () => {
  it('a failed first load is an error, never an empty loaded list', async () => {
    mockApi.getWishlist.mockRejectedValueOnce(new Error('offline'));
    await useWishlistStore.getState().load();
    const s = useWishlistStore.getState();
    expect(s.loaded).toBe(false);
    expect(s.error).toBe('offline');
    expect(s.summary).toBeNull();
  });

  it('a failed refetch keeps the list already shown', async () => {
    mockApi.getWishlist.mockResolvedValueOnce({ items: [item('w1')], savedByWaiting: {}, droppedCount: 0 });
    await useWishlistStore.getState().load();
    mockApi.getWishlist.mockRejectedValueOnce(new Error('offline'));
    await useWishlistStore.getState().load();
    const s = useWishlistStore.getState();
    expect(s.loaded).toBe(true);
    expect(s.summary?.items).toHaveLength(1);
    expect(s.error).toBe('offline');
  });

  it('drop removes the item and adds its price to its own currency', async () => {
    mockApi.getWishlist.mockResolvedValueOnce({
      items: [item('w1'), item('w2', { currency: 'EUR', price: 20 })],
      savedByWaiting: { PLN: 10 },
      droppedCount: 1,
    });
    await useWishlistStore.getState().load();
    mockApi.dropWishlistItem.mockResolvedValueOnce(item('w1', { status: 'DROPPED' }));
    await useWishlistStore.getState().drop('w1');
    const s = useWishlistStore.getState().summary!;
    expect(s.items.map((i) => i.id)).toEqual(['w2']);
    expect(s.savedByWaiting).toEqual({ PLN: 60 });
    expect(s.droppedCount).toBe(2);
    expect(useWishlistStore.getState().busyIds).toEqual([]);
  });

  it('drops a load answer that arrives after an account switch', async () => {
    let resolve!: (v: unknown) => void;
    mockApi.getWishlist.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const p = useWishlistStore.getState().load();
    accountState.currentAccountId = 'a2';
    resolve({ items: [item('w1')], savedByWaiting: {}, droppedCount: 0 });
    await p;
    expect(useWishlistStore.getState().summary).toBeNull();
  });
});
