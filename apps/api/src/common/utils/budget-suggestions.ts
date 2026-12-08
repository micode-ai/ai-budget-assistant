/**
 * Pure maths behind `GET /budgets/suggestions`: a monthly limit per category from what
 * the user actually spent in the last three complete financial months.
 *
 * Median, not mean: one large one-off purchase must not inflate a standing limit. A month
 * with no spend counts as 0. A category with spend in fewer than `MIN_MONTHS_WITH_SPEND`
 * months is rare / one-off and is skipped. API-only (the client receives the finished list).
 */

export const SUGGESTION_MONTHS = 3;
export const MIN_MONTHS_WITH_SPEND = 2;

export interface SuggestionCandidate {
  categoryId: string;
  amount: number;
  monthsWithSpend: number;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Rounds to a number a person would type: step grows with magnitude. */
export function roundFriendly(value: number): number {
  if (!(value > 0)) return 0;
  const step = value < 50 ? 5 : value < 200 ? 10 : value < 1000 ? 50 : value < 5000 ? 100 : 500;
  return Math.round(value / step) * step;
}

/** `monthly` maps categoryId to its totals for each window month (length SUGGESTION_MONTHS). */
export function buildBudgetSuggestions(
  monthly: ReadonlyMap<string, readonly number[]>,
): SuggestionCandidate[] {
  const out: SuggestionCandidate[] = [];
  for (const [categoryId, totals] of monthly) {
    const monthsWithSpend = totals.filter((v) => v > 0).length;
    if (monthsWithSpend < MIN_MONTHS_WITH_SPEND) continue;
    const amount = roundFriendly(median(totals));
    if (amount <= 0) continue;
    out.push({ categoryId, amount, monthsWithSpend });
  }
  return out.sort((a, b) => b.amount - a.amount);
}
