# Open password-protected PDFs: plan

Idea: [`password-protected-pdf-import`](../product-ideas/password-protected-pdf-import.md).
Contract: [`password-protected-pdf-import`](../contracts/password-protected-pdf-import.md).

## API
- [x] `common/pdf/pdf-password.ts`: recognise the parser's password error, build the 400
- [x] Bank statement preview: accept multipart `password`, pass it to both text extractions
- [x] Receipt scan: `password` in the request schema (API and shared-utils twins), text and
      scanned-page paths, refund the AI charge on a password error
- [x] Never send a locked file or the password to the AI provider
- [x] Specs, including a real locked PDF

## Mobile and desktop web (one shared component)
- [x] Password dialog (store + host at the root), retry loop
- [x] Import hub, desktop file drop, column mapper, AI consent retry
- [x] Receipt scanner: picker, share-to-capture, desktop drop, income receipt
- [x] Expense detail: "Extract items" / "Read item discounts" on a locked stored PDF
- [x] i18n in all 11 locales

## Docs
- [x] Help sections in 11 languages, wiki, idea status
