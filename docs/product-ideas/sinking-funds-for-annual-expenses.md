---
id: sinking-funds-for-annual-expenses
title: 'Set aside money each month for yearly expenses'
status: dropped
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# Set aside money each month for yearly expenses

## User story
As a user with a yearly car insurance, an annual subscription and a holiday every August, I want to see how much to set aside each month for them, so that the bill does not wreck one month's budget.

## Value hypothesis
Yearly costs make a "safe to spend" figure look healthy right before it stops being true. The app detects recurring items and renewals but treats each as a cliff on its due date. Spreading them over the months before is a standard budgeting habit that nothing in the app supports today.

## Sketch
- A "Reserve" item with a name, target amount, due date and optional link to a subscription or recurring expense.
- The monthly set-aside is `(target - reserved) / months left`, shown on the budget screen and deducted in Safe-to-Spend the way upcoming renewals are.
- Reserved money is a tracked number, not a wallet move, so no transfers are created. The user taps "I set it aside" each month.
- Suggestions come from existing data: yearly-cycle subscriptions and expenses that recurred 12 months ago in the same category.
- Prefer building on `Goal` (a `reserve` kind with a due-date-driven plan) over a new entity.

## Open questions
- Goal subtype or separate model? Goals have contributions and auto-complete, which fits.
- Safe-to-Spend is a duplicated API/shared-utils pair, so both copies change together.
- What happens when the bill arrives early or costs more than planned?

## Cost estimate
About 1.5-2 weeks if built on goals, including the duplicated Safe-to-Spend change and locales.
