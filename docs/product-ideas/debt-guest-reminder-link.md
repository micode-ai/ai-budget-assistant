---
id: debt-guest-reminder-link
title: 'A shareable reminder link for a personal debt, for the friend who does not have the app'
status: dropped
priority: P2
created_at: 2026-09-26
jira_ticket:
---

# A shareable reminder link for a personal debt, for the friend who does not have the app

## User story
As someone who lent a friend money outside of any shared bill (not a
receipt split — just cash I fronted them), I want to send them a link
that shows what they owe and when, so that the reminder comes from a
real record instead of an awkward text message, even though they don't
use this app.

## Value hypothesis
The app already has two different answers to "someone I'm tracking money
with doesn't have the app," and neither covers this case: receipt
splitting's guest links (`GuestController`, the app's one unauthenticated
surface) are scoped to a shared bill with claimed line items, and the
proposed `debt-link-registered-contact` idea only helps when the other
party *is* a registered user. A plain personal debt (`create_debt`,
`contactName` as free text) has no surface for the other party at all —
today the only way to remind them is a manual text/call outside the app,
so the debt tracker's value stops at "reminds me," never reaching "reminds
them." The guest-link mechanism this app already ships for receipt
splitting is a proven, low-risk pattern (public, unauthenticated,
read-only) that generalizes directly to a debt reminder.

## Sketch
- Add a "Share reminder link" action on a debt's detail view — generates a
  public, unauthenticated, read-only guest page (same `GuestController`
  subtree receipt-split already uses) showing the amount, currency,
  direction (owed to/by), and due date, with no login required.
- The page includes the same acquisition-card pattern the receipt-split
  guest page already uses (referral code + app store links), since this is
  another moment a non-user is looking at the app for the first time.
- No write capability on the guest side for v1 — it's a reminder, not a
  negotiation; marking as paid/settled stays something only the app-side
  user does (mirrors the read-only-until-registered precedent set by
  `debt-link-registered-contact`'s "acknowledgement only" scoping).
- A "Send reminder" button server-side could optionally re-send the same
  link via SMS/WhatsApp deep link, reusing the existing referral share
  message composition pattern.

## Open questions
- Does the link need an expiry or a revoke action, given it exposes a
  specific amount and (optionally) a name with no authentication at all —
  what's the right privacy floor for a `debt` guest page compared to a
  `receipt-split` one, where line items are inherently less sensitive?
- Should this supersede or coexist with `debt-link-registered-contact` —
  is a guest link the v1 answer for everyone, upgraded to a real linked
  account only if the contact turns out to already use the app (server
  could check `GET /users/search` at link-creation time and offer the
  richer flow when a match exists)?
- Does the guest page need i18n at all nine locales on day one, or can it
  start English-only like some other guest surfaces have historically
  shipped first?

## Cost estimate
3–5 days: mostly a new guest-page route reusing the existing unauthenticated
`GuestController` pattern and share-link composition; no new write-path
logic since it's read-only.
