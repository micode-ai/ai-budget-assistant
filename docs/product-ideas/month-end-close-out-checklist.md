---
id: month-end-close-out-checklist
title: 'Month-end close-out checklist before the budget period rolls over'
status: idea
priority: P2
created_at: 2026-11-30
jira_ticket:
---

# Month-end close-out checklist before the budget period rolls over

## User story
As a user who wants accurate monthly numbers, I want a short guided checklist in the last days of the period, so that I fix gaps before the month is locked into history.

## Value hypothesis
Reports and the retrospective are only as good as the data. Today the cleanup tools (uncategorized, duplicates, missing recurring, wallet true-up) live on separate screens, so users rarely use them together. One ritual raises data quality and builds a monthly habit.

## Sketch
- Push on day -2 of the (financial) month opens a checklist screen.
- Steps with live counts: uncategorized transactions, possible duplicates, recurring bills not yet logged, wallet balance mismatch, unsplit receipts.
- Each row deep-links to the existing fixing screen; done rows tick off.
- Finishing leads into the existing budget-period retrospective.
- Opt-out in notification settings, respects quiet hours.

## Open questions
- Does it become nagging for users with clean data? Show only when at least one step has work.
- Where is the line with the tracking-gap reminder and anomaly alerts?

## Cost estimate
About 1 week: mostly composition of existing counts and routes, one new screen and cron push.
