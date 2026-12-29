# Export all my data

*Hub: [api](../api.md) · related: [account-backups](account-backups.md), [receipt-vault](receipt-vault.md)*

## What this is

One ZIP with everything the server holds about the signed-in user, across every account: the
"take it with you" counterpart of the per-account [backup](account-backups.md).

## Entry points

- `apps/api/src/modules/backups/data-export.controller.ts` — `GET /users/me/export?includeReceipts=`
- `apps/api/src/modules/backups/data-export.service.ts` — limits, ZIP layout, CSV, attachments
- `apps/api/src/modules/backups/data-export-records.ts` — `loadProfile`, `loadUserRecords`,
  `ownExchanges`
- `apps/api/src/modules/backups/backups.service.ts` — `buildBackup(accountId, authorUserId?)`
- `apps/mobile/src/components/settings/data/ExportAllDataCard.tsx` — Settings → Data & Reports,
  phone and desktop

## Key concepts

The route has no `X-Account-Id`: accounts come from the caller's memberships. Each account is
written as a normal backup file, so **Import Backup** reads it. What the backup does not carry
(chats, goals, investments, shopping lists, …) goes into `user-data.json` from one declarative
list in `loadUserRecords`. The archive is streamed with the receipt vault's `ZipStreamWriter`.

## Invariants

- **Ownership decides the scope.** `Account.ownerId` = caller → every row. Otherwise only rows the
  caller authored; models with no author column, and children, are owned-only. A member can back up
  a shared account whole, but this file is "my data", so it must not collect other people's.
- **Income documents are exported to their author only**, owned account or not ([income-documents](income-documents.md)).
- **In chats, a message is its author's, and so is what quotes it**: another user's conversation
  title is their first message, and an assistant reply in a shared chat quotes whoever asked.
- **Profile columns are an allow-list** (`loadProfile`). `User` holds codes and tokens; a new column
  must not reach a downloadable file by default. The same applies to `ShoppingList.guestToken`,
  group guest tokens and the bill-split `token`/`groupToken`.
- **A new model holding user-entered data is added to `loadUserRecords`** (or to the backup), or it
  is silently missing from the export. Nothing checks this.
- **One export at a time per process**: a whole account is held in memory on a small heap. A reader
  stalled for 60 s is destroyed so it cannot keep the slot; waiting on `drain` alone never returns
  after a disconnect.
- **A failure after headers destroys the connection**, so a truncated archive never looks complete.
- The export writes no `BackupHistory` row: it must not reset the
  [backup freshness reminder](account-backups.md).

## Known gaps

- No size cap or paging on the JSON part; only attachments are capped (100 MB).
- E2EE accounts are exported as stored, without key material: unreadable outside the app.
- Soft-deleted rows, inbound e-receipts, generated reports and insights are not included.
- The app has no self-service profile deletion button (only `DELETE /users/me`), so the export does
  not sit beside one.
- The limits are per process, not across replicas.

## History

ABA-1001 — first version. ABA-1100 — shopping item photos in `shopping/`, under the same 100 MB cap.
