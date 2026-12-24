---
id: overdue-debt-follow-up-reminder
title: 'Follow up on an overdue debt until it is settled or snoozed'
status: building
priority: P3
created_at: 2026-12-24
jira_ticket:
orchestration_run: e22f72c0-f2c7-4ec9-86b2-c152794e6cde
---

# Follow up on an overdue debt until it is settled or snoozed

## User story
As someone who lent money, I want another nudge if the debt is still open weeks after its due date, so that it is not quietly forgotten.

## Value hypothesis
An overdue debt is reminded about once, the day after it falls due, and never again. Forgotten money is the loss this feature exists to prevent.

## Sketch
- A second and third reminder, for example 7 and 30 days overdue, then stop.
- Actions on the push: "Settled", "Remind me later", and for lent money "Send a reminder link".
- "Snooze until" date on the debt, and a per-debt mute.
- Respect quiet hours and away mode.

## Open questions
- Does a repeat feel like nagging, especially for money owed to family?
- Would moving the due date be enough instead of a new snooze field?

## Cost estimate
About 1 to 2 days.
