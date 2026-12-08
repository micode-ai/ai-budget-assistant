# Contract: expense document attachments

Module: `apps/api/src/modules/expenses` (`expense-documents.util.ts`, `expense-documents.service.ts`).
All routes under `JwtAuthGuard + AccountContextGuard`; `:id` is an expense id OR clientId, resolved within `req.accountId`.

| Route | Guard | Body / result |
|---|---|---|
| `GET /expenses/:id/documents` | member | `ExpenseDocumentMeta[]` (no bytes) |
| `POST /expenses/:id/documents` | `ViewerBlockGuard` | `{ name, mimeType, dataBase64 }` -> `ExpenseDocumentMeta` |
| `GET /expenses/:id/documents/:docId` | member | `{ ...meta, dataBase64 }` |
| `DELETE /expenses/:id/documents/:docId` | `ViewerBlockGuard` | `{ success: true }` |

`ExpenseDocumentMeta = { id, name, mimeType, sizeBytes, createdAt }` (`@budget/shared-types`).

Errors (400 unless noted): `document_mime` (allowed: pdf, jpeg, png, webp), `document_empty`, `document_size` (>5 MB decoded),
`document_name`; 409 `documents_limit` (3 per expense), 409 `documents_encrypted`; 404 expense/document missing.

Invariants: list never selects bytes; every query filters via the expense's `accountId`; the doc lookup also
requires `expenseId` match (no cross-expense id guessing); the name is stripped of path separators/control chars;
`/documents` routes are not shadowed by `@Get(':id')`. Cascade delete with the expense.
Mobile: render photos from a file URI via `materializeReceipt`, never keep base64 in state; PDF opens/shares as a file.
