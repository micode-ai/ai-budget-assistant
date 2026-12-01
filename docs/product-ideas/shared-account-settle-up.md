---
id: shared-account-settle-up
title: 'Settle up — who owes whom inside a shared account, with one-tap settle'
status: dropped
priority: P2
created_at: 2026-06-10
jira_ticket:
---

# Settle up — who owes whom inside a shared account, with one-tap settle

## User story
As a member of a shared account (couple / flatmates), I want the app to compute who owes whom based on who actually paid for shared expenses, so that we stop keeping a separate Splitwise for the same data.

## Value hypothesis
Shared accounts already attribute every transaction to its creator (`createdByUserName`, ABA transaction attribution) and `SplitEditor` exists for splitting expenses — but the *balancing* question ("Anna paid 1 200 zł this month, Piotr 400 zł — Piotr owes 400 zł") is never answered. This is the core loop of Splitwise, and the app has all the data to kill that second app. Strong retention play for the `shared` account type and a reason to invite the second member (viral loop).

## Sketch
- New "Balance" card on shared accounts: per-member paid totals for the period + computed net ("Piotr owes Anna 400 zł"), assuming equal split by default, honoring `SplitEditor` shares where present.
- "Settle up" button → records a settlement entry (reuses `AccountTransfer` or a new lightweight `Settlement` row) that zeroes the balance; history of settlements listed below.
- Per-expense "not shared" toggle (exclude personal purchases made from the shared account) — a boolean on the expense, default shared.
- Push to the owing member on month end: "You owe Anna 400 zł for May" (respects notification prefs).

## Open questions
- Equal split vs. configurable ratio per couple (70/30 incomes) — ship equal-only first?
- Does settling create a real transaction (visible in expenses) or a separate ledger? Mixing it into expenses would pollute analytics.
- Multi-currency shared accounts: net the balance in account base currency via existing rates?

## Cost estimate
~1.5 weeks: computation is client-side from existing attribution data; settlement record + one new screen + push.
