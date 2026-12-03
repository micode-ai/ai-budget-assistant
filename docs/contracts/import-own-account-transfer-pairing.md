# Contract: own-account transfer pairing on bank import

## Module `OwnTransferPairingService` (`apps/api/src/modules/import-bank/own-transfer-pairing.service.ts`)

### `findSuggestions(accountId, userId, rows): Promise<OwnTransferSuggestion[]>`
- Considers rows with `kind` `expense`|`income`, `!alreadyImported`, amount > 0.
- Counterpart = `Income` (for an expense row) or `Expense` (for an income row) in an account where the user is a non-viewer member, `accountId != current`, `isDeleted=false`, `importBatchId != null`, same `currencyCode`, same amount to the cent, date within ±3 days, not `isDebt`.
- One-to-one, greedy by smallest date distance (then keyword hit). Pure function `matchOwnTransfers` does the pairing.
- `confidence`: `high` if a keyword hit on either description or same day, else `medium`.
- Never throws on empty input; returns `[]`.

### `applyPairs(tx, ctx, rows, pairs, batchId)`
- Input pairs: `{ rowIdx, counterpartId }`. Each is **re-validated on the server** (counterpart exists, live, imported, same currency+amount, window, membership non-viewer on both accounts, row is in the commit payload and not alreadyImported). An invalid pair is skipped and the row imports normally (reported in `skippedTransferPairs`).
- For a valid pair: creates `AccountTransfer` (from = the expense side's account, to = the income side's; `fromAmount = toAmount`, `exchangeRate = 1`, `countAsIncome = false`, `importBatchId`, `supersededRows = [{kind,id}]`), soft-deletes the counterpart (`isDeleted=true`, `externalRef` kept), and drops the row from the insert list.

## DTOs (`@budget/shared-types`)
- `OwnTransferSuggestion { rowIdx, counterpart: { id, kind, accountId, accountName, date, description }, amount, currencyCode, direction: 'out'|'in', confidence: 'high'|'medium', keywordMatch: boolean }`
- `BankImportPreviewResponse.transferSuggestions?: OwnTransferSuggestion[]`
- `BankImportCommitDto.transferPairs?: { rowIdx: number; counterpartId: string }[]`
- `BankImportCommitResponse.createdTransfers: number`, `skippedTransferPairs: number`

## Rollback (`ImportBatchesService.rollback`)
- Soft-deletes `AccountTransfer` where `importBatchId = batch`, restores its `supersededRows` (`isDeleted=false`), and counts transfers in `rolledBack`.

## Invariants
- Nothing pairs without an explicit `transferPairs` entry. No transfer is ever an Expense plus an Income.
- A viewer never pairs (the commit is already viewer-blocked; counterpart account must also be non-viewer).
- A superseded row keeps its `externalRef`.
