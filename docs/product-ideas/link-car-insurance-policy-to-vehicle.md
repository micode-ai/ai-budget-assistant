---
id: link-car-insurance-policy-to-vehicle
title: 'Link a car insurance policy to its vehicle so it reminds once'
status: building
priority: P3
created_at: 2026-12-24
jira_ticket:
orchestration_run: 5f23d920-39ef-4bef-8cb5-affb3492a3c3
---

# Link a car insurance policy to its vehicle so it reminds once

## User story
As a car owner who tracks the policy and the vehicle, I want the two to be connected, so that I enter the renewal date once and get one reminder.

## Value hypothesis
A car policy and a vehicle's insurance date are separate today, so both can remind, and after a renewal one of them is easily left stale. Linking them also puts the premium into the car's running cost.

## Sketch
- A "Vehicle" picker on a car-type insurance policy.
- A linked policy drives the vehicle's insurance date and only one reminder is sent.
- The vehicle screen shows the insurer and premium, with a tap through to the policy.
- Premium expenses count once in the vehicle's cost of ownership.
- When a policy and a vehicle date already match, suggest linking them.

## Open questions
- Which date wins if they differ at link time?
- One vehicle can have separate liability and comprehensive policies.
- How many users use both features? Check before building.

## Cost estimate
Two to three days.
