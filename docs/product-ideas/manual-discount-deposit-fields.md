---
id: manual-discount-deposit-fields
title: 'Let a hand-entered expense carry a discount or deposit amount too, not only a scanned receipt'
status: approved
priority: P3
created_at: 2026-09-23
jira_ticket:
---

# Let a hand-entered expense carry a discount or deposit amount too, not only a scanned receipt

## User story
As a user who usually types in an expense rather than photographing the receipt (a quick manual entry after paying cash, or an expense added well after the fact), I want to optionally record how much of it was a deposit or a discount, so my deposit/discount totals reflect what I actually paid, not only what happened to be scanned.

## Value hypothesis
Both `get_deposit_total` (ABA-516) and `get_discount_total` (ABA-569) read `Expense.depositAmount`/`discountAmount` directly, and both entries in CLAUDE.md name the same known gap in almost identical words: "a manually entered expense or a bank/Wise import carries no discount figure at all, only a scanned receipt does" (and the equivalent for deposits). The columns and the two chat tools already exist end-to-end — the only reason a manual entry can't populate them is that `expense/new.tsx` never exposed the fields. For a user who deliberately skips the camera (many do, once they're used to typing amounts fast), the current totals are quietly incomplete forever, with no way to fix it after the fact either. This is a small, additive form field, not new plumbing.

## Sketch
- Add two optional numeric fields to the expense create/edit form (`expense/new.tsx`, `ExpenseDetailsCard.tsx`) — "Discount applied" and "Deposit included" — collapsed behind a small "Add discount/deposit" disclosure so the common case (neither) stays a one-line form unchanged.
- Both map directly onto the existing `discountAmount`/`depositAmount` columns; no schema change, no new validation beyond "non-negative and ≤ total amount."
- `UpdateExpenseDto`/`CreateExpenseDto` already need no shape change if these columns are already part of the DTO (verify) — otherwise this is the same one-line DTO addition every other optional money field on `Expense` already got.
- The two chat tools and the Quick Insights drill-down need no change at all — they already read the column, regardless of how it got populated.
- No i18n concept work: reuse whatever label the receipt confirm screen already uses for these two figures, just relocate it onto the manual form.

## Open questions
- Should this also be exposed on the bank/Wise import mapping screen (a bank export sometimes has a "discount" column of its own), or is manual entry the only gap worth closing in v1?
- Is a single combined field ("adjustments") clearer for most users than two separately labeled ones, given how rarely either applies to a hand-typed expense?

## Cost estimate
1–2 days: two optional form fields wired to existing columns, no backend/schema change.
