---
id: share-text-to-capture
title: 'Share text from any app (bank SMS, e-mail, messenger) into expense capture on Android'
status: building
priority: P2
created_at: 2026-11-08
jira_ticket:
orchestration_run: e6304d20-c92e-4357-9b1d-1483ad99db0e
---

# Share text from any app (bank SMS, e-mail, messenger) into expense capture on Android

## User story
As an Android user whose bank does not have an allow-listed app, I want to select a payment message (SMS, e-mail, messenger chat) and share it to AI Budget, so that it becomes an expense without retyping.

## Value hypothesis
Share-to-capture shipped for images and PDFs, but its wiki page lists "Text / SMS sharing" as out of scope. Bank-notification auto-capture only covers pushes from allow-listed apps. SMS-only banks and forwarded payment confirmations still need manual entry. The user feels "I shared it and it was done", and capture works for banks we will never allow-list.

## Sketch
- Register an Android `ACTION_SEND` `text/plain` intent filter next to the existing image/PDF one.
- Feed the text into the existing notification parser, including its spend gate (spend wording or debit sign, percentages masked), so a promo text is never booked.
- Open the same confirm screen the share-to-capture queue already uses. Prefill amount, merchant and date, and run the merchant-rule and reconciliation hooks.
- If the parser finds no amount, fall back to the AI parse-expense text path rather than failing silently.
- Mark the source as `notification`, or add a sibling source value only if analytics needs it.

## Open questions
- Can the parser handle multi-line e-mail bodies, or does it assume short push text?
- Reconciliation with a later import or auto-capture of the same charge: does the existing two-tier match cover this source?
- No iOS (no native share extension) and no web.

## Cost estimate
About 3–5 days, mostly intent plumbing and parser reuse, with a device-verified checklist like share-to-capture.
