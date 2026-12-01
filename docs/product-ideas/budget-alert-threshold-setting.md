---
id: budget-alert-threshold-setting
title: 'Configurable budget alert threshold instead of hardcoded 50/80/100%'
status: dropped
priority: P2
created_at: 2026-05-27
jira_ticket:
---

# Configurable budget alert threshold instead of hardcoded 50/80/100%

## User story
As a user with a tight grocery budget, I want to choose at what percentage I get alerted so that I receive a warning with enough time to adjust, not only after I have already blown past 80%.

## Value hypothesis
`BudgetAlertService` fires push notifications at hardcoded 50%, 80%, and 100% thresholds. In `settings/notifications.tsx`, the user sees a single `Budget alerts` toggle — no threshold control. Users who budget conservatively want to know at 70%; users who find the 50% alert too noisy want to suppress early ones. Giving even a simple "warn me when I reach X%" toggle dramatically improves the signal-to-noise ratio of budget notifications and reduces unsubscribes from the feature.

## Sketch
- Add `budgetAlertThreshold: Int @default(80)` to the `User` Prisma model (valid values 50–95, step 5).
- Update `BudgetAlertService.checkBudgetThresholds`: replace the hardcoded `THRESHOLDS = [50, 80, 100]` array with `[user.budgetAlertThreshold, 100]` (always keep the 100% "exceeded" alert; the single custom threshold replaces the earlier two).
- In `settings/notifications.tsx`, replace the simple `budgetAlerts` toggle with a toggle + threshold picker (segmented control: 50 / 60 / 70 / 75 / 80 / 90 %) shown only when the toggle is on.
- API: extend `UpdateNotificationPreferencesDto` with `budgetAlertThreshold?: number`; backend validates 50–95 range.
- Mobile: update `NotificationPreferencesResponse` in shared-types.

## Open questions
- Should the threshold apply per-budget (stored on the `Budget` record) or globally per-user? Global is simpler and covers 90% of use cases.
- Should we keep the 50% "halfway" alert as an optional second alert, or simplify to one threshold + 100%?
- Does the threshold apply to spending anomaly alerts as well?

## Cost estimate
2–3 days: Prisma migration + service update + DTO change + mobile settings UI.
