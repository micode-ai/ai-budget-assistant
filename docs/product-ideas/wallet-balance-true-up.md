---
id: wallet-balance-true-up
title: 'Correct a wallet balance by entering the real amount'
status: building
priority: P2
created_at: 2026-10-25
jira_ticket:
orchestration_run: 5a116c4d-4607-4771-9af7-34215a615781
---

# Correct a wallet balance by entering the real amount

## User story
As someone who tracks cash or a card by hand, I want to type the balance I actually have and let the app record the difference, so that the wallet matches reality without me hunting for the missing transactions.

## Value hypothesis
Untracked small purchases make every manual wallet drift. Users then stop trusting the wallet figure, and safe-to-spend and net-worth numbers built on it. A one-step true-up restores trust and shows how much went untracked, which is itself a useful nudge to log more.

## Sketch
- A "Correct balance" action on each wallet currency card: enter the real amount, see the computed difference.
- Saving writes one clearly labelled adjustment entry (an expense or income in a protected "Balance adjustment" category), going through the normal offline sync queue.
- Adjustments are excluded from category analytics and budgets by default, shown in the wallet history as their own bar colour.
- After a correction, show "You had 42 untracked this month" once, linking to the tracking-gap reminder settings.

## Open questions
- Should an adjustment count toward spend totals, or be a separate non-spend type?
- How is it kept apart from account transfers and ATM withdrawals, which already move balances?
- Viewer role and archived trip accounts must be blocked, as with other writes.

## Cost estimate
About one week: a write path on the existing wallet module, one UI sheet on phone and desktop web, nine locales and exclusion rules in analytics.
