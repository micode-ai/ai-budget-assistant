---
id: no-spend-day-challenge
title: 'No-spend days with a monthly challenge and calendar marks'
status: dropped
priority: P3
created_at: 2026-11-18
jira_ticket:
---

# No-spend days with a monthly challenge and calendar marks

## User story
As a user trying to cut discretionary spending, I want days without a purchase to be counted and celebrated, so that I get a concrete, winnable goal instead of an abstract budget.

## Value hypothesis
Budgets reward the end of a month, which is far away. A no-spend streak gives daily feedback and fits the existing streak and achievement system. It also gives users a reason to open the app on days they spent nothing, which the tracking-gap reminder cannot tell apart from a lapse.

## Sketch
- Derive no-spend days from expenses already in the account, excluding planned, recurring and split-receivable rows so a rent charge does not break the streak.
- Add a calendar strip and a "no-spend days this month" figure to Analytics, with a month-over-month comparison.
- A user-set target such as 8 days a month, with achievements at milestones.
- A "Nothing spent today" confirm button that stamps the day, so the tracking-gap reminder knows it was a real zero and not a lapse.
- Optional evening push if the day is still empty.

## Open questions
- Which categories count as essential and should be ignored?
- Should the confirm button double as the streak keep-alive?
- Risk of encouraging unlogged spending to protect a streak.

## Cost estimate
About 4–5 days: a pure derivation util mirrored in shared-utils, one Analytics card for phone and desktop, and a small gamification hook.
