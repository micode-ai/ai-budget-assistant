import type { UserSubscription } from '@budget/shared-types';

export interface AnnualComparison {
  yearlyCostMonthly: number;
  annualPrice: number;
  saving: number;
  savingPercent: number;
  breakEvenMonths: number | null;
  worthSwitching: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Monthly plan vs the annual price. null for non-finite or non-positive input. */
export function compareAnnual(monthlyAmount: number, annualPrice: number): AnnualComparison | null {
  if (!Number.isFinite(monthlyAmount) || !Number.isFinite(annualPrice)) return null;
  if (monthlyAmount <= 0 || annualPrice <= 0) return null;
  const yearlyCostMonthly = round2(monthlyAmount * 12);
  const saving = round2(yearlyCostMonthly - annualPrice);
  const worthSwitching = saving > 0;
  return {
    yearlyCostMonthly,
    annualPrice,
    saving,
    savingPercent: Math.round((saving / yearlyCostMonthly) * 100),
    breakEvenMonths: worthSwitching ? Math.ceil(annualPrice / monthlyAmount) : null,
    worthSwitching,
  };
}

/**
 * Summary-line figure: the total yearly saving over active monthly subscriptions whose entered
 * annual price saves at least `minPercent`. One currency only — mixed currencies give null.
 */
export function totalAnnualSaving(
  subs: UserSubscription[],
  prices: Record<string, number>,
  minPercent = 10,
): { total: number; currencyCode: string; count: number } | null {
  let total = 0;
  let count = 0;
  let currencyCode: string | null = null;
  for (const s of subs) {
    if (!s.isActive || s.billingCycle !== 'monthly') continue;
    const price = prices[s.id];
    if (price == null) continue;
    const c = compareAnnual(s.amount, price);
    if (!c || !c.worthSwitching || c.savingPercent < minPercent) continue;
    if (currencyCode && currencyCode !== s.currencyCode) return null;
    currencyCode = s.currencyCode;
    total += c.saving;
    count += 1;
  }
  return currencyCode ? { total: round2(total), currencyCode, count } : null;
}
