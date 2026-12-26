# Contract: password-protected PDFs

## Error codes (HTTP 400, body `{ code, message }`)

| Code | When |
|---|---|
| `PDF_PASSWORD_REQUIRED` | the PDF needs a password and none was sent |
| `PDF_PASSWORD_INCORRECT` | a password was sent and the parser rejected it |
| `PDF_PASSWORD_UNSUPPORTED` | a scanned PDF opened but its pages could not be rendered with the password (receipt scan only; the client shows the message and does not ask again) |

## Requests

| Endpoint | New field |
|---|---|
| `POST /import/bank/preview` | multipart field `password` |
| `POST /ai/scan-receipt` | JSON `password`, max 128 characters, only meaningful with `mimeType: application/pdf` |

`commit` takes no password: it receives parsed rows, not the file.

## Rules
- The password lives for one request. It is not stored, logged, put in a URL or sent to the AI
  provider. On the device it stays in memory only.
- A password error charges no AI usage.
- A locked PDF is never uploaded to the AI provider as a raw file.
- A PDF with only an owner password (printing/copy restrictions) opens with no prompt.
- An empty password field is the same as none.

## Modules
- API `common/pdf/pdf-password.ts`: `toPdfPasswordError(error, password)` returns the
  `BadRequestException` for a parser password error, otherwise `null`.
- Mobile `features/pdfPassword/withPdfPassword.ts`:
  `withPdfPassword(run, { password?, fileName? })` calls `run(password)`, asks and retries on
  either code, resolves `{ value, password }`, and throws `PdfPasswordCancelledError` when the
  user gives up.
- Mobile `stores/pdfPasswordStore.ts` + `components/PdfPasswordHost.tsx`: the one dialog for
  phone, desktop web and every entry point.

## Out of scope
Chat bots and e-mail forwarding (no way to ask for a password there). A stored receipt
attachment stays the original, still-locked file.
