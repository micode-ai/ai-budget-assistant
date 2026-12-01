---
id: qr-code-bill-split
title: 'Scan-a-QR-code bill splitting for in-person groups'
status: building
priority: P2
created_at: 2026-09-01
jira_ticket:
orchestration_run: 0b89f360-2ead-4ccf-9759-c274fa61df7d
---

# Scan-a-QR-code bill splitting for in-person groups

## User story
As the person who just paid the restaurant bill for a table of five, I want everyone to scan one code with their phone camera and instantly see their own share, so that I don't have to ask for each person's name/phone number and manually send them a link one by one while everyone's standing up to leave.

## Value hypothesis
The receipt-splitting/guest-link feature (`modules/receipt-split/`) is fully built and solves the *remote* case well — a public, unauthenticated per-guest link with a payment deep-link — but creating it today means the payer types in each participant's name and then has to individually deliver each of N distinct guest URLs (copy/share per person) before anyone can even see their share. At the exact moment this feature is most useful — a table of people who are all physically present right now — that per-person delivery step is the friction that makes someone just do the math on a napkin instead. A single QR code that resolves to "pick your own name from the list of participants" (or a public one-tap "I'm in" that lets each guest identify their assignment on the fly) turns an N-message chore into one photo.

## Sketch
- After `POST /expenses/:id/receipt-split` creates the split (unchanged), generate one QR code encoding a **group** URL — not per-participant — e.g. `https://ai-budget.pl/s/{token}` (the existing guest base already resolves `GET /s/:token`), rendered client-side with a lightweight QR library (no new native module needed on top of what's already used for e.g. WhatsApp linking codes, which already show a QR-ish flow conceptually).
- The guest page at that group URL lists the participant names (already known server-side from the split) and lets each scanner tap their own name to land on their existing single-participant view — a thin addition to `GuestController`'s existing `buildModel`, not a new data model.
- The payer's screen (`app/expense/split.tsx` / `ParticipantStatusList.tsx`) gets a "Show QR" button next to the existing per-person Send/Copy actions, for the in-person case; the per-person links stay for the async/remote case (guest not present) — this is additive, not a replacement.
- No change needed to the unauthenticated-surface security model (`GuestController` already serves this content publicly by design) — the QR just replaces manual link distribution, it doesn't add a new access path.

## Open questions
- Does a shared group URL leak more than intended — e.g. can guest A see guest B's confirmed-paid status by picking through the participant list? (Today each guest link is already scoped to one participant's share; the group-selector page would need to keep each guest's *view* scoped to their own pick even though the page enumerates names.)
- Is there a risk of the wrong person tapping someone else's name by mistake, and does the "I paid" action need a lightweight confirmation ("You are Alex — is that you?") to guard against that?
- Table-side scanning implies the payer's phone displays the code — does this want a "kiosk" full-screen QR view, or is a share-sheet-generated image (savable/printable) also worth supporting for e.g. a shared household chores list rather than a one-off meal?

## Cost estimate
2–4 days: QR generation on an existing URL (no backend change beyond the participant-picker guest page), one new guest-page state, one new button on the existing split-status screen.
