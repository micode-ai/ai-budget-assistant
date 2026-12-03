---
id: installment-and-bnpl-payment-tracker
title: 'Installment and buy-now-pay-later payment tracker'
status: building
priority: P2
created_at: 2026-11-30
jira_ticket:
orchestration_run: 503a7423-9d31-4275-a1f7-604c4a470731
---

# Installment and buy-now-pay-later payment tracker

## User story
As a user who buys things on instalments (Klarna, PayPo, store 0% plans), I want to record a purchase once with its payment schedule, so that I see what I still owe and when each payment hits.

## Value hypothesis
Instalment plans are invisible in a budget: the purchase is logged once while payments trickle out for months. Users feel safe-to-spend is overstated. Showing committed future payments removes surprise and is a clear differentiator in PL/EU markets where BNPL is common.

## Sketch
- New "Instalment plan" form: total, number of payments, interval, first due date, merchant, category.
- Remaining balance and next due date shown in a card on Debts and in the cash-flow forecast.
- Each due date generates a push reminder (reuses debt-reminder cron) and one-tap "mark paid" that books the expense.
- Safe-to-spend subtracts payments due before the next income.
- Chat tool: "I bought a laptop in 10 instalments of 300".

## Open questions
- Model as a Debt subtype or a separate entity? Debts have no schedule today.
- Is the expense booked at purchase or per payment (affects category totals)?
- Interest/fees on plans: ignore in v1?

## Cost estimate
About 1.5 weeks: schema + service reusing debt reminders, one mobile screen plus desktop layout, forecast hook.
