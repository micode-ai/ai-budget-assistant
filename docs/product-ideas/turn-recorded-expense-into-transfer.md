---
id: turn-recorded-expense-into-transfer
title: 'Turn an already recorded expense or income into a transfer between accounts'
status: shipped
priority: P1
created_at: 2026-12-28
jira_ticket:
orchestration_run: 994e8b99-8c04-4b72-a64e-353a8f156918
---

# Turn an already recorded expense or income into a transfer between accounts

## User story
As a user who sees a top-up of my savings account recorded as spending, I want to change that entry into a transfer, so that my totals are right without deleting it and typing it again.

## Value hypothesis
Bank imports, notification capture, voice and the bots can all record money that only moved between the user's own accounts as an expense or an income. Pairing at import time (`import-own-account-transfer-pairing`, shipped) covers statements, but not rows that are already saved or that came from another source. Today the fix is delete and re-create, which loses the date, description and attached file, and a later re-import may bring the row back.

## Sketch
- A "This was a transfer" action on the expense and income detail, on phone and desktop.
- The user picks the other account; amount and date are prefilled, and the received amount can be edited when the currencies differ.
- If a matching opposite row already exists in the other account (same amount, a few days apart), offer to merge both into the one transfer.
- The original rows are soft-deleted in the same operation that creates the transfer, with an Undo.
- The bank reference of the original row is remembered, so a repeat import does not recreate it.

## Open questions
- Where should the bank reference live once the expense is gone, given that import dedup reads it from expense and income rows?
- What happens to receipt files, items and tags that a transfer cannot hold? Warn, or block the action for those rows?
- Rows with debts, shares or splits should probably not offer the action at all.
- Is the need frequent enough? Count expenses deleted shortly before a transfer of the same amount is created.

## Cost estimate
About one week: an atomic convert endpoint, the offline and sync path, the dialog on phone and desktop, and strings.
