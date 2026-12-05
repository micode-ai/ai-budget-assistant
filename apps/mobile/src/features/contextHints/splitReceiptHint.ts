/**
 * H13 — "a receipt bought for several people → split it by item". A receipt expense with four or
 * more live line items in a shared or trip account, not split yet. Device-decided; suggest-only —
 * the action opens the existing `/expense/split` screen and the user splits.
 *
 * Pure: the split read takes its fetcher as an argument, so the 404 rule is unit-tested.
 * `receiptSplitStore` is never used — its single slot belongs to the split screen.
 */
import type { AccountType, Expense } from '@budget/shared-types';
import { isMirrorOwnedRow } from '../groups/groupBudgetMirror';
import type { HintCandidate } from './hintTypes';

export type ReceiptSplitState = 'none' | 'exists' | 'unknown';

const MIN_ITEMS = 4;

/**
 * The server's message for "this expense has no split yet". A 404 with any other message (the
 * expense itself is unknown to the server — a fresh scan whose create has not landed) is NOT "no
 * split", so it reads as `unknown` and shows nothing.
 */
export const NO_SPLIT_MESSAGE = 'No split exists for this expense';

export interface SplitReceiptInput {
  expense: Expense;
  accountType: AccountType | undefined;
  /** Live (not deleted) line items loaded for this expense; `null` = not loaded. */
  liveItemCount: number | null;
  /** `getAccountEncryptionTier` for the current account; `null` = not known yet. */
  encryptionTier: number | null;
  /**
   * The host knows a receipt image is attached (the detail's `ReceiptSection` loaded one). The
   * server never writes `Expense.receiptUrl` (a legacy column), so an attached photo on a non-OCR
   * expense is only known this way.
   */
  hasReceiptImage?: boolean;
}

/** Everything but the split state — the split read is issued only once this holds. */
export function receiptSplitEligible(i: SplitReceiptInput): boolean {
  const e = i.expense;
  const isReceipt = e.source === 'ocr' || !!e.receiptUrl || i.hasReceiptImage === true;
  if (!isReceipt) return false;
  if (e.isSplitReceivable) return false;
  if (isMirrorOwnedRow(e)) return false;
  if (i.accountType !== 'shared' && i.accountType !== 'trip') return false;
  if (i.liveItemCount === null || i.liveItemCount < MIN_ITEMS) return false;
  // The split screen refuses an encrypted account; unknown tier shows nothing.
  if (i.encryptionTier !== 0) return false;
  return true;
}

export function splitReceiptHint(i: SplitReceiptInput & { splitState: ReceiptSplitState }): HintCandidate | null {
  if (i.splitState !== 'none' || !receiptSplitEligible(i)) return null;
  return { id: 'splitReceipt', slot: 'expenseDetail', subject: i.expense.id, write: true };
}

/**
 * `api.getSplit(expenseId)` → the split state: 200 = `exists`, the no-split 404 = `none`, anything
 * else (another 404, offline, a 5xx, the demo account) = `unknown`. Never throws.
 */
export async function splitStateFromGetSplit(getSplit: () => Promise<unknown>): Promise<ReceiptSplitState> {
  try {
    await getSplit();
    return 'exists';
  } catch (e) {
    const err = e as { status?: number; message?: string } | null;
    if (err?.status === 404 && err.message === NO_SPLIT_MESSAGE) return 'none';
    return 'unknown';
  }
}
