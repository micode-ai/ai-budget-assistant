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
| DELETE | `/:id` | | cancel: pending payments -> `skipped`, plan `cancelled` |

## Invariants
- Sum of payment amounts == `totalAmount` exactly (cents; the last payment takes the remainder).
- Marking paid books the expense and flips the payment in ONE `$transaction`, guarded by `updateMany where status='pending'`, so a double tap books once.
- Plan becomes `completed` when no pending payment remains.
- Expense `source: 'manual'`, `merchant = name`, `categoryId` from plan; never `isDebt`.
- Reminder cron: pending payments due in 3 days or exactly yesterday; push to plan owner only.
- Month stepping clamps to the last day of the month, computed from `firstDueDate` (no drift after Jan 31).
