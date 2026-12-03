---
id: wishlist-cooling-off-list
title: 'Wishlist with a cooling-off timer for impulse purchases'
status: building
priority: P2
created_at: 2026-11-26
jira_ticket:
orchestration_run: 6bc58454-0be8-4854-916b-b34e8078dde4
---

# Wishlist with a cooling-off timer for impulse purchases

## User story
As someone who overspends on sales and impulse buys, I want to park "things I want" with a price and a wait period, so that I decide with a clear head instead of at the checkout.

## Value hypothesis
The app records what was spent but offers nothing at the moment of temptation. A 24h / 7d / 30d wait is the most common anti-impulse habit, and Black Friday / Christmas make it timely. The app already holds the answer to "can I afford it" (Safe-to-Spend, `check_affordability`), so the wishlist can show that verdict next to each item. Purchase requests are group approval and the shopping list is groceries; neither covers a personal "want".

## Sketch
- New "Wishlist" list: name, price, currency, optional link, wait period (24h / 7d / 30d / custom).
- Each item shows its countdown and the current affordability verdict from `SafeToSpendService` ("fits today" / "would eat 60% of this week").
- A push when the wait ends: "Still want the headphones (249 zł)?" with Buy / Drop actions.
- "Buy" opens the expense form prefilled; "Drop" counts toward a "Saved by waiting" total on the list header.
- Chat tool `add_to_wishlist` so "remind me in a week to decide on the headphones" works from chat or a bot.

## Open questions
- New table and offline queue, or reuse planned expenses (`isPlanned`) with a wait date? Planned expenses count as neither spend nor budget, which fits.
- Is "Saved by waiting" an honest figure, or does it invite gaming? Label it as an estimate.
- Free tier or Pro? Probably free; it is a habit hook.

## Cost estimate
About 1.5 weeks: one entity, one screen (phone and desktop), one push, one chat tool.
