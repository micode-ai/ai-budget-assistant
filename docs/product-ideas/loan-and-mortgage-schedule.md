---
id: loan-and-mortgage-schedule
title: 'Track a bank loan or mortgage with a payment schedule and remaining balance'
status: building
priority: P2
created_at: 2026-12-19
jira_ticket:
orchestration_run: 83803534-d38a-4452-8d0b-2a4a085eedc0
---

# Track a bank loan or mortgage with a payment schedule and remaining balance

## User story
As someone repaying a mortgage, car loan or consumer loan, I want to enter its terms once and see the remaining principal, the interest paid so far and the payoff date, so that I know where I really stand and can test overpaying.

## Value hypothesis
The Debts feature models informal debts only: an expense or income row flagged `isDebt` with a contact name (see the dropped `debt-interest-tracking` idea, which stayed scoped to simple interest between people). A bank loan is the biggest liability for many users and today it is just a monthly expense line with no balance. Showing "you have paid 41 % of principal, 6 years 3 months left" and "an extra 200 a month saves 8 months" is motivating and a strong reason to open the app.

## Sketch
- A Loan entity: principal, annual rate, term in months, start date, payment day, optional fixed or variable rate note.
- An annuity amortization schedule computed locally (pure function, a twin-pair candidate for shared-utils).
- Detail screen: remaining principal, interest paid, next payment, payoff date, schedule table.
- "What if I overpay X per month" slider reusing the scenario-simulator patterns and the debt-payoff-planner maths.
- Matching: a monthly expense whose merchant or description matches the loan marks that instalment as paid.

## Open questions
- Variable rates and overpayments change real balances, so is the schedule an estimate with a "true up to bank balance" action?
- Single currency only in v1, or foreign-currency loans (common in PL/HU)?
- Relationship with `debt-payoff-planner`, which could consume these loans as input.

## Cost estimate
About 2 weeks including the schema, sync and one screen with the what-if slider.
