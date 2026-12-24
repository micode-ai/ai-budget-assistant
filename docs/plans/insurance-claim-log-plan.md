# Plan: claims and documents on an insurance policy

Idea: `docs/product-ideas/insurance-claim-log.md`. Contract: `docs/contracts/insurance-claim-log.md`.

## Decisions
- Build the full sketch (documents **and** claim log), not documents only.
- Server-only, online, like expense documents: no SQLite table, no sync.
- Files reuse the expense-document validation and card UI; separate `policy_documents` table (up to 5 files).
- Encrypted accounts (tier >= 1): no new files and no claim notes; claims (date, amount, status) still work.
- Shared accounts: every member reads, editors write; the form says so. No model, bot or public API reads any of it.
- A linked income is shown and supplies the received figure; the income itself is not changed or netted.
- One income can be linked to one claim only, so it is never counted twice.

## Tasks
- [x] shared-types: record, claim, totals
- [x] Prisma: `PolicyDocument`, `InsuranceClaim`, migration
- [x] API: `PolicyRecordsService` + controller + DTOs, specs
- [x] Data export: claims and policy files
- [x] Mobile: shared `DocumentsCard`, `PolicyRecordSection`, claim form, API client
- [x] i18n (11 locales)
- [x] Typecheck, tests, review
- [x] Wiki, help, issue, idea status
