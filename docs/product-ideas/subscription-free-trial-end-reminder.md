---
id: subscription-free-trial-end-reminder
title: 'Remind me before a free trial turns into a paid subscription'
status: dropped
priority: P2
created_at: 2026-11-30
jira_ticket:
---

# Remind me before a free trial turns into a paid subscription

## User story
As a user who signs up for free trials, I want to log a trial with its end date and the price it converts to, so that I get a push before I am charged for something I forgot to cancel.

## Value hypothesis
Forgotten trials are the most common source of surprise charges. The subscription manager already tracks recurring charges and has a renewal cron, but a trial has no charge yet, so nothing is tracked until the money has already left. Catching it one step earlier is the moment the user actually saves money.

## Sketch
- `UserSubscription` gets an optional `trialEndsAt` (date). When set, the row shows a "Trial, ends in N days" badge and is excluded from monthly totals until it converts.
- A daily cron (reusing the renewal cron's pagination) pushes 2 days before and on the end date: "Cancel by tomorrow or you pay 9.99 USD".
- Quick actions on the push and in the row: "Cancelled" (deactivates), "Keep it" (converts to a normal subscription with the next renewal date set).
- Chat and bots: "add a Netflix trial ending on the 14th" reuses the existing subscription write path.

## Open questions
- Does the push respect quiet hours (ABA-846)? It is time-critical, so probably an urgent class.
- Is the renewal cron the right host, or a sibling cron with its own dedup key?
- Should converting a trial be automatic on the end date, or only after the user confirms?

## Cost estimate
About 3–4 days: one nullable column and migration, cron branch, form field, 11 locales.
