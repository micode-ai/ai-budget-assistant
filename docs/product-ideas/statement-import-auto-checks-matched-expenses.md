---
id: statement-import-auto-checks-matched-expenses
title: 'Tick expenses as checked automatically when a bank statement confirms them'
status: building
priority: P2
created_at: 2026-12-21
jira_ticket:
orchestration_run: 12d0608e-fba2-4376-ac99-2498f694d27f
---

# Tick expenses as checked automatically when a bank statement confirms them

## User story
As a user who logs expenses by hand and imports a statement at month end, I want the matched entries ticked for me, so that only the unconfirmed ones are left to look at.

## Value hypothesis
The import preview already finds manual expenses that match a statement line and skips them as duplicates. That match is the check the user would otherwise repeat by hand with the cleared mark (ABA-944). Today the information is thrown away. Using it turns month-end reconciliation into reading a short list of leftovers.

## Sketch
- On import commit, mark the existing expenses that matched statement rows as checked.
- The preview shows "18 of your entries are confirmed by this statement", with a switch to leave them unticked.
- Newly imported rows are checked too, since they come from the bank.
- The result screen links to the "Unchecked only" filter for the statement's date range: entries the bank does not show (cash, double entries, wrong amounts).

## Open questions
- Content matching is by date, amount and currency; is that safe enough to tick without asking, especially for repeated small amounts?
- The preview has to keep the id of the matched expense and send it back on commit.
- Cash expenses will always stay unticked: hide them from the leftovers when "Paid by" is cash?

## Cost estimate
About 3-4 days including the preview change on both layouts and tests.
