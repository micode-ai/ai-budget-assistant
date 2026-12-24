---
id: record-loan-overpayment
title: 'Record a real loan overpayment and see what it saved'
status: building
priority: P2
created_at: 2026-12-24
jira_ticket:
orchestration_run: 6cf8f1bf-cdf1-4ce3-8161-72b3daa91574
---

# Record a real loan overpayment and see what it saved

## User story
As a borrower who has just paid extra on my mortgage, I want to record it on the loan, so that the schedule and payoff date reflect it and I can see what I saved.

## Value hypothesis
The loan screen only simulates an overpayment. After a real one the user has to type the bank's new balance as a correction, and the saving is never shown. The wiki also notes that an overpayment with the same payment text can tick the neighbouring instalment.

## Sketch
- "I overpaid" action on the loan: amount, date, and shorten the term or lower the instalment.
- The schedule applies it from that date, like a dated rate change.
- A history of overpayments with total interest saved and months cut.
- Offer the matching expense to link, and do not let it tick an instalment.

## Open questions
- Banks differ on how they apply an overpayment mid-period; is an estimate with a balance correction good enough?
- Should an early repayment fee be recorded too?
- How many users have a loan entered at all?

## Cost estimate
About 3 to 5 days, including the amortization tests and a migration.
