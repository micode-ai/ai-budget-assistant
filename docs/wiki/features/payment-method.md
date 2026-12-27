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
- `apps/mobile/src/components/expenses/detail/ExpenseAmountNotes.tsx` — the "Paid by" line under the amount, ONE component for the phone route and the desktop `ExpenseDialog` (ABA-964: it existed on the phone only, so a method the receipt scan filled was invisible on desktop web)
- `apps/mobile/src/db/expenseRepository.ts`, `stores/expenseCreateAction.ts`, `stores/expenseSync.ts`
- `apps/mobile/src/features/analytics/useSummaryAnalytics.ts` — `paymentBreakdown`

## Filled in automatically ([ABA-962](https://github.com/micode-ai/ai-budget-assistant/issues/1002))

Four capture paths prefill the method; none of them ever overwrites one the user picked, and an unclear source stays NULL (never `other`).

- **Receipt scan** (app and the three bots): the OCR schema's `paymentMethod` is a strict enum (`cash|card|transfer|other|null`) plus `paymentCard` (the masked number as printed). `ReceiptFinalizerService.receiptPayment` normalizes (an older free-form cached answer still maps) and builds the card label only from a printed masked number. The confirm card shows an editable `PaymentMethodField`; the value also travels into the manual form via `buildReceiptPrefill`.
- **Statement import**: each parser feeds only its transaction-TYPE text and card-number cell to `paymentFieldsFor` (`import-bank/utils/payment-fields.ts`), never the merchant or title. Wise decides by description prefix. The fields are not part of `buildExternalRef`, so dedup is unchanged.
- **Bank notification capture / shared bank SMS**: `paymentFromCapturedText` (mobile `features/expenses/paymentMethod.ts`) cuts the merchant out of the text first, so a shop named "Card Factory" never decides it.

The rules are `inferPaymentMethodFromText`, a deliberately duplicated pair — `apps/api/src/common/utils/payment-method-text.ts` canonical, `packages/shared-utils/src/formatting/payment-method-text.ts` mirror for the app — byte-identical below the header, pinned by `paymentMethodTextParity.test.ts`. Change both. Decisions: an ATM / cash withdrawal is never tagged; BLIK, direct debit (Lastschrift, polecenie zapłaty) and transfers are `transfer`; matching uses Unicode-aware word edges because JS `\b` is ASCII-only and misses `kartą`, `gotówka` and every Cyrillic word.

## Filtering and asking ([ABA-1031](https://github.com/micode-ai/ai-budget-assistant/issues/1074))

- **List filter**: `ExpenseFilters.payment` in the expense store, so phone and desktop read one value; `usePaymentFilter.ts` holds its state and options, drawn by `apps/mobile/src/components/expenses/PaymentFilterBar.tsx` on desktop and by `ExpenseFilterSheet.tsx` on the phone; neither draws anything until a row is tagged. The pure rules are `apps/mobile/src/features/expenses/paymentFilter.ts`.
- **Cards** are identified by `paymentCardKey` (last four-digit group of the label, else the label) — in the `payment-method-text` pair, so the chat and the list agree.
- **Analytics drill-through**: `apps/mobile/src/components/analytics/PaymentBreakdownCard.tsx` (phone and desktop) → `openPaymentList`, which clears every other filter and sets `ExpenseFilters.dayRange` to the exact Analytics window (a month there can be a financial month). Off while a single currency is selected, because the list has no currency filter.
- **Chat**: `get_expenses` takes `paymentMethod` / `paymentCard`; with either, a dateless call searches the whole history and the result carries `untaggedCount`.

## Invariants

- NULL means "not recorded", never "cash"; the breakdown keeps untagged rows as an `unspecified` bucket, so the parts sum to the period's spend without planned rows.
- A planned row is in no method's figure: the breakdown, the list filter and the chat all drop it.
- A method-filtered total is shown with the number of untagged expenses (list bar, chat `untaggedCount`) — the tag is optional, and the total alone reads as complete.
- `dayRange` is cleared by choosing any period (`setFilters`), and incomes are dropped from the desktop merged list while it or `payment` is on.
- `paymentCard` is kept only with `paymentMethod = 'card'` (`applyPaymentMethod`).
- Both fields must be written at all three `ExpensesService` write sites and be in `findAll`'s `select` (same trap as `depositAmount`).
- A plain string column, not a Postgres enum, so a new method is a code change, not a migration. The API keeps its own `@IsIn` list (the API does not import shared-utils at runtime).
- Plaintext even on E2EE rows (coarse category, like `worthIt`).
- A "card" is NOT an account: `CardCycleSetting` is per account, there is no per-instrument identity to reuse.

## Known gaps

Editing the method after creation, default to last used, matching a detected masked card to a label the user already uses for the same last four digits, ING PL / Millennium / Pekao / Monefy imports (no type column to read), per-card cycle spend
and the public API field are not done. The list has no currency filter, so a single-currency Analytics view cannot drill through.

## History

[ABA-959](https://github.com/micode-ai/ai-budget-assistant/issues/999) added the field (manual only). [ABA-962](https://github.com/micode-ai/ai-budget-assistant/issues/1002) prefills it from receipts, statement imports and bank pushes. [ABA-1031](https://github.com/micode-ai/ai-budget-assistant/issues/1074) made it filterable and askable.
