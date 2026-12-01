---
id: per-category-vs-average-chips
title: 'Per-category spending delta chips in analytics breakdown'
status: shipped
priority: P2
created_at: 2026-05-21
jira_ticket:
orchestration_run: 8fd0d184-70b5-44eb-91ad-b0acdf0825bb
---

# Per-category spending delta chips in analytics breakdown

## User story
As a user reviewing my monthly analytics, I want each category card to show how my spending compares to my 3-month average, so I can immediately spot which categories are running hot without doing the mental arithmetic myself.

## Value hypothesis
The shipped "spending vs. your average" feature (ABA-105) added a top-line `vsAverage` metric. The insight engine in `insights.service.ts:68` already fetches 3-month spending per category. The analytics breakdown already lists every category with its total. The only missing piece is surfacing the per-category delta in the UI — a green/red `+12% vs avg` chip alongside each category row. This is a low-cost, high-clarity extension of work already done: no new API computation is needed, just expose what the insights endpoint already computes and wire it into the breakdown list.

## Sketch
- Extend `GET /analytics` (or the insights endpoint) to return `vsAverage` per category in the breakdown array — an optional `vsAverage: number | null` field alongside `categoryId`, `total`, `percentage`.
- In `apps/mobile/app/(tabs)/analytics.tsx`, render a small chip (`+12%` in red, `-8%` in green) next to each category row's amount. Null = new category, no chip shown.
- Chip label format: `+{N}%` / `-{N}%` vs avg. Tap-to-expand could show the 3-month average amount for context.
- Match the existing chip colour palette: `theme.colors.success` for below-average, `theme.colors.danger` for above-average, neutral for within ±5%.

## Open questions
- Should the threshold for "neutral" be ±5% or ±10%? Under 5% feels like noise.
- Display only if the user has ≥2 months of history for that category, or always show (with lower confidence)?
- Does the analytics endpoint already return per-category data, or does it need a new field in the DTO?

## Cost estimate
1–2 days: API field addition + mobile chip component + DTO update in shared-types.
