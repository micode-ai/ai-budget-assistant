# MCP connector: write tools

Date: 2026-12-21. Follows [`2026-12-21-mcp-read-expansion-design.md`](2026-12-21-mcp-read-expansion-design.md).
Wiki: [`docs/wiki/features/mcp-connector.md`](../../wiki/features/mcp-connector.md) — invariant R5 ("`/mcp` is
read-only because of its tool set … adding a write tool forces a scope-policy decision") is what this settles.

## Decisions (product owner, 2026-12-21)

1. **Full editing** of expenses and incomes (create, update, delete any row of the connected account), plus the
   shopping list (add items, tick/untick and edit an item, remove an item).
2. **Write access is an explicit opt-in on the consent page**: a "Allow changes" switch, **off by default**.
   Off → the grant carries only the read scopes.
3. **No second confirmation in our app.** Claude and ChatGPT ask the user before a tool not annotated
   read-only runs; rows an assistant writes carry "Added via <assistant>".

## Scopes

| Tool group | Scope |
|---|---|
| expenses | `expenses:write` (existing) |
| incomes | `incomes:write` (existing) |
| shopping items | **`shopping:write`** (new) |

`DCR_ALLOWED_SCOPES` = the read set + these three writes. `MCP_DEFAULT_SCOPES` (what a DCR client gets when it
names no scope, and `scopes_supported` in both metadata documents) includes them too, so that the consent page
has something to offer. `receipts:read`, `budgets:write` stay refused for `mcp_dcr`.

## Consent: the write switch

- Preview returns `writeOptional: true` when the client is `mcp_dcr` and the request holds any `*:write` scope,
  and `writeConnected: true` when the user's current active grant for this client already holds one (so a
  reconnect shows the switch in its current position).
- Approve takes `allow_write?: boolean`. For an `mcp_dcr` client, anything but `true` drops every `*:write`
  scope before the grant and the code are written — the server decides, the switch only asks. A manual
  (developer) client ignores the field: it gets the scopes it requested, as before.
- The grant's scopes are replaced on every approve (`replaceActive`), so turning the switch off on a reconnect
  revokes write access; the token response's `scope` shows the narrowed set (RFC 6749 §3.3).
- The consent page lists read permissions always and the write permissions under the switch, on the shared
  `ConsentBody` (phone and desktop).

## Tools

| Tool | Scope | Through | Annotations |
|---|---|---|---|
| `create_expense` | expenses:write | `PublicExpenseWriteAdapter.create` | not read-only, not idempotent |
| `update_expense` | expenses:write | `.update` | idempotent |
| `delete_expense` | expenses:write | `.remove` | destructive |
| `create_income` / `update_income` / `delete_income` | incomes:write | `PublicIncomeWriteAdapter` | same pattern |
| `add_shopping_items` | shopping:write | `ShoppingListService.addItem` (default list unless `list_id`) | not idempotent |
| `update_shopping_item` | shopping:write | `ShoppingListService.updateItem` (checked, quantity, label, price, note) | idempotent |
| `remove_shopping_item` | shopping:write | `ShoppingListService.deleteItem` | destructive |

- **One validation.** Expense/income arguments are validated with the REST DTO classes
  (`PublicExpenseCreateDto` …) through the same `ValidationPipe` options as `main.ts`, and failures map to the
  same `validation_failed` `fields` as REST (`validatePublicBody`). The tool's zod schema only describes the
  shape to the model; class-validator is authoritative.
- **Idempotency.** `idempotency_key` (UUID) is optional; when absent the server generates one, so a model that
  retries without it can create a duplicate (documented in the tool description). A repeated key returns the
  first row, as REST.
- **Answers** return the row as `get_expense`/`get_income`/`get_shopping_list` would show it.
- **Tier ≥1 is refused** (`account_encrypted`), as `PublicWriteGuard` does for REST: the server cannot write
  ciphertext. The group-mirror and transfer-leg refusals come from the adapters unchanged.
- Rate limit: one unit per call, as every tool. Logging: tool, outcome, ms only — never an argument.

## Not changed / later

Budget writes over MCP; receipt upload; a REST endpoint for `shopping:write`.
