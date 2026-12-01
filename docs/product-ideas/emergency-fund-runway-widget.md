---
id: emergency-fund-runway-widget
title: 'Emergency fund runway: how many months your savings cover'
status: building
priority: P2
created_at: 2026-11-30
jira_ticket:
orchestration_run: 4bed1cee-65b9-4d79-aca6-668fae17e031
---

# Emergency fund runway: how many months your savings cover

## User story
As a user building savings, I want to see how many months of my typical spending my liquid savings would cover, so that I know whether my safety net is enough.

## Value hypothesis
"You have 2.4 months of runway" is more meaningful than a raw balance and gives savings goals a concrete target (3 or 6 months). Uses data the app already has, so it costs no extra input from the user.

## Sketch
- Runway = liquid balance (wallet accounts marked as savings) divided by trailing 3-month average essential spending.
- Home widget and a card on the Goals screen; tap opens a breakdown.
- One-tap "create emergency-fund goal" with target = 3 or 6 months of spend.
- Deterministic, free tier, with all copy framed as an estimate.

## Open questions
- Which spend is essential? Start with all non-excluded spending, refine with category flags.
- Which balances count as liquid? Needs a per-account flag or a goal link.
- Interaction with Financial Health Score (could feed it).

## Cost estimate
About 4-6 days: pure computation util (API/shared pair), one widget, goal template, i18n in 11 locales.
