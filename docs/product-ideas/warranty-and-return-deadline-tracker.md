---
id: warranty-and-return-deadline-tracker
title: 'Warranty and return-deadline reminders on scanned receipts'
status: dropped
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# Warranty and return-deadline reminders on scanned receipts

## User story
As a user who buys electronics and appliances, I want the app to remember when the return window and the warranty on a purchase end, so that I can use them before they expire and can find the receipt when I need it.

## Value hypothesis
The app already stores the receipt image and the line items, so the proof of purchase exists, but nobody opens an old expense when a washing machine breaks 18 months later. Reminding at the right moment turns the receipt archive into money saved.

## Sketch
- On the expense detail screen add "Track warranty / return" with a duration picker (14 / 30 days, 1 / 2 / 3 years) and an optional product name taken from a receipt line.
- Store as a side table (kind `return` or `warranty`, `endsAt`, expense link), migration included.
- A daily cron pushes 7 days before a return window ends and 30 days before a warranty ends, deduplicated per item.
- A "Warranties" list shows active items with the receipt one tap away.
- Optionally suggest it after a receipt scan when the merchant category looks like electronics or appliances (suggest only, never auto-set).

## Open questions
- Is the Polish 2-year statutory warranty a sensible default for PL users, with other countries left blank?
- Receipt images are stored as in-DB bytes, so is the lookup flow worth the storage growth?
- How should a deleted or moved expense affect its tracked items?

## Cost estimate
About 1.5 weeks: schema, cron, list screen on phone and desktop, locales, user docs.
