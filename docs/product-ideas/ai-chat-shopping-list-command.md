---
id: ai-chat-shopping-list-command
title: 'Add to shopping list by voice/chat — a new AI function-calling action'
status: shipped
priority: P2
created_at: 2026-07-11
jira_ticket:
orchestration_run: 5115fd52-8f0e-4477-b748-553d06b64fa8
---

# Add to shopping list by voice/chat — a new AI function-calling action

## User story
As a user standing in my kitchen who just noticed we're out of milk, I want to say or type "add milk to the shopping list" to the AI assistant, so that I don't have to open a separate screen and tap through a form while my hands are full or I'm about to walk out the door.

## Value hypothesis
The AI chat already supports 12 function-calling actions (`create_expense`, `create_budget`, etc.) with a confirmation flow for writes, and the Smart Shopping List (ABA-330) just shipped as a fully offline-first, collaborative feature. Right now the two are disconnected — a user has to context-switch to `/shopping-list` to add an item, even though "add X to the list" is exactly the kind of short, imperative utterance the chat's natural-language command pattern was built for. This is a low-cost, high-naturalness integration: it makes the assistant feel like it actually understands "add milk" the same way it understands "I spent 20 on groceries," and it plugs the newest major feature into the app's most differentiated capability (voice/chat control) with a single new tool.

## Sketch
- New AI function `add_shopping_item(itemName, quantity?, listName?)` registered in `ai-tools.service.ts` alongside the existing 12 functions.
- Classified as a write action needing confirmation (mirrors `create_expense`), or — since shopping list items are low-stakes and collaborative by design — arguably auto-executed like a read action, skipping confirmation for a lighter-weight UX (open question below).
- Resolves the target list: default list if `listName` omitted, otherwise fuzzy-matches against the account's shopping lists (mirrors how `record_debt_repayment` resolves contact names against `activeDebts`).
- Executes via the same `shopping-list.service.ts` create-item path the REST endpoint uses (idempotent on `clientId`, same offline-first guarantees) so bot/AI-created items behave identically to manually-added ones.
- Confirmation/result card in mobile chat (`ActionResultCard.tsx`) shows the item added + a "View list" deep-link to `/shopping-list`.
- Works identically across mobile chat, Telegram, WhatsApp, and Slack bots — all share `ai-tools.service.ts`, so this is one implementation surfaced in four places for free.
- Multi-item utterances ("add milk, eggs, and bread") — either the LLM emits multiple tool calls in one turn (already supported by OpenAI function calling) or the tool itself accepts an array; pick whichever keeps the schema simplest.

## Open questions
- Confirmation or no confirmation — shopping list items are reversible and collaborative (any member can already add freely via the app), so requiring a "yes, add it" round-trip may be unnecessary friction compared to every other write action in the app. This would be the first read-like write action.
- Should the assistant also support "check off milk" / "remove milk from the list" via chat, or is add-only sufficient for v1?
- Does this compete with or complement the existing restock-suggestion ("time to buy") strip — could the AI also answer "what's running low?" using the same `GET /shopping-list/suggestions` data?

## Cost estimate
~2-3 days: new function schema + dispatcher case (0.5d), list/item resolution logic (0.5d), mobile `ActionResultCard` variant (0.5d), i18n for the result card + confirmation copy (0.5d), tests across the 4 surfaces (0.5-1d).

## Build note (2026-07-18)

The core "add" sketch above was **already shipped as ABA-348** before this run
started (`add_to_shopping_list({ items: string[] })`, immediate execution, no
confirmation, `ShoppingAddResult` card) — see CLAUDE.md. This run therefore
implements the two remaining "Open questions" as the actual delta:
- **`remove_from_shopping_list`** answers "remove milk from the list" — immediate
  execution, mirrors `add_to_shopping_list`. Distinct from "check off as bought"
  (deferred — the app already has a one-tap checkbox for that on the shopping
  list screen; conflating the two semantics in one tool risked deleting items
  the user actually just wanted marked purchased).
- **`get_shopping_suggestions`** answers "what am I running low on" / "any
  deals" — a cached read action reusing the existing `getRestockSuggestions`/
  `getDeals` data that already powers the mobile restock/deal strip.
- Deferred: quantity parsing and named-list targeting (`listName` fuzzy match) —
  low value relative to complexity, kept the schema simple per the idea's own
  guidance. See `docs/contracts/ai-chat-shopping-list-command.md` for the full
  contract.
