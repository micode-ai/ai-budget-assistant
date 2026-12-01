---
id: saved-split-ratio-presets
title: 'Saved split-ratio presets for repeat bill splitting'
status: dropped
priority: P2
created_at: 2026-09-24
jira_ticket:
---

# Saved split-ratio presets for repeat bill splitting

## User story
As a user who regularly splits bills with the same person or group (a roommate 60/40 on rent-adjacent costs, a recurring trip group split evenly four ways), I want to save that split ratio once and re-apply it in one tap, so that I don't have to re-enter shares or percentages every single time I split a receipt.

## Value hypothesis
`receipt-split`'s `recent-participants.util.ts` already remembers WHO a user recently split with (an 8-name suggestion list), which shows the team already recognized that re-entering the same group is repetitive friction — but it stops at names. The actual split ratio (per-line shares, shared-line splits, explicit percentages — per `docs/wiki/features/receipt-split-item-shares.md`) is re-entered from scratch every time, even when it's the same 60/40 or equal-four-way split as last time. For a household or a recurring trip group this is the single most repeated manual step in the whole split flow, and the fix is a thin layer on top of data the feature already computes per split.

## Sketch
- A `SplitPreset` (name label + ordered list of `{participantName or contactId, sharePercent}`) saved per account, created from an existing completed split via a "Save this split as a preset" action on the split summary screen.
- On starting a new split, if recent-participants suggests a group that matches (or closely overlaps) a saved preset, offer "Apply '{preset name}' split" as a one-tap shortcut that pre-fills shares before the user does any manual adjustment — never silently applied, always a visible, undoable pre-fill.
- Reuse the existing `split-calculator.ts` math unchanged; a preset is just a pre-filled input, not a new calculation path.
- Extend to the Group Trip Wallet settle-up flow too, since trips are the other place the same group splits repeatedly (same 4 people, same ratio, trip after trip).
- Presets are account-scoped and editable/deletable from a small management list (mirrors how merchant rules or tag management screens are structured).

## Open questions
- Should a preset be keyed to specific people (contact/participant identity) or purely to a ratio pattern that gets matched against whoever is selected this time?
- How does a preset interact with per-line-item shared/explicit splits (ABA item-shares) versus a simple whole-receipt percentage split — does it only apply to the simple case initially?
- Does this belong in receipt-split, trip settle-up, or both from day one — building both at once roughly doubles the surface area.

## Cost estimate
4–6 days for the receipt-split case alone (schema + CRUD + apply-preset UI); add 2–3 days to extend into trip settle-up.
