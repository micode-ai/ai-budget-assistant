# Recurring expense end date — task plan

Contract: [`docs/contracts/recurring-expense-end-date.md`](../contracts/recurring-expense-end-date.md)

## Decisions on the idea's open questions
- **"N payments" counts due dates, not recorded rows.** A bank push or import settles an occurrence
  without joining the series, so a row count would never reach N.
- **One stored fact**: `recurringEndsOn` (date, inclusive). "After N payments" is turned into a date
  in the client. Readers only ever compare a due date with it.
- **Instalments**: the form shows a one-line hint pointing purchases paid in parts to instalment plans.

## Tasks
- [x] shared-types: `recurringEndsOn` on Expense and sync payload
- [x] shared-utils + API twin: `isWithinSeriesEnd`, `recurringOccurrences(..., endsOn)`, `seriesEndFromCount`
- [x] Prisma column + migration
- [x] API: create/update DTOs, `buildExpenseColumns`, inherit end on a new row of a series, `findAll` select
- [x] API: `PATCH /expenses/:id/recurring-end` (whole series)
- [x] API: cron stops at the end and sends one "series finished" notice with the recorded total
- [x] API: bills checklist, cash-flow forecast, safe-to-spend, upcoming-charges chart, backups
- [x] Mobile: SQLite column, repository, create/sync push/pull, offline safe-to-spend
- [x] Mobile: "Ends" field (create form, edit card), banner text and editing (phone + desktop)
- [x] i18n (11 locales), help docs, wiki
