---
id: inline-budget-warning-at-expense-entry
title: 'Warn about a category budget while still on the expense form, not after'
status: dropped
priority: P2
created_at: 2026-09-23
jira_ticket:
---

# Warn about a category budget while still on the expense form, not after

## User story
As a user entering a grocery expense that will push my Groceries budget past 80%, I want to see that right there on the form before I save, so that I can still decide to trim the amount, split it, or knowingly proceed — instead of finding out from a push notification after the money is already logged and the decision point has passed.

## Value hypothesis
`BudgetAlertService` already computes per-category threshold crossings at 50/80/100% and fires a push — but only *after* `ExpensesService.create()` has written the row. By then the moment where the number could actually change the user's behavior (still typing the amount, still picking the category) is gone; the notification lands as a report of a decision already made, not a prompt for one. The app already has every piece needed to answer "how does this specific expense affect my budget" before save: `budgetStore`'s locally-cached `getBudgetProgress` (used to render the budgets tab) already knows each active budget's current spend, limit, and category allocations. This is the same "surface data at the moment of the decision" instinct behind `post-expense-safe-to-spend-nudge`, aimed one step earlier and at a different number — a specific budget's limit, not the whole-account safe-to-spend picture.

## Sketch
- On `expense/new.tsx` (and the edit form), once both a category and an amount are set, look up the matching active budget's cached progress via `budgetStore.getBudgetProgress` (already computed client-side, no new API call) and compute `wouldBeSpent = currentSpent + thisAmount`.
- If `wouldBeSpent` crosses 80% or 100% of that budget's limit for the current period, show a small non-blocking inline row above the Save button — "This puts Groceries at 92% (185/200 zł this month)" — using the same color language as the existing threshold copy (amber at 80%, red at 100%).
- Never blocks the save — it's information, not a gate; tapping Save proceeds regardless, mirroring how `check_affordability`'s verdicts are reported, never enforced.
- Scope v1 to a single, non-split category assignment (skip the check entirely when the expense is being split across multiple categories) to avoid pulling the category-split attribution machinery into a form-level UI hint.
- Multi-currency: convert using the same FX helper the budgets tab already uses for cross-currency budgets; skip the hint rather than approximate silently if a rate is unavailable.

## Open questions
- Same 80%/100% thresholds as the push notifications, or a lower "heads up" threshold appropriate for a still-editable form (e.g. show at 70%)?
- Does this want its own settings toggle, or ride the existing `notifyBudgetAlerts` preference even though it's not a push?
- Any interaction with `financial-month-wave2`-style anchored periods — should reuse whatever period math `getBudgetProgress` already applies, so it never disagrees with the budgets tab.

## Cost estimate
2-3 days: client-side lookup + threshold check + one inline UI row on the create/edit forms, no new endpoint or schema change.
