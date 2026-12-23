---
id: loan-interest-rate-change-history
title: 'Record a new interest rate on a loan from a given date'
status: building
priority: P2
created_at: 2026-12-23
jira_ticket:
orchestration_run: a42f8f87-8c44-4a2c-a65d-ba259add2f61
---

# Record a new interest rate on a loan from a given date

## User story
As a borrower with a variable-rate mortgage, I want to enter a new rate with the date it applies from, so that past instalments stay as they were and the future schedule matches my bank.

## Value hypothesis
A loan holds one current rate, so after a change the rows before the true-up date are recalculated with the new rate (known gap in `bank-loans.md`). Variable and periodically refixed mortgages are common, and interest paid so far becomes wrong after the first change.

## Sketch
- A Rate changed action on the loan asks for the new rate and the effective date.
- The schedule is computed in segments, one per rate, keeping the term and changing the instalment, or the reverse.
- The loan screen shows the difference: the instalment went from X to Y.
- An optional reminder on the date a fixed-rate period ends.

## Open questions
- Do banks in the main markets keep the term or the instalment when the rate changes?
- How does a rate segment interact with `balanceOverride` true-ups?
- How many users actually have a variable-rate loan entered?

## Cost estimate
Three to five days: one new child table or JSON field, the amortization function and a small form.
