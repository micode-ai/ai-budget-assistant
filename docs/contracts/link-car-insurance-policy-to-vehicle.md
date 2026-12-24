# Contract: car insurance policy ↔ vehicle

Builds on `insurance-policy-tracker.md` and `vehicle-renewal-reminders.md`.

## Data
`UserSubscription.vehicleId` (`user_subscriptions.vehicle_id`, nullable, FK `vehicles.id`, `ON DELETE SET NULL`).
Non-null only on a row with `policyType = 'car'`, pointing at a live vehicle of the same account.

## API: user-subscriptions
- `POST` / `PATCH /user-subscriptions[/:id]` accept `vehicleId: string | null` (omitted keeps).
- A vehicle that is not a live vehicle of the request's account → 400. A non-null `vehicleId` on a row that is not
  a car policy → 400. Changing `policyType` away from `car` clears it.
- Responses carry `vehicleId`.

## API: vehicles
- `GET /vehicles` rows carry `insurancePolicies: LinkedInsurancePolicy[]`:
  `{ id, name, amount, currencyCode, billingCycle, renewalDate: string|null, isActive }`, active first,
  then soonest renewal. Other vehicle responses omit the field.
- `DELETE /vehicles/:id` and `POST /vehicles/:id/move` unlink the vehicle's policies.
- `GET /vehicles/:id/stats` (`ownership`) and `/history` add, as kind `insurance`, every live, not planned expense
  booked by a linked policy (`Expense.userSubscriptionId`) that has no `FuelLog` and no `VehicleCost` row.
  A row of any kind, the `none` tombstone included, is the person's or rule's word and wins.

## Effective insurance date
The earliest `renewalDate` among the vehicle's **active** linked policies; without one, `Vehicle.nextInsuranceDate`.
`Vehicle.nextInsuranceDate` is never written by the link.

## Reminders
`VehicleRenewalCron` skips the `insurance` kind for a vehicle with an active linked policy that has a renewal date.
`PolicyRenewalCron` (30 and 7 days) is then the only renewal reminder. Inspection and service are unaffected.

## Mobile
- Add/edit policy (`/subscriptions/new?policy=1`, `/subscriptions/[id]`): a Vehicle picker when the type is `car`
  and the account has a vehicle.
- Vehicle screen (phone and desktop): an Insurance card with insurer, premium and renewal; a row opens the policy.
  With no linked policy, an unlinked active car policy whose renewal date equals the vehicle's date is offered.
- Chips, the Renewals card and the vehicle sheet show the effective date; the sheet does not edit it while linked.
