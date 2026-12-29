# Contract — installments module

`apps/api/src/modules/installments/`. All routes: `JwtAuthGuard + AccountContextGuard`; writes behind `ViewerBlockGuard`. Service signature `(accountId, userId, dto)`; every query filters by `accountId`.

## Data
- `InstallmentPlan`: `id, accountId, userId, name (merchant/label), totalAmount, currencyCode, paymentCount (2..120), intervalUnit ('week'|'month'), intervalCount (1..12), firstDueDate (date), categoryId?, status ('active'|'completed'|'cancelled')`.
- `InstallmentPayment`: `id, planId, accountId, seq (1-based), dueDate, amount, status ('pending'|'paid'|'skipped'), paidAt?, expenseId?`. `@@unique([planId, seq])`.

## Endpoints (`/installments`)
| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/` | `CreateInstallmentPlanDto` | `InstallmentPlanResponse` |
| GET | `/` | `?status=` | `InstallmentPlanResponse[]` |
| GET | `/committed` | `?from&to` (YYYY-MM-DD) | `{ currencyCode: string; amount: number }[]` pending payments due in range |
| GET | `/:id` | | plan with payments |
| POST | `/:id/payments/:paymentId/pay` | `{ date? }` | updated plan; books one `Expense` |
| GET | `/by-expense/:expenseId` | | `{ payment: { planId, paymentId, planName, seq, paymentCount } \| null }`; accepts the server id or `clientId`, deleted rows included |
| PATCH | `/:id` | `{ name?, categoryId?: string \| null, payments?: { id, amount, dueDate }[] }` | updated plan; pending payments only |
| POST | `/:id/payments/:paymentId/undo` | `{ removeExpense: boolean }` | updated plan |
| DELETE | `/:id` | | cancel: pending payments -> `skipped`, plan `cancelled` |

## Invariants
- Sum of payment amounts == `totalAmount` exactly (cents). At creation the last payment takes the remainder; after an edit the total is recomputed from the payments.
- Edit: paid payments are locked; pending due dates stay non-decreasing in `seq`; a cancelled plan refuses edits.
- Undo: only the latest paid payment while its expense exists; any paid payment whose expense is deleted. Refused on a cancelled plan. A completed plan returns to `active`.
- Each paid payment in a response carries `expenseState`: `linked`, `changed` (amount/currency differ, cleared, edited, imported) or `deleted`.
- Marking paid books the expense and flips the payment in ONE `$transaction`, guarded by `updateMany where status='pending'`, so a double tap books once.
- Plan becomes `completed` when no pending payment remains.
- Expense `source: 'manual'`, `merchant = name`, `categoryId` from plan; never `isDebt`.
- Reminder cron: pending payments due in 3 days or exactly yesterday; push to plan owner only.
- Month stepping clamps to the last day of the month, computed from `firstDueDate` (no drift after Jan 31).

## Mobile
- `installmentStore.updatePlan(planId, input)`, `undoPayment(planId, paymentId, removeExpense)`.
- `expenseStore.dropServerDeletedExpense(serverId)`: local-only removal after the server deleted the row.
- `offerReopenInstallment(expenseId)`: called after a single expense delete (detail screen, list).
- `InstallmentPlanDetail` hosts `InstallmentPlanEditForm` in place, so the phone route and desktop dialog share it.

## Advance-payment plans
- `InstallmentPlan` gains `service?` (`electricity|gas|water|heating|internet|phone|waste|rent|insurance|other`) and `propertyLabel?` (≤ 60).
- `POST /` accepts `payments: { dueDate, amount, paid? }[]` (1..120) instead of the even-split fields; sorted by date, `paid` rows book nothing.
- `POST /:id/payments/:paymentId/pay` accepts `expenseId`: links that expense instead of booking one.
- `GET /committed` accepts `scope=purchases` (plans without `service`).
- Budget progress gains `scheduledPayments`; Safe-to-Spend's breakdown gains `upcomingInstallments`; the forecast gains the event kind `installment`.
