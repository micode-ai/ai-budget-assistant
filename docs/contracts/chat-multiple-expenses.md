# Contract: batch expense entry in chat

## Tool `create_expenses` (write, confirm flow)
Args: `{ items: Array<{ amount, currencyCode, description, categoryName?, date? }> }`, 1..10 items (extra items are dropped, server-side). One pending action; never parallel tool calls.

## Confirm
`POST /ai/chat/confirm { conversationId, actionId, skipIndexes?: number[], amountOverrides?: Record<index, number> }`
- Overrides apply only to `create_expenses`; indexes out of range / non-positive amounts are ignored.
- If every row is skipped: result `success:false`, nothing written.
- Each remaining row goes through `ExpensesService.create` (categories, merchant rules, anomaly, viewer block unchanged). Role check is the existing `editor` guard.
- Partial failure: rows that pass are saved. Result `success:true` if >=1 saved; `data = { count, failed, items: [{id, amount, currencyCode, description, category, date}], failures: [{index, description, error}] }`.

## Undo
`undo_last_action` on a `create_expenses` result reverts every `items[].id` (soft delete, same 5s-edited guard per row); rows already deleted/edited are reported in `data.skipped`. Success if >=1 reverted.

## Bots
Unchanged code: `pendingAction.displaySummary` is a multi-line list, confirm goes through `ChatService.confirmAction` (no overrides).
