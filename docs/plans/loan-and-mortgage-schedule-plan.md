# Loan and mortgage schedule — plan

Idea: `docs/product-ideas/loan-and-mortgage-schedule.md` · Contract: `docs/contracts/loan-and-mortgage-schedule.md`

## Decisions (open questions)
- The schedule is an estimate. A "true up to bank balance" action stores the balance and its date; the
  rest of the schedule is re-amortised from it over the remaining term.
- Each loan keeps its own currency and is shown in it. No conversion, so foreign-currency loans work.
- `debt-payoff-planner` is `dropped`, so no integration.
- Online-only CRUD like tracked subscriptions (no SQLite / sync queue) in v1.
- The maths runs only on the device, so no API twin.
- Payment matching runs on the server (SQLite is empty on web).
- Overpayment input is a number field with quick chips, not a slider (works the same on web).

## Checklist
- [x] Contract
- [x] Shared type `Loan`
- [x] Prisma model + migration
- [x] API module `loans` (CRUD + payment matching) + spec
- [x] Data export includes loans
- [x] Mobile: amortisation maths + tests
- [x] Mobile: API client, store, reset on logout
- [x] Mobile: list, form, detail screens; headers; entry points (feature catalog, debts screen)
- [x] i18n (11 locales)
- [x] Verify (typecheck, tests, review)
- [x] Idea status → building
- [x] finish-aba-task: issue, wiki, user docs, commit
