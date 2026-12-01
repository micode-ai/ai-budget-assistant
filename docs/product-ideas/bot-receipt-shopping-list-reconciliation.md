---
id: bot-receipt-shopping-list-reconciliation
title: 'Auto-check off shopping-list items when a receipt is scanned via Telegram/WhatsApp/Slack, not just the app'
status: shipped
priority: P3
created_at: 2026-09-14
jira_ticket: ABA-545
orchestration_run: a384e436-0998-4b6a-ac66-d7b115adf660
---

# Auto-check off shopping-list items when a receipt is scanned via Telegram/WhatsApp/Slack, not just the app

## User story
As someone who prefers scanning receipts through the Telegram/WhatsApp/Slack bot instead of opening the app, I want my shopping list to tick itself off the same way it does when I scan a receipt in the app, so that "did I buy everything on the list" stays accurate no matter which capture method I used.

## Value hypothesis
The app already does exactly this (receipt-scan reconciliation, mobile-side): after confirming a scanned receipt in the app, `shoppingListStore.reconcileWithReceipt` exact-matches the receipt's line items against unchecked shopping-list items and ticks off the matches, with an undo option. CLAUDE.md names the bot gap explicitly as a deliberate scope cut, reasoning "bots create the expense server-side with no client-side shopping-list state to reconcile against" — but that reasoning describes how the APP-side feature happens to be implemented (client-side, in-memory), not a real constraint on bots. Shopping lists are themselves a server-side, collaborative resource (`shopping_lists`/`shopping_list_items` tables, full REST CRUD) — so there's no structural reason a bot's already-parsed receipt line items (the same OCR output already used for expense creation, category splits, and price-check) couldn't be matched against the account's shopping list items directly on the server, at expense-create time. For a household where one person shops with the phone app and another does the same grocery run and texts a receipt photo to the bot, today only one of those two paths keeps the shared list honest — the other silently leaves already-bought items sitting on the list for someone else to notice and remove by hand.

## Sketch
- Server-side reconciliation function (reusing the exact-match, normalized-name logic already proven in the mobile client's `matchReceiptToShoppingList`/`normalizeProductName`) run from `ExpensesService.create` (or the bot handlers' post-create step) whenever the created expense carries OCR line items and the account has an active, non-archived shopping list.
- Match against unchecked `shopping_list_items` for the account, mark matches checked, and have each bot handler append a short confirmation line to its existing receipt-confirmation reply ("2 items checked off your shopping list"), the same style as the existing `buildCategorySplitLine`/`buildPriceCheckLine` additions to bot replies.
- No undo needed server-side the way the app's toggle-based undo works — a mis-check is just one tap to uncheck in the app or shopping list, same as any manual mistake.
- Respect the existing per-device opt-out (`shoppingListAutoCheckStore`) conceptually, but since this happens server-side with no per-device signal, scope v1 to always-on (server has no analogous per-user toggle today) or add one preference alongside the existing shopping notification preferences.

## Open questions
- Since this moves matching logic server-side, should the existing mobile client-side reconciliation be replaced by this (single source of truth) or left as-is for the app path (which needs no server round trip) with this purely additive for bots?
- Does "the account has an active list" need any account-scoping nuance for shared/family accounts where multiple lists exist — reuse the same "non-archived lists" scoping the app version already uses.

## Cost estimate
Days — the matching logic and normalization already exist and are unit-tested on the mobile side; porting it to a shared server-side util plus three small bot-handler call sites is a contained change.
