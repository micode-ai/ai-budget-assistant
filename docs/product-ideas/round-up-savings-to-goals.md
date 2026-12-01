---
id: round-up-savings-to-goals
title: 'Virtual round-up: spare change from each expense goes to a goal'
status: dropped
priority: P3
created_at: 2026-11-26
jira_ticket:
---

# Virtual round-up: spare change from each expense goes to a goal

## User story
As someone who struggles to save, I want each expense rounded up to the next whole unit with the difference credited to a savings goal, so that I save without noticing.

## Value hypothesis
The app has goals, a contribution log and a streak system, but every contribution is a manual decision. Round-ups are a proven habit mechanic. Because the app tracks money without a bank connection, the round-up is a bookkeeping credit rather than a transfer, which keeps it simple, and it still gives the goal screen a steadily moving bar.

## Sketch
- Per-goal switch "Round up my spending" with a step (1, 5 or 10 in the account currency).
- On each saved expense in that currency, compute `ceil(amount / step) * step - amount` and add it as a `GoalContribution` with a `roundup` source, through `GoalPlannerService.updateGoal` so auto-complete and the log still apply.
- Skip debts, transfers, split receivables, planned expenses and imports (imports would create a flood on first load).
- Weekly summary line on the goal card: "Round-ups added 12.40 this week".
- Reverse the contribution when the source expense is deleted or restored from Recently deleted.

## Open questions
- Does the user read the goal balance as money actually set aside? Copy must say "tracked", not "transferred".
- Editing an expense amount: recompute the contribution or leave it?
- Offline-first: a contribution created on the device must dedup on sync retry.

## Cost estimate
About 1-1.5 weeks, driven by the delete, edit and sync edge cases.
