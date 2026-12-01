---
id: tax-year-expense-export
title: 'Tax-year export of business expenses by category with receipts'
status: idea
priority: P2
created_at: 2026-11-18
jira_ticket:
---

# Tax-year export of business expenses by category with receipts

## User story
As a freelancer or sole trader using a business account, I want one export of a tax year's expenses grouped by category, with receipt images attached, so that I can hand it to my accountant without rebuilding it in a spreadsheet.

## Value hypothesis
Report generation exists in three formats, but it is period-based and not shaped for an accountant. Business-account users already scan receipts; the missing step is turning a year of captured data into a deliverable, which is a strong reason to keep using the app and to pay for it.

## Sketch
- A "Tax year" preset in the reports screen, with the year bounds taken from the account's financial-month anchor.
- Output: a CSV or XLSX with date, merchant, category, net, tax rate and gross, plus a per-category subtotal sheet.
- A ZIP option that bundles receipt images named by date and merchant, streamed to bound memory.
- An optional per-category "deductible" flag stored as a category setting.
- Use the display-currency conversion and mark approximate FX rows.

## Open questions
- Tax rate capture: OCR reads totals, but is VAT per line reliably available?
- Receipt images are in-DB `Bytes`; how large can a year's ZIP get before it needs a background job?
- Which countries to support first.

## Cost estimate
About 1.5 weeks: a report variant, a ZIP streaming path, and a category flag with a migration.
