---
id: chat-undo-tap-affordance
title: 'A tappable Undo button on the chat''s own confirmation card, not just the typed command'
status: exploring
priority: P2
created_at: 2026-09-28
jira_ticket:
---

# A tappable Undo button on the chat's own confirmation card, not just the typed command

## User story
As a user who just confirmed an AI chat action and immediately realized it was wrong, I want to tap an "Undo" button right there on the result card, so that I don't have to remember or type the word "undo" as a brand-new chat message to fix my own last message.

## Value hypothesis
`undo_last_action` (chat-undo-last-action, ABA) already does the hard part — it safely reverts the single most recent confirmed write within a 15-minute, unmodified-since-creation window, through the same confirm/reject pipeline as every other write. But today the only way to reach it is to type the word "undo" (in whatever language) as a new chat message and have the model recognize the intent and call the tool. That's an unnecessary detour for the single most likely moment a user wants it: the few seconds right after they see the confirmation card for the action they just made. The app already renders a distinct `ActionResultCard` for a completed write — adding a button there is a much shorter path to the same, already-built capability, and removes the "do I have to phrase this exactly right" uncertainty of a free-text undo request.

## Sketch
- Add a small "Undo" text button/icon to `ActionResultCard` for the write-action types `undo_last_action` already supports (`create_expense`, `create_income`, `create_debt`, `record_debt_repayment`, `update_goal_balance`), shown only while the same 15-minute/unmodified-since-creation window that the tool itself already enforces is still open.
- Tapping it sends the same `undo_last_action` tool call through the existing confirm/reject pipeline — no new backend logic, just a UI shortcut into the tool that already exists.
- Once tapped (or once the window closes), the button disappears/disables so it can't be tapped twice on a message already undone (mirrors the existing `undoneAt` stamp that already prevents a double-undo via text).
- Respect `ViewerBlockGuard` the same way the typed path does — viewers don't see the button.

## Open questions
- Does the button need a short countdown or just silently vanish once the window passes — a countdown adds clarity but also visual noise to every action card.
- Should there be an "undo" affordance on shared-conversation messages sent by a different member, or does it stay scoped to the sender the same way `confirmAction`/`rejectAction` already are?
- Is a text button sufficient, or does this deserve a small confirmation ("Undo adding the 50 zł expense?") before firing — the typed path has no such confirmation today, so parity would suggest none here either.

## Cost estimate
2-3 days: one new button on an existing card component, wired to a tool call the app already knows how to send and render — no new backend logic. Mostly mobile-side UI + the eligibility-window check already exposed by the existing action's response shape.
