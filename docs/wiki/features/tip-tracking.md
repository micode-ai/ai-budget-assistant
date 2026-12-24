# Tip tracking

*Hub: [expenses](../index.md) · related: [deposit-and-discount-totals](deposit-and-discount-totals.md)*

## What this is

An optional tip / service charge recorded on its own on an expense (ABA-957). The expense form has a
"Tip" input with 5/10/15/20 % chips; the saved `amount` is bill + tip and `Expense.tipAmount` holds the
tip. The expense detail shows it and Analytics → Quick Insights shows a "Tips" row ("of which").

## Entry points

- `apps/api/prisma/schema.prisma` (`tipAmount`), migration `20261210100000_add_expense_tip_amount`
- `apps/api/src/modules/expenses/expenses.service.ts` — three write sites + `findAll` select
- `apps/mobile/src/features/expenses/tip.ts` — pure helpers; `components/expenses/create/TipField.tsx`
- `apps/mobile/src/db/expenseRepository.ts`, `stores/expenseCreateAction.ts`, `stores/expenseSync.ts`
- `apps/mobile/src/features/analytics/useSummaryAnalytics.ts` — `totalTipsPaid`

## Invariants

- `amount` is the TOTAL; `tipAmount` is an "of which" part. Never add it to a total again.
- Like `depositAmount` it is in neither `ENCRYPTION_FIELDS` tier: a tier-2 account stores it in clear (known gap).
- `tipAmount` must be written at all three `ExpensesService` write sites and be in `findAll`'s `select`.
- Chosen as a column, not a flagged line item: works for manual entries and aggregates trivially.

**`tip.*` keys live in all 11 locales.** ABA-957 shipped `t('tip.label')`/`t('tip.placeholder')`
with no locale entry, so 1.56.0 showed raw keys on the form and the detail screen (i18next falls back
to the key); added in [ABA-969](https://github.com/micode-ai/ai-budget-assistant/issues/1010).

## Known gaps

OCR tip-line prefill, proportional tip in receipt/group splitting, a tappable tips breakdown, a chat tool
and the public API field are not done. The tip row under the amount is the shared
`components/expenses/detail/ExpenseAmountNotes.tsx`, drawn by both the phone route and the desktop
`ExpenseDialog` (ABA-964).
