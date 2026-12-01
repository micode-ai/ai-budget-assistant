---
id: wallet-adjustment-chart-segment
title: 'Show balance corrections as their own colour in the wallet history chart'
status: building
priority: P3
created_at: 2026-11-08
jira_ticket:
orchestration_run: be7eb7ea-a866-418b-8d85-d84e8b6385a6
---

# Show balance corrections as their own colour in the wallet history chart

## User story
As a user who corrects my wallet balance to match reality, I want the monthly history bars to show the correction separately from real income and spending, so that I can see how much money I failed to track.

## Value hypothesis
The wallet true-up wiki page notes that the history API already returns `adjustments` per month but the chart does not draw them. Without that segment, a large correction looks like unexplained income or spending. Showing it turns "untracked money" into a visible, motivating number.

## Sketch
- Draw the adjustment as a third, neutral-coloured segment in the signed monthly bars, with a legend entry.
- The month tooltip lists income, spending, transfers and corrections as separate lines.
- Reuse the colourblind-safe palette. Add one i18n key in all 9 locales.
- Ship phone and desktop web layouts together.

## Open questions
- Does the desktop chart use the same data path as the phone?
- Should corrections count toward the net-change total, or be excluded from the headline?

## Cost estimate
About 1–2 days. The API already returns the data, so this is chart work and copy.
