# Chat: several expenses in one message

*Hub: [chat-architecture](chat-architecture.md), [chat-undo-last-action](chat-undo-last-action.md)*

## What this is
"coffee 12, bus 4.50, lunch 38" becomes one `create_expenses` pending action with one confirmation card instead of three round trips.

## Entry points
- `apps/api/src/modules/ai/services/ai-tool-schemas.ts` (schema, `items` 2-10), `ai-expense-tools.service.ts` (`executeCreateExpenses`)
- `apps/api/src/modules/ai/services/chat-action-lifecycle.service.ts` (`normalizeBatchItems`, `applyBatchOverrides`, confirm overrides)
- `apps/api/src/modules/ai/services/ai-undo-tools.service.ts` (`revertExpenseBatch`)
- `apps/mobile/src/components/chat/ActionConfirmationCard.tsx` (tick boxes, editable amounts; phone and desktop)
- Contract: `docs/contracts/chat-multiple-expenses.md`

## Invariants
- One pending action, never parallel tool calls (`parallel_tool_calls: false` stays).
- Every row goes through `ExpensesService.create`, so category resolution, merchant rules, anomaly checks and the viewer block apply unchanged.
- Partial failure saves the passing rows and reports the rest; all rows skipped is a 400, nothing written.
- The confirm body is inline-typed: the controller reads only `skipIndexes` / `amountOverrides`; indexes and amounts are re-validated server-side.
- Undo reverts every row of the batch in one action.
- Bots have no override UI: they confirm the whole batch from the multi-line `displaySummary`.

## Known gaps
No per-row description/category edit on the card; batches are not recorded as feed entries by `chat-action-recorder`.

## History
ABA-982.
