# Instalment / BNPL plans

*Hub: [api](../api.md) · related: [debts](debts.md), [debt-reminders](debt-reminders.md), [safe-to-spend](safe-to-spend.md)*

## What this is

A purchase paid in instalments (Klarna, PayPo, a store 0% plan), recorded once with its schedule so the
user sees what is still owed and when each payment lands. API only so far (ABA-914); the app screens,
safe-to-spend subtraction and the chat tool are follow-ups.

## Entry points

- `apps/api/src/modules/installments/installments.service.ts` — create, list, `markPaid`, `cancel`, `committedBetween`
- `apps/api/src/modules/installments/installment-schedule.util.ts` — `buildSchedule`, `nthDueDate`
- `apps/api/src/modules/installments/installment-reminder.cron.ts` — daily 09:00 push
- `GET /installments/committed?from&to` — pending amounts per currency, the hook for safe-to-spend and the forecast

## Key concepts

**A separate entity, not a debt.** A debt is one `Expense`/`Income` row with `isDebt`; a schedule needs rows
of its own: `InstallmentPlan` plus one `InstallmentPayment` per due date.

**Booked per payment.** Nothing is booked at purchase. Marking a payment paid books one `Expense`
(`merchant` = plan name, plan category, never `isDebt`) so category totals follow the cash that left.

**No interest or fees in v1.** The total is split in cents and the last payment takes the remainder.

## Invariants

- **Payment amounts sum to `totalAmount` exactly**, in cents.
- **Due dates are counted from `firstDueDate`, never from the previous payment**, so a 31st does not drift to the 28th after February.
- **Pay is a CAS** (`updateMany where status='pending'`) inside the same `$transaction` that creates the expense, so a double tap books once.
- **Reminders reuse the `debt_reminder` push type and copy** (`type: 'borrowed'`), owner only, and the debt-reminders preference governs them.

## Known gaps

- No app screen, Debts card or desktop layout yet.
- Safe-to-spend and the cash-flow forecast do not yet subtract committed payments (the util is a duplicated API/shared-utils pair).
- No `create_installment_plan` chat tool; no currency conversion in `committedBetween` (grouped per currency).
