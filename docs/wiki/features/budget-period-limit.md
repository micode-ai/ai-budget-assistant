# A budget limit for one period

*Hub: [api](../api.md) · [mobile-app](../mobile-app.md) · related: [budgets](budgets.md)*

## What this is

Raising or lowering a budget's limit for the current or the next period only, with an optional note.
The base `Budget.amount` returns afterwards. Contract:
[budget-period-limit](../../contracts/budget-period-limit.md).

## Entry points

- `apps/api/src/modules/budgets/budgets.service.ts` — `setPeriodLimit`, `removePeriodLimit`
- `apps/api/src/common/utils/budget-period-limit.ts` · mirror
  `packages/shared-utils/src/formatting/budget-period-limit.ts`
- `apps/mobile/src/components/budgets/PeriodLimitCard.tsx` (phone and desktop, inside
  `BudgetDetailView`), `src/features/budgets/periodLimit.ts`,
  `src/stores/budgetPeriodLimitActions.ts`

## Key concepts

Overrides are rows of `budget_period_overrides` with no sync entity: they travel nested in the
budget (`periodOverrides`) and a write bumps the budget's `syncVersion`. A row matches a window when
its day falls inside it and its `period` equals the budget's.

## Invariants

- **Never compare spend with `budget.amount`.** Use `progress.limit`, or `resolvePeriodLimit` with
  the window from `computeBudgetPeriod`. A new reader of a budget's limit that skips this shows the
  base figure next to overridden percentages.
- **Twin pair**: change both copies of `budget-period-limit` together.
- **A lone allocation equal to the base follows the period limit** (`resolveAllocationLimit`);
  without it a single-category budget's category line and category alerts keep the old limit.
- **No readable amount on an encrypted account**: `encryptionTier >= 2` is refused, a note is
  refused from tier 1.
- **A new way to raise an account's encryption tier or change a budget's currency must drop the
  overrides** (`enableAccountEncryption`, `BudgetsService.update`): they have no ciphertext and are
  numbers in the budget's currency.
- **The device's cache is written only from a server answer** (`setBudgetPeriodOverridesInDb`),
  never by the budget upsert.

## Known gaps

- A normal amount edit still rewrites what past periods are measured against.
- Needs a connection to change.
- Per-category limits of a multi-category budget cannot be overridden.
- The "no budget exceeded" achievement (`gamification.service.ts`) reads the base amount; its window
  is the budget's whole life, so no single period applies.
- After a financial-month anchor move, a row follows whichever window contains its day.

## History

[ABA-1066](https://github.com/micode-ai/ai-budget-assistant/issues/1109) — first version.
