---
id: chat-undo-last-action
title: 'Let the AI chat undo the write action it just confirmed'
status: building
priority: P2
created_at: 2026-09-23
jira_ticket:
orchestration_run: b7f539f7-8ac3-4f57-a05a-d81c51070075
---

# Let the AI chat undo the write action it just confirmed

## User story
As a user who just told the assistant "add 50 zł for groceries" but meant 15, or picked the wrong category, or simply changed my mind a moment after confirming, I want to say "undo that" in the same chat, so that fixing a chat mistake doesn't mean leaving the conversation to hunt down and manually edit or delete the row it created.

## Value hypothesis
The confirmation flow already prevents most accidental writes (`create_*`, `record_debt_repayment`, `update_goal_balance` all require a tap before they execute), but once confirmed there is no way back through the same surface — the user has to switch to the Expenses tab, find the row, and edit or delete it by hand. That's a jarring downgrade from a product whose whole pitch is "control your finances by talking to it": the assistant can create things but, from the user's point of view, can't take anything back. This is a small, high-visibility polish gap in the app's most differentiated feature, and the infrastructure for it is largely already there — every write action already resolves to one concrete entity (an expense, income, debt, or goal update) that already supports a safe reversal (soft-delete for a created row, delta-subtract for a goal-balance update).

## Sketch
- Track the most recent successful write per conversation — a small addition to the existing `ChatMessage` metadata (it already carries `pending_action`-style structured data for the confirmation flow), storing `{ tool, entityType, entityId, revertData }` on the assistant's confirmation message.
- Add a lightweight `undo_last_action()` function-calling tool with no arguments, matched by the same language-agnostic intent style the confirmation flow already narrates in ("undo", "cancel that", "delete the last one" — one phrase per supported language, mirroring how other tools are described to the model in `prompt-builder.service.ts`).
- Revert logic per entity type: `create_expense`/`create_income`/`create_debt` → soft-delete the created row (the same soft-delete every entity already supports); `update_goal_balance` → subtract the delta the update applied (and remove the `GoalContribution` row it inserted, ABA-262); `record_debt_repayment` → reverse the linked repayment entry it created.
- Only the single most recent write in that conversation is undoable, and only within a short window (e.g. 10-15 minutes) — a stale "undo" reaching back through several turns risks reverting something the user has already built on top of (another expense referencing the same category total, a budget check that already ran).
- Narrated confirmation, no silent revert: "Undid: -50 zł Groceries expense from a moment ago" — mirrors the existing action-result card pattern (`ActionResultCard.tsx`) rather than inventing a new UI concept.
- Works for free across mobile chat and all three bots, same as every other function-calling tool, since they all share `ai-tools.service.ts`.

## Open questions
- Should reverting a goal-balance update or debt repayment require its own lightweight confirmation, given it un-does bookkeeping the user may have already mentally relied on, versus the lower-stakes case of undoing a just-created expense?
- What happens if the entity was already edited (not just created) since the write — e.g. the user manually tweaked the category on the just-created expense before typing "undo"? Simplest v1 answer: undo is only offered while the entity is unmodified since creation, otherwise the assistant explains it can no longer undo and points to editing manually.
- Does "undo" need to be scoped per-device, or does a shared/family account conversation risk one member undoing a write another member already saw and acted on?

## Cost estimate
3-4 days: new tool schema + last-write tracking column/metadata + per-entity-type revert logic (mostly reusing existing soft-delete/update paths) + narration copy across languages + tests.
