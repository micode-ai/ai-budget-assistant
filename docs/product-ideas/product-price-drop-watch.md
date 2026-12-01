---
id: product-price-drop-watch
title: 'Watch a tracked product and get notified when its price drops'
status: approved
priority: P3
created_at: 2026-09-24
jira_ticket:
---

# Watch a tracked product and get notified when its price drops

## User story
As a user who buys the same product regularly and has price history for it from scanned receipts, I want to set a target price and get notified when I (or, later, the community) have seen it cheaper, so that I know it's a good time to stock up without checking prices manually.

## Value hypothesis
The app already ships this exact pattern for currency — `exchange-rate-alerts` is a personal, per-user "notify me when this pair hits my target" watch with an hourly cron. The Personal Inflation Index already stores per-product-per-store price history from OCR line items, and Inflation Shield already forecasts per-product prices and recommends stocking up — but that recommendation is a passive card the user has to open, not a "notify me" watch the user can set on the one product they specifically care about (e.g. a specific brand of coffee, not whatever the shield algorithm happens to flag this week). This is the same shape of feature as the currency watch, aimed at grocery prices instead of FX, using data the app already has.

## Sketch
- A `ProductPriceWatch` row (accountId or userId, product canonicalName, target price or "notify on any new low"), created from the product detail view (see `product-price-history-search` idea — the natural place to add a "Watch this product" action).
- A daily (not hourly — grocery prices don't move like FX) job scans new price-history observations against active watches and fires a push when a new observation for that product is at or below the target.
- Reuses the existing personal price-history data first (`price-history.service.ts`); a second phase could widen the source to the Community Price Map once that surface is turned on (`COMMUNITY_PRICE_READ_ENABLED`), but the personal-data-only version ships independently and doesn't depend on unblocking that dark feature.
- Mirrors the exchange-rate-alert's one-shot-vs-recurring question — likely one-shot (watch fires once, then deactivates) matching that precedent, editable/re-armable from a "My price watches" list.

## Open questions
- Personal price history alone may have long gaps between observations of the same product (only fires when the user happens to buy it again) — is that enough signal to be useful, or does this only become worthwhile once Community Price Map is live?
- Target price entry: absolute amount, or "% below my average" (mirrors how Inflation Shield already frames its own recommendations)?
- Should this live as its own settings surface, or as an action inside the price-history search screen so watches are created in the same place users are already looking at a product's history?

## Cost estimate
4–6 days for the personal-data-only version (schema, daily cron, push, watch-management UI); community-data expansion is separately scoped and blocked on that feature being turned on in production.
