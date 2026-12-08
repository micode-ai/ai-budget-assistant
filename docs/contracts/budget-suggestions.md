# Contract: budget suggestions from spending history

**`GET /budgets/suggestions`** (JwtAuthGuard + AccountContextGuard, read-only, free on every tier). Declared BEFORE `@Get(':id')`.
Response `BudgetSuggestionsResponse`:
`{ eligible: boolean, currencyCode: string, monthsWithData: number, suggestions: BudgetSuggestion[] }`
`BudgetSuggestion = { categoryId: string, categoryName: string, amount: number, monthsWithSpend: number, alreadyBudgeted: boolean }`.
`eligible` is false (and `suggestions` empty) when fewer than 2 of the last 3 complete financial months have spend.

**Pure `buildBudgetSuggestions(monthly: Map<categoryId, number[3]>, names)`** in `apps/api/src/common/utils/budget-suggestions.ts` (API-only; mobile receives the finished list, so there is no mirror): median of the 3 monthly totals, skipped when spend exists in < 2 months or the rounded median is 0; sorted by amount desc. `roundFriendly(n)` rounds to a step by magnitude.

**Attribution** goes through `attributeToCategories` (splits decide), skips `isPlanned`, deleted rows and `EXCLUDE_SPLIT_RECEIVABLE`, nets nothing (refunds ignored: a conservative simplification).

**Client**: confirm creates one monthly budget per ticked row via `budgetStore.createBudget` (name = category name, single allocation, `amount` = edited value). The endpoint never writes.

**Invariants**: current month excluded; no currency conversion; never updates or duplicates a category that already has an active monthly allocation; viewers do not see the entry point.
