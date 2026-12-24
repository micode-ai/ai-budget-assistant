# Contract: filter and ask by payment method

## Shared pair `payment-method-text` (API canonical, shared-utils mirror)

`paymentCardKey(label: string | null | undefined): string | null`: the last four-digit group of the
label, else the trimmed lower-case label, else `null`.

## Mobile `features/expenses/paymentFilter.ts` (pure)

- `PaymentFilterValue = 'cash' | 'card' | 'transfer' | 'other' | 'unspecified' | \`card:${string}\``
- `matchesPaymentFilter(row, value): boolean`: false for a planned row.
- `cardOptions(rows): { value, label }[]`: one per card key among `card` rows.
- `countUntagged(rows): number`: rows with no method, not planned, not a split receivable.
- `parsePaymentFilter(x: unknown): PaymentFilterValue | null`

## Store

- `ExpenseFilters.payment?: PaymentFilterValue | null`
- `ExpenseFilters.dayRange?: { from: string; to: string }` (local `YYYY-MM-DD`, inclusive). Overrides
  the period; setting `dateRange` without `dayRange` clears it.
- `getFilteredExpenses({ ignorePayment: true })` skips only the payment filter.

## UI

- `components/expenses/PaymentFilterBar`: self-contained; renders nothing until a row is tagged or a
  filter is on. Used by `ExpensesMobile` and `ExpensesDesktop`.
- `components/analytics/PaymentBreakdownCard({ buckets, currency, onSelect? })`.

## Chat tool `get_expenses`

Arguments `paymentMethod` (`cash|card|transfer|other|unspecified`) and `paymentCard` (string, implies
`card`). With either: no `startDate` means full history; planned and split-receivable rows are
excluded; the result adds `paymentMethod`, `paymentCard`, `untaggedCount`.

No REST, Prisma or sync change.
