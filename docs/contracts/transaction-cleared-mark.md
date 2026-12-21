# Contract: cleared (checked) mark on expenses

**Field**: `Expense.isCleared: boolean` (Prisma `is_cleared`, default false; SQLite `is_cleared` 0/1). Plaintext even on E2EE rows.
Set by the user via the normal `PATCH /expenses/:id` / create DTO (`isCleared?: boolean`), so the existing offline queue carries it.

**`PATCH /expenses/cleared-through`** (JwtAuthGuard + AccountContextGuard + `ViewerBlockGuard`), declared BEFORE `:id`.
Body `{ through: 'YYYY-MM-DD', cleared?: boolean (default true) }`. Marks every non-deleted, non-planned expense of
`req.accountId` with `date <= through` and `isCleared != cleared`. Returns `{ updated: number }`. Account-scoped; never touches other accounts.

**Pure `clearedProgress(rows)`** (`apps/mobile/src/features/expenses/clearedMark.ts`): `{ checked, total }` over non-planned rows;
`filterUnchecked(rows)`.

**Invariants**: viewers cannot toggle; a planned expense is not counted; imported rows start unchecked unless the import ticks them (`statement-import-auto-check.md`);
the bulk update bumps `syncVersion`.
