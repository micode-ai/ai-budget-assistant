export interface SimilarCategoryPair {
  /** The smaller category (by live expense row count); the one a merge would fold away. */
  sourceId: string;
  targetId: string;
  reason: 'sharedMerchants' | 'sameName';
  /** Display names, at most 2, most frequent first; [] for sameName. */
  sharedMerchants: string[];
}

/** One side of a suspected own-account transfer (H8). */
export interface MirrorPairRow {
  /** Server PK. */
  id: string;
  clientId: string | null;
  accountId: string;
  accountName: string;
  /** YYYY-MM-DD (UTC day of the row's date). */
  date: string;
  description: string | null;
}

/** An expense in one account and an income in another of the same amount, days apart (H8). */
export interface MirrorPair {
  expense: MirrorPairRow;
  income: MirrorPairRow;
  amount: number;
  currencyCode: string;
}

/** A merchant charged monthly that is not tracked as a subscription (H9). */
export interface RecurringCandidate {
  /** Display spelling of the latest charge. */
  merchant: string;
  /** merchant.trim().toLowerCase() */
  merchantKey: string;
  /** Latest charge. */
  amount: number;
  currencyCode: string;
  /** The three charges, oldest first. */
  expenseIds: string[];
}

/** A user-created category with no use in six months (H11). */
export interface UnusedCategory {
  categoryId: string;
  type: 'expense' | 'income';
  /** YYYY-MM-DD, or null = never used. */
  lastUsedAt: string | null;
}

/**
 * A merchant the user books almost only on ANOTHER account they can write to (H15): an expense of
 * it saved on the current account was probably recorded on the wrong one.
 */
export interface OtherAccountMerchant {
  /** merchant.trim().toLowerCase() */
  merchantKey: string;
  /** Display spelling of the latest row on the other account. */
  merchant: string;
  accountId: string;
  accountName: string;
}

export interface ContextHintsResponse {
  accountId: string;
  similarCategories: SimilarCategoryPair[];
  otherAccountsActive: boolean;
  /** Account part. */
  recurringCandidates: RecurringCandidate[];
  /** Account part. */
  unusedCategories: UnusedCategory[];
  /** User2 part; only pairs with one row in the current account. */
  mirrorPairs: MirrorPair[];
  /** User2 part; all history. */
  currentAccountHasTransactions: boolean;
  /** User2 part; all history, counted accounts. */
  otherAccountsHaveTransactions: boolean;
  /** User2 part (H15); [] when the current account is encrypted or read-only. */
  otherAccountMerchants: OtherAccountMerchant[];
}
