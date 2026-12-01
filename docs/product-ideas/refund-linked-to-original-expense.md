---
id: refund-linked-to-original-expense
title: 'Link a refund to the original purchase so category spend nets out'
status: building
priority: P2
created_at: 2026-11-26
jira_ticket:
orchestration_run: 19259087-9af9-4db4-bc1a-5cbfbf6cf08e
---

# Link a refund to the original purchase so category spend nets out

## User story
As a user who returns an item or gets money back from a shop, I want to mark the incoming money as a refund of a specific expense, so that my category totals and budgets reflect what I really spent.

## Value hypothesis
Today a refund is either logged as income (which inflates income and leaves the category overspent) or the original expense is edited or deleted (which loses history). Both give wrong budget and analytics numbers. Imports from banks make this common, since returns arrive as positive rows. Correct net spend is a trust issue for a budgeting app.

## Sketch
- A "This is a refund" action on an income or an imported positive row, with a picker to choose the original expense (suggested by merchant and amount).
- The link is stored on the income row. Analytics, budgets and the safe-to-spend figure subtract the refund from the original expense's category in the refund's month.
- Partial refunds are allowed, and the original expense shows a "refunded 12.00 of 40.00" chip.
- Excluded from income totals and from the savings rate, the way split receivables and debts are already excluded.
- Bank import preview suggests the link when a positive row matches a recent expense at the same merchant.

## Open questions
- Which month should a refund reduce: the original's or the refund's? The refund's month is simpler and keeps closed periods stable.
- Every income and expense aggregation path has its own exclusion rules, so the main risk is missing one. A central predicate is needed.
- Encrypted (E2EE) rows cannot be matched server-side.

## Cost estimate
About 1.5 to 2 weeks, most of it auditing every total that must treat a refund correctly.
