# Instalment / BNPL plans

*Hub: [api](../api.md) · related: [debts](debts.md), [debt-reminders](debt-reminders.md), [safe-to-spend](safe-to-spend.md), [utility-bill-readings](utility-bill-readings.md)*

## What this is

A purchase paid in instalments (Klarna, PayPo, a store 0% plan), recorded once with its schedule so the
user sees what is still owed and when each payment lands (ABA-914): the API, plus an **Instalment plans**
card on the Debts screen with a create form and a plan detail, on phone and desktop web. A plan can be edited
a payment undone or reopened, and the rest of a plan paid off in one go (ABA-1051).

The same entity holds an **advance-payment plan** (ABA-1085): a supplier's yearly table for gas, internet,
rent and so on, with a different amount per date. It has `service` set and lives on the Utilities screen.

## Entry points

- `apps/api/src/modules/installments/installments.service.ts` — create, list, `markPaid`, `update`, `undoPayment`, `findByExpense`, `cancel`, `committedBetween`
- `POST /installments/:id/payoff`, `GET /installments/:id/payoff-candidates` — early payoff (`payOff`, `payoffCandidates`); UI `InstallmentPayoffForm.tsx`, in place inside the detail
- `GET /installments/:id/matches`, `POST /installments/:id/link` — recorded expenses that look like the plan's payments (`findMatches`, `linkExpenses`; pure `common/utils/service-payments.ts`); UI `PlanMatchesCard.tsx`, service plans only
- `apps/api/src/modules/installments/installment-schedule.util.ts` — `buildSchedule`, `nthDueDate`
- `apps/api/src/modules/installments/installment-reminder.cron.ts` — daily 09:00 push
- `GET /installments/committed?from&to` — pending amounts per currency, the hook for safe-to-spend and the forecast
- `apps/mobile/src/stores/installmentStore.ts` — online REST store (no SQLite mirror), `status` + `reset()`
- `apps/mobile/src/features/installments/installmentDisplay.ts` — pure display and form logic (tested)
- `apps/mobile/src/components/installments/InstallmentPlansSection.tsx` / `.web.tsx` — the Debts-screen card; the web sibling decides on width
- `apps/mobile/src/features/installments/offerReopenInstallment.ts` — the question after a booked expense is deleted
- `apps/mobile/src/components/installments/InstallmentPlanEditForm.tsx` — in-place edit inside the detail, so phone and desktop share it
- `apps/mobile/src/components/installments/InstallmentPlanDetail.tsx`, `InstallmentPlanForm.tsx` — hosted by `app/installments/[id].tsx` / `new.tsx` on the phone and by `desktop/InstallmentDialogs.tsx` on desktop

- Advance payments: `ServicePlanForm.tsx` (hosted by `app/utilities/new-plan.tsx` and the desktop dialog), pure logic `features/installments/servicePlan.ts`
- `loadPendingInstallments` in `apps/api/src/common/utils/upcoming-obligations.ts` — unpaid payments for Safe-to-Spend, the forecast and the charts; the budget has its own query

## Key concepts

**`service` decides where a plan shows.** Null is a purchase (Debts screen, debt overview, `/committed?scope=purchases`);
set is a household service (Utilities, own wording and reminders). Everything else is shared.

**A plan from a table.** `payments[]` in the create body replaces the even split. A row with `paid: true` was
paid before the plan was entered: it is stored paid with no expense, or old months would be booked today.

**From the Telegram bot** ([utility-bill-readings](utility-bill-readings.md)). `BotReceiptUtilityService` keeps the read
table under `telegram:plan_offer:{id}` for 30 minutes. On the button it re-checks the member's role, takes a
`setIfAbsent` lock so a double tap makes one plan, and creates it in the bills category. It warns when that category
also has a repeating expense, which would count the same bill twice.

**The bill behind a payment** (`InstallmentPaymentBill`, `payment-bill.service.ts`). A bill needs an expense to hang
on, and an unpaid one has none, so it waits by `paymentId` in a table of its own (loading a plan never loads the
file). `markPaid`, and a payoff of a single payment, move it after the commit; a failure is logged and never fails
the payment, and an expense that has its own reading or documents keeps them. The row stays, so paying again after
an undo carries it over once more.

**Linking on pay.** `expenseId` in the pay body marks the payment paid with an expense the user already has
(`payoffLinked` without a `payoffId`). The app looks for one around today and around the due date.

**A separate entity, not a debt.** A debt is one `Expense`/`Income` row with `isDebt`; a schedule needs rows
of its own: `InstallmentPlan` plus one `InstallmentPayment` per due date.

**Booked per payment.** Nothing is booked at purchase. Marking a payment paid books one `Expense`
(`merchant` = plan name, plan category, never `isDebt`) so category totals follow the cash that left.

**No interest or fees as such.** At creation the total is split in cents and the last payment takes the
remainder. A fee or a discount is entered by editing unpaid amounts: the total then follows the schedule.

**Undo and reopen are one endpoint** (`POST …/payments/:paymentId/undo`, `removeExpense`). Each paid
payment carries `expenseState` (`linked` / `changed` / `deleted`), computed on read: `changed` makes the
client ask whether to keep or remove the expense, `deleted` shows "Reopen" on the row.

**Early payoff is one expense that many payments point at.** `expenseId` is not unique; spend is summed
from `Expense` rows, so it counts once. The covered payments share a `payoffId`; `payoffAmount` is the
money paid, while each `amount` keeps the scheduled figure, so undo has nothing to recompute. The
expense is booked, or an existing one is linked (`payoffLinked`). Only the whole remainder can be paid off.

**Deleted-expense detection is on read, not a delete hook.** An expense is deleted from many places
(detail, list, bulk, sync push, bots, merge); the flag covers them all. The immediate question is asked
only after a single delete in the app, and only online.

**The client.** The card sits in the Debts screen's list header, under the summary cards: active plans
(name, paid x of n, next amount and date, what is left), finished plans behind a toggle, and a
"due in the next 30 days" line from `/committed`. Below 1024px a plan and the form are routes with a nav
header; on desktop web they open as `DesktopDialogFrame` dialogs hosting the SAME components. "Pay next
instalment" confirms, pays the lowest pending payment with the device's `toDateInputValue(new Date())`,
then forces `hydrateTransactions` so the booked expense shows up locally. A `debt_reminder` push carrying
`installmentPlanId` opens the plan; one without opens `/debts`.

## Invariants

- **Unpaid payments are an obligation in every forward figure**: Safe-to-Spend, the 30-day forecast and the budget projection. A new forward figure has to add them too. Plan-paid expenses stay out of the forecast's typical day.
- **`planChanged` clears the chat, `sts:` and `cff:` caches** on every write, or the figures keep a paid payment for minutes.
- **Matching only suggests; nothing is linked without a tap.** Same currency, amount within 1 unit or 1%, from 15 days before to 31 days after the due date (a supplier's table and the transfer differ by a rounding, and bills are paid late), each expense once. Only a match whose name or category fits starts ticked: an equal amount alone can be a coincidence.
- **After a repeating expense is tied, the app asks to stop the repeat** (`offerStopRepeating`): the plan already expects the next payments, so forecasts would count both.
- **A plan the bot could not name keeps the bot-language default in the row**; `planTitle` shows it in the app's language. Its list mirrors `planDefaultName` in the bot's i18n: change both.
- **`service` can be changed only on a service plan**; a purchase plan never becomes one.
- **`linkExpenses` never moves an existing link**: it takes a pending payment or a paid one with no expense, locks the expense row like the payoff, and is all or nothing.
- **Undoing a linked payment, or one paid before the plan, never offers to remove an expense.**
- **The form offers to stop a repeating expense in the plan's category or with a word of its name** (`overlappingSeries`), because the two would count one bill twice. It is offered, never done silently.

- **A payoff is undone as a whole**, from any of its payments; reopening some would leave them unpaid while their money is recorded.
- **A linked expense is never removed** by the payoff's undo, whatever `removeExpense` says: the user recorded it, not the plan.
- **A payoff booking is compared with `payoffAmount`**, not `amount`, both for `expenseState` and when restoring a folded bank-notification row.
- **Linking locks the expense row and re-checks inside the transaction**, or two plans could close against one transfer.
- **The payoff form cannot be confirmed while the candidate lookup is pending**, or an already recorded transfer is booked twice.
- **Payment amounts sum to `totalAmount` exactly**, in cents (recomputed on edit).
- **Paid payments are never edited**, and unpaid due dates stay non-decreasing in `seq`, because "Pay next" and `nextDueDate` follow `seq`.
- **While its expense exists only the latest paid payment can be undone**; a payment whose expense is deleted can be reopened whichever it is. A cancelled plan refuses both.
- **Undo removes through `ExpensesService.remove`, before the payment is flipped** (privacy check, caches, alerts, split links). If the flip fails the row reads "expense deleted" and can be reopened; the other order would leave an unpaid payment that books twice.
- **The pay CAS also matches the amount**, so an edit landing meanwhile is not booked at the old figure.
- **Merging expenses repoints `InstallmentPayment.expenseId` to the survivor** (`mergeExpenses`), or the plan offers to book the same money again.
- **Undo restores the bank-notification row that paying folded in** (deleted within a minute of `paidAt`, same amount, currency, payee).
- **An expense removed by the server is dropped locally with `dropServerDeletedExpense`** (marked synced), or the phone keeps showing it.
- **Due dates are counted from `firstDueDate`, never from the previous payment**, so a 31st does not drift to the 28th after February.
- **Pay is a CAS** (`updateMany where status='pending'`) inside the same `$transaction` that creates the expense, so a double tap books once.
- **Reminders reuse the `debt_reminder` push type** (purchases also its copy; services have their own, sent 3 days before, on the day, 1 and 7 days after), owner only, and the debt-reminders preference governs them.
- **A paid instalment is a new expense like any other**: after the commit `markPaid` busts the chat/user-context caches (`invalidateExpenseChatCache`) and runs `ExpenseCreatedHooksService.onExpenseCreated` fire-and-forget — the same post-create path as `ExpensesService.create`.
- **The expense date is the client's calendar day** (`date` in the pay body); the server's UTC day is only the fallback for a client that sends none.
- **The plan's `categoryId` is resolved with `resolveExpenseCategoryId`**, because the app sends its local category id; a bare `id` lookup refused most phone picks.
- **A failed load is never an empty list**: the store's `status: 'error'` shows a retry, `ready` + no plans shows the empty state. A failed reload keeps the list already shown for that account; an answer landing after an account switch is dropped. `accountStore.clearAccountScopedCaches` calls `reset()`.
- **The Debts screen's `ListHeaderComponent` is an element, not an inline component** — an inline function remounted the header (and the section's hook and open dialog) on every render.
- **A null `loadedAccountId` in `installmentStore` means the list was never loaded, not another account's list.** The detail screen can be opened directly (refresh, reminder push); dropping an answer there left undo and edit invisible although the server had applied them (ABA-1036).

## Known gaps

- No adding or removing payments, no change of currency or interval, no paying a payment other than the next one.
- No paying off only some of the remaining payments, and no payoff button on the plans card (it is on the plan detail).
- Linking offers only an expense of the exact amount, in the plan's currency, within a week of the chosen date.
- Bulk delete does not ask about reopening; the plan shows the payment as "expense deleted".
- A booked expense moved to another account reads as `deleted` although the money is still recorded there.
- The Debts screen itself has no dedicated desktop layout; on desktop only the card switches to a grid and dialogs.
- No yearly settlement of an advance-payment plan and no "will the advances be enough" estimate.
- Creating a plan is online only.
- No `create_installment_plan` chat tool; no currency conversion in `committedBetween` (grouped per currency).

## History

- [ABA-1090](https://github.com/micode-ai/ai-budget-assistant/issues/1133) — looser match, the service can be changed, unnamed plans in the app's language, offer to stop the repeat.
- [ABA-1089](https://github.com/micode-ai/ai-budget-assistant/issues/1132) — tie already recorded expenses to a plan's payments.
- [ABA-1088](https://github.com/micode-ai/ai-budget-assistant/issues/1131) — a payment can hold the bill it is for.
- [ABA-1085](https://github.com/micode-ai/ai-budget-assistant/issues/1128) — advance-payment plans; unpaid payments in budgets, Safe-to-Spend and the forecast.
- [ABA-1051](https://github.com/micode-ai/ai-budget-assistant/issues/1094) — pay off the rest of a plan with one expense.
- ABA-914 — plans, schedule, paying and reminders.
- [ABA-1023](https://github.com/micode-ai/ai-budget-assistant/issues/1066) — edit a plan; undo and reopen payments.
