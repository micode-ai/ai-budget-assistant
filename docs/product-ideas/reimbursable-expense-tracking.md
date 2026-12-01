---
id: reimbursable-expense-tracking
title: 'Mark an expense as reimbursable and track what is still owed back'
status: dropped
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# Mark an expense as reimbursable and track what is still owed back

## User story
As someone who pays work, family or client costs out of pocket, I want to flag an expense as reimbursable and see what is still outstanding, so that I get my money back and my own spending is not overstated.

## Value hypothesis
Today the only ways to represent "I paid for this but someone will repay me" are a debt or a manual income. Both distort the monthly totals or take several steps. Business-account and freelancer users lose real money when a repayment is forgotten.

## Sketch
- A "Reimbursable" toggle with an optional payer name on the expense form and the receipt-confirm screen.
- Open reimbursable expenses are excluded from, or shown separately in, spend totals, like the existing `isSplitReceivable` handling.
- An "Outstanding reimbursements" list with a total, and a "Mark as repaid" action that books a linked income.
- A reminder push when a reimbursement is still open after 14 days.
- Chat: "what am I still owed?" through a read tool.

## Open questions
- Should open reimbursements count in budgets and Safe-to-Spend, or not?
- Reuse the debt machinery or add a separate flag? Reusing `isDebt` risks the double-counting trap the docs warn about.
- Partial repayments.

## Cost estimate
About 1–1.5 weeks, mostly because every total that reads spend must treat the flag correctly.
