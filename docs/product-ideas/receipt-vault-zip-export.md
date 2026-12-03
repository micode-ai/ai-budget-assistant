---
id: receipt-vault-zip-export
title: 'Export filtered receipts from the vault as one ZIP'
status: building
priority: P3
created_at: 2026-12-01
jira_ticket:
orchestration_run: 21a7f0b4-8f89-46fe-bdb0-4d933d190a7a
---

# Export filtered receipts from the vault as one ZIP

## User story
As a freelancer or small-business owner, I want to export the receipts matching my vault filters as a single file, so that I can hand them to my accountant or attach them to a refund claim.

## Value hypothesis
The receipt vault (ABA-871..874) lets users find receipts but not take them out in bulk. The tax-year export gives numbers without the evidence; accountants ask for both. Completing that loop makes the vault useful at filing time.

## Sketch
- "Export" in the vault toolbar acts on the current filters (date range, merchant, category).
- Server builds a ZIP of the images and PDFs plus a CSV index (date, merchant, amount, category, file name), streamed rather than held in memory.
- Share through the system sheet on native, plain download on web.
- Cap files per export and show progress; free tier could be limited to the last 90 days.

## Open questions
- API memory limit is 768 MB, so streaming is mandatory.
- E2EE accounts cannot be exported server-side; do those on the device.
- Should it be a paid feature?

## Cost estimate
About 1 week, mostly streaming ZIP and the device-side path for encrypted accounts.
