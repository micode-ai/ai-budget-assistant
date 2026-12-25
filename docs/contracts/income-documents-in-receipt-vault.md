# Contract: income documents in the receipt vault

## API

All routes: `JwtAuthGuard` + `AccountContextGuard`. Every query filters by `accountId` AND the caller's `userId` — a member only ever gets files of incomes they added.

### `GET /incomes/documents`
Query (`IncomeVaultFiltersDto`): `search?` (income description or file name), `startDate?`, `endDate?` (inclusive day), `minAmount?`, `maxAmount?`, `page?`, `limit?` (max 60).

One row per file, newest income first. Bytes are never selected.

```ts
{ data: Array<{ documentId; incomeId; name; mimeType; sizeBytes; date; description; category; amount; currencyCode; encrypted }>,
  pagination: { page; limit; total; totalPages; hasNext; hasPrev } }
```
A text or amount filter excludes encrypted incomes.

### `GET /incomes/documents/export`
Same filters. ZIP: `income/<date>_<description>_<id8>.<ext>` + `income-index.csv` (date, description, amount, currency, category, file). Headers `X-Export-Count`, `X-Export-Truncated`, `X-Export-Skipped-Encrypted`. 404 when nothing matches, 409 `RECEIPT_EXPORT_ENCRYPTED` when only encrypted rows do. Caps: 300 files, 100 MB.

### `GET /expenses/receipts/export?includeIncome=true`
The receipts archive plus the `income/` folder and `income-index.csv`. Income files follow the **date range only** (the merchant, category, text and amount filters describe expenses). Income files are written first and count against the same 100 MB. No 404 while either side has a file.

### `IncomeVaultService` (provided by both `IncomesModule` and `ExpensesModule`)
- `list(accountId, userId, filters)`
- `plan(accountId, userId, filters)` → `{ files, truncated, skippedEncrypted }` (metadata only, never throws on empty)
- `write(zip, accountId, userId, plan)` → `{ bytes, incomplete }`, one file in memory at a time

## Client
- `api.listIncomeVault(query)`, `api.exportIncomeZip(query)`
- `useReceiptVault()` owns the filters; income mode reads `search`, period, dates and amounts from them.
- Period preset `lastYear` = 1 January to 31 December of the previous year.
