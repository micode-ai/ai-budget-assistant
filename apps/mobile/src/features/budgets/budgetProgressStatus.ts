export type BudgetProgressStatus = 'ready' | 'loading' | 'failed';

/**
 * May a budget's spent figure be shown? It is derived from the expense list and the category tree.
 * Native reads both from SQLite. Web has neither until the first pull lands, and "0 spent" there
 * is not a fact (ABA-1072).
 */
export function budgetProgressStatus(s: {
  isWeb: boolean;
  /** The current account's expenses have been pulled. */
  expensesPulled: boolean;
  categoriesReady: boolean;
  hydrating: boolean;
  /** A pull this screen asked for has finished, with or without an answer. */
  attempted: boolean;
}): BudgetProgressStatus {
  if (!s.isWeb) return 'ready';
  // Categories land right after the expenses. Without them the spend is unattributed, so wait for
  // the cycle to end; if they failed, the screen's own retry points take over.
  if (s.expensesPulled) return s.categoriesReady || !s.hydrating ? 'ready' : 'loading';
  return s.attempted && !s.hydrating ? 'failed' : 'loading';
}
