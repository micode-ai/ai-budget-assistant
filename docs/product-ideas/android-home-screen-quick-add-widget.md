---
id: android-home-screen-quick-add-widget
title: 'Android home-screen widget with safe-to-spend and a quick-add button'
status: dropped
priority: P3
created_at: 2026-11-18
jira_ticket:
---

# Android home-screen widget with safe-to-spend and a quick-add button

## User story
As an Android user, I want a home-screen widget showing today's safe-to-spend figure with an "add expense" button, so that I can log a purchase without opening the app first.

## Value hypothesis
Logging friction is the main reason budgeting apps get abandoned. Launcher shortcuts exist already, but a widget keeps the key number visible all day and puts capture one tap away, which should lift logging frequency and streaks.

## Sketch
- A small and a medium widget: safe-to-spend today, month remaining, and a plus button deep-linking to the new-expense screen.
- Data comes from the last cached Safe-to-Spend result, so it works offline and shows a timestamp when stale.
- A second tap target opens voice capture.
- Refresh on app foreground, after a sync and on a periodic WorkManager job.
- Reuse the unset-balance marker from the offline figure when no balance is known.

## Open questions
- The app is bare Expo with a committed `android/` folder, so a native widget needs hand-written Kotlin and a build that stays under the Windows MAX_PATH limit.
- Which account does the widget follow?
- Is it worth it versus the existing launcher shortcuts?

## Cost estimate
About 1.5 weeks, dominated by native widget work and device testing.
