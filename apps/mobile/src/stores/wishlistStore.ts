import { create } from 'zustand';
import type { CreateWishlistItemDto, WishlistItem, WishlistSummary } from '@budget/shared-types';
import { api } from '@/services/api';
import { useAccountStore } from './accountStore';

/**
 * Wishlist with a cooling-off timer (ABA-903). Server-only, no SQLite mirror —
 * the `exchangeRateWatchStore` precedent: a personal, low-volume list with no
 * offline-write requirement.
 *
 * A failed load and an empty list never share a state (web-data-loading's
 * rule): `loaded` is set only by a successful fetch, `error` only by a failed
 * one, and a failed refetch keeps the list already on screen.
 *
 * Account-scoped: `reset()` runs from `accountStore`'s switch teardown, and every
 * write is dropped when the account changed while it was in flight.
 */
interface WishlistState {
  summary: WishlistSummary | null;
  /** The account `summary` belongs to. */
  accountId: string | null;
  loaded: boolean;
  isLoading: boolean;
  error: string | null;
  /** Ids with a Buy / Drop / Delete request in flight (double-tap guard). */
  busyIds: string[];

  load: () => Promise<void>;
  create: (dto: CreateWishlistItemDto) => Promise<WishlistItem>;
  buy: (id: string) => Promise<WishlistItem>;
  drop: (id: string) => Promise<WishlistItem>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
}

const currentAccountId = () => useAccountStore.getState().currentAccountId;

const initial = {
  summary: null,
  accountId: null,
  loaded: false,
  isLoading: false,
  error: null,
  busyIds: [] as string[],
};

let loadSeq = 0;

export const useWishlistStore = create<WishlistState>((set, get) => {
  /** Runs a per-item write with the busy flag set; drops the result if the account changed meanwhile. */
  async function withBusy<T>(id: string, run: () => Promise<T>, apply: (result: T, s: WishlistSummary) => WishlistSummary) {
    const accountId = currentAccountId();
    if (get().busyIds.includes(id)) throw new Error('busy');
    set((s) => ({ busyIds: [...s.busyIds, id] }));
    try {
      const result = await run();
      if (currentAccountId() === accountId) {
        set((s) => (s.summary ? { summary: apply(result, s.summary) } : {}));
      }
      return result;
    } finally {
      set((s) => ({ busyIds: s.busyIds.filter((x) => x !== id) }));
    }
  }

  const withoutItem = (s: WishlistSummary, id: string): WishlistSummary => ({
    ...s,
    items: s.items.filter((i) => i.id !== id),
  });

  return {
    ...initial,

    async load() {
      const accountId = currentAccountId();
      const seq = ++loadSeq;
      set({ isLoading: true });
      try {
        const summary = await api.getWishlist();
        if (seq !== loadSeq || currentAccountId() !== accountId) return;
        set({ summary, accountId, loaded: true, isLoading: false, error: null });
      } catch (e) {
        if (seq !== loadSeq || currentAccountId() !== accountId) return;
        set({ isLoading: false, error: e instanceof Error ? e.message : 'load_failed' });
      }
    },

    async create(dto) {
      const accountId = currentAccountId();
      const item = await api.createWishlistItem(dto);
      if (currentAccountId() === accountId) {
        set((s) => ({
          summary: s.summary
            ? { ...s.summary, items: [...s.summary.items, item] }
            : { items: [item], savedByWaiting: {}, droppedCount: 0 },
        }));
        // The create response carries no affordability verdict; a quiet refetch fills it in.
        void get().load();
      }
      return item;
    },

    buy(id) {
      return withBusy(id, () => api.buyWishlistItem(id), (_r, s) => withoutItem(s, id));
    },

    drop(id) {
      return withBusy(
        id,
        () => api.dropWishlistItem(id),
        (dropped, s) => {
          const next = withoutItem(s, id);
          const prev = next.savedByWaiting[dropped.currency] ?? 0;
          return {
            ...next,
            droppedCount: next.droppedCount + 1,
            savedByWaiting: {
              ...next.savedByWaiting,
              [dropped.currency]: Math.round((prev + dropped.price) * 100) / 100,
            },
          };
        },
      );
    },

    remove(id) {
      return withBusy(id, () => api.deleteWishlistItem(id), (_r, s) => withoutItem(s, id));
    },

    reset() {
      loadSeq++;
      set({ ...initial, busyIds: [] });
    },
  };
});
