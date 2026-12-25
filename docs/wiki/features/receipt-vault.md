# Receipt vault

*Hub: [mobile-app](../mobile-app.md) · related: [receipt-image-memory](receipt-image-memory.md)*

## What this is
One screen (`/receipts`) with an Expenses / Income switch. The Expenses tab lists every saved receipt image of the current account; the Income tab lists the files on the caller's own incomes ([income-documents](income-documents.md)). Receipts are filterable by free text, a period preset or calendar-picked days, a merchant picked from the merchants that have receipts, a category and an amount range. A tap opens the normal expense detail. Phone: two-column grid. Desktop web (>=1024): a dense table with a preview pane.

## Entry points
Reached from, in order of prominence: the receipt icon in the phone Transactions header (`ExpensesMobile.tsx`), the **Receipts** button in the desktop transactions toolbar (`ExpensesDesktop.tsx`), the opt-in `receipts` quick action (`quickActionStore.ts`, default hidden; phone strip and desktop rail via `railQuickLinks.ts`), and the **All receipts** link on the chat `show_receipt` card (`ReceiptResult.tsx`). Deliberately NOT in Settings — receipts are data, and browsing them is a way of finding a transaction.

- `apps/api/src/modules/expenses/expense-receipts.service.ts` — `listReceipts` and `listReceiptMerchants`; routes `GET /expenses/receipts` and `GET /expenses/receipts/merchants` in `expenses.controller.ts`
- `apps/mobile/src/features/receipt/receiptVault.ts` — pure query building and page merging
- `apps/mobile/src/hooks/useReceiptVault.ts` — filters, paging, account reset
- `apps/mobile/src/components/receipt/vault/` — `ReceiptVaultView(.web)`, `ReceiptVaultMobile`, `ReceiptVaultDesktop`, `ReceiptVaultFilters`, `ReceiptThumb`, `ReceiptPdfPreview(.web)`

## Key concepts
**No stored thumbnails.** The list returns metadata only; `ReceiptThumb` fetches the image on demand (`GET /expenses/:id/receipt-image`), writes it through `materializeReceipt` (cache file on native, data URL on web) and releases the file on unmount. Virtualised rows mean only visible ones fetch.

**Filters.** Only the search and the amounts are typed. The period is a preset (`periodRange` turns it into local `YYYY-MM-DD` bounds) or two days from the shared `DatePicker`; the merchant comes from `GET /expenses/receipts/merchants` (case variants folded, so it matches the case-insensitive `merchant` filter); the category is sent as `categoryId` when the device id is a UUID (the server matches `id` OR `clientId`) and as `categoryName` for a seeded `default-*` one.

**PDF receipts.** Rows carry `isPdf`. `<Image>` cannot draw a PDF and Android's WebView has no PDF viewer, so `usePdfPages` (`components/receipt/pdf/`) renders pages to JPEGs with pdf.js (`features/receipt/pdfRaster.ts`, pinned cdnjs version; a hidden short-lived WebView on native, in-page on web) and stores them through `materializeReceipt` like photos. Used by the vault thumbnail, the expense screen's `ReceiptSection` and the chat receipt card; each falls back to a document tile on failure. The desktop preview pane instead embeds the file through a `blob:` URL (`ReceiptPdfPreview.web.tsx`) — Chromium will not render a `data:` PDF in a frame.

**Encrypted accounts.** Rows with `encryptedPayload` come back with `encrypted: true`; the screen shows the date and a lock label only, and any text or amount filter excludes them.

**ZIP export (ABA-911).** An **Export ZIP** button (`ReceiptVaultExportButton`, phone and desktop) calls `GET /expenses/receipts/export` with the current filters. `ReceiptVaultExportService` plans from metadata, then streams a STORE-mode ZIP (`common/utils/zip-stream.ts`) of every image/PDF part plus `index.csv` (date, merchant, amount, currency, category, file). Native shares the downloaded file, web downloads it. Free on every tier. Caps: 100 receipts, 100 MB (`export-incomplete.txt` when the byte cap stops it).

**Income tab (ABA-1045).** `IncomeVaultService` (`apps/api/src/modules/incomes/income-vault.service.ts`, provided by both the incomes and expenses modules) serves `GET /incomes/documents` (one row per file) and `/incomes/documents/export`. It shares the screen's filter state, minus merchant and category; `useVaultScreen`, `ReceiptVaultShell` and `IncomeVaultList` (one component, phone cards and desktop table) are the client side.

**Both in one archive.** `receipts/export?includeIncome=true` adds `income/` and `income-index.csv`. Only the date range carries over, because the other filters describe expenses. Income files are written first and share the 100 MB budget: they are small and the reason for a tax-year export, and the Income tab can export them alone, so no split by type is needed.

## Invariants
- Every income-vault query and byte read is narrowed to `accountId` AND the caller's `userId`; the role gives nothing extra (the rule of [income-documents](income-documents.md)).
- `GET /incomes/documents` and `/documents/export` are declared before `@Get(':id')`.
- The export's `where` is `buildReceiptVaultWhere`, the same function the list uses — never a copy, or "export what I see" drifts. `receipts/export` is declared before `@Get(':id')`.
- Export bytes are loaded one expense at a time and written with backpressure; a failure after headers destroys the connection rather than ending a truncated-but-valid ZIP. CSV cells starting `= + - @` are quoted against formula injection.
- `GET /expenses/receipts` is declared before `@Get(':id')`, or `receipts` is captured as an id.
- The list query never selects `receiptImage` bytes.
- The hook runs above the width switch in `ReceiptVaultView.web.tsx`, so a resize across 1024 keeps filters and rows.
- A failed load sets `error` and is never rendered as "no receipts".
- `endDate` is inclusive: the server compares against the end of that day, never `lte` midnight, which dropped the last day's receipts.
- `receipts/merchants` is declared before `@Get(':id')` too.
- A rendered PDF page is drawn `contain` at a page-friendly height (`pdfPageThumbnail` in `ReceiptSection`), never in the photos' 200pt `cover` strip: that strip showed a blank band of an A4 page on desktop and read as "no receipt" (ABA-905).
- Thumbnails never keep base64 in component state ([receipt-image-memory](receipt-image-memory.md)); PDF page images are clamped in width and count and go through `materializeReceipt`, and the rasterizer WebView unmounts once it has delivered.
- The pdf.js render uses `intent: 'print'`. A `display` render waits on `requestAnimationFrame`, which Android never fires for the hidden off-screen WebView — the preview hung with no error. Headless Chrome fires it, so a desktop check cannot catch this; stub `requestAnimationFrame` when testing.

## Known gaps
- E2EE rows are left out of the ZIP (counted in `X-Export-Skipped-Encrypted`; all-encrypted -> 409). The on-device export path is not built. The native client buffers the whole ZIP as a Blob, hence the 100 MB cap.
- Multi-select share as one PDF is not built (no PDF library; expo-sharing takes one file).
- Saved-filter views are not reused; filters are local to the screen.
- PDF pages render only with network (pdf.js comes from cdnjs); offline a PDF stays a tile. At most five pages are rendered.

## History
[ABA-1045](https://github.com/micode-ai/ai-budget-assistant/issues/1088) added the Income tab, the "Last year" preset and income files in the ZIP. The screen kept the name "Receipts".
[ABA-871](https://github.com/micode-ai/ai-budget-assistant/issues/911) built it, with the entry in the Settings hub. [ABA-872](https://github.com/micode-ai/ai-budget-assistant/issues/912) moved the entry to Transactions (phone and desktop), added the quick action and the chat link, and dropped the Settings row. [ABA-873](https://github.com/micode-ai/ai-budget-assistant/issues/913) replaced typed filters with picked ones (period chips, calendar, merchant and category pickers), made `endDate` inclusive and added PDF previews. [ABA-874](https://github.com/micode-ai/ai-budget-assistant/issues/914) rendered PDF receipts as page images on the phone (vault, expense screen, chat). [ABA-876](https://github.com/micode-ai/ai-budget-assistant/issues/916) fixed the Android hang (print intent). [ABA-905](https://github.com/micode-ai/ai-budget-assistant/issues/945) made the expense screen show the whole PDF page instead of a cropped blank band. [ABA-911](https://github.com/micode-ai/ai-budget-assistant/issues/951) added the filtered ZIP export.
