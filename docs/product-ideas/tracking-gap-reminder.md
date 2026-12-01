---
id: tracking-gap-reminder
title: 'Push nudge when no expense has been logged in 3+ days'
status: building
priority: P1
created_at: 2026-06-26
jira_ticket:
orchestration_run: 33f6a198-72cd-4fc3-a94b-7d0eee4352e1
---

# Push nudge when no expense has been logged in 3+ days

## User story
As a user who tries to track all expenses, I want a gentle push notification when I haven't logged anything in 3 days, so that I don't fall behind and end up reconstructing a week of spending from memory.

## Value hypothesis
The most common reason budgeting apps fail users is inconsistent tracking: people miss a day, then two, then give up. The app already maintains a `UserStreak` table with `lastActivityDate` (updated by the gamification system every time an expense or income is created). A daily cron can detect users who haven't logged in ≥3 days and fire a single, polite push — the cheapest possible re-engagement message that also reinforces the streak mechanic already in the app.

Analogous to the weekly spending push (`weekly-spending-push`) but triggered by inactivity rather than a fixed schedule.

## Sketch
- Add a `@Cron('0 10 * * *')` daily cron in `modules/gamification/` (or a new `modules/notifications/tracking-gap.cron.ts`).
- Query users where `userStreak.lastActivityDate < today - 3` AND `user.notifyTrackingGap = true` AND `fcmToken IS NOT NULL`.
- Fire `NotificationsService.sendToUser(userId, title, body, data, 'tracking_gap')` — reuse the existing push pipeline.
- New `notifyTrackingGap Boolean @default(true)` column on `User` (migration).
- Add `tracking_gap` to the `NotificationType` union in `shared-types`.
- Toggle in `app/settings/notifications.tsx` ("Remind me to track" or "Tracking reminder").
- i18n: 9 locales, minimal string ("You haven't logged in 3 days — stay on track!" + body variant).
- Cap to one push per 3 days per user (use the `lastActivityDate` already stored — if it's exactly 3 days old, send; if 4 or 5 days, skip; on day 6, send again). Simple modulo: `diffDays % 3 === 0`.

## Open questions
- Should the gap threshold be user-configurable (1 / 3 / 7 days), or hardcoded at 3?
- If a user has zero expenses in the system (new user who never set up), should we send or skip? Probably skip to avoid spam on signup day.
- Should the cron respect `user.timezone` for the 10 AM send, or send in UTC (good enough for now)?
- Should the bot channel (Telegram/WhatsApp) also deliver this nudge — see `bot-notification-channel`?

## Cost estimate
2–3 days: Prisma migration + cron + notification type + settings toggle + 9-locale i18n strings.
