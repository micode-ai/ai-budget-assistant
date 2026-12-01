---
id: card-cashback-and-rewards-tracker
title: 'Cashback and rewards earned per card or merchant'
status: idea
priority: P3
created_at: 2026-11-30
jira_ticket:
---

# Cashback and rewards earned per card or merchant

## User story
As a user with cashback cards, I want to set a cashback percentage per account or category and see what I earned, so that I know which card to use and what my spending really cost.

## Value hypothesis
Cashback-aware users pick cards by rate but have no place to see accumulated rewards. Showing "earned 38 PLN this month" makes the app a card-optimisation tool and a reason to log every transaction.

## Sketch
- Per-account cashback rules: default percent, per-category overrides, monthly cap.
- Earned amount computed on the device from transactions, never stored as income.
- Monthly summary card in Wallet, plus a "best card for this category" hint at entry.
- Optional "record payout" that books the cashback as income when it arrives.

## Open questions
- Rules differ wildly between banks (caps, MCC exclusions); is a simple percent plus cap enough?
- Does net-of-cashback spend confuse budgets? Keep it display-only.

## Cost estimate
About 1 week: rules stored on the account, a pure calculation util, a wallet card.
