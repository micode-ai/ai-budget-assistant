# Receipt duplicate warning

## What this is
Warns before a receipt is recorded twice — in the app (phone and web) and in the Telegram,
WhatsApp and Slack bots. Two stages: the same FILE is caught before OCR spends an AI request; the
same RECEIPT in a different file is caught after OCR, before the save. Both only warn; nothing
blocks a save.

## Entry points
- `apps/api/src/modules/expenses/receipt-duplicate.service.ts` — `receiptFingerprint`,
  `ReceiptDuplicateService.findByFingerprint` / `findLikely`, pure `pickLikelyDuplicate`.
- `apps/api/src/modules/ai/ai.controller.ts` — `GET /ai/receipt-duplicate?fingerprint=` (stage 1).
- `apps/api/src/modules/ai/services/ocr.service.ts` — `withDuplicateInfo` (stage 2, on every scan).
- `apps/mobile/src/features/receipt/useReceiptScanner.ts` — `onDuplicate` option;
  `receiptFingerprint.ts`, `receiptDuplicate.ts`; UI in `components/receipt/ReceiptExpenseView.tsx`
  and `DuplicateReceiptBanner.tsx`.
- Bots: `scanOrWarn` / `runScan` / `handleRescanCallback` / `handleReceiptAddCallback(…, mode)` in each `modules/{telegram,whatsapp,slack}/handlers/photo.handler.ts`;
  strings in `common/bot-i18n/shared-messages.ts` (`receiptDuplicate*`, `scanAnyway`, `scanRequestExpired`).

## Key concepts
**The fingerprint is SHA-256 of the base64 TEXT, whitespace removed** — not of the decoded bytes.
The app computes it on the device with `expo-crypto` over the exact string it is about to upload, so
the pre-check sends 64 hex characters instead of the file. It is stored on `Expense.receiptFingerprint`
when the expense is created (the scan response returns it; the client and bots hand it back).

**Stage 1 lives outside `scan-receipt` on purpose.** `AiUsageGuard` charges the request before the
handler runs, so a check inside the scan endpoint would still cost the AI request it exists to save.
The bots likewise check before `trackAiUsage`, and park the scan in Redis (`*:dupscan:{id}`, 30 min)
so "Scan anyway" needs no re-upload.

**Stage 2 reuses the post-save duplicate rule** — same payee label (`expensePayee`), amount and
currency within ±1 day, as `detectDuplicateCharge`. Against a **bank-captured** row (`source`
`notification` or `import`) it then falls back to the push↔receipt pairing: a loose payee match
(`payeesLooselyMatch`), else a SINGLE bank row on amount alone, flagged `amountOnly` (ABA-630).

**A user-entered row (app form, voice, bot text) is matched loosely as well (ABA-743)** — `Netto` typed by hand against the
receipt's `Netto nr 541`. On amount alone it is offered only to an itemised receipt, when the amount has
cents and no other row fits (ABA-1074): a purchase noted under the marketplace never matches the seller
printed on the receipt. The banner says "You already added this purchase
by hand" and offers the same merge box, **unticked** by default: a manual row can be a genuine second
purchase. Folding it keeps the receipt; notes gap-fill, tags union and the project carries over.

**The bots offer the merge as a question (ABA-745).** When the stage-2 match is mergeable
(`receiptMergeCandidate`: a `likely` match from `RECEIPT_MERGEABLE_SOURCES`), the pending receipt keeps
`mergeCandidate`, and **Add expense** asks first — **Merge** / **Keep both** / **Cancel**
(`receipt_merge`, `receipt_keep`) — then creates with or without `mergeWithExpenseId`. A question
rather than an extra button on the scan reply because WhatsApp caps a message at three buttons and the
scan reply already uses all three. An `exact` match or another itemised `ocr` row is never offered: the
server cannot fold a receipt into a receipt.

**A saved scan without line items is merged like a bank row (ABA-1073).** An order or payment
screenshot is saved with source `ocr` and no items, and usually names the marketplace while the
itemised receipt names the seller. An itemised receipt therefore matches such a row on a loose payee,
else a single one on amount alone (after bank rows), flagged `withoutItems`. The box starts unticked;
an older app that ignores the flag shows the plain warning.

**A bank copy can be merged from the scan screen (ABA-630).** The match carries `source`; when it is a
bank copy the banner names the origin and shows a "Merge into one expense" box — ticked by default,
unticked when `amountOnly`. Saving with it ticked sends `mergeWithExpenseId` on the create;
`ExpenseCreatedHooksService.mergeBankCopy` folds the bank row into the receipt through
`ExpenseCrossAccountService.mergeExpenses` BEFORE `checkExpense`, so no `possible_merge` alert is
raised for a pair already merged. The receipt is the survivor (items, image, category, the shop's
real name); tags, project and notes gap-fill from the bank row. The app hides the bank row
optimistically. `withDuplicateInfo` checks the fingerprint first
too, so a client that skipped stage 1 (an older build, income or re-extract flows) still learns of an
exact re-upload.

## Invariants
- Client and server fingerprints must be computed over the same string; changing either side's
  normalisation silently disables stage 1 with no failing test on the other side.
- Every lookup is read-only and never throws — a failed check means "no duplicate", never a failed scan.
- The fingerprint is written with a conditional spread on BOTH create-upsert branches, so a push
  without one never clears a stored fingerprint.
- A warning, never a block: a match can be a genuine second purchase, or the bank-notification copy
  of this very receipt. The merge happens only on the user's tick.
- `mergeWithExpenseId` folds only a bank or user-entered row (`RECEIPT_MERGEABLE_SOURCES`) or an
  `ocr` row with no live items — an itemised receipt is never folded, or its lines would be lost —
  in the same account, and only from an `ocr` create — the server re-checks both, so a client cannot
  use it to fold another receipt, an API, group or recurring row.
- The amount-only fallback takes bank rows first, then item-less scans and hand-entered rows together,
  and needs exactly one candidate. The last two require a new receipt with items, and a hand-entered row
  also an amount that is not a whole number, because round sums repeat by chance. Two manual rows are
  never paired.
- The merge box starts ticked only for a bank copy matched on the payee; never for a manual row.

## Known gaps
- A utility bill is paid weeks after its printed date, outside the ±1 day window. The Telegram bot has its own lookup ([utility-bill-readings](utility-bill-readings.md)); the app and the other bots do not.
- The reverse order is not matched: a screenshot scanned after the itemised receipt, under another
  shop name, is saved without a warning.
- Expenses saved before ABA-603 have no fingerprint; only stage 2 catches them.
- The fingerprint rides only the first create push, like the receipt image; an offline retry through
  `syncPendingExpenses` does not carry it.
- A fresh camera photo is a different file — only stage 2 can catch it. Stage 1 on a re-picked
  gallery photo relies on the device downscaling the same source identically.
- Income receipt scans and the "Extract items" re-scan do not run stage 1.
- `mergeWithExpenseId` rides only the first create push; an offline retry does not carry it — the
  post-save `possible_merge` alert still catches the pair.

## History
ABA-603 (the feature; bot scan flows unified into one `runScan` per bot) · [ABA-630](https://github.com/micode-ai/ai-budget-assistant/issues/660) (bank-copy
matching and the merge checkbox) · [ABA-743](https://github.com/micode-ai/ai-budget-assistant/issues/781) (hand-entered rows:
loose match and an unticked merge box) · [ABA-745](https://github.com/micode-ai/ai-budget-assistant/issues/783) (the bots ask
to merge) · [ABA-1073](https://github.com/micode-ai/ai-budget-assistant/issues/1116) (scans without items) · [ABA-1074](https://github.com/micode-ai/ai-budget-assistant/issues/1117)
(hand-entered rows on amount alone).
