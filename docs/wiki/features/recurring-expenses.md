# Recurring expenses

*Hub: [api](../api.md) · related: [subscription-manager](subscription-manager.md),
[safe-to-spend](safe-to-spend.md)*

## What this is

An expense the user marks "Repeat" (weekly, monthly or yearly) starts a series of EXPECTED
payments. Since ABA-945 nothing is booked automatically: on the due date a daily cron sends a
"time to pay" push, the [bills checklist](bills-checklist.md) shows the occurrence as due with a
**Record** action, and the occurrence counts as paid as soon as a real payment arrives — recorded
from the push or the checklist, captured from a bank notification, imported, or typed by hand —
at any amount. Distinct from the [subscription manager](subscription-manager.md), whose renewals
still auto-book because their price is fixed.

## Entry points

- `apps/api/src/modules/expenses/expense-recurring.cron.ts` — `ExpenseRecurringCron`,
  `@Cron('0 8 * * *')`, `addPeriod`, `fetchRecurringPage`
- `apps/api/src/modules/expenses/expenses.controller.ts` — `PATCH /expenses/:id/stop-recurring`
  → `ExpensesService.stopRecurring`
- `apps/mobile/src/hooks/useRecurringExpenseFields.ts` +
  `apps/mobile/src/components/expenses/RecurringExpenseFields.tsx` — the Repeat toggle and period
  chips, rendered by `src/components/expenses/create/ExpenseCreateForm.tsx` (new expense) and by
  `src/components/expenses/detail/ExpenseDetailsCard.tsx` (start a series on an existing expense)
- `apps/mobile/src/features/dashboard/attentionActions.ts` — the "mark as recurring" action on an
  anomaly `recurring_suggestion` alert
- `apps/mobile/src/components/expenses/detail/RecurringSeriesBanner.tsx` — the "Part of a recurring
  series" banner and its Stop Recurring button (`expenseStore.stopRecurringExpense`), shared by the
  phone route `app/expense/[id].tsx` and the desktop `ExpenseDialog.tsx` (view mode) since ABA-946
- The list mark and filter (ABA-946): a repeat icon on recurring rows in `ExpenseListItem.tsx` and
  `desktop/TransactionTable.tsx`; `filters.recurringOnly` in `expenseStore`, toggled from
  `ClearedBar.tsx`, the phone's `ExpenseFilterSheet.tsx` and the desktop `FacetRail.tsx`
- `apps/mobile/src/components/settings/notifications/NotificationsSettings.tsx` — the preference
  toggle

## Key concepts

**A series is a `recurringId`.** Starting a series — from the create form, from the edit card, or
from the mark-as-recurring alert action — sets `isRecurring: true`, a `recurringId` UUID generated
**on the client** (`generateUUID()`; `UpdateExpenseDto.recurringId` accepts it) and
`recurringPeriod`, through the ordinary create or `PATCH /expenses/:id`. Every clone carries the
same `recurringId`.

**The cron reminds, it never books (ABA-945).** Streams every `isRecurring` row with a
`recurringId` and period through `paginateById`, keeps the **latest-dated row per `recurringId`** as
the series template, and steps forward from it to the current occurrence (`currentOccurrence`: the
latest `lastDate + k·period <= today`). The template does not move when the bill is paid by a bank
push or an import, hence the stepping. When that occurrence is at most `REMIND_GRACE_DAYS` (3) old
and nothing settles it, one `recurring_expense` push goes out with data
`{ kind: 'recurring_due', expenseRecurringId, recurringPeriod, dueDate }`. The period is passed as
the enum value and localised through `RECURRING_PERIOD_LABELS` in `notification-i18n.ts`.

**Settled** = an expense of the same series (the app's **Record** reuses the `recurringId`), or any
expense whose merchant or description matches the series name (`namesMatch` from
`insights/bills-checklist.util.ts`) at any amount, dated no earlier than `EARLY_PAY_DAYS` (10)
before the due date. The bills checklist uses the same rule.

**Record.** The checklist row (`recordPrefill` on `BillChecklistItem`: the last instance's amount in
its own currency, description, merchant, category, series id and period) and the push both open the
create form prefilled and attached to the series. Recording makes the new row the template, so the
next due date is counted from the day it was recorded.

**Stopping.** `stopRecurring` resolves the expense by `id` or `clientId`, sets `isRecurring: false`
and bumps `syncVersion`. History is preserved; nothing is deleted.

**Preference.** `User.notifyRecurringExpenses` (default `true`) is checked inside `sendToUser`; it
suppresses the reminder. Exposed as `recurringExpenses` on
`GET/PATCH /users/me/notification-preferences`.

**Expense-only list flags hide incomes on desktop.** "Unchecked only" and "Recurring only" can be
true of an expense only, so with either on the desktop ledger drops its income rows; "Clear all"
resets both flags.

## Invariants

**Latest-date wins, compared per row.** Pagination is by `id`, not date, so the template is chosen by
comparing `date` across all rows of the series — "first seen wins" (correct under the old global
`orderBy: date desc`) would now pick an arbitrary instance as the template.

**Never re-roll an existing series' `recurringId`.** The edit card offers the Repeat toggle only
on an expense that is not already recurring, and the alert action tags only the triggering expense,
never its earlier occurrences — the cron clones forward from the latest row regardless of history.

**Never book an expense from the cron.** A clone with last period's amount ticked the bills
checklist before anything was paid, logged variable bills with the wrong amount, and doubled the
bank-push or imported payment of the same bill. All existing series moved to reminders in ABA-945;
subscriptions keep auto-booking.

**One push per occurrence.** Deduplicated with `CacheService.setIfAbsent` on
`recurring-due:{recurringId}:{YYYY-MM-DD}` (40-day TTL). A Redis outage returns `false` and SKIPS the
push — a missed reminder costs a glance, one repeated every morning costs the user's trust.

**An E2EE template never reaches the push text or the prefill** (`encryptedPayload` set → no
description or merchant).

**One failed series must not stop the run.** Each series is in its own `try`, logged and skipped.

**Stopping recurrence stops the whole series.** `stopRecurring` clears `isRecurring` on every live
row sharing the `recurringId` in the account, not only the row it was pressed on — the cron picks
its template among rows still recurring, so stopping just the newest instance handed it an older,
already-due copy and the series kept cloning (fixed in ABA-626, pinned by a cron-level test that
now asserts no reminder is sent).

**The push never shows the raw period.** Pass `recurringPeriod` as the `RecurringPeriod` union and
let `notification-i18n.ts` label it; a pre-label alias once sent the English word to every language
(ABA-861, pinned by `notification-i18n.spec.ts`).

## Known gaps

- No stable anchor day: a late **Record** moves the next due date to the day it was recorded.
- A bank-push or imported payment that settles an occurrence is not linked into the series; only the
  name match ties them.
- The cash-flow forecast (`recurringOccurrences`) counts only occurrences after today, so a due,
  unpaid occurrence is in neither the forecast nor spending until it is paid.
- "Today" and the due-date arithmetic use the server clock, not `user.timezone`.

## History

ABA-457 (paginated, latest-date-wins dedup) ·
ABA-477 (the create-screen sub-form split) · ABA-532 (mark-as-recurring from the alert) ·
ABA-615 (start a series from the edit card) · ABA-861 (localised period in the push) ·
[ABA-945](https://github.com/micode-ai/ai-budget-assistant/issues/985) (remind instead of auto-logging; tick on the real payment at any amount) ·
[ABA-946](https://github.com/micode-ai/ai-budget-assistant/issues/986) (list icon, "Recurring only" filter, series banner on desktop).
