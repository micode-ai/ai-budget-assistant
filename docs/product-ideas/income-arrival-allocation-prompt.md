---
id: income-arrival-allocation-prompt
title: 'On salary arrival, offer to split it into goals and sinking funds'
status: dropped
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# On salary arrival, offer to split it into goals and sinking funds

## User story
As a user who just got paid, I want a one-tap suggestion of how much to set aside for my goals, so that saving happens on payday instead of whatever is left at month end.

## Value hypothesis
The moment of income is when saving intent is highest. Goals already support contributions, but the app never connects an incoming income to them, so saving stays a manual afterthought.

## Sketch
- When an income of an auto-detected salary-like cadence is saved, show a sheet "Set aside from this income?" with goals pre-filled from their required monthly amount.
- One tap confirms contributions through the existing goal update path, so the contribution log stays correct.
- A setting to remember the split and apply it with a confirm push on each payday.
- Show the remaining safe-to-spend after allocation.

## Open questions
- Risk of nagging users with irregular income; how to detect "salary" reliably?
- Contributions are bookkeeping only (no real transfer); is the wording clear?
- Should it appear on bot-created incomes too?

## Cost estimate
About 4-5 days, reusing goal contribution and recurring-income cadence code.
