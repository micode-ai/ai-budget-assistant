# Expense documents (invoice PDF / warranty photo)

*Hub: [mobile-app](../mobile-app.md) · related: [receipt-vault](receipt-vault.md), [receipt-image-memory](receipt-image-memory.md)*

## What this is
An expense can carry up to 3 attached files (PDF, JPEG, PNG or WebP, 5 MB each) next to its receipt: an invoice that arrived by mail, a warranty card photo. The expense detail screen shows an **Documents** card (name, size; tap opens/shares; trash deletes; "Add document" picks a file).

- `apps/api/src/modules/expenses/expense-documents.service.ts`, `expense-documents.util.ts` — routes `GET/POST /expenses/:id/documents`, `GET/DELETE /expenses/:id/documents/:docId` in `expenses.controller.ts`
- `apps/api/prisma/schema.prisma` — `ExpenseDocument` (`expense_documents`, cascade with the expense)
- `apps/mobile/src/components/expenses/detail/ExpenseDocumentsSection.tsx`, `apps/mobile/src/features/receipt/expenseDocuments.ts`

## Key concepts
**A new table, not `expense_receipt_parts`.** Parts are an ordered top-to-bottom receipt that OCR/AI paths read and are image-only by contract (`parts_with_pdf`). Documents are unordered proof, carry a name, and no model ever reads them.
**Photos are downscaled** on the device with `compressAndEncodeImage` before upload; a PDF is sent as picked. Opening materializes a file via `materializeNamedDocument` (data URL on web, where `a.download` carries the name), shares it, then releases it; base64 is never kept in state. On Android the share target names the attachment after the FILE, so the file is written under the document's own name (`shareFileName` sanitises it and fixes the extension) inside its own `share-<n>` cache folder, which `releaseReceipt` removes with it.
The list/add/open/delete card is `src/components/shared/DocumentsCard.tsx`, shared with [insurance policy files](insurance-policies.md); change it for both.
**Free on every tier**; the 3 x 5 MB caps are the quota.

## Invariants
- The list never selects `data`; every lookup resolves the expense by `accountId` first and the document by `(id, expenseId)`, so a doc id cannot be guessed across expenses.
- The upload body is inline-typed, so the controller picks the three fields explicitly; validation (mime, size, name sanitising) lives in `decodeExpenseDocument`.
- An expense with `encryptedPayload` refuses uploads (409 `documents_encrypted`); the card hides the add button. File bodies are not E2EE-encrypted yet.
- Writes are behind `ViewerBlockGuard` and `TripArchivedGuard`.
- The card is mounted in BOTH expense surfaces: `app/expense/[id].tsx` (phone, narrow web) and the desktop `ExpenseDialog.tsx` (web ≥1024). The first release mounted it only in the route, so desktop users never saw it.
- Never share a document through `materializeReceipt`: its `receipt-<id>-<n>` name is what the recipient sees on Android (ABA-967).
- Stable error codes: `document_mime`, `document_empty`, `document_size`, `document_name`, `documents_limit`, `documents_encrypted` (mapped by `documentErrorKey`).

Incomes have the same card and validation with a stricter access rule: [income-documents](income-documents.md).

## Known gaps
- Not yet in the receipt vault browse or the ZIP export (`ReceiptVaultExportService`); next step is to add documents as extra entries and an `index.csv` column.
- No offline queue: add/delete need a connection. No bot upload path. Desktop web shows the same card inside the expense dialog (`components/expenses/desktop/ExpenseDialog.tsx`); there is no dedicated desktop layout.
- Included in account backups: no (bytes are excluded like receipt images).

## History
[ABA-942](https://github.com/micode-ai/ai-budget-assistant/issues/983) built it (idea `expense-document-attachments`).
- [ABA-967](https://github.com/micode-ai/ai-budget-assistant/issues/1008): Android shared documents as `receipt-doc-<id>-<n>.jpg`; they now keep their own name.
