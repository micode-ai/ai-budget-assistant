---
id: import-batch-history
title: 'Import batch history — see and undo past imports'
status: building
priority: P2
created_at: 2026-05-25
jira_ticket:
orchestration_run: 9b789a09-7ceb-4d88-8242-23a2ca95660b
---

# Import batch history — see and undo past imports

## User story
As a user who imports bank statements, I want to see a log of what I've imported and be able to undo an accidental import, so that I don't have to manually delete dozens of transactions one by one when I import the wrong file.

## Value hypothesis
The bank import hub (`app/settings/import/index.tsx`) shows the bank list and saved column mappings but has no history of past imports. A user who imports a duplicate file or selects the wrong date range currently has no recovery path — they must find and delete each transaction individually. Providing a "last 10 imports" list with a rollback button removes a major pain point and lowers the barrier to trying the import feature (fear of mistakes keeps cautious users away).

## Sketch
- New `import_batches` Prisma table: `id`, `accountId`, `userId`, `source` (wise/bank:mbank/etc.), `importedAt`, `rowCount`, `status` (committed/rolled_back). Migration: `20260525000000_add_import_batches`.
- Both `POST /import/wise/commit` and `POST /import/bank/commit` create an `ImportBatch` row and record the batch `id` on each created `Expense`, `Income`, `CurrencyExchange` (new nullable `importBatchId` FK column).
- New endpoint: `DELETE /import/batches/:id` — soft-deletes all transactions with that `importBatchId` (sets `isDeleted: true`) and marks the batch `status: 'rolled_back'`. Scoped to `accountId`.
- New endpoint: `GET /import/batches` — list last 20 batches for the account.
- Mobile: add "Past imports" section at the bottom of `app/settings/import/index.tsx`. Each row shows source bank, date, count ("47 transactions"). A long-press or swipe reveals an "Undo" button (confirmation alert before rollback). After undo, force-refresh expense/income stores.

## Open questions
- How long to retain rollback capability? (Suggest: only allow within 30 days of import, or only if no transaction in the batch has been manually edited.)
- Rollback should also remove `externalRef` dedup records so the same file can be re-imported cleanly — verify this.
- Should `importBatchId` be added to all three tables (Expense, Income, CurrencyExchange) or only Expense/Income?

## Cost estimate
4–5 days: two migrations, endpoint pair (list + delete), mobile history UI, store refresh wiring, i18n strings.
