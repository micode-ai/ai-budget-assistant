import { create } from 'zustand';
import { api } from '@/services/api';
import { useAuthStore } from './authStore';
import type { ExchangeRateWatch, CreateExchangeRateWatchDto } from '@budget/shared-types';

// Server-only, no SQLite mirror — same precedent as userSubscriptionStore: cheap to
// refetch, low volume, no offline-write requirement.
interface ExchangeRateWatchState {
  watches: ExchangeRateWatch[];
  isLoading: boolean;
  error: string | null;
  /**
   * The user `watches` was last successfully loaded for (`null` = not loaded, failed, or reset).
   * Watches are personal (per user, not per account), so this is what H10 waits for: an empty list
   * before it is set is "not answered yet", not "no watches".
   */
  loadedForUserId: string | null;

  loadWatches: () => Promise<void>;
  createWatch: (dto: CreateExchangeRateWatchDto) => Promise<ExchangeRateWatch>;
  deleteWatch: (id: string) => Promise<void>;
  getWatchesForPair: (fromCurrency: string, toCurrency: string) => ExchangeRateWatch[];
  /** Sign-out: drop the previous user's watches and the stamp. */
  reset: () => void;
}

// Bumped by `reset()`: a load still in flight at sign-out must not write into the next session.
let loadSeq = 0;

export const useExchangeRateWatchStore = create<ExchangeRateWatchState>((set, get) => ({
  watches: [],
  isLoading: false,
  error: null,
  loadedForUserId: null,

  async loadWatches() {
    const seq = ++loadSeq;
    const userId = useAuthStore.getState().user?.id ?? null;
    set({ isLoading: true, error: null });
    try {
      const watches = await api.getRateWatches();
      if (seq !== loadSeq) return;
      // Stamped only when the same user is still signed in.
      const stillSameUser = userId !== null && useAuthStore.getState().user?.id === userId;
      set({ watches, isLoading: false, loadedForUserId: stillSameUser ? userId : null });
    } catch (e) {
      if (seq !== loadSeq) return;
      set({ isLoading: false, error: e instanceof Error ? e.message : 'Failed to load rate alerts' });
    }
  },

  async createWatch(dto) {
    const watch = await api.createRateWatch(dto);
    set((s) => ({ watches: [watch, ...s.watches] }));
    return watch;
  },

  async deleteWatch(id) {
    await api.deleteRateWatch(id);
    set((s) => ({ watches: s.watches.filter((w) => w.id !== id) }));
  },

  getWatchesForPair(fromCurrency, toCurrency) {
    return get().watches.filter(
      (w) => w.isActive && w.fromCurrency === fromCurrency && w.toCurrency === toCurrency,
    );
  },

  reset() {
    loadSeq++;
    set({ watches: [], isLoading: false, error: null, loadedForUserId: null });
  },
}));
