---
id: receipt-vault-browse-and-find
title: 'Find any saved receipt by store, date or amount'
status: building
priority: P3
created_at: 2026-11-30
jira_ticket:
orchestration_run: 5f8b25f9-a386-4691-9a95-53c42a2770a7
---

# Find any saved receipt by store, date or amount

## User story
As a user who scans receipts, I want one place to browse and search every saved receipt image, so that I can find the proof of purchase for a return, a warranty claim or an expense report in seconds.

## Value hypothesis
Receipts are only reachable through the expense they belong to, so finding one means knowing which expense it was. People need the photo exactly when they are standing at a counter or filling in a claim. The warranty and return tracker idea covers deadlines, and this is the general lookup that makes the stored images useful.

## Sketch
- A "Receipts" screen with a grid of thumbnails, newest first, filtered by merchant, date range and amount, reusing the transaction search and saved-filter plumbing.
- Tapping a thumbnail opens the existing expense detail with the full image and line items.
- Multi-select "Share" bundles the chosen receipts into one PDF or share sheet.
- On the desktop web layout it is a dense table with a preview pane, built together with the phone layout.

## Open questions
- Thumbnails must be generated from a file URI and downscaled, per the receipt image memory rules, so does a cached thumbnail need to be stored?
- Are receipt images on web fetched on demand, since web has no local files?
- E2EE accounts cannot be searched by content, so what does the screen show there?

## Cost estimate
About 1 week: screen on phone and desktop, thumbnail handling, share bundle, 11 locales.
