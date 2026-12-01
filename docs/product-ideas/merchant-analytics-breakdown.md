---
id: merchant-analytics-breakdown
title: 'Top-merchants chart in Analytics — where did you spend the most?'
status: building
priority: P2
created_at: 2026-05-27
jira_ticket:
orchestration_run: 507c1a10-59df-4576-9162-783294c7f784
---

# Top-merchants chart in Analytics — where did you spend the most?

## User story
As a user who tracks merchants on my expenses, I want to see a "top merchants this month" breakdown in the Analytics tab so that I can understand which shops and services are taking the most of my money.

## Value hypothesis
ABA-140/141/142 shipped the merchant field: capture from OCR/voice/import, free-text entry, multi-select filter on the Expenses tab, and a merchant management screen. However, `useAnalytics.ts` has no concept of `MerchantSpending`, and the Analytics tab shows no merchant breakdown. Users who meticulously tag merchants have no way to answer "how much did I spend at Biedronka vs Amazon this month?" This completes the merchant tracking story — the data is there, the analytics are not.

## Sketch
- Add `MerchantSpending { merchant: string; amount: number; percentage: number }[]` to the `useAnalytics` hook, computed from filtered expenses (same date range / currency logic as `categorySpending`).
- Group expenses by `merchant`, ignore entries where `merchant` is null/empty, top 8 entries + "Other" for the rest.
- Add a `MerchantBreakdown` component alongside `CategoryBreakdown` in `src/components/analytics/` — reuse the same `InteractiveDonutChart` + row list pattern.
- Render `MerchantBreakdown` in `app/(tabs)/analytics.tsx` when the period has at least one expense with a merchant value (otherwise hide the section).
- No API changes needed — all computed client-side from SQLite.

## Open questions
- Should it appear only in "month" view, or also in "week" and "year"?
- Should blank merchants be grouped under "Other" or silently excluded?
- Should merchants link to a filtered Expenses tab pre-filtered to that merchant?

## Cost estimate
1–2 days: analytics hook extension + new component + analytics screen wiring.
