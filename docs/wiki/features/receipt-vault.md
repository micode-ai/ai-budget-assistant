# Receipt vault

*Hub: [mobile-app](../mobile-app.md) · related: [receipt-image-memory](receipt-image-memory.md)*

## What this is
One screen (`/receipts`, entry in the settings hub) listing every saved receipt image of the current account, filterable by merchant/description, date range and amount. A tap opens the normal expense detail. Phone: two-column grid. Desktop web (>=1024): a dense table with a preview pane.

## Entry points
- `apps/api/src/modules/expenses/expenses.service.ts` — `listReceipts`; route `GET /expenses/receipts` in `expenses.controller.ts`
- `apps/mobile/src/features/receipt/receiptVault.ts` — pure query building and page merging
- `apps/mobile/src/hooks/useReceiptVault.ts` — filters, paging, account reset
- `apps/mobile/src/components/receipt/vault/` — `ReceiptVaultView(.web)`, `ReceiptVaultMobile`, `ReceiptVaultDesktop`, `ReceiptThumb`

## Key concepts
**No stored thumbnails.** The list returns metadata only; `ReceiptThumb` fetches the image on demand (`GET /expenses/:id/receipt-image`), writes it through `materializeReceipt` (cache file on native, data URL on web) and releases the file on unmount. Virtualised rows mean only visible ones fetch.

**Encrypted accounts.** Rows with `encryptedPayload` come back with `encrypted: true`; the screen shows the date and a lock label only, and any text or amount filter excludes them.

## Invariants
- `GET /expenses/receipts` is declared before `@Get(':id')`, or `receipts` is captured as an id.
- The list query never selects `receiptImage` bytes.
- The hook runs above the width switch in `ReceiptVaultView.web.tsx`, so a resize across 1024 keeps filters and rows.
- A failed load sets `error` and is never rendered as "no receipts".
- Thumbnails never keep base64 in component state ([receipt-image-memory](receipt-image-memory.md)).

## Known gaps
- Multi-select share as one PDF is not built (no PDF library; expo-sharing takes one file).
- Saved-filter views are not reused; filters are local to the screen.
- Date filters are typed `YYYY-MM-DD` text, not a date picker.

## History
[ABA-871](https://github.com/micode-ai/ai-budget-assistant/issues/911).
