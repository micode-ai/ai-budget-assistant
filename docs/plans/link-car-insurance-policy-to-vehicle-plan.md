# Plan: link a car insurance policy to its vehicle

Idea: `docs/product-ideas/link-car-insurance-policy-to-vehicle.md`. Contract: `docs/contracts/link-car-insurance-policy-to-vehicle.md`.

## Decisions
- The link lives on the policy: `UserSubscription.vehicleId`. One vehicle may have several policies (liability + comprehensive).
- The policy's date wins, computed at read time. `Vehicle.nextInsuranceDate` is never overwritten, so unlinking restores it.
- A policy with no known renewal date does not silence the vehicle's own reminder.
- Premiums are counted at read time, never materialised, and only when the expense has no fill-up or car cost of its own.

## Tasks
- [x] shared-types: `UserSubscription.vehicleId`, `Vehicle.insurancePolicies`
- [x] Prisma column + migration
- [x] API: accept/validate `vehicleId`; clear it on vehicle delete/move and on a non-car type
- [x] API: `GET /vehicles` returns linked policies
- [x] API: one reminder (vehicle cron skips insurance when a linked policy has a renewal date)
- [x] API: premiums in vehicle stats and history, once
- [x] API tests
- [x] Mobile: Vehicle picker on a car policy, with the date-replacement note
- [x] Mobile: insurance card on the vehicle screen (phone + desktop), suggestion when dates match
- [x] Mobile: chips/renewals/vehicle sheet/roll-forward use the policy date
- [x] i18n x11, mobile tests
- [x] User docs x11, wiki, idea status, issue, commit
