---
id: notification-history-inbox
title: 'A notification history, so a swiped-away or web-only alert is not lost'
status: building
priority: P2
created_at: 2026-12-26
jira_ticket:
orchestration_run: a9943faf-69f8-489d-9ed5-32e5eb073864
---

# A notification history, so a swiped-away or web-only alert is not lost

## User story
As a user, I want one list of the alerts the app has sent me, so that I can return to a debt reminder or budget warning I dismissed, or see it at all when I use the web app.

## Value hypothesis
The app sends many kinds of push (budgets, debts, bills, shared expenses, anomalies). Push registration is skipped on web, and no per-user notification history was found (`NotificationLog` in the schema is for admin sends). A dismissed alert is gone, and a web-only user receives none.

## Sketch
- Record each user notification where `sendToUser` applies the preference gate, including users with no push token.
- A bell with an unread count on the dashboard, on phone and desktop web.
- Each entry opens the same screen the push would open.
- Keep 60 days, then delete.

## Open questions
- Which types belong? Logging nudges would be noise.
- Private expenses and shared accounts: the stored text must not reveal more than the push did, and must go when access is lost.
- Do all senders pass through `sendToUser`?

## Cost estimate
About 4 to 6 days.
