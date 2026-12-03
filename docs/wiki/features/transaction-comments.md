# Transaction comments

## What this is
A per-transaction comment thread for members of a shared account, so "what is this charge?" is asked and answered on the transaction. API core only so far; the UI is a follow-up.

## Entry points
- `apps/api/src/modules/transaction-comments/` (service, controller, `comment-push-copy.ts`)
- Model `TransactionComment`, migration `20261203180000_add_transaction_comments`
- Type `packages/shared-types/src/entities/transaction-comment.ts`

## Key concepts
- One table serves expenses and incomes (`entityType`); `entityId` is always the server PK. The request may carry a clientId, resolved inside the caller's account first.
- Routes: list, add, delete own, `GET counts?ids=` for list badges (declared before `:id`).
- A new comment pushes the transaction's creator (type `shared_expense`, the shared-activity switch), fire-and-forget; none for your own transaction.

## Invariants
- Viewers may comment, so POST is deliberately NOT behind `ViewerBlockGuard` (same as voting on purchase requests).
- Disabled (403) on personal accounts and on encrypted accounts (`encryptionEnabled` or tier > 0): the server cannot encrypt a body and plaintext would defeat E2EE. `counts` returns `{}` there.
- Only the author deletes a comment.
- A lost push never fails the comment (`logFireAndForget`).

## Known gaps
No phone/desktop UI, no locale strings or help section yet. No @mentions, reactions or edit. Not folded into Family Feed: the feed is an event stream, a thread is per transaction.

## History
- [ABA-917](https://github.com/micode-ai/ai-budget-assistant/issues/957) — API core.
