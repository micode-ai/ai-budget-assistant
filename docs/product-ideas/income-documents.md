---
id: income-documents
title: 'Attach payslips and invoices to an income'
status: building
priority: P3
created_at: 2026-12-24
jira_ticket:
orchestration_run: de5e57b2-66fe-452d-9cef-e879c1fc7928
---

# Attach payslips and invoices to an income

## User story
As a self-employed user, I want to attach the invoice or payslip to the income it belongs to, so that I can find it at tax time.

## Value hypothesis
Documents can be attached to expenses and insurance policies, but not to incomes. Business users keep the sales side of their paperwork elsewhere.

## Sketch
- The same documents card as on an expense, on the income detail screen and desktop dialog.
- PDF and images, with the same size limits and private-row rules.
- Include the files in the full data export.
- Show a paperclip mark on incomes that have a document.

## Open questions
- Is there demand beyond business accounts?
- Storage growth: the files live in the database backups or beside them.
- A payslip is sensitive; who in a shared account can open it?

## Cost estimate
About 2 to 3 days, reusing the expense documents code.
