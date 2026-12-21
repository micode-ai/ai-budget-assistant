# Contract: statement import ticks matched expenses (builds on `transaction-cleared-mark.md`)

## API
- `ImportRow.matchedExpenseId?: string` — set by `/import/bank/preview` on an `alreadyImported`
  expense row whose existing expense can be ticked: same account, not deleted, not planned, not cash,
  not already checked. Matched by `externalRef`, else by date + amount + currency, one-to-one.
  Within one key an already-checked entry absorbs a line first, a cash/planned one last.
- `/import/bank/commit` body: `markCleared?: boolean`, `confirmedExpenseIds?: string[]`.
  Only `markCleared === true` changes anything (older clients import unchecked, as before): inserted
  expense rows get `isCleared`, and the listed expenses are ticked, filtered again by account /
  deleted / planned / cash, with `syncVersion` bumped.
- Response: `checkedExpenses: number` (existing entries ticked). `batchId` is absent when the commit
  inserted nothing (confirm-only).

## Client
- `features/import/statementCheck.ts` (pure): `confirmableIds(rows)`, `statementRange(rows)`.
- `ExpenseFilters.statementRange?: { from, to }` (ISO dates, inclusive): overrides the period and
  hides cash and planned rows. Any `setFilters({ dateRange })` clears it.
