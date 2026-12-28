# Contract: recurring expense end date

## Data
`Expense.recurringEndsOn` — `DATE NULL` (`recurring_ends_on`). Wire: `'YYYY-MM-DD'` or an ISO
date-time on read, `null` = never ends. Inclusive: a due date on that day still counts.
The value belongs to the series; it is written to every live row of it.

## Shared helpers (`cash-flow-dates`, twin API ↔ shared-utils)
- `isWithinSeriesEnd(due: Date, endsOn?: Date | string | null): boolean` — compares calendar days.
- `recurringOccurrences(latest, period, today, until, endsOn?)` — never returns a date past the end.
- `seriesEndFromCount(first: Date, period, steps): Date` — last day covered by the due date `steps`
  periods after `first`: end of that month for monthly/yearly, +3 days for weekly. The slack keeps
  the last payment when a late **Record** shifts the series by a few days.

## API
- `POST /expenses`, `PATCH /expenses/:id`: optional `recurringEndsOn: string | null`.
  On create, `undefined` with a known `recurringId` inherits the series' current value.
- `PATCH /expenses/:id/recurring-end` `{ endsOn: string | null }` → `{ id, recurringEndsOn }`.
  Viewer-blocked; resolves `id` or `clientId`; 400 when the expense is not part of a series.

## Readers
Every place that steps a series forward passes the template's `recurringEndsOn`:
reminder cron, bills checklist, cash-flow forecast, safe-to-spend (server and offline),
upcoming-charges chart. A new reader must do the same.

## Final notice
The cron sends one push when the end lies 1..7 days in the past and the series is still
`isRecurring`: total and number of rows recorded in the series, per currency. Dedup key
`recurring-finished:{recurringId}:{endsOn}`; preference `notifyRecurringExpenses`;
data `{ kind: 'recurring_finished', expenseId }`.

## Mobile
`Expense.recurringEndsOn?: string | null` (`YYYY-MM-DD`), SQLite `recurring_ends_on TEXT`.
Setting it on an existing series is online-only, like Stop Recurring.
