---
id: loyalty-card-wallet
title: 'Keep store loyalty cards as scannable barcodes next to the shopping list'
status: dropped
priority: P3
created_at: 2026-11-08
jira_ticket:
---

# Keep store loyalty cards as scannable barcodes next to the shopping list

## User story
As a shopper, I want my store loyalty cards stored in the app and shown as a barcode at the checkout, so that I do not need a separate wallet app and I get the loyalty prices the app already tracks.

## Value hypothesis
The shopping list already understands stores, price tags (including loyalty prices) and receipts per store, but a user still has to open another app at the till. Putting the card where the shopping list is closes the loop and gives a daily reason to open the app. In Poland, the main market, loyalty apps are central to grocery shopping. Only a loyalty-price field exists today, with no card storage.

## Sketch
- A "Cards" list under the shopping list: store name, card number, barcode type (EAN-13, Code 128, QR), optional photo of the card.
- Add a card by camera scan with the existing camera stack, or by typing the number.
- Full-screen, high-brightness barcode view, rendered locally in a WebView canvas as the share-image card does, so no new native module.
- Link a card to a merchant so it surfaces on the shopping list screen of that store.
- Device-local first, optionally included in account backup.

## Open questions
- Is a card number sensitive enough to need secure storage or the E2EE path?
- Sync across devices, or keep it local in v1?
- Barcode generation without a native dependency.

## Cost estimate
About 1.5 weeks for the local version with barcode rendering and nine locales.
