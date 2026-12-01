---
id: receipt-line-item-editing
title: 'Edit, add, or remove scanned receipt line items before saving'
status: building
priority: P1
created_at: 2026-09-03
jira_ticket:
orchestration_run: 6811cb62-3eb6-4b63-b771-e8124e71b2e3
---

# Edit, add, or remove scanned receipt line items before saving

## User story
As someone who scans a grocery receipt, I want to fix a misread price, add an item the model missed, or delete a bogus line before I save the expense, so that my receipt total, category split, and price-history data are actually correct instead of silently wrong.

## Value hypothesis
CLAUDE.md's own OCR notes catalogue repeated, specific misreads on real production receipts: a dropped leading digit (`14,69`→`4,69`), a discount value bleeding into the unit price (`2 x 10,49`→`2 x 5,27`), and even wholly invented line names whose prices happen to sum to the true total. Today the only correction affordance on the receipt confirm screen (`ReceiptConfirmCard`/`ItemCategorySheet`) is *re-assigning a line's category* — there is no way to edit a line's description, price, or quantity, add a line the model skipped, or delete one it hallucinated. Worse, only the first 5 items are ever shown; the rest collapse into a "+N more items" label with no way to inspect or touch them.

This isn't cosmetic: the category-split engine (`buildCategorySplits`) *refuses to split at all* when the summed line items drift more than 5% from the receipt total, and the receipt price-check feature silently produces "NaN" or wrong findings on a misread unit price. A single wrong digit today means the user gets no split, a wrong price-check finding, and bad data feeding the Personal Inflation Index and Community Price Map — with no way to fix it short of deleting the whole expense and re-entering it by hand. Because Community Price Map and Personal Inflation Index are two of the app's stated data moats, letting bad OCR reads propagate uncorrected is a real product cost, not just an inconvenience.

## Sketch
- On the receipt confirm screen, tapping a line item (beyond today's category tap) opens an edit mode for that row: description, quantity, unit price, and total — mirroring the inputs already used elsewhere in the app (`MerchantInput`-style free text, numeric keypad for amounts).
- Add a "+ Add item" row at the bottom of the item list and a swipe-to-delete (or a trash icon) on each row, both operating on local `receiptItems` state before anything is persisted.
- Show ALL items, not just the first 5 — the "+N more" cutoff should become a simple scroll, not a data cliff.
- After any edit/add/remove, recompute `currentSplits` via the existing `buildCategorySplits` call (already wired to re-run on category changes) so the split and the reconciliation gap update live.
- Persist edited items exactly like today's items — no new DB column needed, since `ExpenseItem` rows are already freely writable at create time.
- Optional stretch: feed a corrected description/price back as a lightweight signal that this scan needed a manual fix, for future OCR-quality monitoring (no UI, just a log line — mirrors the existing `[CategorySplit]` diagnosability logging).

## Open questions
- Should editing a price re-trigger the receipt price-check (`runPriceCheck`) client-side, or just leave the original (possibly stale) findings as-is?
- Does the bot flow (Telegram/WhatsApp/Slack photo handlers) need the same capability, or is "reply with a correction" out of scope for v1 and mobile-only is fine?
- Should there be a floor on how far a manual edit can push the reconciliation gap before warning the user their edited total still doesn't match the receipt?

## Cost estimate
3–4 days: mobile-only UI change (new edit/add/delete affordances in `ReceiptConfirmCard`/`ItemCategorySheet` or a new sibling component) plus recomputation wiring — no API or schema change required.
