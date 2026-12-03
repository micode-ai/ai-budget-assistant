# Category merge (delete with reassign)

`POST /categories/:id/merge` moves everything behind a category to another of the same type, then soft-deletes it — the way out of the `DELETE` 409.

## Invariants
- One `$transaction`; nothing is half-moved.
- Budget allocations are **summed** — the merged category keeps the combined limit; `@@unique([budgetId, categoryId])` covers soft-deleted rows, so the target's row is looked up without an `isDeleted` filter.
- A system category is never a source (global rows; repointing would touch other accounts).
- Encrypted rows are refused; the sealed payload carries the old category id.
- Every repoint is scoped by `accountId` (via `expense: { accountId }` for child tables).

## Not done yet
Mobile sheet, desktop dialog, offline queue (reuse `mergeCategoryInto`), undo. Code: `apps/api/src/modules/categories/categories.service.ts` (`merge`).
