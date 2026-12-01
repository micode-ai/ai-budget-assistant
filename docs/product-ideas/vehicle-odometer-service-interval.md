---
id: vehicle-odometer-service-interval
title: 'Remind to service the car every N km, based on the odometer from the fuel log'
status: building
priority: P2
created_at: 2026-11-18
jira_ticket:
orchestration_run: fb4ed26b-6e94-4386-9dd1-1d97cf350ab0
---

# Remind to service the car every N km, based on the odometer from the fuel log

## User story
As a car owner who logs fuel, I want a service reminder that fires by kilometres driven, so that I do not rely on a calendar date that says nothing about how much I actually drove.

## Value hypothesis
Date-based renewals (insurance, inspection) already exist, but oil and brake service depend on mileage. The app already holds odometer readings from fuel entries, so the reminder costs the user one number and no extra logging.

## Sketch
- On a vehicle, add an optional "service every X km" and "last service at Y km" (prefilled from the last service-category expense that carries an odometer).
- Estimate current mileage from the latest odometer reading plus the average daily km of the last 60 days.
- Show a "Service in ~900 km (about 3 weeks)" row on the vehicle screen and push once when under a threshold.
- Logging a service expense on that vehicle resets the counter.

## Open questions
- Many users skip the odometer field; does the reminder still work with sparse readings?
- Per-vehicle or per-service-type intervals (oil vs tyres)?
- Interaction with the existing date-based vehicle renewal reminders (ABA-827).

## Cost estimate
About 3-4 days: one nullable column pair, a pure estimator util, one cron branch and a vehicle-screen row.
