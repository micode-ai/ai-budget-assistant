# Plan: transaction-cleared-mark (ABA-944)

Decision: ride on a NEW nullable-free boolean column `Expense.isCleared` (default false). No existing flag fits
(`isVerified` belongs to other models). Expenses only in v1; incomes later. Template: ABA-875 `worthIt`.
Not too niche: the "Unchecked" filter doubles as a review inbox for auto-captured rows.

- [x] 1. Plan + contract (`docs/contracts/transaction-cleared-mark.md`)
- [x] 2. shared-types: `Expense.isCleared`, Create/Update DTO, `BulkMarkClearedDto`
- [x] 3. Prisma column + migration; DTO fields; the three ExpensesService write sites + findAll select
- [x] 4. API: `PATCH /expenses/cleared-through` (bulk up to date), declared before `:id`; pure util + spec
- [x] 5. Mobile SQLite: column, repository (row/params/update/upsert), client.native migration
- [x] 6. Mobile UI: toggle on list row + detail, "Unchecked only" filter, counter, bulk action (phone + desktop)
- [x] 7. i18n x11, wiki page, log, help docs
- [x] 8. Tests, typecheck, finish-aba-task, commit, idea status -> building
