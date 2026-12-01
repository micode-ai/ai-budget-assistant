---
id: net-worth-manual-assets
title: 'Manual assets and goal savings in net worth'
status: dropped
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# Manual assets and goal savings in net worth

## User story
As a user who owns a car, a flat or a deposit outside the app, I want to add those as assets (and see my goal savings counted), so that my net worth figure matches what I actually own.

## Value hypothesis
The net-worth screen (ABA-799) only counts wallets, investments and debts. A user who sees a number that ignores their biggest asset concludes it is wrong and stops trusting it. The wiki "Known gaps" lists both "no manual assets" and "no goal-savings line".

## Sketch
- New `ManualAsset` entity (name, kind: property / vehicle / deposit / other, value, currency, valuedAt), account-scoped, with its migration in the same commit.
- The net-worth endpoint adds an "Other assets" group converted to the display currency, with unknown FX rates flagged as approximate.
- A goal-savings line is sourced from `Goal.currentAmount`, with a switch to avoid double counting money already in a wallet.
- The 12-month history carries the latest value forward from `valuedAt` and is never backfilled, so history stays honest.
- Phone and desktop add/edit sheet, plus a "value last updated N months ago" nudge.

## Open questions
- Double counting: are goals funded from wallet money or from separate cash?
- Should asset values be end-to-end encrypted like other tier-1 fields?
- Depreciation: manual re-valuation only, or an optional yearly percentage?

## Cost estimate
About 1-1.5 weeks including schema, API, phone and desktop UI, and the 11 locales.
