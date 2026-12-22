# Unit price per kg or litre

*Hub: [analytics-insights](../analytics-insights.md) · related: [receipt-price-check](receipt-price-check.md), [personal-inflation-index](personal-inflation-index.md)*

## What this is

A price per kg or litre next to the shelf price in product price history and on the receipt price
check, so pack sizes and stores can be compared.

## Entry points

- `apps/api/src/modules/price-history/unit-price.util.ts` — `resolvePackMeasure`, `toPerUnit`, `baseProductName`
- `apps/api/src/modules/price-history/price-history.service.ts` — points, stores, `indexSizeVariants`
- `apps/api/src/modules/price-history/receipt-check.util.ts` — `toReceiptCheckLine`, used by both check passes
- `apps/mobile/src/components/analytics/ProductDetailSheet.tsx` — figures, chart toggle, other pack sizes
- `apps/mobile/src/components/receipt/PriceFindingsCard.tsx`

## Key concepts

**Derived on read, nothing stored.** The size is parsed from the receipt line each time, so past
receipts are covered and a parser fix needs no backfill.

**Pack sizes are separate products**, because `canonicalName` keeps the size. The comparison across
sizes groups names with the size removed. The chart toggle changes the shape of a series only when
aliases have merged several sizes into one product, since each point takes its size from its own line.

## Invariants

**Read the raw line before the product name.** The name drops a multipack multiplier (`4×130G`
becomes `130g`) while the price is for the whole pack, so the name alone overstates the unit price.

**Ambiguity yields nothing.** A lone pack count that differs from the quantity, two different sizes, a range (`9-15KG` nappies),
or a fractional quantity next to a size give no unit price. A wrong figure costs more than a missing one.

**Shelf price only, never converted.** As in the rest of price history, a discount does not move it.

**Show, never alert.** The finding's trigger is still the pack price; `perUnit` is extra information.

## Known gaps

- The parser hit rate on real receipts is unmeasured.
- No manual size entry; it needs a stored column, sync and the expense write sites.
- No alert for a higher price per kg across pack sizes, no price per piece, no Cyrillic unit names.
- A size abbreviated or cut off on the receipt line is simply missed.
- Encrypted accounts get nothing: price history is computed on the server from readable names.

## History

[ABA-998](https://github.com/micode-ai/ai-budget-assistant/issues/1041).
