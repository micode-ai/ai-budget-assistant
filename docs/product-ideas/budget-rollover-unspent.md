---
id: budget-rollover-unspent
title: 'Carry unspent category budget into next month as an optional rollover'
status: dropped
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# Carry unspent category budget into next month as an optional rollover

## User story
As a user with category budgets, I want leftover money from a category to roll into the next period (or an overspend to reduce it), so that irregular categories like clothing or gifts average out instead of resetting to zero.

## Value hypothesis
A flat monthly budget punishes lumpy categories: a gift budget unspent for three months and a big December purchase shows red. Envelope-style rollover is a top requested behaviour in budgeting apps and makes the budget feel fair.

## Sketch
- Per-budget toggle "Roll over unspent amount" (off by default).
- Effective limit of the current period = base limit + carried balance from the previous period, computed from period history.
- Progress bar and the end-of-period projection show base and carried amounts separately.
- Cap rollover at N periods or a maximum amount, and let overspend either carry as a deficit or reset.

## Open questions
- Does the duplicated financial-month and budget-projection logic make this a change on both the API and shared-utils sides?
- Behaviour for custom and weekly periods and for budgets with category allocations.
- Do the threshold pushes use the effective limit?

## Cost estimate
About 1 week, mostly in the budget progress math and its mirrored pair plus tests.
