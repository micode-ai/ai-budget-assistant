/** Car policies as a vehicle shows them. Pure: no I/O. */
import { policyRenewalDate, type PolicyDates } from '../user-subscriptions/policy-renewal.util';

export interface PolicyRow extends PolicyDates {
  id: string;
  name: string;
  amount: unknown;
  currencyCode: string;
  isActive: boolean;
}

/** Active before lapsed, then the soonest renewal; unknown dates last. */
export function linkedPolicies(rows: PolicyRow[], today: Date) {
  return rows
    .map((p) => ({
      id: p.id,
      name: p.name,
      amount: Number(p.amount),
      currencyCode: p.currencyCode,
      billingCycle: p.billingCycle,
      isActive: p.isActive,
      renewalDate: policyRenewalDate(p, today)?.toISOString().slice(0, 10) ?? null,
    }))
    .sort(
      (a, b) => Number(b.isActive) - Number(a.isActive) || (a.renewalDate ?? '9999').localeCompare(b.renewalDate ?? '9999'),
    );
}
