---
id: charitable-giving-tracker
title: 'Track donations and see an annual giving total for tax relief'
status: exploring
priority: P3
created_at: 2026-12-01
jira_ticket:
---

# Track donations and see an annual giving total for tax relief

## User story
As a user who donates to charities, I want my donations collected in one place with a yearly total, so that I can claim the tax deduction (e.g. the Polish donation relief or the 1% allocation reminder) without digging through statements.

## Value hypothesis
Donations are scattered across card payments, transfers and cash, and the proof (receipt or bank confirmation) is needed once a year in tax season. Collecting them turns a stressful search into a one-tap export, and the app already has a tax-year export, so the missing part is capturing the right rows.

## Sketch
- A "Donation" flag on an expense (like the reimbursable flag), with optional recipient organisation and a document attachment.
- Merchant rule suggestion: when a merchant is learned as a charity, offer to flag future payments.
- "Giving" card in Analytics: year-to-date total, by organisation, vs last year.
- Section in the tax-year export listing flagged donations with their attached proofs.
- November reminder to review the list before the filing season.

## Open questions
- Country-specific deduction rules: start with a neutral total and a Poland-specific note only?
- Does a flag on top of categories duplicate a "Charity" category?
- Will users trust the figure enough, given it is not tax advice?

## Cost estimate
About 1 week: one boolean column, a card, and an export section.
