import type { PolicyType, UserSubscription } from '@budget/shared-types';

export const POLICY_TYPES: PolicyType[] = ['home', 'health', 'life', 'travel', 'pet', 'car', 'other'];

/** A real calendar day written as YYYY-MM-DD. */
export function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Policies only: active before lapsed, then the soonest renewal; unknown dates last. */
export function sortPolicies(subs: UserSubscription[]): UserSubscription[] {
  return subs
    .filter((s) => !!s.policyType)
    .sort(
      (a, b) =>
        Number(b.isActive) - Number(a.isActive) ||
        (a.renewalDate ?? '9999').localeCompare(b.renewalDate ?? '9999'),
    );
}

export const yearlyPremium = (s: UserSubscription): number => {
  const perYear = { monthly: 12, yearly: 1, quarterly: 4, weekly: 52 }[s.billingCycle] ?? 12;
  return Math.round(s.amount * perYear * 100) / 100;
};
