# Plan: expense document attachments (`expense-document-attachments`)

Decision: a NEW table `expense_documents` (not an extension of `expense_receipt_parts`). Parts are an ordered
top-to-bottom receipt read by OCR/AI paths and are image-only by contract (`parts_with_pdf`); documents are
unordered proof (PDF or photo) with a name, never read by a model. Limits: 3 files per expense, 5 MB each.
E2EE: an expense with `encryptedPayload` rejects uploads (409 `documents_encrypted`) - no client-side file encryption yet.
Tier: free on every tier (small caps are the quota).

- [x] 1. Plan and contract (`docs/contracts/expense-document-attachments.md`)
- [x] 2. Prisma model + migration `expense_documents`
- [x] 3. shared-types `ExpenseDocumentMeta`
- [x] 4. API: validation util + service + routes (list/upload/download/delete) + spec
- [x] 5. Mobile: api client + `ExpenseDocumentsSection` on expense detail + i18n (11 locales)
- [ ] 6. Receipt vault ZIP integration (follow-up)
- [ ] 7. Desktop web dialog host check (follow-up; section is shared and renders on web)
- [x] 8. Wiki page + log, idea status -> building
