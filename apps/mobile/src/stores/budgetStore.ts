import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Budget, BudgetProgress, BudgetHistoryEntry } from '@budget/shared-types';
import { useAccountStore } from './accountStore';
import { useExpenseStore } from './expenseStore';
import {
  loadAllBudgets,
  clearAllBudgets,
} from '@/db/budgetRepository';
import {
  getAllocationsForBudget,
  clearAllBudgetCategories,
} from '@/db/budgetCategoryRepository';
import {
  addBudgetAction,
  updateBudgetAction,
  deleteBudgetAction,
} from './budgetCrudActions';
import {
  syncPendingBudgetsAction,
  syncBudgetsFromServer,
  loadBudgetHistoryAction,
} from './budgetSync';
import { setPeriodLimitAction, removePeriodLimitAction } from './budgetPeriodLimitActions';
import {
  computeBudgetProgress,
  computeMonthlyBudgetSummary,
  type MonthlyBudgetSummary,
} from './budgetProgress';

interface BudgetState {
  budgets: Budget[];
  isLoading: boolean;
  error: string | null;
  /**
   * When the SERVER last answered, or `null` if it never has this session.
   *
   * Mirrors `expenseStore`/`incomeStore`/`walletStore`. It exists so a caller
   * can tell "this account genuinely has no budgets" from "the pull failed and
   * the store is empty" — indistinguishable otherwise on web, where the local
   * read is always `[]`. That ambiguity is what left the dashboard's budget
   * widget missing until a full page reload: the pull failed once at startup
   * and nothing ever retried it.
   */
  lastPullAt: number | null;
  /** The account `lastPullAt` belongs to (a stamp is no evidence about any other account). */
  lastPullAccountId: string | null;
  /** The account a `loadBudgets` last ran to completion for (native readiness; null = none / reset). */
  loadedAccountId: string | null;
  /**
   * The account whose LOCAL (SQLite) read last landed in `budgets` — set before the server pull,
   * which has no timeout. Native readiness: SQLite is the source of truth there, so a stalled pull
   * must not hold a budgets card on a skeleton. Meaningless on web (the local read is a `[]` mock).
   */
  localLoadedAccountId: string | null;
  /** The account `error` belongs to. Only local-read failures land here; a failed server pull is swallowed. */
  errorAccountId: string | null;
  budgetHistory: Record<string, BudgetHistoryEntry[]>;

  // Computed
  activeBudgets: Budget[];

  // Version counter to trigger re-renders when expenses change
  budgetVersion: number;

  // Actions
  loadBudgets: () => Promise<void>;
  syncPendingBudgets: () => Promise<void>;
  setBudgets: (budgets: Budget[]) => void;
  addBudget: (budget: Omit<Budget, 'id' | 'localId' | 'accountId' | 'createdAt' | 'updatedAt' | 'syncStatus' | 'syncVersion' | 'isDeleted'>) => Budget;
  updateBudget: (id: string, updates: Partial<Budget>) => void;
  deleteBudget: (id: string) => void;
  /** Online-only: throws when the server did not take it. `periodStart` is `YYYY-MM-DD`. */
  setPeriodLimit: (id: string, periodStart: string, amount: number, note?: string) => Promise<void>;
  removePeriodLimit: (id: string, periodStart: string) => Promise<void>;
  loadBudgetHistory: (budgetId: string, periods?: number) => Promise<void>;

  // Selectors
  getBudgetProgress: (budgetId: string, referenceDate?: Date) => BudgetProgress | null;
  getMonthlyBudgetSummary: () => MonthlyBudgetSummary;
  getBudgetVersion: () => number;
  reset: () => void;
}

// This store is deliberately kept as a single Zustand hook so the many mobile
// screens/hooks that already depend on `useBudgetStore`'s shape don't need to
// change (see docs/tech-debt/budget-store-mixes-crud-sync-and-progress.md).
// What moved out is the *logic*, not the state: CRUD lives in
// budgetCrudActions.ts, the server-pull/merge + history fetch live in
// budgetSync.ts, and the progress/projection computations live in
// budgetProgress.ts (pure functions over a `budgets` array — no `set`/`get`
// needed, since they never mutate state) — this file wires them to
// `set`/`get` and keeps only the cross-cutting orchestration (`loadBudgets`),
// mirroring how walletStore.ts / authStore.ts delegate to their own split
// modules.
let budgetLoadSeq = 0;

export const useBudgetStore = create<BudgetState>()(
  subscribeWithSelector((set, get) => ({
    budgets: [],
    isLoading: false,
    error: null,
    lastPullAt: null,
    lastPullAccountId: null,
    loadedAccountId: null,
    localLoadedAccountId: null,
    errorAccountId: null,
    budgetHistory: {},

    activeBudgets: [],
    budgetVersion: 0,

    loadBudgets: async () => {
      const accountId = useAccountStore.getState().currentAccountId;
      if (!accountId) return;
      const seq = ++budgetLoadSeq;
      // A superseded load leaves `isLoading` to the newer one, unless it is itself the latest.
      const dropStale = () => {
        if (seq === budgetLoadSeq) set({ isLoading: false });
      };

      set({ isLoading: true, error: null, errorAccountId: null });
      try {
        // 1. Show local data immediately
        const localBudgets = await loadAllBudgets(accountId);
        if (useAccountStore.getState().currentAccountId !== accountId) return dropStale();

        // Load allocations for each budget
        for (const budget of localBudgets) {
          const allocs = await getAllocationsForBudget(budget.id);
          if (allocs.length > 0) {
            budget.categoryAllocations = allocs;
          }
        }

        // Local data is available for the UI to render immediately, but
        // `isLoading` stays true a little longer — until the server phase
        // below settles too. On web `db/client.web.ts` is an in-memory mock
        // that always resolves this local read as `[]`, so clearing
        // isLoading right here (as this store used to) let the two
        // consumers below the empty-vs-loading check — `app/budget/[id].tsx`
        // and `useBudgetsScreenData.ts` (feeding `BudgetsMobile`'s "no
        // budgets yet" empty state) — read an empty list as "there really
        // are no budgets" before the server had a chance to answer.
        if (useAccountStore.getState().currentAccountId !== accountId) return dropStale();
        // A superseded load keeps its rows (as before) but is no readiness evidence: the newer
        // load stamps when its own read lands.
        set(seq === budgetLoadSeq ? { budgets: localBudgets, localLoadedAccountId: accountId } : { budgets: localBudgets });

        // 2. Sync pending local → server
        get().syncPendingBudgets();

        // 3. Pull from server → local. Never throws — a failed pull leaves
        // the local data already set above in place.
        await syncBudgetsFromServer(set, get, accountId, localBudgets);

        // Server phase settled (either branch above) — safe to clear now.
        if (useAccountStore.getState().currentAccountId !== accountId) return dropStale();
        set({ isLoading: false, loadedAccountId: accountId });
      } catch (e) {
        console.error('Failed to load budgets from SQLite:', e);
        if (useAccountStore.getState().currentAccountId !== accountId) return dropStale();
        set({ error: 'Failed to load budgets', errorAccountId: accountId, isLoading: false });
      }
    },

    syncPendingBudgets: () => syncPendingBudgetsAction(set, get),

    setBudgets: (budgets) => set({ budgets }),

    addBudget: (budgetData) => addBudgetAction(set, get, budgetData),
    updateBudget: (id, updates) => updateBudgetAction(set, get, id, updates),
    deleteBudget: (id) => deleteBudgetAction(set, get, id),
    setPeriodLimit: (id, periodStart, amount, note) =>
      setPeriodLimitAction(set, get, id, periodStart, amount, note),
    removePeriodLimit: (id, periodStart) => removePeriodLimitAction(set, get, id, periodStart),

    loadBudgetHistory: (budgetId, periods = 6) => loadBudgetHistoryAction(set, budgetId, periods),

    getBudgetProgress: (budgetId, referenceDate) =>
      computeBudgetProgress(get().budgets, budgetId, referenceDate),
    getMonthlyBudgetSummary: () => computeMonthlyBudgetSummary(get().budgets),
    getBudgetVersion: () => get().budgetVersion,

    reset: () => {
      clearAllBudgets().catch(() => {});
      clearAllBudgetCategories().catch(() => {});
      set({ budgets: [], activeBudgets: [], isLoading: false, error: null, budgetHistory: {}, lastPullAt: null, lastPullAccountId: null, loadedAccountId: null, localLoadedAccountId: null, errorAccountId: null, budgetVersion: 0 });
    },
  }))
);

// Auto-recompute activeBudgets whenever budgets change
useBudgetStore.subscribe(
  (s) => s.budgets,
  (budgets) => {
    const accountId = useAccountStore.getState().currentAccountId;
    const activeBudgets = budgets.filter((b) => b.isActive && !b.isDeleted && b.accountId === accountId);
    useBudgetStore.setState({ activeBudgets });
  },
);

// Auto-recompute progress when expenses change
// The budget store doesn't store expenses itself, but getBudgetProgress reads
// from expenseStore, so we need to trigger a state update when expenses change
// to force components using getBudgetProgress to re-render with fresh data.
useBudgetStore.subscribe(
  () => useExpenseStore.getState().expenses,
  (expenses, oldExpenses) => {
    // Force a state update to trigger re-renders of components using getBudgetProgress
    // Use a counter to ensure the subscription actually triggers state updates
    useBudgetStore.setState({ budgetVersion: (useBudgetStore.getState().budgetVersion || 0) + 1 });
  },
);
