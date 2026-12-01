---
id: colorblind-safe-chart-palette
title: 'A colorblind-safe chart palette option, so category charts don''t rely on color alone'
status: dropped
priority: P3
created_at: 2026-09-23
jira_ticket:
---

# A colorblind-safe chart palette option, so category charts don't rely on color alone

## User story
As a colorblind user (roughly 1 in 12 men), I want the category donut/pie/bar charts in Analytics to stay readable — distinguishable slices, not a guess — so a chart that's supposed to answer "where did my money go" doesn't require me to tap every slice to find out.

## Value hypothesis
The app leans heavily on color-coded category charts (`InteractiveDonutChart`, `CategorySpending`, `MerchantBreakdown`, `IncomeCategoryBreakdown`, the Wallet monthly bar chart's green/red convention) with up to 8+ categories differentiated purely by hue, plus a green/red positive/negative convention repeated across wallet history, budgets, and gamification. The filed accessibility idea (`accessibility-screen-reader-core-flows`) explicitly scoped itself to screen-reader labels and left visual accessibility as an open, unfiled follow-up. Since ABA-372 already built a full color-derivation pipeline (`theme/deriveAccent.ts`: `hexToHsl`/`hslToHex`/`relativeLuminance`) for the accent-color feature, most of the hard color-math infrastructure already exists — this is substantially a palette-selection and labeling problem, not a new engineering platform.

## Sketch
- A `colorVisionMode` (or simply "high-contrast palette") toggle in `settings/appearance.tsx`, alongside the existing accent-color picker — same settings surface, same audience.
- Swap the category color palette for a colorblind-tested categorical set (e.g. an Okabe-Ito-style 8-color palette) when enabled, applied wherever `CATEGORY_COLORS`/`INCOME_CATEGORY_COLORS` are read.
- For the red/green positive-negative convention (wallet monthly chart, budget-over-limit states), add a secondary non-color cue that's already cheap to add — a `+`/`−` sign prefix or a filled/hollow bar distinction — so the meaning survives even before the palette toggle is found.
- Category legends already show a name next to each color in most list views (donut chart + row list pattern) — audit that this holds everywhere a color is the only category identifier (e.g. a compact widget chip) and add a label where it doesn't.
- Ship as an app-wide setting, not a per-chart one — a user who needs it needs it everywhere at once.

## Open questions
- Toggle-based ("colorblind mode" opt-in) vs. simply replacing the default palette with one that's colorblind-safe for everyone — the latter is less work and helps by default, at the cost of changing the visual identity for all users.
- Does this belong in `settings/appearance.tsx` next to the accent picker, or is a "high contrast" framing (useful for low-vision users generally, not only colorblind ones) the better product framing?
- Should pattern-fill (stripes/dots) be added to donut/pie slices as a second differentiator, or is a well-chosen categorical palette + legend text sufficient on its own?

## Cost estimate
3–5 days: a new categorical palette + a settings toggle + wiring through the existing color-token read sites (`CATEGORY_COLORS` etc. are already centralized, not scattered, per the theme system built for ABA-372).
