# Contract: category merge

`POST /categories/:id/merge` body `{ targetId }` — `JwtAuthGuard + AccountContextGuard + AccountRoleGuard(editor)`.
`:id` and `targetId` accept a server PK or a mobile clientId; resolved PKs are written.

Preconditions (400/404): source and target live and visible to the account; source is account-owned (a system category is global, never a source); different rows; same `type`; no encrypted category or encrypted expense/income/split on the source.

Effects, one `$transaction`: repoint `Expense`, `Income`, `ExpenseCategorySplit`, `ExpenseItem`, `MerchantCategoryRule`, `ProductCategoryRule` (all scoped to the account); `BudgetCategory` summed into the target's live row per budget (revived if soft-deleted, moved if absent); children re-parented to the target (roots if the target is a child); source soft-deleted; chat-cache version bumped.

Response: `{ merged: true, sourceId, targetId, moved: { expenses, incomes, splits, budgetCategories, children } }`.
Not covered in v1: undo, `UserSubscription`/`AnomalyAlert`/`PurchaseRequest`/`InstallmentPlan` category refs (FK stays valid, source is only soft-deleted).
