# Contract: tip and service charge

**Data** — `Expense.tipAmount` (`Decimal(12,2)` NULL, column `tip_amount`; mobile SQLite `tip_amount REAL`).
It is the part of `Expense.amount` that was a tip or service charge. `amount` is always the total paid
(bill + tip), so no existing sum, budget or balance changes. NULL and 0 both mean "no tip"; the form
never sends 0.

**API** — `CreateExpenseDto.tipAmount?` / `UpdateExpenseDto.tipAmount?` (`@IsOptional @IsNumber @Min(0)`).
It must be written at all three `ExpensesService` write sites (create, upsert update branch, `update()`)
and listed in `findAll`'s explicit `select` (same trap as `depositAmount`). Backup restore carries it.

**Mobile pure module** — `features/expenses/tip.ts`: `tipFromPercent(bill, pct)`, `activeTipPercent(bill, tip)`,
`applyTip(bill, tip) -> { amount, tipAmount | undefined }`. `TIP_PERCENT_CHIPS = [5, 10, 15, 20]`.

**UI** — `components/expenses/create/TipField.tsx` is presentational; `ExpenseCreateForm` owns the text and
calls `applyTip` at submit. Chips are disabled while the bill is empty; tapping the active chip clears the tip.
Analytics `AnalyticsSummary.totalTipsPaid` feeds a non-tappable "Tips" Quick Insights card.

**Invariants** — the tip is never added on top of `amount` a second time (`amount` already includes it);
a tip without a valid bill is ignored; the API never imports shared-utils at runtime; no tip is ever
inferred by the server — only a value the user (or later, a scanned tip line) supplied.
**Not yet** — OCR prefill, proportional tip in bill splitting, tips drill-down endpoint, chat tool.
