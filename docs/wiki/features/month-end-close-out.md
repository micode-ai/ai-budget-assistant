# Month-end close-out checklist

*Hub: [analytics-insights](../analytics-insights.md) · related: [budgets](budgets.md), [recurring-expenses](recurring-expenses.md), [anomaly-alerts](anomaly-alerts.md)*

## What this is

A short guided checklist for the last days of a (financial) month: live counts of data gaps, with the
records behind each count listed under its row. A push two days before the period ends opens it. It exists
so reports and the budget summary are built on tidy data, and it stays silent for accounts that are already tidy.

## Entry points

- `apps/api/src/modules/close-out/close-out.service.ts` — `CloseOutService.getChecklist`, the counts
- `apps/api/src/modules/close-out/close-out.util.ts` — period maths (`closeOutPeriod`) and `duplicateGroupKey`
- `apps/api/src/modules/close-out/close-out.cron.ts` — `CloseOutCron`, the daily 09:30 UTC push
- `apps/api/src/modules/close-out/close-out.controller.ts` — `GET /close-out`, `POST /close-out/keep-duplicates` (viewer-blocked)
- `packages/shared-types/src/dto/close-out.ts` — `CloseOutChecklist`
- Mobile: `apps/mobile/app/close-out/index.tsx`, `apps/mobile/src/components/close-out/CloseOutDetails.tsx` (the lists), `alertsApi.getCloseOutChecklist`, the `month_end_closeout` case in `src/services/notifications.ts`

## Key concepts

Steps: `uncategorized` (no category), `duplicates` (groups of rows sharing date, amount, currency and
payee), `recurring_missing` (a recurring series the [bills checklist](bills-checklist.md) does not count as paid this period).
Counts exclude deleted, planned, split-receivable, debt and E2EE rows. The cron fires when `daysLeft === 2`,
only if some count is above zero, once per period (`closeout:{userId}:{periodStart}` in `InsightNotificationLedger`).
Preference `notifyMonthEndCloseout`; `NotificationsService` holds the push during quiet hours.

How it differs from its neighbours: the tracking-gap reminder says "you stopped logging", an anomaly alert
says "this one charge is odd", close-out says "the data you logged has gaps", once a month.

**"Not duplicates."** Identical records are often real (a ticket for each family member), so a group
can be kept. It is stored for the whole account in `insight_notification_log` with type
`closeout_not_duplicate` and a key hashed from the sorted expense ids (no table of its own).

## Invariants

- **A count never appears without its records**: `duplicateGroups` and `missingRecurring` are what `steps` counts. A bare number sent the user to the whole transactions tab with nothing to look for (ABA-1037).
- **Whether a recurring bill is paid is decided by `BillsChecklistService` only.** The old rule here matched on `recurringId` alone, so a bill typed by hand or captured from the bank stayed "not logged" (ABA-1037).
- **The screen does not ask before `currentAccountId` is known** and reloads when it changes. A request without the account header is answered for the default account, which showed another account's clean checklist after a page refresh (ABA-1038).
- **The key of a kept group is its set of expense ids**, so one more identical record is asked about again. Do not purge `closeout_not_duplicate` rows with old push-dedup rows, or kept groups come back.

- The push never fires for a clean account: an empty checklist is the "no nagging" guarantee.
- Period maths go through `common/utils/financial-month.ts`; the cron groups by the default account's anchor.
- The screen re-counts on focus; a row ticks off from the server number, never from local state.

## Known gaps

- Wallet balance mismatch and unsplit receipts are not steps: no server-side number to compare, no clean definition.
- No dedicated desktop layout; the screen is a width-capped column.

## History

- [ABA-881](https://github.com/micode-ai/ai-budget-assistant/issues/921) — first version.
- [ABA-1037](https://github.com/micode-ai/ai-budget-assistant/issues/1080) — lists the records, "Not duplicates", and the bills checklist's paid rule.
