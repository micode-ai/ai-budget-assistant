/**
 * Read-only views over the store: the filtered list, merchants, categories, trend.
 */
import { getStartOfMonth, getEndOfMonth, getStartOfWeek, getEndOfWeek } from '@budget/shared-utils';
import { localDayKey } from '@/features/analytics/localDayKey';
import { isWithinStatement } from '@/features/import/statementCheck';
import { matchesPaymentFilter } from '@/features/expenses/paymentFilter';
import { compareTransactionsNewestFirst } from '@/features/expenses/transactionOrder';
import { getDistinctMerchants as computeDistinctMerchants, getMerchantCounts as computeMerchantCounts } from '@/utils/merchant';
import { categoryLabel } from '@/utils/entityLabel';
import { UNCATEGORIZED_CATEGORY_FILTER, countsAsUncategorized } from './categoryFilter';
import { useCategoryStore } from './categoryStore';
import type { ExpenseState, ExpenseGet } from './expenseStore.types';

type Actions = Pick<
  ExpenseState,
  | 'getFilteredExpenses'
  | 'getDistinctMerchants'
  | 'getMerchantCounts'
  | 'getExpensesByCategory'
  | 'getTrendVsLastPeriod'
>;

export function createExpenseSelectors(get: ExpenseGet): Actions {
  return {
    getFilteredExpenses: (opts) => {
      const { expenses, filters } = get();
      let filtered = expenses.filter((e) => !e.isDeleted);

      const now = new Date();
      const range = filters.statementRange;
      if (range) {
        filtered = filtered.filter((e) =>
          isWithinStatement(
            { day: localDayKey(e.date), paymentMethod: e.paymentMethod, isPlanned: e.isPlanned },
            range,
          ),
        );
      } else if (filters.dayRange) {
        const { from, to } = filters.dayRange;
        filtered = filtered.filter((e) => {
          const day = localDayKey(e.date);
          return day >= from && day <= to;
        });
      } else if (filters.dateRange === 'custom' && filters.customMonth != null && filters.customYear != null) {
        const startDate = new Date(filters.customYear, filters.customMonth, 1);
        const endDate = new Date(filters.customYear, filters.customMonth + 1, 0, 23, 59, 59, 999);
        filtered = filtered.filter((e) => {
          const d = new Date(e.date);
          return d >= startDate && d <= endDate;
        });
      } else if (filters.dateRange !== 'all') {
        let startDate: Date;
        let endDate: Date;
        switch (filters.dateRange) {
          case 'week':
            startDate = getStartOfWeek(now);
            endDate = getEndOfWeek(now);
            break;
          case 'month':
            startDate = getStartOfMonth(now);
            endDate = getEndOfMonth(now);
            break;
          case 'year':
            startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
            endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
            break;
          default:
            startDate = new Date(0);
            endDate = now;
        }
        filtered = filtered.filter((e) => {
          const d = new Date(e.date);
          return d >= startDate && d <= endDate;
        });
      }

      if (filters.categoryId === UNCATEGORIZED_CATEGORY_FILTER) {
        // "Без категории" — every row the UI already labels that way, which
        // includes one carrying a category id this device cannot resolve, not
        // only one with no category at all. See `countsAsUncategorized`.
        const catState = useCategoryStore.getState();
        const resolution = {
          isInitialized: catState.isInitialized,
          hasCategories: catState.categories.length > 0,
          resolve: (id: string) => catState.getCategoryById(id),
        };
        filtered = filtered.filter((e) => countsAsUncategorized(e.categoryId, resolution));
      } else if (filters.categoryId) {
        filtered = filtered.filter((e) => e.categoryId === filters.categoryId);
      }

      if (filters.merchants.length > 0) {
        filtered = filtered.filter((e) => e.merchant != null && filters.merchants.includes(e.merchant));
      }

      if (filters.uncheckedOnly && !opts?.ignoreUnchecked) {
        filtered = filtered.filter((e) => !e.isCleared);
      }

      if (filters.recurringOnly) {
        filtered = filtered.filter((e) => !!e.isRecurring);
      }

      if (filters.payment && !opts?.ignorePayment) {
        const payment = filters.payment;
        filtered = filtered.filter((e) => matchesPaymentFilter(e, payment));
      }

      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (e) =>
            e.description?.toLowerCase().includes(query) ||
            e.notes?.toLowerCase().includes(query) ||
            e.merchant?.toLowerCase().includes(query)
        );
      }

      return filtered.sort(compareTransactionsNewestFirst);
    },

    getDistinctMerchants: () => computeDistinctMerchants(get().expenses),

    getMerchantCounts: () => computeMerchantCounts(get().expenses),

    getExpensesByCategory: () => {
      const filtered = get().getFilteredExpenses();
      const total = filtered.reduce((sum, e) => sum + e.amount, 0);
      if (total === 0) return [];

      const categoryMap = new Map<string | null, { amount: number; count: number }>();
      filtered.forEach((expense) => {
        const key = expense.categoryId || null;
        const current = categoryMap.get(key) || { amount: 0, count: 0 };
        categoryMap.set(key, { amount: current.amount + expense.amount, count: current.count + 1 });
      });

      const catStore = useCategoryStore.getState();
      return Array.from(categoryMap.entries())
        .map(([categoryId, data]) => ({
          categoryId,
          name: categoryLabel(categoryId ? catStore.getCategoryById(categoryId) : undefined),
          amount: data.amount,
          percentage: (data.amount / total) * 100,
          count: data.count,
        }))
        .sort((a, b) => b.amount - a.amount);
    },

    getTrendVsLastPeriod: () => {
      const { expenses, filters } = get();
      const now = new Date();

      let currentStart: Date;
      let currentEnd: Date;
      let previousStart: Date;
      let previousEnd: Date;

      switch (filters.dateRange) {
        case 'week':
          currentStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          currentEnd = now;
          previousStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
          previousEnd = currentStart;
          break;
        case 'year':
          currentStart = new Date(now.getFullYear(), 0, 1);
          currentEnd = now;
          previousStart = new Date(now.getFullYear() - 1, 0, 1);
          previousEnd = new Date(now.getFullYear() - 1, 11, 31);
          break;
        case 'month':
        default: {
          currentStart = getStartOfMonth(now);
          currentEnd = getEndOfMonth(now);
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          previousStart = getStartOfMonth(lastMonth);
          previousEnd = getEndOfMonth(lastMonth);
          break;
        }
      }

      const currentTotal = expenses
        .filter((e) => !e.isDeleted)
        .filter((e) => { const d = new Date(e.date); return d >= currentStart && d <= currentEnd; })
        .reduce((sum, e) => sum + e.amount, 0);

      const previousTotal = expenses
        .filter((e) => !e.isDeleted)
        .filter((e) => { const d = new Date(e.date); return d >= previousStart && d <= previousEnd; })
        .reduce((sum, e) => sum + e.amount, 0);

      if (previousTotal === 0) return 0;
      return ((currentTotal - previousTotal) / previousTotal) * 100;
    },
  };
}
