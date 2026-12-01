---
id: android-launcher-app-shortcuts
title: 'Android launcher long-press shortcuts: Add expense, Scan receipt, Voice'
status: building
priority: P2
created_at: 2026-11-08
jira_ticket:
orchestration_run: f942f73d-af90-4e93-bd5c-c493bbba8517
---

# Android launcher long-press shortcuts: Add expense, Scan receipt, Voice

## User story
As an Android user, I want to long-press the app icon and jump straight to "Add expense", "Scan receipt" or "Voice", so that logging a purchase takes one gesture instead of opening the app and finding the action.

## Value hypothesis
Capture speed is the main driver of whether people keep tracking. The app already has configurable quick actions on the home screen and an Android `QuickActionWidget`, but a user who has not added the widget still has to open the app, wait for the home screen, then tap. Static launcher shortcuts need no widget setup and work from the icon everyone already has. A search of `app.json`, `package.json` and the Android sources found no shortcut definitions.

## Sketch
- Add three static (or dynamic) Android app shortcuts, each deep-linking to the existing expense-create, receipt-scan and voice-capture routes.
- Reuse the existing deep-link handling hook in `src/hooks/` so a cold start through a shortcut goes through the same auth, init and fonts gate as a notification cold start.
- Order and visibility follow the user's `quickActionStore` settings, published as dynamic shortcuts, with the three above as the static fallback.
- Shortcut labels need all 9 locales.
- Signed-out users land on login first, then the target screen.

## Open questions
- Does the bare Expo workflow need a config plugin, or a hand-edited `shortcuts.xml` that an `expo prebuild` could overwrite? (`android/` is committed, but the MainActivity note shows prebuild regressions are a real risk.)
- Does Android cap this at four shortcuts, and does the user's quick-action order map onto that cleanly?
- Do users who log often already use the widget, which would make this redundant for them?

## Cost estimate
About 2–3 days: manifest and shortcuts resource, deep-link wiring, 9-locale labels, and a device check.
