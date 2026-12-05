/**
 * Whether the transaction stores hold a given account's rows — shared by the hints that check the
 * store against a server answer that may be up to 600 s old (H11, H3).
 *
 * Pure: no React, no stores.
 */

/**
 * The expense AND income stores hold this account's rows, so a store-side check (H11's
 * `recentCategoryUse`, H3's "another row of this account") can stand for the server answer's
 * up-to-600 s lag. Native: a hydrate cycle finished for this account (the local
 * SQLite read IS the answer). Web: SQLite is a mock, so both stores' last successful pull must be
 * this account's — an empty store on a cold start into settings, or the previous account's rows
 * after a switch, is no evidence. Mirrors `walletReadyFor`.
 */
export function transactionsReadyFor(i: {
  web: boolean;
  accountId: string | null;
  hydratedAccountId: string | null;
  expensePullAccountId: string | null;
  incomePullAccountId: string | null;
}): boolean {
  if (!i.accountId) return false;
  if (i.web) return i.expensePullAccountId === i.accountId && i.incomePullAccountId === i.accountId;
  return i.hydratedAccountId === i.accountId;
}
