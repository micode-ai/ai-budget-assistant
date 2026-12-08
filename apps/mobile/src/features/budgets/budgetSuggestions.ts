import type { BudgetSuggestion } from '@budget/shared-types';

export interface SuggestionRow {
  categoryId: string;
  categoryName: string;
  checked: boolean;
  /** Text in the amount field; parsed only when the user confirms. */
  text: string;
}

/**
 * Rows the sheet shows: a category with an active monthly budget is left out (never overwritten),
 * and one the device does not know is left out too (a budget on it could not be attributed).
 */
export function buildSuggestionRows(
  suggestions: readonly BudgetSuggestion[],
  knowsCategory: (id: string) => boolean,
): SuggestionRow[] {
  return suggestions
    .filter((s) => !s.alreadyBudgeted && knowsCategory(s.categoryId))
    .map((s) => ({ categoryId: s.categoryId, categoryName: s.categoryName, checked: true, text: String(s.amount) }));
}

/** Rows to create: ticked and with a positive amount. `parse` returns NaN for bad text. */
export function selectBudgetsToCreate(
  rows: readonly SuggestionRow[],
  parse: (text: string) => number,
): Array<{ categoryId: string; categoryName: string; amount: number }> {
  const out: Array<{ categoryId: string; categoryName: string; amount: number }> = [];
  for (const r of rows) {
    if (!r.checked) continue;
    const amount = parse(r.text);
    if (Number.isFinite(amount) && amount > 0) out.push({ categoryId: r.categoryId, categoryName: r.categoryName, amount });
  }
  return out;
}
