---
id: repeat-expense-one-tap
title: 'Repeat a past expense with one tap'
status: building
priority: P2
created_at: 2026-12-01
jira_ticket:
orchestration_run: cf2feb7b-408f-4bd7-919a-1e004e940f4b
---

# Repeat a past expense with one tap

## User story
As a user who buys the same coffee, lunch or bus ticket often, I want to duplicate an existing transaction as today's entry, so that I do not retype amount, category and merchant.

## Value hypothesis
Logging friction is the main reason people stop tracking. Most personal spending is repetitive but not regular enough for a recurring series, so the existing recurring feature does not help. A "Repeat" action removes about 80% of the typing for those entries.

## Sketch
- "Repeat" in the transaction detail menu and swipe action: creates a new row dated today with the same amount, category, merchant, tags and account, then opens it for a quick edit.
- Receipt images, line items, splits and debt links are deliberately not copied.
- Desktop: a keyboard shortcut on the selected row in the transactions screen.
- Optional: a "Frequent" strip in the add form showing the user's top five recent merchant and amount pairs.

## Open questions
- Copy the description or leave it blank?
- Encrypted rows: the copy must pass through the same maybeEncrypt path.
- Does the offline create path need a fresh clientId on every repeat? (Yes, it does.)

## Cost estimate
About 2 days for the action on both platforms; the frequent strip adds 1-2 days.
