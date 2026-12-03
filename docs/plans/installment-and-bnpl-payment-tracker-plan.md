# Plan — Installment and BNPL payment tracker

Idea: `docs/product-ideas/installment-and-bnpl-payment-tracker.md`. Contract: `docs/contracts/installments.md`.

## Decisions on the open questions
- **Separate entity, not a Debt subtype.** Debts are one `Expense`/`Income` row with `isDebt`; a schedule needs rows of its own. `InstallmentPlan` + `InstallmentPayment`.
- **Expense is booked per payment**, when the payment is marked paid (date = the day it was paid). Nothing is booked at purchase, so category totals follow cash out the door and nothing is counted twice.
- **Interest and fees: ignored in v1.** The plan total is the sum of the payments; the last payment absorbs the rounding remainder.
- Reminders reuse the debt-reminder push type and copy (`debt_reminder`, `type: 'borrowed'`), so no new i18n in 11 locales or new preference in v1.

## Checklist
- [x] Plan and contract
- [x] shared-types `installment.ts`
- [x] Prisma models + migration (same commit)
- [x] Schedule util (pure, unit-tested)
- [x] `InstallmentsService`: create / list / get / cancel / markPaid / committedBetween
- [x] Controller (`/installments`), viewer-blocked writes
- [x] Daily reminder cron (3 days before, day after overdue)
- [x] Module registered in AppModule
- [x] Unit tests
- [ ] Follow-ups (not in this task): mobile form + Debts card + desktop layout, safe-to-spend subtraction (duplicated API/shared-utils pair), chat tool `create_installment_plan`, cash-flow forecast hook. The API exposes `GET /installments/committed?from&to` for them.
- [x] Wiki page, log line, user doc note
