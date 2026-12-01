---
id: product-price-history-search
title: 'A searchable screen for a product''s price history and cheapest store'
status: building
priority: P2
created_at: 2026-09-24
jira_ticket:
orchestration_run: ec289eff-6b4a-4a7b-a67c-80bd62c687d4
---

# A searchable screen for a product's price history and cheapest store

## User story
As a user who has scanned dozens of receipts, I want to search for a product by name (e.g. "olive oil") and see its price trend over time and which store sold it cheapest, so that I can decide where to buy it next without having to remember which receipt it was on.

## Value hypothesis
The Personal Inflation Index (ABA-307) already stores a price history per product per store from OCR line items, and `ProductDetailSheet.tsx` already renders a trend chart plus a cheapest-first store comparison for a product — but the only way to reach it is tapping one of the top 3 movers surfaced inline in the Analytics tab's `InflationIndexSection`. The full product list (`ProductsSettings.tsx` under Settings) has a search box, but tapping a result opens the rename/merge modal, not the trend view. So all the data and even the display component already exist, but a user cannot search "olive oil" and land on its price story — the two screens that could connect this were built for different jobs (rename/merge admin vs. top-movers digest) and nobody wired a third path between them. This is a small, high-leverage fix: it turns already-computed data into a user-facing feature with no backend work.

## Sketch
- Add a search entry point — either a search icon on `InflationIndexSection`'s header, or make `ProductsSettings.tsx` rows open `ProductDetailSheet` (with rename/merge available as row actions instead of the row's primary tap target).
- `ProductDetailSheet` already takes a product identity and renders the trend chart + store comparison — reuse it as-is, no new component.
- No new API endpoint: `price-history.service.ts` / `price-history.controller.ts` already serve per-product history; the search screen just needs a product-name query against the existing product list (already fetched by `ProductsSettings.tsx`).
- Optional: a recent-searches or "products you buy often" shortlist above the search box, computed client-side from purchase frequency already available in the product list response.

## Open questions
- Should this live as its own top-level screen (e.g. from a home quick action or the Analytics tab), or stay nested under Settings → Products with a better entry point?
- Does `ProductDetailSheet` need any changes to handle being opened from a colder context (no pre-fetched product object), or does the existing list already carry everything it needs?
- Is there a natural link from `check_affordability` / chat spending questions to this screen when the user asks "where's X cheapest" — or is that better left to the still-dark Community Price Map?

## Cost estimate
1–2 days — this is wiring, not new computation: one new navigation path plus reusing two already-built components (`ProductDetailSheet`, product search from `ProductsSettings`).
