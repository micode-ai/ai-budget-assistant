# Share one transaction (ABA-997)

- [x] Pure text builder `features/share/transactionShare.ts` + tests
- [x] `ShareTransactionSheet` (preview, privacy toggles, system share / web share / clipboard)
- [x] Share button on phone detail (`app/expense/[id].tsx`) and desktop `ExpenseDialog`
- [x] i18n `shareTx.*` in all 11 locales
- [x] Contract `docs/contracts/share-single-transaction.md`, wiki page, log line, user docs
- [ ] Follow-up: rendered image card (reuse `ShareImageCard`, native only; web has no canvas path)
- [ ] Follow-up: split/debt "owed per person" lines and the debt guest link
- [ ] Follow-up: opt-in receipt photo attachment; receiver-currency amount

Decisions: text first (open question "view-shot vs canvas" deferred); category and note hidden by
default; E2EE rows (`encryptedPayload`) get no Share button; account name/balance/tags/location are
not fields of the builder input, so they cannot leak.
