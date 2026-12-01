---
id: notification-capture-category-action
title: 'Fix the category of an auto-captured expense straight from its notification'
status: dropped
priority: P3
created_at: 2026-11-08
jira_ticket:
---

# Fix the category of an auto-captured expense straight from its notification

## User story
As an Android user with bank-notification capture on, I want to correct the category of a freshly captured expense from the confirmation notification, so that I never have to open the app for a wrong guess.

## Value hypothesis
Capture is the lowest-friction entry path, but its category guess is sometimes wrong or missing. Today fixing it means opening the app and finding the row, so wrong guesses pile up. Correcting at the moment of the purchase also feeds merchant-to-category learning, so every tap improves the next capture.

## Sketch
- The "Expense added" notification gets up to 3 action buttons: the top 3 category suggestions for that merchant.
- A tap recategorizes the row through the normal edit path, so merchant rules learn from it.
- A fourth "Other..." action opens the expense detail.
- Fall back to a plain notification when no suggestion exists.

## Open questions
- How many actions do Android OEM skins actually render?
- Which suggestions: recent categories for the merchant, or most used overall?
- Does a background action run reliably when the app process is dead?

## Cost estimate
About 1 week, mostly native notification-action plumbing and testing on several devices.
