# Insurance policies

*Hub: [api](../api.md) · related: [subscription-manager](subscription-manager.md), [vehicle-fuel-log](vehicle-fuel-log.md)*

## What this is
One view of what insurance costs per year and when each policy renews. A policy is not its own entity:
it is a tracked subscription with a non-null `policyType`. The policy also keeps its own files and a log of
claims made on it.

## Entry points
- `apps/api/src/modules/user-subscriptions/` — `policy-renewal.util.ts`, `policy-renewal.cron.ts`,
  `insuranceSummary` in the service (`GET /user-subscriptions/insurance-summary`)
- `apps/api/src/modules/notifications/policy-renewal-i18n.ts` — push copy
- `apps/mobile/app/insurance/index.tsx`, `src/components/subscriptions/{PolicyFields,InsuranceLink}.tsx`,
  `src/features/subscriptions/insurancePolicies.ts`
- Contract: `docs/contracts/insurance-policy-tracker.md`
- Files and claims: `user-subscriptions/policy-records.{controller,service}.ts` (API),
  `src/components/subscriptions/{PolicyRecordSection,ClaimForm}.tsx`, `src/features/subscriptions/policyClaims.ts`.
  Contract: `docs/contracts/insurance-claim-log.md`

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

**Files and claims** (ABA-1018) are server-only and online: `policy_documents` and `insurance_claims`, both
cascading with the subscription. Files reuse the [expense-document](expense-documents.md) validation and the shared
`DocumentsCard`. A paid claim may link one income; that income's amount then counts as received, and the income
itself is not changed. "Premiums recorded" sums the expenses booked for the policy, so premiums entered by hand
or imported are not in it.

## Invariants

- A policy linked to an archived vehicle ([vehicle-fuel-log](vehicle-fuel-log.md)) keeps the link and sends no renewal
  reminder; it cannot be newly linked to one.
- Claim notes can hold health data: no AI context, bot, public API or push may read `insurance_claims` or
  `policy_documents`. The form tells members that everyone on the account sees them.
- At account `encryptionTier >= 1` new files and claim notes are refused (neither is encrypted); at tier 2 the
  premium total is null, not zero.
- `incomeId` is unique, so one payout is never counted against two claims, and it is kept only on a paid claim.
- Deleting a policy destroys its files and claims: every delete confirmation for a policy says so (the
  subscription list and the policy screen).
- `VehicleRenewalCron` is silent about insurance only when an active linked policy HAS a renewal date; a linked
  policy without one must not swallow the vehicle's reminder.
- `vehicleId` is only set on a car policy and a live vehicle of the same account; deleting or moving the vehicle
  unlinks.
- Code that means "a service you might cancel" skips rows with `policyType` (overlap card, cancelled-savings
  tally): a replaced policy is not a saving.
- The income share is null when any income could not be converted, because a partial income overstates it.
  Loans (`isDebt`, `isDebtRepayment`) and split receivables are not income.

## Known gaps
- Files and claims are not in account backups (they are in the data export), have no offline queue, and there is
  no bot upload path.
- A linked payout still counts as income, including in the income share on the insurance screen.
- A premium expense marked private by one member is missing from the other members' "premiums recorded".
- The 5-file cap is a count before insert, so parallel uploads can exceed it (same as expense documents).
- Policy number is stored in plaintext, also for encrypted accounts, like other subscription fields.
- A premium already imported from a bank statement is booked a second time by the renewal cron, as for any
  subscription.
- A car policy linked (or added) within the last 7 days before its renewal gets no renewal push: both of the
  policy's reminder days have passed and the vehicle's own is silenced.
- A linked yearly policy still sends the 3-day *payment* reminder of any subscription.
- The expense screen's Car section does not say a linked premium already counts; marking it by hand still counts it once.

## History
[ABA-1018](https://github.com/micode-ai/ai-budget-assistant/issues/1061) added files and the claim log (idea `insurance-claim-log`).
ABA-1017 linked car policies to vehicles (idea `link-car-insurance-policy-to-vehicle`).
[ABA-1005](https://github.com/micode-ai/ai-budget-assistant/issues/1048) built it (idea `insurance-policy-tracker`).
