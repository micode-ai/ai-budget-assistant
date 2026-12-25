---
id: income-documents-in-receipt-vault
title: 'Find payslips and sales invoices in the document vault and download them for the tax year'
status: building
priority: P3
created_at: 2026-12-25
jira_ticket:
orchestration_run: bfe78b54-e32b-455e-9880-9b935f508830
---

# Find payslips and sales invoices in the document vault and download them for the tax year

## User story
As a freelancer or a user preparing an annual tax return, I want the files attached to incomes to be browsable and downloadable alongside my receipts, so that I can hand everything for the year to myself or an accountant in one go.

## Value hypothesis
Payslips and invoices can be attached to an income, but can only be found by opening each income one by one. The files are collected precisely for the day they are all needed at once.

## Sketch
- The receipt vault gets an Expenses / Income switch, or a type filter.
- Income files are listed with payer, date and amount, using the same date filters.
- The ZIP download can include them, in a separate folder, with a matching index file.
- A shortcut for "last calendar year".

## Open questions
- Should the vault stay named "Receipts" once it holds payslips?
- Who in a shared account may see income files, especially if the author has left?
- Do the combined files fit within the 100 MB ZIP cap, or is a split by type needed?

## Cost estimate
About 3–4 days: the vault query, the ZIP export and the filter on phone and desktop.
