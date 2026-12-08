# Needs vs wants split

*Hub: [analytics-insights](../analytics-insights.md) · related: [bills-checklist](bills-checklist.md), [safe-to-spend](safe-to-spend.md)*

## What this is

An Analytics card showing how much of this month's spending is essential and how much is flexible, a
six-month trend, and the categories behind it, each relabelable. Free on every tier, deterministic,
no model.

## Entry points

- `apps/api/src/modules/insights/spending-nature.util.ts` — `resolveSpendingNature`, seeded defaults
- `apps/api/src/modules/insights/needs-wants.service.ts` — `GET /insights/needs-wants?months=`
- `apps/api/src/modules/categories/` — `PATCH /categories/:id` accepts `spendingNature`
- `packages/shared-types/src/dto/insights.ts` — `NeedsWantsResponse`
- Mobile: `features/analytics/useNeedsWants.ts`, `components/analytics/NeedsWantsCard.tsx`

## Key concepts

- **Resolution order:** own `Category.spendingNature`, else the seeded default for its `systemKey`
  (kept in the util, not the catalog, whose twin-parity test pins that file), else the parent's
  resolution, else none.
- **Unsorted** spend is reported separately and excluded from the essential share.
- Splits decide the category (`attributeToCategories`); amounts convert to `user.currencyCode`.
- Window is calendar months, not the financial month.

## Invariants

- Unsorted spend is never folded into either side.
- A system (global) category cannot be labelled: it would change every account's split (403).
- Wording stays neutral — "essential" / "flexible", never "wasteful".
- The label is written online only (no SQLite column, no sync queue); the card is hidden offline.

## Known gaps

- No chat tool, no safe-to-spend / runway baseline, no per-transaction override, no offline fallback.

## History

- ABA-940 — first version.
