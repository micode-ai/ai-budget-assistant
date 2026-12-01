---
id: year-over-year-spending-comparison
title: 'Compare this month to the same month last year, not only to a 3-month trailing average'
status: dropped
priority: P3
created_at: 2026-09-23
jira_ticket:
---

# Compare this month to the same month last year, not only to a 3-month trailing average

## User story
As a user with more than a year of history in the app, I want to see how this month compares to the same month last year (not just to my recent trailing average), so I can tell whether a high grocery bill is normal seasonal drift (holiday shopping, summer travel) or an actual change in my habits.

## Value hypothesis
`useAnalytics` already computes `vsAverage` — a signed percentage against a trailing 3-month rolling average — shown at both the summary and per-category level. That answers "am I spending more than I usually do lately," which conflates two very different causes: a genuine behavior change, and an entirely normal seasonal pattern (December is always expensive; August travel is always expensive). A trailing-average comparison actively penalizes seasonal months by comparing them to off-season neighbors. A year-ago comparison answers a different, equally common question the app currently can't: "is this actually more than I spent doing the same thing last year?" This is the same instinct behind the already-filed `price-history-year-ago-comparison` idea (per-product prices vs. a year ago) — this is the account-level equivalent for total/category spend, and the two would read naturally as a matched pair once both exist.

## Sketch
- Extend `useAnalytics` (or a sibling hook) with a `vsYearAgo: number | null` alongside the existing `vsAverage` — null when there's no data for the same month last year (new users, or a category that didn't exist yet).
- Reuse the exact same local SQLite computation pattern `vsAverage` already uses (client-side, offline-capable, no new API endpoint) — just a different comparison window: same calendar month, one year back, instead of the trailing 3 months.
- Surface as a second, clearly-labeled chip next to the existing vsAverage chip ("vs last year" / "vs your average") rather than replacing it — the two answer different questions and a user comparing December should see both.
- Respect the same ±5% noise threshold and `null`-hides-the-chip convention `vsAverage` already established, so this feels like a natural sibling stat rather than a new UI language.
- Financial-month-anchor accounts (ABA-383) should compare anchored period to anchored period a year back, not calendar month to calendar month, for consistency with how the rest of the anchor feature already reasons about "a month."

## Open questions
- Is exactly 12 months back always the right comparison, or should a category with a known seasonal pattern (e.g. "Travel") get a longer look-back to catch multi-year trends?
- How should this behave for accounts with less than 13 months of history — hide the chip entirely, or show it once at least one full year-ago month has any data?
- Does this belong in the same "Analytics" screen only, or also feed the AI chat's `get_category_breakdown`/`get_expenses` narration (a user could plausibly ask "how does this compare to last year")?

## Cost estimate
2–3 days: a client-side computation extension mirroring the existing `vsAverage` pattern, plus one new chip component reusing the existing chip styling.
