---
id: debt-payoff-planner
title: 'Debt payoff planner: snowball vs avalanche with a debt-free date'
status: dropped
priority: P2
created_at: 2026-11-26
jira_ticket:
---

# Debt payoff planner: snowball vs avalanche with a debt-free date

## User story
As a user with several borrowed debts (cards, a loan, money owed to relatives), I want to see in which order to repay them and when I will be debt-free, so that I can pick a strategy and stick to it.

## Value hypothesis
The app tracks debts, repayments, reminders and interest, but only as a list. It never answers the question people actually have: "if I put an extra 200 a month toward this, when am I done, and how much interest do I save?" That is a high-motivation moment and a natural Pro upsell. The numbers come from data the user already entered.

## Sketch
- A "Plan repayment" entry on the debts screen for borrowed debts that have a balance.
- The user enters a monthly amount to put toward debt (prefilled from the safe-to-spend or cash-flow figure when available).
- Two plans are shown side by side: smallest balance first (snowball) and highest interest first (avalanche). Each shows the payoff order, the debt-free month and the total interest.
- Pure deterministic calculation computed on the device; a duplicated API/shared-utils pair is needed only if an offline or chat path is added later.
- A "Set as plan" action creates one monthly reminder for the next payment target.

## Open questions
- Interest rate is optional on a debt today. Debts without a rate are treated as 0 percent, and that needs to be stated in the UI.
- Multi-currency debts: convert to the display currency or restrict the plan to one currency?
- Whether lent debts (money owed to the user) are excluded. Probably yes.

## Cost estimate
About 1 week: calculation util with tests, one screen on phone and desktop, i18n in 11 locales, a help section.
