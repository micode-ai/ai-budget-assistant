import type { Expense } from '@budget/shared-types';

/**
 * The fields a "Repeat" carries over from a past expense. Receipt images, line items, splits,
 * debt/refund links, recurring series, location, discount/deposit and the worth-it rating are
 * deliberately NOT copied: they describe one specific purchase, not the habit.
 * See docs/contracts/repeat-expense.md.
 */
export function buildRepeatExpenseData(source: Expense, tagIds: string[] = [], now: Date = new Date()) {
  return {
    userId: source.userId,
    amount: source.amount,
    currencyCode: source.currencyCode,
    description: source.description,
    merchant: source.merchant,
    categoryId: source.categoryId,
    projectId: source.projectId,
    tagIds: [...new Set(tagIds.length ? tagIds : (source.tagIds ?? []))],
    date: now,
    isRecurring: false,
    source: 'manual' as const,
  };
}

/** A repeat needs a real, live, spend row: not a planned or deleted one, not a debt/split mirror. */
export function canRepeatExpense(e: Pick<Expense, 'isDeleted' | 'isPlanned' | 'isSplitReceivable' | 'isDebt'>): boolean {
  return !e.isDeleted && !e.isPlanned && !e.isSplitReceivable && !e.isDebt;
}
