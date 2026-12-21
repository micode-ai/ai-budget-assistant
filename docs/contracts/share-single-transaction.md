# Contract: share one transaction (text)

## `buildTransactionShareText(tx, opts, labels, locale?) → string`
`apps/mobile/src/features/share/transactionShare.ts` — pure, no I/O.
- Input `TransactionShareInput`: merchant, description, amount, currencyCode, date, categoryName, notes, items. No account, balance, tag or location field exists.
- `opts`: `hideCategory`, `hideNote` (default true), `includeItems` (default true); items capped at 15 with a `… +N` line.
- Output: title (merchant, else description), `date · amount`, optional Category/Note lines, optional item lines, footer.

## `ShareTransactionSheet({ visible, expense, onClose })`
`components/expenses/detail/ShareTransactionSheet.tsx` — live preview + toggles; native `Share.share`, web `navigator.share` else clipboard. Rendered by the phone detail screen and desktop `ExpenseDialog`; not offered for `encryptedPayload` rows or incomes.
