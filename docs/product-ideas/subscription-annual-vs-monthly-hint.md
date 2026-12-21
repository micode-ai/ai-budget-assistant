---
id: subscription-annual-vs-monthly-hint
title: 'Show what a monthly subscription would cost on the annual plan'
status: building
priority: P3
created_at: 2026-12-20
jira_ticket:
orchestration_run: b811e6e9-d935-42a4-9a09-ca242f718be1
---

# Show what a monthly subscription would cost on the annual plan

## User story
As a subscriber who pays monthly for a service I have used for over a year, I want to enter the annual price and see how much I would save, so that I can decide whether to switch.

## Value hypothesis
Many services discount an annual plan by 15–30%. Users who have paid monthly for a long time rarely check. The subscription manager already knows the monthly price and how long it has run, so a one-field comparison is cheap and gives a clear amount saved ("switching would save 96 zł a year").

## Sketch
- On a subscription's detail page, an optional "Annual price" field with a currency and a "I'd renew once a year" toggle.
- Show the yearly cost of the monthly plan, the annual price, the saving, and a break-even point in months.
- A "Switch to annual" action updates the subscription to a yearly cycle and the next renewal date, and logs the change.
- Surface the saving as a line in the subscriptions summary when it is above a threshold.
- The cancel guide link sits next to it, so the user can find where to change the plan.

## Open questions
- Users must look up the annual price themselves. Could the known-services list store typical annual prices, or would that go stale?
- Is a switch worth suggesting for services the user may cancel soon, for example after a trial?
- Annual plans lock in cash, so a note on the next big payment may be needed in the cash-flow forecast.

## Cost estimate
About 3–4 days: one optional field on the subscription, comparison maths, detail UI on phone and desktop, 11 locales.
