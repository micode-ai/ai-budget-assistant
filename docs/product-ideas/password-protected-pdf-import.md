---
id: password-protected-pdf-import
title: 'Open password-protected PDF statements and invoices by asking for the password'
status: building
priority: P2
created_at: 2026-12-26
jira_ticket:
orchestration_run: 48477187-ce2d-4d98-bd8c-44c5e2b0a713
---

# Open password-protected PDF statements and invoices by asking for the password

## User story
As a user whose bank or utility sends locked PDFs, I want to type the password once, so that I can import the file without first removing the protection with another tool.

## Value hypothesis
Some banks, card issuers and utilities encrypt the PDFs they send. The import code has no password handling: `extractPdfText` passes none, and a failure becomes a generic `PARSE_FAILED`. The user cannot tell that the lock is the problem, and is likely to conclude the bank is not supported.

## Sketch
- Detect the parser's password error and return a specific code, `PDF_PASSWORD_REQUIRED`.
- Show a password field on the import and receipt screens, and retry with it. A wrong password says so.
- Use the password for that request only. It is never stored or logged.
- Apply the same to PDF receipt scans and shared files.

## Open questions
- How common is this in the target markets? Count `PARSE_FAILED` on PDF uploads and ask in support before building. Not tested with a real locked file.
- Sending a document password to the server needs a clear line of copy about what happens to it.

## Cost estimate
About 1 to 2 days.
