---
id: filter-and-ask-by-payment-method
title: 'Filter transactions and ask the chat by cash or card'
status: building
priority: P2
created_at: 2026-12-24
jira_ticket:
orchestration_run: 26a37b5a-4b6b-4644-9d05-41d9800bfd8a
---

# Filter transactions and ask the chat by cash or card

## User story
As a user who tags how I pay, I want to list only my cash or one card's purchases and ask the chat about them, so that I can reconcile a statement or see where my cash goes.

## Value hypothesis
The app already records the payment method (ABA-959) and fills it from receipts, imports and bank pushes (ABA-962). The only use of it is a breakdown card; the wiki lists the list filter and the chat question as not done.

## Sketch
- A payment method and card chip in the transaction list filters, on phone and desktop.
- Tapping a slice of the Analytics breakdown opens the filtered list.
- The filtered list shows its total for the chosen period.
- A `paymentMethod` argument on the chat `get_expenses` tool, so "how much did I pay in cash in November?" works.
- Saved transaction views can store the filter.

## Open questions
- What share of expenses carries a method? A mostly empty tag makes the totals misleading.
- The filtered total needs to say how many expenses in the period are untagged.
- Should one card label be matched to the masked number on receipts by its last four digits?

## Cost estimate
About 3 to 4 days.
