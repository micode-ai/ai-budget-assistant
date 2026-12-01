---
id: guest-split-item-dispute
title: 'Let a guest flag a receipt-split line they weren''t actually part of'
status: shipped
priority: P3
created_at: 2026-09-13
jira_ticket:
orchestration_run: bdcca1ea-82f4-40cb-87f3-acfce1c2779c
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/564
---

# Let a guest flag a receipt-split line they weren't actually part of

## User story
As a guest who just opened my share of a split receipt and noticed I've been charged for something I never had (a claimed line I wasn't part of, or a shared item split among the wrong number of people), I want a simple way to say so from the same page, so that I don't have to track down the payer over text and hope they remember to fix it in the app.

## Value hypothesis
ABA-535 just made receipt splitting genuinely expressive — a payer can assign one line to several people at once, and the guest page shows exactly which lines make up their own share (`allocateItemShares`). That expressiveness is also exactly where mistakes creep in: with several taps required to assign a shared bottle to the right three of five people, a misclick is easy, and today the only way a guest can correct it is an out-of-band text message to the payer, who then has to remember which screen to go re-edit. The whole guest-link feature exists to remove friction from group bills; a silent "this line isn't mine" report closes the one remaining friction point without requiring the guest to have the app or an account at all — consistent with the guest surface's existing design (unauthenticated, one specific narrow action per page, same shape as the existing `POST /s/:token/paid` "I paid" action).

## Sketch
- Add a small "Something wrong with this?" link/button per line item on the guest page (`GET /s/:token`), opening a lightweight one-field note ("I wasn't part of this" / free text) — no login, same throttle posture as the existing guest routes.
- A new narrow, unauthenticated `POST /s/:token/flag` (mirrors `POST /s/:token/paid`'s shape and guard posture exactly — `GuestController`, throttled, indistinguishable 404s for unknown/expired/cancelled tokens) records the flag and notifies the payer via the existing `split_payment_claimed`-style push mechanism (a new `split_item_flagged` notification, same "one-off action request, no per-type preference toggle" precedent as `account_invitation`).
- Payer sees the flag on their existing split status screen (`ParticipantStatusList`) next to that person's row, with a link straight into item reassignment (`AssignmentEditor`) rather than having to hunt for what changed.

## Open questions
- Does a flag block the guest's own "I paid" action, or can they still pay while a dispute is pending — probably should stay independent, since blocking payment could itself become a new source of friction.
- Should the flag auto-resolve once the payer edits the split (removes/reassigns that guest from the flagged line), or does it need an explicit "resolved" step so the payer isn't left guessing whether their edit actually addressed the complaint?
- Worth checking real usage first — this is speculative (no reported incidents yet) rather than a documented gap the way the other ideas in this scan are; a cheap instrumentation check (how often a split gets edited *after* being sent) might validate the need before building the guest-facing UI.

## Cost estimate
About 3–4 days: one new guest endpoint + notification type + a small guest-page UI addition + a payer-side surfacing on the existing status list.
