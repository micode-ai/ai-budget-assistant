# Chat conversation search

*Hub: [ai-features](../ai-features.md)*

## What this is

A keyword search over past chat conversations, in the phone's history sheet. Results replace the
list while at least two characters are typed, showing the conversation title and a highlighted
snippet of the newest matching message (`groupSearchHits` sorts each conversation's hits newest first and
keeps three; the row shows the first of them).

## Entry points

- `apps/mobile/src/features/chat/useChatSearch.ts` — the debounced search state, ONE hook for the phone's
  `ChatHistorySheet` and the desktop `ConversationRail` (ABA-964: the search first shipped on the phone
  only; never give either surface its own copy)

- `GET /ai/chat/conversations/search?q=` — `ChatConversationService.searchConversations`
- `apps/api/src/modules/ai/utils/conversation-search.ts` — query normalisation, snippet, grouping and caps
- `apps/mobile/src/db/chatRepository.ts` — `searchMessages` (SQLite `LIKE`)
- `apps/mobile/src/features/chat/chatSearch.ts` — merges local and server results
- `apps/mobile/src/components/chat/ChatHistorySheet.tsx` — the search field

## Key concepts

Native searches the local mirror and the server, merged with the server winning, because the mirror
holds only conversations the device has opened. A failed network call degrades to local results with
a `console.warn`. Web has no SQLite and uses the route alone.

## Invariants

**Same visibility predicate as the list**: `accountId AND (isShared OR userId = me)`. A co-member's
private conversation never matches.

**Only `user` and `assistant` rows are searched** — never `pending_action`, `action_executed`,
`action_rejected` or `system`.

**An account at `encryptionTier >= 2` is never searched server-side**: the route returns an empty
list with `encryptionRestricted: true`.

**The route is `chat/conversations/search`**, not the idea sketch's `/ai/conversations/search`, to sit
with the other `chat/conversations*` routes.

## Known gaps

Opening a result does not scroll to the matching message; on the phone a result for a conversation
outside the loaded list is not opened (the desktop rail opens any result by id through
`loadConversation`). Caps: 2-character minimum, 20
conversations, 3 hits each.
