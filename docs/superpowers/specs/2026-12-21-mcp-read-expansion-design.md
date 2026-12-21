# MCP connector: read expansion (receipt lines, prices, debts, shopping, goals, tags, projects)

Date: 2026-12-21. Extends [`2026-11-12-mcp-connector-design.md`](2026-11-12-mcp-connector-design.md).
Wiki: [`docs/wiki/features/mcp-connector.md`](../../wiki/features/mcp-connector.md).

## Goal

Let an assistant answer "how much did we spend on nappies in two years", "where is butter cheapest",
"who still owes me", "what is on our shopping list" and "how far are we from the holiday goal" through
`/mcp`, without changing what the connector is: **read-only**. Write tools are a separate task with its
own design (scope policy for `mcp_dcr`, confirmation UX) — the R5 invariant stands.

## Scopes

| Data | Scope | Why |
|---|---|---|
| receipt line search, products and price history | `expenses:read` (existing) | line items are already served under it by `get_expense`; the consent line reads "amounts, dates, categories, items and tags" |
| tags, projects | `expenses:read` (existing) | both already ride on every expense row under it |
| debts | **`debts:read`** (new) | carries the counterparty's name, which `/public/v1` does not serve (`debtContactName` stays `notExposed` there; only `get_debt_summary` serves it) — third-party personal data needs its own consent line |
| shopping lists | **`shopping:read`** (new) | a data class the user never consented to share |
| savings goals | **`goals:read`** (new) | same; widening `budgets:read` would change the meaning of consents already given |

The three new scopes join `PUBLIC_SCOPES`, `MCP_DEFAULT_SCOPES` and so `DCR_ALLOWED_SCOPES` (all read,
no receipt bytes — the DCR rule "read-only, no receipt images" holds). Scopes are `String[]` in the DB:
no migration. Existing connections keep their five scopes; a new tool answers `insufficient_scope:
…Ask the user to reconnect`, and reconnecting asks for the new defaults. The consent page gets three
labels and icons in all 11 locales.

The REST surface gets no endpoints for them in this task (MCP-only); a manual developer app may hold the
scopes, they simply guard nothing on `/public/v1` yet. Known gap, recorded on the wiki page.

## Tools (new: 9; total 18)

| Tool | Scope | Source |
|---|---|---|
| `search_receipt_items` | expenses:read | new view: `ExpenseItem` text search (description or canonical name), date range, keyset paging `(date, id)`; plus `totals` per currency over ALL matches (paid = `totalPrice − lineDiscount`, capped scan of 5 000 lines, `totals_truncated`) |
| `list_products` | expenses:read | `PriceHistoryService.listProducts` (aliases, merges, ignored products respected), optional text filter, ≤200 rows |
| `get_product_price_history` | expenses:read | `PriceHistoryService.getProductDetail`: cheapest-first stores, newest 200 price points |
| `list_tags` | expenses:read | `Tag` rows with usage count |
| `list_projects` | expenses:read | `Project` rows (dates, budget, archived), `include_archived` flag |
| `get_debt_summary` | debts:read | `DebtsService.getDebtSummary`, mapped to snake_case decimal strings; totals **per currency** (the service's own totals add currencies together) |
| `list_shopping_lists` | shopping:read | non-archived lists (opt-in archived) with item counts |
| `get_shopping_list` | shopping:read | one list's items, ≤200 |
| `list_savings_goals` | goals:read | goals with target, saved, progress %, deadline, status |

`list_expenses` also gains the `project_id` and `merchant` filters `/public/v1/expenses` already has.

Every view lives in `public-api/` (`public-read-extended.views.ts`), never as a Prisma query in the MCP
layer, and is account-scoped by the account the authorizer returns.

## Encryption tier 1

- Item search, products and price history are **refused** with `account_encrypted` at tier ≥1: item
  descriptions and merchants are tier-1 fields and the canonical name is derived from the description —
  serving or searching it would be the oracle `readPublicExpenseList` already refuses.
- Debts: `contact_name`, `description` and repayment descriptions are `null`, listed in `encrypted_fields`.
- Tags and projects: `name` (and project `description`, not exposed) `null`, as on expense rows.
- Shopping lists and goals are not in `ENCRYPTION_FIELDS` (the app does not encrypt them): served.
- Tier ≥2 never reaches any tool (authorizer).

## Not changed

Authorization core, rate limit (one unit per tool call), the 200-row cap, logging (tool, outcome, ms).
