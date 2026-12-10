# Plan — running total in multi-select (multi-select-running-total)

Idea: `docs/product-ideas/multi-select-running-total.md`. Contract: `docs/contracts/multi-select-running-total.md`.

## Decisions on the open questions
- Split-receivable rows are EXCLUDED (same rule as every spend total, `filterConsumption`); debt rows COUNT (`isDebt` is never a filter — a cash loan is the outflow).
- Select All sums the rows it selected (the in-memory filtered list); the total is always "sum of what is selected", so no pagination caveat exists.
- Multi-select only ever holds expenses (phone + desktop), so there is no income/received line; the contract keeps the shape open.

## Tasks
- [x] Contract in `docs/contracts/`
- [x] Pure `features/expenses/selectionTotal.ts` + unit test
- [x] `SelectionTotalChip` component (tap to copy)
- [x] Phone header wiring (`ExpensesMobile`)
- [x] Desktop wiring (`ExpensesDesktop` BulkActionBar label)
- [x] i18n `expenses.bulkTotalCopied` / `bulkTotalCopy` in 11 locales
- [x] Wiki page + log, user docs, idea status -> building
