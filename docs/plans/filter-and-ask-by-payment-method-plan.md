# Filter transactions and ask the chat by cash or card: plan

Contract: [docs/contracts/filter-and-ask-by-payment-method.md](../contracts/filter-and-ask-by-payment-method.md)

## Decisions

- Verdict on the idea: build it. The data already exists; the sparse-tag risk is handled by showing the untagged count.
- One filter value, single choice, in `ExpenseFilters.payment`, so phone and desktop read the same store.
- A card is identified by the last four digits of its label (else the label, case-insensitive).
- A payment filter hides planned rows (nothing was paid yet).
- An Analytics tap carries the exact day window (`dayRange`), because Analytics months can be financial months.
- One shared component for the list filter and one for the breakdown card (desktop had no breakdown).

## Tasks

- [x] `paymentCardKey` in the `payment-method-text` twin pair
- [x] Mobile pure model `features/expenses/paymentFilter.ts` + tests
- [x] Store: `payment`, `dayRange`, selectors + tests
- [x] Transaction list: shared `PaymentFilterBar` (phone and desktop), desktop facet wiring
- [x] Saved views and the save-filter hint carry `payment`
- [x] Analytics: tappable shared breakdown card (phone and desktop)
- [x] Chat: `paymentMethod` / `paymentCard` on `get_expenses` + tests
- [x] i18n x 11
- [x] Typecheck and tests
- [x] Wiki, user docs, issue, idea status
