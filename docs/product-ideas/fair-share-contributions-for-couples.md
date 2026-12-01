---
id: fair-share-contributions-for-couples
title: 'Fair-share contributions for couples: split shared costs in proportion to income'
status: approved
priority: P3
created_at: 2026-11-26
jira_ticket:
---

# Fair-share contributions for couples: split shared costs in proportion to income

## User story
As one partner in a couple with different incomes, I want shared costs split in proportion to what we each earn, so that we stay fair without doing arithmetic every month.

## Value hypothesis
The earlier settle-up idea was dropped with "equal split vs. 70/30" as an open question, and receipt splitting has saved ratio presets, but a standing monthly rule for a shared account does not exist. Couples who share rent and groceries tend to argue about exactly this. It gives the shared account a reason to be opened by both partners each month and encourages inviting the second one.

## Sketch
- On a shared account the owner sets a contribution rule: equal, by income (each member's monthly income entered privately, only the resulting percentages shown), or a manual ratio.
- A "This month" card computes each member's target share of shared spending and what each has actually paid (from the existing `createdByUserName` attribution).
- The card states the gap in one line: "Anna is 120 zł under her share." No ledger and no settlement rows, so analytics stay clean.
- Percentages are editable at any time and apply to the period they are viewed in.

## Open questions
- Incomes are sensitive; does storing them, even as a derived ratio, conflict with the E2EE tiers? Store the ratio only.
- Personal purchases made on the shared account need an "exclude" flag, which is the open question from the earlier idea.
- Is this wanted enough to justify a screen, or does it belong as a section on the account detail screen?

## Cost estimate
About 1 week: a ratio field on the account membership, client-side computation, one card on the account screen.
