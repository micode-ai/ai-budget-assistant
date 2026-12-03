# Chat pinned questions

*Hub: [ai-features](../ai-features.md)*

## What this is
A user pins a question they ask habitually; a chips row above the composer (phone) and a "Pinned questions" group in the conversation rail (desktop web) re-send the stored text as a new message, so the answer always reflects current data. Pins are per user and stored on the server, so web and mobile agree.

## Entry points
- `apps/api/src/modules/ai/services/chat-pinned-questions.service.ts` — list / pin / unpin; routes `GET|POST /ai/chat/pinned-questions`, `DELETE /ai/chat/pinned-questions/:id` in `ai.controller.ts`.
- `apps/api/prisma/schema.prisma` — `ChatPinnedQuestion`.
- `apps/mobile/src/stores/chatPinsStore.ts`, `components/chat/ChatPinnedChips.tsx`, `components/chat/desktop/PinnedQuestionsRailSection.tsx`, pin action in `ChatMessageItem.tsx`.

## Key concepts
Only the question text is stored — never an answer. Pin = long-press an own message; unpin = long-press a chip (phone) or the x (desktop). `chatStore.reset()` also resets the pins store.

## Invariants
- Per USER, not per account: the routes sit behind `AccountContextGuard` but never read `accountId`.
- Cap of 8 enforced server-side (`PIN_LIMIT_REACHED`, 400) and mirrored client-side; `(user_id, text)` is unique and pin is idempotent (P2002 caught and re-fetched).
- Unpinning a foreign id is a 404, never a 403.

## Known gaps
No reordering. The desktop section lives in the rail, which is hidden when the user has no conversations. Pins on an E2EE (tier >= 2) account are stored as plaintext question text.

## History
[ABA-908](https://github.com/micode-ai/ai-budget-assistant/issues/948).
