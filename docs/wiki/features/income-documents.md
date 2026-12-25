# Income documents (payslip / invoice)

*Hub: [mobile-app](../mobile-app.md) · related: [expense-documents](expense-documents.md), [data-export](data-export.md), [account-backups](account-backups.md)*

## What this is
An income can carry up to 3 attached files (PDF, JPEG, PNG or WebP, 5 MB each): a payslip or the
invoice the user issued, kept for tax time. Free in every account type.

## Entry points
- `apps/api/src/modules/incomes/income-documents.service.ts` — routes in `incomes.controller.ts`
- `apps/api/prisma/schema.prisma` — `IncomeDocument` (`income_documents`, cascade with the income)
- `apps/mobile/src/components/income/detail/IncomeDocumentsSection.tsx` — on `app/income/[id].tsx` and the desktop `ExpenseDialog.tsx`
- `apps/mobile/src/stores/incomeDocumentMarksStore.ts`, `apps/mobile/src/hooks/useIncomeDocumentMarks.ts` — the paperclip mark

## Key concepts
Types, caps, error codes and the card are those of [expense documents](expense-documents.md)
(`decodeExpenseDocument`, `DocumentsCard`); change them for both.

The mark is online-only: `GET /incomes/document-marks` returns the ids, nothing is stored in SQLite
or carried by sync.

## Invariants
- **Only the member who added the income reaches its files**, the account owner included (403
  `documents_forbidden`), and only they see the mark or get the files in "Export all my data". A
  payslip says far more than the income row. This differs from expense documents on purpose.
- **Nothing may rewrite `Income.userId`** once set: it is the access check. Backup restore with
  overwrite used to set it to whoever ran the restore.
- The card draws nothing until the list has loaded, so a failed load never reads as "no documents".
- `GET /incomes/document-marks` is declared before `@Get(':id')`.
- An income with `encryptedPayload` refuses uploads (409 `documents_encrypted`).

## Known gaps
- Account backups do not carry the bytes. Browsing and ZIP export are in the [receipt vault](receipt-vault.md) (ABA-1045).
- No offline queue, no bot upload path.
- A soft-deleted income keeps its files in the database (and in backups of it) until a hard delete.
  Recording an income as a transfer deletes the income, so its files stop being reachable.
- If the author leaves a shared account, nobody else can open the files.

## History
[ABA-1032](https://github.com/micode-ai/ai-budget-assistant/issues/1075) — built from the product idea `income-documents`.
