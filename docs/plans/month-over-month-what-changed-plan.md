# Plan: month-over-month "What changed" movers (month-over-month-what-changed)

Decisions (no live user): v1 = category level only; lives on the Analytics tab (phone + desktop, same
component); month view only; mid-month compares the same day-count of the previous financial month
(reuses `comparablePreviousWindow`). Merchant drill-down, biggest-single-transaction flag and the
AI chat read tool are follow-ups.

- [x] 1. Plan + contract (`docs/contracts/month-over-month-movers.md`)
- [x] 2. Pure util `features/analytics/monthMovers.ts` + tests
- [x] 3. Hook `useMonthMovers.ts`, wired through `useAnalytics` / `useAnalyticsScreenData`
- [x] 4. `MonthMoversCard` (shared phone + desktop), i18n x11
- [ ] 5. Wiki page + log, user_docs note, idea status -> building
- [ ] Follow-up: AI chat read tool `get_spending_movers`; merchant drill-down; tap-to-drill
