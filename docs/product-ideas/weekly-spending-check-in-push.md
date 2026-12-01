---
id: weekly-spending-check-in-push
title: 'Sunday check-in push: this week versus your usual week'
status: dropped
priority: P3
created_at: 2026-11-30
jira_ticket:
---

# Sunday check-in push: this week versus your usual week

## User story
As a casual user who rarely opens the app, I want one short weekly push summarising my spending, so that I stay aware without checking charts.

## Value hypothesis
Retention drops when users stop opening the app, while the voice digest and monthly e-mail are opt-in and long. A tiny push with one number and one insight brings users back at low cost and needs no LLM.

## Sketch
- Weekly push: total spent, change versus the 4-week average, top category, safe-to-spend left.
- Tap opens Analytics on the matching week.
- Skipped for users with no transactions that week (the tracking-gap reminder handles them).
- Setting to pick the day and turn it off; respects quiet hours.

## Open questions
- Overlap with voice digest users: suppress when digest is on?
- Is a push or an in-app card better for users with notifications off?

## Cost estimate
About 3-4 days: one cron reusing analytics aggregates, localized copy in 11 locales, a settings toggle.
