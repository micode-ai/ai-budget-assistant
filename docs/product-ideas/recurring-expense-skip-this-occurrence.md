---
id: recurring-expense-skip-this-occurrence
title: 'Heads-up before a recurring expense posts, with skip this time'
status: approved
priority: P2
created_at: 2026-11-30
jira_ticket:
---

# Heads-up before a recurring expense posts, with skip this time

## User story
As a user with recurring expenses such as rent, a gym or a loan instalment, I want a heads-up the day before the next one is created and a way to skip or adjust just that occurrence, so that my totals stay true when a bill is paused or changes.

## Value hypothesis
The daily cron clones the latest instance silently. If a bill is paused, cancelled or different this month, the user finds a wrong expense afterwards and has to delete it by hand, and a deleted row is not a clear signal to the series. A short heads-up turns a silent assumption into a one-tap decision.

## Sketch
- The 08:00 recurring cron also looks one day ahead and sends a push: "Rent 1,200 PLN will be added tomorrow", with actions "Skip this time" and "Change amount".
- "Skip this time" stores a skipped date on the series, so the cron advances without creating a row and never re-rolls the `recurringId`.
- The recurring screen lists the next due date and a "Skip next" action on each series.
- Opt-out per series, because a rent reminder every month is noise for some.

## Open questions
- Where is the skipped date kept, as a column on the template row or a small side table?
- Does the heads-up count as non-urgent for quiet hours?
- How does a skip interact with the cash-flow forecast and safe-to-spend, which read the same due dates?

## Cost estimate
About 4–5 days: cron branch, skip storage and migration, push actions, screen row, 11 locales.
