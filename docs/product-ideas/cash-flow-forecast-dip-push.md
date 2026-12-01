---
id: cash-flow-forecast-dip-push
title: 'Push when the cash-flow forecast first dips below zero'
status: dropped
priority: P1
created_at: 2026-11-18
jira_ticket:
---

# Push when the cash-flow forecast first dips below zero

## User story
As a user with rent, subscriptions and a salary on fixed days, I want a heads-up when my forecast says the balance will go negative before the next payday, so that I can move money or delay a purchase while it is still cheap to fix.

## Value hypothesis
The forecast card already knows the day the balance crosses zero, but only a user who opens the card sees it. A warning that arrives 5-10 days ahead is the moment the forecast actually saves money. It is listed as a known gap in `docs/wiki/features/cash-flow-forecast.md`.

## Sketch
- Daily cron (paginated via `paginateById`) computes the forecast per account with a wallet balance set and finds the first negative day within the horizon.
- Send one push per "dip episode": dedup key `(accountId, firstNegativeDate)`, re-armed only after the forecast has been non-negative again.
- Push copy states the date and the shortfall in the display currency, framed as an estimate, with a deep link to the forecast card.
- Skip accounts with `walletBalanceUnset`, E2EE tier 2+ accounts and users who turned the setting off. Add a toggle next to the existing notification settings.
- Reuse the existing forecast engine and the `data.type` push convention.

## Open questions
- Which threshold avoids noise: below 0, or below a user-set buffer?
- Irregular income is a flat daily average, so false alarms for freelancers are likely. Maybe alert only when the dip survives with income left out.
- Does a shared account push every member or only the owner?

## Cost estimate
About 3-4 days: cron, dedup, setting, 11 locales, user docs.
