# Away mode (pause nudges)

## What this is
A per-user pause (7 / 14 / 30 day presets, or resume) that silences the user's own logging nudges until the end of a chosen UTC day.

## Entry points
- `apps/api/src/modules/notifications/nudge-pause.util.ts` (`PAUSABLE_NOTIFICATION_TYPES`, `shouldSuppressNudge`, `parsePauseDate`)
- `apps/api/src/modules/notifications/notifications.service.ts` (`sendToUser`, `sendToUsers`, `releaseHeldPushes`)
- `apps/api/src/modules/gamification/tracking-gap-reminder.cron.ts`
- `apps/api/src/modules/users/users.service.ts` (`updateNotificationPreferences`)
- `apps/mobile/src/components/settings/notifications/NotificationsSettings.tsx`

## Key concepts
`User.nudgesPausedUntil` (end of the last paused UTC day, null = off). Preferences API exposes it as `YYYY-MM-DD`. Pausable types: tracking gap, activation nudge, monthly wrapped, month-end close-out.

## Invariants
- Only the four logging-nudge types are ever suppressed; security, due-bill, budget, shared-activity and untyped pushes must never be added to the set.
- One narrower skip lives outside the set: `DebtReminderCron` drops its own 7/30 day overdue repeats for a paused user ([debt-reminders](debt-reminders.md)). Due-date debt reminders still arrive.
- A paused push is dropped, never held: queuing it for quiet hours would release a burst after the pause.
- The pause is enforced server-side in the central send path, so every cron and caller honours it without its own check.

## Known gaps
Streak is not protected for the paused range; no welcome-back card; analytics averages are unchanged; bots ignore it; presets are 7/14/30 days (no custom date picker).

## History
ABA-988.
