import type { UserSubscription } from '@budget/shared-types';

export interface CancelledSavings {
  currencyCode: string;
  /** Σ monthlyEquivalent of the cancelled rows in `currencyCode`. */
  monthly: number;
  /** Estimated: full months since `cancelledAt` × monthlyEquivalent. Undated rows add 0. */
  cumulative: number;
  count: number;
  /** Cancelled rows in other currencies — never summed with the rest. */
  excluded: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Whole months between two YYYY-MM-DD dates (day-of-month aware), never negative. */
export function fullMonthsBetween(fromIso: string, now: Date): number {
  const from = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(from.getTime())) return 0;
  let months = (now.getUTCFullYear() - from.getUTCFullYear()) * 12 + (now.getUTCMonth() - from.getUTCMonth());
  if (now.getUTCDate() < from.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

/**
 * What cancelling saves. One currency only (preferred, else the largest group); null when
 * nothing is cancelled. Kept out of every spend and analytics total.
 */
export function computeCancelledSavings(
  subs: UserSubscription[],
  preferredCurrency: string,
  now: Date = new Date(),
): CancelledSavings | null {
  // A replaced insurance policy is not a saving: the cover moved to another row.
  const cancelled = subs.filter((s) => !s.isActive && !s.policyType && s.monthlyEquivalent > 0);
  if (cancelled.length === 0) return null;

  const groups = new Map<string, UserSubscription[]>();
  for (const s of cancelled) {
    const list = groups.get(s.currencyCode) ?? [];
    list.push(s);
    groups.set(s.currencyCode, list);
  }
  let currencyCode = preferredCurrency;
  if (!groups.has(currencyCode)) {
    currencyCode = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)[0][0];
  }
  const chosen = groups.get(currencyCode)!;

  const monthly = chosen.reduce((sum, s) => sum + s.monthlyEquivalent, 0);
  const cumulative = chosen.reduce(
    (sum, s) => sum + (s.cancelledAt ? fullMonthsBetween(s.cancelledAt, now) * s.monthlyEquivalent : 0),
    0,
  );
  return {
    currencyCode,
    monthly: round2(monthly),
    cumulative: round2(cumulative),
    count: chosen.length,
    excluded: cancelled.length - chosen.length,
  };
}
