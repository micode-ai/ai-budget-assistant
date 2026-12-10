---
id: multi-select-running-total
title: 'Show the running total of the selected transactions in multi-select mode'
status: building
priority: P2
created_at: 2026-12-10
jira_ticket:
orchestration_run: 50def06d-324c-44c6-89b7-ee9d72267e03
---

# Show the running total of the selected transactions in multi-select mode

## User story
As a user who ticks several transactions, I want to see their combined amount while I select, so that I can answer "how much did these add up to?" without a calculator or a tag.

## Value hypothesis
Multi-select exists only for bulk actions (set category, add tag, delete) and its header shows just a count. People select rows to total a trip, a reimbursement claim or a shared dinner; today they must tag everything and open analytics. A live sum turns selection into a quick ad-hoc calculator.

## Sketch
- Header or bottom bar of multi-select shows "3 selected · 142.50 PLN".
- Sums in the display currency using the existing FX helper; mixed currencies are converted and flagged approximate, never summed raw.
- Expenses and incomes in the same selection are shown separately (spent / received), not netted silently.
- Same on desktop transactions screen, next to the selection count.
- Tap the total to copy it.

## Open questions
- Do split-receivable and debt rows count toward the sum, or follow the spend-total exclusions?
- Select All over a filtered list across pagination: sum all matches or only loaded rows?

## Cost estimate
1–2 days, client-only, no migration.
