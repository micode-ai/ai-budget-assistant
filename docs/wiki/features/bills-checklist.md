# Monthly bills checklist

*Hub: [analytics-insights](../analytics-insights.md) · related: [safe-to-spend](safe-to-spend.md),
[cash-flow-forecast](cash-flow-forecast.md), [subscription-manager](subscription-manager.md),
[recurring-expenses](recurring-expenses.md)*

## What this is

One card on the Analytics tab (phone and desktop share it) answering "what is left to pay this
month?": the subscriptions, recurring series, instalment payments and borrowed debts of the
account's financial month, sorted by due date, with the total still to pay. A row ticks itself when
a matching expense is booked, including bank-push and import captures. Free on every tier,
deterministic, no model, no table, no migration.

## Entry points

- `apps/api/src/modules/insights/bills-checklist.util.ts` — the pure matcher (`matchBill`, `resolveBills`)
- `apps/api/src/modules/insights/bills-checklist.service.ts` — `BillsChecklistService.getChecklist`
- `apps/api/src/modules/insights/insights.controller.ts` — `GET /insights/bills-checklist`
- `packages/shared-types/src/dto/insights.ts` — `BillsChecklistResponse`, `BillChecklistItem`
- Mobile: `apps/mobile/src/features/analytics/useBillsChecklist.ts`,
  `apps/mobile/src/components/analytics/BillsChecklistCard.tsx`

## Key concepts

- **Sources.** Active non-weekly subscriptions, monthly/yearly recurring series (latest instance is
  the template), pending/paid instalment payments of active plans, borrowed debts with a due date
  (remaining balance; overdue ones from earlier periods stay). Lent debts are money owed TO the user
  and never a bill.
- **A paid subscription must not vanish.** Booking a renewal advances `nextRenewalDate`, so the
  service steps one cycle back to find this period's occurrence, then matches it.
- **Recurring series tick differently (ABA-945).** A recurring bill is `paid` by an expense of the
  same series (`recurringId`, any name, amount or currency) or by a NAME match at ANY amount
  (`BillInput.anyAmount`) — water, electricity and gas vary, and the series no longer auto-books
  a clone that would tick it. Unpaid recurring rows carry `recordPrefill` for the app's **Record**
  action. The same rule decides whether the recurring cron still reminds
  ([recurring-expenses](recurring-expenses.md)).
- **Ticking rule.** `paid` needs a NAME match (merchant or description contains the bill label or
  vice versa, ≥3 chars) AND an amount within `max(25 %, 1)` of the bill, in the same currency (both
  converted to the caller's base), dated no earlier than 10 days before the due date. A category-only
  or out-of-band match is `suggestedExpenseId`, shown as a hint, never a tick. One expense settles
  at most one bill, greedy in due-date order.
- **Status.** `paid`, else `overdue` when the due date is before today, else `due`. Instalment rows
  use their own persisted paid state; debts use the repayment sum.
- **Window** is the account's financial month (`monthAnchorDay`), currency is `user.currencyCode`,
  unconvertible amounts are dropped and `fxApproximate` set.

## Invariants

- **A name under five characters matches whole words only** (`namesMatch`, shared with the recurring reminder cron). As a substring "Gaz" was found in "MAGAZYN", and a recurring bill ticks at any amount, so the bill and its reminder vanished (ABA-1038).
- Never auto-tick on category or amount alone: a false tick hides a missed bill, a missed tick only
  costs one glance.
- **An expense of a series settles that series first**, before any match by name: "Gaz" due on the 20th took the payment of "G.EN. GAZ ENERGIA" due on the 29th, which stayed unticked (ABA-1090).
- **One payment is one row**: a repeating expense paid by the expense of a plan payment is dropped, and so is a series with a payment tied to an active service plan. The plan's row stays.
- **`link` never ticks**: it offers to tie a recorded expense to a plan payment that has none; private expenses are left out.
- Not cached: a fresh booking must tick at once.
- Debt repayments, planned purchases and split receivables never settle a bill.

## Known gaps

- No manual tick/untick for cash bills (needs a persisted override table), no push for overdue rows.
- Weekly cycles are left out on purpose; no offline fallback.
- A variable bill tracked as a SUBSCRIPTION still needs the amount band; as a recurring series it ticks at any amount (ABA-945).

## History

- [ABA-1090](https://github.com/micode-ai/ai-budget-assistant/issues/1133) — one row per payment, own series first, tie an expense to a plan payment from the card.
- ABA-937 — first version: matcher, endpoint, card.
- [ABA-945](https://github.com/micode-ai/ai-budget-assistant/issues/985) — recurring rows tick on the series or a name match at any amount; Record action.
- [ABA-1038](https://github.com/micode-ai/ai-budget-assistant/issues/1081) — short names match whole words.
