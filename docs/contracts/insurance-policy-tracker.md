# Contract — insurance policy tracker

## Data (`user_subscriptions`, all nullable)
| Field | Column | Meaning |
|---|---|---|
| `policyType` | `policy_type` | `home\|health\|life\|travel\|pet\|car\|other`; non-null = this row is a policy |
| `policyNumber` | `policy_number` | optional, max 100 |
| `policyRenewalDate` | `policy_renewal_date` (date) | contract renewal, when it differs from the next payment |

`amount` + `billingCycle` = the premium; `name` = insurer or policy name.

## API
- `POST /user-subscriptions`, `PATCH /user-subscriptions/:id` accept the three fields; `null` clears one, omitted leaves it.
- Responses add them plus `renewalDate: string|null`: `policyRenewalDate` rolled forward in whole years to today or later;
  without it, `nextRenewalDate` for a yearly policy; else null. Null for non-policies.
- `GET /user-subscriptions/insurance-summary` (JWT + account context) →
  `{ currencyCode, yearlyTotal, policyCount, excludedCount, incomeLast12Months, incomeShare, fxApproximate }`.
  Amounts are in the caller's display currency. A policy or income with no known rate is excluded and sets
  `fxApproximate`. `incomeShare` (percent) is null when there is no income or any income was excluded.
  Inactive policies never count.

## Reminders
Cron 09:15 UTC: push to every account member 30 and 7 days before `renewalDate`, type `subscription_renewal`,
gated by `notifySubscriptionRenewals`, data `{ subscriptionId }`.

## Mobile
`/insurance` lists policies (total, share, renewal per row). Add/edit reuse `/subscriptions/new?policy=1` and
`/subscriptions/[id]`.
