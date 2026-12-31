# First receipt result

*Hub: [mobile-app](../mobile-app.md) · related: [first-run-onboarding](first-run-onboarding.md),
[batch-receipt-scanning](batch-receipt-scanning.md), [receipt-line-discounts](receipt-line-discounts.md)*

## What this is

The first receipt a user saves ends on a result screen instead of the "expense added" alert: the
total, the shop and date, the products with their discounts, the category (or the split), and one
next action, "Scan another". Shown once per user; every later scan ends on the ordinary alert.

## Entry points

- `apps/mobile/src/features/receipt/firstReceipt.ts` — the pure rule (`isFirstReceipt`) and the
  snapshot the screen draws (`buildFirstReceiptResult`)
- `apps/mobile/src/features/receipt/firstReceiptSeen.ts` — the MMKV flag, keyed by user id
- `apps/mobile/src/hooks/useReceiptSave.ts` — decides, and calls `onFirstReceipt` instead of the alert
- `apps/mobile/src/components/receipt/FirstReceiptResult.tsx` — the screen, drawn by
  `ReceiptExpenseView`, so the phone route and the desktop `ReceiptDialog` share it
- i18n `firstReceipt.*`; telemetry flow `first_receipt` (`started` = shown, `completed` = "Scan another")

## Invariants

- **"First" is read before the write.** After `addExpense` the receipt itself is in the store. A
  loaded expense with source `ocr` also means "not first", because the flag is per device.
- **It draws a snapshot, not the stored expense**, so it does not depend on the sync.
- **"Could not be read" is said only when the scan read no products.** Lines the user deleted on the
  confirm card are not a failed reading; the products card is then just absent.
- **Closing it never asks about unsaved work**: `onDirtyChange` is false while it is shown.
- What the alert carried stays: the shopping-list check-off with Undo, and the questions after "Done"
  (price sharing, notifications, rating).
- A first bank import has its own result, the post-import report
  ([bank-statement-import](bank-statement-import.md)), on the phone and desktop.

## Known gaps

- Shared files, the offline queue and e-mail receipts keep the ordinary alert: they have no "Scan
  another". A user whose first receipt came that way never sees this screen.
- The `ocr` check sees the current account's loaded expenses only, so an existing user can see the
  screen once on another account or device.

## History

[ABA-1126](https://github.com/micode-ai/ai-budget-assistant/issues/1169)
