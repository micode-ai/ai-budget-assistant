---
id: shopping-list-saved-templates
title: 'Save a shopping list as a reusable template ("my weekly staples")'
status: building
priority: P2
created_at: 2026-09-14
jira_ticket: ABA-548
orchestration_run: 7287bd87-6f7f-4c32-a58e-8438d86a4a25
---

# Save a shopping list as a reusable template ("my weekly staples")

## User story
As someone who buys roughly the same groceries every week, I want to save my usual list once and re-add all of it in one tap next time, so that I don't have to retype "milk, eggs, bread, coffee, ..." over and over.

## Value hypothesis
The Smart Shopping List (ABA-330) already has restock suggestions (`predictRestock`) and deal detection, both of which require purchase HISTORY to kick in — there is no way for a user to just declare "this is my standard weekly list" up front and re-add it instantly. Every list today is either built from scratch or item-by-item from restock/deal suggestions. A "staples" template is a much simpler, more direct mental model most grocery-list apps offer (AnyList, Bring!, even the built-in iOS Reminders "Grocery" template), and it's a natural complement to — not a replacement for — the existing prediction-based suggestions: predictions help you remember things you forgot, a template lets you instantly recreate the 80% of a list that never changes. It also gives new users (who have no purchase history yet, so restock/deals show nothing) an immediate reason to use the shopping list feature from day one.

## Sketch
- "Save as template" action on an existing shopping list (or from multi-select on the list's items) — stores a named, ordered set of item labels, no quantities/prices, mirroring the existing `shopping_lists`/`shopping_list_items` shape but without the per-list lifecycle (checked/archived/etc).
- A "Templates" entry point (e.g., in the "+" add-item flow, or a bottom-sheet like `ListSwitcherModal`) listing saved templates; tapping one bulk-adds all its items to the current list (skipping any already present, same style as the existing "add all from restock suggestions" flow).
- Templates are account-scoped, collaborative like the lists themselves — any member can save/apply one, matching the shopping list's existing no-`ViewerBlockGuard`-on-items posture.
- v1 needs no AI, no new detector — pure CRUD plus a bulk-add action reusing item-creation code already in `ShoppingListService`.

## Open questions
- Does a template need its own settings screen for rename/delete, or is inline management (long-press on the templates list) enough for v1?
- Should applying a template merge with the current list (skip duplicates) or always create a fresh list from the template — probably merge, to match how restock suggestions already behave.
- Is there a natural cap (e.g., 5 templates) to keep the picker simple, matching the free-tier scenario-simulator cap precedent?

## Cost estimate
Days — mostly CRUD on a new small table plus reusing the shopping list's existing bulk-item-add and picker-sheet UI patterns.
