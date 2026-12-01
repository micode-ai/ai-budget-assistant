---
id: chat-suggested-questions-by-data
title: 'Suggest tappable chat questions based on the user''s own data'
status: building
priority: P2
created_at: 2026-12-01
jira_ticket:
orchestration_run: f01000b5-1a15-4512-9713-cfa7795ccff7
---

# Suggest tappable chat questions based on the user's own data

## User story
As a new chat user, I want a few ready-made questions that fit my situation, so that I discover what the assistant can answer without guessing how to phrase it.

## Value hypothesis
The chat can answer deposits, discounts, affordability, charts and debts, but an empty input box shows none of it. Contextual chips lift first-message rate and surface paid-tier value without extra model cost.

## Sketch
- Chips above the input on an empty conversation, built deterministically from existing context (an over-budget category, a debt due soon, a recent receipt, an active goal).
- Fixed fallback set for accounts with little data, localised in all eleven locales.
- Tapping sends the text as a normal user message; the usual confirm flow applies to writes.
- Chips for tools the user's tier cannot use are hidden rather than leading to a paywall.

## Open questions
- Cap at 4 chips, and rotate to avoid staleness.
- Encryption tier 2 and above never reaches the model, so hide the chips there.
- Desktop chat has a narrow reading column; place chips in the empty state.

## Cost estimate
About 3 days: a rule set over UserContext, chip component for phone and desktop, locale strings.
