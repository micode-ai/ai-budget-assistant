import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Expense } from '@budget/shared-types';
import { pullAndMergeExpenses, syncPendingExpenses as doSync, resetExpenseSyncThrottle } from './expenseSync';
import { clearUnsentCreates } from './unsentCreates';
import { useAccountStore } from './accountStore';
import type { ExpenseState } from './expenseStore.types';
import { createExpenseCreateAction } from './expenseCreateAction';
import { createExpenseCrudActions } from './expenseCrudActions';
import { createExpenseBulkActions } from './expenseBulkActions';
import { createExpenseItemActions } from './expenseItemActions';
import { createExpenseReceiptActions, resetReceiptPartsMemo } from './expenseReceiptActions';
import { createExpenseSelectors } from './expenseSelectors';
import { computeExpenseTotalsByCurrency, deriveExpenseTotals } from './expenseTotals';
import { UNCATEGORIZED_CATEGORY_FILTER } from './categoryFilter';

// Re-exported so existing importers (the filter bar, tests, screens) keep working.
export { UNCATEGORIZED_CATEGORY_FILTER, computeExpenseTotalsByCurrency };

export const useExpenseStore = create<ExpenseState>()(
  subscribeWithSelector((set, get) => ({
    expenses: [],
    isLoading: false,
    error: null,
    lastPullAt: null,
    lastPullAccountId: null,
    filters: {
      dateRange: 'month',
      categoryId: null,
      merchants: [],
      searchQuery: '',
    },
    expenseItems: {},

    totalThisMonth: 0,
    expenseTotalsByCurrency: {},

    loadExpenses: (opts) => pullAndMergeExpenses(set, get, opts),

    setExpenses: (expenses) => set({ expenses }),

    setFilters: (filters) =>
      set((state) => {
        const next = { ...state.filters, ...filters };
        if ('dateRange' in filters && !('statementRange' in filters)) delete next.statementRange;
        if ('dateRange' in filters && !('dayRange' in filters)) delete next.dayRange;
        return { filters: next };
      }),

    ...createExpenseCreateAction(set, get),
    ...createExpenseCrudActions(set, get),
    ...createExpenseBulkActions(set, get),
    ...createExpenseItemActions(set, get),
    ...createExpenseReceiptActions(),
    ...createExpenseSelectors(get),

    syncPendingExpenses: () => doSync(set, get),

    reset: () => {
      // Clear the module-scope sync throttle too, or the next `loadExpenses`
      // decides the (now empty) store is fresh and skips the server. See
      // `resetExpenseSyncThrottle`.
      resetExpenseSyncThrottle();
      resetReceiptPartsMemo();
      clearUnsentCreates();
      // A statement's dates belong to the account it was imported into.
      set((state) => ({ filters: { ...state.filters, statementRange: undefined } }));
      set({ expenses: [], expenseItems: {}, isLoading: false, error: null, lastPullAt: null, lastPullAccountId: null, totalThisMonth: 0, expenseTotalsByCurrency: {} });
    },
  }))
);

const accountCurrency = (): string =>
  useAccountStore.getState().currentAccount?.()?.currencyCode || 'USD';

/**
 * Recomputes the month totals in place. Exported so a screen can call it when
 * the financial month moves (anchor edited, account switched) — that changes
 * the window without changing a single row (ABA-778).
 */
export function recomputeExpenseTotals(expenses: Expense[] = useExpenseStore.getState().expenses) {
  useExpenseStore.setState(deriveExpenseTotals(expenses, accountCurrency()));
}

// Auto-recompute totalThisMonth whenever expenses change
useExpenseStore.subscribe(
  (s) => s.expenses,
  (expenses) => {
    useExpenseStore.setState(deriveExpenseTotals(expenses, accountCurrency()));

    clearTimeout((globalThis as any).__widgetRefreshTimer);
    (globalThis as any).__widgetRefreshTimer = setTimeout(() => {
      const { refreshWidgetData } = require('@/services/widgetData');
      refreshWidgetData();
    }, 1000);
  },
);
