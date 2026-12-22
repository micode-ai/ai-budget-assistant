---
id: insurance-policy-tracker
title: 'Track insurance policies with premiums, renewal dates and claims'
status: building
priority: P2
created_at: 2026-12-19
jira_ticket:
orchestration_run: 0e3c6e47-0ad1-48ef-ad64-c13e4a0731f1
---

# Track insurance policies with premiums, renewal dates and claims

## User story
As a household budgeter, I want to keep my insurance policies (home, health, life, travel, pet, car) in one place with what each costs per year and when it renews, so that I am not surprised by an annual premium and can notice when it is time to shop around.

## Value hypothesis
Insurance is typically the largest cost people pay in lump sums and forget. Today `vehicle-renewal-reminders` covers only car cover, and `sinking-funds-for-annual-expenses` is generic, so a user has no view of "what do I pay for insurance in total". Auto-reminders a month before renewal are the moment people can compare offers and save real money, a clear, shareable benefit.

## Sketch
- A Policies screen: type, insurer, policy number (optional), premium, frequency (monthly/yearly), renewal date, optional attached document (reuse expense documents).
- A "total insurance cost per year" figure plus a share of income.
- Push reminder N days before renewal, reusing the vehicle-renewal reminder machinery.
- Link premium payments to a policy so each payment's expense stays in its normal category (Insurance).
- Optional claim log: date, amount claimed, amount received, status (reuses reimbursable expense mechanics).

## Open questions
- Own entity or a type on top of the subscription manager (recurring cost + renewal date)? The latter may be nearly free.
- How much to build for claims in v1 — ship premiums and renewals first?
- Does it need to be encrypted for tier 2 accounts?

## Cost estimate
About 1 week if it extends the subscription manager; 2 weeks as a new entity with sync.
