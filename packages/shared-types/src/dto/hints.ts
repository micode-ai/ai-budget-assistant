export interface SimilarCategoryPair {
  /** The smaller category (by live expense row count); the one a merge would fold away. */
  sourceId: string;
  targetId: string;
  reason: 'sharedMerchants' | 'sameName';
  /** Display names, at most 2, most frequent first; [] for sameName. */
  sharedMerchants: string[];
}

export interface ContextHintsResponse {
  accountId: string;
  similarCategories: SimilarCategoryPair[];
  otherAccountsActive: boolean;
}
