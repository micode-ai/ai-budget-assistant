---
id: notification-quiet-hours
title: 'Quiet hours: hold non-urgent pushes overnight'
status: building
priority: P2
created_at: 2026-11-26
jira_ticket:
orchestration_run: 12192075-d160-4c92-b48c-8709910d3de4
---

# Quiet hours: hold non-urgent pushes overnight

## User story
As a user who gets budget, debt, anomaly and shared-account pushes, I want to set hours when the app stays silent, so that it never wakes me at night but I still see everything in the morning.

## Value hypothesis
Notification settings today are per-type on/off switches only. The product keeps adding pushes (anomaly alerts, price drops, family feed, vehicle and pet reminders, digests), and the only way to quiet them is to switch whole categories off, which also kills their value. Overnight pushes are a top reason for turning notifications off at the OS level, which silently ends every proactive feature.

## Sketch
- Two time pickers (default 22:00 to 08:00) and an on/off switch in Settings → Notifications.
- `NotificationsService` checks the user's local time (from the stored timezone) before sending. In quiet hours it defers the push to the end of the window.
- Exempt security pushes (login, e-mail change) from deferral.
- Crons that fire in the window (08:00 recurring, 09:00 debt) already fall outside it; verify against timezone handling.
- Show a short "held until 08:00" line in the notification list if the app has one.

## Open questions
- Is a per-user timezone stored, or only inferred? This decides whether the window is correct for travellers.
- Defer versus drop for time-sensitive pushes such as the exchange-rate target.
- Should bots (Telegram, WhatsApp, Slack) honour it too?

## Cost estimate
About 3-4 days: one user preference, one gate in the notification service, a settings row and 11 locales.
