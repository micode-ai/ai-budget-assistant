# Contract: a budget limit for one period

`Budget.amount` stays the base limit. An override replaces it for one period window only.

## Data

Table `budget_period_overrides` (Prisma `BudgetPeriodOverride`), cascade-deleted with its budget.

| Field | Meaning |
|---|---|
| `budgetId`, `periodStart` (date) | unique together; `periodStart` is the first day of the window it was set for |
| `period` | the budget's period type at that time; a row of another type is ignored |
| `amount` | the limit for that window, > 0 |
| `note` | optional, up to 200 characters |

It has no sync entity of its own: rows travel as `periodOverrides` inside every budget
(`GET /budgets`, `GET /budgets/:id`), and a write bumps the budget's `syncVersion`.
The phone caches them in `budgets.period_overrides` (JSON text).

## Resolution (twin pair: `budget-period-limit`)

`apps/api/src/common/utils/budget-period-limit.ts` = `packages/shared-utils/src/formatting/budget-period-limit.ts`.

- `findPeriodOverride(budget, periodStart, periodEnd)`: the row of the budget's period type whose
  `periodStart` date falls inside the window; the latest one if a moved financial month put two there.
- `resolvePeriodLimit(...)`: that row's amount, else `budget.amount`.
- `resolveAllocationLimit(...)`: a budget with exactly one allocation equal to the base follows the
  period limit; several allocations are not changed.

Every comparison of spend with a limit uses the resolved value, never `budget.amount`.
Progress returns it as `limit`, beside `periodOverride`.

## HTTP

- `PUT /budgets/:id/period-limits/:periodStart` `{ amount, note? }` creates or replaces.
- `DELETE /budgets/:id/period-limits/:periodStart` removes; removing a missing one succeeds.

Both are viewer-blocked, resolve `:id` as server id or `clientId`, and return the budget with its
`periodOverrides`. `PUT` answers 400 when: the budget is `custom`; `periodStart` is not the first day
of the current or the next window (one day of timezone slack); the account is at
`encryptionTier >= 2` (a readable amount would sit beside an encrypted one); a `note` is sent on
tier 1.

## Changes to the budget or account

Turning encryption on deletes the account's overrides at tier 2 and nulls their notes at tier 1.
Changing a budget's `currencyCode` deletes its overrides.

## Alerts

After a write, an already-recorded threshold alert of that window that the recorded spend no longer
reaches under the new limit is deleted, so it can fire again. Alerts still reached are kept.

## History

Each entry of `GET /budgets/:id/history` carries `limit` (resolved), `baseLimit`, `isAdjusted`, `note`.

## Client

`budgetStore.setPeriodLimit(id, periodStart, amount, note?)` / `removePeriodLimit(id, periodStart)`:
online-only (budget edits have no offline queue), throws on failure, then stores the server's rows.
