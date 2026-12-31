import type { ReceiptItem } from './useReceiptScanner';

/**
 * ABA-1126: the first receipt a user saves ends on a result screen (what was bought, the discounts,
 * the category) instead of the short "expense added" alert. Pure, so the rules are testable.
 */

/** Lines drawn before the "+N more" button, so the actions stay near on a long receipt. */
const VISIBLE_ITEMS = 8;

/** How many lines to draw collapsed: a button that hides only a line or two is not worth it. */
export function collapsedItemCount(total: number): number {
  return total > VISIBLE_ITEMS + 2 ? VISIBLE_ITEMS : total;
}

/**
 * Once per user. The flag is device-local, so a receipt already in the loaded expenses also counts:
 * someone who has scanned before (another device, before this shipped) keeps the ordinary flow.
 */
export function isFirstReceipt(
  alreadyShown: boolean,
  expenses: readonly { source?: string | null }[]
): boolean {
  return !alreadyShown && !expenses.some((e) => e.source === 'ocr');
}

export interface FirstReceiptCategory {
  /** Empty = uncategorized; the screen supplies the word. */
  name: string;
  amount: number;
}

export interface FirstReceiptResult {
  merchant: string;
  date: Date;
  amount: number;
  currencyCode: string;
  discountAmount: number | null;
  items: ReceiptItem[];
  /** The scan read no product lines at all — not the same as the user deleting them. */
  noItemsRead: boolean;
  /** Largest first. */
  categories: FirstReceiptCategory[];
}

export function buildFirstReceiptResult(args: {
  merchant: string;
  date: Date;
  amount: number;
  currencyCode: string;
  discountAmount: number | null | undefined;
  items: ReceiptItem[];
  scannedItemCount: number;
  /** The saved split; one group or none means the expense has a single category. */
  splits: readonly { categoryId: string | null; categoryName: string; amount: number }[];
  categoryId: string | null | undefined;
  /** Display name of a saved category, or undefined when it is not known here. */
  nameOf: (categoryId: string) => string | undefined;
}): FirstReceiptResult {
  const categories =
    args.splits.length > 1
      ? args.splits
          .map((s) => ({
            name: (s.categoryId && args.nameOf(s.categoryId)) || s.categoryName,
            amount: s.amount,
          }))
          .sort((a, b) => b.amount - a.amount)
      : [{ name: (args.categoryId && args.nameOf(args.categoryId)) || '', amount: args.amount }];
  return {
    merchant: args.merchant.trim(),
    date: args.date,
    amount: args.amount,
    currencyCode: args.currencyCode,
    discountAmount: args.discountAmount ?? null,
    items: args.items,
    noItemsRead: args.scannedItemCount === 0 && args.items.length === 0,
    categories,
  };
}
