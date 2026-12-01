---
id: saved-transaction-filters
title: 'Save a transaction search or filter as a one-tap view'
status: building
priority: P3
created_at: 2026-11-26
jira_ticket:
orchestration_run: 02978e36-82bc-4989-82f3-b8e26ab394d9
---

# Save a transaction search or filter as a one-tap view

## User story
As a user who regularly checks the same slice of spending ("restaurants this month", "all work-trip expenses", "uncategorized"), I want to save that search and filter combination, so that I can reopen it in one tap instead of rebuilding it.

## Value hypothesis
The transaction search bar and filters exist, but every visit starts from zero. Repeated questions are the commonest use of a budget app, and a saved view turns a 6-tap flow into one. It is also a natural fit for desktop users who keep the transactions screen open.

## Sketch
- A "Save this view" action beside the active filter chips, with a name.
- Saved views appear as chips above the list (phone) or in a left rail (desktop transactions screen).
- Stored device-local at first (same approach as saved scenarios), keyed per account.
- A view stores query text, categories, tags, merchant, amount range, and a relative period ("this month") rather than fixed dates.
- Long-press to rename or delete.

## Open questions
- Device-local versus synced across devices; local is cheap but surprising on a second device.
- Which filters exist today and can all be serialized?
- Free versus Pro limit, as scenario saves use five on the free tier.

## Cost estimate
About 4-6 days including the desktop rail.
