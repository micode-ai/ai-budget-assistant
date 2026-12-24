---
id: expenses-service-second-regrowth
title: 'expenses.service.ts is back to 1,319 lines; receipts and line items are separable'
status: closed
priority: P2
module: 'apps/api'
created_at: 2026-12-24
orchestration_run: ee868a10-70e9-4ad7-bd4b-cb63bb23ea74
---

# expenses.service.ts is back to 1,319 lines; receipts and line items are separable

## What's wrong
`apps/api/src/modules/expenses/expenses.service.ts` is 1,319 lines. It was last reduced to 952 (see `expenses-service-regrowth-after-split.md`). Two self-contained groups sit inside it: line items (`applyItemEditAmount` to `removeItem`, about lines 845-1000) and the receipt vault and images (`listReceipts` to `writeReceiptParts`, about lines 1000-1240). About 30 commits touched the file in the last three months.

## Why it matters
It is one of the most frequently changed files in the API. Unrelated work (receipt storage, item discounts, expense create and update) collides in one class, and its constructor and spec grow with each.

## Proposed fix
- Move the receipt vault and image methods into an `ExpenseReceiptsService`.
- Move the line-item CRUD and its amount and discount recalculation into an `ExpenseItemsService`.
- Point the controller at the new services; keep the `(accountId, ...)` signatures and account filters unchanged.
- Move the matching tests into one spec per service and update `docs/wiki/features/expenses-service.md`.

## Files involved
- `apps/api/src/modules/expenses/expenses.service.ts`
- `apps/api/src/modules/expenses/expenses.controller.ts`
- `apps/api/src/modules/expenses/expenses.module.ts`

## Progress

### 2026-12-24 — run ee868a10-70e9-4ad7-bd4b-cb63bb23ea74

Done in [ABA-1028](https://github.com/micode-ai/ai-budget-assistant/issues/1071): `ExpenseReceiptsService` and `ExpenseItemsService` split out; `expenses.service.ts` is 776 lines. Nothing left.
