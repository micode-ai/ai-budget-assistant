# Month-end close-out checklist

*Hub: [analytics-insights](../analytics-insights.md) · related: [budgets](budgets.md), [recurring-expenses](recurring-expenses.md), [anomaly-alerts](anomaly-alerts.md)*

## What this is

A short guided checklist for the last days of a (financial) month: live counts of data gaps, each row
opening the existing screen that fixes it. A push two days before the period ends opens it. It exists
so reports and the budget summary are built on tidy data, and it stays silent for accounts that are already tidy.

## Entry points

- `apps/api/src/modules/close-out/close-out.service.ts` — `CloseOutService.getChecklist`, the counts
- `apps/api/src/modules/close-out/close-out.util.ts` — period maths (`closeOutPeriod`) and `countMissingRecurring`
- `apps/api/src/modules/close-out/close-out.cron.ts` — `CloseOutCron`, the daily 09:30 UTC push
- `apps/api/src/modules/close-out/close-out.controller.ts` — `GET /close-out`
- `packages/shared-types/src/dto/close-out.ts` — `CloseOutChecklist`
- Mobile: `apps/mobile/app/close-out/index.tsx`, `alertsApi.getCloseOutChecklist`, the `month_end_closeout` case in `src/services/notifications.ts`

## Key concepts

Steps: `uncategorized` (no category), `duplicates` (groups of rows sharing date, amount, currency and
payee), `recurring_missing` (a monthly series whose next date falls in this period with no instance yet).
Counts exclude deleted, planned, split-receivable, debt and E2EE rows. The cron fires when `daysLeft === 2`,
only if some count is above zero, once per period (`closeout:{userId}:{periodStart}` in `InsightNotificationLedger`).
Preference `notifyMonthEndCloseout`; `NotificationsService` holds the push during quiet hours.

How it differs from its neighbours: the tracking-gap reminder says "you stopped logging", an anomaly alert
says "this one charge is odd", close-out says "the data you logged has gaps", once a month.

## Invariants

- The push never fires for a clean account: an empty checklist is the "no nagging" guarantee.
- Period maths go through `common/utils/financial-month.ts`; the cron groups by the default account's anchor.
- The screen re-counts on focus; a row ticks off from the server number, never from local state.

## Known gaps

- Wallet balance mismatch and unsplit receipts are not steps: no server-side number to compare, no clean definition.
- Duplicates and recurring rows open the transactions tab, not a filtered view.
- No dedicated desktop layout; the screen is a width-capped column.

## History

- [ABA-881](https://github.com/micode-ai/ai-budget-assistant/issues/921) — first version.
