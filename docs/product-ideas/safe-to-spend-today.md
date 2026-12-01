---
id: safe-to-spend-today
title: '"Safe to spend today" daily allowance in the budget card'
status: exploring
priority: P1
created_at: 2026-05-25
jira_ticket:
---

# "Safe to spend today" daily allowance in the budget card

## User story
As a user with a monthly budget, I want to see how much I can safely spend today, so that I can make quick day-to-day spending decisions without doing mental math.

## Value hypothesis
The home screen already shows a budget progress bar (total spent vs limit), but that number alone doesn't help with today's decision. "I've spent €420 of €800 this month" is harder to act on than "I can spend €18/day for the rest of the month." Daily allowance = (budget_limit − spent_so_far) ÷ remaining_days_in_period. This single line converts a passive status into an actionable signal, directly improving day-to-day budget adherence — the core job of the app.

## Sketch
- Compute `safeToSpendToday = Math.max(0, (budget.amount - budgetSpent) / remainingDays)` using the existing `monthlyBudgetSummary` from `budgetStore` (already on the home screen).
- Show it as a small subtitle below the progress bar in the home screen budget card: "≈ {currency}{amount} safe to spend today".
- Hide when budget is already exceeded (show "over budget" instead) or when `remainingDays <= 0`.
- For weekly budgets, compute remainingDays to end of week; for daily budgets, show remaining budget directly.
- Only show if the user has at least one active budget in the same currency as their account.

## Open questions
- What if the user has multiple budgets in different currencies? Show per-currency or convert to user's base currency?
- What if today is the last day of the period — show "spend the rest freely" or the actual remaining amount?
- Should this also appear as a home screen widget (Android/iOS)?

## Cost estimate
Half a day: pure frontend math, no new API or store changes needed.
