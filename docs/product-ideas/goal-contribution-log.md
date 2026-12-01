---
id: goal-contribution-log
title: 'Goal contribution history log'
status: building
priority: P2
created_at: 2026-06-15
jira_ticket:
orchestration_run: bece66a5-5aa9-42fb-9e1f-0d0caeb0ee09
---

# Goal contribution history log

## User story
As a user saving toward a goal, I want to see a history of every deposit I made, so that I feel motivated by my progress and can verify my contributions.

## Value hypothesis
The current `GoalAddFundsModal` simply sets `currentAmount += deposit` and updates the goal row. There is no record of individual contributions — users can only see the running total. A contribution log ("+ $100 on May 3 · + $50 on June 1 · + $200 on June 14") creates a sense of progress over time, motivates continued saving, and makes the goal feel like a savings journey rather than a single number.

## Sketch
- Add a `goal_contributions` table (`id`, `goalId`, `accountId`, `userId`, `amount`, `currencyCode`, `note?`, `createdAt`) with a Prisma migration.
- On every "Add Funds" call, insert a contribution row alongside the goal `currentAmount` update inside a single `$transaction`.
- `GET /goals/:id/contributions` returns the log (last 20, newest first).
- Goal detail screen (`app/goals/[id].tsx`) shows a "Contributions" section below the progress bar — a simple list of dated amounts, no chart needed.
- AI `update_goal_balance` command also writes a contribution row (note: "AI update").

## Open questions
- Should we also back-fill a synthetic "initial deposit" row for goals that already have `currentAmount > 0`? Probably skip — history starts from when the feature ships.
- Currency: should contributions always be stored in the goal's currency, or in the currency the user entered (with conversion)?
- Is a 20-row cap enough, or paginate?

## Cost estimate
1–2 days: one migration, one API endpoint, one mobile list component.
