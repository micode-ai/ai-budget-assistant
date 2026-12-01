# Chat suggested questions

*Hub: [ai-features](../ai-features.md)*

## What this is

Up to four tappable starter questions in the empty-conversation state, on the phone and the desktop web chat, built on the device from data it already holds. No API, no model call, no migration.

## Entry points

- `apps/mobile/src/features/chat/chatSuggestions.ts` — pure `buildChatSuggestions`
- `apps/mobile/src/features/chat/useChatSuggestions.ts` — gathers signals from the stores
- `apps/mobile/src/components/chat/ChatSuggestionChips.tsx` — shared chip row
- i18n: `chat.suggest*` (label + `Q` question), all 11 locales

## Key concepts

Data chips come first (over-budget budget, debt due within 3 days or overdue, an active goal), then discovery chips (deposits, discounts, affordability, chart; Inflation Shield only for Pro/Business) rotated by day number. Tapping calls `chat.sendMessage`, so a write still goes through the confirm flow.

## Invariants

- Encryption tier >= 2 returns no chips (the model is never reached there); the tier lookup is async, so chips stay hidden until it resolves or if it fails.
- A chip for a tier-gated tool is dropped for the free tier, never shown leading to a paywall.
- `useChatSuggestions` is called once in `useChatScreenData` and passed as `chat.suggestions`, never inside a platform child.
- The question text sits in the user's own locale; keep the amount-free wording so it never claims a figure.
