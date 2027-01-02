/**
 * May a screen say "nothing here" or print a zero? (ABA-1132)
 *
 * An empty store means three different things: not asked yet, asked and failed, or truly empty. Only
 * the last one is a fact about the user's money. Pure: no React, no stores.
 */
export type LoadStatus = 'ready' | 'loading' | 'failed';

/** Expenses and incomes of the current account. */
export function transactionsStatus(s: {
  isWeb: boolean;
  /** Both server pulls have answered for the current account. */
  pulled: boolean;
  /** A load cycle has finished for the current account, whatever the server said. */
  hydrated: boolean;
  hydrating: boolean;
  /** The load this screen asked for has ended, with or without an answer. */
  attempted: boolean;
}): LoadStatus {
  // Native reads SQLite, which is the answer even offline.
  if (!s.isWeb) return s.hydrated || (s.attempted && !s.hydrating) ? 'ready' : 'loading';
  if (s.pulled) return 'ready';
  return s.attempted && !s.hydrating ? 'failed' : 'loading';
}

/** A list store that records which account its last answer and its last error belong to. */
export function accountListStatus(s: {
  currentAccountId: string | null;
  loadedAccountId: string | null;
  errorAccountId: string | null;
}): LoadStatus {
  if (!s.currentAccountId) return 'loading';
  if (s.errorAccountId === s.currentAccountId) return 'failed';
  return s.loadedAccountId === s.currentAccountId ? 'ready' : 'loading';
}
