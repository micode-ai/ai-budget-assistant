# Phone transactions screen

*Hub: [mobile-app](../mobile-app.md) · desktop twin: [desktop-transactions-screen](desktop-transactions-screen.md)*

## What this is

The transactions list below 1024px: the Android and iOS app and the mobile browser. The screen exists
for the list, so the controls above it are kept to three rows.

## Entry points

- `apps/mobile/src/components/expenses/ExpensesMobile.tsx` — composition of the pieces in `expenses/mobile/`
- `apps/mobile/src/components/expenses/ExpenseFilterBar.tsx` — Filters button and periods, applied filters, counter and total
- `apps/mobile/src/components/expenses/ExpenseFilterSheet.tsx` — every filter except the period
- `apps/mobile/src/features/expenses/usePaymentFilter.ts`, `useClearedControls.ts` — logic shared with the desktop bars
- `apps/mobile/src/features/expenses/amountSort.ts` — sort by amount, shared with the desktop table
- `apps/mobile/src/features/expenses/merchantBesideTitle.ts` — whether a row repeats its merchant

## Invariants

- **An empty list under filters or a search says "nothing found" and offers to clear them**, on the phone and in the
  desktop table; "no expenses yet" is only for a list nothing but the period narrows. `narrowsExpenses` and
  `clearedExpenseFilters` in `features/expenses/clearFilters.ts` are a pair: a new filter goes into both.
- **A new filter goes into the sheet, never into a new row above the list.** One row per feature had
  grown to six, and fewer than two entries fitted on a phone. The desktop control ships in the same task.
- **A filter set in the sheet also gets a removable chip** in `ExpenseFilterBar`, and is reset by
  `clearAll`: with the controls hidden, the chip is the only sign that the list is narrowed.
- **Fixed dates** (an Analytics slice, an imported statement) show as a chip too; removing it goes back to the month.
- **Sheet sections open in place.** A second `Modal` over the sheet would not open on iOS.
- **The date comes before the merchant** in a row, so a long merchant is cut and the date never is.
- **The sort is an order, not a filter.** It has a chip, but is not counted in `Filters · N`, not undone by
  "Clear filters" and not stored in a [saved view](saved-transaction-views.md). It lasts for the session.
- **Only the drawn list is sorted** (`listedExpenses` / `listedIncomes`); totals, map and selection read the
  store's rows. The list is not paged (every row is in memory), so a sort covers all matches.
- The phone always has a tab and a period, so `isEmptyView` is never true there; `narrowsBeyondPeriod`
  decides whether to offer "Save view".

## History

[ABA-1056](https://github.com/micode-ai/ai-budget-assistant/issues/1099) ·
[ABA-1069](https://github.com/micode-ai/ai-budget-assistant/issues/1112) (sort by amount)
