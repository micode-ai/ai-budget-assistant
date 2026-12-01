---
id: duplicate-receipt-warning-income-and-rescan
title: 'Warn about a duplicate receipt on income scans and item re-extraction too, not just expenses'
status: dropped
priority: P3
created_at: 2026-09-28
jira_ticket:
---

# Warn about a duplicate receipt on income scans and item re-extraction too, not just expenses

## User story
As a user who scans a receipt for income (e.g. a refund) or re-runs "Extract items" on an existing expense's attached receipt, I want the same "you already added this" warning that expense scanning already gives me, so that I don't end up with an accidentally double-booked entry just because I scanned through a different screen.

## Value hypothesis
The receipt duplicate warning (ABA-603) catches someone scanning the same physical receipt twice on the expense-scanning path, using a two-stage fingerprint check. But the same underlying risk — scanning a receipt that's already in the system — exists on two other paths that currently run neither stage: income receipt scanning (`app/income/receipt.tsx`, used for refunds and similar) and the "Extract items" re-scan on an existing expense's already-attached receipt (which re-runs the same OCR call). A user is just as likely to accidentally double-scan a refund receipt as an expense one, and the app already has the exact mechanism built to prevent it — it's just wired into one of the three receipt-scanning entry points instead of all three.

## Sketch
- Run the same stage-1 (client-side, same-source-photo) and stage-2 (server-side fingerprint) duplicate checks already used by `expense/receipt.tsx` on `income/receipt.tsx`'s scan flow.
- On the "Extract items" re-scan path, skip the check against the receipt's *own* existing expense (that's expected — it's the same receipt being re-read) but still run it against every *other* expense/income in the account, the same as a fresh scan would.
- Same warning UI/copy already shipped for expenses — no new design needed, just reuse.

## Open questions
- Should income and expense duplicate checks cross-check each other (a receipt scanned as an expense, then accidentally re-scanned as income), or stay within their own entity type — cross-checking is more protective but a bigger change to the fingerprint lookup.
- For "Extract items," is there a real user scenario where re-extracting *should* be allowed to also match another expense (e.g., correcting which of two similar expenses actually has this receipt), or is "always warn, let the user confirm through" sufficient?

## Cost estimate
2-3 days: reuse the existing stage-1/stage-2 duplicate-check functions on two additional call sites, with the "Extract items" path excluding the receipt's own expense from the match set. No new detection logic.
