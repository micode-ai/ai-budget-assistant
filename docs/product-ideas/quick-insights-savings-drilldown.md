---
id: quick-insights-savings-drilldown
title: 'Make the discount and deposit stats in Quick Insights tappable, not just a number'
status: building
priority: P3
created_at: 2026-09-22
jira_ticket:
orchestration_run: 7aadfc15-4b99-41b8-a8df-c5781971e9cf
---

# Make the discount and deposit stats in Quick Insights tappable, not just a number

## User story
As a user who scans grocery receipts regularly, I want to tap the "Discount savings" line in my Analytics tab and see which stores gave me the biggest discounts and which receipts they came from, so that a number I already see every time I check Analytics actually tells me something actionable instead of just being a total.

## Value hypothesis
Two independent things already compute the same underlying data and don't talk to each other. `AnalyticsService.getSummary`'s `totalDiscountSavings` field already renders as a plain stat row in `QuickInsights.tsx` on the Analytics tab — but it's just a number with `summary.totalDiscountSavings > 0` as its only condition, no tap target, no breakdown. Meanwhile the AI chat's `get_discount_total` tool (ABA-569) and its sibling `get_deposit_total` (ABA-516) already compute a much richer answer from the exact same `Expense.discountAmount`/`depositAmount` columns via the pure, tested `summariseDiscounts`/`summariseDeposits` utils — total, receipt count, per-currency totals, top-5 stores, and 5 recent receipts — but that richer answer is reachable only by typing a question into the chat. CLAUDE.md calls this out explicitly for the discount tool: "these are two independent computations of the same underlying column, not one shared code path." A user who already sees the bare number on Analytics has no reason to know a much better answer exists two taps away in a different tab.

## Sketch
- Add a thin `GET /analytics/savings-detail?kind=discount|deposit` (or two small endpoints) that simply calls the already-built `summariseDiscounts`/`summariseDeposits` utils — no new business logic, just exposing what the AI tool already computes as a plain REST read.
- Make the existing "Discount savings" and (once shipped per the sibling `deposit-total-analytics-surface` idea) "Deposits paid" rows in `QuickInsights.tsx` tappable, opening a small bottom sheet: total, top stores, and a short list of recent receipts (tap through to the expense detail, same pattern as other drill-downs in the app).
- Reuse the exact same honesty framing the AI tool already enforces in its narration — for discounts, never imply money was "saved" beyond what the receipt actually showed; for deposits, never imply the amount is refundable now.
- Respect the same tier-2 (full E2EE) restriction both AI tools already have — hide the tap affordance rather than showing a broken breakdown.
- If the sibling `deposit-total-analytics-surface` idea ships first, this becomes purely "add drill-down to two existing stat rows" rather than "invent two new cards" — worth sequencing after it, or merging the two if picked up together.

## Open questions
- Bottom sheet, or a dedicated small screen (mirrors how `SafeToSpendSheet` handles a similar "tap the hero number for a breakdown" pattern)?
- Should this become one shared "savings detail" component parameterized by kind, given how identical the two tools' data shapes already are?
- Is there enough signal to warrant a light chart (e.g. discount total by month) instead of just a store/receipt list, or is that overbuilding a P3?

## Cost estimate
1–2 days: one or two thin read endpoints wrapping existing utils, one small bottom-sheet component, wiring two tap targets — no new i18n concepts beyond what the two AI-chat features already introduced.
