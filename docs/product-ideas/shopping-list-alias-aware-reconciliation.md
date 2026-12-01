---
id: shopping-list-alias-aware-reconciliation
title: 'Auto-check-off should recognize a renamed product, not just an exact name match'
status: shipped
priority: P3
created_at: 2026-09-14
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/570
orchestration_run: 8473eaf2-12df-42d6-bb2e-b88473a21cbd
---

# Auto-check-off should recognize a renamed product, not just an exact name match

## User story
As a user who has renamed a product in Settings → Products (e.g. merged "MLEKO ŁACIATE 3,2%" and "Mleko Łaciate" into one alias, or fixed an OCR misread), I want my shopping list to still auto-check that item off when I scan a matching receipt, so that the one-time cleanup I did to my product names doesn't quietly break the automation I rely on every shopping trip.

## Value hypothesis
Both the mobile receipt-reconciliation feature (ABA-531) and its bot-side counterpart (ABA-545) auto-check shopping-list items off after a receipt scan, but both are documented as doing an exact match on `normalizeProductName` over the receipt's *raw* line label, with the same explicit limitation stated twice in CLAUDE.md: "Deliberately does NOT resolve `ProductAlias` renames... a renamed product just doesn't auto-match, same as an unmatched free-text item." This is a real, user-visible regression trigger: the app already has a whole feature (Personal Inflation Index / product aliasing, ABA-307) that exists specifically to teach the system that two differently-printed receipt lines are "the same product," and using that alias table would be the more correct behavior for the exact users most likely to have set one up — someone who cares enough about their shopping list and price tracking to have already merged or renamed a product is also the person most annoyed when the automation stops working for it.

## Sketch
- Mobile path (fully offline today): extend `matchReceiptToShoppingList` to also check the receipt line's `canonicalName` against any locally-known `ProductAlias` mapping for that account before falling back to the raw-label match — this needs either a local cache of aliases synced to the device, or accepting the trade-off that this half stays a network-dependent enhancement.
- Bot path (already server-side): `ShoppingListService.reconcileWithReceipt` already runs on the API, which has direct DB access to `product_aliases` — this is the cheaper half to fix first, since it just needs to resolve through the existing `COALESCE(alias.canonicalName, item.canonicalName)` pattern `PriceHistoryService` already uses, rather than matching the raw printed label alone.
- Keep the exact-match-only philosophy (never fuzzy/substring) — this is about matching through a *known, user-confirmed* rename, not loosening the match criteria itself.
- No new UI needed — this is purely a matching-accuracy fix inside an already-shipped, already-familiar feature.

## Open questions
- Is the bot-side (server-only, no local sync needed) fix alone worth shipping first, deferring the mobile offline path indefinitely given its added complexity?
- How often does a real user's shopping list item actually get affected by this — worth a quick check of how many accounts have both active `ProductAlias` rows and recent shopping-list activity before prioritizing?
- Should renaming a product retroactively re-run reconciliation against already-scanned recent receipts, or only affect matches going forward?

## Cost estimate
Half a day for the bot/server-side fix (reuses an existing alias-resolution pattern from `PriceHistoryService`); 1–2 additional days if the mobile offline path is also tackled, since it needs a local alias cache that doesn't currently exist on-device.
