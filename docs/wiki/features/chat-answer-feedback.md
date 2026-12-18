# Chat answer feedback

## What this is
A thumbs up/down under each assistant chat answer. A down-vote offers reason chips (wrong numbers, misunderstood, wrong action, other) and an optional short comment. The admin dashboard ranks tools by down-votes. Related: [chat-architecture](chat-architecture.md).

## Entry points
- `apps/api/src/modules/ai/services/chat-feedback.service.ts` — `submit` (upsert) and `remove`; routes in `ai.controller.ts` (`chat/messages/:messageId/feedback`)
- `apps/api/src/modules/admin/admin-chat-feedback.service.ts` — `GET /admin/chat-feedback`
- `apps/mobile/src/components/chat/ChatFeedbackBar.tsx`, rendered by `ChatMessageItem` (phone and desktop)
- `apps/admin/src/app/chat-feedback/page.tsx`
- Contract: `docs/contracts/chat-answer-feedback.md`

## Key concepts
`ChatMessage.toolName` records the tool behind an assistant answer; a vote snapshots it into `ChatMessageFeedback.toolNames`. One row per (message, user); changing a vote is an upsert, un-voting deletes the row.

## Invariants
- No message text is stored — only rating, reason, tool names, locale and a user comment of at most 280 characters. Privacy-first, so the admin list shows no question or answer.
- A vote never touches `AiUsageGuard`: it is not an AI call and must not eat the user's limit.
- Accounts at `encryptionTier >= 2` get no control and the API answers 403; they never reach the model.
- The message lookup is scoped by `req.accountId` and the conversation access rule (`userId = me OR isShared`).
- Online-only: no `syncQueue` entry; a failed vote reverts and is `console.warn`ed.

## Known gaps
No link from the admin list to the conversation (the row keeps `conversationId`). Vote state is session-local: reloading history does not repaint it. Suggestion ranking does not use votes yet.

## History
[ABA-985](https://github.com/micode-ai/ai-budget-assistant/issues/1026)
