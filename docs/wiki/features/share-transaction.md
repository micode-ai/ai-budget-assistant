# Share one transaction

*Hub: [mobile-app](../mobile-app.md) · related: [expense-detail-editing](expense-detail-editing.md), [share-image-card](share-image-card.md)*

## What this is
A Share action on the expense detail (phone `app/expense/[id].tsx`, desktop `ExpenseDialog`) that sends a plain-text summary of one transaction. Contract: `docs/contracts/share-single-transaction.md`.

## Entry points
- `apps/mobile/src/features/share/transactionShare.ts` (pure builder, tested in `__tests__/transactionShare.test.ts`)
- `apps/mobile/src/components/expenses/detail/ShareTransactionSheet.tsx`

## Invariants
- The builder input has no account name, balance, tag or location field — keep it so; a screenshot of the detail screen leaks those, this must not.
- Category and note are hidden by default and shared only when the user switches them on.
- No Share button on `encryptedPayload` rows: the text would put E2EE content in a chat the user did not mean to expose.
- Phone and desktop share one sheet (ABA-964).

## Not built yet
Rendered image card (native `ShareImageCard` only; web has no canvas path), owed-per-person lines for splits/debts and the guest link, opt-in receipt photo, receiver-currency amount.
