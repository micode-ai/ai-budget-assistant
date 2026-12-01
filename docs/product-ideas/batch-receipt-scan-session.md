---
id: batch-receipt-scan-session
title: 'Scan a stack of receipts in one continuous session'
status: building
priority: P3
created_at: 2026-09-03
jira_ticket:
orchestration_run: f5150c58-ebd6-45ec-bd63-2823dbf68992
---

# Scan a stack of receipts in one continuous session

## User story
As someone catching up on a week's worth of paper receipts, I want to scan them back-to-back without returning to a menu after each one, so that clearing a whole stack takes one continuous flow instead of ten separate trips into the scan screen.

## Value hypothesis
The receipt scan flow (`app/expense/receipt.tsx`) is built around a single receipt: capture → confirm → save → `router.back()` to wherever the user came from (settings/import hub, home quick action, etc.). Scanning a second receipt means re-navigating into the scan screen from scratch every time. For a user who saved up several days of grocery/pharmacy/gas receipts — a very common real-world habit — this is the single biggest piece of friction between "I have receipts" and "they're all in the app," and it's the kind of repetitive task users abandon partway through. A "scan another" loop, letting the confirm screen's Save action offer to jump straight back into capture mode instead of exiting, would make clearing a stack of 5-10 receipts a single unbroken flow.

## Sketch
- On the post-save success state (currently a `Alert` with a "Done" button that calls `router.back()`), add a second option: "Scan another" that resets the screen's local state and re-opens the camera, without leaving `expense/receipt.tsx`.
- Show a running counter during the session ("3 receipts saved") so the user has a sense of progress and a natural stopping point.
- Preserve the existing single-scan entry points and behavior exactly — this is an additive loop on top of the same screen, not a new mode or a new route.
- No offline/sync changes needed — each receipt already saves independently through the existing create-expense path.

## Open questions
- Should the running counter/session survive backgrounding the app mid-stack, or is it fine for the session to reset if the user leaves the screen?
- Does the "Scan another" option make sense on the income-receipt variant (`app/income/receipt.tsx`, which shares the same hook) too, given income receipts are scanned far less frequently in practice?
- Is there a natural session cap (e.g. warn after 15 receipts) to avoid an accidentally very long uninterrupted loop with no review checkpoint?

## Cost estimate
2–3 days: UI-only change to the existing receipt scan screen's post-save state and local state reset — no API or schema change.
