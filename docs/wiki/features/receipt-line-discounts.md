# Receipt line discounts

*Hub: [ai-features](../ai-features.md) · related: [receipt-category-split](receipt-category-split.md),
[deposit-and-discount-totals](deposit-and-discount-totals.md),
[personal-inflation-index](personal-inflation-index.md), [expense-detail-editing](expense-detail-editing.md)*

## What this is

A receipt line shows what the product cost on the shelf and what was paid after the discount
printed under it ("Rabat −2,00", "Opust"): the paid price, the shelf price struck through beside it,
"Discount −2.00" under the name, and a totals row (before discounts, discounts, the part on the whole
receipt). Analytics and the inflation index keep reading the shelf price.

## Entry points

- `apps/api/src/modules/ai/utils/receipt-prompt.util.ts` — `lineDiscount` in the strict item schema and
  the "Per-line discount" prompt rule
- `apps/api/src/modules/ai/utils/receipt-normalize.util.ts` — `validateAndNormalizeReceipt` runs the steps below
- `apps/api/src/modules/ai/utils/receipt-discount.ts` — `normalizeLineDiscounts`,
  `extractReceiptDiscounts` (positional attachment), `reconcileLineDiscounts`
- `apps/api/src/modules/ai/utils/receipt-reconcile.ts` — `isDiscountAlreadyInLines`
- `apps/api/src/modules/expenses/expense-items.service.ts` — `applyItemDiscountChange` on the item
  endpoints
- Mobile: `src/features/expenses/itemDiscount.ts` (pure math), `src/components/receipt/ItemPrice.tsx`
  (`ItemPrice`, `ItemDiscountLabel`, `ItemDiscountSummary`), used by `ReceiptItemsEditor` (scan
  confirm card) and `ExpenseItemsSection` (expense detail, also inside the desktop `ExpenseDialog`)

## Key concepts

**Three numbers, one rule.** `ExpenseItem.totalPrice` is the line's printed (shelf) value,
`lineDiscount` is money off that line, and the receipt discount (`Expense.discountAmount`, the OCR
`discount`) is the WHOLE discount — line ones included. So `Σ lineDiscount ≤ discountAmount`, and the
basket part (a coupon) is the difference. A line was paid `totalPrice − lineDiscount`.

**Where a line discount comes from.** The model returns it per item, only for an explicit discount
row printed directly beneath the product. If it still emits such a row as a negative item, the row
attaches to the product printed directly ABOVE it (a run of rows under one product all attach to it);
a coupon or summary label (`kupon`, `voucher`, `łącznie`, `zaoszczędzono`…) goes to the basket.
Before ABA-986 attachment was by substring of the names, which almost never matched.

**The guards, in order.** `normalizeLineDiscounts` clamps to `(0, totalPrice]`.
`isDiscountAlreadyInLines` clears the discount — line ones too — when the lines reconcile without
any discount (net lines, Rossmann "Uwzgl. opust"). Last, `reconcileLineDiscounts`: line discounts
above the receipt discount are kept only if the receipt reconciles with their sum as its discount
(then the discount is raised to it); otherwise every line discount is dropped and the receipt reads
as it did before ABA-986.

**Hand edits.** A line discount set by hand first MOVES money the receipt discount already holds onto
the line — the total does not change. Only the excess over the receipt discount is new money off: the
discount rises and the amount falls by it. A deleted line takes its shelf price off the amount and
leaves the receipt discount alone. Client `receiptAfterLineEdit` and server `applyItemDiscountChange`
implement the same rule; the client sends the new amount (ABA-886), the server raises the discount.

**Bots.** The item list in Telegram, WhatsApp and Slack shows `paid (instead of shelf)` through the
shared `formatBotItemPrice`, its sum line sums paid prices, a price correction (`3 = 14,69`) clamps
the line discount to the new price, and `bot-receipt-save.ts` saves `lineDiscount` (it used to drop
it).

**Price history.** `fetchRows` adds `paidUnitPrice` (shelf per-unit × paid/shelf of the line) to a
discounted purchase and the price points carry it as `paidPrice`; `ProductDetailSheet` shows
"On promo · paid X" under that purchase. The chart, the index, trends and store comparison keep
`unitPrice`.

**Old receipts.** "Read item discounts" in `ReceiptSection` (phone and the desktop `ExpenseDialog`)
appears for an editor when the receipt image is stored and no line has a discount. It re-reads the
stored image (same call as "Extract items", billed the same) and `matchScannedLineDiscounts` pairs
each discounted scanned line with an existing line of the same shelf price — same description first,
then same position — writing ONLY `lineDiscount`. Names, categories, children and the total stay; a
discount that cannot be paired is skipped, never guessed.

## Invariants

**Never subtract the whole receipt discount from netted lines.** Every consumer that nets lines
(`receiptTotalsReconcile`/`buildCategorySplits` in the API, `split-calculator`, `child-attribution`
in both twins) treats only `discount − Σ lineDiscount` as basket. Before ABA-986 a receipt with one
line discount lost it twice and failed the category split's 5 % gate. A consumer on GROSS lines (the
finalizer's split, the shared-utils `buildCategorySplits`) subtracts the whole discount.

**The receipt discount is never lowered by a line edit.** It is the footer's figure; "Extract items"
deletes and re-adds every line, and lowering on delete drifted it on each re-extraction.

**Stored and sent together.** `addExpense` writes the scanned `lineDiscount` locally AND sends it, and
the offline retry (`unackedItems`) sends it too. R13 stored `null` because the create did not send it;
the two must move together or line totals jump when the server's lines are adopted.

**Shelf price for prices.** `price-history`, the inflation index and the receipt price check read
`unitPrice`/`totalPrice` and never `lineDiscount` — a promotion is not deflation.

**Never invent a line discount.** A basket-only discount is not spread across lines, and the prompt
forbids deriving one from regular-vs-promo markings.

**0, not null, clears it on the server** — `expense_items.line_discount` is NOT NULL.

## Known gaps

- No automatic backfill: an old receipt gets its discounts only when the user taps "Read item
  discounts" (one OCR call each; a bulk job would spend AI quota nobody asked for).
- "Read item discounts" pairs by exact shelf price; a line the user re-priced by hand no longer pairs.
- Bots do not offer a command to set a line discount.
- `lineDiscount` is in `ENCRYPTION_FIELDS.expense_item.tier2`, but the app never passes items through
  `maybeEncrypt`, so no item price field is actually encrypted.
- The shared-utils `buildCategorySplits` twin is older than the API copy and does not net line
  discounts; it has no caller on mobile.

## History

ABA-343 (discount-line folding) · ABA-556 / ABA-557 (`lineDiscount` column, split use) ·
[ABA-986](https://github.com/micode-ai/ai-budget-assistant/issues/1027) (per-line discount from OCR,
positional attachment, both prices on the line, double subtraction fixed, R13 lifted).
