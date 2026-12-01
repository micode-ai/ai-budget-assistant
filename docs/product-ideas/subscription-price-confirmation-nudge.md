---
id: subscription-price-confirmation-nudge
title: 'Periodic nudge to confirm a tracked subscription''s price still matches reality'
status: dropped
priority: P3
created_at: 2026-09-26
jira_ticket:
---

# Periodic nudge to confirm a tracked subscription's price still matches reality

## User story
As someone who tracks Netflix/Spotify/gym/etc. in the Subscription
Manager, I want the app to occasionally ask me to confirm the amount is
still correct, so that a real-world price increase I only heard about via
an email from the provider doesn't silently make every renewal, the
monthly-total banner, and Safe-to-Spend wrong for months without me
noticing.

## Value hypothesis
`SubscriptionRenewalCron.handleDueRenewals` auto-books an expense at the
*stored* `sub.amount` every cycle, forever — it never checks against
reality, because the app has no channel into what the provider actually
charged (the user pays through their own bank, not through this app).
That's the right design (no bank-account linking exists, per the "open
banking auto-sync" idea being a separate, much bigger undertaking), but it
means the one input this feature depends on — the amount — has no
self-correcting signal at all. Providers routinely raise prices with a
quiet email 30 days out; unless the user remembers to come back into
Settings and edit the row, the tracked total, the renewal reminder body,
and anything downstream that reads `UserSubscription.amount` (the safe-to-
spend "upcoming subscription charges" input, the monthly-total banner)
silently drift from what's actually being paid, with nothing in the app
ever surfacing that drift. This is a quieter, cheaper problem than the
existing `subscription-cancel-assistant` idea's "zombie/duplicate/crept-up"
waste detection — it doesn't need any new detection logic, just a
periodic honesty check on data the app already fully owns.

## Sketch
- Add a `lastConfirmedAt` timestamp to `UserSubscription`, defaulting to
  creation time.
- A lightweight cron (or piggyback on the existing renewal-reminder cron)
  flags any active subscription where `lastConfirmedAt` is older than a
  threshold (e.g. 6 or 12 months) and includes a "still X/month?" note in
  that period's renewal reminder push, or fires a dedicated once-a-year
  "quick check" notification listing all subscriptions due for
  confirmation at once (cheaper on notification budget than one per
  subscription).
- Tapping the notification opens the Subscriptions screen with each
  flagged row showing a small "Still 43.99 zł? [Yes] [Update]" affordance;
  "Yes" just bumps `lastConfirmedAt`, "Update" opens the existing edit
  form.
- Entirely opt-in in spirit but on-by-default like the other renewal
  notifications — reuses `notifySubscriptionRenewals`-style preference
  plumbing rather than inventing a new toggle, since it's the same
  subscription-notifications surface conceptually.
- No AI cost, no new external calls — purely a "when did we last ask"
  timestamp and a rendering tweak on an existing notification.

## Open questions
- Right cadence: annual is probably enough for most subscriptions (few
  services reprice more than once a year), but should yearly-billed
  subscriptions get a check timed right before their once-a-year renewal
  instead of a fixed 12-month clock from creation?
- Does this overlap enough with `subscription-cancel-assistant`'s
  "crept up" `price_increase` signal that they should ship as one task —
  or is this deliberately the cheaper, detection-free half that can ship
  first, with cancel-assistant layered on top later?
- Should confirming "yes" ever ask the user how they found out — pure
  telemetry curiosity, likely out of scope.

## Cost estimate
2–3 days: one nullable timestamp column, a small addition to the existing
renewal-reminder cron/notification body, and a "confirm or update" row
affordance on the Subscriptions screen.
