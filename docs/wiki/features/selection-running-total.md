# Selection running total

*Hub: [mobile-app](../mobile-app.md) · related: [expense-bulk-operations](expense-bulk-operations.md),
[desktop-transactions-screen](desktop-transactions-screen.md)*

## What this is

In the Expenses tab's multi-select mode (phone header, desktop `BulkActionBar`) the combined
amount of the selected expenses is shown beside the count; tapping it copies the figure. Client-only,
no migration.

## Entry points

- `apps/mobile/src/features/expenses/selectionTotal.ts` — pure `summariseSelection`, `formatSelectionTotal`
- `apps/mobile/src/components/expenses/SelectionTotalChip.tsx` — figure + copy
- Wired in `ExpensesMobile.tsx` (header) and `desktop/ExpensesDesktop.tsx` (first child of the bar)

## Invariants

- **Never a raw cross-currency sum.** Rows in another currency are converted with the store rates and
  flag the figure `≈`; a row with no rate is skipped (and flags `≈`), not added unconverted — unlike
  `convertAmount`, which returns the raw amount on a missing rate.
- **Split-receivable rows add nothing** (same rule as `filterConsumption`); **debt rows count** —
  `isDebt` is never a filter.
- **Multi-select holds expenses only**, so there is no received line; the total is always the sum of
  exactly what is selected, so "Select all" has no pagination caveat. Desktop sums the facet-visible
  rows only (the selection is trimmed to them).

## Known gaps

- Conversion uses today's rates, not the rate on each transaction's date.

## History

ABA-960.
