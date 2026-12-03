# Transaction comments

## What this is
A per-transaction comment thread for members of a shared account, so "what is this charge?" is asked and answered on the transaction. Phone: a "Comments (n)" row on the expense and income detail screens opens a thread screen. Desktop (≥1024): the same thread inline at the bottom of the transaction dialog. Transaction lists show a speech-bubble count on rows that have comments.

## Entry points
- API: `apps/api/src/modules/transaction-comments/` (service, controller, `comment-push-copy.ts`); model `TransactionComment`, migration `20261203180000_add_transaction_comments`; type `packages/shared-types/src/entities/transaction-comment.ts`.
- Client rules (pure, tested): `apps/mobile/src/features/transactionComments/transactionComments.ts` — visibility, the id to send, time buckets, push route.
- Client data: `src/services/transactionComments.api.ts`, `src/stores/transactionCommentStore.ts`, hooks in `src/features/transactionComments/useTransactionComments.ts`.
- UI: `src/components/transactionComments/` — `TransactionCommentList` + `TransactionCommentComposer` (shared by both platforms), `TransactionCommentsRow` + `TransactionCommentsScreen` (phone, route `app/transaction-comments.tsx`, header in `app/_layout.tsx`), `TransactionCommentThreadSection` (desktop, hosted by `components/expenses/desktop/ExpenseDialog.tsx`), `CommentCountBadge` (list rows and the desktop table).
- Push: the `shared_expense` case in `src/services/notifications.ts`.

## Key concepts
- One table serves expenses and incomes (`entityType`); `entityId` is always the server PK. Every request may carry a clientId instead, resolved inside the caller's account.
- Routes: list, add, delete own, `GET counts?ids=` for list badges (declared before `:id`). `counts` resolves each incoming id (id OR clientId) and answers keyed by **the id the caller sent**.
- The client sends `commentEntityRef(item)` = `serverId || id` everywhere (thread, add, counts), and keys both the thread and its badge count by that same ref, so a list badge and the detail row agree without knowing the server PK.
- Online REST only, no SQLite mirror. Every call passes `X-Account-Id` explicitly. Store keys carry the accountId; the store is reset on an account switch and on sign-out.
- Counts are fetched in one call per entity type for the list on screen (`useCommentCounts`, capped at 200), only where comments exist.
- A new comment pushes the transaction's creator (type `shared_expense`, the shared-activity switch), fire-and-forget, never for your own transaction. The push data carries `transactionCommentEntityType`, `transactionCommentEntityId` and `accountId`; the client switches to that account and opens `/expense/[id]` or `/income/[id]` with `openComments=1`, which pushes the thread screen once. An ordinary `shared_expense` push still opens the list.

## Invariants
- Viewers may comment, so POST is deliberately NOT behind `ViewerBlockGuard`, and the client never gates the composer on `canEdit`.
- Disabled (403) on personal accounts and on encrypted accounts (`encryptionEnabled` or tier > 0): the server cannot encrypt a body and plaintext would defeat E2EE. `counts` returns `{}` there. The client hides the whole surface on a personal account and while/unless the encryption tier is known to be 0 (`commentsAvailable`); a 403 on load also hides the desktop section.
- Only the author deletes a comment; the client shows delete only on your own.
- A lost push never fails the comment (`logFireAndForget`).
- A failed send keeps the draft. Load/send failures are `console.warn`, never `console.error` (LogBox).
- A transaction not yet on the server answers 404: the thread shows "not synced yet" and the composer is disabled.

## Known gaps
No @mentions, reactions or edit. No live refresh — a thread reloads when opened. Not folded into Family Feed: the feed is an event stream, a thread is per transaction. Push routing is native only (web has no push).

## History
- [ABA-917](https://github.com/micode-ai/ai-budget-assistant/issues/957) — API core; then the phone and desktop client, list badges, push routing, and the `counts` clientId resolution + push `accountId` fix.
