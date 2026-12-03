import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { useBudgetStore } from '@/stores/budgetStore';

/**
 * After a category merge (ABA-915) the server has repointed transactions and
 * summed budget limits. `categoryStore.mergeCategory` already mirrored the
 * move into SQLite; this re-pulls the transaction lists (web has no local
 * copy at all, so it is the only way its in-memory lists change) and the
 * budgets, whose summed allocations exist only on the server. Fire-and-forget:
 * both loaders keep their local data on a failed pull.
 */
export function refreshAfterCategoryMerge(): void {
  void hydrateTransactions({ force: true }).catch((e) => console.warn('Post-merge transaction refresh failed:', e));
  void useBudgetStore
    .getState()
    .loadBudgets()
    .catch((e) => console.warn('Post-merge budget refresh failed:', e));
}
