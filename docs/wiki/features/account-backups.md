# Account backups (export / restore)

*Hub: [api](../api.md) · related: [client-id-resolution](client-id-resolution.md)*

## What this is

A user-facing JSON snapshot of one account — export it to a file, restore it into the same or
another account. Not the server's database backup: that is the nightly `pg_dump` in
`backup-db.yml` (see `docs/ops/restore-runbook.md`).

## Entry points

- `apps/api/src/modules/backups/backups.controller.ts` — `POST /backups/export`,
  `POST /backups/restore`, `GET /backups/history` (class-level `JwtAuthGuard` + `AccountContextGuard`)
- `apps/api/src/modules/backups/backups.service.ts` — `exportBackup`, `restoreBackup`, the
  per-entity `restore*` helpers, `RestoreAbort`
- `apps/mobile/src/services/reports.api.ts` — `downloadBackupData()` → `{ blob, fileName }`
- `apps/mobile/src/stores/reportStore.ts` — `exportBackup()` → `BackupExportResult`,
  `restoreBackup()`, `loadBackupHistory()`
- Freshness reminder: `GET /backups/status`, `DELETE /backups/history/:id`;
  `apps/mobile/src/features/backup/backupFreshness.ts`, `apps/mobile/src/stores/backupStatusStore.ts`,
  `apps/mobile/src/components/home/BackupReminderCard.tsx`,
  `apps/mobile/src/components/settings/data/BackupStatusRow.tsx`

## Key concepts

**Export** loads the account's live expenses (with items, tags, splits, project links), incomes,
budgets, categories, tags, projects, wallet balances and currency exchanges, serializes the result
**once**, and sends that string straight to the response body via `@Res()`. The filename travels in
`X-Backup-Filename` (plus `Content-Disposition`). The object carries `version` and `data` at the
**top level**, so restore validates it directly with no outer envelope.

**Restore** parses the JSON, rejects a missing or newer `version`, and replays categories, tags,
projects, budgets, wallet balances, expenses, incomes and exchanges, deduplicating by `clientId`
(categories by name + type, with `parentId` resolved in a second pass; tags by name). `overwrite` decides whether an existing match is updated or skipped.

**The mobile client calls export once** and reports a `BackupExportResult` status — `saved` (Android
SAF folder picker, with the path), `shared` (system share sheet), `cancelled`, or `error` — so the
UI only claims success when the file actually landed somewhere.

**Backup freshness** comes from the server: the newest `BackupHistory` row of this user and account,
so web and app agree. The settings row warns when there is none or it is 90 days old. The home card
needs more than 100 transactions (20 at `encryptionTier >= 2`), an editor role and no dismissal in
the last 60 days (device-local, per account). The count is server-side because web has no SQLite.
No push or e-mail, by design.

## Invariants

**A history row must mean a file the user could keep.** The row is written when the export is sent,
before the file is saved, so the client discards it (`X-Backup-Id`, CORS-exposed) when the save is
cancelled or fails, naming the exported account rather than the current one. The delete is limited to
the caller's own row from the last hour, and has no `ViewerBlockGuard` because a viewer may export.

**Never re-serialize the export.** Returning `data: backup` through Nest tripled peak memory and
OOM-crashed the API. The service builds the JSON string once and the controller `res.send`s it.

**`Expense.receiptImage` is stripped from the export.** A `Bytes` field serializes to a per-byte
integer array (~4-6x its size) and was the main reason backups passed 50 MB; restore never reads it
back. The extra photos of a long receipt (`ExpenseReceiptPart`, [long-receipt](long-receipt.md)) are
skipped the same way: never exported, ignored on restore. It is set to `undefined` in JS after the query — query-level Prisma `omit` types as `never` in
this client setup.

**Never reuse a source row's `id`.** Ids are global primary keys; reusing them threw
`Unique constraint failed on (id)` when restoring into any account that still held those rows.
Created rows get fresh DB ids, and `expense.categoryId`/`income.categoryId` are remapped through the
old→new category-id map built while restoring categories (unmapped → `null`).

**Restore is atomic.** Everything runs in one interactive `$transaction` (timeout 180 s). Any
per-row error is collected and `RestoreAbort` is thrown to roll the whole thing back; the caller
gets the errors with empty counts. A partial import is worse than none, because a retry would then
dedup against half-restored data.

**The request body limit is 50 MB** (`express.json` in `main.ts`); with the API heap set by
`NODE_OPTIONS` in `docker-compose.prod.yml`. Keep the two in mind together when backups grow.

**Restore brings back what the export carries.** Line items, category splits, tags and project links
are re-created against the target account's ids — categories, tags and projects each go through a
backup-id → new-id map, and a split whose category did not come across is dropped rather than left
dangling. On `overwrite` the current children are soft-deleted first, so the expense ends with the
backup's set, not a union. `merchant`, `depositAmount`, debt, recurring, planned and split-receivable
fields travel too; `externalRef` is kept unless another row in the account already holds it (that
row is the imported transaction, and the duplicate would abort the whole restore). Before ABA-626
only the expense row's own core columns were restored.

**`POST /backups/restore` is viewer-blocked** (`ViewerBlockGuard`) — it writes, and with `overwrite`
rewrites, account data.

## Known gaps

- A dismissed share sheet still counts as a backup (the iOS route, and Android's fallback):
  `expo-sharing` cannot report a cancel. So does an app killed while the folder picker is open.
- Builds older than the freshness reminder never discard a cancelled export.
- Not carried across: the receipt image (stripped from the export), the import batch, the trip
  payer (`paidByUserId`) and the linked debt income/expense — each points at a row of the source
  account. Every restored row is attributed to the restoring user.

**Children** (`Child`, `ExpenseChild`, line `childId`) are exported and restored with the account — see [child-costs](child-costs.md).

## History

ABA-1001 — `exportBackup` split over `buildBackup`, which [data-export](data-export.md) reuses.
ABA-163 — streamed export, receipt-image strip, fresh ids, atomic restore.
