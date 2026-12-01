---
id: recurring-expense-ui
title: 'Mark expense as recurring and auto-create next occurrence'
status: shipped
priority: P1
created_at: 2026-05-21
jira_ticket:
orchestration_run: 93609f62-8a50-4b6d-ba66-f7eac3e56632
---

# Mark expense as recurring and auto-create next occurrence

## User story
As a user with fixed monthly bills (rent, subscriptions, gym), I want to mark an expense as recurring so the app auto-fills it each period, without me having to log the same amount every month.

## Value hypothesis
The `isRecurring` and `recurringId` fields already exist in the `Expense` entity, shared types, Prisma schema, and the API select query — but the UI never exposes them. The new expense form hard-codes `isRecurring: false` (`apps/mobile/app/expense/new.tsx:126`). The FatFinder AI already detects recurring splurges, so the data pattern is recognised — but users can't tell the app explicitly. Closing this gap turns a passive detection into an active tool: users log subscriptions once, the app handles the rest.

## Sketch
- Add a "Repeat" toggle + period picker (weekly / monthly / yearly) to the new and edit expense forms.
- On save, set `isRecurring: true` and `recurringId` (a shared UUID for the series) in the expense record.
- Add a NestJS cron job (`@Cron`) in `ExpensesModule` that runs daily; for each account, finds all recurring expenses whose last occurrence was `>= period ago`, clones them as a new expense with today's date, and sends a push notification ("Your monthly Gym expense of $45 was logged automatically").
- On the expense detail screen, show a "Part of recurring series" banner with a link to view/edit or stop the series.
- On stop: set `isRecurring: false` on the template record; future cron runs skip it.

## Open questions
- Should the cron clone immediately on the due date, or ask the user to confirm via notification?
- If the amount changed (e.g., rent increased), how does the user update the series without losing history?
- How to handle currency — recurring in original currency or user's display currency?

## Cost estimate
3–4 days: UI toggle + cron job + push notification + series management screen.
