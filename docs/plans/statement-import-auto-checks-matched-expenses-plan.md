# Plan: statement import ticks matched expenses as checked

Idea: `docs/product-ideas/statement-import-auto-checks-matched-expenses.md`
Contract: `docs/contracts/statement-import-auto-check.md`

## Decisions on the open questions
- Date + amount + currency is safe enough with a visible count and an off switch. The match stays
  one-to-one, and an already-checked entry absorbs a statement line first, so one bank line never
  confirms two entries.
- The preview carries `matchedExpenseId`; commit receives the ids separately (matched rows are not in
  the payload rows).
- Cash entries are never ticked and are hidden from the leftovers view; planned ones likewise.
- A currency override on the preview invalidates the matches: nothing existing is ticked then.

## Tasks
- [x] shared-types: `matchedExpenseId`, `markCleared`, `confirmedExpenseIds`, `checkedExpenses`
- [x] API: dedup records the matched expense; commit ticks matches and new rows; no empty batch
- [x] API tests
- [x] Client logic: match ids, statement range, leftovers filter (+ tests)
- [x] Preview card with switch, footer works with zero new rows
- [x] Result: alert / report link to the leftovers
- [x] i18n x11, user docs x11, help regeneration
- [x] Wiki, idea status, issue, commit
