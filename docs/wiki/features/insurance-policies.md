# Insurance policies

*Hub: [api](../api.md) · related: [subscription-manager](subscription-manager.md), [vehicle-fuel-log](vehicle-fuel-log.md)*

## What this is
One view of what insurance costs per year and when each policy renews. A policy is not its own entity:
it is a tracked subscription with a non-null `policyType`.

## Entry points
- `apps/api/src/modules/user-subscriptions/` — `policy-renewal.util.ts`, `policy-renewal.cron.ts`,
  `insuranceSummary` in the service (`GET /user-subscriptions/insurance-summary`)
- `apps/api/src/modules/notifications/policy-renewal-i18n.ts` — push copy
- `apps/mobile/app/insurance/index.tsx`, `src/components/subscriptions/{PolicyFields,InsuranceLink}.tsx`,
  `src/features/subscriptions/insurancePolicies.ts`
- Contract: `docs/contracts/insurance-policy-tracker.md`

## Key concepts
**Why on top of subscriptions.** Premiums are a recurring cost with a date, so the booked expense (linked by
`userSubscriptionId`), calendar, forecast and monthly total work with no new code or sync.

**Payment date and renewal date differ.** `nextRenewalDate` is the next *payment*. `policyRenewalDate` is the
contract renewal, rolled forward by whole years at read time (never written back). Without it, only a yearly
policy has a renewal, namely its payment date.

**Reminders** go 30 and 7 days before renewal, on top of the 3-day payment reminder.

## Invariants
- Code that means "a service you might cancel" skips rows with `policyType` (overlap card, cancelled-savings
  tally): a replaced policy is not a saving.
- The income share is null when any income could not be converted, because a partial income overstates it.
  Loans (`isDebt`, `isDebtRepayment`) and split receivables are not income.

## Known gaps
- No claim log and no document on the policy itself (attach it to the booked premium expense).
- Policy number is stored in plaintext, also for encrypted accounts, like other subscription fields.
- A premium already imported from a bank statement is booked a second time by the renewal cron, as for any
  subscription.
- A car policy and a vehicle's insurance date are not linked, so both can remind.

## History
[ABA-1005](https://github.com/micode-ai/ai-budget-assistant/issues/1048) built it (idea `insurance-policy-tracker`).
