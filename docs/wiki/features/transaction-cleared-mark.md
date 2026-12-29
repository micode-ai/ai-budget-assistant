# Transaction cleared mark

## What this is
A tick on an expense meaning "I matched this with my bank". The list shows "N of M checked", an "Unchecked only" filter acts as a review inbox, and a bulk action ticks everything shown.

## Entry points
- `apps/api/src/modules/expenses/expense-bulk.service.ts` — `markCleared`; route `PATCH /expenses/cleared` in `expenses.controller.ts`.
- `apps/mobile/src/features/expenses/clearedMark.ts` — pure counter and `uncheckedIds` helpers.
- `apps/mobile/src/features/expenses/useClearedControls.ts` (counter, bulk tick, statement dates), drawn by `apps/mobile/src/components/expenses/ClearedBar.tsx` on desktop and `ExpenseFilterBar.tsx` on the phone, the tick in `ExpenseListItem.tsx`, the toggle in `desktop/RowContextMenu.tsx`.
- `expenseStore.markCleared` and the `uncheckedOnly` filter; the pull and the create push in `stores/expenseSync.ts`.

## Key concepts
`Expense.isCleared` (default false) rides the normal create/update DTO, so the offline queue carries it: the create push in `syncPendingExpenses` sends it, and the pull maps it back. Plaintext even on E2EE rows. Planned expenses are neither counted nor ticked by the bulk call.

The bulk call sends the **ids of the rows the user saw** (server PK or local id, resolved as `OR:[{id},{clientId}]`), never a date bound. The list is usually filtered by category, search or period, and a "everything up to date X" update would tick rows of every other category and month that nobody compared with the bank — the first draft did exactly that.

## Invariants
- The column must be written at all three `ExpensesService` write sites and listed in `findAll`'s `select`, or it is silently dropped.
- `PATCH /expenses/cleared` is declared before `:id` and scoped to `req.accountId`; viewers are blocked.
- The bulk call bumps `syncVersion`.
- The pull must map `isCleared` (and `worthIt`) onto the built expense: `upsertExpense` writes both columns from that object, so an omitted field resets every local tick or rating on each pull. `worthIt` had been reset this way since ABA-875; fixed together with this.

## Ticking from a bank statement (ABA-999)

The bank import preview returns `matchedExpenseId` on a matched expense row, and the commit ticks those
entries and the inserted rows when `markCleared` is true. Matching lives in
[bank-statement-import](bank-statement-import.md). On the client:
`apps/mobile/src/features/import/statementCheck.ts` (pure), `ImportCheckedCard` (preview),
`StatementCheckCard` (report), `openStatementLeftovers`, and `ExpenseFilters.statementRange`, which
overrides the period, hides cash and planned rows, is cleared by choosing any period, and shows as a
removable chip in `ClearedBar` (phone: `ExpenseFilterBar`). The bar stays visible while it is set, even with nothing to list.

## Known gaps
Expenses only (no incomes); the bulk tick ticks the shown rows, with no date picker.

## History
[ABA-944](https://github.com/micode-ai/ai-budget-assistant/issues/984) · [ABA-999](https://github.com/micode-ai/ai-budget-assistant/issues/1042) (ticked from a statement).
