# Worth it? rating

*Hub: [analytics-insights](../analytics-insights.md) · related: [expenses-service](expenses-service.md),
[deposit-and-discount-totals](deposit-and-discount-totals.md)*

## What this is

A one-tap reflective rating on a past purchase — worth it / not worth it — and the aggregate that
shows which categories and merchants the user regrets. No AI, no new tier gate. ABA-875.

## Entry points

- `Expense.worthIt Boolean?` (`worth_it`), migration `20261201100000_add_expense_worth_it`
- `apps/api/src/modules/expenses/expense-worth-it.service.ts` + `expense-worth-it.util.ts`
  (`buildWorthItSummary`, pure)
- `GET /expenses/worth-it/summary`, `GET /expenses/worth-it/check-in` — `expenses.controller.ts`
- Mobile: SQLite `expenses.worth_it` (0/1/NULL), `expenseRepository.ts`,
  `expensesApi.getWorthItSummary` / `getWorthItCheckIn`

## Invariants

- **`worthIt` must be written at all three `ExpensesService` write sites** (create, the upsert's
  update branch, `update()`) and listed in `findAll`'s explicit `select` — same trap as
  `depositAmount`. `null` on update clears the rating; `undefined` leaves it.
- **Plaintext even on E2EE rows.** It is a 1-bit flag, and the regret aggregation must run on the
  server. Do not move it into the encrypted payload.
- **Never sum across currencies** — the currency is part of the bucket identity.
- Planned, debt and split-receivable rows are not purchases and are excluded from both reads.
- Both routes are declared BEFORE `@Get(':id')`.
- Merchant buckets key on `merchant.trim().toLowerCase()`, like merchant rules.

## Not built yet

Detail-screen toggle, the weekly check-in card and the Analytics "Worth it" card (phone + desktop
web, 11 locales), the chat tool ("what did I regret last month?"), and the suggested reduction
target for the highest-regret category. The check-in is deliberately NOT a dashboard widget yet —
the dashboard is dense by design.
