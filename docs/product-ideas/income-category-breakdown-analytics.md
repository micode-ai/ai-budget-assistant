---
id: income-category-breakdown-analytics
title: 'Income source breakdown on the Analytics tab'
status: building
priority: P2
created_at: 2026-05-30
jira_ticket:
orchestration_run: d0516261-fb07-4bfe-a94d-8b498fd8584e
---

# Income source breakdown on the Analytics tab

## User story
As a user with multiple income streams (salary, freelance, dividends, rental income), I want to see a breakdown of my income by category on the Analytics tab, so that I can understand where my money comes from at a glance.

## Value hypothesis
The Analytics tab currently gives exhaustive breakdowns for expenses — by category, merchant, tag, project, and day-of-week — but income is shown only as a single total in the summary card. Users who track multiple income categories are blind to their income composition. Adding an income category donut + ranked list (mirroring `CategoryBreakdown`) gives the same at-a-glance insight they have for spending.

## Sketch
- Add `incomeByCategory` computation to `useAnalytics.ts` (mirrors `categorySpending` but reads `filteredIncomes` from `useIncomeStore`).
- Add `IncomeCategoryBreakdown` component in `src/components/analytics/` — same `InteractiveDonutChart` + row-list pattern as `CategoryBreakdown`.
- Show it on the Analytics tab between the summary cards and the expense `CategoryBreakdown`, visible only when `incomeByCategory.length > 0`.
- Filter by the already-selected currency and period (month/week/year) — no new UI controls needed.
- Add 2 i18n keys: `analytics.byIncomeCategory`, `analytics.incomeCategoryOther` (8 locales).

## Open questions
- Should it appear for the "week" time range, or only month/year? (Income categories are typically less granular week-to-week.)
- Do we also want an income trend chart (daily/monthly income bars)? That would be a second, larger idea.

## Cost estimate
2–3 days: hook computation, new component, i18n, and wiring into the analytics screen.
