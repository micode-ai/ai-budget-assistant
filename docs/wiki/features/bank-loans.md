# Bank loans and mortgages

*Hub: [api](../api.md) · related: [insurance-policies](insurance-policies.md), [private-expense](private-expense.md)*

## What this is
A bank loan entered once: what is left, interest paid, the payoff date and what overpaying would save.
Separate from informal debts (`isDebt` rows) and instalment plans.

## Entry points
- `apps/api/src/modules/loans/` — CRUD and payment matching
- `apps/mobile/src/features/loans/amortization.ts` — all the maths
- `apps/mobile/app/loans/`, `apps/mobile/src/components/loans/`, `apps/mobile/src/stores/loanStore.ts`
- Contracts: `docs/contracts/loan-and-mortgage-schedule.md`, `docs/contracts/loan-interest-rate-change-history.md`,
  `docs/contracts/record-loan-overpayment.md`

## Key concepts
**Only the terms are stored.** The device computes the schedule, so there is no API twin of the maths.

**True-up.** The schedule is an estimate. `balanceOverride` + `balanceAsOf` keep the history and
re-amortise the bank's balance over the remaining term; past the term it is one instalment after that date.

**Rate changes** are a JSON list on the loan (`rateChanges`), not a table: only the device reads inside
it. The schedule is walked month by month; a change applies from the first instalment dated after it
(no daily proration) and keeps either the term or the instalment. Changes before a true-up shape the
history, later ones apply to the bank's balance.

**Recorded overpayments** are a second JSON list (`overpayments`), applied like a rate change: the
balance drops and the next instalment is computed on it, keeping the term or the instalment. No daily
proration; the bank-balance true-up corrects for how a bank really booked it.

**Payment matching is server-side** because SQLite is empty on web: expenses in the loan's currency whose
merchant or description contains `matchText`. A match only ticks a row, it never changes the balance.

## Invariants
- `balanceOverride` and `balanceAsOf` are set and cleared together.
- `annualRate` is the rate the loan STARTED with, not the current one; the current rate is that of the
  coming schedule row. Anything new that needs a rate reads the row, or past instalments get rewritten.
- A PATCH replaces the whole `rateChanges` list; omitting it keeps it, so an older app cannot erase it.
- Keeping the instalment falls back to keeping the term when the instalment would not cover the
  interest; otherwise the balance grows and the loan never ends.
- A PATCH replaces the whole `overpayments` list too; omitting it keeps it.
- On one date the order is rate change, overpayment, true-up: the bank's balance already contains the
  payment, so it is never taken off twice.
- The saving ignores a true-up dated on or after the first overpayment. Keeping it would put the paid
  money into the "without" schedule and show a saving of zero.
- An overpayment never ticks an instalment: its linked expense is left out of `payments`, or without a
  link one payment of exactly that amount within 3 days.
- A loan is shown in its own currency and never converted.
- Loan amounts are read with `parseLoanNumber`, not `parseAmount`: the latter reads "250 000" as 250.
- Matching filters on `merchant`/`description` through Prisma, so the private-expense middleware keeps
  other members' private rows out. Do not move it to raw SQL.

## Known gaps
- Online only, no SQLite cache.
- A rate overwritten in the edit form before rate changes existed stays as the starting rate until
  the user restores it.
- No reminder when a fixed-rate period ends.
- An early repayment fee is not recorded, so the saving is before fees.
- One expense that paid the instalment and the extra together cannot be linked (amounts must be equal).
- Not in reminders, AI or bots, net worth, cash-flow forecast or per-account backup (the full export has it).

## History
[ABA-1006](https://github.com/micode-ai/ai-budget-assistant/issues/1049) built it (idea `loan-and-mortgage-schedule`).
[ABA-1015](https://github.com/micode-ai/ai-budget-assistant/issues/1058) added dated rate changes (idea `loan-interest-rate-change-history`).
[ABA-1034](https://github.com/micode-ai/ai-budget-assistant/issues/1077) added recorded overpayments (idea `record-loan-overpayment`).
