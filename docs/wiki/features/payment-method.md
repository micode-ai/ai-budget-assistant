# Payment method per expense

*Hub: [expenses](../index.md) · related: [tip-tracking](tip-tracking.md), [card-statement-cycle](card-statement-cycle.md)*

## What this is

An optional "how it was paid" tag on an expense (ABA-959): cash / card / transfer / other, plus a free-text card
label ("Visa 1234") when the method is card. The expense form has a "Paid by" chip row, the expense detail shows
it, and Analytics → Quick Insights shows spend per method once at least one expense is tagged.

## Entry points

- `apps/api/prisma/schema.prisma` (`paymentMethod`, `paymentCard`), migration `20261210120000_add_expense_payment_method`
- `apps/api/src/modules/expenses/expenses.service.ts` — three write sites + `findAll` select; DTO `@IsIn` list
- `apps/mobile/src/features/expenses/paymentMethod.ts` — pure helpers; `components/expenses/create/PaymentMethodField.tsx`
- `apps/mobile/src/db/expenseRepository.ts`, `stores/expenseStore.ts`, `stores/expenseSync.ts`
- `apps/mobile/src/features/analytics/useSummaryAnalytics.ts` — `paymentBreakdown`

## Invariants

- NULL means "not recorded", never "cash"; the breakdown keeps untagged rows as an `unspecified` bucket so the parts sum to `totalSpent`.
- `paymentCard` is kept only with `paymentMethod = 'card'` (`applyPaymentMethod`).
- Both fields must be written at all three `ExpensesService` write sites and be in `findAll`'s `select` (same trap as `depositAmount`).
- A plain string column, not a Postgres enum, so a new method is a code change, not a migration. The API keeps its own `@IsIn` list (the API does not import shared-utils at runtime).
- Plaintext even on E2EE rows (coarse category, like `worthIt`).
- A "card" is NOT an account: `CardCycleSetting` is per account, there is no per-instrument identity to reuse.

## Known gaps

Editing the method after creation, default to last used, auto-tagging from bank-notification capture / statement
import, a list filter chip, a chat tool ("how much by card in November?"), per-card cycle spend, the desktop
`ExpenseDialog`, and the public API field are not done.
