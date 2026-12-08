---
id: transaction-cleared-mark
title: 'Tick transactions as matched with the bank while I reconcile by hand'
status: building
priority: P3
created_at: 2026-12-08
jira_ticket:
orchestration_run: 6644c819-1abd-46b2-a72c-9a2d47c511f5
---

# Tick transactions as matched with the bank while I reconcile by hand

## User story
As a careful user who compares the app with my bank app, I want to tick each transaction I have verified, so that I can see which ones are still unchecked and find what is missing.

## Value hypothesis
Statement import has a closing-balance check, but users who log manually or by notification capture have no way to confirm the list is complete. A visible "checked" state builds trust that the app matches reality.

## Sketch
- A "Checked" toggle on a transaction and a quick tap target in the list.
- A filter "Unchecked only" and a counter "12 of 48 checked this month".
- Bulk "Mark all up to this date as checked".
- Imported rows that matched a statement line can be pre-checked.

## Open questions
- Does it need a column, or can it ride on an existing flag?
- Is it too niche, or does it double as the review-inbox for auto-captured expenses?

## Cost estimate
About 3-5 days including sync field and both layouts.
