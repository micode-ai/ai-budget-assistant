# Plan: pair own-account transfers on bank import (`import-own-account-transfer-pairing`)

Run `aeceb77e-cba4-4fac-9e90-36a459b0a151`. Contract: `docs/contracts/import-own-account-transfer-pairing.md`.

## Decisions (made without a live user)

- **Pairing is preview row vs. already-saved row.** A statement imports into ONE account, so a pair is never inside one file. The matcher compares each previewed row with *imported* (`importBatchId` set), live, unpaired rows in the user's OTHER accounts. This also answers the open question "both statements not in one session": the second import pairs with the first's saved row.
- **Same currency only in v1.** A cross-currency pair needs a rate source and tolerance; it is left as a documented follow-up (the existing FX-pairing handles in-statement exchanges).
- **Commit** creates an `AccountTransfer` (no `Expense`/`Income`) and soft-deletes the saved counterpart row, in the commit `$transaction`. The incoming row is not inserted.
- **Dedup / `externalRef`:** the transfer has none. The superseded counterpart KEEPS its `externalRef` while soft-deleted, so re-importing its statement still reads as already imported and does not resurrect it. The incoming row's ref is not stored; re-importing that file would offer the pair again, which is acceptable (the counterpart is gone, so no pair is found and the row imports normally — documented in the contract).
- **Rollback:** `AccountTransfer.importBatchId` + `supersededRows` (JSON) ; rolling back the batch soft-deletes the transfer and restores the superseded rows.
- Nothing auto-merges: the commit takes explicit `transferPairs`; the server re-validates each one.
- Keywords ("przelew własny", "own account", ...) only upgrade `confidence` to `high`.

## Checklist

- [x] 1. Plan
- [x] 2. Contract
- [x] 3. Prisma: `AccountTransfer.importBatchId`, `supersededRows` + migration
- [x] 4. shared-types: `OwnTransferSuggestion`, preview field, commit field/response
- [x] 5. `OwnTransferPairingService` (matcher + commit helper) + spec
- [x] 6. Wire into preview (`buildPreviewResponse` caller) and `commit`
- [x] 7. Rollback restores/soft-deletes transfers + spec
- [ ] 8. Mobile: API types pass-through; preview section (phone + desktop) + 11 locales — **deferred, see below**
- [x] 9. (wiki only; user docs wait for the UI) Wiki page + log, user docs
- [x] 10. Idea frontmatter `status: building`

Mobile UI deferral: the import preview screen (`app/settings/import/preview.tsx`, 748 lines) plus its desktop variant and 11 locales is a separate task; the API is complete and contract-stable without it (a client that sends no `transferPairs` behaves exactly as before).
