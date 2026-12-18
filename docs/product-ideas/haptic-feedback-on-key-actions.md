---
id: haptic-feedback-on-key-actions
title: 'Subtle haptic feedback on saving, deleting and crossing a budget, with a Settings toggle'
status: building
priority: P3
created_at: 2026-12-18
jira_ticket:
orchestration_run: 21cd3d20-bfa5-40fb-8193-b3f27f6efc28
---

# Subtle haptic feedback on saving, deleting and crossing a budget, with a Settings toggle

## User story
As a user who logs expenses many times a day, I want a light tap when an expense saves or a budget limit is crossed, so that I know the action registered without looking at a toast.

## Value hypothesis
`expo-haptics` is used in exactly one place, the tab bar press. Logging is the app's most repeated action, and a confirmation tap makes a fast "amount, category, save" flow feel certain, especially for voice or one-handed use. A toggle respects users who dislike vibration or save battery.

## Sketch
- A `haptics.ts` wrapper with `success()`, `warning()` and `selection()` that no-ops on web and when the setting is off.
- `success` on expense/income save and goal contribution; `warning` when a save pushes a category past 100% of budget; `selection` on category pick and swipe actions.
- Settings → Appearance toggle "Haptic feedback" (default on), stored locally.
- Replace the direct `Haptics` import in the tab layout with the wrapper so the toggle applies everywhere.

## Open questions
- Does the vibration on cheap Android devices feel harsh? Might default to off there.
- Should it follow the OS "touch feedback" setting instead of adding our own?

## Cost estimate
About 1-2 days: a wrapper, five call sites, a setting and 11 locale strings.
