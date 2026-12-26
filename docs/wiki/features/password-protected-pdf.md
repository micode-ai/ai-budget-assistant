# Password-protected PDFs

## What this is
A locked PDF from a bank, card issuer or utility can be imported or scanned: the app asks for its
password and retries. Phone and desktop web share one dialog.
Contract: `docs/contracts/password-protected-pdf-import.md`.

## Entry points
- API: `apps/api/src/common/pdf/pdf-password.ts`; `modules/import-bank/utils/pdf-text.ts`;
  `modules/ai/services/receipt-pdf.service.ts`; `POST /import/bank/preview` (multipart `password`)
  and `POST /ai/scan-receipt` (JSON `password`).
- Mobile/web: `src/features/pdfPassword/withPdfPassword.ts`, `src/stores/pdfPasswordStore.ts`,
  `src/components/PdfPasswordHost.tsx` (mounted in `app/_layout.tsx`). Callers:
  `previewStatement`, the column mapper, the AI-consent screen, `useReceiptScanner`, `ReceiptSection`.

## Key concepts
The server answers `PDF_PASSWORD_REQUIRED` or `PDF_PASSWORD_INCORRECT`; `withPdfPassword` turns
either into a question and runs the same request again. The import keeps the working password in
`importStore.filePassword` (memory only) so a re-preview of the same file does not ask twice.
A scanned (image) PDF is rendered by `pdftoppm`, which gets the password as `-opw`/`-upw`.

## Invariants
- A new path that uploads a PDF wraps its request in `withPdfPassword`, or a locked file is a dead
  end there again.
- The password is never stored, logged, put in a URL or sent to the AI provider. That is why the
  raw-file OCR fallback is refused when a password was needed, and why a `pdftoppm` spawn error is
  rethrown with its message only (the original carries the arguments).
- On web the dialog is a plain text field masked with `-webkit-text-security`, never `type="password"`:
  Chrome fills a password field with the saved account password whatever `autoComplete` says, and the
  e-mail into the search box behind the dialog.
- A password error refunds the scan charge: `AiUsageGuard` charges before the handler runs.
- Setting a new `fileAsset` clears `filePassword`. pdf.js rejects a password sent for a file whose
  only protection is an owner password, although that file opens without one.

## Testing
Jest cannot load the pdf.js worker (dynamic import), so `common/pdf/pdf-password.spec.ts` runs
`pdf-parse` on really encrypted fixtures in a plain Node child process.

## Known gaps
- Chat bots and e-mail forwarding have no way to ask; a locked file fails there as before.
- The receipt kept with an expense is the original, still-locked file, and its in-app page preview
  does not open.
- While the password is rendering a scanned PDF it is visible in the API container's process list.
- `pdftoppm` keeps 32 bytes of a password, so a longer one on a scanned PDF answers
  `PDF_PASSWORD_UNSUPPORTED` (not verified against the binary).
- Locked-file requests are refunded and `/ai/scan-receipt` has no rate limit of its own.
- Scanned-page rendering with a password was not run against a real `pdftoppm` when it shipped.

## History
[ABA-1053](https://github.com/micode-ai/ai-budget-assistant/issues/1096). Before it, a locked file
surfaced as a generic parse failure and looked like an unsupported bank.
