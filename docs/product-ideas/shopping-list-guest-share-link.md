---
id: shopping-list-guest-share-link
title: 'Share a shopping list with someone who does not have the app'
status: building
priority: P2
created_at: 2026-09-23
jira_ticket:
orchestration_run: 1c92251a-4eb4-4648-8865-b6e6a1831b3e
---

# Share a shopping list with someone who does not have the app

## User story
As someone whose partner or roommate doesn't have the app installed, I want to send them a link to tonight's shopping list so they can see it — and check items off as they shop — without me having to add them as a full account member first.

## Value hypothesis
The Smart Shopping List (ABA-330) is account-scoped and requires membership to view or edit — reasonable for the people actually managing the household budget, but overkill for "can you grab milk on your way home," which is arguably the single most common reason a shopping list gets shared with someone at all. This app has already built and shipped exactly the right pattern for this class of problem: receipt splitting's guest links (`GuestController`) give a non-user a public, unauthenticated, narrowly-scoped page with no account access — proven in production, with its own isolated route subtree already excluded from the authenticated API prefix. A shopping list is a much simpler surface than a receipt split (no payments, no disputes), so reusing that pattern here is a small, low-risk extension of infrastructure that already exists, not a new security surface to design from scratch.

## Sketch
- `POST /shopping-list/:id/guest-link` (owner/editor, `ViewerBlockGuard`) issues a public, unauthenticated, single-use-per-list token URL — mirrors the `GuestController` pattern and its own excluded-from-`/api/v1` route subtree.
- The guest page renders the list read-only plus a check-off toggle per item — no add, delete, or rename from the guest side, keeping the guest surface as narrow as the receipt-split guest pages already are.
- Guest writes go through the token, not a user id, exactly like a guest's split-payment confirmation does today; a checked-off item still syncs to every real member's app on their next pull.
- A "Share list" button on the shopping-list screen surfaces the link (share sheet), with a "Revoke link" action for the owner/editor.
- No AI, anomaly, or analytics pipeline sees a guest action — same isolation discipline the receipt-split guest surface already follows.

## Open questions
- Read + check-off only, or should a guest also be allowed to ADD an item (closer to the feature's collaborative spirit, but a bigger step past "narrow guest surface")? Leaning toward read + check-off for v1, matching the receipt-split guest precedent of doing the minimum that makes the share useful.
- Does the link expire (a shopping list is inherently short-lived, unlike a receipt split that may need to stay open for slow payers), or does it live as long as the list does?
- Should a guest's check-off show up distinctly in the Family Feed ("checked off by a guest") so members aren't confused about who did it, or is that unnecessary complexity for a feature this small?

## Cost estimate
3-4 days: a new guest sub-route mirroring the existing `GuestController` isolation pattern + a minimal read/toggle guest page + a share-link affordance on the shopping-list screen. No new payment/dispute logic to port over from receipt splitting.
