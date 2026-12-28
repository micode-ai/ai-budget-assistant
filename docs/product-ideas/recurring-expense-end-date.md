---
id: recurring-expense-end-date
title: 'Give a repeating expense an end date or a number of payments'
status: shipped
priority: P2
created_at: 2026-12-28
jira_ticket: ABA-1068
orchestration_run: 474615d0-af55-4796-880f-ef5650901cfb
---

# Give a repeating expense an end date or a number of payments

## User story
As a user paying a 12-month gym contract or a school fee that ends in June, I want to say when the repetition ends, so that I am not reminded about payments I no longer owe.

## Value hypothesis
A repeating expense has a period and no end. It goes on until the user remembers to press "Stop Recurring". Until then it can send "time to pay" pushes and show in the bills checklist, the cash-flow forecast and safe-to-spend, so the user sees less free money than they have.

## Sketch
- An optional "Ends" field beside the period: never (default), on a date, or after N payments.
- The reminder cron, bills checklist, forecast, safe-to-spend and upcoming-charges chart all stop at that end.
- The series banner shows what is left, for example "4 payments left, ends June".
- One last notice when the series finishes, saying how much it cost in total.
- The field can be edited on an existing series, on phone and desktop.

## Open questions
- Should "N payments" count recorded payments or due dates that have passed?
- How does this differ for the user from instalment plans, and should the form point to those for purchases paid in parts?
- The end has to be read by every place that steps a series forward, so a shared helper is needed to keep them in step.

## Cost estimate
3 to 4 days: one column and migration, about five readers, and the form field.
