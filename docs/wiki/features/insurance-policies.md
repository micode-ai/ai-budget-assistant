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

**Linked to a vehicle** (ABA-1017). A car policy may carry `vehicleId`; a vehicle may have several policies.
The policy's date wins and is **computed, never copied**: `Vehicle.nextInsuranceDate` stays as entered and takes
over again on unlink. Rules: `apps/api/src/modules/vehicles/linked-policy.util.ts` (API), `linkedInsurance` /
`policiesToSuggest` in `apps/mobile/src/features/vehicles/vehicleRenewals.ts` (app). UI: `PolicyVehicleField` on the
policy form, `VehicleInsuranceCard` on the vehicle screen (phone and desktop).
Contract: `docs/contracts/link-car-insurance-policy-to-vehicle.md`.

## Invariants
- `VehicleRenewalCron` is silent about insurance only when an active linked policy HAS a renewal date; a linked
  policy without one must not swallow the vehicle's reminder.
- `vehicleId` is only set on a car policy and a live vehicle of the same account; deleting or moving the vehicle
  unlinks.
- Code that means "a service you might cancel" skips rows with `policyType` (overlap card, cancelled-savings
  tally): a replaced policy is not a saving.
- The income share is null when any income could not be converted, because a partial income overstates it.
  Loans (`isDebt`, `isDebtRepayment`) and split receivables are not income.

## Known gaps
- No claim log and no document on the policy itself (attach it to the booked premium expense).
- Policy number is stored in plaintext, also for encrypted accounts, like other subscription fields.
- A premium already imported from a bank statement is booked a second time by the renewal cron, as for any
  subscription.
- A car policy linked (or added) within the last 7 days before its renewal gets no renewal push: both of the
  policy's reminder days have passed and the vehicle's own is silenced.
- A linked yearly policy still sends the 3-day *payment* reminder of any subscription.
- The expense screen's Car section does not say a linked premium already counts; marking it by hand still counts it once.

## History
ABA-1017 linked car policies to vehicles (idea `link-car-insurance-policy-to-vehicle`).
[ABA-1005](https://github.com/micode-ai/ai-budget-assistant/issues/1048) built it (idea `insurance-policy-tracker`).
