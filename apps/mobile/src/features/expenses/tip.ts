/**
 * Tip / service charge on an expense (ABA-957).
 *
 * The tip is an "of which" figure: `Expense.amount` is the TOTAL paid (bill + tip)
 * and `Expense.tipAmount` is the part of it that was left on top. Same shape as
 * `depositAmount`, so every existing total keeps meaning "what left my wallet".
 */

/** Percent chips offered on the expense form. */
export const TIP_PERCENT_CHIPS = [5, 10, 15, 20] as const;

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** The tip a percentage of the bill works out to, or 0 for an unusable bill. */
export function tipFromPercent(bill: number, percent: number): number {
  if (!Number.isFinite(bill) || bill <= 0 || !Number.isFinite(percent) || percent <= 0) return 0;
  return round2((bill * percent) / 100);
}

/** Which chip, if any, the current tip equals (so it can be shown selected). */
export function activeTipPercent(bill: number, tip: number): number | null {
  if (!(tip > 0)) return null;
  return TIP_PERCENT_CHIPS.find((p) => tipFromPercent(bill, p) === round2(tip)) ?? null;
}

/**
 * The total to store and the tip to record. A missing, zero, negative or
 * non-finite tip records nothing (`tipAmount: undefined`), never `0`.
 */
export function applyTip(
  bill: number,
  tip: number,
): { amount: number; tipAmount: number | undefined } {
  if (!Number.isFinite(tip) || tip <= 0) return { amount: bill, tipAmount: undefined };
  const t = round2(tip);
  return { amount: round2(bill + t), tipAmount: t };
}
