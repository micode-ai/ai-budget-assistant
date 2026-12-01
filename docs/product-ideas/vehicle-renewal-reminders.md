---
id: vehicle-renewal-reminders
title: 'Vehicle renewal reminders for insurance, inspection and service'
status: building
priority: P2
created_at: 2026-11-18
jira_ticket:
orchestration_run: dc48f6f8-8cc8-401a-ad9f-9e3947dfc60a
---

# Vehicle renewal reminders for insurance, inspection and service

## User story
As a car owner who tracks my vehicle costs, I want a push before my insurance, technical inspection or service is due, so that I never pay a late fee or drive uninsured.

## Value hypothesis
The vehicle screen (ABA-811) already shows what a car costs, but the dates that drive the biggest costs live in the user's head. A reminder turns a passive log into something users open yearly, and the renewal push doubles as a prompt to log the next cost.

## Sketch
- Add optional `nextInsuranceDate`, `nextInspectionDate` and `nextServiceDate` (plus an optional `nextServiceOdometer`) to a vehicle.
- A daily cron, paginated with `paginateById`, pushes 14 days and 2 days before each date, using `logFireAndForget` and the existing notification i18n.
- When a cost of kind insurance, inspection or service is logged for the vehicle, offer to roll the date forward by a year.
- Show a "due soon" chip on the vehicle card and in Settings → Vehicles.
- Odometer-based service: compare against the latest fill-up odometer and nudge 500 km before.

## Open questions
- Do users want to enter these dates by hand, or only have them inferred when a cost is logged?
- Is the odometer reading fresh enough from fill-ups alone?
- Does it belong in the subscription manager's renewal calendar instead?

## Cost estimate
About 3–4 days: one migration, a cron, a small form change on phone and desktop, and i18n in 11 locales.
