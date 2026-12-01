---
id: kids-pocket-money-tracker
title: 'Run kids pocket money with a recurring amount and a running balance'
status: dropped
priority: P3
created_at: 2026-12-01
jira_ticket:
---

# Run kids' pocket money with a recurring amount and a running balance

## User story
As a parent, I want to give each child a recurring allowance and record what they spend or save from it, so that I can teach money habits and know how much I owe them.

## Value hypothesis
The app already models children for cost attribution (what a child costs me), but not the child's own money. Parents commonly keep pocket money in an envelope or a note, and a balance per child closes that gap and gives the family a natural reason to open the app together.

## Sketch
- On a child, optional "Pocket money": amount, weekday and currency; a cron records the payout as an expense attributed to that child.
- A child ledger: payouts plus manual "spent" and "saved" entries, with a running balance (what the parent still holds).
- Savings goal per child using the existing goals model, shown on the child's screen.
- Simple read-only share link or Family Feed event so a child can see the balance without an account.
- Excluded from the child-cost totals or shown as its own line, to avoid double-counting.

## Open questions
- Should payouts count as child cost, or are they a transfer to the child's own wallet?
- Is the guest-link view needed in v1, or is the parent-only ledger enough?
- Do enough parents use the children feature already to justify it?

## Cost estimate
About 1.5-2 weeks: schema, cron, ledger screen on phone and desktop.
