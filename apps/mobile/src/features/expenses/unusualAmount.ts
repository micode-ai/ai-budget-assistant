/**
 * "Did you mean 12.50?" — entry-time typo check. Pure; the caller passes the
 * expenses it already holds on the device. See docs/contracts/unusual-amount-confirm-at-entry.md.
 */
export const UNUSUAL_RATIO = 10;
export const MIN_HISTORY = 5;
export const MIN_AMOUNT_FLOOR = 50;

export interface UnusualAmountSample {
  amount: number;
  categoryId?: string | null;
  currencyCode: string;
  isDeleted?: boolean;
  isDebt?: boolean;
  isDebtRepayment?: boolean;
  isPlanned?: boolean;
}

export interface UnusualAmountResult {
  /** Amount to offer instead, rounded to 2 places. */
  suggestion: number;
  median: number;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Candidate corrections: drop one zero / shift the decimal by 2 (1250 → 12.50) or 1. */
function suggest(amount: number, med: number): number {
  const candidates = [amount / 100, amount / 10]
    .map(round2)
    .filter((c) => c > 0 && c * UNUSUAL_RATIO < amount * 1.0001);
  // Prefer the candidate closest to the usual amount (log distance).
  let best = candidates[0] ?? round2(med);
  let bestD = Infinity;
  for (const c of candidates) {
    const d = Math.abs(Math.log(c / med));
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** Returns null when the amount looks normal or there is not enough evidence. */
export function detectUnusualAmount(input: {
  amount: number;
  categoryId?: string | null;
  currencyCode: string;
  isDebt?: boolean;
  isSplit?: boolean;
  history: UnusualAmountSample[];
}): UnusualAmountResult | null {
  const { amount, categoryId, currencyCode, history } = input;
  if (!categoryId || input.isDebt || input.isSplit) return null;
  if (!(amount >= MIN_AMOUNT_FLOOR)) return null;
  const same = history
    .filter(
      (h) =>
        h.categoryId === categoryId &&
        h.currencyCode === currencyCode &&
        !h.isDeleted &&
        !h.isDebt &&
        !h.isDebtRepayment &&
        !h.isPlanned &&
        h.amount > 0,
    )
    .map((h) => h.amount);
  if (same.length < MIN_HISTORY) return null;
  const med = median(same);
  if (amount < med * UNUSUAL_RATIO) return null;
  return { suggestion: suggest(amount, med), median: round2(med) };
}
