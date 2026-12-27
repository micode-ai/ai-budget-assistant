/**
 * What a category rule (children, vehicles, pets) may claim: a live expense that
 * is money spent — not planned, not a split receivable. Attribution filters by
 * it and release checks it, so a row that stops qualifying loses its rule link.
 */
export const RULE_ELIGIBLE_EXPENSE = { isDeleted: false, isPlanned: false, isSplitReceivable: false };

/** The columns a release pass reads from the linked expense. */
export const RULE_EXPENSE_SELECT = { categoryId: true, isDeleted: true, isPlanned: true, isSplitReceivable: true } as const;

export interface RuleExpenseState {
  categoryId: string | null;
  isDeleted: boolean;
  isPlanned: boolean;
  isSplitReceivable: boolean;
}

/** The expense's category while it still qualifies, otherwise null. */
export function ruleCategoryOf(expense: RuleExpenseState): string | null {
  return expense.isDeleted || expense.isPlanned || expense.isSplitReceivable ? null : expense.categoryId;
}
