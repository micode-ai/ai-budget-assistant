/**
 * The expense detail screen draws one hint at a time. Its hints in priority order — H7 (move the
 * rest of the merchant) > H15 (this merchant belongs to another account) > H8 (mirror pair → transfer) > H13 (split a shared receipt by item) > H9
 * (track a monthly charge as a subscription). A hint
 * is decided right after the user's own save (H7) before one that waits on the server answer.
 */
export type ExpenseDetailHintId =
  | 'moveTheRest'
  | 'likelyOtherAccount'
  | 'mirrorTransfer'
  | 'splitReceipt'
  | 'trackSubscription';

/** The first candidate present — callers pass them in `EXPENSE_DETAIL_HINT_ORDER`. */
export function pickExpenseDetailHint<V>(candidates: readonly (V | null | undefined)[]): V | null {
  for (const c of candidates) if (c) return c;
  return null;
}

export const EXPENSE_DETAIL_HINT_ORDER: readonly ExpenseDetailHintId[] = [
  'moveTheRest',
  'likelyOtherAccount',
  'mirrorTransfer',
  'splitReceipt',
  'trackSubscription',
];
