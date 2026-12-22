# Contracts — private expense in a shared account

## Data

`Expense.isPrivate: boolean` (default false), `Expense.privateUntil: date | null`.
Migration `20261223000000_add_expense_is_private`.

## API

`POST /expenses`, `PATCH /expenses/:id`, sync push accept:

| Field | Type | Meaning |
|---|---|---|
| `isPrivate` | boolean? | omitted = unchanged |
| `privateUntil` | `YYYY-MM-DD` \| null? | day (UTC) on which the row opens itself |

| Refusal | When |
|---|---|
| 400 `EXPENSE_CANNOT_BE_PRIVATE` | personal or encrypted account, debt, repayment, recurring, group row, trip shares |
| 400 `EXPENSE_PRIVATE` | merging or receipt-splitting a private expense |
| 403 | anyone but the author editing, deleting or (un)hiding a private expense |

## What another member receives

Kept: `id`, `userId`, `amount`, `currencyCode`, `date`, `categoryId`, category splits (without notes),
`isPrivate`, `privateUntil`, author name.
`description` is `"Private expense"`. `items`, `expenseTags`, `documents`, `receiptParts`,
`projectExpenses` are empty. Everything else descriptive is `null`.

The owner of the account gets the same view: there is no override.

## Modules

- `common/privacy/privacy-context.ts` — `runRedacted(fn)`, `visibleExpenseWhere()`,
  `currentViewerId()`. No context = nobody is looking = redacted.
- `common/privacy/private-expense.middleware.ts` — redaction, probe filtering, write guard.
- `common/privacy/privacy-context.interceptor.ts` — global; viewer = `req.user.id`.
- `modules/expenses/expense-privacy.util.ts` — `assertCanBePrivate`, `assertNotOthersPrivate`.
- `modules/expenses/private-reveal.cron.ts` — hourly reveal.

## Mobile

- `features/expenses/privateExpense.ts` — `canMarkPrivate`, `isHiddenExpense`, `HIDDEN_AMOUNT`.
- `components/expenses/PrivateExpenseField.tsx` (create form, detail) and
  `detail/PrivateExpenseSection.tsx` (phone screen and desktop dialog).
- SQLite `expenses.is_private` (nullable: NULL is never pushed as `false`), `private_until`.
