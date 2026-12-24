---
id: expense-store-regrowth
title: 'expenseStore.ts regrew to 1,517 lines, about 1,240 of them inside one create() closure'
status: closed
priority: P2
module: 'apps/mobile'
created_at: 2026-12-24
orchestration_run: bb84cb2e-2f20-4cbb-9d8b-27b04fa39b41
---

# expenseStore.ts regrew to 1,517 lines, about 1,240 of them inside one create() closure

## What's wrong
`expense-store-god-class.md` was filed at 1,273 lines and is closed. `apps/mobile/src/stores/expenseStore.ts` is now 1,517 lines, and the `create<ExpenseState>()` closure runs from line 169 to about line 1407, despite `expenseSync.ts` having been split out. Total computation and line-item edit helpers also live at the bottom of the same file (from line 1408). It has 18 `any` usages.

## Why it matters
It changed 21 times in the last three months and sits on the offline-first write path (SQLite first, then the sync queue), where a missed step loses user data. Actions in one closure can only be tested through the whole store.

## Proposed fix
- Split the actions into slices by concern (CRUD, line items, receipts, bulk operations), each in its own module taking `set` and `get`.
- Move `computeExpenseTotalsByCurrency` and `recomputeExpenseTotals` into a pure `expenseTotals.ts`.
- Keep the public store API unchanged, so screens need no edits.
- Type the `any` parameters while moving each slice.

## Files involved
- `apps/mobile/src/stores/expenseStore.ts`
- `apps/mobile/src/stores/expenseSync.ts`

## Progress

### 2026-12-24 — run bb84cb2e-2f20-4cbb-9d8b-27b04fa39b41
Done in ABA-1024 (https://github.com/micode-ai/ai-budget-assistant/issues/1067): actions split into
`expense{Create,Crud,Bulk,Item,Receipt}*.ts` and `expenseSelectors.ts`, pure totals in
`expenseTotals.ts`, `any` annotations removed from the moved code, public store API unchanged.
`recomputeExpenseTotals` stays in the store file because it writes to the store. Nothing left.
