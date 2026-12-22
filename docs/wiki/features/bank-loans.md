# Bank loans and mortgages

*Hub: [api](../api.md) · related: [insurance-policies](insurance-policies.md), [private-expense](private-expense.md)*

## What this is
A bank loan entered once: what is left, interest paid, the payoff date and what overpaying would save.
Separate from informal debts (`isDebt` rows) and instalment plans.

## Entry points
- `apps/api/src/modules/loans/` — CRUD and payment matching
- `apps/mobile/src/features/loans/amortization.ts` — all the maths
- `apps/mobile/app/loans/`, `apps/mobile/src/components/loans/`, `apps/mobile/src/stores/loanStore.ts`
- Contract: `docs/contracts/loan-and-mortgage-schedule.md`

## Key concepts
**Only the terms are stored.** The device computes the schedule, so there is no API twin of the maths.

**True-up.** The schedule is an estimate. `balanceOverride` + `balanceAsOf` keep the history and
re-amortise the bank's balance over the remaining term; past the term it is one instalment after that date.

**Payment matching is server-side** because SQLite is empty on web: expenses in the loan's currency whose
merchant or description contains `matchText`. A match only ticks a row, it never changes the balance.

## Invariants
- `balanceOverride` and `balanceAsOf` are set and cleared together.
- A loan is shown in its own currency and never converted.
- Loan amounts are read with `parseLoanNumber`, not `parseAmount`: the latter reads "250 000" as 250.
- Matching filters on `merchant`/`description` through Prisma, so the private-expense middleware keeps
  other members' private rows out. Do not move it to raw SQL.

## Known gaps
- Online only, no SQLite cache.
- One current rate: after a rate change, rows before the true-up date use the new rate too.
- An overpayment made with the same payment text can tick the neighbouring instalment.
- Not in reminders, AI or bots, net worth, cash-flow forecast or per-account backup (the full export has it).

## History
[ABA-1006](https://github.com/micode-ai/ai-budget-assistant/issues/1049) built it (idea `loan-and-mortgage-schedule`).
