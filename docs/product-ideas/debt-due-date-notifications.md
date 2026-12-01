---
id: debt-due-date-notifications
title: 'Push notifications for upcoming and overdue debts'
status: shipped
priority: P2
created_at: 2026-05-21
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/110
orchestration_run: 023ab428-c525-4432-9a9b-cb449e1af258
---

# Push notifications for upcoming and overdue debts

## User story
As a user who tracks money I lent or borrowed, I want to receive a push notification a few days before a debt is due — and again when it becomes overdue — so I don't forget to collect or repay.

## Value hypothesis
The debt module is fully implemented: `debtDueDate`, `status: overdue` computation (`debts.service.ts:27`), lent/borrowed tabs, and overdue filters. The notification infrastructure (`NotificationsService`) already handles budget alerts and shared-account activity. The gap is a single cron job — without it, the overdue badge on the debts screen is the only reminder, and users only see it if they open the app. A timely push notification turns the debt tracker from a passive ledger into an active reminder tool.

## Sketch
- Add a cron job in `DebtsModule` that runs once daily.
- Find all active debts with `debtDueDate` that is 3 days away; send a "Reminder: John owes you $120 — due in 3 days" push notification to the creditor's device.
- Find all debts that became overdue today (due date = yesterday); send an overdue notification.
- Respect the existing `notifyBudgetAlerts` preference (or add a dedicated `notifyDebtReminders` toggle to the notifications settings screen).
- Localise notification strings via the existing notification-i18n pattern.
- Add the `notifyDebtReminders` field to `UserNotificationPreferences` DTO and the settings toggle in `apps/mobile/app/settings/notifications.tsx`.

## Open questions
- Should both parties in a shared debt get notified, or only the creditor?
- What's the right lead time — 1 day / 3 days / configurable?
- Should Telegram/WhatsApp bots also receive these reminders for linked users?

## Cost estimate
2 days: cron job + notification strings in 8 locales + settings toggle.
