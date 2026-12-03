# Instalment / BNPL plans

*Hub: [api](../api.md) · related: [debts](debts.md), [debt-reminders](debt-reminders.md), [safe-to-spend](safe-to-spend.md)*

## What this is

A purchase paid in instalments (Klarna, PayPo, a store 0% plan), recorded once with its schedule so the
user sees what is still owed and when each payment lands (ABA-914): the API, plus an **Instalment plans**
card on the Debts screen with a create form and a plan detail, on phone and desktop web. Safe-to-spend
subtraction and the chat tool are follow-ups.

## Entry points

- `apps/api/src/modules/installments/installments.service.ts` — create, list, `markPaid`, `cancel`, `committedBetween`
- `apps/api/src/modules/installments/installment-schedule.util.ts` — `buildSchedule`, `nthDueDate`
- `apps/api/src/modules/installments/installment-reminder.cron.ts` — daily 09:00 push
- `GET /installments/committed?from&to` — pending amounts per currency, the hook for safe-to-spend and the forecast
- `apps/mobile/src/stores/installmentStore.ts` — online REST store (no SQLite mirror), `status` + `reset()`
- `apps/mobile/src/features/installments/installmentDisplay.ts` — pure display and form logic (tested)
- `apps/mobile/src/components/installments/InstallmentPlansSection.tsx` / `.web.tsx` — the Debts-screen card; the web sibling decides on width
- `apps/mobile/src/components/installments/InstallmentPlanDetail.tsx`, `InstallmentPlanForm.tsx` — hosted by `app/installments/[id].tsx` / `new.tsx` on the phone and by `desktop/InstallmentDialogs.tsx` on desktop

## Key concepts

**A separate entity, not a debt.** A debt is one `Expense`/`Income` row with `isDebt`; a schedule needs rows
of its own: `InstallmentPlan` plus one `InstallmentPayment` per due date.

**Booked per payment.** Nothing is booked at purchase. Marking a payment paid books one `Expense`
(`merchant` = plan name, plan category, never `isDebt`) so category totals follow the cash that left.

**No interest or fees in v1.** The total is split in cents and the last payment takes the remainder.

**The client.** The card sits in the Debts screen's list header, under the summary cards: active plans
(name, paid x of n, next amount and date, what is left), finished plans behind a toggle, and a
"due in the next 30 days" line from `/committed`. Below 1024px a plan and the form are routes with a nav
header; on desktop web they open as `DesktopDialogFrame` dialogs hosting the SAME components. "Pay next
instalment" confirms, pays the lowest pending payment with the device's `toDateInputValue(new Date())`,
then forces `hydrateTransactions` so the booked expense shows up locally. A `debt_reminder` push carrying
`installmentPlanId` opens the plan; one without opens `/debts`.

## Invariants

- **Payment amounts sum to `totalAmount` exactly**, in cents.
- **Due dates are counted from `firstDueDate`, never from the previous payment**, so a 31st does not drift to the 28th after February.
- **Pay is a CAS** (`updateMany where status='pending'`) inside the same `$transaction` that creates the expense, so a double tap books once.
- **Reminders reuse the `debt_reminder` push type and copy** (`type: 'borrowed'`), owner only, and the debt-reminders preference governs them.
- **A paid instalment is a new expense like any other**: after the commit `markPaid` busts the chat/user-context caches (`invalidateExpenseChatCache`) and runs `ExpenseCreatedHooksService.onExpenseCreated` fire-and-forget — the same post-create path as `ExpensesService.create`.
- **The expense date is the client's calendar day** (`date` in the pay body); the server's UTC day is only the fallback for a client that sends none.
- **The plan's `categoryId` is resolved with `resolveExpenseCategoryId`**, because the app sends its local category id; a bare `id` lookup refused most phone picks.
- **A failed load is never an empty list**: the store's `status: 'error'` shows a retry, `ready` + no plans shows the empty state. A failed reload keeps the list already shown for that account; an answer landing after an account switch is dropped. `accountStore.clearAccountScopedCaches` calls `reset()`.
- **The Debts screen's `ListHeaderComponent` is an element, not an inline component** — an inline function remounted the header (and the section's hook and open dialog) on every render.

## Known gaps

- No edit of an existing plan, no paying a payment other than the next one, no undo of a payment (delete the booked expense by hand, the payment stays paid).
- The Debts screen itself has no dedicated desktop layout; on desktop only the card switches to a grid and dialogs.
- Safe-to-spend and the cash-flow forecast do not yet subtract committed payments (the util is a duplicated API/shared-utils pair).
- No `create_installment_plan` chat tool; no currency conversion in `committedBetween` (grouped per currency).
