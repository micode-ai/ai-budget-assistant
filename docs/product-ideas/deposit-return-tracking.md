---
id: deposit-return-tracking
title: 'Mark a bottle deposit as returned, so the deposit total stops overstating what is actually still out there'
status: approved
priority: P3
created_at: 2026-09-23
jira_ticket:
---

# Mark a bottle deposit as returned, so the deposit total stops overstating what is actually still out there

## User story
As a user in a country with a bottle/can deposit scheme (Poland's "kaucja," Germany's "Pfand"), I want to mark a receipt's deposit as "returned" once I've actually taken the bottles back, so the app can tell me how much deposit money I'm still holding — not just how much I've ever paid.

## Value hypothesis
`get_deposit_total` (ABA-516) and the Quick Insights drill-down (ABA-576) both already surface a running total of deposits paid, computed from `Expense.depositAmount`. Both are explicit, by-design, about a number that can only grow: CLAUDE.md states the constraint plainly — "report the deposit already paid and never state or imply a refundable amount... no return tracking, so 'how much can I get back' stays unanswerable by design." That is the right call for a number with no return signal, but it also means the one question a deposit-paying user actually wants answered — "how much am I sitting on right now, that I should go return before I lose it as cash" — is the one question neither surface can touch. A rising, never-shrinking "total paid" figure reads as pointless trivia after a few months; a live "currently held" figure is money to go collect.

## Sketch
- A lightweight per-expense flag — `depositReturned: boolean` (default `false`) on the expense row, settable only when `depositAmount > 0` — with an optional `depositReturnedAt` for the "returned recently" framing.
- One-tap toggle from the expense detail screen (where the deposit amount already shows) and, more usefully, from the deposit-total bottom sheet itself (ABA-576's `SavingsDetailSheet`) next to each of the 5 recent receipts — the exact place a user already looks to decide whether to bother returning them.
- Reframe the existing total as two numbers instead of one: "Paid: X" (unchanged, all-time) and "Still to return: Y" (paid minus returned, only over some recent window — deposits on year-old receipts are effectively already lost, not a legitimate balance).
- No new AI tool needed immediately — `get_deposit_total`'s prompt-level honesty constraint can be relaxed later to report the outstanding figure once this exists, but v1 can ship as a pure UI/data feature.
- Bots inherit nothing automatically here (unlike the chat tool), since this is a tap-driven state change, not a read — fine for v1, a future bot command ("mark today's deposits returned") is a natural follow-up, not a blocker.

## Open questions
- What's the right "still counts" window before a stale unpaid deposit is assumed lost rather than outstanding (30 days? 90 days?) — needed so the "still to return" number doesn't quietly include a receipt from 2 years ago.
- Should returning be per-receipt only, or per-line-item (a receipt with 3 deposit-bearing bottles, 2 returned)? Per-receipt is far simpler and probably good enough for v1.
- Does this need its own encryption-tier consideration, mirroring `depositAmount`'s current gap (it rides in neither encryption tier today)?

## Cost estimate
3–4 days: one boolean+timestamp field (no migration risk, additive), a toggle affordance in two existing screens, and a small rework of the existing summarise util to split paid-vs-outstanding.
