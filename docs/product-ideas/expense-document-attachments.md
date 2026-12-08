---
id: expense-document-attachments
title: 'Attach an invoice PDF or warranty photo to any expense'
status: building
priority: P2
created_at: 2026-12-08
jira_ticket:
orchestration_run: 19d1928c-9c27-4d75-89bd-dcadfbcc7dd9
---

# Attach an invoice PDF or warranty photo to any expense

## User story
As a user buying something with a warranty or a business invoice, I want to attach a PDF or extra photo to the expense, so that the proof lives next to the transaction.

## Value hypothesis
Today only a scanned receipt image can be stored. Invoices arrive as PDFs and warranty cards as photos, and people hunt for them in mail and galleries when a claim or tax review comes. This complements the warranty tracker and tax-year export.

## Sketch
- "Add document" on the expense detail: pick a PDF or a photo, limit size and count (for example 3 files, 5 MB each).
- Store server-side, listed with name and size, tap to open or share.
- Included in the receipt vault browse and ZIP export.
- Respect the receipt image memory rules: downscale photos, render from a file URI.

## Open questions
- Storage cost per tier and an overall quota?
- Encrypted-account (E2EE) handling of file bodies?
- Is it better to extend the existing multi-photo receipt table or add a new one?

## Cost estimate
About 1.5 weeks: storage endpoint, picker and viewer on web and native, vault integration.
