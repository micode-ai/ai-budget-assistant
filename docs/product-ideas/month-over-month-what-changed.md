---
id: month-over-month-what-changed
title: 'Explain what changed versus last month: the top spending movers'
status: building
priority: P2
created_at: 2026-12-10
jira_ticket:
orchestration_run: fa53c6dd-72aa-4692-97ad-75af02b09df5
---

# Explain what changed versus last month: the top spending movers

## User story
As a user who sees that this month's spending is higher than last month's, I want to be told which categories and merchants drove the difference, so that I know what to act on instead of just seeing a bigger number.

## Value hypothesis
Comparisons against the historical average and year over year show that spending moved, but not why. A short list of top movers answers "why is this month more expensive" in seconds and turns a comparison into a decision.

## Sketch
- Deterministic "What changed" card: top 3 increases and top 3 decreases by category, with the amount delta and the share of the total change.
- Tap an entry to drill into that category's transactions for both months.
- Optional drill-down by merchant inside a category.
- Same logic exposed to the AI chat as a read tool so "why did I spend more in November" gets a grounded answer; the model only narrates.
- Mid-month: compare against the same day-count of last month, not the full month.

## Open questions
- Handle one-off large purchases: flag the single biggest transaction inside a mover?
- Is a category-level cut enough for v1, or are merchants essential?
- Where does it live: Analytics tab, the monthly digest, or both?

## Cost estimate
About 1 week: a pure aggregation util, a card, plus one chat tool.
