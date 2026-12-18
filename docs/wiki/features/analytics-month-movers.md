# Analytics: "What changed" month movers

*Hub: [analytics-insights](../analytics-insights.md) · related: [analytics-period-comparisons](analytics-period-comparisons.md)*

## What this is
A card on the Analytics tab (month view) listing the top 3 categories that grew and the top 3 that shrank versus the previous month, each with the amount delta and its share of the total change in that direction. Deterministic; no model.

## Entry points
- `apps/mobile/src/features/analytics/monthMovers.ts`: pure `buildMonthMovers`. Tests in `__tests__/monthMovers.test.ts`.
- `apps/mobile/src/features/analytics/useMonthMovers.ts`: builds the two category maps, returns `null` when there is no baseline.
- `apps/mobile/src/components/analytics/MonthMoversCard.tsx`: one component for phone (`AnalyticsMobile.tsx`) and desktop (`desktop/AnalyticsDesktop.tsx`).

## Key concepts
Same inputs as the year-over-year card: currency filter, conversion, split attribution, roll-up to top-level categories. The comparison window is `comparablePreviousWindow`, so while the month is in progress the previous month is cut to the same number of days.

## Invariants
- Phone and desktop render the same component (ABA-964).
- Do not compare against the whole previous month mid-month; it always reads as a drop.
- Shares are per direction (increases sum to 100%, decreases sum to 100%), not of the net change, which can be near zero.

## Known gaps
No AI chat tool, no merchant drill-down, no tap-to-drill, no single-biggest-transaction flag. Month view only.

## History
ABA-981.
